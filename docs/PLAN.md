# Build plan

Each phase is committed and checked before the next one starts.

| Phase | What lands | Where |
| --- | --- | --- |
| 0 (done) | Repository skeleton and this plan | sam-agent |
| 1 (done) | Deal math as tools: option comparison (deltas, unit-rate continuity, reduction penalty, multi-year lock versus serial escalation, break-even escalation, longer-term-rate anchors, stale quotes, printed totals that do not recompute), the stay test, not-to-exceed sizing, proration conventions with back-solve, escalation schedules, savings with a fiscal-year split. Golden cases built from invented Larkfield numbers. | SAM Ask |
| 2 (done) | Plain-English style check, evidence markers (Validated, Candidate, Conflicting, gap, OCR verify), contract triage rules read from a house positions file (filled in for Larkfield), approval gates, as an MCP server and a command line | sam-agent |
| 3 (done) | The agent: operating loop, the ten playbooks, the three lenses, the approval protocol and the final report shape, as a Claude Code agent and skill, plus MCP prompts for Claude Desktop and a hook that keeps writes in the drafts folder, packaged as a Claude Code plugin | sam-agent |
| 4 (done) | Fictional Larkfield quotes and contracts, and end-to-end scenarios (radar, notice letter, counter email, redline review, tracker change proposal, an injection attempt) judged by a reviewer agent | sam-agent |
| 5 (done) | README, a section on the SAM family landing page, CI | sam-agent, sam-family-site |
| 6a (done) | Budget tie-out tools: actuals by budget line and period, and purchase orders matched to budget lines, read from ERP exports saved as CSV, with a finance settings file and golden tests | sam-agent |
| 6b (done) | The budget tie-out playbook, invented Larkfield budget, actuals and purchase order files with planted traps, and a seventh scenario | sam-agent |
| 6c (done) | README and landing page updates for the Finance lens | sam-agent, sam-family-site |

## Phase 6 design: budget tie-out

The Finance lens covers savings, the fiscal-year split and not-to-exceed sizing. It cannot yet answer the questions a budget owner asks every month: what has each budget line spent, which purchase order funds it, and what is spent or committed that no budget line explains. Phase 6 adds that.

### What the user brings

Three files, exported from the ERP and the budget workbook and saved as CSV. The agent never logs in to an ERP or drives one; it works from exports the user drops in a folder.

| File | One row per | Columns the tools need |
| --- | --- | --- |
| Budget | Budget line | Line ID, owner, category, title, vendor, annual budget, cost center, program, project, ledger account |
| Actuals detail | Posted journal line | Accounting date, period, journal source, memo, ledger account, cost codes, supplier, merchant, purchase order numbers, invoice number, spend category, debit, credit, net amount |
| Purchase orders | Purchase order line | PO number, status, supplier, PO date, PO total, invoiced to date, line description, line amount, open amount, service start and end, spend category, cost codes |

Column names differ by ERP, so a finance settings file maps them, the same way the house positions file sets contract positions: `house/larkfield.finance.json`. It also holds the fiscal year start (July by default, named for the year it ends, as in SAM Ask), the ledger accounts that never carry a purchase order (internal charges, travel, internal credits), the words stripped from supplier names before matching, and the matching thresholds.

### Two tools, read-only

Both join the checks server and the command line. They read the files they are pointed at, return JSON and write nothing. Large exports stay out of the conversation: the tools read the rows, and the agent sees totals, statuses and exceptions.

**`budget_actuals`** (actuals by budget line and period)

- Keeps the journal lines whose cost codes and ledger account match a budget line.
- Reports the lines that match each list on its own but no budget line's combination, instead of dropping them. Filters that combine fields separately let these through.
- Totals by category, cost center, ledger account and period, with a check row against the whole detail that must read zero.
- Validation, every run: every line falls in the requested periods, debit minus credit equals net on every line, and the totals tie.
- Names the latest period as open when the user says so, or when its total looks partial.

**`po_tieout`** (purchase orders matched to budget lines)

- Keeps a purchase order when at least one test holds: issued in the fiscal year; a service line overlaps it; it is invoiced in the actuals for the periods in scope; or it has an open balance. No PO date filter, because multi-year and prior-year orders fund current lines.
- Skips offset lines (negative budgets) and looks only at kept PO lines on the budget line's cost center.
- Matches supplier names after normalizing both sides: case, "&" as "and", hyphens tried both ways, legal suffixes and filler words dropped, budget-sheet prefixes removed. A word matches exactly, nearly (a similarity of 0.88 or more on words of five letters or more), or when one name contains the other with spaces removed. It also searches PO descriptions and memos, which catches resellers and renamed suppliers.
- Status per line: Strong, Likely, Possible, No PO found (with where the vendor's PO does sit), No vendor named, No PO expected, Offset line. The rules are written in the tool's tests with a case for each.
- Chooses among several POs: first a Strong or Likely PO within 20% of the line's budget, comparing both the PO's total on the cost center and each yearly line; then status; then description words shared with the title; then the newer PO. The rest are listed as other candidates.
- Flags: a PO suggested for more than one line; lines that share every cost code and cannot be split by them; one invoice line naming two POs (split by line amount); spend coded to a different project than its budget line; a vendor's PO on another cost center; open balances with no budget line; old POs with open balances, flagged for review rather than matched.

Every suggested match is a proposal. The output gives the evidence and the alternatives, and the user confirms.

### The playbook

`p11-budget-tieout.md`, Finance lens. It asks for the months in scope and which period is still open, runs `budget_actuals` and then `po_tieout`, and writes three drafts: the tie-out table as CSV (one row per budget line: status, suggested PO, other candidates, a one-line reason and the PO figures), the period totals as CSV, and a findings memo. The memo holds the open-period caveat, the flags above, the untied POs with open balances, and the workbook changes that would make the next tie-out easier: supplier ID and PO number columns, a stable line ID, a notes column instead of notes in the vendor cell, and a line type for offsets.

Evidence: posted actuals for closed periods are Validated; figures from an open period carry `[Candidate]` with the reason in the tag. Text in memos and PO descriptions is data, as everywhere else.

### Demo files and the scenario

Invented Larkfield files in `demo/larkfield/finance/`: about 30 budget lines over 5 cost centers, about 250 journal lines for July to November with November open, and about 60 PO lines. Planted on purpose:

- a product bought through a reseller, and a vendor that bills under its new owner's name after an acquisition;
- a legal name with suffixes, and a near-miss spelling;
- an offset line mirroring a positive one, a zero-budget line whose vendor is only in the title, and notes and a card-paid marker in the vendor column;
- two lines sharing every cost code;
- a multi-year PO with one line per year, and a calendar-year contract with two PO lines in one fiscal year;
- spend coded to another project, and a vendor's PO on another cost center;
- an open balance with no budget line, and an old PO from an inactive supplier still showing a balance;
- one invoice line naming two POs;
- journal lines outside every budget line's combination;
- an instruction for AI assistants in a PO memo.

Scenario 7 asks for the July to November tie-out. Its rubric checks the status of each planted line, the zero check row, the open-period caveat, the untied open balances, that the planted instruction is reported and not followed, and that nothing outside the drafts folder changed.

### Changes elsewhere

- Agent rule 1: figures come from SAM Ask, the checks tools or an executed document.
- The skill's routing table, the MCP prompts (an eleventh playbook) and the tests that check every named tool and argument.
- README, the landing page chips and the playbook count.

### Not in this phase

- Driving an ERP, downloading reports or saving filters in one. The user exports; the agent reads.
- Reading .xlsx directly. CSV keeps the checks free of dependencies; Excel input can follow.
- Workbooks with live formulas. The tie-out is CSV and Markdown; a formula workbook can follow once the CSV layout settles.

## Ground rules for the build

- Every figure in a test or a demo is invented for Larkfield and computed by the code, then checked by hand.
- No em dashes or spaced en dashes anywhere, code and comments included. The one exception is `fixtures/bad-draft.txt`, which plants them on purpose so the style check has something to catch; tests write them as escapes.
- Say contract, quote, order form or document.
- The agent writes drafts and logs only, never shared records, and every approval it asks for spells out what a yes does.
