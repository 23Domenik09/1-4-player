/* Schach – Bot: Minimax mit Alpha-Beta und Ruhesuche (Schlagfolgen werden zu Ende gerechnet). */
import { pseudo, make, undo, legalMoves, inCheck, kingAt, attacked, posOf, actionOf } from './rules.js';
import { pick } from '../../core/search.js';

const MATE = 1e6, VALUE = [0, 100, 320, 330, 500, 900, 0];

/* Wert einer Figur auf einem Feld aus Sicht von Weiss (Zeile 7 = Grundreihe): [Mittelspiel, Endspiel] */
const TABLE = [1, 2, 3, 4, 5, 6].map(x => Array.from({ length: 64 }, (_, c) => {
  const r = c >> 3, f = c & 7, mid = 3.5 - Math.max(Math.abs(r - 3.5), Math.abs(f - 3.5)), file = 3.5 - Math.abs(f - 3.5), up = 6 - r;
  if (x === 1) return [up * 4 + (file >= 3 && r < 6 ? up * 6 : 0) - (file >= 3 && r === 6 ? 15 : 0), up * up * 4];
  if (x === 2) return [mid * 14 - 25, mid * 12 - 20];
  if (x === 3) return [mid * 7 - (r === 7 ? 12 : 0), mid * 6];
  if (x === 4) return [(r === 1 ? 20 : 0) + file * 3, r === 1 ? 10 : 0];
  if (x === 5) return [mid * 2 - (r === 7 ? 0 : 3), mid * 6];
  return [r === 7 ? (f === 6 || f === 2 ? 35 : f === 3 || f === 5 ? -10 : 5) : -20 * (7 - r), mid * 14 - 15];
}));

function score(pos) {
  const { b } = pos;
  let mid = 0, end = 0, heavy = 0, bw = 0, bb = 0;
  const pawns = [new Int8Array(8), new Int8Array(8)];
  for (let c = 0; c < 64; c++) {
    const x = b[c]; if (!x) continue;
    const a = Math.abs(x), side = x > 0 ? 1 : -1, t = TABLE[a - 1][x > 0 ? c : c ^ 56];
    mid += side * (VALUE[a] + t[0]); end += side * (VALUE[a] + t[1]);
    if (a === 1) pawns[x > 0 ? 0 : 1][c & 7]++; else if (a < 6) heavy += a === 5 ? 4 : a === 4 ? 2 : 1;
    if (a === 3) { if (x > 0) bw++; else bb++; }
  }
  for (const [i, side] of [[0, 1], [1, -1]]) for (let f = 0; f < 8; f++) if (pawns[i][f]) { const l = pawns[i], bad = (l[f] - 1) * 14 + (!(l[f - 1] || l[f + 1]) ? 12 : 0); mid -= side * bad; end -= side * bad; }
  const part = Math.min(heavy, 24) / 24;
  let v = mid * part + end * (1 - part) + (bw > 1 ? 30 : 0) - (bb > 1 ? 30 : 0);
  /* Gewonnenes Endspiel: gegnerischen König an den Rand drängen und den eigenen heranführen */
  if (heavy <= 8 && Math.abs(v) > 350) {
    const win = v > 0 ? 1 : -1, k = kingAt(b, -win), o = kingAt(b, win), away = Math.abs((k >> 3) - (o >> 3)) + Math.abs((k & 7) - (o & 7));
    v += win * ((Math.max(Math.abs((k >> 3) - 3.5), Math.abs((k & 7) - 3.5)) + Math.abs((k >> 3) - 3.5) + Math.abs((k & 7) - 3.5)) * 10 + (14 - away) * 5);
  }
  return v * pos.side;
}

const gain = (pos, m) => { const y = Math.abs(pos.b[m.ep ?? m.t]); return (y ? 1000 + VALUE[y] * 10 - VALUE[Math.abs(pos.b[m.f])] : 0) + (m.pr ? VALUE[m.pr] * 5 : 0); };
const order = (pos, l, first) => { for (const m of l) m.v = first && m.f === first.f && m.t === first.t && m.pr === first.pr ? 1e9 : gain(pos, m); return l.sort((a, b) => b.v - a.v); };

/* seen = Häufigkeit früherer Stellungen, damit der Bot eine gewonnene Partie nicht wiederholt */
function think(pos, { depth, nodes = Infinity, noise = 0, rand, seen = {} }) {
  let left = nodes, stop = false;
  function calm(a, b, d) {
    if (--left < 0) { stop = true; return 0; }
    const still = score(pos);
    if (still >= b || d <= 0) return still;
    if (still > a) a = still;
    for (const m of order(pos, pseudo(pos, true))) {
      const side = pos.side, u = make(pos, m);
      if (inCheck(pos, side)) { undo(pos, m, u); continue; }
      const v = -calm(-b, -a, d - 1);
      undo(pos, m, u);
      if (stop) return 0;
      if (v > a) a = v;
      if (a >= b) break;
    }
    return a;
  }
  function search(d, a, b, ply) {
    const side = pos.side, check = inCheck(pos);
    if (check) d++;
    if (d <= 0) return calm(a, b, 8);
    if (--left < 0) { stop = true; return 0; }
    let any = false;
    for (const m of order(pos, pseudo(pos))) {
      const u = make(pos, m);
      if (inCheck(pos, side)) { undo(pos, m, u); continue; }
      any = true;
      const v = -search(d - 1, -b, -a, ply + 1);
      undo(pos, m, u);
      if (stop) return 0;
      if (v > a) a = v;
      if (a >= b) break;
    }
    return any ? a : check ? -MATE + ply : 0;
  }
  let moves = order(pos, legalMoves(pos)), scored = [];
  if (moves.length === 1) return moves[0];
  for (let d = 1; d <= depth && !stop; d++) {
    const now = []; let top = -MATE * 2;
    for (const m of moves) {
      const u = make(pos, m), again = seen[pos.b.join('') + '/' + pos.castle + '/' + pos.ep + '/' + pos.side] || 0;
      const v = again ? (again > 1 ? 0 : -search(d - 1, -MATE * 2, MATE * 2, 1) * .5) : -search(d - 1, -MATE * 2, -(top - noise - 1), 1);
      undo(pos, m, u);
      if (stop) break;
      now.push([m, v]); if (v > top) top = v;
    }
    if (!now.length) break;
    scored = now.sort((x, y) => y[1] - x[1]);
    const done = new Set(now.map(x => x[0]));
    moves = [...now.map(x => x[0]), ...moves.filter(m => !done.has(m))];
    if (Math.abs(top) > MATE - 100) break;
  }
  if (!scored.length) return moves[0];
  return scored.filter(x => x[1] >= scored[0][1] - noise).map(([m, v]) => [m, v + rand() * noise]).reduce((x, y) => y[1] > x[1] ? y : x)[0];
}

export default {
  act(v, p, level, { rand = Math.random, online = false } = {}) {
    const pos = posOf(v);
    if (level === 'easy' && rand() < .25) return actionOf(pick(legalMoves(pos), rand));
    return actionOf(think(pos, level === 'easy' ? { depth: 1, noise: 60, rand } : level === 'normal' ? { depth: 2, noise: 15, rand, seen: v.seen } : { depth: 8, nodes: online ? 8000 : 200000, noise: 4, rand, seen: v.seen }));
  }
};
