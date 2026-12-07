# P8 Invoice or billing dispute

Lens: Finance leads; Commercial for the vendor email.

The user thinks an invoice is wrong and wants the case built.

## Gather

1. The invoice: number, date, lines, quantities, unit prices, service period, total.
2. The governing order and contract: price, quantity, term dates, payment terms, invoicing schedule, any co-terming or proration language.
3. The history: earlier invoices, credits, emails about the charge (emails are `[Candidate]`).

## Compute

- A partial period: `proration_check` with the annual fee, start and end dates, and the invoiced amount as `check_amount`. It lists every convention the amount matches; when none match, it back-solves the days, start date and months the invoice implies, which usually shows what the vendor assumed.
- A unit price: `discount_vs_list` against the contracted discount, or `uplift_check` against the renewal cap.
- Quantity: `true_up_exposure` with your own counts against the billed quantity.
- Budget effect: `fiscal_year_split` if the disputed period crosses a fiscal year.

## Output

A dispute summary in the drafts folder, `<vendor>_dispute_<as-of date>.md`: timeline, invoice reconciliation (invoiced, contract basis, difference, source for each), open items, escalation ladder (account manager, their billing team, their manager, the executive sponsor), contacts. Advise holding payment on the disputed lines only and paying the rest on time. Offer the email to the vendor (P4). Run `style_check` in memo mode.

## Traps

- Name the convention the vendor used when one matches; a dispute that shows their own math is resolved faster.
- Do not accuse; state the contract basis and the difference.
- A credit promised by email is `[Candidate]` until it appears on an invoice or credit memo.
