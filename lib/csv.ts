/** One CSV line. Quotes every cell, doubles quotes, and defuses cells a spreadsheet would run as a formula. */
export function csvRow(cells: (string | number | null | undefined)[]) {
  return cells.map((v) => {
    let s = v == null ? "" : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return `"${s.replace(/"/g, '""')}"`;
  }).join(",");
}
