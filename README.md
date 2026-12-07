# SAM Agent

An AI agent for software renewals and contract negotiation. You ask it things like "the renewal quotes came in", "is this MSA ok" or "how much did we save", and it gives back a draft you can check line by line: every figure calculated by a tested tool, every figure tagged with the document it came from, and every decision left to you.

Status: in progress. This repository is being built in phases (see [docs/PLAN.md](docs/PLAN.md)). The checks the agent runs on its own work are done and tested; the agent itself comes next.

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

## The checks (ready now)

Three read-only tools, offered as an MCP server and as a command line. They never write, send or fetch anything.

| Tool | What it does |
| --- | --- |
| `style_check` | Checks an email or memo against a short house style: no em dashes, no filler from a cut list, no warm-up openers, exact figures instead of ranges, a percentage always paired with its dollars, dates a reader can act on, and an allowed close. In memo mode it also checks that every dollar figure carries a source tag and counts the evidence markers. Fails block a draft; warnings get read. |
| `contract_scan` | First-pass triage of a vendor contract, quote or order form. 28 rules flag the sentences worth reading (auto-renewal, renewal price increases, terms by URL, AI use of customer data, breach notice, liability caps, audit multipliers and more), each with severity, owner, section, line, the quoted sentence and the house position. Judges read the numbers in each sentence and drop hits that already meet the house position ("net 45" when the house wants net 30). Agreements also get checked for missing terms, and the deal values you pass decide which approval gates apply. |
| `house_positions` | The company's standard positions, owners and approval thresholds, so a redline quotes the house rule instead of inventing one. |

Evidence markers, used in every memo, matrix and log the agent writes:

| Marker | Means |
| --- | --- |
| (none) | Validated: an executed document, a vendor-issued quote or order form, or a fact its owner stated on the record |
| `[Candidate]` | An email, a verbal claim, a note, an inference or a web page |
| `[Conflicting]` | Two executed documents disagree; both are kept and one is named as current |
| `[gap]` | Something needed is missing; the line says who owns it |
| `[OCR, verify]` | A figure read from a scan, to be checked against the image |

### House positions

Triage compares every clause with [house/larkfield.positions.json](house/larkfield.positions.json): governing law and venue, the renewal price cap, breach notice hours, data retention days, payment terms, the liability cap, the SLA, data residency, who owns each kind of issue, the approval thresholds, and the position text for every rule. Copy the file, change the values to your own company's, and point the server at it with `SAM_AGENT_HOUSE`.

### Try it

Needs Node 22.18 or later.

```
npm install
npm run build
node dist/cli.js style fixtures/bad-draft.txt
node dist/cli.js style fixtures/renewal-memo.md
node dist/cli.js scan fixtures/ostrava-msa.txt --annual 85680 --term-years 3 --vendor-template --quotes 1
```

`fixtures/` holds a clean counter email, a draft with 8 planted fails and 4 warnings, a clean memo with source tags, and an invented master subscription agreement that trips 27 findings, drops one, and triggers five gates. `style` exits 1 when a draft has a fail, so it works in a script.

To add the tools to Claude Code:

```
claude mcp add sam-agent-checks -- node /path/to/sam-agent/dist/index.js
```

### Tests

```
npm test
```

Unit tests for every style rule, the evidence markers, number and duration parsing, sections, each judge and each gate, plus an end-to-end test that starts the MCP server over stdio and runs the command line.

## How it fits the SAM family

- **SAM Ask** holds the deal math as MCP tools, so the agent asks and the tools calculate.
- **SAM Runway** and **SAM Daybook** are where it reads titles, dates and notes, read only.
- **SAM Agent** (this repo) is the agent itself: instructions, playbooks, a house positions file, demo documents and end-to-end tests.

## License

MIT, copyright Connor Fray. See [LICENSE](LICENSE).
