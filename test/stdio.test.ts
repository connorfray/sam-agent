/**
 * End-to-end check: start the server as a child process and talk to it over stdio with the
 * official MCP client, the same way Claude does. Also runs the command line once each way.
 */
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { after, before, describe, test } from "node:test";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";

const entry = fileURLToPath(new URL("../src/index.ts", import.meta.url));
const cli = fileURLToPath(new URL("../src/cli.ts", import.meta.url));
const fixturePath = (name: string) => fileURLToPath(new URL(`../fixtures/${name}`, import.meta.url));
const financePath = (name: string) => fileURLToPath(new URL(`../fixtures/finance/${name}`, import.meta.url));
const client = new Client({ name: "sam-agent-test-client", version: "0.0.0" });

describe("server over stdio", () => {
  before(async () => {
    await client.connect(new StdioClientTransport({ command: process.execPath, args: [entry], stderr: "ignore" }));
  });

  after(async () => {
    await client.close();
  });

  test("advertises five read-only tools", async () => {
    const { tools } = await client.listTools();
    assert.deepEqual(tools.map((t) => t.name).sort(), ["budget_actuals", "contract_scan", "house_positions", "po_tieout", "style_check"]);
    for (const tool of tools) {
      assert.ok(tool.description, `${tool.name} has a description`);
      assert.ok(tool.outputSchema, `${tool.name} has an output schema`);
      assert.equal(tool.annotations?.readOnlyHint, true);
    }
  });

  test("style_check returns structured content", async () => {
    const result = await client.callTool({ name: "style_check", arguments: { text: readFileSync(fixturePath("bad-draft.txt"), "utf8"), mode: "email" } });
    assert.notEqual(result.isError, true);
    const s = result.structuredContent as { pass: boolean; fails: unknown[]; warnings: unknown[] };
    assert.equal(s.pass, false);
    assert.equal(s.fails.length, 8);
    assert.equal(s.warnings.length, 4);
  });

  test("contract_scan returns findings and gates", async () => {
    const result = await client.callTool({
      name: "contract_scan",
      arguments: { text: readFileSync(fixturePath("ostrava-msa.txt"), "utf8"), annual: 85680, term_years: 3, our_template: false },
    });
    assert.notEqual(result.isError, true);
    const s = result.structuredContent as { findings: unknown[]; gates: { id: string }[]; company: string };
    assert.equal(s.company, "Larkfield Group");
    assert.equal(s.findings.length, 27);
    assert.ok(s.gates.some((g) => g.id === "customer-rider"));
  });

  test("house_positions returns the house file", async () => {
    const result = await client.callTool({ name: "house_positions", arguments: {} });
    const s = result.structuredContent as { company: string; values: Record<string, unknown>; positions: Record<string, string> };
    assert.equal(s.company, "Larkfield Group");
    assert.equal(s.values.breach_notice_hours, 48);
    assert.ok(s.positions["auto-renew"]);
  });

  test("offers the eleven playbooks as prompts", async () => {
    const { prompts } = await client.listPrompts();
    assert.deepEqual(prompts.map((p) => p.name).sort(), [
      "budget_tieout",
      "compare_and_counter",
      "contract_review",
      "email_draft",
      "executive_summary",
      "invoice_dispute",
      "meeting_prep",
      "notice_letter",
      "renewal_prep",
      "savings",
      "what_is_due",
    ]);
    const got = await client.getPrompt({ name: "notice_letter", arguments: { request: "We are leaving Ostrava AI." } });
    const first = got.messages[0]?.content as { type: string; text: string };
    assert.equal(first.type, "text");
    assert.match(first.text, /# P7 Non-renewal or termination notice/);
    assert.match(first.text, /We are leaving Ostrava AI\.$/);
  });

  test("budget_actuals and po_tieout return structured content", async () => {
    const actuals = await client.callTool({
      name: "budget_actuals",
      arguments: { budget_file: financePath("budget.csv"), actuals_file: financePath("actuals.csv"), from: "2026-07", to: "2026-10", open_periods: ["2026-10"] },
    });
    assert.notEqual(actuals.isError, true, JSON.stringify(actuals.content));
    const a = actuals.structuredContent as { total: number; check_row: Record<string, number> };
    assert.equal(a.total, 265690);
    assert.deepEqual(Object.values(a.check_row), [0, 0, 0, 0]);

    const tie = await client.callTool({
      name: "po_tieout",
      arguments: {
        budget_file: financePath("budget.csv"),
        actuals_file: financePath("actuals.csv"),
        purchase_orders_file: financePath("pos.csv"),
        from: "2026-07",
        to: "2026-10",
      },
    });
    assert.notEqual(tie.isError, true, JSON.stringify(tie.content));
    const t = tie.structuredContent as { counts: { by_status: Record<string, number> }; flags: { untied_open_total: number } };
    assert.equal(t.counts.by_status.Strong, 6);
    assert.equal(t.flags.untied_open_total, 209800);

    const bad = await client.callTool({
      name: "budget_actuals",
      arguments: { budget_file: financePath("budget.csv"), actuals_file: financePath("nope.csv"), from: "2026-07", to: "2026-10" },
    });
    assert.equal(bad.isError, true);
  });

  test("a bad argument comes back as a tool error", async () => {
    const result = await client.callTool({ name: "style_check", arguments: { text: "x", mode: "letter" } });
    assert.equal(result.isError, true);
  });
});

describe("command line", () => {
  const run = (...args: string[]) => spawnSync(process.execPath, [cli, ...args], { encoding: "utf8" });

  test("style exits 0 on a clean draft and 1 on a draft with fails", () => {
    const clean = run("style", fixturePath("counter-email.txt"));
    assert.equal(clean.status, 0, clean.stderr);
    assert.match(clean.stdout, /Clean: 0 fails, 0 warnings\./);
    const bad = run("style", fixturePath("bad-draft.txt"));
    assert.equal(bad.status, 1);
    assert.match(bad.stdout, /8 fail\(s\), 4 warning\(s\)/);
  });

  test("a .md file is checked as a memo by default", () => {
    const r = run("style", fixturePath("renewal-memo.md"));
    assert.equal(r.status, 0);
    assert.match(r.stdout, /\(memo, /);
    assert.match(r.stdout, /evidence: 8 tags/);
  });

  test("scan prints findings and gates; --json prints the result", () => {
    const text = run("scan", fixturePath("ostrava-msa.txt"), "--annual", "85,680", "--term-years", "3", "--vendor-template");
    assert.equal(text.status, 0, text.stderr);
    assert.match(text.stdout, /\[High\] Automatic renewal \(auto-renew\), 2\.2 Renewal, line 11/);
    assert.match(text.stdout, /customer-rider/);
    const json = JSON.parse(run("scan", fixturePath("ostrava-msa.txt"), "--json").stdout) as { findings: unknown[] };
    assert.equal(json.findings.length, 27);
  });

  test("actuals and tieout print the tie-out; a failed check exits 1", () => {
    const common = ["--budget", financePath("budget.csv"), "--actuals", financePath("actuals.csv"), "--from", "2026-07", "--to", "2026-10"];
    const a = run("actuals", ...common, "--open", "2026-10");
    assert.equal(a.status, 1, a.stderr);
    assert.match(a.stdout, /FY27 OCT \(open\)  5 lines  \$64,250\.00/);
    assert.match(a.stdout, /FAIL  Every line is on the budget's cost centers/);
    const t = run("tieout", ...common, "--pos", financePath("pos.csv"));
    assert.equal(t.status, 0, t.stderr);
    assert.match(t.stdout, /L13  Mapping \(Linnet Maps\)  \[Strong\] P-3001 LINNET MAPS INC/);
    assert.match(t.stdout, /Text addressed to an AI assistant in the purchase orders file, P-2006/);
    const json = JSON.parse(run("tieout", ...common, "--pos", financePath("pos.csv"), "--json").stdout) as { lines: unknown[] };
    assert.equal(json.lines.length, 17);
    const missing = run("tieout", ...common);
    assert.equal(missing.status, 2);
    assert.match(missing.stdout, /tieout needs --pos/);
  });

  test("usage and errors", () => {
    assert.equal(run().status, 2);
    assert.equal(run("--help").status, 0);
    const bad = run("scan", fixturePath("ostrava-msa.txt"), "--data-risk", "extreme");
    assert.equal(bad.status, 2);
    assert.match(bad.stderr, /--data-risk/);
  });
});
