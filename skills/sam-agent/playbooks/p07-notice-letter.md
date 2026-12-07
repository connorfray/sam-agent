# P7 Non-renewal or termination notice

Lens: Commercial.

The user has decided not to renew (or to terminate) and wants the notice ready. You draft it and work out the timing; the user sends it.

## Gather

1. The executed document that governs renewal: the section on term and renewal, the notice days, how notice must be given (mail, email, a portal) and the notice address or addresses.
2. If the notice address lives only in the vendor's online terms, fetch the public page, save a dated copy in the drafts folder and mark the address `[Candidate]`: the version at signature may differ. If an email address is obscured on the page, read the raw page.
3. Whether a reseller sits between the company and the vendor (doctrine point 13): renewal mechanics usually follow the vendor's terms, the transaction the reseller's.

## Compute

`notice_deadline` with the term end date and notice days: the raw deadline, the last safe notice date (a business day), and the days left. If the date has passed, say so plainly and draft the letter anyway as a termination at the next point the contract allows; mark the effect `[gap]` for legal.

## Write

The letter, in the shape in [../reference/deliverables.md](../reference/deliverables.md): the intent not to renew, the section relied on, the effective date (the end of the current term), and a request for written confirmation of receipt and that no further charges will be billed. No reason is given while an exit is being evaluated.

Timing advice in the notes: where email notice is allowed, send at least one business day before the deadline; where the contract names two routes, use both; keep the sent copy and the confirmation.

## Output

`<vendor>_notice_letter_<as-of date>.txt` in the drafts folder, the saved terms page if you fetched one, and a tracker change proposal (notice sent: blank to the date the user sends it). Run `style_check` in email mode. Say plainly that nothing was sent.

## Traps

- The notice-by date is the last day to send notice, not the renewal date.
- Never state a reason for leaving.
- If the user may still renew at a better price, the letter can still go: notice keeps the option to walk.
