/**
 * House positions: one company's standard positions on vendor contracts, read from a JSON file.
 * Contract triage compares every clause it flags with these values. The demo file is
 * house/larkfield.positions.json; copy it and change the values for your own company.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import * as z from "zod";

export const OWNER_KEYS = ["procurement", "legal", "security", "privacy", "sam", "accessibility"] as const;
export type OwnerKey = (typeof OWNER_KEYS)[number];

export const houseSchema = z.object({
  company: z.string().min(1),
  governing_law_states: z.array(z.string().min(1)),
  venue: z.array(z.string().min(1)),
  max_renewal_uplift_percent: z.number().min(0),
  breach_notice_hours: z.number().positive(),
  data_retention_days: z.number().min(0),
  payment_net_days: z.number().int().min(0),
  liability_cap_min_months: z.number().positive(),
  sla_min_percent: z.number().min(0).max(100),
  data_residency: z.string().min(1),
  tax_exempt: z.boolean(),
  student_data_applies: z.boolean(),
  owners: z.object(Object.fromEntries(OWNER_KEYS.map((k) => [k, z.string().min(1)])) as Record<OwnerKey, z.ZodString>),
  gates: z.object({
    competitive_quotes_at_total: z.number().min(0),
    click_through_legal_review_at_annual: z.number().min(0),
    formal_sourcing_at_total: z.number().min(0),
    executive_summary_at_total: z.number().min(0),
  }),
  positions: z.record(z.string(), z.string()),
});

export type House = z.infer<typeof houseSchema>;

export const DEFAULT_HOUSE_PATH = fileURLToPath(new URL("../house/larkfield.positions.json", import.meta.url));

export function parseHouse(json: unknown): House {
  const result = houseSchema.safeParse(json);
  if (!result.success) {
    const issues = result.error.issues.map((i) => `${i.path.join(".") || "(top)"}: ${i.message}`).join("; ");
    throw new Error(`house positions file is not valid: ${issues}`);
  }
  return result.data;
}

export function loadHouse(path: string = DEFAULT_HOUSE_PATH): House {
  let text: string;
  try {
    text = readFileSync(path, "utf8");
  } catch {
    throw new Error(`cannot read the house positions file at ${path}`);
  }
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error(`the house positions file at ${path} is not valid JSON`);
  }
  return parseHouse(json);
}
