/* Tic-Tac-Toe – Spielregeln. Klassisch: cells = 9 Felder.
   Ultimate: cells = 81 Felder (kleines Brett * 9 + Feld), small = Sieger der kleinen Bretter (0, 1, -1 = unentschieden, null = offen),
   next = Brett, auf dem gespielt werden muss (null = freie Wahl). */
import { makeRules, fail, event } from '../../core/rules-kit.js';

export const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
export const lineOf = (c, o = 0) => LINES.find(([x, y, z]) => (c[o + x] === 0 || c[o + x] === 1) && c[o + x] === c[o + y] && c[o + y] === c[o + z]) || null;

export function movesOf(s) {
  const out = [];
  if (!s.small) { for (let c = 0; c < 9; c++) if (s.cells[c] === null) out.push(c); return out; }
  for (let b = 0; b < 9; b++) if (s.small[b] === null && (s.next === null || s.next === b)) for (let c = b * 9; c < b * 9 + 9; c++) if (s.cells[c] === null) out.push(c);
  return out;
}

/* Feld besetzen (verändert s) */
export function advance(s, c) {
  const p = s.cur; let won = false;
  s.cells[c] = p; s.last = c;
  if (s.small) {
    const b = Math.floor(c / 9);
    if (lineOf(s.cells, b * 9)) { s.small[b] = p; won = true; } else if (s.cells.slice(b * 9, b * 9 + 9).every(x => x !== null)) s.small[b] = -1;
    s.next = s.small[c % 9] === null ? c % 9 : null;
  }
  const top = s.small || s.cells;
  s.line = lineOf(top);
  if (s.line) s.winner = p;
  s.over = !!s.line || top.every(x => x !== null);
  if (!s.over) s.cur = 1 - p;
  return won;
}

export default makeRules({
  setup(s) {
    const big = s.opts.variant === 'ultimate';
    s.cells = Array(big ? 81 : 9).fill(null); s.small = big ? Array(9).fill(null) : null;
    s.next = null; s.last = null; s.line = null; s.winner = null; s.over = false;
  },
  legal: s => movesOf(s).map(c => ({ type: 'place', c })),
  actions: {
    place(s, p, a) {
      if (!Number.isInteger(a.c) || a.c < 0 || a.c >= s.cells.length) fail('Dieses Feld gibt es nicht.');
      if (!movesOf(s).includes(a.c)) fail(s.cells[a.c] !== null ? 'Dieses Feld ist besetzt.' : 'Auf diesem Brett darfst du gerade nicht setzen.');
      const won = advance(s, a.c);
      event(s, { k: 'place', p, c: a.c, won });
      if (s.over) s.phase = 'end';
    }
  },
  places: s => s.winner === null ? [[0, 1]] : [[s.winner], [1 - s.winner]]
});
