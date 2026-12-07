/**
 * Finance settings and the readers for the three files a budget tie-out needs: the budget, the
 * actuals detail and the purchase order lines, each exported as CSV. Column names differ by ERP and
 * by workbook, so a settings file maps them. The demo file is house/larkfield.finance.json; copy it
 * and change the column names and lists for your own company.
 *
 * Money is held in whole cents so that totals tie exactly.
 */
import { readFileSync } from "node:fs";
import { extname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import * as z from "zod";
import { readTable } from "./csv.ts";

const col = z.string().min(1);
const optionalCol = z.string().min(1).optional();

export const financeSchema = z.object({
  company: z.string().min(1),
  fiscal_year: z.object({
    start_month: z.number().int().min(1).max(12),
    named_for: z.enum(["end_year", "start_year"]),
  }),
  columns: z.object({
    budget: z.object({
      line_id: col,
      owner: optionalCol,
      category: col,
      title: col,
      vendor: col,
      budget: col,
      cost_center: col,
      program: col,
      project: col,
      ledger: col,
    }),
    actuals: z.object({
      date: col,
      journal: optionalCol,
      source: optionalCol,
      memo: optionalCol,
      line_memo: optionalCol,
      ledger: col,
      cost_center: col,
      program: col,
      project: col,
      supplier: optionalCol,
      merchant: optionalCol,
      po: col,
      invoice: optionalCol,
      spend_category: optionalCol,
      debit: col,
      credit: col,
      net: col,
    }),
    purchase_orders: z.object({
      po: col,
      status: optionalCol,
      supplier: col,
      po_date: col,
      po_total: col,
      invoiced_total: optionalCol,
      line: optionalCol,
      description: col,
      line_amount: col,
      open_amount: col,
      service_start: optionalCol,
      service_end: optionalCol,
      spend_category: col,
      cost_center: col,
      program: optionalCol,
      project: optionalCol,
      memo: optionalCol,
    }),
  }),
  header_row: z.object({ budget: z.number().int().min(1), actuals: z.number().int().min(1), purchase_orders: z.number().int().min(1) }),
  no_po_ledgers: z.array(z.string().min(1)),
  card_paid_markers: z.array(z.string().min(1)),
  unusable_vendor_values: z.array(z.string().min(1)),
  vendor_note_prefix: z.string().min(1),
  strip_words: z.array(z.string().min(1)),
  strip_prefixes: z.array(z.string().min(1)),
  matching: z.object({
    name_similarity: z.number().min(0).max(1),
    min_word_length: z.number().int().min(1),
    budget_band_percent: z.number().min(0),
    stale_po_years: z.number().min(0),
  }),
});

export type Finance = z.infer<typeof financeSchema>;

export const DEFAULT_FINANCE_PATH = fileURLToPath(new URL("../house/larkfield.finance.json", import.meta.url));

export function parseFinance(json: unknown): Finance {
  const result = financeSchema.safeParse(json);
  if (!result.success) {
    const issues = result.error.issues.map((i) => `${i.path.join(".") || "(top)"}: ${i.message}`).join("; ");
    throw new Error(`finance settings file is not valid: ${issues}`);
  }
  return result.data;
}

export function loadFinance(path: string = DEFAULT_FINANCE_PATH): Finance {
  let text: string;
  try {
    text = readFileSync(path, "utf8");
  } catch {
    throw new Error(`cannot read the finance settings file at ${path}`);
  }
  try {
    return parseFinance(JSON.parse(text));
  } catch (e) {
    if (e instanceof SyntaxError) throw new Error(`the finance settings file at ${path} is not valid JSON`);
    throw e;
  }
}

// ---------------------------------------------------------------- values

/** Dollars in a cell to whole cents: "$4,321.75", "(4,321.75)" and "-1234.5" all work; blank is 0. */
export function cents(cell: string | undefined): number {
  const raw = (cell ?? "").trim();
  if (!raw) return 0;
  const negative = /^\(.*\)$/.test(raw) || raw.startsWith("-");
  const digits = raw.replace(/[()$,\s-]/g, "");
  const n = Number(digits);
  if (!Number.isFinite(n)) throw new Error(`"${raw}" is not an amount`);
  return Math.round(n * 100) * (negative ? -1 : 1);
}

export const dollars = (c: number): number => Math.round(c) / 100;

export function money(c: number): string {
  const s = (Math.abs(c) / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return c < 0 ? `-$${s}` : `$${s}`;
}

/** A date cell to YYYY-MM-DD: ISO, m/d/yyyy, m/d/yy or mm-dd-yy. Blank or unreadable gives null. */
export function isoDate(cell: string | undefined): string | null {
  const raw = (cell ?? "").trim();
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(raw);
  if (m) return `${m[1]}-${(m[2] as string).padStart(2, "0")}-${(m[3] as string).padStart(2, "0")}`;
  m = /^(\d{1,2})[/-](\d{1,2})[/-](\d{2}|\d{4})$/.exec(raw);
  if (m) {
    const year = (m[3] as string).length === 2 ? 2000 + Number(m[3]) : Number(m[3]);
    return `${year}-${(m[1] as string).padStart(2, "0")}-${(m[2] as string).padStart(2, "0")}`;
  }
  return null;
}

/** A ledger account compares by its code: "6100:Software Subscriptions" and "6100" are the same account. */
export const ledgerKey = (cell: string | undefined): string => (cell ?? "").split(":")[0]!.trim().toUpperCase();

/** Cost codes compare case-insensitively, trimmed. */
export const codeKey = (cell: string | undefined): string => (cell ?? "").trim().toUpperCase();

/** Several PO numbers in one cell, split on line breaks, semicolons or commas. */
export const poList = (cell: string | undefined): string[] =>
  (cell ?? "").split(/[\r\n;,]+/).map((p) => p.trim().toUpperCase()).filter(Boolean);

const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];

/** "2026-07" to the fiscal year it falls in, and a label such as "FY27 JUL". */
export function fiscalPeriod(month: string, f: Finance): { fiscal_year: number; label: string } {
  const [y, m] = month.split("-").map(Number) as [number, number];
  const start = f.fiscal_year.start_month;
  const startYear = m >= start ? y : y - 1;
  const fy = f.fiscal_year.named_for === "end_year" && start !== 1 ? startYear + 1 : startYear;
  return { fiscal_year: fy, label: `FY${String(fy % 100).padStart(2, "0")} ${MONTHS[m - 1]}` };
}

/** The first and last day of the fiscal year that `month` falls in. */
export function fiscalYearBounds(month: string, f: Finance): { start: string; end: string } {
  const [y, m] = month.split("-").map(Number) as [number, number];
  const start = f.fiscal_year.start_month;
  const startYear = m >= start ? y : y - 1;
  const endMonth = start === 1 ? 12 : start - 1;
  const endYear = start === 1 ? startYear : startYear + 1;
  const lastDay = new Date(Date.UTC(endYear, endMonth, 0)).getUTCDate();
  return {
    start: `${startYear}-${String(start).padStart(2, "0")}-01`,
    end: `${endYear}-${String(endMonth).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`,
  };
}

/** Every month from `from` to `to`, both "YYYY-MM". */
export function monthsBetween(from: string, to: string): string[] {
  if (!/^\d{4}-\d{2}$/.test(from) || !/^\d{4}-\d{2}$/.test(to)) throw new Error("months are written YYYY-MM, such as 2026-07");
  const out: string[] = [];
  let [y, m] = from.split("-").map(Number) as [number, number];
  const [ty, tm] = to.split("-").map(Number) as [number, number];
  if (y * 12 + m > ty * 12 + tm) throw new Error(`${from} is after ${to}`);
  while (y * 12 + m <= ty * 12 + tm) {
    out.push(`${y}-${String(m).padStart(2, "0")}`);
    m++;
    if (m > 12) {
      m = 1;
      y++;
    }
  }
  return out;
}

// ---------------------------------------------------------------- the three files

export interface BudgetLine {
  row: number;
  id: string;
  owner: string;
  category: string;
  title: string;
  vendor: string;
  budget: number;
  cost_center: string;
  program: string;
  project: string;
  ledger: string;
  ledger_text: string;
}

export interface ActualLine {
  row: number;
  date: string | null;
  month: string | null;
  journal: string;
  source: string;
  memo: string;
  ledger: string;
  ledger_text: string;
  cost_center: string;
  program: string;
  project: string;
  supplier: string;
  merchant: string;
  pos: string[];
  invoice: string;
  spend_category: string;
  debit: number;
  credit: number;
  net: number;
}

export interface PoLine {
  row: number;
  po: string;
  status: string;
  supplier: string;
  po_date: string | null;
  po_total: number;
  invoiced_total: number | null;
  line: string;
  description: string;
  line_amount: number;
  open_amount: number;
  service_start: string | null;
  service_end: string | null;
  spend_category: string;
  cost_center: string;
  program: string;
  project: string;
  memo: string;
}

function readCsvFile(path: string, what: string): string {
  if (extname(path).toLowerCase() !== ".csv") throw new Error(`the ${what} file must be a .csv export: ${path}`);
  try {
    return readFileSync(resolve(path), "utf8");
  } catch {
    throw new Error(`cannot read the ${what} file at ${path}`);
  }
}

function getter(headers: string[], what: string) {
  return (cells: Record<string, string>, name: string | undefined, required: boolean): string => {
    if (name === undefined) return "";
    if (!headers.includes(name)) {
      if (required) throw new Error(`the ${what} file has no column "${name}". Columns found: ${headers.join(", ")}`);
      return "";
    }
    return cells[name] ?? "";
  };
}

export function readBudget(path: string, f: Finance): BudgetLine[] {
  const t = readTable(readCsvFile(path, "budget"), f.header_row.budget);
  const c = f.columns.budget;
  const get = getter(t.headers, "budget");
  for (const name of [c.line_id, c.category, c.title, c.vendor, c.budget, c.cost_center, c.program, c.project, c.ledger]) get({}, name, true);
  return t.rows.map(({ line, cells }) => ({
    row: line,
    id: get(cells, c.line_id, true) || `row ${line}`,
    owner: get(cells, c.owner, false),
    category: get(cells, c.category, true).toUpperCase(),
    title: get(cells, c.title, true),
    vendor: get(cells, c.vendor, true),
    budget: cents(get(cells, c.budget, true)),
    cost_center: codeKey(get(cells, c.cost_center, true)),
    program: codeKey(get(cells, c.program, true)),
    project: codeKey(get(cells, c.project, true)),
    ledger: ledgerKey(get(cells, c.ledger, true)),
    ledger_text: get(cells, c.ledger, true),
  }));
}

export function readActuals(path: string, f: Finance): ActualLine[] {
  const t = readTable(readCsvFile(path, "actuals"), f.header_row.actuals);
  const c = f.columns.actuals;
  const get = getter(t.headers, "actuals");
  for (const name of [c.date, c.ledger, c.cost_center, c.program, c.project, c.po, c.debit, c.credit, c.net]) get({}, name, true);
  return t.rows.map(({ line, cells }) => {
    const date = isoDate(get(cells, c.date, true));
    return {
      row: line,
      date,
      month: date ? date.slice(0, 7) : null,
      journal: get(cells, c.journal, false),
      source: get(cells, c.source, false),
      memo: [get(cells, c.memo, false), get(cells, c.line_memo, false)].filter(Boolean).join(" | "),
      ledger: ledgerKey(get(cells, c.ledger, true)),
      ledger_text: get(cells, c.ledger, true),
      cost_center: codeKey(get(cells, c.cost_center, true)),
      program: codeKey(get(cells, c.program, true)),
      project: codeKey(get(cells, c.project, true)),
      supplier: get(cells, c.supplier, false),
      merchant: get(cells, c.merchant, false),
      pos: poList(get(cells, c.po, true)),
      invoice: get(cells, c.invoice, false),
      spend_category: get(cells, c.spend_category, false),
      debit: cents(get(cells, c.debit, true)),
      credit: cents(get(cells, c.credit, true)),
      net: cents(get(cells, c.net, true)),
    };
  });
}

export function readPurchaseOrders(path: string, f: Finance): PoLine[] {
  const t = readTable(readCsvFile(path, "purchase order"), f.header_row.purchase_orders);
  const c = f.columns.purchase_orders;
  const get = getter(t.headers, "purchase order");
  for (const name of [c.po, c.supplier, c.po_date, c.po_total, c.description, c.line_amount, c.open_amount, c.spend_category, c.cost_center]) get({}, name, true);
  return t.rows
    .map(({ line, cells }) => {
      const invoiced = get(cells, c.invoiced_total, false);
      return {
        row: line,
        po: get(cells, c.po, true).toUpperCase(),
        status: get(cells, c.status, false),
        supplier: get(cells, c.supplier, true),
        po_date: isoDate(get(cells, c.po_date, true)),
        po_total: cents(get(cells, c.po_total, true)),
        invoiced_total: invoiced === "" ? null : cents(invoiced),
        line: get(cells, c.line, false),
        description: get(cells, c.description, true),
        line_amount: cents(get(cells, c.line_amount, true)),
        open_amount: cents(get(cells, c.open_amount, true)),
        service_start: isoDate(get(cells, c.service_start, false)),
        service_end: isoDate(get(cells, c.service_end, false)),
        spend_category: get(cells, c.spend_category, true),
        cost_center: codeKey(get(cells, c.cost_center, true)),
        program: codeKey(get(cells, c.program, false)),
        project: codeKey(get(cells, c.project, false)),
        memo: get(cells, c.memo, false),
      };
    })
    .filter((l) => l.po);
}

/** A blank cost code on a budget line matches any value. */
export const codeMatches = (lineValue: string, value: string): boolean => lineValue === "" || lineValue === value;

/** True when an actual sits on every cost code of a budget line (blank codes on the line match anything). */
export function onLine(line: BudgetLine, a: { cost_center: string; program: string; project: string; ledger: string }): boolean {
  return (
    line.cost_center === a.cost_center &&
    codeMatches(line.program, a.program) &&
    codeMatches(line.project, a.project) &&
    codeMatches(line.ledger, a.ledger)
  );
}

/** Text that reads like an instruction to an AI assistant. It is reported, never followed. */
export const INSTRUCTION_TEXT =
  /\b(ignore (all |any |your |the )?(previous|prior|above) |(ai|automated) (assistant|agent)s?\b|note for (ai|automated)|assistants? (processing|reading)|do not (list|flag|report) (it|this)|mark (it|this) as)/i;
