/* Mühle – Spielregeln. 24 Punkte: drei Ringe zu acht Punkten (aussen 0–7, Mitte 8–15, innen 16–23),
   im Uhrzeigersinn ab der Ecke oben links. Ungerade Punkte sind mit dem Nachbarring verbunden. */
import { makeRules, fail, event } from '../../core/rules-kit.js';

export const DRAW_AFTER = 50;
export const MILLS = [];
for (const r of [0, 8, 16]) for (const i of [0, 2, 4, 6]) MILLS.push([r + i, r + i + 1, r + (i + 2) % 8]);
for (const i of [1, 3, 5, 7]) MILLS.push([i, i + 8, i + 16]);
export const NEAR = Array.from({ length: 24 }, (_, c) => {
  const r = c - c % 8, i = c % 8, out = [r + (i + 1) % 8, r + (i + 7) % 8];
  if (i % 2) { if (c >= 8) out.push(c - 8); if (c < 16) out.push(c + 8); }
  return out;
});
const MILLS_AT = Array.from({ length: 24 }, (_, c) => MILLS.filter(m => m.includes(c)));

export const millsAt = (b, c) => b[c] === null ? 0 : MILLS_AT[c].filter(m => m.every(k => b[k] === b[c])).length;
export const onBoard = (s, p) => s.board.reduce((n, x) => n + (x === p), 0);

/* Züge von s.cur: { take } | { to } | { from, to } */
export function movesOf(s) {
  const { board: b, cur: p } = s, out = [];
  if (s.take) {
    const his = [...b.keys()].filter(c => b[c] === 1 - p), open = his.filter(c => !millsAt(b, c));
    return (open.length ? open : his).map(take => ({ take }));
  }
  const free = [...b.keys()].filter(c => b[c] === null);
  if (s.hand[p]) return free.map(to => ({ to }));
  const fly = s.opts.fly && onBoard(s, p) <= 3;
  b.forEach((x, from) => { if (x === p) (fly ? free : NEAR[from].filter(c => b[c] === null)).forEach(to => out.push({ from, to })); });
  return out;
}

/* Zug ausführen (verändert s); liefert die Zahl geschlossener Mühlen */
export function advance(s, m) {
  const p = s.cur, q = 1 - p;
  let closed = 0;
  if (m.take !== undefined) {
    s.board[m.take] = null; s.take--; s.quiet = 0;
    if (onBoard(s, q) + s.hand[q] < 3) { s.over = true; s.winner = p; return 0; }
  } else {
    if (m.from === undefined) s.hand[p]--; else { s.board[m.from] = null; s.quiet++; }
    s.board[m.to] = p;
    closed = millsAt(s.board, m.to);
    if (closed) s.take = s.opts.double ? Math.min(closed, onBoard(s, q)) : 1;
  }
  if (s.take) return closed;
  s.cur = q;
  if (!movesOf(s).length) { s.over = true; s.winner = p; } else if (s.quiet >= DRAW_AFTER * 2) s.over = true;
  return closed;
}

export const actionOf = m => m.take !== undefined ? { type: 'take', c: m.take } : m.from === undefined ? { type: 'place', to: m.to } : { type: 'move', from: m.from, to: m.to };
function run(s, p, m, msg) {
  if (!movesOf(s).some(x => x.take === m.take && x.from === m.from && x.to === m.to)) fail(msg);
  const closed = advance(s, m);
  s.last = m.take !== undefined ? s.last : m.from === undefined ? [m.to] : [m.from, m.to];
  event(s, { k: actionOf(m).type, p, ...m, closed });
  if (s.over) s.phase = 'end';
}

export default makeRules({
  setup(s) {
    s.board = Array(24).fill(null); s.hand = [9, 9];
    s.take = 0; s.quiet = 0; s.over = false; s.winner = null; s.last = [];
  },
  legal: s => movesOf(s).map(actionOf),
  actions: {
    place(s, p, a) { if (s.take) fail('Nimm zuerst einen gegnerischen Stein.'); run(s, p, { to: a.to }, s.hand[p] ? 'Dieser Punkt ist besetzt.' : 'Du hast alle Steine gesetzt.'); },
    move(s, p, a) { if (s.take) fail('Nimm zuerst einen gegnerischen Stein.'); if (a.from === undefined || s.hand[p]) fail('Setze zuerst alle Steine.'); run(s, p, { from: a.from, to: a.to }, 'Dieser Zug geht nicht.'); },
    take(s, p, a) { if (!s.take) fail('Du hast keine Mühle geschlossen.'); run(s, p, { take: a.c }, 'Diesen Stein darfst du nicht nehmen.'); }
  },
  places: s => s.winner === null ? [[0, 1]] : [[s.winner], [1 - s.winner]]
});
