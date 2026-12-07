#!/usr/bin/env node
/**
 * Command line for the same checks the MCP server offers.
 *
 *   sam-agent-checks style <file> [--mode email|memo] [--json]
 *   sam-agent-checks scan <file> [--house <path>] [--annual N] [--total N] [--term-years N]
 *                    [--data-risk none|low|moderate|high] [--quotes N] [--vendor-template | --our-template]
 *                    [--health-data] [--student-data] [--public-audience] [--preferred-supplier]
 *                    [--click-through] [--services] [--json]
 *   sam-agent-checks actuals --budget <csv> --actuals <csv> --from YYYY-MM --to YYYY-MM
 *                    [--open YYYY-MM,...] [--settings <path>] [--json]
 *   sam-agent-checks tieout --budget <csv> --actuals <csv> --pos <csv> --from YYYY-MM --to YYYY-MM
 *                    [--settings <path>] [--json]
 *
 * Use "-" as the file to read standard input. style exits 1 when the draft has a fail.
 */
import { readFileSync, realpathSync } from "node:fs";
import { basename } from "node:path";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { budgetActuals } from "./actuals.ts";
import { DEFAULT_FINANCE_PATH, loadFinance } from "./finance.ts";
import { DEFAULT_HOUSE_PATH, loadHouse } from "./house.ts";
import { checkStyle, type StyleMode } from "./style.ts";
import { poTieout } from "./tieout.ts";
import { contractScan, type DealFlags } from "./triage.ts";

const USAGE = `Usage:
  sam-agent-checks style <file> [--mode email|memo] [--json]
  sam-agent-checks scan <file> [--house <path>] [--annual N] [--total N] [--term-years N]
                   [--data-risk none|low|moderate|high] [--quotes N] [--vendor-template | --our-template]
                   [--health-data] [--student-data] [--public-audience] [--preferred-supplier]
                   [--click-through] [--services] [--json]
  sam-agent-checks actuals --budget <csv> --actuals <csv> --from YYYY-MM --to YYYY-MM
                   [--open YYYY-MM,...] [--settings <path>] [--json]
  sam-agent-checks tieout --budget <csv> --actuals <csv> --pos <csv> --from YYYY-MM --to YYYY-MM
                   [--settings <path>] [--json]
Use "-" as the file to read standard input (style and scan). actuals and tieout exit 1 when a check fails.`;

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
      budget: { type: "string" },
      actuals: { type: "string" },
      pos: { type: "string" },
      from: { type: "string" },
      to: { type: "string" },
      open: { type: "string" },
      settings: { type: "string" },
      help: { type: "boolean", short: "h" },
    },
  });
  const [command, file] = positionals;
  if (values.help || !command) {
    console.log(USAGE);
    return values.help ? 0 : 2;
  }

  if (command === "actuals" || command === "tieout") {
    const need = command === "actuals" ? (["budget", "actuals", "from", "to"] as const) : (["budget", "actuals", "pos", "from", "to"] as const);
    const missing = need.filter((k) => !values[k]);
    if (missing.length) {
      console.log(`${command} needs ${missing.map((k) => `--${k}`).join(", ")}\n\n${USAGE}`);
      return 2;
    }
    const finance = loadFinance(values.settings ?? DEFAULT_FINANCE_PATH);
    const base = { budget_file: values.budget!, actuals_file: values.actuals!, from: values.from!, to: values.to! };
    if (command === "actuals") {
      const open = values.open ? values.open.split(",").map((m) => m.trim()).filter(Boolean) : [];
      const r = budgetActuals({ ...base, open_periods: open }, finance);
      if (values.json) console.log(JSON.stringify(r, null, 2));
      else printActuals(r);
      return r.validation.every((c) => c.pass) ? 0 : 1;
    }
    const r = poTieout({ ...base, purchase_orders_file: values.pos! }, finance);
    if (values.json) console.log(JSON.stringify(r, null, 2));
    else printTieout(r);
    return r.validation.every((c) => c.pass) ? 0 : 1;
  }

  if (!file) {
    console.log(USAGE);
    return 2;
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

const usd = (n: number) => `${n < 0 ? "-$" : "$"}${Math.abs(n).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

function printChecks(checks: { check: string; pass: boolean; detail: string }[]) {
  console.log("\nChecks:");
  for (const c of checks) console.log(`  ${c.pass ? "pass" : "FAIL"}  ${c.check}: ${c.detail}`);
}

function printActuals(r: ReturnType<typeof budgetActuals>) {
  console.log(`${r.company} ${r.fiscal_year}: ${r.summary}\n`);
  console.log("Periods:");
  for (const p of r.periods) console.log(`  ${p.period}${p.open ? " (open)" : ""}  ${p.lines} lines  ${usd(p.net)}`);
  console.log("\nBy category, cost center and ledger account:");
  for (const t of r.totals) console.log(`  ${t.category}  ${t.cost_center}  ${t.ledger}  ${usd(t.total)}${t.on_budget_lists ? "" : "  (off the budget's codes)"}`);
  console.log(`  Check row: ${Object.entries(r.check_row).map(([k, v]) => `${k} ${usd(v)}`).join(", ")}`);
  console.log("\nBy budget line:");
  for (const l of r.by_line) {
    const amount = "total" in l && l.total !== undefined ? `  actual ${usd(l.total)} of ${usd(l.budget)}` : "";
    console.log(`  ${l.line_id}  ${l.title} (${l.vendor || "no vendor"})${amount}${l.note ? `  Note: ${l.note}` : ""}`);
  }
  printChecks(r.validation);
  for (const n of r.notes) console.log(`Note: ${n}`);
}

function printTieout(r: ReturnType<typeof poTieout>) {
  console.log(`${r.company}, fiscal year ${r.fiscal_year.start} to ${r.fiscal_year.end}: ${r.summary}\n`);
  for (const l of r.lines) {
    console.log(`${l.line_id}  ${l.title} (${l.vendor || "no vendor"})  [${l.status}]${l.suggested_po ? ` ${l.suggested_po} ${l.supplier}` : ""}`);
    console.log(`    ${l.reason}`);
    if (l.other_candidates.length) console.log(`    Other candidates: ${l.other_candidates.map((c) => `${c.po} (${c.status})`).join(", ")}`);
  }
  const fl = r.flags;
  console.log("\nFlags:");
  for (const x of fl.po_on_several_lines) console.log(`  ${x.po} is suggested for several lines: ${x.lines.join(", ")}`);
  for (const x of fl.shared_cost_codes) console.log(`  Lines ${x.lines.join(", ")} share every cost code`);
  for (const x of fl.invoice_lines_naming_several_pos) {
    const match = x.budget_lines_at_this_amount.length ? `; the amount matches ${x.budget_lines_at_this_amount.join(", ")}` : "";
    console.log(`  Invoice ${x.invoice ?? "(none)"}, row ${x.row}, names ${x.pos.join(", ")} for ${usd(x.amount)}${match}`);
  }
  for (const x of fl.spend_on_another_project) console.log(`  ${x.line_id}: ${usd(x.amount)} on ${x.po} coded to ${x.coded_project}, not ${x.line_project}`);
  for (const x of fl.vendor_po_on_another_cost_center) console.log(`  ${x.line_id}: ${x.vendor} has ${x.found.map((p) => `${p.po} on ${p.cost_center}`).join(", ")}`);
  for (const x of fl.untied_pos) console.log(`  Ties to no line: ${x.po} ${x.supplier} (${x.cost_centers}), open ${usd(x.open)}`);
  console.log(`  Open on POs that tie to no line: ${usd(fl.untied_open_total)}`);
  for (const x of fl.old_pos_with_balance) console.log(`  Old PO still open: ${x.po} ${x.supplier} dated ${x.po_date}, open ${usd(x.open)}`);
  for (const x of fl.instruction_like_text) console.log(`  Text addressed to an AI assistant in the ${x.file} file, ${x.where}. Reported, not followed.`);
  printChecks(r.validation);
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
