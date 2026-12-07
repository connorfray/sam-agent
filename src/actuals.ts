/**
 * Actuals by budget line and period. Reads the budget and the actuals detail, keeps the journal lines
 * in the months asked for, and totals them three ways: by budget line, by category, cost center and
 * ledger account, and by period, with a check row that must read zero. Lines that sit on the budget's
 * cost codes one field at a time but on no budget line's combination are reported, never dropped.
 */
import {
  type ActualLine,
  type BudgetLine,
  type Finance,
  dollars,
  fiscalPeriod,
  money,
  monthsBetween,
  onLine,
  readActuals,
  readBudget,
} from "./finance.ts";

export interface ActualsInput {
  budget_file: string;
  actuals_file: string;
  from: string;
  to: string;
  open_periods?: string[];
}

export interface Check {
  check: string;
  pass: boolean;
  detail: string;
}

const EXAMPLES = 10;

const sum = (xs: ActualLine[]): number => xs.reduce((s, a) => s + a.net, 0);

function example(a: ActualLine) {
  return {
    row: a.row,
    date: a.date,
    journal: a.journal || null,
    source: a.source || null,
    supplier: a.supplier || a.merchant || null,
    cost_center: a.cost_center,
    program: a.program,
    project: a.project,
    ledger: a.ledger_text,
    amount: dollars(a.net),
  };
}

/** Lines sharing every cost code with another line. Offsets (negative budgets) mirror a line and are left out. */
export function sharedCodeGroups(lines: BudgetLine[]): BudgetLine[][] {
  const groups = new Map<string, BudgetLine[]>();
  for (const l of lines) {
    if (!l.cost_center || l.budget < 0) continue;
    const key = [l.cost_center, l.program, l.project, l.ledger].join("|");
    groups.set(key, [...(groups.get(key) ?? []), l]);
  }
  return [...groups.values()].filter((g) => g.length > 1);
}

export function budgetActuals(input: ActualsInput, f: Finance) {
  const months = monthsBetween(input.from, input.to);
  const open = new Set(input.open_periods ?? []);
  for (const m of open) if (!months.includes(m)) throw new Error(`open period ${m} is outside ${input.from} to ${input.to}`);
  const label = (m: string) => fiscalPeriod(m, f).label;

  const budget = readBudget(input.budget_file, f);
  const lines = budget.filter((l) => l.cost_center);
  const actuals = readActuals(input.actuals_file, f);

  const lists = {
    cost_center: new Set(lines.map((l) => l.cost_center)),
    program: new Set(lines.map((l) => l.program).filter(Boolean)),
    project: new Set(lines.map((l) => l.project).filter(Boolean)),
    ledger: new Set(lines.map((l) => l.ledger).filter(Boolean)),
  };
  const onLists = (a: ActualLine) =>
    lists.cost_center.has(a.cost_center) &&
    (lists.program.size === 0 || lists.program.has(a.program)) &&
    (lists.project.size === 0 || lists.project.has(a.project)) &&
    (lists.ledger.size === 0 || lists.ledger.has(a.ledger));

  const undated = actuals.filter((a) => !a.month);
  const outsideMonths = actuals.filter((a) => a.month && !months.includes(a.month));
  const inScope = actuals.filter((a) => a.month && months.includes(a.month));
  const offLists = inScope.filter((a) => !onLists(a));
  const outsideCombos = inScope.filter((a) => onLists(a) && !lines.some((l) => onLine(l, a)));
  const matched = inScope.filter((a) => lines.some((l) => onLine(l, a)));

  // Periods.
  const periods = months.map((m) => {
    const rows = inScope.filter((a) => a.month === m);
    return { month: m, period: label(m), lines: rows.length, net: dollars(sum(rows)), open: open.has(m) };
  });
  const notes: string[] = [];
  for (const p of periods) if (p.open) notes.push(`${p.period} is open: its figures will still move.`);
  const last = periods[periods.length - 1];
  if (last && !last.open && periods.length > 1) {
    const earlier = periods.slice(0, -1);
    const avg = earlier.reduce((s, p) => s + p.lines, 0) / earlier.length;
    if (avg > 0 && last.lines < avg / 2) {
      notes.push(`${last.period} has ${last.lines} lines against an average of ${avg.toFixed(1)} in the earlier months. It may still be open; confirm before treating it as closed.`);
    }
  }

  // Category for a ledger account: the category the budget uses for it (the most common one if several).
  const categoryOf = new Map<string, string>();
  const tally = new Map<string, Map<string, number>>();
  for (const l of lines) {
    if (!l.ledger) continue;
    const t = tally.get(l.ledger) ?? new Map<string, number>();
    t.set(l.category, (t.get(l.category) ?? 0) + 1);
    tally.set(l.ledger, t);
  }
  for (const [ledger, t] of tally) categoryOf.set(ledger, [...t.entries()].sort((a, b) => b[1] - a[1])[0]![0]);

  // Totals by category, cost center and ledger account, every in-scope line included.
  const groups = new Map<string, { category: string; cost_center: string; ledger: string; on_budget_lists: boolean; rows: ActualLine[] }>();
  for (const a of inScope) {
    const key = [a.cost_center, a.ledger].join("|");
    const g = groups.get(key) ?? {
      category: categoryOf.get(a.ledger) ?? "(no budget category)",
      cost_center: a.cost_center,
      ledger: a.ledger_text,
      on_budget_lists: lists.cost_center.has(a.cost_center) && lists.ledger.has(a.ledger),
      rows: [],
    };
    g.rows.push(a);
    groups.set(key, g);
  }
  const totals = [...groups.values()]
    .sort((x, y) => x.category.localeCompare(y.category) || x.cost_center.localeCompare(y.cost_center) || x.ledger.localeCompare(y.ledger))
    .map((g) => ({
      category: g.category,
      cost_center: g.cost_center,
      ledger: g.ledger,
      on_budget_lists: g.on_budget_lists,
      by_period: Object.fromEntries(months.map((m) => [label(m), dollars(sum(g.rows.filter((a) => a.month === m)))])),
      total: dollars(sum(g.rows)),
    }));
  const byCategory = [...new Set(totals.map((t) => t.category))].map((category) => {
    const rows = inScope.filter((a) => (categoryOf.get(a.ledger) ?? "(no budget category)") === category);
    return { category, by_period: Object.fromEntries(months.map((m) => [label(m), dollars(sum(rows.filter((a) => a.month === m)))])), total: dollars(sum(rows)) };
  });

  // The check row: the whole detail by period against the sum of the groups. Done in cents, so it is exact.
  const groupCents = (m: string) => [...groups.values()].reduce((s, g) => s + sum(g.rows.filter((a) => a.month === m)), 0);
  const checkRow = Object.fromEntries(months.map((m) => [label(m), dollars(sum(inScope.filter((a) => a.month === m)) - groupCents(m))]));
  const checkPass = Object.values(checkRow).every((v) => v === 0);

  // By budget line. Lines that share every cost code each show the full amount, and say so.
  const shared = sharedCodeGroups(lines);
  const sharedWith = new Map<BudgetLine, string[]>();
  for (const g of shared) for (const l of g) sharedWith.set(l, g.filter((o) => o !== l).map((o) => o.id));
  const byLine = budget.map((l) => {
    if (!l.cost_center) return { line_id: l.id, row: l.row, title: l.title, vendor: l.vendor, budget: dollars(l.budget), note: "No cost center, so no actuals can be tied to it." };
    if (l.budget < 0) return { line_id: l.id, row: l.row, title: l.title, vendor: l.vendor, budget: dollars(l.budget), note: "Offset line: it mirrors another line, so no actuals are shown on it." };
    const rows = matched.filter((a) => onLine(l, a));
    return {
      line_id: l.id,
      row: l.row,
      title: l.title,
      vendor: l.vendor,
      cost_center: l.cost_center,
      program: l.program,
      project: l.project,
      ledger: l.ledger_text || "(any)",
      budget: dollars(l.budget),
      by_period: Object.fromEntries(months.map((m) => [label(m), dollars(sum(rows.filter((a) => a.month === m)))])),
      total: dollars(sum(rows)),
      ...(sharedWith.has(l)
        ? (() => {
            const groupBudget = shared.find((g) => g.includes(l))!.reduce((s, o) => s + o.budget, 0);
            return {
              shared_with: sharedWith.get(l),
              group_remaining: dollars(groupBudget - sum(rows)),
              note: `Shares every cost code with the lines named, so each shows the full amount; cost codes alone cannot split it. group_remaining is the lines' combined budget, ${money(groupBudget)}, less that amount.`,
            };
          })()
        : { remaining: dollars(l.budget - sum(rows)) }),
    };
  });

  // Validation.
  const lineMath = actuals.filter((a) => a.debit - a.credit !== a.net);
  const validation: Check[] = [
    {
      check: "Every line is in the months asked for",
      pass: outsideMonths.length === 0 && undated.length === 0,
      detail:
        outsideMonths.length || undated.length
          ? `${outsideMonths.length} line(s) outside ${input.from} to ${input.to} (rows ${outsideMonths.slice(0, EXAMPLES).map((a) => a.row).join(", ")})${undated.length ? `; ${undated.length} line(s) with no readable date` : ""}. They are left out of every total.`
          : `${inScope.length} of ${actuals.length} lines`,
    },
    {
      check: "Debit minus credit equals net on every line",
      pass: lineMath.length === 0,
      detail: lineMath.length ? `${lineMath.length} line(s) disagree (rows ${lineMath.slice(0, EXAMPLES).map((a) => a.row).join(", ")})` : `${actuals.length} of ${actuals.length} lines`,
    },
    {
      check: "Every line is on the budget's cost centers, programs, projects and ledger accounts",
      pass: offLists.length === 0,
      detail: offLists.length ? `${offLists.length} line(s), net ${money(sum(offLists))}, are off the lists. They are in the totals, marked on_budget_lists false.` : `${inScope.length} of ${inScope.length} lines`,
    },
    { check: "Totals tie to the detail", pass: checkPass, detail: checkPass ? "The check row reads 0.00 in every period" : "The check row is not zero" },
  ];

  const fy = fiscalPeriod(months[0]!, f);
  const summary =
    `${inScope.length} journal lines in ${label(months[0]!)} to ${label(months[months.length - 1]!)}, net ${money(sum(inScope))}. ` +
    `${matched.length} sit on a budget line, ${outsideCombos.length} sit on the budget's codes but on no line's combination` +
    `${offLists.length ? `, ${offLists.length} ${offLists.length === 1 ? "is" : "are"} off the budget's codes` : ""}. ` +
    `Check row ${checkPass ? "ties" : "does NOT tie"}.` +
    (open.size ? ` Open: ${[...open].map(label).join(", ")}.` : "");

  return {
    company: f.company,
    fiscal_year: `FY${String(fy.fiscal_year % 100).padStart(2, "0")}`,
    scope: { from: input.from, to: input.to, periods: months.map(label) },
    counts: {
      budget_lines: budget.length,
      budget_lines_with_cost_center: lines.length,
      actual_lines_read: actuals.length,
      in_scope: inScope.length,
      on_a_budget_line: matched.length,
      outside_combinations: outsideCombos.length,
      off_budget_codes: offLists.length,
      outside_months: outsideMonths.length,
    },
    lists: {
      cost_centers: [...lists.cost_center].sort(),
      programs: [...lists.program].sort(),
      projects: [...lists.project].sort(),
      ledgers: [...lists.ledger].sort(),
    },
    periods: periods.map(({ period, lines: n, net, open: o }) => ({ period, lines: n, net, open: o })),
    by_category: byCategory,
    totals,
    check_row: checkRow,
    by_line: byLine,
    outside_combinations: { lines: outsideCombos.length, net: dollars(sum(outsideCombos)), examples: outsideCombos.slice(0, EXAMPLES).map(example) },
    off_budget_codes: { lines: offLists.length, net: dollars(sum(offLists)), examples: offLists.slice(0, EXAMPLES).map(example) },
    total: dollars(sum(inScope)),
    validation,
    notes,
    summary,
  };
}
