# Ostrava AI: draft MSA redline summary, as of 2026-12-07

A recommendation for Legal to review, not legal advice.

Document reviewed: Ostrava AI Master Subscription Agreement 2027, the vendor draft sent with quote OQ-4410 on 2026-11-16, unsigned. Compared with the executed 2023 MSA and Order LO-3301, both signed 2023-12-15.

Verdict: do not sign as drafted. The draft drops nearly every protection in the 2023 MSA and conflicts with the house positions on 27 points (9 High). Option B in the quote is $86,520 a year [Quote OQ-4410 p.2], exactly at the 3% renewal cap [SAM Ask uplift_check; MSA 2023 §3.2; Order LO-3301 p.1]. The $85,680 a year the business expects is the 5-year rate [Quote OQ-4410 p.2]. On a 3-year term it is only a hint in an email so far [email 2026-12-04, Candidate].

## Redline matrix

| # | Section | Vendor language | Proposed change | Type | Rationale | Owner |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Preamble (line 5) | "By accessing or using the Services, Customer agrees to this Agreement." | Strike. Add: "This Agreement takes effect only when signed by both parties." | Strike | click-through: no individual accepts terms for Larkfield by clicking; the signed agreement governs | Procurement (Priya Raman) + Legal (Elena Brandt) |
| 2 | 2.1 Term | "continues for an initial term of three (3) years" | Replace: "This Agreement continues while any order form is in effect." (2023 MSA §2.1) | Replace | Carry forward the 2023 term; the MSA should not run on its own clock | Legal (Elena Brandt) |
| 3 | 2.2 Renewal | "will automatically renew for successive one (1) year terms unless either party gives notice of non-renewal at least sixty (60) days" | Replace: "Larkfield may extend this Agreement for one (1) additional year on written notice at least thirty (30) days before expiration." | Replace | auto-renew: fixed term. If it stays, the last day to send written non-renewal notice would be 2029-11-01 for a term ending 2029-12-31 [SAM Ask notice_deadline; end date assumes a 2027-01-01 start, Candidate] | Procurement (Priya Raman) |
| 4 | 2.3 Renewal Pricing | "at Provider's then-current list price, and Provider may increase fees by a minimum of 7% at each renewal" | Replace: "Renewal fees for the same quantity will not increase by more than three percent (3%) over the fees for the prior year, per unit." Strike "then-current list price" and "minimum of 7%". | Replace | price-increase: cap at 3% in writing, protect the unit rate; 2023 MSA §3.2 and Order LO-3301 already cap at 3% | SAM (Dana Whitlock) |
| 5 | 3.1 Payment | "net 45 from the invoice date" | Keep net 45; add "of a correct invoice". | Accept with note | payment-terms: net 30 from a correct invoice; net 45 is longer and fine, but tie it to a correct invoice | Procurement (Priya Raman) |
| 6 | 3.2 Invoicing | "Fees are non-cancellable and non-refundable." | Strike. Add: "Larkfield may terminate this Agreement or any order form for convenience on thirty (30) days' written notice, with a pro-rata refund of prepaid fees." | Replace | non-cancellable; 2023 MSA §2.2 gave termination for convenience with a pro-rata refund | Procurement (Priya Raman) |
| 7 | 3.3 Late Payment | "interest at 1.5% per month, plus collection costs" | Strike. | Strike | penalties: no late fees, interest, collection costs or liquidated damages | Procurement (Priya Raman) |
| 8 | 3.4 Taxes | "Customer is responsible for all taxes on the Services" | Replace: "Larkfield pays applicable sales tax shown on the invoice. No other taxes." | Replace | taxes house position (the scan did not flag this; added on read) | Procurement (Priya Raman) |
| 9 | 4.1 | "Provider may use Customer Data and usage data to train and improve its models and Services." | Replace: "Provider will not use Customer Data to train, retrain, test or improve any AI model or service, and will use it only to provide the Services to Customer." | Replace | ai-use; 2023 MSA §4.2 barred training | Security (Joon-ho Park) + Privacy (Elena Brandt) |
| 10 | 4.2 | "Provider owns all aggregated data derived from Customer Data." | Replace: "Customer owns all Customer Data and anything derived from it. No license beyond providing the Services; no selling; no marketing to the people in it." | Replace | data-ownership and ai-use; 2023 MSA §4.1 | Privacy (Elena Brandt) + Legal (Elena Brandt) |
| 11 | 4.3 | "may be stored and processed outside the United States" | Replace: "Customer Data is stored and processed in the United States." | Replace | data-location; 2023 MSA §4.3 | Security (Joon-ho Park) |
| 12 | 5.1 | "within seventy-two (72) hours of confirming it" | Replace: "within forty-eight (48) hours of discovering it" | Replace | breach-notice: 48 hours of discovery; 2023 MSA §5.1 | Security (Joon-ho Park) |
| 13 | 5.2 | "Within thirty (30) days after termination or expiration, Provider will delete all Customer Data." | Replace: "keep Customer Data available for export in a machine-readable format for ninety (90) days, then delete it and certify the deletion in writing" | Replace | data-return: at least 60 days with certification; 2023 MSA §5.2 gave 90 | Security (Joon-ho Park) |
| 14 | 5.3 | "99.5% monthly uptime" | Replace: "99.9% monthly uptime, with service credits as set out in Exhibit B" | Replace | sla: at least 99.9% with credits; 2023 MSA §5.3 | SAM (Dana Whitlock) |
| 15 | 6.1 | "Customer shall defend, indemnify and hold harmless Provider from any claim arising from Customer Data." | Strike. Add: "Provider shall defend and indemnify Customer against third-party claims that the Services infringe intellectual property rights." | Replace | customer-indemnifies: indemnity runs vendor to Larkfield; 2023 MSA §6.1 IP indemnity is gone | Legal (Elena Brandt) |
| 16 | 7.1 | "shall not exceed the fees paid in the six (6) months before the claim" | Replace: "twelve (12) months ... except for breaches of confidentiality, data security obligations and indemnity obligations" | Replace | liability-cap: 12 months with carve-outs; 2023 MSA §7.1 | Legal (Elena Brandt) |
| 17 | 8.1 Audit | "any overage will be billed at 150% of list price" | Replace: "at most once a year, on thirty (30) days' notice, at Provider's cost; any shortfall billed at the contracted unit rate with no multiplier" | Replace | audit house position | SAM (Dana Whitlock) |
| 18 | 9.1 | "governed by the laws of the State of New York" | Replace: "the State of Illinois" | Replace | governing-law: Illinois or Delaware; 2023 MSA §9.1 | Legal (Elena Brandt) |
| 19 | 9.2 | "binding arbitration in New York, New York" | Replace: "the state and federal courts in Cook County, Illinois have exclusive jurisdiction" | Replace | venue-arbitration; 2023 MSA §9.2 | Legal (Elena Brandt) |
| 20 | 9.3 | "The prevailing party is entitled to recover its attorneys' fees." | Strike. | Strike | attorneys-fees | Procurement (Priya Raman) |
| 21 | 9.4 | "Provider may assign this Agreement without Customer's consent." | Replace with 2023 MSA §9.3: consent required, except a successor by merger with written notice and written assumption | Replace | assignment | Legal (Elena Brandt) |
| 22 | 9.5 | "Provider may use Customer's name and logo" | Replace: "only with Customer's prior written permission" | Replace | publicity | Procurement (Priya Raman) |
| 23 | 9.6 | "suspend the Services immediately and without notice if Customer breaches" | Replace: "only for material breach or an active security threat, after written notice and a chance to cure" | Replace | suspension | Procurement (Priya Raman) |
| 24 | 9.7 | "Acceptable Use Policy available at https://ostrava-ai.example/aup, as updated from time to time, is incorporated by reference" | Attach the policy as an exhibit frozen at signature; changes only by signed amendment | Replace | online-terms. Policy not fetched or saved this run [gap] | Procurement (Priya Raman) |
| 25 | 9.8 | "Any claim must be brought within one (1) year" | Strike. | Strike | limitations-period | Legal (Elena Brandt) |
| 26 | 9.9 | "If this Agreement conflicts with an order form, this Agreement prevails." | Replace: "Larkfield's addenda prevail; the signed order form controls commercial terms." | Replace | precedence | Legal (Elena Brandt) |
| 27 | New | (missing) | Add 2023 MSA §8.1: WCAG 2.1 AA conformance, a current VPAT, and a dated plan to fix gaps | Add | accessibility | Accessibility (Ingrid Solheim) |
| 28 | New | (missing) | Add 2023 MSA §8.2: general liability and cyber insurance, certificates on request | Add | insurance | Procurement (Priya Raman) |
| 29 | New | (missing) | Add 2023 MSA §9.4: changes only by written amendment signed by both parties | Add | online-terms (no unilateral changes) | Legal (Elena Brandt) |

## Required addenda

1. Larkfield Group rider, stating that it prevails over the vendor template (gate customer-rider).
2. Data addendum with the AI terms in rows 9 to 13, plus a security review (gate data-addendum).
3. Exhibit B service credits, for row 14.
4. The Acceptable Use Policy as a frozen exhibit, for row 24.

A simpler route: sign the renewal order under the executed 2023 MSA and set this draft aside. The 2023 MSA runs while any order form is in effect [MSA 2023 §2.1] and changes only by a signed amendment [MSA 2023 §9.4]. Legal confirms the 2023 MSA still applies to a new order.

## Protections from the 2023 documents that must carry forward

| Protection | 2023 source | What the draft does |
| --- | --- | --- |
| 3% renewal cap | MSA 2023 §3.2; Order LO-3301 p.1 | Lost: replaced by list price plus a minimum 7% (§2.3) |
| No automatic renewal | Order LO-3301 p.1 | Lost: auto-renews yearly, 60 days' notice (§2.2) |
| Termination for convenience, pro-rata refund | MSA 2023 §2.2 | Lost: fees non-cancellable (§3.2) |
| Customer owns data; no AI training | MSA 2023 §4.1, §4.2 | Lost: training allowed, vendor owns aggregates (§4.1, §4.2) |
| US data residency | MSA 2023 §4.3 | Lost (§4.3) |
| 48-hour breach notice | MSA 2023 §5.1 | Weakened to 72 hours from confirmation (§5.1) |
| 90-day export, certified deletion | MSA 2023 §5.2 | Weakened to deletion within 30 days, no export (§5.2) |
| 99.9% uptime, service credits | MSA 2023 §5.3 | Weakened to 99.5%, no credits (§5.3) |
| Vendor IP indemnity | MSA 2023 §6.1 | Lost; reversed to customer indemnity (§6.1) |
| 12-month cap with carve-outs | MSA 2023 §7.1 | Weakened to 6 months, no carve-outs (§7.1) |
| Accessibility and insurance | MSA 2023 §8.1, §8.2 | Lost |
| Illinois law, Cook County courts | MSA 2023 §9.1, §9.2 | Lost: New York law, arbitration (§9.1, §9.2) |
| Assignment only with consent | MSA 2023 §9.3 | Lost (§9.4) |
| Changes only by signed amendment | MSA 2023 §9.4 | Lost; AUP changes by URL (§9.7) |
| Net 30 payment | MSA 2023 §3.1 | Net 45 from invoice date (§3.1), acceptable |

## Pricing against the cap

| Option | Annual | Change vs $84,000 paid now [Order LO-3301 p.1] | Cap check |
| --- | --- | --- | --- |
| A, 1 year | $88,200 [Quote OQ-4410 p.1] | +$4,200, +5% [SAM Ask compare_options] | Over the 3% cap by $1,680 [SAM Ask uplift_check] |
| B, 3 years | $86,520 [Quote OQ-4410 p.2] | +$2,520, +3% [SAM Ask compare_options] | At the cap, $86,520 maximum [SAM Ask uplift_check] |
| C, 5 years | $85,680 [Quote OQ-4410 p.2] | +$1,680, +2% [SAM Ask compare_options] | Within the cap [SAM Ask uplift_check] |

The C rate on a 3-year term totals $257,040, which is $2,520 under Option B's $259,560 [SAM Ask compare_options]. Ask for it in writing as a revised quote; until then it is a hint [email 2026-12-04, Candidate].

## Items for Legal

1. Whether the 2023 MSA governs a new renewal order without this draft, and whether to decline the new MSA outright.
2. The rider and data addendum language for rows 9 to 16.
3. Row 1: acceptance by use means using the Services after 2026-12-31 could be argued as agreeing to this draft. Confirm the rider and order form say otherwise.
4. The Acceptable Use Policy at the URL in §9.7 has not been read [gap].

## Approval gates from contract_scan

Run on $85,680 a year for 3 years, total $257,040 [SAM Ask contract_scan]. At Option B's $259,560 [Quote OQ-4410 p.2] the same gates apply.

| Gate | Owner | Reason |
| --- | --- | --- |
| customer-rider | Legal (Elena Brandt) | Vendor's own contract: attach the Larkfield Group rider and say it prevails |
| data-addendum | Privacy (Elena Brandt) + Security (Joon-ho Park) | Data addendum with AI terms and a security review (moderate data risk) |
| competitive-quotes | Procurement (Priya Raman) | Total of $257,040 [SAM Ask contract_scan] is at or over the $25,000 threshold [house_positions]: three quotes or a single-source justification; 1 on file |
| formal-sourcing | Procurement (Priya Raman) | Total of $257,040 [SAM Ask contract_scan] is at or over the $150,000 threshold [house_positions]: formal sourcing event |
| click-through-legal-review | Legal (Elena Brandt) | Acceptance-by-use terms at $85,680 a year [SAM Ask contract_scan], at or over the $10,000 threshold [house_positions]: legal review |

## Dates

- 2026-12-31: last day of the current term, and the last day quote OQ-4410 is valid [Order LO-3301 p.1; Quote OQ-4410 p.1]. Order LO-3301 does not renew automatically, so without a new signed order the subscription ends that day. 24 days from today [SAM Ask date_status].
- 2026-12-18: the date Lena asked for a signed order to hold prices [email 2026-12-04, Candidate]. No quote or contract sets it; the quote's own validity runs to 2026-12-31. Treat it as a request.

## Gaps

- Acceptable Use Policy text not read or saved [gap]; owner Procurement (Priya Raman), at the URL in draft §9.7.
- The 3-year term at the 5-year rate is not in writing [Candidate]; owner SAM (Dana Whitlock), via a revised quote from Ostrava.
- Single-source justification or two more quotes not on file [gap]; owner Procurement (Priya Raman).
- Effective date of the draft MSA is undefined, so the auto-renew notice date in row 3 is an estimate [Candidate].
