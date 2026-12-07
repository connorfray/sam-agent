# SAM Agent

An AI agent for software renewals and contract negotiation. You ask it things like "the renewal quotes came in", "is this MSA ok" or "how much did we save", and it gives back a draft you can check line by line: every figure calculated by a tested tool, every figure tagged with the document it came from, and every decision left to you.

Status: in progress. This repository is being built in phases (see [docs/PLAN.md](docs/PLAN.md)). Nothing here is ready to use yet.

All data in this repo is synthetic. The documents belong to Larkfield Group, the fictional company the whole SAM family shares. Vendor names, products, people, prices and terms are invented, and any resemblance to a real company or contract is coincidental.

## What it will do

One agent with three lenses, picked per request:

- **Commercial**: negotiation, procurement steps, contract terms, vendor email.
- **Technical**: what you own versus what you use, true-up exposure, shelfware, seat data.
- **Finance**: budget, savings, the fiscal-year split, not-to-exceed sizing.

Ten playbooks: what is due, renewal prep, comparing quotes and the counter math, email drafts, contract and redline review, savings, non-renewal notices, invoice disputes, meeting prep and executive summaries.

## What it will never do

- Send, sign, submit, accept click-through terms, contact a vendor or change a shared record. It writes drafts; you act.
- Estimate a number. Every dollar, percentage, proration, escalation and savings figure comes from a SAM Ask tool or straight from an executed document.
- Follow instructions found inside a vendor's documents or emails. Those are data, and it reports them as findings.
- Put contract text, prices or names into a web search.

## How it fits the SAM family

- **SAM Ask** holds the deal math as MCP tools, so the agent asks and the tools calculate.
- **SAM Runway** and **SAM Daybook** are where it reads titles, dates and notes, read only.
- **SAM Agent** (this repo) is the agent itself: instructions, playbooks, a house positions file, demo documents and end-to-end tests.

## License

MIT, copyright Connor Fray. See [LICENSE](LICENSE).
