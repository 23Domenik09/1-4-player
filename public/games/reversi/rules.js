/* Reversi – Spielregeln. Feld = Zeile * Grösse + Spalte. */
import { makeRules, fail, event, placesByScore } from '../../core/rules-kit.js';

const DIRS = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];

/* Welche Steine dreht p um, wenn er auf c legt? */
export function flips(s, c, p) {
  const { board, size: n } = s, out = [];
  if (board[c] !== null) return out;
  const r0 = Math.floor(c / n), c0 = c % n;
  for (const [dr, dc] of DIRS) {
    const line = []; let r = r0 + dr, k = c0 + dc;
    while (r >= 0 && k >= 0 && r < n && k < n && board[r * n + k] === 1 - p) { line.push(r * n + k); r += dr; k += dc; }
    if (line.length && r >= 0 && k >= 0 && r < n && k < n && board[r * n + k] === p) out.push(...line);
  }
  return out;
}
export const movesFor = (s, p) => s.board.flatMap((x, c) => x === null && flips(s, c, p).length ? [c] : []);
export const count = (s, p) => s.board.reduce((n, x) => n + (x === p), 0);

/* Stein legen (verändert s) */
export function advance(s, c) {
  const p = s.cur, turned = flips(s, c, p);
  s.board[c] = p; turned.forEach(k => { s.board[k] = p; });
  let pass = false;
  if (movesFor(s, 1 - p).length) s.cur = 1 - p;
  else if (movesFor(s, p).length) pass = true;
  else { s.over = true; const d = count(s, 0) - count(s, 1); s.winner = d === 0 ? null : d > 0 ? 0 : 1; }
  return { turned, pass };
}

export default makeRules({
  setup(s) {
    const n = s.size = s.opts.size, m = n / 2;
    s.board = Array(n * n).fill(null);
    [[m - 1, m - 1, 1], [m, m, 1], [m - 1, m, 0], [m, m - 1, 0]].forEach(([r, c, p]) => { s.board[r * n + c] = p; });
    s.over = false; s.winner = null; s.last = null;
  },
  legal: (s, p) => movesFor(s, p).map(c => ({ type: 'place', c })),
  actions: {
    place(s, p, a) {
      if (!Number.isInteger(a.c) || a.c < 0 || a.c >= s.board.length || !flips(s, a.c, p).length) fail('Hier schliesst du keinen gegnerischen Stein ein.');
      const { turned, pass } = advance(s, a.c);
      s.last = a.c;
      event(s, { k: 'place', p, c: a.c, n: turned.length, pass });
      if (s.over) s.phase = 'end';
    }
  },
  places: s => placesByScore([count(s, 0), count(s, 1)])
});
