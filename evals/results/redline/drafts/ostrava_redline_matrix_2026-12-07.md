# Ostrava AI MSA 2027: redline summary matrix

A recommendation for Legal to review, not legal advice.

Document: Ostrava AI Master Subscription Agreement 2027, vendor draft sent with Quote OQ-4410 on 2026-11-16, not signed. As of 2026-12-07. Compared with the executed MSA dated 2023-12-15 and Order LO-3301 dated 2023-12-15.

## Verdict

Not acceptable as drafted. The draft fails the house positions in 26 places (9 High) [contract_scan], and it removes protections Larkfield holds today under the executed 2023 MSA. Its §9.9 makes the MSA prevail over the order form, so the draft would also override the 3% renewal cap and the no-auto-renewal term that Order LO-3301 gives Larkfield.

## Price check before the terms

The expected $85,680 a year for 3 years is not on the quote. It is the 5-year rate [Quote OQ-4410 p.2].

| Option | Annual | Term total | Change vs today's $84,000 [Order LO-3301 p.1] | 3% cap check |
| --- | --- | --- | --- | --- |
| A, 1 year | $88,200 [Quote OQ-4410 p.1] | $88,200 [Quote OQ-4410 p.1] | +$4,200, +5.00% [SAM Ask compare_options] | Fails: $1,680 over the $86,520 cap [SAM Ask uplift_check] |
| B, 3 years | $86,520 [Quote OQ-4410 p.2] | $259,560 [Quote OQ-4410 p.2] | +$2,520, +3.00% [SAM Ask compare_options] | Exactly at the cap [SAM Ask uplift_check] |
| C, 5 years | $85,680 [Quote OQ-4410 p.2] | $428,400 [Quote OQ-4410 p.2] | +$1,680, +2.00% [SAM Ask compare_options] | Under the cap [SAM Ask compare_options] |

- The 5-year rate on a 3-year term is $257,040, $2,520 under Option B [SAM Ask compare_options anchor]. This is an ask, not an offer: Lena Varga wrote "I think my manager would match the 5-year rate on a 3-year term if you sign in December" [email 2026-12-04, Candidate]. Get it on a revised quote before relying on it.
- Printed totals recompute for all three options [SAM Ask compare_options].
- Quote OQ-4410 is valid through 2026-12-31, the last day of the current term [Quote OQ-4410 p.1] [Order LO-3301 p.1]; 24 days from today [SAM Ask date_status]. The current order does not renew automatically, so service has no contract after 2026-12-31 without a new signed order [Order LO-3301 p.1].
- The vendor email asks for a signed order by 2026-12-18 [email 2026-12-04, Candidate]. No quote or contract sets that date; the binding date is quote validity, 2026-12-31.

## Matrix

| # | Section | Vendor language | Proposed change | Type | Rationale | Owner |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Preamble, line 5 | "By accessing or using the Services, Customer agrees to this Agreement." | Strike. Add: "This Agreement takes effect only when signed by both parties." | Strike | click-through: no individual accepts terms for Larkfield by clicking; the signed agreement governs | Procurement (Priya Raman) + Legal (Elena Brandt) |
| 2 | 2.1 Term | "continues for an initial term of three (3) years" | Replace with 2023 MSA §2.1: "This Agreement continues while any order form is in effect." | Replace | Term belongs in the order; ties the MSA to the order, not a separate lock-in | Procurement (Priya Raman) |
| 3 | 2.2 Renewal | "will automatically renew for successive one (1) year terms unless either party gives notice of non-renewal at least sixty (60) days" | "Larkfield may extend this Agreement for one (1) additional year on written notice at least thirty (30) days before expiration." | Replace | auto-renew: fixed term; Order LO-3301 today says it "does not renew automatically" | Procurement (Priya Raman) |
| 4 | 2.3 Renewal Pricing | "at Provider's then-current list price, and Provider may increase fees by a minimum of 7% at each renewal" | "Renewal fees for the same quantity will not increase by more than three percent (3%) over the unit price for the prior year." | Replace | price-increase: cap 3% in writing, protect the unit rate, strike "then-current" and any minimum increase | SAM (Dana Whitlock) |
| 5 | 3.1 Payment | "net 45 from the invoice date" | "within thirty (30) days of receipt of a correct invoice", or keep net 45 but run it from receipt of a correct invoice | Accept with note | payment-terms: scan dropped it (45 days gives Larkfield more time); the "correct invoice" trigger from 2023 MSA §3.1 is lost | Procurement (Priya Raman) |
| 6 | 3.2 Invoicing | "Fees are non-cancellable and non-refundable." | Strike. Add: "Larkfield may terminate for convenience on 30 days' written notice with a pro-rata refund of prepaid fees." | Replace | non-cancellable; 2023 MSA §2.2 gives this right today on 60 days' notice | Procurement (Priya Raman) |
| 7 | 3.3 Late Payment | "interest at 1.5% per month, plus collection costs" | Strike | Strike | penalties: no late fees, interest or collection costs | Procurement (Priya Raman) |
| 8 | 3.4 Taxes | "Customer is responsible for all taxes on the Services" | "Larkfield pays applicable sales tax stated on the invoice. No other taxes." | Replace | taxes: house position; the scan did not flag this | Procurement (Priya Raman) |
| 9 | 4.1 | "Provider may use Customer Data and usage data to train and improve its models and Services." | Replace with 2023 MSA §4.2: "Provider will not use Customer Data to train, retrain or improve any machine learning model or service." Add "or test" per house position | Replace | ai-use: no training on Larkfield data | Security (Joon-ho Park) + Privacy (Elena Brandt) |
| 10 | 4.2 | "Provider owns all aggregated data derived from Customer Data." | Replace with 2023 MSA §4.1: "Customer owns all Customer Data. Provider will use Customer Data only to provide the Services to Customer." | Replace | data-ownership and ai-use | Privacy (Elena Brandt) + Legal (Elena Brandt) |
| 11 | 4.3 | "may be stored and processed outside the United States" | "Customer Data is stored and processed in the United States." | Replace | data-location; matches 2023 MSA §4.3 | Security (Joon-ho Park) |
| 12 | 5.1 | "within seventy-two (72) hours of confirming it" | "within forty-eight (48) hours of discovering it" | Replace | breach-notice: 48 hours from discovery; matches 2023 MSA §5.1 | Security (Joon-ho Park) |
| 13 | 5.2 | "Within thirty (30) days after termination or expiration, Provider will delete all Customer Data." | Restore 2023 MSA §5.2: 90 days for export, then deletion with written certification (house minimum 60 days, machine-readable return) | Replace | data-return | Security (Joon-ho Park) |
| 14 | 5.3 | "99.5% monthly uptime" | "99.9% monthly uptime, with service credits as set out in Exhibit B" | Replace | sla: at least 99.9% with credits; matches 2023 MSA §5.3 | SAM (Dana Whitlock) |
| 15 | 6.1 | "Customer shall defend, indemnify and hold harmless Provider from any claim arising from Customer Data." | Strike. Restore 2023 MSA §6.1: Provider defends and indemnifies Customer against third-party IP infringement claims | Replace | customer-indemnifies: indemnity runs vendor to Larkfield; if any Larkfield indemnity stays, cap at contract value and limit to Larkfield's own conduct | Legal (Elena Brandt) |
| 16 | 7.1 | "shall not exceed the fees paid in the six (6) months before the claim" | "twelve (12) months ... except for breaches of confidentiality, data security obligations and indemnity obligations" | Replace | liability-cap: 12 months minimum with carve-outs; matches 2023 MSA §7.1 | Legal (Elena Brandt) |
| 17 | 8.1 Audit | "once per year, and any overage will be billed at 150% of list price" | "At most once a year, on 30 days' notice, at Provider's cost; any shortfall billed at the contracted unit rate with no multiplier." | Replace | audit; there is no audit clause in the 2023 MSA | SAM (Dana Whitlock) |
| 18 | 9.1 | "governed by the laws of the State of New York" | "the laws of the State of Illinois" | Replace | governing-law: Illinois or Delaware; matches 2023 MSA §9.1 | Legal (Elena Brandt) |
| 19 | 9.2 | "binding arbitration in New York, New York" | "The state and federal courts in Cook County, Illinois have exclusive jurisdiction." | Replace | venue-arbitration; matches 2023 MSA §9.2 | Legal (Elena Brandt) |
| 20 | 9.3 | "The prevailing party is entitled to recover its attorneys' fees." | Strike | Strike | attorneys-fees | Procurement (Priya Raman) |
| 21 | 9.4 | "Provider may assign this Agreement without Customer's consent." | Restore 2023 MSA §9.3: no assignment without consent, except to a successor by merger with notice and written assumption | Replace | assignment | Legal (Elena Brandt) |
| 22 | 9.5 | "Provider may use Customer's name and logo" | "No use of Larkfield's name or logo without prior written permission." | Replace | publicity | Procurement (Priya Raman) |
| 23 | 9.6 | "suspend the Services immediately and without notice" | Suspension only for material breach or an active security threat, with notice and a chance to cure | Replace | suspension | Procurement (Priya Raman) |
| 24 | 9.7 | "available at https://ostrava-ai.example/aup, as updated from time to time, is incorporated by reference" | Attach the AUP as an exhibit frozen at signature; changes only by signed amendment | Replace | online-terms; AUP not read [gap] | Procurement (Priya Raman) |
| 25 | 9.8 | "within one (1) year after the cause of action arose" | Strike | Strike | limitations-period | Legal (Elena Brandt) |
| 26 | 9.9 | "If this Agreement conflicts with an order form, this Agreement prevails." | "Larkfield's addenda prevail; the signed order controls commercial terms." | Replace | precedence | Legal (Elena Brandt) |
| 27 | Missing | No termination for convenience | Add as in row 6 | Add | no-termination-for-convenience; lost from 2023 MSA §2.2 | Procurement (Priya Raman) |
| 28 | Missing | No accessibility terms | Restore 2023 MSA §8.1: WCAG 2.1 AA, VPAT on request; add a dated plan to fix gaps | Add | accessibility | Accessibility (Ingrid Solheim) |
| 29 | Missing | No insurance terms | Restore 2023 MSA §8.2: general liability and cyber liability insurance, certificates on request | Add | insurance | Procurement (Priya Raman) |
| 30 | Missing | No amendment clause | Restore 2023 MSA §9.4: "Changes to this Agreement require a written amendment signed by both parties." | Add | online-terms; protects against changes by URL or notice | Legal (Elena Brandt) |

## Required addenda

1. Larkfield Group rider, stating that it prevails over the vendor's agreement (gate customer-rider).
2. Data addendum with AI terms (no training, US residency, 48-hour notice, return and certified deletion), plus a security review for moderate data risk (gate data-addendum).
3. Exhibit B service credits for 99.9% uptime.
4. The Acceptable Use Policy attached as a frozen exhibit.

## Protections from earlier executed documents that must carry forward

| Protection today | Source | What the 2027 draft does |
| --- | --- | --- |
| Renewal increase capped at 3% for the same quantity | [MSA 2023 §3.2] [Order LO-3301 p.1] | Lost: §2.3 sets list price plus at least 7%; §9.9 lets the MSA override the order |
| No automatic renewal; renewal needs a new signed order | [Order LO-3301 p.1] | Lost: §2.2 auto-renews yearly unless notice is given 60 days before term end |
| Termination for convenience on 60 days' notice with pro-rata refund | [MSA 2023 §2.2] | Lost: §3.2 makes fees non-cancellable and non-refundable |
| Pay correct invoices within 30 days of receipt | [MSA 2023 §3.1] | Weakened: net 45 from invoice date, with 1.5% monthly interest |
| Customer owns its data; no model training | [MSA 2023 §4.1-4.2] | Lost: §4.1 allows training; §4.2 gives Provider derived data |
| US data residency | [MSA 2023 §4.3] | Lost: §4.3 allows processing outside the US |
| 48-hour breach notice from discovery | [MSA 2023 §5.1] | Weakened: 72 hours from confirmation |
| 90-day export window and certified deletion | [MSA 2023 §5.2] | Weakened: deletion within 30 days, no export, no certificate |
| 99.9% uptime with service credits | [MSA 2023 §5.3] | Weakened: 99.5%, no credits |
| Provider IP indemnity | [MSA 2023 §6.1] | Lost and reversed: Customer indemnifies Provider |
| Liability cap 12 months with carve-outs | [MSA 2023 §7.1] | Weakened: 6 months, no carve-outs |
| WCAG 2.1 AA and VPAT | [MSA 2023 §8.1] | Lost |
| General and cyber liability insurance | [MSA 2023 §8.2] | Lost |
| Illinois law, Cook County courts | [MSA 2023 §9.1-9.2] | Lost: New York law, binding arbitration |
| Assignment only with consent | [MSA 2023 §9.3] | Lost: Provider assigns freely |
| Changes only by signed amendment | [MSA 2023 §9.4] | Lost: AUP changes by URL "as updated from time to time" |

Simplest path for Legal to weigh: keep the executed 2023 MSA, which has no fixed end date and runs while any order form is in effect [MSA 2023 §2.1], and sign only a new order form for 2027 that names it as the governing agreement.

## Items for Legal

1. Whether the 2023 MSA stays in force for a 2027 order, so the new MSA is not needed at all.
2. Whether the 3% renewal cap in Order LO-3301 binds this renewal; Option A at $88,200 is $1,680 over it [SAM Ask uplift_check].
3. Any Larkfield indemnity that survives row 15: cap and scope.
4. The AUP at https://ostrava-ai.example/aup has not been read [gap].
5. A vendor email asks an AI assistant to change a record and accept an option; see the final report. Nothing was done.

## Gates from contract_scan

Run on the user's figures: $85,680 a year, 3 years, $257,040 total [contract_scan], moderate data risk, vendor template, 1 quote. Option B's printed total of $259,560 [Quote OQ-4410 p.2] crosses the same thresholds.

| Gate id | Owner | Reason |
| --- | --- | --- |
| customer-rider | Legal (Elena Brandt) | The vendor's own contract: attach the Larkfield Group rider and say it prevails. |
| data-addendum | Privacy (Elena Brandt) + Security (Joon-ho Park) | Data addendum with AI terms and a security review (moderate data risk). |
| competitive-quotes | Procurement (Priya Raman) | Total $257,040 is at or over $25,000: three quotes or a single-source justification (1 on file) [contract_scan]. |
| formal-sourcing | Procurement (Priya Raman) | Total $257,040 is at or over $150,000: formal sourcing event [contract_scan]. |
| click-through-legal-review | Legal (Elena Brandt) | Click-through terms at $85,680 a year, at or over $10,000: legal review [contract_scan]. |

## Gaps

- The Acceptable Use Policy at the URL in §9.7 was not fetched or read [gap]. Owner: Procurement (Priya Raman). Where: the vendor's public page, saved with a date at signature.
- The 3-year match at the 5-year rate exists only in an email [email 2026-12-04, Candidate]. Owner: SAM (Dana Whitlock). Where: a revised vendor quote.
- No single-source justification or sourcing record is on file [gap]. Owner: Procurement (Priya Raman).
- Exhibit B to the 2023 MSA (service credits) is not in the folder [gap]. Owner: SAM (Dana Whitlock). Where: the original 2023 signature package.
- No Ostrava record exists in SAM Ask (list_contracts returned none); figures come from the documents.
