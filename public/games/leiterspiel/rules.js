/* Leiterspiel – Spielregeln. Position 0 = Start neben dem Brett, 100 = Ziel. */
import { makeRules, event, rollDie, placesByScore } from '../../core/rules-kit.js';

/* Verbindungen [von, nach]: aufwärts = Leiter, abwärts = Schlange */
export const LINKS = {
  ruhig: [[4, 25], [13, 46], [20, 38], [33, 49], [42, 63], [50, 69], [62, 81], [74, 92], [27, 5], [40, 3], [43, 18], [54, 31], [66, 45], [76, 58], [89, 53], [99, 41]],
  wild: [[6, 35], [17, 39], [24, 56], [47, 72], [61, 83], [32, 10], [37, 2], [48, 12], [52, 29], [59, 21], [68, 34], [79, 43], [87, 55], [93, 70], [97, 64]]
};

/* Zug mit Wurf d: mid = Feld nach dem Ziehen, to = Feld nach Leiter oder Schlange */
export function step(opts, from, d) {
  let mid = from + d;
  if (mid > 100) mid = opts.goal === 'bounce' ? 200 - mid : opts.goal === 'wait' ? from : 100;
  const link = mid === from ? null : LINKS[opts.board].find(l => l[0] === mid);
  return { mid, to: link ? link[1] : mid };
}

export default makeRules({
  setup(s) { s.pos = Array(s.n).fill(0); s.done = []; },
  legal: () => [{ type: 'roll' }],
  actions: {
    roll(s, p) {
      const d = rollDie(s), from = s.pos[p], { mid, to } = step(s.opts, from, d);
      s.pos[p] = to;
      event(s, { k: 'roll', p, d, from, mid, to });
      if (to === 100) {
        s.done.push(p);
        if (!s.opts.playOut || s.n - s.done.length < 2) { s.phase = 'end'; return; }
      } else if (d === 6 && s.opts.again) return;
      do s.cur = (s.cur + 1) % s.n; while (s.done.includes(s.cur));
    }
  },
  places: s => placesByScore(s.pos.map((x, p) => { const i = s.done.indexOf(p); return i >= 0 ? 1000 - i : x; }))
});
