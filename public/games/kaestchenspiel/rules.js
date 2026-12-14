/* Kästchenspiel – Spielregeln.
   lines[e]: zuerst alle waagrechten Linien (Zeile * w + Spalte), danach alle senkrechten (Zeile * (w + 1) + Spalte) */
import { makeRules, fail, event, placesByScore } from '../../core/rules-kit.js';

export const lineCount = w => 2 * w * (w + 1);
/* Die vier Linien eines Kästchens: oben, unten, links, rechts */
export function sidesOf(w, b) {
  const x = b % w, y = Math.floor(b / w), v = w * (w + 1) + y * (w + 1) + x;
  return [y * w + x, (y + 1) * w + x, v, v + 1];
}
/* Für jede Linie die ein oder zwei angrenzenden Kästchen */
const tables = {};
export function boxesOf(w) {
  if (!tables[w]) {
    tables[w] = Array.from({ length: lineCount(w) }, () => []);
    for (let b = 0; b < w * w; b++) for (const e of sidesOf(w, b)) tables[w][e].push(b);
  }
  return tables[w];
}

/* Linie ziehen (verändert s): gibt die geschlossenen Kästchen zurück */
export function advance(s, e) {
  const p = s.cur, w = s.size, won = [];
  s.lines[e] = p; s.left--;
  for (const b of boxesOf(w)[e]) if (++s.sides[b] === 4) { s.boxes[b] = p; s.scores[p]++; won.push(b); }
  if (!won.length) s.cur = (p + 1) % s.n;
  return won;
}

export default makeRules({
  setup(s) {
    const w = s.size = s.opts.size;
    s.lines = Array(lineCount(w)).fill(null); s.left = s.lines.length;
    s.boxes = Array(w * w).fill(null); s.sides = Array(w * w).fill(0);
    s.scores = Array(s.n).fill(0); s.last = null;
  },
  legal: s => s.lines.map((x, e) => x === null ? e : -1).filter(e => e >= 0).map(e => ({ type: 'line', e })),
  actions: {
    line(s, p, a) {
      if (!Number.isInteger(a.e) || a.e < 0 || a.e >= s.lines.length) fail('Diese Linie gibt es nicht.');
      if (s.lines[a.e] !== null) fail('Diese Linie ist schon gezogen.');
      const won = advance(s, a.e); s.last = a.e;
      event(s, { k: 'line', p, e: a.e, won: won.length });
      if (!s.left) s.phase = 'end';
    }
  },
  places: s => placesByScore(s.scores)
});
