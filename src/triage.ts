/**
 * Contract triage: a first pass over a vendor contract, quote or order form, not a legal read.
 *
 * The scan flags sentences that match a rule, compares each one with the company's house positions
 * (house.ts) and drops hits that already meet the house position. The agent then reads every flagged
 * passage in full, and the rest of the document, before it writes a redline matrix. Input is plain text:
 * convert a PDF or Word file to text first.
 */
import type { House, OwnerKey } from "./house.ts";

export type Severity = "High" | "Med" | "Low" | "Info";
export const SEVERITIES: Severity[] = ["High", "Med", "Low", "Info"];
export type DocKind = "agreement" | "quote" | "order" | "other";

export interface TriageFinding {
  rule: string;
  severity: Severity;
  owner: string;
  issue: string;
  /** Nearest numbered heading above the sentence, for example "9.1 Limitation of Liability". */
  section: string | null;
  line: number | null;
  /** The sentence that matched, trimmed. Null for an absence check. */
  quote: string | null;
  position: string;
  /** What the judge read in the sentence, for example "72 hours; house is 48". */
  detail?: string;
}

export interface DroppedHit {
  rule: string;
  line: number;
  section: string | null;
  reason: string;
}

export interface DealFlags {
  annual?: number;
  total?: number;
  term_years?: number;
  data_risk?: "none" | "low" | "moderate" | "high";
  health_data?: boolean;
  student_data?: boolean;
  public_audience?: boolean;
  preferred_supplier?: boolean;
  click_through?: boolean;
  services?: boolean;
  quotes?: number;
  /** True when the contract is on the company's own template rather than the vendor's. */
  our_template?: boolean;
}

export interface Gate {
  id: string;
  owner: string;
  reason: string;
}

export interface TriageResult {
  company: string;
  kind: DocKind;
  findings: TriageFinding[];
  dropped: DroppedHit[];
  gates: Gate[];
  notes: string[];
  counts: Record<Severity, number>;
  summary: string;
}

// ---------------------------------------------------------------- numbers

const SMALL: Record<string, number> = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17,
  eighteen: 18, nineteen: 19,
};
const TENS: Record<string, number> = {
  twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90,
};
const NUM_WORD = `(?:${[...Object.keys(SMALL), ...Object.keys(TENS), "hundred"].join("|")})`;

/** "thirty", "forty-eight", "one hundred twenty" to a number; null when a part is not a number word. */
export function wordsToNumber(words: string): number | null {
  let current = 0;
  let seen = false;
  for (const part of words.toLowerCase().split(/[\s-]+/)) {
    if (part === "" || part === "and") continue;
    if (part in SMALL) current += SMALL[part] as number;
    else if (part in TENS) current += TENS[part] as number;
    else if (part === "hundred") current = (current || 1) * 100;
    else return null;
    seen = true;
  }
  return seen ? current : null;
}

export type Unit = "hour" | "day" | "week" | "month" | "year";
export interface Duration {
  value: number;
  unit: Unit;
  business: boolean;
}

const DURATION = new RegExp(
  `\\b(\\d+(?:\\.\\d+)?|${NUM_WORD}(?:[\\s-]+(?:and[\\s-]+)?${NUM_WORD})*)` +
    `(?:\\s*\\((\\d+(?:\\.\\d+)?)\\))?[\\s-]*(business[\\s-]+|calendar[\\s-]+)?(hour|day|week|month|year)s?\\b`,
  "gi",
);

/** Every duration in a sentence: "thirty (30) days", "48 hours", "twelve (12) months". A digit in parentheses wins. */
export function findDurations(text: string): Duration[] {
  const out: Duration[] = [];
  for (const m of text.matchAll(DURATION)) {
    const paren = m[2];
    const raw = m[1] as string;
    const value = paren !== undefined ? Number(paren) : /^\d/.test(raw) ? Number(raw) : wordsToNumber(raw);
    if (value === null || !Number.isFinite(value)) continue;
    out.push({ value, unit: (m[4] as string).toLowerCase() as Unit, business: /business/i.test(m[3] ?? "") });
  }
  return out;
}

const HOURS: Record<Unit, number> = { hour: 1, day: 24, week: 168, month: 730, year: 8760 };
const DAYS: Record<Unit, number> = { hour: 1 / 24, day: 1, week: 7, month: 30, year: 365 };
export const toHours = (d: Duration) => d.value * HOURS[d.unit];
export const toDays = (d: Duration) => d.value * DAYS[d.unit];

/** Percentages in a sentence: "3%", "three percent (3%)", "99.9 percent". */
export function findPercents(text: string): number[] {
  return [...text.matchAll(/(\d+(?:\.\d+)?)\s*(?:%|percent\b)/gi)].map((m) => Number(m[1]));
}

const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

// ---------------------------------------------------------------- sentences and sections

export interface Sentence {
  text: string;
  line: number;
  section: string | null;
}

const HEADING = /^\s*(?:(?:Section|SECTION|Article|ARTICLE)\s+)?(\d+(?:\.\d+)*)\.?\s+([A-Z].*)$/;
const ABBREVIATIONS = new Set(["inc", "ltd", "llc", "co", "corp", "no", "sec", "e.g", "i.e", "etc", "vs", "u.s", "mr", "ms", "dr", "st"]);

function isAllCapsHeading(line: string): boolean {
  const t = line.trim();
  return /[A-Z]{2}/.test(t) && !/[a-z]/.test(t) && t.split(/\s+/).length <= 8 && !/[.;:]$/.test(t);
}

/**
 * Split a document into sentences, each with its line number and the nearest numbered heading above it.
 * A heading is a number followed by a capitalized word ("9.1 Limitation of Liability"), so "30 days" never
 * reads as a section. "7.2 Fees. Customer shall pay..." sets the section to "7.2 Fees" and keeps the clause.
 */
export function splitSentences(text: string): Sentence[] {
  const sentences: Sentence[] = [];
  let section: string | null = null;
  let block: { line: number; text: string }[] = [];
  let blockSection: string | null = null;

  const flush = () => {
    if (block.length === 0) return;
    let joined = "";
    const starts: { offset: number; line: number }[] = [];
    for (const part of block) {
      if (joined !== "") joined += " ";
      starts.push({ offset: joined.length, line: part.line });
      joined += part.text.trim();
    }
    const lineAt = (offset: number) => {
      let line = (starts[0] as { line: number }).line;
      for (const s of starts) if (s.offset <= offset) line = s.line;
      return line;
    };
    let begin = 0;
    const push = (end: number) => {
      const raw = joined.slice(begin, end);
      const lead = raw.length - raw.trimStart().length;
      const t = raw.trim().replace(/\s+/g, " ");
      if (t !== "") sentences.push({ text: t, line: lineAt(begin + lead), section: blockSection });
    };
    for (let i = 0; i < joined.length; i++) {
      const c = joined[i] as string;
      if (c !== "." && c !== "!" && c !== "?") continue;
      const rest = joined.slice(i + 1);
      const next = /^\s+(["“(]?[A-Z0-9])/.exec(rest);
      if (!next) continue;
      const before = joined.slice(begin, i).split(/\s+/).pop() ?? "";
      if (ABBREVIATIONS.has(before.replace(/^[("“]+/, "").toLowerCase())) continue;
      push(i + 1);
      begin = i + 1;
    }
    push(joined.length);
    block = [];
  };

  text.split(/\r?\n/).forEach((rawLine, i) => {
    const line = i + 1;
    const lineText = rawLine.replace(/^\s*#{1,6}\s+/, "");
    if (lineText.trim() === "") {
      flush();
      return;
    }
    const h = HEADING.exec(lineText);
    if (h) {
      const num = h[1] as string;
      const rest = (h[2] as string).trim();
      const pure = !/[.!?:;]$/.test(rest) && rest.split(/\s+/).length <= 8;
      flush();
      if (pure) {
        section = `${num} ${rest}`;
        blockSection = section;
        return;
      }
      const titled = /^([A-Z][^.]{0,60})\.\s+(\S.*)$/.exec(rest);
      if (titled && (titled[1] as string).split(/\s+/).length <= 6) {
        section = `${num} ${titled[1]}`;
        blockSection = section;
        block.push({ line, text: titled[2] as string });
      } else {
        section = num;
        blockSection = section;
        block.push({ line, text: rest });
      }
      return;
    }
    if (isAllCapsHeading(lineText)) {
      flush();
      section = lineText.trim();
      blockSection = section;
      return;
    }
    if (block.length === 0) blockSection = section;
    block.push({ line, text: lineText });
  });
  flush();
  return sentences;
}

// ---------------------------------------------------------------- rules

interface Judgment {
  drop?: string;
  severity?: Severity;
  detail?: string;
}

interface Rule {
  id: string;
  severity: Severity;
  owners: OwnerKey[];
  issue: string;
  trigger: RegExp;
  suppress?: RegExp;
  judge?: (sentence: string) => Judgment;
  enabled?: boolean;
}

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const anyOf = (words: string[]) => new RegExp(`\\b(?:${words.map(escapeRe).join("|")})\\b`, "i");
const PARTY_US = String.raw`(?:customer|client|licensee|subscriber|purchaser|buyer|you)`;
const PARTY_VENDOR = String.raw`(?:vendor|provider|supplier|licensor|company|contractor|seller|we)`;

function buildRules(house: House): Rule[] {
  const houseStates = house.governing_law_states.map((s) => s.toLowerCase());
  const venueRe = anyOf(house.venue);
  const residency = escapeRe(house.data_residency);

  return [
    {
      id: "auto-renew",
      severity: "High",
      owners: ["procurement"],
      issue: "Automatic renewal",
      trigger: /automatic(?:ally)?\s+renew|auto[- ]?renew|evergreen|successive\s+(?:renewal\s+)?(?:terms?|periods?)|renew(?:s|ed)?\s+for\s+(?:an?\s+)?(?:additional|successive)/i,
      suppress: /(?:will|shall|does|do)\s+not\s+(?:be\s+)?(?:automatically\s+)?renew|no\s+automatic\s+renewal|not\s+auto[- ]?renew/i,
      judge: (s) => {
        if (!/notice/i.test(s)) return {};
        const days = findDurations(s).filter((d) => d.unit === "day");
        const first = days[0];
        return first ? { detail: `non-renewal notice due ${fmt(first.value)} days before the term ends; calendar the date` } : {};
      },
    },
    {
      id: "price-increase",
      severity: "High",
      owners: ["sam"],
      issue: "Renewal price increase",
      trigger: /(?:then[- ]current|prevailing)\s+(?:list\s+)?(?:price|pricing|rate|fee)s?|may\s+(?:increase|adjust|raise)|price\s+increase|increase\s+(?:the\s+)?(?:fees|prices|rates|pricing)|minimum\s+(?:annual\s+)?increase|\bCPI\b|consumer\s+price\s+index|uplift|escalat/i,
      judge: (s) => {
        if (/(?:then[- ]current|prevailing)\s+(?:list\s+)?(?:price|pricing|rate|fee)|minimum\s+(?:annual\s+)?increase|minimum\s+of/i.test(s)) return {};
        const cap = /(?:not\s+(?:to\s+)?exceed|no\s+more\s+than|capped\s+at|cap\s+of|maximum\s+of|at\s+most)\s+([^.;]{0,40})/i.exec(s);
        if (cap) {
          const pct = findPercents(cap[1] as string)[0];
          if (pct !== undefined && pct <= house.max_renewal_uplift_percent) {
            return { drop: `increase capped at ${fmt(pct)}%; house cap is ${fmt(house.max_renewal_uplift_percent)}%` };
          }
          if (pct !== undefined) return { detail: `cap of ${fmt(pct)}% is above the house cap of ${fmt(house.max_renewal_uplift_percent)}%` };
        }
        return {};
      },
    },
    {
      id: "online-terms",
      severity: "High",
      owners: ["procurement"],
      issue: "Terms incorporated by URL or changeable by the vendor",
      trigger: /incorporated\s+(?:herein\s+)?by\s+reference|available\s+at\s+(?:https?:\/\/|www\.)|as\s+(?:amended|updated|modified|revised)\s+from\s+time\s+to\s+time|reserves\s+the\s+right\s+to\s+(?:modify|update|change|amend)|may\s+(?:modify|update|change|amend)\s+(?:these|the|its)\s+(?:terms|policies|policy)/i,
    },
    {
      id: "customer-indemnifies",
      severity: "High",
      owners: ["legal"],
      issue: "Customer indemnifies the vendor",
      trigger: new RegExp(String.raw`\b${PARTY_US}\s+(?:shall|will|agrees?\s+to|must)\s+[\w,\s]{0,30}?\b(?:indemnify|hold\s+(?:\w+\s+)?harmless)`, "i"),
    },
    {
      id: "governing-law",
      severity: "Med",
      owners: ["legal"],
      issue: "Governing law outside the house states",
      trigger: /governed\s+by[^.]{0,60}\blaws?\s+of/i,
      judge: (s) => {
        const m = /laws?\s+of\s+(?:the\s+)?(?:State\s+of\s+|Commonwealth\s+of\s+)?([A-Z][A-Za-z]+(?:\s+[A-Z][A-Za-z]+)?)/.exec(s);
        const named = m ? (m[1] as string) : null;
        if (named && houseStates.some((st) => named.toLowerCase().startsWith(st))) {
          return { drop: `governing law is ${named}, a house state` };
        }
        return named ? { detail: `names ${named}` } : {};
      },
    },
    {
      id: "venue-arbitration",
      severity: "Med",
      owners: ["legal"],
      issue: "Arbitration or a venue outside the house courts",
      trigger: /arbitrat|exclusive\s+(?:jurisdiction|venue)|\bvenue\b|submit\s+to\s+the\s+(?:exclusive\s+)?jurisdiction/i,
      judge: (s) => {
        if (/arbitrat/i.test(s)) return { detail: "binding arbitration" };
        if (venueRe.test(s)) return { drop: "venue is a house venue" };
        return {};
      },
    },
    {
      id: "penalties",
      severity: "Med",
      owners: ["procurement"],
      issue: "Late fees, interest or other penalties",
      trigger: /late\s+(?:payment\s+)?(?:fee|charge)|interest\s+(?:at|of)\s+[^.]{0,30}(?:per\s+month|per\s+annum|%)|\d+(?:\.\d+)?\s*%\s+per\s+month|liquidated\s+damages|collection\s+(?:costs|fees|agency)/i,
    },
    {
      id: "attorneys-fees",
      severity: "Med",
      owners: ["procurement"],
      issue: "Attorneys' fees or prevailing party clause",
      trigger: /attorneys?['’]?\s+fees|prevailing\s+party|legal\s+fees/i,
    },
    {
      id: "ai-use",
      severity: "High",
      owners: ["security", "privacy"],
      issue: "Customer data used to train or improve models or services",
      trigger: /\b(?:train|retrain|fine-tune|improve|develop)\w*\b[^.]{0,80}\b(?:models?|algorithms?|artificial\s+intelligence|AI|machine\s+learning|services?|products?)\b|machine\s+learning|usage\s+data|aggregated?(?:,?\s+(?:and\s+)?(?:anonymi[sz]ed|de-identified))?\s+data|de-identified\s+data|anonymi[sz]ed\s+data/i,
    },
    {
      id: "data-ownership",
      severity: "High",
      owners: ["privacy", "legal"],
      issue: "Vendor rights in customer data",
      trigger: new RegExp(
        String.raw`(?:perpetual|irrevocable)[^.]{0,60}licen[cs]e[^.]{0,60}(?:data|content)|\b${PARTY_VENDOR}\b\s+(?:shall\s+|will\s+)?owns?\b[^.]{0,60}(?:derived|aggregate|usage|data)|\bsell\b[^.]{0,40}(?:data|information)|deriv(?:ed|ative)\s+data`,
        "i",
      ),
    },
    {
      id: "data-location",
      severity: "Med",
      owners: ["security"],
      issue: "Data stored or processed outside the house residency",
      trigger: new RegExp(String.raw`outside\s+(?:of\s+)?(?:the\s+)?${residency}|cross[- ]border|international\s+transfers?|any\s+country\s+in\s+which`, "i"),
    },
    {
      id: "breach-notice",
      severity: "High",
      owners: ["security"],
      issue: "Security incident notice window",
      trigger: /notif\w*[^.]{0,100}\b(?:security\s+(?:incident|breach)|data\s+breach|breach\s+of\s+security|unauthori[sz]ed\s+(?:access|disclosure))|(?:security\s+(?:incident|breach)|data\s+breach|breach\s+of\s+security)[^.]{0,100}\bnotif/i,
      judge: (s) => {
        const windows = findDurations(s).filter((d) => d.unit === "hour" || d.unit === "day" || d.unit === "week");
        if (windows.length === 0) return { severity: "Med", detail: "no fixed notice window" };
        const hours = Math.max(...windows.map(toHours));
        if (hours <= house.breach_notice_hours) return { drop: `notice within ${fmt(hours)} hours; house is ${fmt(house.breach_notice_hours)}` };
        return { detail: `${fmt(hours)} hours; house is ${fmt(house.breach_notice_hours)}` };
      },
    },
    {
      id: "data-return",
      severity: "Med",
      owners: ["security"],
      issue: "Data deleted or returned too soon after the end of the agreement",
      trigger: /(?:delete|destroy|purge|erase|export|retriev|return)\w*\b[^.]{0,120}\b(?:customer\s+)?data\b[^.]{0,120}\b(?:terminat|expir|end\s+of)|(?:terminat|expir|end\s+of)\w*[^.]{0,120}\b(?:delete|destroy|purge|erase|export|retriev)\w*\b[^.]{0,80}\bdata\b/i,
      judge: (s) => {
        const windows = findDurations(s).filter((d) => d.unit !== "hour");
        if (windows.length === 0) return { detail: "no retention window stated" };
        const days = Math.max(...windows.map(toDays));
        if (days >= house.data_retention_days) return { drop: `data kept ${fmt(days)} days; house is ${fmt(house.data_retention_days)}` };
        return { detail: `${fmt(days)} days; house is ${fmt(house.data_retention_days)}` };
      },
    },
    {
      id: "liability-cap",
      severity: "Low",
      owners: ["legal"],
      issue: "Limitation of liability",
      trigger: /(?:aggregate|total|cumulative|entire)\s+liability[^.]{0,200}(?:shall\s+not|will\s+not|not\s+to|in\s+no\s+event)\s+exceed|liability[^.]{0,80}(?:is\s+limited\s+to|shall\s+be\s+limited\s+to|shall\s+not\s+exceed|will\s+not\s+exceed)/i,
      judge: (s) => {
        const months = findDurations(s).filter((d) => d.unit === "month" || d.unit === "year");
        if (months.length === 0) return { detail: "cap basis not given in months of fees; read it" };
        const m = Math.max(...months.map((d) => (d.unit === "year" ? d.value * 12 : d.value)));
        if (m < house.liability_cap_min_months) {
          return { severity: "Med", detail: `cap on ${fmt(m)} months of fees; house minimum is ${fmt(house.liability_cap_min_months)}` };
        }
        return { detail: `cap on ${fmt(m)} months of fees; check the carve-outs` };
      },
    },
    {
      id: "payment-terms",
      severity: "Low",
      owners: ["procurement"],
      issue: "Payment terms",
      trigger: /\bnet\s*\d+|\bnet\s+(?:thirty|sixty|ninety|forty-five|fifteen|ten)\b|due\s+(?:up)?on\s+receipt|in\s+advance\s+for\s+the\s+(?:entire|full|whole)\s+(?:term|subscription)|(?:payable|due)\s+within/i,
      judge: (s) => {
        if (/due\s+(?:up)?on\s+receipt/i.test(s)) return { detail: "due on receipt" };
        const upfront = /in\s+advance\s+for\s+the\s+(?:entire|full|whole)\s+(?:term|subscription)|up\s*front/i.test(s);
        if (upfront) return { detail: "whole term invoiced in advance" };
        const net = /\bnet\s*(\d+)/i.exec(s);
        const days = net ? Number(net[1]) : findDurations(s).filter((d) => d.unit === "day").map((d) => d.value)[0];
        if (days === undefined) return {};
        if (days >= house.payment_net_days) return { drop: `payment due in ${fmt(days)} days; house is net ${fmt(house.payment_net_days)}` };
        return { detail: `net ${fmt(days)}; house is net ${fmt(house.payment_net_days)}` };
      },
    },
    {
      id: "non-cancellable",
      severity: "Med",
      owners: ["procurement"],
      issue: "Fees non-cancellable or non-refundable",
      trigger: /non-?cancell?able|non-?refundable|fees\s+(?:are|shall\s+be)\s+final|no\s+refunds?/i,
    },
    {
      id: "audit",
      severity: "Med",
      owners: ["sam"],
      issue: "License audit and true-up",
      trigger: /\baudit|true[- ]?up|\boverage|over-deploy|under-?pa(?:id|yment)/i,
      judge: (s) => {
        const harsh = /\b1\d\d\s*%|list\s+price|penalt/i.exec(s);
        return harsh ? { severity: "High", detail: `shortfall priced with "${harsh[0]}"` } : {};
      },
    },
    {
      id: "publicity",
      severity: "Low",
      owners: ["procurement"],
      issue: "Use of the customer's name or logo",
      trigger: /case\s+stud(?:y|ies)|press\s+release|publicity|customer\s+(?:list|reference)|\b(?:name|logo)s?\b[^.]{0,60}\b(?:marketing|promotional|website)/i,
    },
    {
      id: "assignment",
      severity: "Med",
      owners: ["legal"],
      issue: "Vendor may assign without consent",
      trigger: new RegExp(String.raw`\b${PARTY_VENDOR}\b[^.]{0,30}\bmay\s+(?:freely\s+)?assign|\bmay\s+assign\b[^.]{0,80}without\s+(?:the\s+)?(?:\w+\s+){0,3}consent`, "i"),
    },
    {
      id: "limitations-period",
      severity: "Med",
      owners: ["legal"],
      issue: "Shortened period to bring claims",
      trigger: /(?:claim|action|proceeding)s?\b[^.]{0,80}(?:must|shall)\s+be\s+(?:brought|commenced|filed)[^.]{0,40}within|within\s+[^.]{0,20}\byears?\s+(?:after|of|from)[^.]{0,40}(?:cause\s+of\s+action|claim)\s+(?:arose|accrue)/i,
    },
    {
      id: "suspension",
      severity: "Med",
      owners: ["procurement"],
      issue: "Suspension without notice",
      trigger: /suspend[^.]{0,80}(?:immediately|without\s+(?:prior\s+)?notice|sole\s+discretion|at\s+any\s+time)|(?:immediately|without\s+(?:prior\s+)?notice|sole\s+discretion|at\s+any\s+time)[^.]{0,80}suspend/i,
    },
    {
      id: "taxes",
      severity: "Low",
      owners: ["procurement"],
      issue: "Taxes",
      trigger: new RegExp(String.raw`\b${PARTY_US}\b[^.]{0,40}(?:responsible\s+for|shall\s+pay|will\s+pay)[^.]{0,40}\btaxes`, "i"),
      enabled: house.tax_exempt,
    },
    {
      id: "click-through",
      severity: "Med",
      owners: ["procurement", "legal"],
      issue: "Acceptance by clicking or by use",
      trigger: /by\s+(?:clicking|checking|accessing|using|downloading|installing)\b|click-?through|clickwrap/i,
    },
    {
      id: "underlying-agreement",
      severity: "Med",
      owners: ["sam"],
      issue: "Order depends on another agreement",
      trigger: /(?:subject\s+to|pursuant\s+to|governed\s+by)\s+(?:the\s+|that\s+certain\s+)?(?:master|enterprise|customer|subscription|license|licence)\b[^.]{0,40}\bagreement/i,
      judge: (s) =>
        /\bdated\b|\beffective\b|\b20\d\d\b/i.test(s)
          ? { detail: "names a dated agreement; confirm a signed copy is on file" }
          : { detail: "agreement not named by title and date [gap]" },
    },
    {
      id: "precedence",
      severity: "Info",
      owners: ["legal"],
      issue: "Order of precedence",
      trigger: /(?:conflict|inconsisten)\w*[^.]{0,120}(?:prevail|control|govern|take\s+precedence)|order\s+of\s+precedence/i,
    },
    {
      id: "sla",
      severity: "Low",
      owners: ["sam"],
      issue: "Service level",
      trigger: /\d{2}(?:\.\d+)?\s*%[^.]{0,60}(?:uptime|availab)|(?:uptime|availab\w*)[^.]{0,60}\d{2}(?:\.\d+)?\s*%/i,
      judge: (s) => {
        const pct = findPercents(s).filter((p) => p >= 90 && p <= 100);
        if (pct.length === 0) return {};
        const best = Math.max(...pct);
        if (best >= house.sla_min_percent) return { drop: `${best}% uptime; house is ${house.sla_min_percent}%` };
        return { detail: `${best}% uptime; house is ${house.sla_min_percent}%` };
      },
    },
    {
      id: "health-data",
      severity: "High",
      owners: ["privacy", "legal"],
      issue: "Health data in scope",
      trigger: /protected\s+health\s+information|\bPHI\b|\bHIPAA\b|business\s+associate/i,
    },
    {
      id: "student-data",
      severity: "Med",
      owners: ["privacy"],
      issue: "Student records in scope",
      trigger: /\bFERPA\b|student\s+(?:records|data)|education\s+records/i,
      enabled: house.student_data_applies,
    },
  ];
}

/** Rule ids, in table order; the house positions file holds one position per id. */
export const RULE_IDS = [
  "auto-renew", "price-increase", "online-terms", "customer-indemnifies", "governing-law", "venue-arbitration",
  "penalties", "attorneys-fees", "ai-use", "data-ownership", "data-location", "breach-notice", "data-return",
  "liability-cap", "payment-terms", "non-cancellable", "audit", "publicity", "assignment", "limitations-period",
  "suspension", "taxes", "click-through", "underlying-agreement", "precedence", "sla", "health-data", "student-data",
] as const;

// ---------------------------------------------------------------- absence checks

interface Absence {
  id: string;
  severity: Severity;
  owners: OwnerKey[];
  issue: string;
  present: RegExp;
  position: string;
}

const ABSENCES: Absence[] = [
  {
    id: "no-termination-for-convenience",
    severity: "Med",
    owners: ["procurement"],
    issue: "No termination for convenience",
    present: /terminat\w*\s+(?:this\s+agreement\s+|the\s+agreement\s+)?for\s+(?:its\s+)?convenience|terminat\w*[^.]{0,60}(?:for\s+any\s+reason|without\s+cause)/i,
    position: "non-cancellable",
  },
  {
    id: "no-accessibility",
    severity: "Med",
    owners: ["accessibility"],
    issue: "No accessibility terms",
    present: /\bWCAG\b|\bVPAT\b|Section\s+508|accessib/i,
    position: "accessibility",
  },
  {
    id: "no-insurance",
    severity: "Low",
    owners: ["procurement"],
    issue: "No insurance terms",
    present: /insurance/i,
    position: "insurance",
  },
  {
    id: "no-security-incident-terms",
    severity: "High",
    owners: ["security"],
    issue: "No security incident terms",
    present: /security\s+(?:incident|breach)|data\s+breach|breach\s+of\s+security|unauthori[sz]ed\s+(?:access|disclosure)/i,
    position: "breach-notice",
  },
];

// ---------------------------------------------------------------- kind, quote, owners

export function detectKind(text: string): DocKind {
  const agreementPhrases = text.match(/this\s+agreement|terms\s+and\s+conditions|terms\s+of\s+service/gi) ?? [];
  if (agreementPhrases.length >= 3) return "agreement";
  const head = text.slice(0, 400);
  if (/\bquot(?:e|ation)\b/i.test(head)) return "quote";
  if (/\border\s+form\b|\bpurchase\s+order\b|\border\b/i.test(head)) return "order";
  if (/\bagreement\b|\bterms\b/i.test(head)) return "agreement";
  return "other";
}

function trimQuote(sentence: string, trigger: RegExp): string {
  const max = 300;
  if (sentence.length <= max) return sentence;
  const at = sentence.search(trigger);
  const start = Math.max(0, (at < 0 ? 0 : at) - 120);
  const end = Math.min(sentence.length, start + max);
  return `${start > 0 ? "..." : ""}${sentence.slice(start, end).trim()}${end < sentence.length ? "..." : ""}`;
}

function ownerText(house: House, keys: OwnerKey[]): string {
  return [...new Set(keys.map((k) => house.owners[k]))].join(" + ");
}

const NO_POSITION = "(no house position set for this rule; add one to the house positions file)";

// ---------------------------------------------------------------- gates

export function checkGates(flags: DealFlags, house: House, findings: TriageFinding[] = []): { gates: Gate[]; notes: string[] } {
  const gates: Gate[] = [];
  const notes: string[] = [];
  const hit = (id: string) => findings.some((f) => f.rule === id);
  const g = house.gates;
  const total = flags.total ?? (flags.annual !== undefined && flags.term_years !== undefined ? flags.annual * flags.term_years : undefined);
  const money = (n: number) => `$${n.toLocaleString("en-US")}`;

  if (flags.our_template === false) {
    gates.push({ id: "customer-rider", owner: ownerText(house, ["legal"]), reason: `The vendor's own contract: attach the ${house.company} rider and say it prevails.` });
  } else if (flags.our_template === undefined) {
    notes.push("our_template not given; the rider gate was not checked.");
  }

  const risky = flags.data_risk === "moderate" || flags.data_risk === "high";
  if (risky || hit("ai-use") || hit("data-ownership")) {
    const why = risky ? `${flags.data_risk} data risk` : "AI use or data ownership terms in the contract";
    gates.push({ id: "data-addendum", owner: ownerText(house, ["privacy", "security"]), reason: `Data addendum with AI terms and a security review (${why}).` });
  } else if (flags.data_risk === undefined) {
    notes.push("data_risk not given; the data addendum gate rests on the contract text alone.");
  }

  if (flags.health_data || hit("health-data")) {
    gates.push({ id: "baa", owner: ownerText(house, ["privacy", "legal"]), reason: "Health data in scope: a business associate agreement before signature." });
  }

  if (flags.public_audience || flags.student_data) {
    gates.push({ id: "accessibility-review", owner: ownerText(house, ["accessibility"]), reason: "Public or student audience: accessibility review before signature." });
  }

  if (total === undefined) {
    notes.push("total (or annual and term_years) not given; the threshold gates were not checked.");
  } else {
    if (total >= g.competitive_quotes_at_total && !flags.preferred_supplier && (flags.quotes ?? 0) < 3) {
      gates.push({
        id: "competitive-quotes",
        owner: ownerText(house, ["procurement"]),
        reason: `Total ${money(total)} is at or over ${money(g.competitive_quotes_at_total)}: three quotes or a single-source justification (${flags.quotes ?? 0} on file).`,
      });
    }
    if (total >= g.formal_sourcing_at_total) {
      gates.push({ id: "formal-sourcing", owner: ownerText(house, ["procurement"]), reason: `Total ${money(total)} is at or over ${money(g.formal_sourcing_at_total)}: formal sourcing event.` });
    }
    if (total >= g.executive_summary_at_total) {
      gates.push({ id: "executive-summary", owner: ownerText(house, ["sam"]), reason: `Total ${money(total)} is at or over ${money(g.executive_summary_at_total)}: executive summary and senior approval.` });
    }
  }

  if (flags.click_through || hit("click-through")) {
    const annual = flags.annual ?? (total !== undefined && flags.term_years ? total / flags.term_years : undefined);
    if (annual === undefined) notes.push("Click-through terms but no annual value; the legal review gate was not checked.");
    else if (annual >= g.click_through_legal_review_at_annual) {
      gates.push({
        id: "click-through-legal-review",
        owner: ownerText(house, ["legal"]),
        reason: `Click-through terms at ${money(annual)} a year, at or over ${money(g.click_through_legal_review_at_annual)}: legal review.`,
      });
    }
  }

  return { gates, notes };
}

// ---------------------------------------------------------------- scan

export function contractScan(text: string, house: House, flags: DealFlags = {}): TriageResult {
  const kind = detectKind(text);
  const rules = buildRules(house).filter((r) => r.enabled !== false);
  const sentences = splitSentences(text);
  const findings: TriageFinding[] = [];
  const dropped: DroppedHit[] = [];

  for (const s of sentences) {
    for (const rule of rules) {
      if (!rule.trigger.test(s.text)) continue;
      if (rule.suppress?.test(s.text)) {
        dropped.push({ rule: rule.id, line: s.line, section: s.section, reason: "the sentence says it does not apply" });
        continue;
      }
      const j = rule.judge ? rule.judge(s.text) : {};
      if (j.drop) {
        dropped.push({ rule: rule.id, line: s.line, section: s.section, reason: j.drop });
        continue;
      }
      const finding: TriageFinding = {
        rule: rule.id,
        severity: j.severity ?? rule.severity,
        owner: ownerText(house, rule.owners),
        issue: rule.issue,
        section: s.section,
        line: s.line,
        quote: trimQuote(s.text, rule.trigger),
        position: house.positions[rule.id] ?? NO_POSITION,
      };
      if (j.detail) finding.detail = j.detail;
      findings.push(finding);
    }
  }

  if (kind === "agreement") {
    for (const a of ABSENCES) {
      if (a.present.test(text)) continue;
      const severity = a.id === "no-insurance" && flags.services ? "Med" : a.severity;
      findings.push({
        rule: a.id,
        severity,
        owner: ownerText(house, a.owners),
        issue: a.issue,
        section: null,
        line: null,
        quote: null,
        position: house.positions[a.position] ?? NO_POSITION,
      });
    }
  }

  const rank = (s: Severity) => SEVERITIES.indexOf(s);
  findings.sort((a, b) => rank(a.severity) - rank(b.severity) || (a.line ?? Infinity) - (b.line ?? Infinity));

  const { gates, notes } = checkGates(flags, house, findings);
  const counts = Object.fromEntries(SEVERITIES.map((sv) => [sv, findings.filter((f) => f.severity === sv).length])) as Record<Severity, number>;
  const parts = SEVERITIES.filter((sv) => counts[sv] > 0).map((sv) => `${counts[sv]} ${sv}`);
  const summary =
    `${kind}: ${findings.length} finding${findings.length === 1 ? "" : "s"}${parts.length ? ` (${parts.join(", ")})` : ""}, ` +
    `${dropped.length} dropped as meeting the house position, ${gates.length} gate${gates.length === 1 ? "" : "s"}. ` +
    "Triage only: read every flagged passage and the rest of the document before you write the redline.";

  return { company: house.company, kind, findings, dropped, gates, notes, counts, summary };
}
