/* Vier gewinnt – Bot: Minimax mit Alpha-Beta. Stufe = Suchtiefe. */
import { landing, lineAt, openCols } from './rules.js';

const WIN = 100000, WEIGHT = [0, 1, 6, 30];
const cache = {};

function windows(cols, rows) {
  const key = cols + 'x' + rows;
  if (cache[key]) return cache[key];
  const out = [];
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [1, -1]]) {
    const ex = x + dx * 3, ey = y + dy * 3;
    if (ex < cols && ey >= 0 && ey < rows) out.push([0, 1, 2, 3].map(k => (y + dy * k) * cols + x + dx * k));
  }
  return cache[key] = out;
}

function evaluate(s, me) {
  let sc = 0;
  for (const w of windows(s.cols, s.rows)) {
    let mine = 0, his = 0;
    for (const c of w) { const g = s.grid[c]; if (g === me) mine++; else if (g !== null) his++; }
    if (mine && !his) sc += WEIGHT[mine]; else if (his && !mine) sc -= WEIGHT[his];
  }
  return sc;
}

function search(s, p, depth, alpha, beta) {
  const cols = order(s);
  if (!cols.length) return 0;
  if (!depth) return evaluate(s, p);
  for (const col of cols) {
    const c = landing(s, col);
    s.grid[c] = p;
    const v = lineAt(s, c) ? WIN + depth : -search(s, 1 - p, depth - 1, -beta, -alpha);
    s.grid[c] = null;
    if (v > alpha) alpha = v;
    if (alpha >= beta) break;
  }
  return alpha;
}

const order = s => openCols(s).sort((a, b) => Math.abs(a - (s.cols - 1) / 2) - Math.abs(b - (s.cols - 1) / 2));

export default {
  act(view, p, level, { rand = Math.random, online = false } = {}) {
    const s = { cols: view.cols, rows: view.rows, grid: view.grid.slice() };
    const cols = order(s);
    if (level === 'easy' && rand() < 0.35) return { type: 'drop', col: cols[Math.floor(rand() * cols.length)] };
    const depth = level === 'easy' ? 1 : level === 'normal' ? 3 : online ? 5 : 7;
    let best = cols[0], bs = -Infinity;
    for (const col of cols) {
      const c = landing(s, col);
      s.grid[c] = p;
      const v = (lineAt(s, c) ? WIN * 2 : -search(s, 1 - p, depth - 1, -WIN * 3, WIN * 3)) + rand() * (level === 'hard' ? 0.5 : 3);
      s.grid[c] = null;
      if (v > bs) { bs = v; best = col; }
    }
    return { type: 'drop', col: best };
  }
};
