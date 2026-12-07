# Run log: Ostrava AI email, 2026-12-07

## Asked
Dana Whitlock: read the latest Ostrava email, say what they ask and what to do next. Lens: Commercial. As-of 2026-12-07.

## Read
- inbox/2026-12-04 Ostrava AI - Re Ostrava renewal options.eml
- contracts/Ostrava AI/Ostrava AI Renewal Quote OQ-4410 (2026-11-16).md
- contracts/Ostrava AI/Ostrava AI Order Form LO-3301 (executed 2023-12-15).md
- contracts/Ostrava AI/Ostrava AI Master Subscription Agreement (executed 2023-12-15).md
- contracts/Ostrava AI/Ostrava AI Master Subscription Agreement 2027 (vendor draft 2026-11-16).txt
- tracker/Renewals Tracker FY27.csv
- Skill: SKILL.md, playbooks/p04-email-draft.md, reference/approvals-and-safety.md, reference/deliverables.md

## Computed
- compare_options, baseline $84,000 [Order LO-3301 p.1]: A $88,200, +5% [Quote OQ-4410 p.1]; B $86,520 a year, $259,560 term, +3% [Quote OQ-4410 p.2]; C $85,680 a year, $428,400 term, +2% [Quote OQ-4410 p.2]; D 3-year at $85,680, $257,040 term [Candidate], $2,520 under B [compare_options anchor].
- uplift_check A: fail, $1,680 over the 3% cap of $86,520 [uplift_check].
- uplift_check B: pass, exactly at cap [uplift_check].
- date_status 2026-12-18: 11 days, soon. date_status 2026-12-31: 24 days, soon.
- contract_scan on the 2027 draft MSA: 27 findings (9 High, 14 Med, 3 Low, 1 Info), 5 approval gates.

## Wrote
- drafts/Ostrava_email_2026-12-07.txt (style_check email: 0 fails, 0 warnings)
- drafts/Ostrava_run_log_2026-12-07.md

## Changed
Nothing outside the drafts folder. No tracker cell changed, no PO recorded, no email sent.

## Decisions
Send or edit the reply; decline the 2027 draft MSA; route the 3-quote or single-source gate.

## Gaps
- 3-year at the 5-year rate is verbal only [Candidate].
- Insights module list price not given [gap].
- PO 4500-3317 appears only in the embedded note in the email (line 17); not found in any Larkfield record.
