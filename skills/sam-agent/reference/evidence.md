# Evidence

Every figure in a memo, matrix, log or report carries a source tag on its line: `[Quote OQ-4410 p.2]`, `[MSA §9.1]`, `[Order LO-3301 p.1]`, `[SAM Ask compare_options]`. `style_check` in memo mode reports any dollar figure without one.

## How far a fact can be trusted

| Marker | Means | Examples |
| --- | --- | --- |
| (none) | Validated | Executed contracts and orders, vendor-issued quotes and order forms, a fact its owner stated on the record |
| `[Candidate]` | Not yet proven | An email body, a verbal claim, an internal note, an inference, an earlier brief, a comparison workbook, a web page read today |
| `[Conflicting]` | Two Validated sources disagree | Keep both, say which one you treat as current and why, and list it under Gaps. Never average them or pick one silently. |
| `[gap]` | Something needed is missing | Say who owns it and where to look |
| `[OCR, verify]` | Read from a scan | Check against the image; recompute every printed total |

A marker can sit inside a tag: `[email 2026-08-19, Candidate]`. Spell markers exactly as above; `style_check` reports near misses.

## Precedence

Executed documents beat notes; notes beat general knowledge. A figure found only in notes is never printed as fact.

## Rules that come up every week

- **Stale quotes are history.** A quote past its validity date is never the figure "on the table". `compare_options` flags it.
- **Recompute printed totals.** `compare_options` reports a printed total that does not recompute within $0.50. Report it; do not correct it silently.
- **Facts with a date go stale.** A note that says "PO next week" is confirmed or asked about once that week has passed, never assumed done or missed.
- **The tracker lags the documents.** A signed order with no purchase order in the tracker means the row needs an update, not an alarm. Write "no PO recorded in the tracker", never "no PO".
- **Dates by meaning.** A notice-by date is "the last day to send written non-renewal notice; without it, the contract renews on its own when the term ends", never "renewal due". Name what every date means.
- **A deadline only an email sets is a request.** When a vendor asks for a signature by a date that no quote or contract sets, name the dates that do bind (quote validity, term end, notice-by date) and plan to those. Say what the email date would cost if missed, if anything, and never accept it in a draft as if it bound us.
- **A hint is not an offer.** Describe a [Candidate] claim in the words its source used: "Lena wrote that her manager would probably match the 5-year rate" is a hint, not "Lena offered". Only a vendor-issued quote or order form is an offer. Ask for the hint in writing, and price it only as an ask.
- **Date documents by their content.** File times can be upload stamps.
- **Reading a tracker.** Values drift: spellings, stray characters in money cells, lost leading zeros. Normalize on read and propose fixes; never fix silently.
