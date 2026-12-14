/* Würfel-Fünfer – Spielregeln. sheets[p] = { Feld: Punkte }, dice = fünf Augenzahlen oder null vor dem ersten Wurf. */
import { makeRules, fail, event, rollDie, placesByScore } from '../../core/rules-kit.js';

export const UPPER = ['1', '2', '3', '4', '5', '6'];
const LOWER = {
  klassisch: ['drei', 'vier', 'full', 'klein', 'gross', 'fuenf', 'chance'],
  nordisch: ['paar', 'paare', 'drei', 'vier', 'klein', 'gross', 'full', 'chance', 'fuenf']
};
export const ROLLS = 3, BONUS_FROM = 63;
export const lowerOf = o => LOWER[o.variant];
export const fieldsOf = o => [...UPPER, ...LOWER[o.variant]];
export const bonusOf = o => o.variant === 'nordisch' ? 50 : 35;

/* Punkte für ein Feld; n[a] = Anzahl Würfel mit Augenzahl a */
export function pointsFor(field, n, nordic) {
  if (field.length === 1) return n[field] * field;
  const sum = n.reduce((t, k, a) => t + k * a, 0), top = k => { for (let a = 6; a; a--) if (n[a] >= k) return a; return 0; };
  const run = (from, len) => { for (let a = from; a < from + len; a++) if (!n[a]) return false; return true; };
  switch (field) {
    case 'chance': return sum;
    case 'fuenf': return top(5) ? 50 : 0;
    case 'full': return n.includes(3) && n.includes(2) ? (nordic ? sum : 25) : 0;
    case 'drei': return nordic ? top(3) * 3 : top(3) ? sum : 0;
    case 'vier': return nordic ? top(4) * 4 : top(4) ? sum : 0;
    case 'klein': return nordic ? (run(1, 5) ? 15 : 0) : run(1, 4) || run(2, 4) || run(3, 4) ? 30 : 0;
    case 'gross': return nordic ? (run(2, 5) ? 20 : 0) : run(1, 5) || run(2, 5) ? 40 : 0;
    case 'paar': return top(2) * 2;
    case 'paare': { const l = [6, 5, 4, 3, 2, 1].filter(a => n[a] >= 2); return l.length > 1 ? (l[0] + l[1]) * 2 : 0; }
  }
}
export const countsOf = dice => dice.reduce((n, a) => { n[a]++; return n; }, [0, 0, 0, 0, 0, 0, 0]);
export const score = (s, field) => pointsFor(field, countsOf(s.dice), s.opts.variant === 'nordisch');

export const upperSum = (s, p) => UPPER.reduce((t, f) => t + (s.sheets[p][f] || 0), 0);
export const total = (s, p) => Object.values(s.sheets[p]).reduce((a, b) => a + b, 0) + (upperSum(s, p) >= BONUS_FROM ? bonusOf(s.opts) : 0) + s.extra[p];
export const open = (s, p) => fieldsOf(s.opts).filter(f => s.sheets[p][f] === undefined);

export default makeRules({
  setup(s) { s.sheets = Array.from({ length: s.n }, () => ({})); s.extra = Array(s.n).fill(0); s.dice = null; s.left = ROLLS; },
  legal(s, p) {
    const rolls = s.left === ROLLS ? [0] : s.left ? Array.from({ length: 31 }, (_, k) => k) : [];
    return [...rolls.map(keep => ({ type: 'roll', keep })), ...(s.dice ? open(s, p).map(field => ({ type: 'score', field })) : [])];
  },
  actions: {
    /* keep = Bitmaske der Würfel, die liegen bleiben */
    roll(s, p, { keep }) {
      if (!s.left) fail('Du hast schon dreimal gewürfelt.');
      if (!Number.isInteger(keep) || keep < 0 || keep > 30 || (!s.dice && keep)) fail('Diese Würfel kannst du nicht behalten.');
      s.dice = Array.from({ length: 5 }, (_, i) => keep >> i & 1 ? s.dice[i] : rollDie(s));
      s.left--;
      event(s, { k: 'roll', p, keep, dice: s.dice, left: s.left });
    },
    score(s, p, { field }) {
      if (!s.dice) fail('Würfle zuerst.');
      if (!open(s, p).includes(field)) fail('Dieses Feld ist schon ausgefüllt.');
      const pts = score(s, field), extra = s.opts.extra && s.sheets[p].fuenf === 50 && countsOf(s.dice).includes(5);
      s.sheets[p][field] = pts; if (extra) s.extra[p] += 50;
      event(s, { k: 'score', p, field, pts, extra });
      s.dice = null; s.left = ROLLS; s.cur = (p + 1) % s.n;
      if (s.sheets.every((_, q) => !open(s, q).length)) s.phase = 'end';
    }
  },
  places: s => placesByScore(s.sheets.map((_, p) => total(s, p)))
});
