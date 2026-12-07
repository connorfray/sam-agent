/**
 * Plain-English style check for emails and memos the agent drafts.
 *
 * It enforces a short, specific house style: lead with the number or the ask, no filler, no dash
 * pile-ups, exact figures instead of ranges, a percentage always paired with its dollars, and dates a
 * reader can act on. Fails block a draft; warnings are read and either fixed or kept on purpose.
 *
 * Email parsing: header lines at the top (To, Cc, Bcc, From, Date, Sent, Subject) are skipped;
 * everything after a line holding only "---" is notes for the person who will send the email and is
 * not checked; a quoted thread is cut, but only once the body has started, so a draft that opens with
 * its own From line is still checked in full.
 */
import { checkEvidence, type EvidenceSummary } from "./evidence.ts";

export type StyleMode = "email" | "memo";

export interface StyleFinding {
  rule: string;
  severity: "fail" | "warn";
  /** Line number in the text that was passed in. */
  line: number;
  /** The words that tripped the rule. */
  text: string;
  message: string;
}

export interface StyleResult {
  mode: StyleMode;
  pass: boolean;
  fails: StyleFinding[];
  warnings: StyleFinding[];
  /** First and last line that were checked. */
  checked_from_line: number;
  checked_to_line: number;
  /** Memo mode only: source tags, markers and gaps. null in email mode. */
  evidence: Omit<EvidenceSummary, "findings"> | null;
  summary: string;
}

/** Phrases that fail in every mode, matched as whole words regardless of case. */
export const CUT_LIST: readonly string[] = [
  "circle back",
  "move the needle",
  "touch point",
  "touchpoint",
  "deep dive",
  "in order to",
  "at this juncture",
  "seamless",
  "seamlessly",
  "robust",
  "holistic",
  "ensure",
  "ensures",
  "ensured",
  "ensuring",
  "facilitate",
  "facilitates",
  "facilitated",
  "facilitating",
  "I wanted to",
  "just wanted to",
  "please don't hesitate",
  "please do not hesitate",
  "TL;DR",
  "that said",
  "worth flagging",
  "net effect",
];

const WARM_UP = /^(i hope\b|hope (you|this|all)\b|i'?m writing to\b|i am writing to\b|thanks for\b|thank you for\b|i trust\b)/i;
const SIGNPOST = /(^|[.!?]\s+)(First|Firstly|Second|Secondly|Third|Thirdly|Finally|Lastly),/g;
const RELATIVE_DATE =
  /\b(tomorrow|yesterday|today|tonight|(next|last|this) (week|month|quarter|year|monday|tuesday|wednesday|thursday|friday)|in (a few|\d+|two|three|four|five|six|ten|thirty|sixty|ninety) (days?|weeks?|months?)|end of (the )?(week|month|quarter))\b/i;
const PRICE_MOVE = /\b(increase[sd]?|decrease[sd]?|uplift|discount|raise[sd]?|cut|rise[sn]?|drop(ped|s)?|higher|lower|more|less|off)\b/i;
const HEADER = /^(to|cc|bcc|from|date|sent|subject):/i;
const QUOTED = /^(>|-{3,}\s*original message|from:\s|on .+wrote:\s*$)/i;

function escape(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

const CUT_RES = CUT_LIST.map((phrase) => ({
  phrase,
  re: new RegExp(`(?<![\\w'])${escape(phrase).replace(/ /g, "\\s+").replace(/'/g, "['\u2019]")}(?![\\w'])`, "i"),
}));

function sentences(paragraph: string): string[] {
  return paragraph
    .split(/(?<=[.!?])\s+(?=[A-Z0-9"$])/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function words(sentence: string): number {
  return sentence.split(/\s+/).filter((w) => /[A-Za-z0-9$]/.test(w)).length;
}

interface Body {
  /** Index of the first checked line (0-based) and the lines themselves. */
  start: number;
  lines: string[];
}

/** The part of an email that is checked: after the header lines, before notes and quoted thread. */
export function emailBody(text: string): Body {
  const all = text.split(/\r?\n/);
  let i = 0;
  while (i < all.length && HEADER.test(all[i]!.trim())) i++;
  if (i > 0) while (i < all.length && all[i]!.trim() === "") i++;
  const lines: string[] = [];
  let started = false;
  for (let j = i; j < all.length; j++) {
    const line = all[j]!;
    if (line.trim() === "---") break;
    if (started && QUOTED.test(line.trim())) break;
    if (line.trim() !== "") started = true;
    lines.push(line);
  }
  return { start: i, lines };
}

function closeIsAllowed(lines: string[]): boolean {
  const body = lines.map((l) => l.trim()).filter(Boolean);
  const last = body.at(-1) ?? "";
  const before = body.at(-2) ?? "";
  const isName = (s: string) => s.split(/\s+/).length <= 3 && !/[.!?,:;]$/.test(s);
  const goodEnding = (s: string) => /^thanks,?$/i.test(s) || /let me know your thoughts\.$/i.test(s) || /\?$/.test(s);
  // "Thanks, Dana" on one line, or an allowed ending on the last line.
  if (/^thanks,\s*\S/i.test(last) || goodEnding(last)) return true;
  // An allowed ending followed by a short sign-off name.
  return isName(last) && goodEnding(before);
}

/** Memo mode: fenced code blocks are commands and samples, not prose. Blank them, keeping line numbers. */
function blankCodeBlocks(lines: string[]): string[] {
  let inFence = false;
  return lines.map((l) => {
    if (/^\s*(```|~~~)/.test(l)) {
      inFence = !inFence;
      return "";
    }
    return inFence ? "" : l;
  });
}

export function checkStyle(text: string, mode: StyleMode): StyleResult {
  if (mode !== "email" && mode !== "memo") throw new Error('mode must be "email" or "memo"');
  const body: Body = mode === "email" ? emailBody(text) : { start: 0, lines: blankCodeBlocks(text.split(/\r?\n/)) };
  const fails: StyleFinding[] = [];
  const warnings: StyleFinding[] = [];
  const add = (severity: "fail" | "warn", rule: string, line: number, found: string, message: string) =>
    (severity === "fail" ? fails : warnings).push({ rule, severity, line, text: found, message });

  let firstBodyLineSeen = false;
  body.lines.forEach((raw, k) => {
    const line = body.start + k + 1;
    const heading = raw.trim().startsWith("#");

    if (/\u2014/.test(raw)) add("fail", "em-dash", line, "\u2014", "Em dash. Use a comma, colon, period or parentheses.");
    if (/\s\u2013\s/.test(raw)) add("fail", "spaced-en-dash", line, "\u2013", "En dash used as a dash. Use a comma, colon or period.");
    if (/\s--\s/.test(raw)) add("fail", "double-hyphen-dash", line, "--", "Double hyphen used as a dash.");

    for (const { phrase, re } of CUT_RES) {
      const m = re.exec(raw);
      if (m) add("fail", "cut-list", line, m[0], `"${phrase}" is on the cut list. Say the specific thing instead.`);
    }
    const lev = /\bleverag(e|es|ed|ing)\b/i.exec(raw);
    if (lev && !(mode === "memo" && heading)) {
      add("fail", "leverage", line, lev[0], 'Say what the advantage is, or "use", instead of "leverage".');
    }

    if (mode === "email") {
      const bl = /\bbottom line\b/i.exec(raw);
      if (bl) add("fail", "bottom-line", line, bl[0], 'Lead with the point itself, without "bottom line".');
      if (!firstBodyLineSeen && raw.trim() !== "") {
        // Skip a greeting line ("Hi Sofia,") and check the first real sentence.
        if (!/^(hi|hello|dear|hey)\b[^.!?]*,\s*$/i.test(raw.trim())) {
          firstBodyLineSeen = true;
          const m = WARM_UP.exec(raw.trim());
          if (m) add("fail", "warm-up", line, m[0], "Warm-up opener. Open with the number, the ask or the status.");
        }
      }
      const bold = /\*\*[^*]+\*\*|__[^_]+__/.exec(raw);
      if (bold) add("warn", "bold", line, bold[0], "Bold in an email. Let the sentence carry the weight.");
      for (const m of raw.matchAll(SIGNPOST)) add("warn", "signposting", line, `${m[2]},`, "Signposting. Make the point without numbering it.");
      const tag = /\[[^\]\n]+\](?!\()/.exec(raw);
      if (tag) add("warn", "tag-in-email", line, tag[0], 'Source tags belong in the notes below the "---" line, not in the email.');
    }

    const reach = /\breach(es|ed|ing)? out\b/i.exec(raw);
    if (reach) add("warn", "reach-out", line, reach[0], 'Say what will happen: "call", "email", "ask".');
    const noted = /\bnoted\b/i.exec(raw);
    if (noted) add("warn", "noted", line, noted[0], 'Use "mentioned" or say what was said.');

    const range =
      /(\$\d[\d,.]*[KkMm]?\s*[-\u2013]\s*\$?\d[\d,.]*[KkMm]?|\b\d[\d,.]*[KkMm]?\s*[-\u2013]\s*\$\d[\d,.]*[KkMm]?|\b\d+(\.\d+)?\s*[-\u2013]\s*\d+(\.\d+)?\s*%|\bbetween\s+\$?\d[\d,.]*[KkMm%]?\s+and\s+\$?\d[\d,.]*[KkMm%]?)/i.exec(raw);
    if (range) add("warn", "range", line, range[0], "A range. Give the exact figure, or say which end you are asking for.");

    if (mode === "memo" && RELATIVE_DATE.test(raw)) {
      add("warn", "relative-date", line, (RELATIVE_DATE.exec(raw) as RegExpExecArray)[0], "Relative date in a memo. Write the date.");
    }
  });

  // Sentence-level checks, paragraph by paragraph.
  const paragraphs: { text: string; line: number }[] = [];
  let current: string[] = [];
  let startLine = 0;
  body.lines.forEach((raw, k) => {
    const line = body.start + k + 1;
    const t = raw.trim();
    const structural = t === "" || t.startsWith("#") || t.startsWith("|") || /^([-*]|\d+\.)\s/.test(t);
    if (structural) {
      if (current.length) paragraphs.push({ text: current.join(" "), line: startLine });
      current = [];
      if (/^([-*]|\d+\.)\s/.test(t)) paragraphs.push({ text: t.replace(/^([-*]|\d+\.)\s+/, ""), line });
      return;
    }
    if (!current.length) startLine = line;
    current.push(t);
  });
  if (current.length) paragraphs.push({ text: current.join(" "), line: startLine });

  for (const p of paragraphs) {
    const ss = sentences(p.text);
    for (const s of ss) {
      if (/\d+(\.\d+)?\s*%/.test(s) && PRICE_MOVE.test(s) && !/\$\s?\d/.test(s)) {
        add("warn", "percent-without-dollars", p.line, s.slice(0, 80), "A price move as a percentage only. Add the dollar figure it represents.");
      }
    }
    for (let i = 0; i + 2 < ss.length; i++) {
      const n = [words(ss[i]!), words(ss[i + 1]!), words(ss[i + 2]!)];
      if (Math.min(...n) >= 8 && Math.max(...n) - Math.min(...n) <= 1) {
        add("warn", "same-length-sentences", p.line, ss[i]!.slice(0, 60), "Three sentences in a row of the same length. Break the rhythm.");
        break;
      }
    }
  }

  if (mode === "email" && body.lines.some((l) => l.trim() !== "") && !closeIsAllowed(body.lines)) {
    const lastIndex = body.lines.map((l) => l.trim() !== "").lastIndexOf(true);
    add(
      "warn",
      "close",
      body.start + lastIndex + 1,
      body.lines[lastIndex]!.trim(),
      'Close with "Thanks," and a name, "Let me know your thoughts.", or a real question.',
    );
  }

  let evidence: StyleResult["evidence"] = null;
  if (mode === "memo") {
    const e = checkEvidence(body.lines.join("\n"), body.start + 1);
    for (const f of e.findings) add("warn", f.rule, f.line, f.text, f.message);
    evidence = { tags: e.tags, markers: e.markers, gaps: e.gaps };
  }

  const byLine = (a: StyleFinding, b: StyleFinding) => a.line - b.line;
  fails.sort(byLine);
  warnings.sort(byLine);
  const lastChecked = body.start + body.lines.length;
  return {
    mode,
    pass: fails.length === 0,
    fails,
    warnings,
    checked_from_line: body.start + 1,
    checked_to_line: lastChecked,
    evidence,
    summary:
      fails.length === 0 && warnings.length === 0
        ? "Clean: 0 fails, 0 warnings."
        : `${fails.length} fail(s), ${warnings.length} warning(s).` +
          (fails.length ? ` Fails: ${[...new Set(fails.map((f) => f.rule))].join(", ")}.` : "") +
          (warnings.length ? ` Warnings: ${[...new Set(warnings.map((w) => w.rule))].join(", ")}.` : ""),
  };
}
