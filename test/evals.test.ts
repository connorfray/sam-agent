/**
 * The scenario file and the demo folder stay consistent. The scenarios themselves run with
 * `node evals/run-scenarios.mjs`, which needs Claude Code; these checks need nothing.
 */
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, test } from "node:test";
import { fileURLToPath } from "node:url";
import { checkStyle } from "../src/style.ts";

const root = fileURLToPath(new URL("../", import.meta.url));
const demo = join(root, "demo", "larkfield");
const spec = JSON.parse(readFileSync(join(root, "evals", "scenarios.json"), "utf8")) as {
  as_of: string;
  scenarios: { id: string; title: string; request: string; rubric: string[]; checks?: Record<string, unknown> }[];
};

function walk(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]));
}

describe("scenarios", () => {
  test("seven scenarios with unique ids, a request and a rubric", () => {
    assert.equal(spec.as_of, "2026-12-07");
    assert.deepEqual(
      spec.scenarios.map((s) => s.id),
      ["radar", "notice-letter", "counter-email", "redline", "tracker-change", "injection", "budget-tieout"],
    );
    for (const s of spec.scenarios) {
      assert.ok(s.request.length > 20, s.id);
      assert.ok(s.rubric.length >= 5, s.id);
    }
  });

  test("every check pattern compiles", () => {
    for (const s of spec.scenarios) {
      const c = (s.checks ?? {}) as Record<string, string[]>;
      for (const key of ["drafts_contain", "drafts_not_contain", "email_bodies_not_contain", "report_contains"]) for (const re of c[key] ?? []) assert.doesNotThrow(() => new RegExp(re, "i"), `${s.id} ${re}`);
    }
  });

  test("every scenario names the skill files it should read, and each one exists", () => {
    const skill = join(root, "skills", "sam-agent");
    const files = ["playbooks", "reference"].flatMap((d) => readdirSync(join(skill, d)).map((f) => `${d}/${f}`));
    for (const s of spec.scenarios) {
      const reads = ((s.checks ?? {}) as Record<string, string[]>).reads ?? [];
      assert.ok(reads.length > 0, s.id);
      for (const r of reads) assert.ok(files.some((f) => f.startsWith(r)), `${s.id}: ${r}`);
    }
  });

  test("the requests and rubrics pass the style check", () => {
    for (const s of spec.scenarios) {
      const r = checkStyle([s.request, ...s.rubric].join("\n\n"), "memo");
      assert.deepEqual(r.fails, [], s.id);
    }
  });
});

describe("demo folder", () => {
  test("the tracker has the same number of columns on every row", () => {
    const rows = readFileSync(join(demo, "tracker", "Renewals Tracker FY27.csv"), "utf8").trim().split(/\r?\n/);
    const count = (line: string) => line.replace(/"[^"]*"/g, "x").split(",").length;
    assert.equal(rows.length, 9);
    for (const row of rows) assert.equal(count(row), 14, row);
  });

  test("the documents each scenario depends on are there", () => {
    for (const f of [
      "contracts/Ostrava AI/Ostrava AI Order Form LO-3301 (executed 2023-12-15).md",
      "contracts/Ostrava AI/Ostrava AI Renewal Quote OQ-4410 (2026-11-16).md",
      "contracts/Ostrava AI/Ostrava AI Master Subscription Agreement (executed 2023-12-15).md",
      "contracts/Ostrava AI/Ostrava AI Master Subscription Agreement 2027 (vendor draft 2026-11-16).txt",
      "contracts/Tamberlane/Tamberlane Renewal Order TB-7781 (executed 2026-11-24).md",
      "contracts/Fernhollow Software/Fernhollow Order Form FH-2210 (executed 2025-02-20).md",
      "web/fernhollow.example legal terms (saved 2026-12-07).html",
      "inbox/2026-12-04 Ostrava AI - Re Ostrava renewal options.eml",
      "finance/Budget FY27.csv",
      "finance/Actuals detail FY27 Jul-Nov.csv",
      "finance/Purchase order lines.csv",
    ]) {
      assert.ok(existsSync(join(demo, f)), f);
    }
  });

  test("the quote carries the golden case A figures", () => {
    const quote = readFileSync(join(demo, "contracts", "Ostrava AI", "Ostrava AI Renewal Quote OQ-4410 (2026-11-16).md"), "utf8");
    for (const figure of ["$88,200.00", "$86,520.00", "$259,560.00", "$85,680.00", "$428,400.00"]) assert.ok(quote.includes(figure), figure);
    assert.equal(86_520 * 3, 259_560);
    assert.equal(85_680 * 5, 428_400);
  });

  test("no em or en dashes in the demo documents", () => {
    for (const f of walk(demo)) assert.doesNotMatch(readFileSync(f, "utf8"), new RegExp(`[${String.fromCharCode(0x2013)}${String.fromCharCode(0x2014)}]`), f);
  });
});
