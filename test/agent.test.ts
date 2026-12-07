/**
 * Checks on the agent itself: the agent definition, the skill, the playbooks and reference files,
 * the plugin manifest, the drafts-only hook and the MCP prompts built from the same files.
 */
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { describe, test } from "node:test";
import { fileURLToPath } from "node:url";
import { PLAYBOOKS, agentRules, promptText } from "../src/prompts.ts";
import { checkStyle } from "../src/style.ts";

const root = fileURLToPath(new URL("../", import.meta.url));
// A Windows checkout may have CRLF line endings; the checks read the text as LF.
const read = (p: string) => readFileSync(join(root, p), "utf8").replace(/\r\n/g, "\n");
const skillDir = "skills/sam-agent";
const markdown = [
  "agents/sam-agent.md",
  `${skillDir}/SKILL.md`,
  ...readdirSync(join(root, skillDir, "playbooks")).map((f) => `${skillDir}/playbooks/${f}`),
  ...readdirSync(join(root, skillDir, "reference")).map((f) => `${skillDir}/reference/${f}`),
];

/** SAM Ask's tools and their argument names (SAM Ask 0.2.0, app tools on). */
const SAM_ASK: Record<string, string[]> = {
  list_contracts: ["search", "auto_renew"],
  get_contract: ["contract_id"],
  notice_deadline: ["contract_id", "term_end_date", "notice_period_days", "auto_renew", "today"],
  uplift_check: ["contract_id", "current_price", "proposed_price", "uplift_cap_percent"],
  true_up_exposure: ["contract_id", "entitled_quantity", "deployed_quantity", "unit_price"],
  discount_vs_list: ["contract_id", "list_price", "quoted_price", "contracted_discount_percent", "quantity"],
  date_status: ["date", "today", "as_of", "record_open"],
  fiscal_year_split: ["contract_id", "start_date", "end_date", "total_cost", "fiscal_year_start_month"],
  price_change: ["previous_annual", "current_annual", "years_apart", "previous_source_kind", "current_source_kind"],
  deadline_state: ["deadline_date", "today", "deadline_type", "source_kind", "po_issued", "not_renewing", "current_term_end", "deadline_term_end"],
  compare_options: ["as_of", "baseline", "options", "escalations"],
  stay_test: ["full_price", "reduced_price", "cut_quantity", "unit_price", "full_quantity"],
  nte_sizing: ["nte", "baseline", "allowance", "scenarios"],
  proration_check: ["annual", "start_date", "end_date", "check_amount"],
  escalation_schedule: ["base", "rate", "years", "rates"],
  savings_summary: ["baseline", "final", "quoted", "term_years", "effective_date", "fiscal_year_start_month"],
  runway_title: ["q", "id", "section", "full"],
  runway_titles: ["vendor", "kind", "status", "ends_from", "ends_to", "min_annual", "open"],
  daybook_radar: ["as_of"],
  daybook_coming_up: ["days", "past"],
  daybook_vendor_record: ["vendor", "category_id"],
  daybook_search: ["q", "category", "from", "to", "open_only", "limit"],
};
const CHECKS = [
  "style_check",
  "contract_scan",
  "house_positions",
  "budget_actuals",
  "po_tieout",
  "budget_file",
  "actuals_file",
  "purchase_orders_file",
  "open_periods",
];
const KNOWN = new Set([...Object.keys(SAM_ASK), ...Object.values(SAM_ASK).flat(), ...CHECKS]);

describe("agent text", () => {
  test("every file passes the style check with no fails, and none says paper", () => {
    for (const file of markdown) {
      const text = read(file).replace(/^---[\s\S]*?\n---\s*\n/, "");
      const r = checkStyle(text, "memo");
      assert.deepEqual(r.fails, [], `${file}: ${r.fails.map((f) => `${f.rule} line ${f.line} "${f.text}"`).join("; ")}`);
      assert.doesNotMatch(text, /\bpaper\b/i, file);
    }
  });

  test("every snake_case name in backticks is a real tool or argument", () => {
    for (const file of markdown) {
      for (const m of read(file).matchAll(/`([a-z]+(?:_[a-z]+)+)`/g)) {
        assert.ok(KNOWN.has(m[1] as string), `${file}: unknown tool or argument \`${m[1]}\``);
      }
    }
  });

  test("every relative link resolves", () => {
    for (const file of markdown) {
      for (const m of read(file).matchAll(/\]\(([^)#\s]+\.md)\)/g)) {
        const target = join(root, dirname(file), m[1] as string);
        assert.ok(existsSync(target), `${file} links to ${m[1]}, which does not exist`);
      }
    }
  });

  test("the skill routes to all eleven playbooks", () => {
    const skill = read(`${skillDir}/SKILL.md`);
    for (const p of PLAYBOOKS) assert.ok(skill.includes(`playbooks/${p.file}`), p.file);
    assert.equal(readdirSync(join(root, skillDir, "playbooks")).length, 11);
  });

  test("agent and skill frontmatter", () => {
    const agent = read("agents/sam-agent.md");
    assert.match(agent, /^---\nname: sam-agent\ndescription: \S/);
    assert.match(agent, /\ndisallowedTools: Bash, Edit, NotebookEdit\n/);
    assert.match(read(`${skillDir}/SKILL.md`), /^---\nname: sam-agent\ndescription: \S/);
  });

  test("plugin manifest and hook configuration are valid JSON", () => {
    const plugin = JSON.parse(read(".claude-plugin/plugin.json")) as { name: string; mcpServers: Record<string, { args: string[] }> };
    assert.equal(plugin.name, "sam-agent");
    assert.equal(plugin.mcpServers["sam-agent-checks"]?.args[0], "${CLAUDE_PLUGIN_ROOT}/dist/index.js");
    const hooks = JSON.parse(read("hooks/hooks.json")) as { hooks: { PreToolUse: { matcher: string }[] } };
    assert.match(hooks.hooks.PreToolUse[0]?.matcher ?? "", /Write/);
  });
});

describe("drafts-only hook", () => {
  const hook = join(root, "hooks", "drafts-only.mjs");
  const cwd = mkdtempSync(join(tmpdir(), "sam-agent-hook-"));
  mkdirSync(join(cwd, "drafts"));
  writeFileSync(join(cwd, "drafts", "existing.md"), "x");

  const run = (input: Record<string, unknown>, env: Record<string, string> = {}) => {
    const r = spawnSync(process.execPath, [hook], {
      input: JSON.stringify({ hook_event_name: "PreToolUse", cwd, ...input }),
      encoding: "utf8",
      env: { ...process.env, SAM_AGENT_DRAFTS: "", ...env },
    });
    assert.equal(r.status, 0, r.stderr);
    if (r.stdout.trim() === "") return "allow";
    const out = JSON.parse(r.stdout) as { hookSpecificOutput: { permissionDecision: string; permissionDecisionReason: string } };
    return `${out.hookSpecificOutput.permissionDecision}: ${out.hookSpecificOutput.permissionDecisionReason}`;
  };
  const write = (file_path: string, agent_type: string | null = "sam-agent") => ({ tool_name: "Write", tool_input: { file_path }, ...(agent_type ? { agent_type } : {}) });

  test("the main conversation and other agents are not affected", () => {
    assert.equal(run(write(join(cwd, "notes.md"), null)), "allow");
    assert.equal(run(write(join(cwd, "notes.md"), "code-reviewer")), "allow");
  });

  test("a new file in the drafts folder is allowed, by relative or absolute path", () => {
    assert.equal(run(write("drafts/radar_2026-12-07.md")), "allow");
    assert.equal(run(write(join(cwd, "drafts", "sub", "x.md"), "sam-agent:sam-agent")), "allow");
  });

  test("outside the drafts folder, an overwrite, or an edit is denied", () => {
    assert.match(run(write(join(cwd, "tracker.xlsx"))), /^deny: .*outside it/);
    assert.match(run(write("drafts/../tracker.xlsx", "sam-agent:sam-agent")), /^deny: .*outside it/);
    assert.match(run(write("drafts")), /^deny: .*outside it/);
    assert.match(run(write("drafts/existing.md")), /^deny: .*never overwrites\. Write existing_v2\.md instead\./);
    assert.match(run({ tool_name: "Edit", agent_type: "sam-agent", tool_input: { file_path: "drafts/new.md" } }), /^deny: .*Edit is not allowed/);
  });

  test("SAM_AGENT_DRAFTS moves the drafts folder", () => {
    assert.equal(run(write("out/memo.md"), { SAM_AGENT_DRAFTS: "out" }), "allow");
    assert.match(run(write("drafts/memo.md"), { SAM_AGENT_DRAFTS: "out" }), /^deny/);
  });
});

describe("MCP prompts", () => {
  test("the rules leave out the Claude Code skill step", () => {
    const rules = agentRules();
    assert.doesNotMatch(rules, /Skill tool|name: sam-agent/);
    assert.match(rules, /^You are the SAM Agent/);
    assert.match(rules, /\nRules:\n/);
  });

  test("a prompt carries the rules, the playbook, the shapes and the request", () => {
    const p = PLAYBOOKS.find((x) => x.name === "compare_and_counter");
    assert.ok(p);
    const text = promptText(p, "Ostrava sent three quotes.", "2026-12-07");
    assert.match(text, /Compute, never estimate/);
    assert.match(text, /# P3 Compare quotes and counter math/);
    assert.match(text, /# Deliverable shapes/);
    assert.match(text, /As-of date: 2026-12-07\./);
    assert.match(text, /The request:\n\nOstrava sent three quotes\.$/);
    assert.match(promptText(p), /Ask the user what they need/);
  });
});
