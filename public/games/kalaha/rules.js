/* Kalaha – Spielregeln. pits: 0–5 Mulden und 6 Speicher von Spieler 0, 7–12 und 13 von Spieler 1. */
import { makeRules, fail, event, placesByScore } from '../../core/rules-kit.js';

export const store = p => p * 7 + 6;
export const pitsOf = p => [0, 1, 2, 3, 4, 5].map(i => p * 7 + i);
export const movesOf = s => pitsOf(s.cur).filter(i => s.pits[i] > 0);

/* Mulde i verteilen (verändert s) */
export function advance(s, i) {
  const p = s.cur, path = []; let k = i, n = s.pits[i], caught = null;
  s.pits[i] = 0;
  while (n--) { do k = (k + 1) % 14; while (k === store(1 - p)); s.pits[k]++; path.push(k); }
  const again = k === store(p), own = k >= p * 7 && k < store(p), over = 12 - k;
  if (s.opts.capture && own && s.pits[k] === 1 && s.pits[over] > 0) {
    caught = { at: k, over, n: s.pits[over] + 1 };
    s.pits[store(p)] += caught.n; s.pits[k] = s.pits[over] = 0;
  }
  let rest = null;
  if ([0, 1].some(q => pitsOf(q).every(j => !s.pits[j]))) {
    rest = [0, 1].map(q => pitsOf(q).reduce((a, j) => { const x = s.pits[j]; s.pits[j] = 0; return a + x; }, 0));
    rest.forEach((x, q) => { s.pits[store(q)] += x; });
    s.over = true;
    const d = s.pits[6] - s.pits[13]; s.winner = d === 0 ? null : d > 0 ? 0 : 1;
  } else if (!again) s.cur = 1 - p;
  return { path, caught, again: again && !s.over, rest };
}

export default makeRules({
  setup(s) {
    s.pits = Array.from({ length: 14 }, (_, i) => i % 7 === 6 ? 0 : s.opts.seeds);
    s.over = false; s.winner = null;
  },
  legal: s => movesOf(s).map(i => ({ type: 'sow', i })),
  actions: {
    sow(s, p, a) {
      if (!movesOf(s).includes(a.i)) fail('Wähle eine eigene Mulde mit Kugeln.');
      const before = s.pits.slice(), r = advance(s, a.i);
      event(s, { k: 'sow', p, i: a.i, before, ...r });
      if (s.over) s.phase = 'end';
    }
  },
  places: s => placesByScore([s.pits[6], s.pits[13]])
});
