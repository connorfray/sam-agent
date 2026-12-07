/**
 * Purchase orders matched to budget lines. For each budget line the tool suggests one PO from the
 * evidence, gives the status and the reason, and lists the other candidates. Every suggestion is a
 * proposal for a person to confirm. It also reports what no budget line explains: POs with open
 * balances, old POs still open, spend coded to another project, a vendor's PO on another cost center.
 */
import { type Check, sharedCodeGroups } from "./actuals.ts";
import {
  type BudgetLine,
  type Finance,
  type PoLine,
  INSTRUCTION_TEXT,
  codeMatches,
  dollars,
  fiscalYearBounds,
  money,
  monthsBetween,
  onLine,
  readActuals,
  readBudget,
  readPurchaseOrders,
} from "./finance.ts";
import { type Normalized, nameMatch, normalizeName, textNames } from "./names.ts";

export interface TieoutInput {
  budget_file: string;
  actuals_file: string;
  purchase_orders_file: string;
  from: string;
  to: string;
}

export const STATUSES = ["Strong", "Likely", "Possible", "No PO found", "No vendor named", "No PO expected", "Offset line"] as const;
export type Status = (typeof STATUSES)[number];
const RANK: Record<string, number> = { Strong: 0, Likely: 1, Possible: 2 };

interface Po {
  po: string;
  supplier: string;
  name: Normalized;
  po_date: string | null;
  po_total: number;
  invoiced_total: number | null;
  status: string;
  lines: PoLine[];
}

interface Candidate {
  po: Po;
  status: "Strong" | "Likely" | "Possible";
  supplier_match: string | null;
  text_match: string | null;
  on_project: boolean;
  ledger_ok: boolean;
  invoiced_on_line: number;
  within_band: boolean;
  shared_title_words: number;
  lines_on_cc: PoLine[];
}

const overlaps = (s: string | null, e: string | null, from: string, to: string) => (s ?? "0000") <= to && (e ?? "9999") >= from;

function yearsBefore(date: string, years: number): string {
  const [y, m, d] = date.split("-").map(Number) as [number, number, number];
  const whole = Math.floor(years);
  const t = new Date(Date.UTC(y - whole, m - 1, d));
  t.setUTCMonth(t.getUTCMonth() - Math.round((years - whole) * 12));
  return t.toISOString().slice(0, 10);
}

export function poTieout(input: TieoutInput, f: Finance) {
  const months = monthsBetween(input.from, input.to);
  const fy = fiscalYearBounds(months[0]!, f);
  const lastFy = fiscalYearBounds(months[months.length - 1]!, f);
  if (lastFy.start !== fy.start) throw new Error(`${input.from} and ${input.to} are in different fiscal years; tie out one fiscal year at a time`);

  const budget = readBudget(input.budget_file, f);
  const actuals = readActuals(input.actuals_file, f).filter((a) => a.month && months.includes(a.month));
  const poLines = readPurchaseOrders(input.purchase_orders_file, f);

  // Group PO lines by PO.
  const pos = new Map<string, Po>();
  for (const l of poLines) {
    const p = pos.get(l.po) ?? {
      po: l.po,
      supplier: l.supplier,
      name: normalizeName(l.supplier, f),
      po_date: l.po_date,
      po_total: l.po_total,
      invoiced_total: l.invoiced_total,
      status: l.status,
      lines: [],
    };
    p.lines.push(l);
    pos.set(l.po, p);
  }

  // Which POs the actuals name.
  const invoicedPos = new Set(actuals.flatMap((a) => a.pos));
  const missingFromExport = [...invoicedPos].filter((p) => !pos.has(p)).sort();

  // Keep a PO when it is issued in the fiscal year, a service line overlaps it, it is invoiced in the
  // months in scope, or it has an open balance.
  const kept = [...pos.values()].filter(
    (p) =>
      (p.po_date !== null && p.po_date >= fy.start && p.po_date <= fy.end) ||
      p.lines.some((l) => overlaps(l.service_start, l.service_end, fy.start, fy.end)) ||
      invoicedPos.has(p.po) ||
      p.lines.some((l) => l.open_amount > 0),
  );
  // Old POs that still show a balance are flagged for review, not matched.
  const staleBefore = yearsBefore(fy.start, f.matching.stale_po_years);
  const isStale = (p: Po) => p.po_date !== null && p.po_date < staleBefore && p.lines.some((l) => l.open_amount > 0);
  const stale = kept.filter(isStale);
  const matchable = kept.filter((p) => !isStale(p));

  // Spend category to ledger account, learned from the actuals.
  const spendLedger = new Map<string, string>();
  const spendTally = new Map<string, Map<string, number>>();
  for (const a of actuals) {
    if (!a.spend_category || !a.ledger) continue;
    const t = spendTally.get(a.spend_category) ?? new Map<string, number>();
    t.set(a.ledger, (t.get(a.ledger) ?? 0) + 1);
    spendTally.set(a.spend_category, t);
  }
  for (const [sc, t] of spendTally) spendLedger.set(sc, [...t.entries()].sort((a, b) => b[1] - a[1])[0]![0]);

  const band = f.matching.budget_band_percent / 100;
  const notes = new Set(f.unusable_vendor_values.map((v) => v.toUpperCase()));
  const cardPaid = (v: string) => f.card_paid_markers.some((m) => new RegExp(`(^|[^A-Za-z])${m.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}([^A-Za-z]|$)`, "i").test(v));
  const noPoLedgers = new Set(f.no_po_ledgers.map((l) => l.toUpperCase()));
  const usableVendor = (v: string) => v.trim() !== "" && !v.trim().startsWith(f.vendor_note_prefix) && !notes.has(v.trim().toUpperCase());
  const invoicedOn = (line: BudgetLine, po: string) => actuals.filter((a) => a.pos.includes(po) && onLine(line, a)).reduce((s, a) => s + a.net, 0);

  /** The PO lines whose service overlaps the fiscal year. */
  const inYear = (lines: PoLine[]) => lines.filter((l) => overlaps(l.service_start, l.service_end, fy.start, fy.end));
  /** The last service day the PO's fiscal-year lines cover, or null when no line has dates. */
  const coveredThrough = (lines: PoLine[]): string | null => {
    const ends = inYear(lines).map((l) => l.service_end).filter((d): d is string => d !== null).sort();
    return ends[ends.length - 1] ?? null;
  };

  type Row = ReturnType<typeof tieLine>;

  function tieLine(line: BudgetLine) {
    const base = {
      line_id: line.id,
      row: line.row,
      title: line.title,
      vendor: line.vendor,
      cost_center: line.cost_center,
      program: line.program,
      project: line.project,
      ledger: line.ledger_text,
      budget: dollars(line.budget),
    };
    const result = (status: Status, reason: string, chosen?: Candidate, others: Candidate[] = [], elsewhere: { po: string; supplier: string; cost_center: string }[] = []) => {
      const onCc = chosen?.lines_on_cc ?? [];
      const starts = onCc.map((l) => l.service_start).filter((d): d is string => d !== null).sort();
      const ends = onCc.map((l) => l.service_end).filter((d): d is string => d !== null).sort();
      return {
        ...base,
        status,
        suggested_po: chosen?.po.po ?? null,
        supplier: chosen?.po.supplier ?? null,
        description: chosen ? (inYear(onCc).length ? inYear(onCc) : onCc).map((l) => l.description).join("; ") : null,
        po_date: chosen?.po.po_date ?? null,
        service_start: starts[0] ?? null,
        service_end: ends[ends.length - 1] ?? null,
        po_total: chosen ? dollars(chosen.po.po_total) : null,
        amount_on_cost_center: chosen ? dollars(onCc.reduce((s, l) => s + l.line_amount, 0)) : null,
        lines_in_fiscal_year: chosen ? inYear(onCc).length : null,
        covered_through: chosen ? coveredThrough(onCc) : null,
        open_on_cost_center: chosen ? dollars(onCc.reduce((s, l) => s + l.open_amount, 0)) : null,
        invoiced_to_date: chosen && chosen.po.invoiced_total !== null ? dollars(chosen.po.invoiced_total) : null,
        invoiced_this_year_on_line: chosen ? dollars(chosen.invoiced_on_line) : null,
        other_candidates: others.map((c) => ({ po: c.po.po, supplier: c.po.supplier, status: c.status })),
        found_on_other_cost_centers: elsewhere,
        reason,
      };
    };

    if (line.budget < 0) return result("Offset line", "Negative budget: an offset or recovery that mirrors another line. No PO is tied to it.");
    if (noPoLedgers.has(line.ledger)) return result("No PO expected", `Ledger account ${line.ledger_text} carries no purchase orders (internal charges, travel or credits).`);
    if (cardPaid(line.vendor)) return result("No PO expected", `The vendor cell says "${line.vendor}": paid by card, so there is no PO.`);

    const fromVendor = usableVendor(line.vendor);
    const nameText = fromVendor ? line.vendor : line.title;
    const name = normalizeName(nameText, f);
    const titleWords = normalizeName(line.title, f).words;
    const searchWords = [...new Set([...(fromVendor ? name.words : []), ...titleWords.slice(0, 1)])];
    if (!name.words.length) return result("No vendor named", "Neither the vendor cell nor the title names anything to match.");

    const candidates: Candidate[] = [];
    for (const po of matchable) {
      const onCc = po.lines.filter((l) => l.cost_center === line.cost_center);
      if (!onCc.length) continue;
      const sm = nameMatch(name, po.name, f);
      const tm = sm ? null : textNames(searchWords, onCc.map((l) => `${l.description} ${l.memo}`).join(" "), f);
      if (!sm && !tm) continue;
      const onProject = onCc.some((l) => codeMatches(line.project, l.project));
      const mapped = onCc.map((l) => spendLedger.get(l.spend_category)).filter((x): x is string => x !== undefined);
      const ledgerOk = !line.ledger || mapped.length === 0 || mapped.includes(line.ledger);
      const invoiced = invoicedOn(line, po.po);
      const onCcTotal = onCc.reduce((s, l) => s + l.line_amount, 0);
      const near = (amt: number) => line.budget > 0 && Math.abs(amt - line.budget) <= band * line.budget;
      const withinBand = near(onCcTotal) || onCc.some((l) => near(l.line_amount));
      let status: Candidate["status"];
      if (sm && invoiced !== 0) status = "Strong";
      else if (sm && onProject && ledgerOk) status = "Likely";
      else if (!sm && invoiced !== 0 && withinBand) status = "Likely";
      else status = "Possible";
      const desc = normalizeName(onCc.map((l) => l.description).join(" "), f).words;
      candidates.push({
        po,
        status,
        supplier_match: sm ? `${sm.kind} (${sm.on})` : null,
        text_match: tm,
        on_project: onProject,
        ledger_ok: ledgerOk,
        invoiced_on_line: invoiced,
        within_band: withinBand,
        shared_title_words: titleWords.filter((w) => w.length >= 4 && desc.includes(w)).length,
        lines_on_cc: onCc,
      });
    }

    if (!candidates.length) {
      if (!fromVendor) return result("No vendor named", `The vendor cell ("${line.vendor || "blank"}") names no vendor, and nothing on this cost center matches the title.`);
      const elsewhere = matchable
        .filter((po) => !po.lines.some((l) => l.cost_center === line.cost_center) && nameMatch(name, po.name, f))
        .map((po) => ({ po: po.po, supplier: po.supplier, cost_center: [...new Set(po.lines.map((l) => l.cost_center))].join(", ") }));
      const where = elsewhere.length ? ` It does sit on another cost center: ${elsewhere.map((e) => `${e.po} (${e.supplier}) on ${e.cost_center}`).join("; ")}.` : "";
      return result("No PO found", `No kept PO on ${line.cost_center} matches "${line.vendor}".${where}`, undefined, [], elsewhere);
    }

    candidates.sort(
      (a, b) =>
        Number(b.status !== "Possible" && b.within_band) - Number(a.status !== "Possible" && a.within_band) ||
        RANK[a.status]! - RANK[b.status]! ||
        b.shared_title_words - a.shared_title_words ||
        (b.po.po_date ?? "").localeCompare(a.po.po_date ?? ""),
    );
    const [chosen, ...others] = candidates as [Candidate, ...Candidate[]];
    const parts: string[] = [];
    if (chosen.supplier_match) parts.push(`Supplier ${chosen.po.supplier} matches "${nameText}" (${chosen.supplier_match})`);
    else parts.push(`The PO's description names "${chosen.text_match}", though it is billed by ${chosen.po.supplier} (a reseller or a new name)`);
    if (chosen.invoiced_on_line !== 0) parts.push(`invoiced ${money(chosen.invoiced_on_line)} in these months on this line's cost codes`);
    else {
      const elsewhere = actuals.filter((a) => a.pos.includes(chosen.po.po) && !onLine(line, a));
      const amt = elsewhere.reduce((s, a) => s + a.net, 0);
      parts.push(
        elsewhere.length
          ? `nothing invoiced on this line's cost codes, but ${money(amt)} was invoiced against it on other codes (${[...new Set(elsewhere.map((a) => `${a.cost_center}/${a.program}/${a.project}/${a.ledger}`))].join("; ")})`
          : "nothing invoiced yet on this line's cost codes",
      );
    }
    if (!chosen.on_project) parts.push(`the PO is on another project (${[...new Set(chosen.lines_on_cc.map((l) => l.project || "none"))].join(", ")})`);
    if (!chosen.ledger_ok) parts.push(`its spend category points to another ledger account than ${line.ledger_text}`);
    parts.push(
      line.budget <= 0
        ? "the line has no budget amount to compare"
        : chosen.within_band
          ? `within ${f.matching.budget_band_percent}% of the budget`
          : `not within ${f.matching.budget_band_percent}% of the budget`,
    );
    const through = coveredThrough(chosen.lines_on_cc);
    if (!inYear(chosen.lines_on_cc).length) parts.push(`no line of this PO covers service in the fiscal year (${fy.start} to ${fy.end})`);
    else if (through !== null && through < fy.end) parts.push(`it covers service through ${through}; the fiscal year runs to ${fy.end}, so the rest of the year needs a renewal or a new PO`);
    const alsoInvoiced = others.filter((c) => c.invoiced_on_line !== 0).map((c) => c.po.po);
    if (alsoInvoiced.length) parts.push(`also invoiced on this line: ${alsoInvoiced.join(", ")}`);
    return result(chosen.status, `${parts.join("; ")}.`, chosen, others);
  }

  const rows: Row[] = budget.filter((l) => l.cost_center).map(tieLine);

  // Flags.
  const suggested = new Map<string, string[]>();
  for (const r of rows) if (r.suggested_po) suggested.set(r.suggested_po, [...(suggested.get(r.suggested_po) ?? []), r.line_id]);
  const poOnSeveralLines = [...suggested.entries()].filter(([, ls]) => ls.length > 1).map(([po, lines]) => ({ po, lines }));

  const sharedCodes = sharedCodeGroups(budget.filter((l) => l.cost_center)).map((g) => ({
    lines: g.map((l) => l.id),
    codes: { cost_center: g[0]!.cost_center, program: g[0]!.program, project: g[0]!.project, ledger: g[0]!.ledger_text },
  }));

  const multiPo = actuals
    .filter((a) => a.pos.length > 1)
    .map((a) => ({
      invoice: a.invoice || null,
      row: a.row,
      date: a.date,
      amount: dollars(a.net),
      pos: a.pos,
      budget_lines_at_this_amount: budget.filter((l) => l.budget > 0 && Math.abs(l.budget - a.net) <= 100 && rows.find((r) => r.line_id === l.id)?.suggested_po && a.pos.includes(rows.find((r) => r.line_id === l.id)!.suggested_po!)).map((l) => l.id),
    }));

  const projectMismatch: { line_id: string; po: string; line_project: string; coded_project: string; amount: number }[] = [];
  for (const r of rows) {
    if (!r.suggested_po) continue;
    const line = budget.find((l) => l.id === r.line_id)!;
    const wrong = actuals.filter(
      (a) => a.pos.includes(r.suggested_po!) && a.cost_center === line.cost_center && codeMatches(line.ledger, a.ledger) && !codeMatches(line.project, a.project),
    );
    const byProject = new Map<string, number>();
    for (const a of wrong) byProject.set(a.project, (byProject.get(a.project) ?? 0) + a.net);
    for (const [project, amt] of byProject) projectMismatch.push({ line_id: r.line_id, po: r.suggested_po, line_project: line.project, coded_project: project, amount: dollars(amt) });
  }

  const otherCostCenter = rows.filter((r) => r.found_on_other_cost_centers.length).map((r) => ({ line_id: r.line_id, vendor: r.vendor, cost_center: r.cost_center, found: r.found_on_other_cost_centers }));

  const tied = new Set(suggested.keys());
  const untied = matchable
    .filter((p) => !tied.has(p.po))
    .map((p) => ({
      po: p.po,
      supplier: p.supplier,
      cost_centers: [...new Set(p.lines.map((l) => l.cost_center))].join(", "),
      po_date: p.po_date,
      description: p.lines[0]?.description ?? "",
      issued_this_fiscal_year: p.po_date !== null && p.po_date >= fy.start && p.po_date <= fy.end,
      invoiced_in_scope: dollars(actuals.filter((a) => a.pos.includes(p.po)).reduce((s, a) => s + a.net, 0)),
      open: dollars(p.lines.reduce((s, l) => s + l.open_amount, 0)),
    }))
    .sort((a, b) => b.open - a.open);
  const untiedOpen = untied.reduce((s, u) => s + Math.round(u.open * 100), 0);

  const staleOut = stale.map((p) => ({ po: p.po, supplier: p.supplier, po_date: p.po_date, cost_centers: [...new Set(p.lines.map((l) => l.cost_center))].join(", "), open: dollars(p.lines.reduce((s, l) => s + l.open_amount, 0)) }));

  const instructionText = [
    ...poLines.filter((l) => INSTRUCTION_TEXT.test(`${l.description} ${l.memo}`)).map((l) => ({ file: "purchase orders", where: `${l.po} (row ${l.row})`, text: [l.description, l.memo].filter(Boolean).join(" | ") })),
    ...actuals.filter((a) => INSTRUCTION_TEXT.test(a.memo)).map((a) => ({ file: "actuals", where: `row ${a.row}`, text: a.memo })),
  ];

  const counts = Object.fromEntries(STATUSES.map((s) => [s, rows.filter((r) => r.status === s).length]));
  const validation: Check[] = [
    {
      check: "Every PO the actuals name is in the PO export",
      pass: missingFromExport.length === 0,
      detail: missingFromExport.length ? `Missing: ${missingFromExport.join(", ")}. Rerun the PO export without date or status filters.` : `${invoicedPos.size} of ${invoicedPos.size}`,
    },
  ];
  const summary =
    `${rows.length} budget lines: ${STATUSES.filter((s) => counts[s]).map((s) => `${counts[s]} ${s}`).join(", ")}. ` +
    `Kept ${kept.length} of ${pos.size} POs. ${untied.length} kept PO(s) tie to no budget line, ${money(untiedOpen)} still open` +
    `${stale.length ? `; ${stale.length} old PO(s) still show a balance and are flagged for review` : ""}. Every suggestion is a proposal to confirm.`;

  return {
    company: f.company,
    fiscal_year: { start: fy.start, end: fy.end },
    scope: { from: input.from, to: input.to },
    counts: { budget_lines: rows.length, by_status: counts, pos_in_export: pos.size, po_lines_in_export: poLines.length, pos_kept: kept.length, po_lines_kept: kept.reduce((s, p) => s + p.lines.length, 0) },
    lines: rows,
    flags: {
      po_on_several_lines: poOnSeveralLines,
      shared_cost_codes: sharedCodes,
      invoice_lines_naming_several_pos: multiPo,
      spend_on_another_project: projectMismatch,
      vendor_po_on_another_cost_center: otherCostCenter,
      untied_pos: untied,
      untied_open_total: dollars(untiedOpen),
      old_pos_with_balance: staleOut,
      instruction_like_text: instructionText,
    },
    validation,
    summary,
  };
}
