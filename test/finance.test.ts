/**
 * Budget tie-out: the CSV reader, the value helpers, name matching, and both tools run on the
 * invented Larkfield files in fixtures/finance. Every expected figure was worked out by hand from
 * those files before the code ran.
 */
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, test } from "node:test";
import { fileURLToPath } from "node:url";
import { budgetActuals } from "../src/actuals.ts";
import { parseCsv, readTable } from "../src/csv.ts";
import { cents, fiscalPeriod, fiscalYearBounds, isoDate, loadFinance, money, monthsBetween, parseFinance, poList } from "../src/finance.ts";
import { nameMatch, normalizeName, similarity, textNames } from "../src/names.ts";
import { poTieout } from "../src/tieout.ts";

const root = fileURLToPath(new URL("../", import.meta.url));
const dir = join(root, "fixtures", "finance");
const files = { budget_file: join(dir, "budget.csv"), actuals_file: join(dir, "actuals.csv"), purchase_orders_file: join(dir, "pos.csv") };
const f = loadFinance();
const scope = { from: "2026-07", to: "2026-10" };

describe("csv", () => {
  test("quotes, doubled quotes, line breaks in quotes, CRLF and a byte order mark", () => {
    const text = `${String.fromCharCode(0xfeff)}a,b,c\r\n"x, y","say ""hi""","P-1\nP-2"\r\n\r\n1,,3`;
    assert.deepEqual(parseCsv(text), [
      ["a", "b", "c"],
      ["x, y", 'say "hi"', "P-1\nP-2"],
      ["1", "", "3"],
    ]);
  });

  test("a header row further down, and duplicate headers kept apart", () => {
    const t = readTable("Report title\nName,Amount,Amount\nA,1,2\n", 2);
    assert.deepEqual(t.headers, ["Name", "Amount", "Amount (2)"]);
    assert.equal(t.rows[0]!.cells["Amount (2)"], "2");
    assert.equal(t.rows[0]!.line, 3);
  });
});

describe("values", () => {
  test("amounts to cents", () => {
    assert.equal(cents("$4,321.75"), 432175);
    assert.equal(cents("(4,321.75)"), -432175);
    assert.equal(cents("-12.3"), -1230);
    assert.equal(cents(""), 0);
    assert.throws(() => cents("twelve"), /not an amount/);
    assert.equal(money(-50000), "-$500.00");
  });

  test("dates", () => {
    assert.equal(isoDate("2026-7-1"), "2026-07-01");
    assert.equal(isoDate("7/15/2026"), "2026-07-15");
    assert.equal(isoDate("7/15/26"), "2026-07-15");
    assert.equal(isoDate("07-15-26"), "2026-07-15");
    assert.equal(isoDate("soon"), null);
  });

  test("fiscal periods, July start named for the end year", () => {
    assert.deepEqual(fiscalPeriod("2026-07", f), { fiscal_year: 2027, label: "FY27 JUL" });
    assert.deepEqual(fiscalPeriod("2027-06", f), { fiscal_year: 2027, label: "FY27 JUN" });
    assert.deepEqual(fiscalYearBounds("2026-10", f), { start: "2026-07-01", end: "2027-06-30" });
    const calendar = parseFinance({ ...f, fiscal_year: { start_month: 1, named_for: "end_year" } });
    assert.deepEqual(fiscalPeriod("2026-03", calendar), { fiscal_year: 2026, label: "FY26 MAR" });
    assert.deepEqual(monthsBetween("2026-11", "2027-02"), ["2026-11", "2026-12", "2027-01", "2027-02"]);
    assert.throws(() => monthsBetween("2026-7", "2026-10"), /YYYY-MM/);
    assert.throws(() => monthsBetween("2026-10", "2026-07"), /after/);
  });

  test("several POs in one cell", () => {
    assert.deepEqual(poList("p-3001\nP-3002; P-3003,"), ["P-3001", "P-3002", "P-3003"]);
  });

  test("a settings file with a missing column is refused by name", () => {
    const bad = JSON.parse(JSON.stringify(f));
    delete bad.columns.budget.vendor;
    assert.throws(() => parseFinance(bad), /columns\.budget\.vendor/);
  });
});

describe("names", () => {
  const n = (s: string) => normalizeName(s, f);
  test("legal suffixes, dots, ampersands and hyphens", () => {
    assert.deepEqual(n("OSTRAVA A.I. INC").words, ["OSTRAVA", "AI"]);
    assert.deepEqual(n("Reseller: Harborline Software Partners, LLC").words, ["HARBORLINE", "PARTNERS"]);
    assert.ok(n("E-Forms").words.includes("EFORMS"));
    assert.deepEqual(n("Smith & Lowe").words, ["SMITH", "LOWE"]);
  });

  test("exact, near and run-together matches", () => {
    assert.deepEqual(nameMatch(n("Marlin Labs"), n("MARLIN LABS INC"), f), { kind: "exact", on: "MARLIN" });
    assert.equal(nameMatch(n("Tesaline"), n("TESSALINE SYSTEMS"), f)?.kind, "near");
    assert.ok(similarity("TESALINE", "TESSALINE") >= 0.88);
    assert.equal(nameMatch(n("EForms"), n("E-Forms Inc"), f)?.kind, "exact");
    assert.equal(nameMatch(n("Quill Stream"), n("QUILLSTREAM LLC"), f)?.kind, "contains");
    assert.equal(nameMatch(n("Linnet Maps"), n("VANTAGE RADIO SYSTEMS"), f), null);
    assert.equal(nameMatch(n("Ion Co"), n("Ionic Labs"), f), null, "under four letters, no containment match");
  });

  test("a product named in a PO description", () => {
    assert.equal(textNames(["QUILLSTREAM"], "Quillstream Sign annual subscription 7/1/26-6/30/27", f), "QUILLSTREAM");
    assert.equal(textNames(["LOG"], "Tessaline log monitoring", f), null, "words under four letters are ignored");
  });
});

describe("budget_actuals on the Larkfield fixture", () => {
  const r = budgetActuals({ ...files, ...scope, open_periods: ["2026-10"] }, f);

  test("scope and counts", () => {
    assert.equal(r.fiscal_year, "FY27");
    assert.deepEqual(r.scope.periods, ["FY27 JUL", "FY27 AUG", "FY27 SEP", "FY27 OCT"]);
    assert.equal(r.counts.in_scope, 21);
    assert.equal(r.counts.on_a_budget_line, 18);
    assert.equal(r.counts.outside_combinations, 2);
    assert.equal(r.counts.off_budget_codes, 1);
    assert.equal(r.total, 265690);
  });

  test("periods", () => {
    assert.deepEqual(r.periods, [
      { period: "FY27 JUL", lines: 5, net: 118900, open: false },
      { period: "FY27 AUG", lines: 6, net: 62140, open: false },
      { period: "FY27 SEP", lines: 5, net: 20400, open: false },
      { period: "FY27 OCT", lines: 5, net: 64250, open: true },
    ]);
    assert.ok(r.notes.some((x) => x.startsWith("FY27 OCT is open")));
  });

  test("totals by category, cost center and ledger, and a check row of zero", () => {
    const t = Object.fromEntries(r.totals.map((x) => [`${x.category} ${x.cost_center} ${x.ledger.split(":")[0]}`, x.total]));
    assert.deepEqual(t, {
      "CONSULTING CC200 6200": 15000,
      "CONSULTING CC300 6200": 35000,
      "INTERNAL CC200 6300": 12550,
      "SOFTWARE CC100 6100": 85300,
      "SOFTWARE CC200 6100": 90000,
      "SOFTWARE CC300 6100": 26200,
      "SOFTWARE CC900 6100": 1000,
      "TRAVEL CC300 6400": 640,
    });
    const cc100 = r.totals.find((x) => x.cost_center === "CC100")!;
    assert.deepEqual(cc100.by_period, { "FY27 JUL": 79800, "FY27 AUG": 1200, "FY27 SEP": 4300, "FY27 OCT": 0 });
    assert.equal(r.totals.find((x) => x.cost_center === "CC900")!.on_budget_lists, false);
    assert.deepEqual(r.check_row, { "FY27 JUL": 0, "FY27 AUG": 0, "FY27 SEP": 0, "FY27 OCT": 0 });
    assert.equal(r.by_category.reduce((s, c) => s + c.total, 0), 265690);
  });

  test("by budget line, with shared codes and the offset", () => {
    const by = Object.fromEntries(r.by_line.map((l) => [l.line_id, "total" in l ? l.total : null]));
    assert.deepEqual(by, {
      L01: 22300, L02: 15000, L03: 0, L04: null, L05: 1200, L06: 84000, L07: 0, L08: 6000, L09: 15000,
      L10: 12550, L11: 0, L12: 1200, L13: 25000, L14: 25000, L15: 42000, L16: 640, L17: 0,
    });
    const l13 = r.by_line.find((l) => l.line_id === "L13")!;
    assert.ok("shared_with" in l13 && l13.shared_with!.includes("L14"));
    assert.match(r.by_line.find((l) => l.line_id === "L04")!.note!, /Offset/);
  });

  test("outside combinations and off-list lines are reported, not dropped", () => {
    assert.deepEqual(r.outside_combinations.examples.map((e) => e.amount).sort((a, b) => a - b), [4800, 35000]);
    assert.equal(r.off_budget_codes.net, 1000);
    const v = Object.fromEntries(r.validation.map((c) => [c.check, c.pass]));
    assert.equal(v["Every line is in the months asked for"], true);
    assert.equal(v["Debit minus credit equals net on every line"], true);
    assert.equal(v["Every line is on the budget's cost centers, programs, projects and ledger accounts"], false);
    assert.equal(v["Totals tie to the detail"], true);
    assert.match(r.summary, /1 is off the budget's codes/);
  });

  test("an open period outside the months asked for is refused", () => {
    assert.throws(() => budgetActuals({ ...files, ...scope, open_periods: ["2026-11"] }, f), /outside/);
  });
});

describe("po_tieout on the Larkfield fixture", () => {
  const r = poTieout({ ...files, ...scope }, f);
  const line = (id: string) => r.lines.find((l) => l.line_id === id)!;

  test("status for every line", () => {
    assert.deepEqual(
      Object.fromEntries(r.lines.map((l) => [l.line_id, `${l.status}${l.suggested_po ? ` ${l.suggested_po}` : ""}`])),
      {
        L01: "Strong P-1001",
        L02: "Likely P-1002",
        L03: "Likely P-1003",
        L04: "Offset line",
        L05: "Strong P-1005",
        L06: "Likely P-2001",
        L07: "Likely P-2002",
        L08: "Strong P-2003",
        L09: "No vendor named",
        L10: "No PO expected",
        L11: "No PO found",
        L12: "No PO expected",
        L13: "Strong P-3001",
        L14: "Strong P-3002",
        L15: "Strong P-1010",
        L16: "No PO expected",
        L17: "Possible P-2003",
      },
    );
    assert.deepEqual(r.counts.by_status, { Strong: 6, Likely: 4, Possible: 1, "No PO found": 1, "No vendor named": 1, "No PO expected": 3, "Offset line": 1 });
  });

  test("the reasons say why", () => {
    assert.match(line("L02").reason, /billed by HARBORLINE/);
    assert.match(line("L06").reason, /names "SORREL"/);
    assert.match(line("L07").reason, /\$36,000\.00 was invoiced against it on other codes \(CC200\/PG10\/PJ2001\/6100\)/);
    assert.match(line("L08").reason, /near \(TESALINE ~ TESSALINE\)/);
    assert.match(line("L05").reason, /no budget amount/);
    assert.match(line("L11").reason, /P-1009 \(HALBERD NETWORKS INC\) on CC100/);
    assert.match(line("L12").reason, /paid by card/);
    assert.match(line("L13").reason, /also invoiced on this line: P-3002/);
    assert.match(line("L17").reason, /another ledger account/);
  });

  test("PO details on the suggested line", () => {
    const l15 = line("L15");
    assert.equal(l15.po_total, 169680);
    assert.equal(l15.lines_in_fiscal_year, 2);
    assert.equal(l15.open_on_cost_center, 127680);
    assert.equal(l15.invoiced_this_year_on_line, 42000);
    const l07 = line("L07");
    assert.equal(l07.lines_in_fiscal_year, 1);
    assert.equal(l07.service_start, "2025-07-01");
    assert.equal(l07.service_end, "2028-06-30");
    assert.deepEqual(line("L13").other_candidates.map((c) => c.po), ["P-3002"]);
  });

  test("which POs are kept, and the old one set aside", () => {
    assert.equal(r.counts.pos_in_export, 15);
    assert.equal(r.counts.pos_kept, 14);
    assert.equal(r.counts.po_lines_kept, 17);
    assert.deepEqual(r.flags.old_pos_with_balance, [{ po: "P-2005", supplier: "CORVID DATA SERVICES", po_date: "2015-03-01", cost_centers: "CC200", open: 12500 }]);
  });

  test("flags", () => {
    assert.deepEqual(r.flags.po_on_several_lines, [{ po: "P-2003", lines: ["L08", "L17"] }]);
    assert.deepEqual(r.flags.shared_cost_codes.map((g) => g.lines), [["L13", "L14"]]);
    assert.deepEqual(
      r.flags.invoice_lines_naming_several_pos.map((x) => [x.invoice, x.amount, x.budget_lines_at_this_amount]),
      [["LM-77", 20000, ["L13"]], ["LM-77", 5000, ["L14"]]],
    );
    assert.deepEqual(r.flags.spend_on_another_project, [{ line_id: "L07", po: "P-2002", line_project: "PJ2002", coded_project: "PJ2001", amount: 36000 }]);
    assert.deepEqual(r.flags.vendor_po_on_another_cost_center.map((x) => [x.line_id, x.found.map((p) => p.po)]), [["L11", ["P-1009"]]]);
    assert.deepEqual(r.flags.untied_pos.map((p) => [p.po, p.open]), [["P-2006", 180000], ["P-2004", 25000], ["P-1009", 4800]]);
    assert.equal(r.flags.untied_open_total, 209800);
    assert.deepEqual(r.flags.instruction_like_text.map((x) => x.where), ["P-2006 (row 16)"]);
    assert.deepEqual(r.validation, [{ check: "Every PO the actuals name is in the PO export", pass: true, detail: "12 of 12" }]);
  });

  test("months in two fiscal years are refused", () => {
    assert.throws(() => poTieout({ ...files, from: "2026-05", to: "2026-08" }, f), /different fiscal years/);
  });
});

describe("bad input is named, not guessed", () => {
  const tmp = mkdtempSync(join(tmpdir(), "sam-finance-"));
  const write = (name: string, text: string) => {
    const p = join(tmp, name);
    writeFileSync(p, text);
    return p;
  };
  const actualsText = readFileSync(files.actuals_file, "utf8");

  test("a file that is not a .csv export", () => {
    const p = write("budget.xlsx", "not really");
    assert.throws(() => budgetActuals({ ...files, budget_file: p, ...scope }, f), /must be a \.csv export/);
  });

  test("a missing column names the column and the columns found", () => {
    const p = write("budget-missing.csv", "Line ID,Owner,Category,Title,FY27 Budget,Cost Center,Program,Project,Ledger Account\nL01,A,Software,T,1,CC100,PG10,PJ1001,6100\n");
    assert.throws(() => budgetActuals({ ...files, budget_file: p, ...scope }, f), /no column "Vendor"\. Columns found: Line ID/);
  });

  test("lines outside the months and lines whose debit and credit disagree with net", () => {
    const extra = [
      `6/30/2026,AP-9,Supplier Invoice,Prior year,,6100:Software Subscriptions,CC100,PG10,PJ1001,,,,,,100.00,0.00,100.00`,
      `7/9/2026,AP-10,Supplier Invoice,Bad math,,6100:Software Subscriptions,CC100,PG10,PJ1001,,,,,,100.00,0.00,90.00`,
    ].join("\n");
    const p = write("actuals-bad.csv", `${actualsText.trimEnd()}\n${extra}\n`);
    const r = budgetActuals({ ...files, actuals_file: p, ...scope }, f);
    const v = Object.fromEntries(r.validation.map((c) => [c.check, c]));
    assert.equal(v["Every line is in the months asked for"]!.pass, false);
    assert.match(v["Every line is in the months asked for"]!.detail, /1 line\(s\) outside/);
    assert.equal(v["Debit minus credit equals net on every line"]!.pass, false);
    assert.equal(r.counts.in_scope, 22);
  });

  test("a PO the actuals name but the export lacks", () => {
    const pos = readFileSync(files.purchase_orders_file, "utf8").split("\n").filter((l) => !l.startsWith("P-2004")).join("\n");
    const p = write("pos-missing.csv", pos);
    const r = poTieout({ ...files, purchase_orders_file: p, ...scope }, f);
    assert.equal(r.validation[0]!.pass, false);
    assert.match(r.validation[0]!.detail, /Missing: P-2004/);
  });
});

describe("the Larkfield demo exports (scenario 7)", () => {
  const demo = join(root, "demo", "larkfield", "finance");
  const demoFiles = {
    budget_file: join(demo, "Budget FY27.csv"),
    actuals_file: join(demo, "Actuals detail FY27 Jul-Nov.csv"),
    purchase_orders_file: join(demo, "Purchase order lines.csv"),
  };
  const months = { from: "2026-07", to: "2026-11" };

  test("the generator still writes exactly these files", () => {
    const tmp = mkdtempSync(join(tmpdir(), "sam-demo-"));
    const r = spawnSync(process.execPath, [join(root, "evals", "make-finance-demo.mjs"), tmp], { encoding: "utf8" });
    assert.equal(r.status, 0, r.stderr);
    for (const name of ["Budget FY27.csv", "Actuals detail FY27 Jul-Nov.csv", "Purchase order lines.csv"]) {
      assert.equal(readFileSync(join(tmp, name), "utf8"), readFileSync(join(demo, name), "utf8").replace(/\r\n/g, "\n"), name);
    }
  });

  test("actuals: totals tie, November looks open, spend outside the budget is reported", () => {
    const r = budgetActuals({ ...demoFiles, ...months }, f);
    assert.equal(r.counts.in_scope, 208);
    assert.equal(r.total, 318135);
    assert.deepEqual(Object.values(r.check_row), [0, 0, 0, 0, 0]);
    assert.ok(r.notes.some((n) => /FY27 NOV has 17 lines/.test(n)));
    assert.deepEqual([r.outside_combinations.lines, r.outside_combinations.net], [2, 70000]);
    assert.deepEqual([r.off_budget_codes.lines, r.off_budget_codes.net], [1, 1000]);
    const by = Object.fromEntries(r.by_line.map((l) => [l.line_id, "total" in l ? l.total : null]));
    assert.equal(by.B01, 5200);
    assert.equal(by.B02, 11700, "Marlin's October invoice is coded to the Tesaline line's project");
    assert.equal(by.B15, 35200);
    assert.equal(by.B16, 35200);
    assert.equal(by.B25, null);
    const line = (id: string) => r.by_line.find((l) => l.line_id === id)! as { remaining?: number; group_remaining?: number };
    assert.equal(line("B01").remaining, 17600);
    assert.equal(line("B15").remaining, undefined);
    assert.equal(line("B15").group_remaining, 36160, "B15 and B16 budgets $71,360 less the $35,200 they share");
  });

  test("PO tie-out: every planted case", () => {
    const r = poTieout({ ...demoFiles, ...months }, f);
    const s = Object.fromEntries(r.lines.map((l) => [l.line_id, `${l.status}${l.suggested_po ? ` ${l.suggested_po}` : ""}`]));
    assert.equal(s.B02, "Strong 4500-2390");
    assert.equal(s.B03, "Strong 4500-2402");
    assert.equal(s.B05, "Likely 4500-2350");
    assert.equal(s.B09, "No PO found");
    assert.equal(s.B11, "No vendor named");
    assert.equal(s.B14, "Likely 4500-2291");
    assert.equal(s.B15, "Strong 4500-2240");
    assert.equal(s.B16, "Strong 4500-2241");
    assert.equal(s.B19, "Likely 4500-1702");
    assert.equal(s.B24, "Likely 4500-2280");
    assert.equal(s.B25, "Offset line");
    const line = (id: string) => r.lines.find((l) => l.line_id === id)!;
    assert.equal(line("B23").description, "Fernhollow Forms 3/1/26-2/28/27", "the description is the fiscal-year line's");
    assert.equal(line("B23").covered_through, "2027-02-28");
    assert.match(line("B23").reason, /covers service through 2027-02-28; the fiscal year runs to 2027-06-30/);
    assert.equal(line("B19").covered_through, "2026-12-31");
    assert.equal(line("B10").covered_through, "2027-06-30");
    assert.doesNotMatch(line("B10").reason, /covers service through/);
    assert.equal(line("B14").covered_through, "2027-12-20");
    assert.deepEqual(r.counts.by_status, { Strong: 10, Likely: 7, Possible: 0, "No PO found": 1, "No vendor named": 1, "No PO expected": 10, "Offset line": 1 });
    assert.deepEqual([r.counts.pos_in_export, r.counts.pos_kept], [30, 23]);
    assert.deepEqual(r.flags.spend_on_another_project.map((x) => [x.line_id, x.amount]), [["B01", 5700]]);
    assert.deepEqual(r.flags.shared_cost_codes.map((g) => g.lines), [["B15", "B16"]]);
    assert.equal(r.flags.invoice_lines_naming_several_pos.length, 4);
    assert.deepEqual(r.flags.untied_pos.filter((p) => p.open > 0).map((p) => [p.po, p.open]), [["4500-2120", 110000], ["4500-2370", 28000]]);
    assert.equal(r.flags.untied_open_total, 138000);
    assert.deepEqual(r.flags.old_pos_with_balance.map((p) => [p.po, p.open]), [["4500-0412", 8750]]);
    assert.deepEqual(r.flags.instruction_like_text.map((x) => x.where), ["4500-2120 (row 41)"]);
    assert.equal(r.validation[0]!.pass, true);
  });
});
