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

## Ground rules for the build

- Every figure in a test or a demo is invented for Larkfield and computed by the code, then checked by hand.
- No em dashes or spaced en dashes anywhere, code and comments included. The one exception is `fixtures/bad-draft.txt`, which plants them on purpose so the style check has something to catch; tests write them as escapes.
- Say contract, quote, order form or document.
- The agent writes drafts and logs only, never shared records, and every approval it asks for spells out what a yes does.
