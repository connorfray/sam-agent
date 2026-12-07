/**
 * Evidence markers and source tags.
 *
 * Every figure in a memo, matrix, log or report carries a bracketed tag that names where it came from,
 * for example [Quote LQ-1102 p.1] or [MSA §9.1]. Four markers say how far a fact can be trusted:
 *
 *   [Candidate]     an email, a verbal claim, a note, an inference or a web page read today
 *   [Conflicting]   two executed documents disagree; both are kept and one is named as current
 *   [gap]           something needed is missing; say who owns it and where to look
 *   [OCR, verify]   a figure read from a scan, to be checked against the image
 *
 * A fact with no marker is Validated: an executed document, a vendor-issued quote or order form,
 * or a fact its owner stated on the record. Markers can sit inside a source tag:
 * [email 2026-08-19, Candidate].
 */

export const MARKERS = ["Candidate", "Conflicting", "gap", "OCR, verify"] as const;
export type Marker = (typeof MARKERS)[number];

export interface Tag {
  /** The text inside the brackets. */
  text: string;
  line: number;
  /** Markers named in the tag, exact spelling only. */
  markers: Marker[];
}

export interface EvidenceFinding {
  rule: "figure-without-source" | "marker-spelling";
  line: number;
  text: string;
  message: string;
}

export interface EvidenceSummary {
  tags: number;
  markers: Record<Marker, number>;
  /** Lines that carry a [gap] marker, for the "Gaps" part of a report. */
  gaps: { line: number; text: string }[];
  findings: EvidenceFinding[];
}

/** Bracketed text that is not a Markdown link ("[text](url)") and not a checkbox ("[ ]", "[x]"). */
const TAG = /\[([^\]\n]+)\](?!\()/g;
const FIGURE = /(?:^|[^\w$])(-?\$\d[\d,]*(?:\.\d+)?[KkMm]?)/;

function markersIn(text: string): Marker[] {
  const parts = text.split(/\s*[,;]\s*/).map((p) => p.trim());
  const found: Marker[] = [];
  if (parts.includes("Candidate")) found.push("Candidate");
  if (parts.includes("Conflicting")) found.push("Conflicting");
  if (parts.includes("gap")) found.push("gap");
  if (/^OCR, verify$/.test(text.trim()) || /(^|,\s*)OCR, verify$/.test(text.trim())) found.push("OCR, verify");
  return found;
}

/** A tag that looks like a marker but is not spelled the way the markers are spelled. */
function nearMiss(text: string): string | null {
  const t = text.trim();
  for (const part of t.split(/\s*[;]\s*|,\s*(?!verify)/)) {
    const p = part.trim();
    for (const m of MARKERS) {
      if (p !== m && p.toLowerCase().replace(/[^a-z]/g, "") === m.toLowerCase().replace(/[^a-z]/g, "")) {
        return `"${p}" should be written "${m}"`;
      }
    }
  }
  return null;
}

export function findTags(text: string): Tag[] {
  const tags: Tag[] = [];
  text.split(/\r?\n/).forEach((lineText, i) => {
    for (const m of lineText.matchAll(TAG)) {
      const inner = m[1] as string;
      if (/^\s*[xX ]?\s*$/.test(inner)) continue;
      tags.push({ text: inner, line: i + 1, markers: markersIn(inner) });
    }
  });
  return tags;
}

function isStructureLine(line: string): boolean {
  const t = line.trim();
  return t === "" || t.startsWith("#") || /^\|?[\s:|-]+\|?$/.test(t);
}

/**
 * Check a memo or report. Every line that holds a dollar figure needs at least one source tag or
 * marker on the same line (a table row, a bullet or a sentence). Headings and table rules are skipped.
 * firstLine is the line number of text's first line in the original document.
 */
export function checkEvidence(text: string, firstLine = 1): EvidenceSummary {
  const tags = findTags(text);
  const markers = Object.fromEntries(MARKERS.map((m) => [m, 0])) as Record<Marker, number>;
  for (const t of tags) for (const m of t.markers) markers[m]++;
  const findings: EvidenceFinding[] = [];
  const gaps: EvidenceSummary["gaps"] = [];

  text.split(/\r?\n/).forEach((lineText, i) => {
    const line = i + firstLine;
    const lineTags = [...lineText.matchAll(TAG)].map((m) => m[1] as string).filter((t) => !/^\s*[xX ]?\s*$/.test(t));
    if (lineTags.some((t) => markersIn(t).includes("gap"))) gaps.push({ line, text: lineText.trim() });
    for (const t of lineTags) {
      const miss = nearMiss(t);
      if (miss) findings.push({ rule: "marker-spelling", line, text: `[${t}]`, message: `Marker spelling: ${miss}.` });
    }
    if (isStructureLine(lineText)) return;
    const figure = FIGURE.exec(lineText);
    if (figure && lineTags.length === 0) {
      findings.push({
        rule: "figure-without-source",
        line,
        text: (figure[1] as string).trim(),
        message: "A figure with no source tag on its line. Name the document and page, or mark it [Candidate] or [gap].",
      });
    }
  });

  return { tags: tags.length, markers, gaps, findings };
}
