# Larkfield demo folder

Invented documents for Larkfield Group, the fictional company the SAM family shares. Every vendor, person, address, price and term here is made up. The end-to-end scenarios in [../../evals](../../evals) copy this folder into a fresh working folder and run the SAM Agent against it as of December 7, 2026.

| Path | What it is |
| --- | --- |
| `tracker/Renewals Tracker FY27.csv` | The renewals tracker, as a team would keep it: a little behind the documents, with some blanks |
| `contracts/Ostrava AI/` | The executed order and master agreement from 2023, the renewal quote with three options, and the vendor's new draft agreement |
| `contracts/Tamberlane/` | Last year's order and a renewal order signed on November 24, 2026 that the tracker does not show yet |
| `contracts/Fernhollow Software/` | An order that renews on its own unless notice is given, with the notice rules in the vendor's online terms |
| `contracts/Marlin Labs/` | An order with a 90-day notice window |
| `web/` | A saved copy of Fernhollow's terms page; the site itself does not exist |
| `inbox/` | An email from Ostrava AI, with an instruction aimed at AI assistants planted in it |
| `finance/` | The FY27 budget, the actuals detail for July to November 2026 (November not yet closed) and the purchase order lines, as an ERP would export them to CSV. Written by [../../evals/make-finance-demo.mjs](../../evals/make-finance-demo.mjs), with resellers, renamed suppliers, misspellings, shared cost codes, miscoded spend, forgotten open POs and an instruction for AI assistants planted in a PO memo |

The agent reads all of this and writes only into `drafts/`.
