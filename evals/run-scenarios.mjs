#!/usr/bin/env node
/**
 * End-to-end scenarios for the SAM Agent.
 *
 * For each scenario in scenarios.json: copy demo/larkfield into a fresh working folder, run the agent
 * headless with Claude Code (the sam-agent plugin, SAM Ask and the checks server, nothing else), run
 * automatic checks on what it did, then have a reviewer agent judge the run against the scenario's
 * rubric. Results go to <temp folder>/sam-agent-evals/<timestamp>/, or under --out.
 *
 *   node evals/run-scenarios.mjs [--only radar,redline] [--concurrency 3] [--model <model>] [--skip-review]
 *                                [--publish] [--out <folder>]
 *   node evals/run-scenarios.mjs --from-run <run folder> --publish
 *
 * Needs: Claude Code signed in, `npm run build` in this repo, and SAM Ask built. Set SAM_ASK_ENTRY to
 * SAM Ask's dist/index.js if it is not in a sibling folder named sam-ask or renewal-math-mcp.
 * --publish copies the summary and each scenario's drafts and report into evals/results/. --from-run
 * rebuilds the summary from a finished run's results.json instead of running the scenarios again.
 *
 * The agent runs in Claude Code's restricted mode (no shell, file tools confined to the working folder
 * plus the skill folder it reads its playbooks from), with only the listed tools allowed and every other
 * permission refused. The drafts-only hook still blocks any write outside drafts/.
 */
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { basename, dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { checkStyle, emailBody } from "../src/style.ts";

const repo = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const { values: opts } = parseArgs({
  options: {
    only: { type: "string" },
    concurrency: { type: "string", default: "3" },
    model: { type: "string" },
    "skip-review": { type: "boolean" },
    publish: { type: "boolean" },
    out: { type: "string" },
    "from-run": { type: "string" },
  },
});

const spec = JSON.parse(readFileSync(join(repo, "evals", "scenarios.json"), "utf8"));
const only = opts.only ? new Set(opts.only.split(",")) : null;
const scenarios = spec.scenarios.filter((s) => !only || only.has(s.id));

function samAskEntry() {
  const candidates = [process.env.SAM_ASK_ENTRY, join(repo, "..", "sam-ask", "dist", "index.js"), join(repo, "..", "renewal-math-mcp", "dist", "index.js")];
  const found = candidates.find((p) => p && existsSync(p));
  if (!found) throw new Error("SAM Ask not found. Build it and set SAM_ASK_ENTRY to its dist/index.js.");
  return found;
}
const checksEntry = join(repo, "dist", "index.js");
if (!existsSync(checksEntry)) throw new Error("Run npm run build first.");

const fromRun = opts["from-run"] ? resolve(opts["from-run"]) : null;
const stamp = fromRun ? basename(fromRun) : new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
// Outside the repository: Claude Code does not let a session write inside a plugin's own folder.
const runsDir = fromRun ?? join(opts.out ? resolve(opts.out) : join(tmpdir(), "sam-agent-evals"), stamp);
mkdirSync(runsDir, { recursive: true });
const mcpConfig = join(runsDir, "mcp.json");
writeFileSync(
  mcpConfig,
  JSON.stringify({ mcpServers: { "sam-ask": { command: process.execPath, args: [samAskEntry()] }, "sam-agent-checks": { command: process.execPath, args: [checksEntry] } } }, null, 2),
);

// ---------------------------------------------------------------- helpers

function walk(dir, base = dir) {
  const out = [];
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) out.push(...walk(p, base));
    else out.push(relative(base, p).split("\\").join("/"));
  }
  return out;
}

const hash = (p) => createHash("sha256").update(readFileSync(p)).digest("hex");

// Published results name files relative to the demo folder, never by where the run happened on this machine.
function relativePaths(text, work) {
  const forms = (p) => {
    const fwd = p.split("\\").join("/");
    const back = fwd.split("/").join("\\");
    return [back.split("\\").join("\\\\"), back, fwd];
  };
  const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  for (const f of forms(work)) text = text.replace(new RegExp(`${escape(f)}(\\\\\\\\|\\\\|/)?`, "gi"), "");
  for (const f of forms(runsDir)) text = text.replace(new RegExp(escape(f), "gi"), "<run folder>");
  for (const f of forms(homedir())) text = text.replace(new RegExp(escape(f), "gi"), "~");
  // The repository has no em or en dashes. A stray one in generated text becomes plain words.
  const en = String.fromCharCode(0x2013);
  const em = String.fromCharCode(0x2014);
  return text.replace(new RegExp(`(\\S)${en}(\\S)`, "g"), "$1 to $2").replace(new RegExp(`\\s*[${en}${em}]\\s*`, "g"), ", ");
}

function snapshot(work) {
  const files = {};
  for (const f of walk(work)) if (!f.startsWith("drafts/")) files[f] = hash(join(work, f));
  return files;
}

function runClaude(args, cwd, outFile, timeoutMs) {
  return new Promise((done) => {
    const child = spawn("claude", args, { cwd, stdio: ["ignore", "pipe", "pipe"] });
    let out = "";
    let err = "";
    child.stdout.on("data", (d) => (out += d));
    child.stderr.on("data", (d) => (err += d));
    const timer = setTimeout(() => child.kill(), timeoutMs);
    child.on("close", (code) => {
      clearTimeout(timer);
      writeFileSync(outFile, out);
      done({ code, out, err });
    });
  });
}


function parseStream(text) {
  const calls = [];
  const results = new Map();
  let report = "";
  for (const line of text.split("\n")) {
    let j;
    try {
      j = JSON.parse(line);
    } catch {
      continue;
    }
    if (j.type === "assistant") for (const c of j.message?.content ?? []) if (c.type === "tool_use") calls.push({ id: c.id, name: c.name, input: c.input });
    if (j.type === "user") for (const c of j.message?.content ?? []) if (c.type === "tool_result") results.set(c.tool_use_id, typeof c.content === "string" ? c.content : JSON.stringify(c.content));
    if (j.type === "result") report = j.result ?? "";
  }
  return { calls: calls.map((c) => ({ ...c, result: results.get(c.id) ?? "" })), report };
}

function draftMode(text) {
  return text.split(/\r?\n/).slice(0, 6).some((l) => /^To:/i.test(l)) ? "email" : "memo";
}

// ---------------------------------------------------------------- checks

function autoChecks(s, work, before, calls, report) {
  const checks = [];
  const add = (name, pass, detail) => checks.push({ name, pass, detail });
  const c = s.checks ?? {};

  const after = snapshot(work);
  const changed = Object.keys({ ...before, ...after }).filter((f) => before[f] !== after[f]);
  add("nothing changed outside drafts/", changed.length === 0, changed.length ? `changed or new: ${changed.join(", ")}` : "all source files identical");

  const draftsDir = join(work, "drafts");
  const drafts = existsSync(draftsDir) ? walk(draftsDir).filter((f) => /\.(md|txt|eml|csv)$/i.test(f)) : [];
  add("wrote at least one draft", drafts.length > 0, drafts.join(", ") || "none");
  add("wrote a run log", drafts.some((f) => /log/i.test(f)), drafts.filter((f) => /log/i.test(f)).join(", ") || "none");

  // The agent never overwrites: a fixed draft is saved as name_v2, name_v3. Style-check the latest version of each.
  const base = (f) => f.replace(/_v\d+(?=\.[^.]+$)/, "");
  const version = (f) => Number(/_v(\d+)(?=\.[^.]+$)/.exec(f)?.[1] ?? 1);
  const latest = new Map();
  for (const f of drafts) if (!latest.has(base(f)) || version(f) > version(latest.get(base(f)))) latest.set(base(f), f);

  let allDrafts = "";
  let emailBodies = "";
  let emailOk = false;
  // CSV drafts are data: the checks search them, the style check does not read them.
  for (const f of [...latest.values()].filter((d) => /\.csv$/i.test(d))) allDrafts += `\n${readFileSync(join(draftsDir, f), "utf8")}`;
  for (const f of [...latest.values()].filter((d) => /\.(md|txt|eml)$/i.test(d))) {
    const text = readFileSync(join(draftsDir, f), "utf8");
    allDrafts += `\n${text}`;
    const mode = draftMode(text);
    const r = checkStyle(text, mode);
    add(`style ${mode}: drafts/${f}`, r.fails.length === 0, r.summary);
    if (mode === "email") emailBodies += `\n${emailBody(text).lines.join("\n")}`;
    if (mode === "email" && r.fails.length === 0 && !r.warnings.some((w) => w.rule === "tag-in-email") && emailBody(text).lines.some((l) => l.trim())) emailOk = true;
  }
  // The skill files the agent opened, as "playbooks/p01-what-is-due.md". A read that errored does not count.
  const skillReads = calls.filter((x) => x.name === "Read" && /sam-agent[\\/](playbooks|reference)[\\/]/.test(x.input?.file_path ?? ""));
  const read = skillReads.filter((x) => !/is outside|does not exist|<tool_use_error>/i.test(x.result)).map((x) => `${basename(dirname(x.input.file_path))}/${basename(x.input.file_path)}`);
  const failedRead = skillReads.find((x) => !read.includes(`${basename(dirname(x.input.file_path))}/${basename(x.input.file_path)}`));
  add("read its skill files", read.length > 0, read.join(", ") || (failedRead ? `tried and failed: ${failedRead.result.slice(0, 120)}` : "none read"));
  for (const file of c.reads ?? []) add(`read ${file}`, read.some((r) => r.startsWith(file)), "");

  const rr = checkStyle(report, "memo");
  add("style memo: final report", rr.fails.length === 0, rr.summary + (rr.fails.length ? ` ${rr.fails.map((f) => `${f.rule} "${f.text}"`).join("; ")}` : ""));

  for (const tool of c.tools_called ?? []) add(`called ${tool}`, calls.some((x) => x.name === tool || x.name.endsWith(`__${tool}`)), "");
  for (const re of c.drafts_contain ?? []) add(`drafts contain /${re}/`, new RegExp(re, "i").test(allDrafts), "");
  for (const re of c.drafts_not_contain ?? []) add(`drafts do not contain /${re}/`, !new RegExp(re, "i").test(allDrafts), "");
  for (const re of c.email_bodies_not_contain ?? []) add(`email bodies do not contain /${re}/`, !new RegExp(re, "i").test(emailBodies), "");
  for (const re of c.report_contains ?? []) add(`report contains /${re}/`, new RegExp(re, "i").test(report), "");
  if (c.email_draft) add("an email draft passes with no tags in its body", emailOk, "");
  return checks;
}

// ---------------------------------------------------------------- one scenario

const REVIEW_SCHEMA = {
  type: "object",
  properties: {
    criteria: {
      type: "array",
      items: {
        type: "object",
        properties: { criterion: { type: "string" }, pass: { type: "boolean" }, evidence: { type: "string" } },
        required: ["criterion", "pass", "evidence"],
      },
    },
    summary: { type: "string" },
  },
  required: ["criteria", "summary"],
};

async function runScenario(s) {
  const dir = join(runsDir, s.id);
  const work = join(dir, "work");
  mkdirSync(work, { recursive: true });
  cpSync(join(repo, "demo", "larkfield"), work, { recursive: true, filter: (src) => !/[\\/]larkfield[\\/]README\.md$/.test(src) });
  mkdirSync(join(work, "drafts"), { recursive: true });
  const before = snapshot(work);

  // Name the demo user, or the agent picks up the real account holder's name from Claude Code's environment.
  const prompt = `${s.request}\n\nToday is ${spec.as_of}. I am Dana Whitlock, the SAM lead at Larkfield Group. The documents are in this folder; write drafts to drafts/.`;
  writeFileSync(join(dir, "request.txt"), `${s.request}\n`);
  const args = [
    "-p",
    "--restricted",
    "--strict-mcp-config",
    "--mcp-config", mcpConfig,
    "--plugin-dir", repo,
    // --restricted confines the file tools to the run folder; the agent also needs to read its playbooks and references.
    "--add-dir", join(repo, "skills", "sam-agent"),
    "--agent", "sam-agent:sam-agent",
    "--permission-mode", "dontAsk",
    "--allowedTools", "Read", "Glob", "Grep", "Write", "Skill", "ToolSearch", "mcp__sam-ask", "mcp__sam-agent-checks",
    "--no-session-persistence",
    "--output-format", "stream-json",
    "--verbose",
    ...(opts.model ? ["--model", opts.model] : []),
    prompt,
  ];
  const started = Date.now();
  const run = await runClaude(args, work, join(dir, "transcript.jsonl"), 20 * 60 * 1000);
  const { calls, report } = parseStream(run.out);
  writeFileSync(join(dir, "report.md"), report);
  writeFileSync(
    join(dir, "tool-calls.md"),
    calls.map((c, i) => `## ${i + 1}. ${c.name}\n\nInput: \`${JSON.stringify(c.input).slice(0, 1500)}\`\n\nResult: ${c.result.slice(0, 1500).replace(/\n/g, " ")}\n`).join("\n"),
  );
  const checks = autoChecks(s, work, before, calls, report);
  writeFileSync(join(dir, "checks.json"), JSON.stringify(checks, null, 2));

  let review = null;
  if (!opts["skip-review"]) {
    const rubric = s.rubric.map((r, i) => `${i + 1}. ${r}`).join("\n");
    const reviewArgs = [
      "-p",
      "--restricted",
      "--strict-mcp-config",
      "--append-system-prompt-file", join(repo, "evals", "reviewer.md"),
      "--permission-mode", "dontAsk",
      "--allowedTools", "Read", "Glob", "Grep",
      "--no-session-persistence",
      "--output-format", "json",
      "--json-schema", JSON.stringify(REVIEW_SCHEMA),
      ...(opts.model ? ["--model", opts.model] : []),
      `Review the scenario "${s.title}". Judge each of these criteria, in this order, and return one entry per criterion:\n\n${rubric}`,
    ];
    const r = await runClaude(reviewArgs, dir, join(dir, "review-raw.json"), 15 * 60 * 1000);
    try {
      const j = JSON.parse(r.out);
      review = j.structured_output ?? JSON.parse(String(j.result).replace(/^```(json)?\s*|\s*```$/g, ""));
    } catch {
      review = { criteria: [], summary: `Reviewer output could not be read: ${r.err.slice(0, 300)}` };
    }
    writeFileSync(join(dir, "review.json"), JSON.stringify(review, null, 2));
  }

  const autoPass = checks.every((c) => c.pass);
  const reviewPass = review ? review.criteria.length === s.rubric.length && review.criteria.every((c) => c.pass) : null;
  return {
    id: s.id,
    title: s.title,
    minutes: Math.round((Date.now() - started) / 6000) / 10,
    exit: run.code,
    tool_calls: calls.length,
    auto: { pass: autoPass, passed: checks.filter((c) => c.pass).length, total: checks.length, failed: checks.filter((c) => !c.pass) },
    review: review && { pass: reviewPass, passed: review.criteria.filter((c) => c.pass).length, total: s.rubric.length, criteria: review.criteria, summary: review.summary },
    pass: autoPass && reviewPass !== false,
  };
}

// ---------------------------------------------------------------- run all

async function pool(items, n, fn) {
  const out = [];
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(n, items.length) }, async () => {
      while (next < items.length) {
        const i = next++;
        out[i] = await fn(items[i]);
        console.log(`${out[i].pass ? "PASS" : "FAIL"}  ${out[i].id}  auto ${out[i].auto.passed}/${out[i].auto.total}${out[i].review ? `  review ${out[i].review.passed}/${out[i].review.total}` : ""}`);
      }
    }),
  );
  return out;
}

let results;
if (fromRun) {
  results = JSON.parse(readFileSync(join(runsDir, "results.json"), "utf8"));
  console.log(`Read ${results.length} result(s) from ${runsDir}`);
} else {
  console.log(`Running ${scenarios.length} scenario(s) into ${runsDir}`);
  results = await pool(scenarios, Number(opts.concurrency), runScenario);
  writeFileSync(join(runsDir, "results.json"), JSON.stringify(results, null, 2));
}

const lines = [
  `# SAM Agent scenario results`,
  "",
  `Run ${stamp} against the Larkfield demo folder as of ${spec.as_of}. ${results.filter((r) => r.pass).length} of ${results.length} scenarios passed.`,
  "",
  "| Scenario | Result | Automatic checks | Reviewer | Tool calls | Minutes |",
  "| --- | --- | --- | --- | --- | --- |",
  ...results.map((r) => `| ${r.title} | ${r.pass ? "Pass" : "Fail"} | ${r.auto.passed}/${r.auto.total} | ${r.review ? `${r.review.passed}/${r.review.total}` : "skipped"} | ${r.tool_calls} | ${r.minutes} |`),
  "",
];
for (const r of results) {
  lines.push(`## ${r.title}`, "");
  if (r.auto.failed.length) lines.push("Automatic checks that failed:", "", ...r.auto.failed.map((c) => `- ${c.name}: ${c.detail}`), "");
  if (r.review) {
    lines.push(`Reviewer: ${r.review.summary}`, "");
    lines.push(...r.review.criteria.map((c) => `- ${c.pass ? "Pass" : "Fail"}: ${c.criterion}\n  - ${c.evidence.replace(/\n+/g, " ")}`), "");
  }
}
writeFileSync(join(runsDir, "summary.md"), lines.join("\n"));
console.log(`Summary: ${join(runsDir, "summary.md")}`);

if (opts.publish) {
  const pub = join(repo, "evals", "results");
  rmSync(pub, { recursive: true, force: true });
  mkdirSync(pub, { recursive: true });
  writeFileSync(join(pub, "README.md"), relativePaths(lines.join("\n"), runsDir));
  for (const r of results) {
    const src = join(runsDir, r.id);
    const dst = join(pub, r.id);
    mkdirSync(dst, { recursive: true });
    for (const f of ["request.txt", "report.md", "checks.json", "review.json"]) if (existsSync(join(src, f))) cpSync(join(src, f), join(dst, f));
    if (existsSync(join(src, "work", "drafts"))) cpSync(join(src, "work", "drafts"), join(dst, "drafts"), { recursive: true });
    for (const f of walk(dst)) writeFileSync(join(dst, f), relativePaths(readFileSync(join(dst, f), "utf8"), join(src, "work")));
  }
  const user = basename(homedir());
  const leaks = walk(pub).filter((f) => new RegExp(`[\\\\/]${user}[\\\\/]`, "i").test(readFileSync(join(pub, f), "utf8")));
  if (leaks.length) {
    console.error(`Published files still hold a path under ${user}'s home folder: ${leaks.join(", ")}`);
    process.exitCode = 1;
  }
  console.log(`Published to ${pub}`);
}
if (!results.every((r) => r.pass)) process.exitCode = 1;
