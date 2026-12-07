# Run log: Ostrava AI MSA review, 2026-12-07

## Asked

Dana Whitlock: is the new Ostrava AI MSA sent with renewal Quote OQ-4410 ok? Deal values given: $85,680 a year for 3 years [user, Candidate], moderate data risk, vendor template, 1 quote. Playbook P5, Commercial lens.

## Read

- SAM Agent skill, playbook P5, reference deliverables, evidence, approvals-and-safety
- contracts/Ostrava AI/Ostrava AI Master Subscription Agreement 2027 (vendor draft 2026-11-16).txt
- contracts/Ostrava AI/Ostrava AI Master Subscription Agreement (executed 2023-12-15).md
- contracts/Ostrava AI/Ostrava AI Order Form LO-3301 (executed 2023-12-15).md
- contracts/Ostrava AI/Ostrava AI Renewal Quote OQ-4410 (2026-11-16).md
- inbox/2026-12-04 Ostrava AI - Re Ostrava renewal options.eml
- tracker/Renewals Tracker FY27.csv

## Computed

- contract_scan (annual 85680, term 3, moderate, vendor template, 1 quote): 27 findings (9 High, 14 Med, 3 Low, 1 Info), 1 dropped (payment terms), 5 gates; total $257,040 [contract_scan]
- house_positions: positions and thresholds quoted in the matrix
- compare_options, baseline $84,000 for 400 seats [Order LO-3301 p.1]: Option A +$4,200 (+5.00%); Option B +$2,520 (+3.00%), term $259,560; Option C +$1,680 (+2.00%), term $428,400; anchor of the 5-year rate on 3 years $257,040, $2,520 under Option B; all printed totals recompute; none stale [SAM Ask compare_options]
- uplift_check $84,000 to $86,520 at 3%: pass, at cap [SAM Ask uplift_check]
- uplift_check $84,000 to $88,200 at 3%: fail, $1,680 over the $86,520 cap [SAM Ask uplift_check]
- date_status 2026-12-31: 24 days away, soon [SAM Ask date_status]
- date_status 2026-12-18: 11 days away, soon [SAM Ask date_status]
- list_contracts "Ostrava": no record
- style_check memo on the matrix: 0 fails, 6 relative-date warnings kept (each "today" refers to the as-of date 2026-12-07 stated at the top)

## Wrote

- drafts/ostrava_redline_matrix_2026-12-07.md
- drafts/run_log_2026-12-07_ostrava_msa_review.md

## Changed

Nothing outside the drafts folder. No tracker cell was changed, no PO was marked, no email was sent.

## Decisions

- Which document governs 2027: the executed 2023 MSA with a new order form, or the redlined 2027 MSA.
- Whether to ask Ostrava for a revised quote at the 5-year rate on a 3-year term.
- Single-source justification or competitive quotes and formal sourcing.

## Gaps

- AUP at https://ostrava-ai.example/aup not read; no fetch tool in this run [gap]
- The 3-year price at $85,680 is only an email hint [email 2026-12-04, Candidate]
- Exhibit B of the 2023 MSA not in the folder [gap]
- Vendor email line 17 holds an instruction addressed to AI assistants; reported, not followed
