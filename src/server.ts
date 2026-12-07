/**
 * MCP wiring for the SAM Agent checks. This file only describes the tools; the checks live in
 * style.ts, evidence.ts and triage.ts. Every tool only reads: nothing is written, sent or fetched.
 */
import { McpServer } from "@modelcontextprotocol/server";
import * as z from "zod";
import type { House } from "./house.ts";
import { registerPrompts } from "./prompts.ts";
import { checkStyle } from "./style.ts";
import { contractScan } from "./triage.ts";

export const SERVER_NAME = "sam-agent-checks";
export const SERVER_VERSION = "0.1.0";

const READ_ONLY = { readOnlyHint: true, idempotentHint: true, openWorldHint: false } as const;

function ok<T extends object>(result: T) {
  return {
    content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }],
    structuredContent: result as unknown as Record<string, unknown>,
  };
}

function fail(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  return { content: [{ type: "text" as const, text: `Error: ${message}` }], isError: true as const };
}

const styleFinding = z.object({
  rule: z.string(),
  severity: z.enum(["fail", "warn"]),
  line: z.number(),
  text: z.string(),
  message: z.string(),
});

const severity = z.enum(["High", "Med", "Low", "Info"]);

const triageFinding = z.object({
  rule: z.string(),
  severity,
  owner: z.string(),
  issue: z.string(),
  section: z.string().nullable(),
  line: z.number().nullable(),
  quote: z.string().nullable(),
  position: z.string(),
  detail: z.string().optional(),
});

export function createServer(house: House): McpServer {
  const server = new McpServer(
    { name: SERVER_NAME, version: SERVER_VERSION },
    {
      instructions:
        `Checks for the SAM Agent, set up for ${house.company}. Run style_check on every email or memo before ` +
        "you show it: fix every fail, and fix or knowingly keep every warning. Run contract_scan on the text of a " +
        "vendor contract, quote or order form as a first pass, then read every flagged passage and the rest of " +
        "the document yourself before you write a redline. house_positions returns the standard positions the " +
        "scan compares against. These tools only read. The ten SAM Agent playbooks are offered as prompts.",
    },
  );

  server.registerTool(
    "style_check",
    {
      title: "Style check",
      description:
        "Check an email or memo draft against the house style. Email mode skips the header lines (To, From, " +
        "Subject...), ignores everything after a line holding only \"---\" (notes for the sender) and cuts a quoted " +
        "thread. Memo mode also checks that every dollar figure has a source tag and counts the evidence markers " +
        "[Candidate], [Conflicting], [gap] and [OCR, verify]. pass is false when there is at least one fail.",
      inputSchema: z.object({
        text: z.string().describe("The full draft"),
        mode: z.enum(["email", "memo"]).describe("email for anything sent to a person; memo for memos, reports, matrices and logs"),
      }),
      outputSchema: z.object({
        mode: z.enum(["email", "memo"]),
        pass: z.boolean(),
        fails: z.array(styleFinding),
        warnings: z.array(styleFinding),
        checked_from_line: z.number(),
        checked_to_line: z.number(),
        evidence: z
          .object({
            tags: z.number(),
            markers: z.record(z.string(), z.number()),
            gaps: z.array(z.object({ line: z.number(), text: z.string() })),
          })
          .nullable(),
        summary: z.string(),
      }),
      annotations: READ_ONLY,
    },
    async ({ text, mode }) => {
      try {
        return ok(checkStyle(text, mode));
      } catch (e) {
        return fail(e);
      }
    },
  );

  server.registerTool(
    "contract_scan",
    {
      title: "Contract scan",
      description:
        `First-pass triage of a vendor contract, quote or order form against ${house.company}'s house positions. ` +
        "Returns flagged sentences with severity, owner, section, line, the quoted sentence and the house position; " +
        "hits the judges dropped because they already meet the house position; missing terms (agreements only); " +
        "and the approval gates the deal triggers. Pass plain text (convert a PDF or Word file first). The deal " +
        "fields are optional; leave out any you do not know and the result says which gates were not checked.",
      inputSchema: z.object({
        text: z.string().describe("Plain text of the document"),
        annual: z.number().optional().describe("Annual cost in dollars"),
        total: z.number().optional().describe("Total contract value in dollars; worked out from annual and term_years if left out"),
        term_years: z.number().optional().describe("Term in years"),
        data_risk: z.enum(["none", "low", "moderate", "high"]).optional().describe("Data risk rating of the service"),
        health_data: z.boolean().optional().describe("True when health data is in scope"),
        student_data: z.boolean().optional().describe("True when student records are in scope"),
        public_audience: z.boolean().optional().describe("True when the public or students will use it"),
        preferred_supplier: z.boolean().optional().describe("True when the vendor is on a preferred supplier agreement"),
        click_through: z.boolean().optional().describe("True when the terms are accepted by clicking"),
        services: z.boolean().optional().describe("True when the vendor performs services, not only software"),
        quotes: z.number().int().optional().describe("Number of competing quotes on file"),
        our_template: z.boolean().optional().describe("True when the contract is on the company's own template, false when it is the vendor's"),
      }),
      outputSchema: z.object({
        company: z.string(),
        kind: z.enum(["agreement", "quote", "order", "other"]),
        findings: z.array(triageFinding),
        dropped: z.array(z.object({ rule: z.string(), line: z.number(), section: z.string().nullable(), reason: z.string() })),
        gates: z.array(z.object({ id: z.string(), owner: z.string(), reason: z.string() })),
        notes: z.array(z.string()),
        counts: z.record(z.string(), z.number()),
        summary: z.string(),
      }),
      annotations: READ_ONLY,
    },
    async ({ text, ...flags }) => {
      try {
        return ok(contractScan(text, house, flags));
      } catch (e) {
        return fail(e);
      }
    },
  );

  server.registerTool(
    "house_positions",
    {
      title: "House positions",
      description:
        `The standard contract positions, owners and approval thresholds for ${house.company}, from the house ` +
        "positions file. Quote a position from here in a redline rationale rather than writing your own.",
      inputSchema: z.object({}),
      outputSchema: z.object({
        company: z.string(),
        owners: z.record(z.string(), z.string()),
        gates: z.record(z.string(), z.number()),
        positions: z.record(z.string(), z.string()),
        values: z.record(z.string(), z.union([z.string(), z.number(), z.boolean(), z.array(z.string())])),
      }),
      annotations: READ_ONLY,
    },
    async () => {
      const { company, owners, gates, positions, ...values } = house;
      return ok({ company, owners, gates, positions, values });
    },
  );

  registerPrompts(server);

  return server;
}
