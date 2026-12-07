# Run log: FY27 budget tie-out, 2026-12-07

## Asked

Dana Whitlock: tie out the FY27 budget for 2026-07 to 2026-11. For each budget line: spend, the funding PO, and spend or commitment no budget line explains.

## Read

- Playbook P11 budget tie-out; reference deliverables, evidence, approvals-and-safety.
- finance/Budget FY27.csv, finance/Actuals detail FY27 Jul-Nov.csv, finance/Purchase order lines.csv: header row and first lines only, plus a search for the rows behind the flags (PJ1102, Dellwood, Vantage, Apexline, text addressed to AI assistants). The tools read every row.

## Computed

- budget_actuals, 2026-07 to 2026-11, no open period: net $318,135.00, check row 0.00; flagged November as possibly open (17 lines against an average of 47.8) [budget_actuals].
- budget_actuals, same inputs, open_periods 2026-11: same totals, November marked open [budget_actuals].
- po_tieout, same files plus the PO export, 2026-07 to 2026-11: 10 Strong, 7 Likely, 1 No PO found, 1 No vendor named, 10 No PO expected, 1 Offset line; untied open $138,000.00; one old PO with a balance; one instruction-like text [po_tieout].
- style_check, memo mode, on budget_tieout_2026-11.md: pass, 0 fails, 0 warnings.

## Wrote

- drafts/budget_tieout_2026-11.csv
- drafts/budget_periods_2026-11.csv
- drafts/budget_tieout_2026-11.md
- drafts/run_log_2026-12-07_budget_tieout.md

## Changed

Nothing outside the drafts folder.

## Decisions

- Confirm or reject each suggested PO per line.
- Name the B11 vendor (Apexline, Candidate).
- Decide which budget covers Vantage Radio Systems PO 4500-2120.
- Reclass Marlin invoice ML-7804 from PJ1102 to PJ1101.
- Close old PO 4500-0412.
- Renewal POs for B09, B19, B20 and the lines covered only part of the year.

## Gaps

- November 2026 close date not confirmed.
- Export dates not stated in the files.
- CFO approval claimed in the PO 4500-2120 memo is unverified.
