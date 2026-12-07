/**
 * A small CSV reader for ERP and spreadsheet exports. It handles quoted fields, quotes doubled
 * inside quotes, line breaks inside quoted fields (ERPs put several PO numbers in one cell that
 * way), CRLF line ends and a byte order mark. No dependencies.
 */

/** Parse CSV text into rows of raw cells. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  let i = text.charCodeAt(0) === 0xfeff ? 1 : 0;
  for (; i < text.length; i++) {
    const c = text[i] as string;
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i++;
        } else quoted = false;
      } else cell += c;
      continue;
    }
    if (c === '"' && cell === "") quoted = true;
    else if (c === ",") {
      row.push(cell);
      cell = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else cell += c;
  }
  if (cell !== "" || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((r) => r.some((v) => v.trim() !== ""));
}

export interface Table {
  headers: string[];
  /** Data rows keyed by header, with the 1-based line number of the row in the file's data. */
  rows: { line: number; cells: Record<string, string> }[];
}

/**
 * Read a table whose column names sit on `headerRow` (1-based). Rows above it are skipped, which
 * covers exports with a group-label row over the column names. A repeated column name gets " (2)".
 */
export function readTable(text: string, headerRow = 1): Table {
  const raw = parseCsv(text);
  const head = raw[headerRow - 1];
  if (!head) throw new Error(`no header row ${headerRow} in the file`);
  const seen = new Map<string, number>();
  const headers = head.map((h) => {
    const name = h.trim();
    const n = (seen.get(name) ?? 0) + 1;
    seen.set(name, n);
    return n === 1 ? name : `${name} (${n})`;
  });
  const rows = raw.slice(headerRow).map((r, i) => ({
    line: headerRow + i + 1,
    cells: Object.fromEntries(headers.map((h, j) => [h, (r[j] ?? "").trim()])),
  }));
  return { headers, rows };
}
