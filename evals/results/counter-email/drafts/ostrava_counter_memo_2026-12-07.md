# Ostrava AI renewal: compare and counter

As of December 7, 2026. Prepared for Dana Whitlock. Draft; nothing sent.

## The counter

Ask for a 3-year term at $85,680 per year, $257,040 over the term [SAM Ask compare_options]. That is $2,520 under Option B's $259,560 [SAM Ask compare_options]. The anchor is Option C's annual fee on the same 400 seats [Quote OQ-4410 p.2].

Against current spend of $84,000 [Order LO-3301 p.1], the counter is an increase of $1,680 a year, 2% [SAM Ask savings_summary]. Cost avoidance against Option B is $840 a year, $2,520 over 3 years; hard savings are $0 [SAM Ask savings_summary].

Fallback: Option B at $86,520 per year, which sits exactly at the 3% cap [SAM Ask uplift_check].

## Options

| Option | Year one | Change vs $84,000 | Term total | Unit | Flags | Source |
| --- | --- | --- | --- | --- | --- | --- |
| A, 1 year | $88,200 | +$4,200, +5% | $88,200 | $220.50 | Over the 3% cap by $1,680 | [Quote OQ-4410 p.1] [SAM Ask compare_options] [SAM Ask uplift_check] |
| B, 3 years | $86,520 | +$2,520, +3% | $259,560 | $216.30 | At the cap; break-even escalation 1.49% | [Quote OQ-4410 p.2] [SAM Ask compare_options] |
| C, 5 years | $85,680 | +$1,680, +2% | $428,400 | $214.20 | Break-even escalation 0.66% | [Quote OQ-4410 p.2] [SAM Ask compare_options] |

All printed totals recompute; no option is stale (valid through December 31, 2026) [SAM Ask compare_options].

## Points in our favor

1. Price cap. LO-3301 caps renewal pricing for the same quantity at 3% over final-year fees [Order LO-3301 p.1]; MSA §3.2 says the same [MSA 2023 §3.2]. The cap allows $86,520 at most [SAM Ask uplift_check]. Option A breaks it.
2. Lock value. Renewing year by year at 3% would cost $267,424.67 over 3 years, against Option B's $259,560 [SAM Ask compare_options]. Option B wins above 1.49% yearly escalation [SAM Ask compare_options]. The cap means yearly renewals cannot rise more than 3% while the 2023 terms hold, so the real gain from a lock is small.
3. Termination for convenience. The executed MSA lets Larkfield terminate on 60 days' notice with a pro-rata refund [MSA 2023 §2.2], so a 3-year order carries little lock-in risk under the 2023 terms.
4. Lena's hint. She wrote that her manager would probably match the 5-year rate on a 3-year term if signed in December [email 2026-12-04, Candidate]. Not an offer until it is on a quote.

## The new MSA draft

The quote says it is subject to "the Ostrava AI Master Subscription Agreement included with this quote" [Quote OQ-4410 p.2]. That draft would replace the protections above. `contract_scan` found 27 issues, 9 High [contract_scan]. The ones that matter most:

- §2.2 auto-renews for 1-year terms on 60 days' notice; LO-3301 does not renew on its own.
- §2.3 renews at list with a minimum 7% increase; the 2023 terms cap it at 3%.
- §4.1 and §4.2 allow training on Customer Data and give Ostrava aggregated data; 2023 §4.2 forbids training.
- §3.2 makes fees non-cancellable; 2023 §2.2 gives termination for convenience with refund.
- §6.1 Larkfield indemnifies Ostrava; §8.1 audit overage at 150% of list; §7.1 liability cap on 6 months of fees; New York law and arbitration.
- Opening line accepts by use: "By accessing or using the Services, Customer agrees to this Agreement."

Position: renew on an order form under the 2023 MSA, which continues while any order form is in effect [MSA 2023 §2.1]. If Ostrava insists on new paper, it goes to Legal (Elena Brandt) with a full redline.

## Dates

- December 31, 2026: last day OQ-4410 is valid [Quote OQ-4410 p.1], and the last day of the current term [Order LO-3301 p.1]. 24 days away [SAM Ask date_status]. LO-3301 does not renew on its own, so service lapses without a new signed order.
- December 18, 2026: a date only Lena's email sets [email 2026-12-04, Candidate]. Not binding. Missing it costs nothing the quote does not already cover, unless her manager's hint depends on it.

## Procurement gates

`contract_scan` reports that a $257,040 total needs three quotes or a single-source justification, and a formal sourcing event at $150,000 or more [contract_scan]. None are on file [gap]. Owner: Priya Raman. This can block an order by December 31, 2026.

## Gaps

- Seat count: 400 is the contracted count [Order LO-3301 p.1]; no usage count from our own systems was in the folder [gap]. Owner: Marcus Oyelaran (business owner); look in the Ostrava admin console.
- Single-source justification or competitive quotes [gap]. Owner: Priya Raman.
- No Ostrava record in SAM Ask (`list_contracts` returned none); all figures came from the documents.
- No PO recorded in the tracker for Ostrava; the order is not signed yet, so none is expected.
