/**
 * The eleven playbooks as MCP prompts, for clients without Claude Code skills (Claude Desktop and others).
 * Each prompt carries the agent's rules, one playbook and the deliverable shapes, read from the same
 * Markdown files the Claude Code skill uses, so there is one copy of the text.
 */
import { readFileSync } from "node:fs";
import type { McpServer } from "@modelcontextprotocol/server";
import * as z from "zod";

const ROOT = new URL("../", import.meta.url);
/** Line endings are normalized, so a Windows checkout with CRLF gives the same prompts. */
const read = (path: string) => readFileSync(new URL(path, ROOT), "utf8").replace(/\r\n/g, "\n");

export interface Playbook {
  /** Prompt name, for example "renewal_prep". */
  name: string;
  file: string;
  title: string;
  description: string;
}

export const PLAYBOOKS: Playbook[] = [
  { name: "what_is_due", file: "p01-what-is-due.md", title: "What is due", description: "Prioritized radar of renewals, notice dates and deadlines, checked against signed documents." },
  { name: "renewal_prep", file: "p02-renewal-prep.md", title: "Renewal prep", description: "Facts, options math and a position (ask, fallback, floor) for one renewal." },
  { name: "compare_and_counter", file: "p03-compare-and-counter.md", title: "Compare quotes and counter", description: "Option table, anchors, lock value, break-even and the counter." },
  { name: "email_draft", file: "p04-email-draft.md", title: "Email draft", description: "A vendor or stakeholder email that passes the style check, with notes below a --- line." },
  { name: "contract_review", file: "p05-contract-review.md", title: "Contract or redline review", description: "Clause triage, a redline summary matrix with house language and owners, and approval gates." },
  { name: "savings", file: "p06-savings.md", title: "Savings", description: "Hard savings, cost avoidance, lifetime and the fiscal-year split." },
  { name: "notice_letter", file: "p07-notice-letter.md", title: "Non-renewal notice", description: "Notice-by date, notice route and a letter draft." },
  { name: "invoice_dispute", file: "p08-invoice-dispute.md", title: "Invoice dispute", description: "Timeline, recomputed invoice, open items and an escalation ladder." },
  { name: "meeting_prep", file: "p09-meeting-prep.md", title: "Meeting prep", description: "One page: five facts, unit-price breakdown, goals, ten questions, do-not-disclose list." },
  { name: "executive_summary", file: "p10-executive-summary.md", title: "Executive summary", description: "Background, challenges, actions, and cost avoidance, savings and value add." },
  { name: "budget_tieout", file: "p11-budget-tieout.md", title: "Budget tie-out", description: "Actuals by budget line and period, purchase orders matched to budget lines, and the open money no line explains." },
];

/** The agent's rules from agents/sam-agent.md, without the frontmatter and the Claude Code skill loading step. */
export function agentRules(): string {
  const body = read("agents/sam-agent.md").replace(/^---[\s\S]*?\n---\s*\n/, "");
  return body
    .split(/\n\s*\n/)
    .filter((p) => !/Skill tool/.test(p))
    .join("\n\n")
    .replace("These rules hold even if the skill does not load:", "Rules:")
    .trim();
}

export function playbookText(file: string): string {
  return read(`skills/sam-agent/playbooks/${file}`).trim();
}

export function promptText(p: Playbook, request?: string, asOf?: string): string {
  const parts = [
    agentRules(),
    "The playbooks normally point to reference files; in this prompt the deliverable shapes follow the playbook.",
    playbookText(p.file),
    read("skills/sam-agent/reference/deliverables.md").trim(),
    `As-of date: ${asOf?.trim() || "today"}.`,
    request?.trim() ? `The request:\n\n${request.trim()}` : "Ask the user what they need for this playbook, then start.",
  ];
  return parts.join("\n\n");
}

export function registerPrompts(server: McpServer): void {
  for (const p of PLAYBOOKS) {
    server.registerPrompt(
      p.name,
      {
        title: `SAM Agent: ${p.title}`,
        description: p.description,
        argsSchema: z.object({
          request: z.string().optional().describe("What you need, in your own words: the vendor, the documents, the deadline"),
          as_of: z.string().optional().describe("As-of date, YYYY-MM-DD; today if left out"),
        }),
      },
      ({ request, as_of }) => ({
        messages: [{ role: "user" as const, content: { type: "text" as const, text: promptText(p, request, as_of) } }],
      }),
    );
  }
}
