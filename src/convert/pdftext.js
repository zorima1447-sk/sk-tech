// Turns the text pieces of a PDF page into table-like rows of cells.
/** Group the text pieces of one page into rows (by height) and columns (by gaps). */
export function pageToRows(items) {
  const pieces = items
    .filter((it) => it.str && it.str.trim())
    .map((it) => ({ text: it.str.trim(), x: it.transform[4], y: it.transform[5], w: it.width, h: Math.abs(it.transform[3]) || 10 }));
  pieces.sort((a, b) => b.y - a.y || a.x - b.x);
  const rows = [];
  for (const p of pieces) {
    const row = rows.find((r) => Math.abs(r.y - p.y) <= Math.max(2, p.h * 0.45));
    if (row) row.items.push(p); else rows.push({ y: p.y, items: [p] });
  }
  rows.sort((a, b) => b.y - a.y);
  // column starts: cluster the x positions of all pieces
  const xs = pieces.map((p) => p.x).sort((a, b) => a - b);
  const cols = [];
  for (const x of xs) if (!cols.length || x - cols[cols.length - 1] > 12) cols.push(x);
  return rows.map((r) => {
    r.items.sort((a, b) => a.x - b.x);
    const cells = [];
    let lastEnd = -Infinity, lastCol = -1;
    for (const p of r.items) {
      let col = 0;
      for (let i = 0; i < cols.length; i++) if (p.x >= cols[i] - 3) col = i;
      // pieces that touch the previous one belong to the same cell (split words)
      if (lastCol >= 0 && p.x - lastEnd < 4) col = lastCol;
      if (col <= lastCol && col !== lastCol) col = lastCol + 1;
      cells[col] = cells[col] ? cells[col] + (p.x - lastEnd < 4 ? "" : " ") + p.text : p.text;
      lastEnd = p.x + p.w; lastCol = col;
    }
    return cells;
  });
}

