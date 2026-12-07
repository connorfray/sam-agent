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
const client = new Client({ name: "sam-agent-test-client", version: "0.0.0" });

describe("server over stdio", () => {
  before(async () => {
    await client.connect(new StdioClientTransport({ command: process.execPath, args: [entry], stderr: "ignore" }));
  });

  after(async () => {
    await client.close();
  });

  test("advertises three read-only tools", async () => {
    const { tools } = await client.listTools();
    assert.deepEqual(tools.map((t) => t.name).sort(), ["contract_scan", "house_positions", "style_check"]);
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

  test("offers the ten playbooks as prompts", async () => {
    const { prompts } = await client.listPrompts();
    assert.deepEqual(prompts.map((p) => p.name).sort(), [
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

  test("usage and errors", () => {
    assert.equal(run().status, 2);
    assert.equal(run("--help").status, 0);
    const bad = run("scan", fixturePath("ostrava-msa.txt"), "--data-risk", "extreme");
    assert.equal(bad.status, 2);
    assert.match(bad.stderr, /--data-risk/);
  });
});
