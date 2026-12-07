# P1 What is due

Lens: Commercial leads; Finance when the user asks about money coming due.

The user wants a prioritized radar of renewals, notice dates and deadlines inside a horizon (120 days unless they give one). Nothing is written except the radar and the run log.

## Gather

1. Open titles from SAM Runway: `runway_titles` with `open` and an `ends_to` at the horizon. If SAM Runway is not running, use `list_contracts` and the tracker file the user points to.
2. Key dates and open tasks from SAM Daybook: `daybook_coming_up` (days = the horizon) and `daybook_radar`.
3. For each title that could land at P1 or P2, look for signed documents in the contract folder (orders, renewals, amendments) dated after the tracker's last update.

## Prioritize

One line per title, at its most urgent priority, keeping every reason. Use `notice_deadline` for notice-by dates and `deadline_state` to decide whether a deadline is still open.

| Situation | Priority and wording |
| --- | --- |
| PO recorded (a PO number, or status PO issued) | Leave it off the radar; at most one line under "No action needed" |
| Not renewing, notice required, notice-by date inside the horizon | "Send written non-renewal notice by <date>"; P1 within 14 days, else P2 |
| Not renewing, notice-by date passed, term still running | P1 "Confirm the notice went out" |
| Not renewing, notice requirement unknown | Hygiene line |
| Requisition in approvals | P1 once the term has ended; P2 if it ends within 30 days; P4 after that. Sort by term end |
| Term already ended, no PO recorded, and no signed renewal found in the documents | P1 "Lapsed on <date>: confirm whether a renewal was signed outside these documents; if not, service is running without a contract". It goes at the top of the radar, not in a side list |
| Notice-by date within 14 days | P1, with the full wording: "the last day to send written non-renewal notice; without it, the contract renews on its own on <term end>" |
| Notice-by date passed | P2 "Renewal proceeds by new order or automatic renewal; confirm which" |
| Ends within 30 days | P1 |
| Ends in 31 to 60 days | P2 |
| Ends in 61 to 90 days | P3 |
| Ends in 91 days to the horizon | P4 "Start the runway" |

Hygiene lines (listed after the radar): notice requirement blank; notice required but no date; no next-year dollars within 90 days of the term end; no procurement owner within 90 days; an end date before the start date.

## Before any P1 or P2 goes in the radar

Look for signed documents for that title. A signed order the tracker does not show yet is a tracker update ("no PO recorded in the tracker; signed order LO-3301 dated 2026-11-20 found"), not an alarm. Propose the tracker change; do not make it.

## Output

A memo in the drafts folder, `radar_<as-of date>.md`: the radar table (Priority, Title, Vendor, Date, What the date means, Annual, Reasons, Source), then hygiene lines, then tracker change proposals, then gaps. Run `style_check` in memo mode.

## Traps

- "Renewal due" is never the wording. Say what the date means.
- A date that passed after the source's last update is "passed, confirm", not overdue (`date_status` with `as_of`).
- A blank PO cell means "no PO recorded in the tracker", never "no PO".
