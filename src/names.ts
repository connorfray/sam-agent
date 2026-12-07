/**
 * Supplier name matching. Budget sheets write vendors the way the team says them; the ERP writes the
 * legal name of whoever bills. Both sides are normalized the same way before they are compared:
 * uppercase, "&" read as AND, dots dropped (A.I. is AI), hyphens tried both as a space and removed
 * (E-Forms against EForms), and legal suffixes and filler words stripped.
 */
import type { Finance } from "./finance.ts";

export interface Normalized {
  /** Distinct words, from both hyphen readings. */
  words: string[];
  /** The words run together, one string per hyphen reading, for containment checks. */
  joined: string[];
}

export function normalizeName(text: string, f: Finance): Normalized {
  let s = ` ${text} `;
  for (const p of f.strip_prefixes) {
    const at = s.toUpperCase().indexOf(p.toUpperCase());
    if (at >= 0 && s.slice(0, at).trim() === "") s = s.slice(at + p.length);
  }
  s = s.toUpperCase().replace(/&/g, " AND ").replace(/\./g, "").replace(/['’]/g, "");
  const strip = new Set(f.strip_words.map((w) => w.toUpperCase()));
  const readings = [s.replace(/-/g, " "), s.replace(/-/g, "")].map((r) =>
    r.split(/[^A-Z0-9]+/).filter((w) => w && !strip.has(w)),
  );
  return { words: [...new Set(readings.flat())], joined: [...new Set(readings.map((r) => r.join("")))].filter(Boolean) };
}

/** Share of letters two words have in common, in order: 2 x (longest common subsequence) / (total length). */
export function similarity(a: string, b: string): number {
  if (!a.length || !b.length) return 0;
  let prev = new Array<number>(b.length + 1).fill(0);
  for (let i = 1; i <= a.length; i++) {
    const cur = new Array<number>(b.length + 1).fill(0);
    for (let j = 1; j <= b.length; j++) {
      cur[j] = a[i - 1] === b[j - 1] ? (prev[j - 1] as number) + 1 : Math.max(prev[j] as number, cur[j - 1] as number);
    }
    prev = cur;
  }
  return (2 * (prev[b.length] as number)) / (a.length + b.length);
}

export type NameMatch = { kind: "exact" | "near" | "contains"; on: string };

/**
 * Do two names refer to the same supplier? A word of three letters or more matches exactly; a word of
 * `min_word_length` letters or more matches nearly (similarity at or above `name_similarity`, which
 * catches a dropped or doubled letter); or one name, run together, contains the other.
 */
export function nameMatch(a: Normalized, b: Normalized, f: Finance): NameMatch | null {
  const longB = new Set(b.words.filter((w) => w.length >= 3));
  const exact = a.words.find((w) => w.length >= 3 && longB.has(w));
  if (exact) return { kind: "exact", on: exact };
  const min = f.matching.min_word_length;
  for (const x of a.words) {
    if (x.length < min) continue;
    for (const y of b.words) {
      if (y.length >= min && similarity(x, y) >= f.matching.name_similarity) return { kind: "near", on: `${x} ~ ${y}` };
    }
  }
  for (const x of a.joined) {
    for (const y of b.joined) {
      const [short, long] = x.length <= y.length ? [x, y] : [y, x];
      if (short.length >= 4 && long.includes(short)) return { kind: "contains", on: short };
    }
  }
  return null;
}

/**
 * Does a PO's description or memo name any of these words? Used to find a product bought through a
 * reseller, or a supplier billing under a new name. Words shorter than four letters are ignored.
 */
export function textNames(words: string[], text: string, f: Finance): string | null {
  const hay = normalizeName(text, f).words;
  const min = f.matching.min_word_length;
  for (const w of words) {
    if (w.length < 4) continue;
    if (hay.includes(w)) return w;
    if (w.length >= min && hay.some((h) => h.length >= min && similarity(w, h) >= f.matching.name_similarity)) return w;
  }
  return null;
}
