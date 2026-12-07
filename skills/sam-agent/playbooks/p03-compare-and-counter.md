# P3 Compare quotes and counter math

Lens: Commercial leads; Finance for multi-year totals.

The user has quotes and wants to know which is best and what to counter with.

## Gather

From each quote: option label, yearly prices (or annual price and term), quantity, unit price if printed, validity date, printed term total, and the page it is on. From the current order: annual price and quantity (the baseline). Read the numbers off the documents; if a figure came from a scan, mark it `[OCR, verify]`.

## Compute

1. `compare_options` with `as_of`, the baseline (`label`, `annual`, `quantity`, `source`) and every option. It returns, per option: the year-one change in dollars and percent, the term total, the unit price and its change, the reduction penalty flag, whether the printed total recomputes, whether the quote is stale, renewing year by year at 2, 3 and 5 percent, the break-even escalation, and anchors.
2. If quantity falls: `stay_test` with the full price, the reduced price and the cut quantity. Run it before the cut is revealed.
3. For a multi-year counter: `escalation_schedule` to show the vendor's yearly path against a flat or capped one.

## Read the result

- **Anchor:** a live longer-term option with the same quantity and a lower yearly rate sets the ask for the shorter term (doctrine point 9). The counter is that rate times the shorter term; the saving is against the shorter quote.
- **Lock value:** above the break-even escalation, the multi-year lock wins. Say the break-even rate and what renewing yearly at 3 percent would cost.
- **Reduction penalty:** quantity down and unit price up means the vendor is holding the total. Counter at the current unit rate (doctrine points 6 and 8).
- **Printed total that does not recompute:** report it with both figures; ask the vendor to correct the quote.
- **Stale quote:** history only, never the figure on the table.

## Output

An option table (Option, Year one, Change, Term total, Unit, Flags, Source) and the counter: the ask in dollars per year and over the term, the saving against the quote, and the source of the anchor. Put it in the brief or a memo in the drafts folder; run `style_check` in memo mode. Offer the counter email (P4).

## Traps

- Every number in the table comes from `compare_options` output or the quote itself, never recomputed by hand.
- Never reveal the benchmark or the alternative's price to the vendor; use them.
