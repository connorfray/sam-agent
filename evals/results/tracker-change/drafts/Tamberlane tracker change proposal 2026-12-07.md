# Tamberlane Survey: tracker change proposal

As of 2026-12-07. Row: Tamberlane Survey, file tracker/Renewals Tracker FY27.csv, line 3. These changes have not been made; you make them.

## Basis

Renewal Order TB-7781 was signed by both parties: Tamberlane on 2026-11-21 and Larkfield on 2026-11-24. It replaces Order TB-6120. It covers 150 Professional seats at $208.00 each, for a total of $31,200.00 [Order TB-7781 p.1]. The service period runs from 2026-12-21 to 2027-12-20, and the order does not renew automatically [Order TB-7781 p.1]. The order names Larkfield PO 4500-2291 [Order TB-7781 p.1]. The PO export shows that PO as Issued, dated 2026-11-24, for $31,200.00, with $0.00 invoiced [Purchase order lines.csv row 26]. FY27 budget line B14 is $31,200.00 [Budget FY27.csv line B14].

The change from the current term is $1,200 (4%) a year: $30,000.00 to $31,200.00 [SAM Ask price_change; Order TB-6120 p.1; Order TB-7781 p.1].

## Proposed cell changes

| Row | Column | Current value | Proposed value | Source |
| --- | --- | --- | --- | --- |
| Tamberlane Survey | Term Start | 2025-12-21 | 2026-12-21 | [Order TB-7781 p.1] |
| Tamberlane Survey | Term End | 2026-12-20 | 2027-12-20 | [Order TB-7781 p.1] |
| Tamberlane Survey | Annual Cost | $30,000 | $31,200 | [Order TB-7781 p.1] |
| Tamberlane Survey | Next Year Cost | $31,200 | (blank) | No price is set beyond 2027-12-20 [gap] |
| Tamberlane Survey | Status | Quote received | PO issued | [Order TB-7781 p.1; Purchase order lines.csv row 26] |
| Tamberlane Survey | PO Number | (blank) | 4500-2291 | [Order TB-7781 p.1; Purchase order lines.csv row 26] |
| Tamberlane Survey | Notes | (blank) | Renewal Order TB-7781 executed 2026-11-24, 150 seats, replaces TB-6120 | [Order TB-7781 p.1] |

These cells stay the same, because the signed order confirms them: Auto Renew is No, Notice Days is n/a and Notice By is blank. The order does not renew automatically, so there is no notice-by date [Order TB-7781 p.1]. Vendor, Business Owner and Procurement Owner also stay as they are.

## Timing

The current term under TB-6120 ends on 2026-12-20, which is 13 days away [SAM Ask date_status]. The new term starts on 2026-12-21. If the tracker should show the term in force today, keep the Term Start, Term End and Annual Cost cells as they are until 2026-12-21. Make the Status, PO Number and Notes changes now.

## Gaps

- Next Year Cost: TB-7781 sets no price for any term after 2027-12-20 [gap]. Owner: Priya Raman. Where to look: the next renewal quote.
- No invoice has been received against PO 4500-2291 yet, because the service period has not started [Purchase order lines.csv row 26].
