# P10 Executive summary

Lens: Finance leads; Commercial for what was won.

The user needs a negotiation written up for an approver or for the record.

## Gather

The opening quote, the final signed order, the prior order, the term, scope changes, terms won (caps, termination rights, option years, data terms), the people and departments involved, and the dates.

## Compute

- `savings_summary` for hard savings, cost avoidance, lifetime and the fiscal-year split.
- `compare_options` or `escalation_schedule` for the multi-year view against the first proposal and against yearly escalation.
- `price_change` for the reduction off the opening quote in dollars and percent.

## Output

`<vendor>_executive_summary_<as-of date>.md` in the drafts folder, in the shape in [../reference/deliverables.md](../reference/deliverables.md):

- Header: To, From, Cc, Date, Subject, Department(s), Supplier, Annual Supplier Spend.
- **Background:** what was renewing or being bought, and why it mattered.
- **Challenges Identified:** the price move, the terms, the timing.
- **Key Actions Taken:** what was done, in order, briefly.
- **Cost Avoidance, Savings and Value Add:** lead with the reduction off the opening quote in dollars and percent; then against current spend; then the multi-year view against the first proposal and against yearly escalation; then scope changes; then terms won.

Every figure tagged with its source. Run `style_check` in memo mode. For a total at or over the house executive summary threshold (`house_positions`), say that senior approval is needed and who owns it.

## Traps

- An increase is reported as an increase, even when it is smaller than the vendor asked.
- Name people only where the summary needs them.
