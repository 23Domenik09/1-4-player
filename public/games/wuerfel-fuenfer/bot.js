/* Würfel-Fünfer – Bot: rechnet aus, welche Würfel im Schnitt am meisten bringen.
   Ein Wurf ist eine Zahl zur Basis 6: Stelle a-1 = Anzahl Würfel mit Augenzahl a. */
import { UPPER, BONUS_FROM, bonusOf, countsOf, pointsFor, open, score, upperSum } from './rules.js';

const POW = [0, 1, 6, 36, 216, 1296, 7776];
const bySize = [[], [], [], [], [], []]; // Kombinationen nach Anzahl Würfel: { code, n, subs }
(function build(a, left, code, n) {
  if (a > 6) { bySize[5 - left].push({ code, n }); return; }
  for (let k = 0; k <= left; k++) build(a + 1, left - k, code + k * POW[a], [...n, k]);
})(1, 5, 0, [0]);
for (const d of bySize[5]) {
  let l = [0];
  for (let a = 1; a <= 6; a++) l = l.flatMap(c => Array.from({ length: d.n[a] + 1 }, (_, k) => c + k * POW[a]));
  d.subs = l;
}

/* Was ein Feld im Schnitt noch bringt, wenn man es offen lässt */
const WORTH = {
  klassisch: { 1: 2.1, 2: 5.3, 3: 8.6, 4: 12.2, 5: 15.7, 6: 19.2, drei: 21.7, vier: 13.1, full: 22.6, klein: 29.5, gross: 32.7, fuenf: 16.9, chance: 22 },
  nordisch: { 1: 2.1, 2: 5.3, 3: 8.6, 4: 12.2, 5: 15.7, 6: 19.2, paar: 10.2, paare: 16, drei: 13.5, vier: 9, klein: 7, gross: 10, full: 17, fuenf: 16, chance: 22.5 }
};

/* Wert jedes fertigen Wurfs, wenn man ihn bestmöglich einträgt */
function finals(s, p, level) {
  const nordic = s.opts.variant === 'nordisch', fields = open(s, p), worth = WORTH[s.opts.variant];
  const need = BONUS_FROM - upperSum(s, p), upper = fields.filter(f => UPPER.includes(f)), possible = need > 0 && upper.reduce((t, f) => t + 5 * f, 0) >= need;
  const value = (f, n) => {
    const pts = pointsFor(f, n, nordic);
    if (level !== 'hard') return pts;
    let v = pts - worth[f];
    if (possible && UPPER.includes(f)) v += pts >= need ? bonusOf(s.opts) * .6 : (n[f] - 3) * f * .35; // drei pro Zahl reichen für den Bonus
    if (s.opts.extra && s.sheets[p].fuenf === 50 && n.includes(5)) v += 50;
    return v;
  };
  return { value, best: n => fields.reduce((b, f) => { const v = value(f, n); return v > b.v ? { f, v } : b; }, { f: null, v: -1e9 }) };
}

/* Erwartungswert jeder behaltenen Auswahl, wenn danach noch left Würfe folgen (der nächste eingeschlossen) */
function expect(best, left) {
  const E = new Float64Array(46656);
  let F = bySize[5].map(d => best(d.n).v);
  for (let r = 0; r < left; r++) {
    if (r) F = bySize[5].map(d => d.subs.reduce((m, c) => Math.max(m, E[c]), -1e9));
    bySize[5].forEach((d, i) => { E[d.code] = F[i]; });
    for (let k = 4; k >= 0; k--) for (const d of bySize[k]) { let t = 0; for (let a = 1; a <= 6; a++) t += E[d.code + POW[a]]; E[d.code] = t / 6; }
  }
  return E;
}

export default {
  act(s, p, level, { rand = Math.random } = {}) {
    if (!s.dice) return { type: 'roll', keep: 0 };
    const n = countsOf(s.dice);
    if (level === 'easy') { // leicht: sammelt die häufigste Zahl und trägt nach Gefühl ein
      const face = n.indexOf(Math.max(...n)), keep = s.dice.reduce((m, a, i) => a === face ? m | 1 << i : m, 0);
      if (s.left && keep < 31 && rand() < .85) return { type: 'roll', keep };
      const l = open(s, p).map(f => [score(s, f) + rand() * 8, f]).sort((a, b) => b[0] - a[0]);
      return { type: 'score', field: l[0][1] };
    }
    const f = finals(s, p, level), take = f.best(n);
    if (s.left) {
      const E = expect(f.best, s.left);
      let keep = 31, v = take.v;
      for (let m = 0; m < 31; m++) { const e = E[s.dice.reduce((c, a, i) => m >> i & 1 ? c + POW[a] : c, 0)]; if (e > v + 1e-9) { v = e; keep = m; } }
      if (keep < 31) return { type: 'roll', keep };
    }
    return { type: 'score', field: take.f };
  }
};
