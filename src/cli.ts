#!/usr/bin/env node
/**
 * Command line for the same checks the MCP server offers.
 *
 *   sam-agent-checks style <file> [--mode email|memo] [--json]
 *   sam-agent-checks scan <file> [--house <path>] [--annual N] [--total N] [--term-years N]
 *                    [--data-risk none|low|moderate|high] [--quotes N] [--vendor-template | --our-template]
 *                    [--health-data] [--student-data] [--public-audience] [--preferred-supplier]
 *                    [--click-through] [--services] [--json]
 *
 * Use "-" as the file to read standard input. style exits 1 when the draft has a fail.
 */
import { readFileSync, realpathSync } from "node:fs";
import { basename } from "node:path";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { DEFAULT_HOUSE_PATH, loadHouse } from "./house.ts";
import { checkStyle, type StyleMode } from "./style.ts";
import { contractScan, type DealFlags } from "./triage.ts";

const USAGE = `Usage:
  sam-agent-checks style <file> [--mode email|memo] [--json]
  sam-agent-checks scan <file> [--house <path>] [--annual N] [--total N] [--term-years N]
                   [--data-risk none|low|moderate|high] [--quotes N] [--vendor-template | --our-template]
                   [--health-data] [--student-data] [--public-audience] [--preferred-supplier]
                   [--click-through] [--services] [--json]
Use "-" as the file to read standard input.`;

function readInput(file: string): string {
  return file === "-" ? readFileSync(0, "utf8") : readFileSync(file, "utf8");
}

function num(value: string | undefined, name: string): number | undefined {
  if (value === undefined) return undefined;
  const n = Number(value.replace(/[$,]/g, ""));
  if (!Number.isFinite(n)) throw new Error(`--${name} must be a number`);
  return n;
}

export function main(argv: string[]): number {
  const { values, positionals } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      mode: { type: "string" },
      json: { type: "boolean" },
      house: { type: "string" },
      annual: { type: "string" },
      total: { type: "string" },
      "term-years": { type: "string" },
      "data-risk": { type: "string" },
      quotes: { type: "string" },
      "our-template": { type: "boolean" },
      "vendor-template": { type: "boolean" },
      "health-data": { type: "boolean" },
      "student-data": { type: "boolean" },
      "public-audience": { type: "boolean" },
      "preferred-supplier": { type: "boolean" },
      "click-through": { type: "boolean" },
      services: { type: "boolean" },
      help: { type: "boolean", short: "h" },
    },
  });
  const [command, file] = positionals;
  if (values.help || !command || !file) {
    console.log(USAGE);
    return values.help ? 0 : 2;
  }
  const text = readInput(file);
  const name = file === "-" ? "stdin" : basename(file);

  if (command === "style") {
    const mode = (values.mode ?? (/\.(md|markdown)$/i.test(file) ? "memo" : "email")) as StyleMode;
    const r = checkStyle(text, mode);
    if (values.json) console.log(JSON.stringify(r, null, 2));
    else {
      console.log(`${name} (${mode}, lines ${r.checked_from_line} to ${r.checked_to_line}): ${r.summary}`);
      for (const f of [...r.fails, ...r.warnings]) {
        console.log(`  ${f.severity === "fail" ? "FAIL" : "warn"}  line ${f.line}  ${f.rule}  "${f.text}"  ${f.message}`);
      }
      if (r.evidence) {
        const m = r.evidence.markers;
        console.log(`  evidence: ${r.evidence.tags} tags; Candidate ${m.Candidate}, Conflicting ${m.Conflicting}, gap ${m.gap}, OCR ${m["OCR, verify"]}`);
      }
    }
    return r.pass ? 0 : 1;
  }

  if (command === "scan") {
    const house = loadHouse(values.house ?? DEFAULT_HOUSE_PATH);
    const risk = values["data-risk"];
    if (risk !== undefined && !["none", "low", "moderate", "high"].includes(risk)) throw new Error("--data-risk must be none, low, moderate or high");
    const flags: DealFlags = {};
    const set = <K extends keyof DealFlags>(k: K, v: DealFlags[K] | undefined) => {
      if (v !== undefined) flags[k] = v;
    };
    set("annual", num(values.annual, "annual"));
    set("total", num(values.total, "total"));
    set("term_years", num(values["term-years"], "term-years"));
    set("quotes", num(values.quotes, "quotes"));
    set("data_risk", risk as DealFlags["data_risk"]);
    if (values["our-template"]) flags.our_template = true;
    if (values["vendor-template"]) flags.our_template = false;
    set("health_data", values["health-data"]);
    set("student_data", values["student-data"]);
    set("public_audience", values["public-audience"]);
    set("preferred_supplier", values["preferred-supplier"]);
    set("click_through", values["click-through"]);
    set("services", values.services);

    const r = contractScan(text, house, flags);
    if (values.json) {
      console.log(JSON.stringify(r, null, 2));
      return 0;
    }
    console.log(`${name} for ${r.company}: ${r.summary}\n`);
    for (const f of r.findings) {
      const where = f.line === null ? "missing from the document" : `${f.section ? `${f.section}, ` : ""}line ${f.line}`;
      console.log(`[${f.severity}] ${f.issue} (${f.rule}), ${where}. Owner: ${f.owner}`);
      if (f.quote) console.log(`    "${f.quote}"`);
      if (f.detail) console.log(`    Read: ${f.detail}`);
      console.log(`    House: ${f.position}`);
    }
    if (r.dropped.length) {
      console.log("\nDropped as meeting the house position:");
      for (const d of r.dropped) console.log(`  ${d.rule}, line ${d.line}: ${d.reason}`);
    }
    if (r.gates.length) {
      console.log("\nGates:");
      for (const g of r.gates) console.log(`  ${g.id} (${g.owner}): ${g.reason}`);
    }
    for (const n of r.notes) console.log(`Note: ${n}`);
    return 0;
  }

  console.log(USAGE);
  return 2;
}

const invokedDirectly = (() => {
  const arg = process.argv[1];
  if (!arg) return false;
  try {
    return import.meta.url === pathToFileURL(realpathSync(arg)).href;
  } catch {
    return false;
  }
})();

if (invokedDirectly) {
  try {
    process.exitCode = main(process.argv.slice(2));
  } catch (e) {
    console.error(`Error: ${e instanceof Error ? e.message : String(e)}`);
    process.exitCode = 2;
  }
}
