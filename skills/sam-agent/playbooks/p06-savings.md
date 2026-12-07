# P6 Savings

Lens: Finance leads.

The user wants to know what a negotiation saved, by category and by fiscal year.

## Gather

- Baseline: what the company paid for comparable scope before (the prior annual price), from the prior order.
- Quoted: the vendor's first quote for the new term, or the average bid if there was a competition.
- Final: the signed annual price.
- Term years and the effective date, from the signed order.
- Scope changes between the prior and new term (seats, modules). If scope changed, compare like with like or say why you did not.

## Compute

`savings_summary` with baseline, final, quoted, term years, the effective date and, when the company's fiscal year does not start in July, `fiscal_year_start_month`. It returns:

- Hard savings: reduced spend against comparable prior spend, floored at zero.
- Cost avoidance: the reduction off the quote above the larger of final and baseline, so the two never double count.
- Lifetime figures over the term.
- The fiscal-year split of one year's savings, by the fiscal quarter of the effective date.
- An increase reported as an increase, never as negative savings.

Use `price_change` to show a multi-year trend; a swing it flags "check scope" stays out of totals.

## Output

A short memo in the drafts folder, `<vendor>_savings_<as-of date>.md`: Hard savings, Cost avoidance, Lifetime, the split by fiscal year, and one line on what drove it. Every figure tagged with its source. Run `style_check` in memo mode.

## Traps

- Never count list price as the baseline for hard savings.
- If the final price is above the baseline, say so first: an increase held to a smaller increase is cost avoidance, not savings.
- A percentage always comes with its dollars.
