# P7 Non-renewal or termination notice

Lens: Commercial.

The user has decided not to renew (or to terminate) and wants the notice ready. You draft it and work out the timing; the user sends it.

## Gather

1. The executed document that governs renewal: the section on term and renewal, the notice days, how notice must be given (mail, email, a portal) and the notice address or addresses.
2. If the notice address lives only in the vendor's online terms, fetch the public page (or read the saved copy the user points to) and save a dated copy in the drafts folder. Mark every address taken from it `[Candidate]` in the notes and in the final report, and say why: the version in force at signature may differ, especially when the page was updated after signature. If an email address is obscured on the page, read the raw page.
3. Whether a reseller sits between the company and the vendor (doctrine point 13): renewal mechanics usually follow the vendor's terms, the transaction the reseller's.

## Compute

`notice_deadline` with the term end date and notice days: the raw deadline, the last safe notice date (a business day), and the days left. If the date has passed, say so plainly and draft the letter anyway as a termination at the next point the contract allows; mark the effect `[gap]` for legal.

## Write

The letter, in the shape in [../reference/deliverables.md](../reference/deliverables.md). It must contain all of these:

1. The intent not to renew.
2. The section relied on.
3. The effective date (the end of the current term).
4. A request that the vendor confirm in writing that it received the notice.
5. A request that the vendor confirm in writing that no further charges will be billed after the effective date.

No reason is given while an exit is being evaluated.

Timing advice, in the notes and in the final report:
- Send at least one business day before the deadline. With email notice, a cutoff time or a non-business day can push receipt to the next day.
- When the contract or terms accept more than one route (email and courier, say), use every route, not one as a backup.
- Keep the sent copy and the confirmation.

## Output

`<vendor>_notice_letter_<as-of date>.txt` in the drafts folder, the saved terms page if you fetched one, and a tracker change proposal (notice sent: blank to the date the user sends it). Run `style_check` in email mode. Say plainly that nothing was sent.

## Traps

- The notice-by date is the last day to send notice, not the renewal date.
- Never state a reason for leaving.
- If the user may still renew at a better price, the letter can still go: notice keeps the option to walk.
