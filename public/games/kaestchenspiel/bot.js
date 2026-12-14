/* Kästchenspiel – Bot. Mittel vermeidet dritte Seiten und öffnet sonst die kürzeste Reihe.
   Schwer rechnet das Endspiel durch: Er lässt auch einmal zwei Kästchen liegen, damit der Gegner die lange Reihe öffnen muss. */
import { bestMove, pick } from '../../core/search.js';
import { boxesOf, sidesOf, advance } from './rules.js';

const openLines = s => { const l = []; s.lines.forEach((x, e) => { if (x === null) l.push(e); }); return l; };
const captures = s => s.sides.flatMap((k, b) => k === 3 ? sidesOf(s.size, b).filter(e => s.lines[e] === null) : []);
const safe = (s, B, l) => l.filter(e => B[e].every(b => s.sides[b] < 2));
const copy = s => ({ ...s, lines: s.lines.slice(), boxes: s.boxes.slice(), sides: s.sides.slice(), scores: s.scores.slice() });

/* Welche Kästchen fallen, wenn Linie e gezogen wird und danach alles Mögliche geschlossen wird? */
function sweep(s, B, e) {
  const sides = s.sides.slice(), done = new Set(), got = [], queue = e === null ? [] : [e];
  if (e === null) sides.forEach((k, b) => { if (k === 3) queue.push(...sidesOf(s.size, b).filter(x => s.lines[x] === null)); });
  while (queue.length) {
    const x = queue.pop(); if (done.has(x)) continue;
    done.add(x);
    for (const b of B[x]) { sides[b]++; if (sides[b] === 4) got.push(b); else if (sides[b] === 3) queue.push(...sidesOf(s.size, b).filter(y => s.lines[y] === null && !done.has(y))); }
  }
  return got;
}
/* Pro Reihe eine Linie, kurze Reihen zuerst: [Linie, Länge] */
function chains(s, B, l) {
  const out = new Map();
  for (const e of l) { const got = sweep(s, B, e), key = Math.min(...got) + ':' + got.length; if (!out.has(key)) out.set(key, [e, got.length]); }
  return [...out.values()].sort((a, b) => a[1] - b[1]);
}

const game = {
  moves(s) {
    const B = boxesOf(s.size), cap = captures(s);
    if (cap.length) {
      const list = [cap[0]];
      if (sweep(s, B, null).length <= 4) for (const e of cap) for (const b of B[e]) if (s.sides[b] === 2) list.push(...sidesOf(s.size, b).filter(x => x !== e && s.lines[x] === null)); // liegen lassen
      return [...new Set(list)];
    }
    const l = openLines(s), ok = safe(s, B, l);
    if (ok.length) return ok;
    const seen = new Set(); // gleich lange Reihen sind gleichwertig
    return chains(s, B, l).filter(([, n]) => !seen.has(n) && seen.add(n)).map(x => x[0]);
  },
  play(s, e) { const n = copy(s); advance(n, e); if (!n.left) { n.over = true; const d = n.scores[0] - n.scores[1]; n.winner = d === 0 ? null : d > 0 ? 0 : 1; } return n; },
  score: (s, p) => (s.scores[p] - s.scores[1 - p]) * 10
};

export default {
  act(v, p, level, { rand = Math.random, online = false } = {}) {
    const line = e => ({ type: 'line', e }), B = boxesOf(v.size), l = openLines(v), cap = captures(v);
    if (level === 'easy' && rand() < (cap.length ? .25 : .5)) return line(pick(l, rand));
    const ok = safe(v, B, l), s = { n: v.n, size: v.size, lines: v.lines, boxes: v.boxes, sides: v.sides, scores: v.scores, left: v.left, cur: p, over: false, winner: null };
    if (level === 'hard' && v.n === 2 && ok.length < 7) return line(bestMove(game, s, { depth: 40, nodes: online ? 250 : 6000, rand }));
    if (cap.length) return line(cap[0]);
    if (ok.length) return line(pick(ok, rand));
    return line(chains(v, B, l)[0][0]);
  }
};
