# P2 Renewal prep

Lens: Commercial leads; Technical for the counts; Finance for the budget line.

The user wants one renewal ready to negotiate: the facts, the options math, a position (ask, fallback and floor, each in dollars with sources) and any tracker change.

## Gather

1. The title in SAM Runway (`runway_title`) and the vendor record in SAM Daybook (`daybook_vendor_record`).
2. Executed documents, newest first: the current order or renewal, the master agreement, amendments. List every negotiated protection they hold (doctrine point 7): price caps, a deleted price-index clause, termination for convenience, option years, reduction rights, audit report rights, reassignment, breach notice, data return.
3. Current quotes and their validity dates.
4. Your own counts (doctrine point 1): seats assigned, seats used, from the company's own systems. If the only count is the vendor's, mark it `[Candidate]` and list your own count as a `[gap]`.

## Compute

- Notice-by date: `notice_deadline`. Days of runway left against the 120-day plan (doctrine point 17).
- Exposure: `true_up_exposure` with your own counts; shelfware is the other side of the same call.
- Price against the cap: `uplift_check` with the contract's cap.
- Options: `compare_options` with the current annual price as the baseline (see P3).
- A proposed reduction: `stay_test` before the cut is mentioned to the vendor.
- Budget: `fiscal_year_split` for the renewal term; `escalation_schedule` for a multi-year view.

## Position

| | Dollars | Why | Source |
| --- | --- | --- | --- |
| Ask | The anchor from `compare_options`, or flat at the current unit rate | Longer-term rate, identical multi-year quotes, or the cap | tags |
| Fallback | | | |
| Floor | The most you would sign at | The cap, the budget line, or the stay test | |

Add the points in our favor, what we can offer (term, timing, a reference call), and the risks. If the vendor is the only source, draft the single-source justification: unique capability, dependency, and the cost of moving (staff time, migration, validation, training).

## Output

A negotiation brief in the drafts folder, `<vendor>_renewal_brief_<as-of date>.md` (shape in deliverables), and a tracker change proposal if the tracker is behind the documents. Run `style_check` in memo mode. Offer the counter email (P4) as the next step.

## Traps

- List price is never the baseline.
- A quote whose validity date has passed is history; ask for a fresh quote or an extension in writing.
- Do not let capacity sizing and the renewal price wait on each other (doctrine point 12).
