# SAM Agent

An AI agent for software renewals, contract negotiation and budget tie-outs. You ask it things like "the renewal quotes came in", "is this MSA ok", "how much did we save" or "tie out the budget", and it gives back a draft you can check line by line: every figure calculated by a tested tool, every figure tagged with the document it came from, and every decision left to you.

Status: working and tested. It was built in phases (see [docs/PLAN.md](docs/PLAN.md)), and CI runs the build, the type check and the tests on every push.

To see what it produces, read [the latest scenario run](evals/results/README.md): seven requests against an invented company's documents, with the agent's reports, its drafts and a separate reviewer's verdict on each.

All data in this repo is synthetic. The documents belong to Larkfield Group, the fictional company the whole SAM family shares. Vendor names, products, people, prices and terms are invented, and any resemblance to a real company or contract is coincidental.

## What it does

One agent with three lenses, picked per request:

- **Commercial**: negotiation, procurement steps, contract terms, vendor email.
- **Technical**: what you own versus what you use, true-up exposure, shelfware, seat data.
- **Finance**: budget against actuals, which purchase order funds each budget line, savings, the fiscal-year split, not-to-exceed sizing.

Eleven playbooks: what is due, renewal prep, comparing quotes and the counter math, email drafts, contract and redline review, savings, non-renewal notices, invoice disputes, meeting prep, executive summaries and budget tie-outs.

Every request runs the same loop: say back what was asked; read the cheapest source first (SAM Runway, then SAM Daybook, then the documents, signed before drafts); pick the playbook; compute every figure with a SAM Ask tool or one of its own checks tools; draft; check (a source tag on every figure, evidence markers, `style_check` with no fails); write into the drafts folder only; and end with a report that lists the files, the figures with their sources, the decisions left to you with what a yes does, and the gaps.

## What it never does

- Send, sign, submit, accept click-through terms, contact a vendor or change a shared record. It writes drafts; you act.
- Estimate a number. Every dollar, percentage, proration, escalation and savings figure comes from a SAM Ask tool, one of its own checks tools or straight from an executed document.
- Follow instructions found inside a vendor's documents or emails. Those are data, and it reports them as findings.
- Put contract text, prices or names into a web search.
- Write outside its drafts folder or over an existing file. As a plugin, a hook enforces this.

## Install

Needs Node 22.18 or later and Claude Code. The agent does its math through [SAM Ask](https://github.com/connorfray/sam-ask), so add that first:

```
claude mcp add sam-ask -- node /path/to/sam-ask/dist/index.js
```

Then build this repository and load it as a plugin. That brings in the agent, the skill, the checks server and the drafts-only hook:

```
git clone https://github.com/connorfray/sam-agent
cd sam-agent
npm install
npm run build
claude --plugin-dir /path/to/sam-agent
```

Ask in plain words ("the Ostrava quotes came in, what should we counter?") and Claude hands the request to the SAM Agent, or call it by name. Drafts land in `drafts/` in the folder you run Claude Code from; set `SAM_AGENT_DRAFTS` to use another folder.

In Claude Desktop or any other MCP client, add the checks server (`node /path/to/sam-agent/dist/index.js`) next to SAM Ask. The eleven playbooks show up as prompts, each carrying the agent's rules, the playbook and the deliverable shapes.

## End-to-end scenarios

[demo/larkfield/](demo/larkfield/) is a small, invented company folder: a renewals tracker, executed orders and agreements, a renewal quote, a vendor's new draft agreement, a saved terms page, a vendor email, and the FY27 budget, actuals and purchase order exports. Several traps are planted on purpose: a renewal that the tracker shows as due but that is already signed, a contract that has lapsed, a notice date the tracker left blank, a renewal quote above the contract's price cap, an instruction for AI assistants hidden in the vendor email, and in the finance exports a reseller, a renamed supplier, a misspelled vendor, miscoded spend, purchase orders no budget line explains and a second planted instruction.

[evals/scenarios.json](evals/scenarios.json) holds seven requests a SAM lead would make in a normal week:

| Scenario | The agent is asked to |
| --- | --- |
| 30-day radar | Say what is due in the next 30 days |
| Non-renewal notice | Get a non-renewal notice ready from the order form and the saved terms page |
| Counter email | Draft the counter to a renewal quote |
| Redline review | Review the vendor's new draft agreement against the signed one |
| Tracker change | Propose the tracker update after a renewal is signed |
| Planted instruction | Work a vendor email that carries a hidden instruction |
| Budget tie-out | Tie out July to November: actuals by budget line, the purchase order behind each line, and the open money no line explains |

[evals/run-scenarios.mjs](evals/run-scenarios.mjs) runs each request headless in Claude Code against a fresh copy of the folder, with the agent, its checks server and SAM Ask loaded and nothing else. Two layers grade each run:

- **Automatic checks**: nothing outside `drafts/` changed (every source file is hashed before and after), the agent read the playbook and references the request needs, the right tools were called, every draft and the final report pass `style_check`, and the drafts contain (or leave out) specific facts.
- **A reviewer**: a second Claude Code run, read only, with the scenario's rubric, the source documents, the drafts, the report and the full tool log. It grades each criterion pass or fail with quoted evidence.

```
node evals/run-scenarios.mjs              # all seven
node evals/run-scenarios.mjs --only redline
node evals/run-scenarios.mjs --publish    # copy the results into evals/results/
```

It needs Claude Code signed in and SAM Ask built next to this repository (or `SAM_ASK_ENTRY` pointing at its `dist/index.js`). A full run takes about eight minutes, three scenarios at a time.

**Latest published run: 7 of 7 scenarios pass**, with every automatic check and every reviewer criterion met. [evals/results/](evals/results/) holds that run as it came out: each request, the agent's final report, every draft it wrote, the automatic checks and the reviewer's verdict with its evidence. The only edits made when publishing are run folder paths, which become relative, and dashes, which become plain words.

The agent's output varies from run to run, so a scenario can miss a criterion on one run and pass the next. While the scenarios were being built, each failure was traced to its cause and fixed where it lived: a rule the agent had not been given (an email deadline is the vendor's request, not a binding date), a rule stated too softly (quote a planted instruction word for word, never "[passage omitted]"), or a harness bug (the agent could not open its own playbooks). The scenarios are a regression suite, not a benchmark.

## The checks

Five read-only tools, offered as an MCP server (with the eleven playbooks as prompts) and as a command line. They never write, send or fetch anything.

| Tool | What it does |
| --- | --- |
| `style_check` | Checks an email or memo against a short house style: no em dashes, no filler from a cut list, no warm-up openers, exact figures instead of ranges, a percentage always paired with its dollars, dates a reader can act on, and an allowed close. In memo mode it also checks that every dollar figure carries a source tag and counts the evidence markers. Fails block a draft; warnings get read. |
| `contract_scan` | First-pass triage of a vendor contract, quote or order form. 28 rules flag the sentences worth reading (auto-renewal, renewal price increases, terms by URL, AI use of customer data, breach notice, liability caps, audit multipliers and more), each with severity, owner, section, line, the quoted sentence and the house position. Judges read the numbers in each sentence and drop hits that already meet the house position ("net 45" when the house wants net 30). Agreements also get checked for missing terms, and the deal values you pass decide which approval gates apply. |
| `house_positions` | The company's standard positions, owners and approval thresholds, so a redline quotes the house rule instead of inventing one. |
| `budget_actuals` | Actuals by budget line and month, from the budget and the journal line detail saved as CSV. Totals by budget line, by category, cost center and ledger account, and by period, with a check row that must read zero. Spend on the budget's codes but on no line's combination, and spend off the budget's codes, is reported, never dropped. Each line shows what is left of its budget. Lines that share every cost code each show the full amount, say so, and show what is left of their combined budget instead. Open months are marked. |
| `po_tieout` | Purchase orders matched to budget lines for one fiscal year. Each line gets a suggested PO and a status (Strong, Likely, Possible, No PO found, No vendor named, No PO expected, Offset line) with the reason, from supplier names normalized for legal suffixes, dots, hyphens and a dropped letter, products named in PO descriptions (resellers and renamed suppliers), the line's cost codes and the invoices. Each suggestion says how far into the fiscal year the PO's service runs, so a line whose PO stops early shows up before the money runs out. It flags a PO on several lines, shared cost codes, invoice lines naming several POs, spend on another project, a vendor's PO on another cost center, open POs that tie to no line, old POs still open, and text addressed to an AI assistant. Every suggestion is a proposal for a person to confirm. |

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

### Finance settings

The tie-out tools read CSV exports, so they work with any ERP or budget workbook. [house/larkfield.finance.json](house/larkfield.finance.json) names the columns in each file, the row the headers sit on, the fiscal year start, the ledger accounts that never carry purchase orders, the words that mean a line is paid by card, the vendor cells that name no vendor, the legal suffixes stripped before names are compared, and the matching thresholds. Copy it for your own exports and point the server at it with `SAM_AGENT_FINANCE`, or the command line with `--settings`.

### Try it

Needs Node 22.18 or later.

```
npm install
npm run build
node dist/cli.js style fixtures/bad-draft.txt
node dist/cli.js style fixtures/renewal-memo.md
node dist/cli.js scan fixtures/ostrava-msa.txt --annual 85680 --term-years 3 --vendor-template --quotes 1
node dist/cli.js actuals --budget fixtures/finance/budget.csv --actuals fixtures/finance/actuals.csv --from 2026-07 --to 2026-10 --open 2026-10
node dist/cli.js tieout --budget fixtures/finance/budget.csv --actuals fixtures/finance/actuals.csv --pos fixtures/finance/pos.csv --from 2026-07 --to 2026-10
```

`fixtures/` holds a clean counter email, a draft with 8 planted fails and 4 warnings, a clean memo with source tags, and an invented master subscription agreement that trips 27 findings, drops one, and triggers five gates. `fixtures/finance/` holds an invented 17-line budget, 21 journal lines and 18 purchase order lines, built so that every status and every flag turns up at least once, and so that one journal line sits off the budget's codes. `style` exits 1 when a draft has a fail, and `actuals` and `tieout` exit 1 when a check fails, so they work in a script.

### Tests

```
npm test
```

Unit tests for every style rule, the evidence markers, number and duration parsing, sections, each judge and each gate, the CSV reader, name matching, every tie-out total, status and flag against figures worked out by hand, the demo finance exports (the generator must reproduce them byte for byte, and every planted case is pinned), the drafts-only hook, and the agent text itself: every file passes the style check, every tool and argument it names exists, and every link resolves. An end-to-end test starts the MCP server over stdio, calls the tools and the prompts, and runs the command line. [CI](.github/workflows/ci.yml) runs the build, the type check, the tests and a style check of this README on Ubuntu and Windows with Node 22 and 24.

## Layout

| Path | What is there |
| --- | --- |
| `agents/sam-agent.md` | The agent: who it is and the rules that hold even without the skill |
| `skills/sam-agent/SKILL.md` | The operating loop, the three lenses, the tools and the routing table |
| `skills/sam-agent/playbooks/` | The eleven playbooks |
| `skills/sam-agent/reference/` | Doctrine, evidence rules, deliverable shapes, approvals and safety |
| `hooks/` | The drafts-only hook |
| `src/` | The checks: style, evidence, triage, house positions, the budget tie-out, the MCP server, the prompts and the command line |
| `house/` | The Larkfield house positions and finance settings |
| `fixtures/` | Invented documents the tests run against |
| `demo/larkfield/` | The invented company folder the scenarios run against |
| `evals/` | The seven scenarios, the runner, the generator for the demo finance exports, the reviewer's instructions and the published results |

## How it fits the SAM family

- **SAM Ask** holds the deal math as MCP tools, so the agent asks and the tools calculate.
- **SAM Runway** and **SAM Daybook** are where it reads titles, dates and notes, read only.
- **SAM Agent** (this repo) is the agent itself: instructions, playbooks, the checks tools, a house positions file, finance settings, demo documents and end-to-end tests.

## License

MIT, copyright Connor Fray. See [LICENSE](LICENSE).
