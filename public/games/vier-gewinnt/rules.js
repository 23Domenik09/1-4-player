/* Vier gewinnt – Spielregeln. Feld = Zeile * Spalten + Spalte, Zeile 0 ist oben. */
import { makeRules, fail, event } from '../../core/rules-kit.js';

const DIRS = [[1, 0], [0, 1], [1, 1], [1, -1]];

/* Unterstes freies Feld einer Spalte oder -1 */
export function landing(s, col) {
  for (let r = s.rows - 1; r >= 0; r--) if (s.grid[r * s.cols + col] === null) return r * s.cols + col;
  return -1;
}

/* Gewinnfelder rund um das Feld c, sonst null */
export function lineAt(s, c) {
  const { grid, cols, rows } = s, p = grid[c];
  if (p === null) return null;
  const x0 = c % cols, y0 = Math.floor(c / cols);
  for (const [dx, dy] of DIRS) {
    const cells = [c];
    for (const k of [1, -1]) {
      let x = x0 + dx * k, y = y0 + dy * k;
      while (x >= 0 && x < cols && y >= 0 && y < rows && grid[y * cols + x] === p) { cells.push(y * cols + x); x += dx * k; y += dy * k; }
    }
    if (cells.length >= 4) return cells;
  }
  return null;
}

export const openCols = s => Array.from({ length: s.cols }, (_, c) => c).filter(c => s.grid[c] === null);

export default makeRules({
  setup(s) {
    [s.cols, s.rows] = s.opts.size.split('x').map(Number);
    s.grid = Array(s.cols * s.rows).fill(null);
    s.win = null; s.winner = null; s.last = null;
  },
  legal: s => openCols(s).map(col => ({ type: 'drop', col })),
  actions: {
    drop(s, p, a) {
      if (!Number.isInteger(a.col) || a.col < 0 || a.col >= s.cols) fail('Diese Spalte gibt es nicht.');
      const c = landing(s, a.col);
      if (c < 0) fail('Diese Spalte ist voll.');
      s.grid[c] = p; s.last = c;
      event(s, { k: 'drop', p, c });
      s.win = lineAt(s, c);
      if (s.win) { s.winner = p; s.phase = 'end'; }
      else if (!openCols(s).length) s.phase = 'end';
      else s.cur = 1 - p;
    }
  },
  places: s => s.winner === null ? [[0, 1]] : [[s.winner], [1 - s.winner]]
});
