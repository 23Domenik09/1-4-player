/* Domino – Bot: kennt nur die eigene Hand, die Kette und wer wo passen musste. */
import { playable, ends } from './rules.js';
import { pick } from '../../core/search.js';

export default {
  act(s, p, level, { rand = Math.random } = {}) {
    const l = playable(s, p);
    if (!l.length) return { type: s.opts.draw && s.stock.length ? 'draw' : 'pass' };
    const act = m => ({ type: 'play', i: m.i, side: m.side });
    if (level === 'easy') return act(pick(l, rand));
    const hand = s.hands[p], e = ends(s);
    const seen = x => s.chain.reduce((n, t) => n + (t.a === x || t.b === x), 0) + hand.filter(t => t.includes(x)).length;
    const rate = ({ i, side }) => {
      const t = hand[i], heavy = t[0] + t[1], double = t[0] === t[1];
      const rest = hand.filter((_, k) => k !== i);
      const after = !e ? t : side === 'l' ? [t[1] === e[0] ? t[0] : t[1], e[1]] : [e[0], t[0] === e[1] ? t[1] : t[0]];
      const open = [...new Set(after)], mine = rest.filter(x => x.some(y => open.includes(y))).length, normal = level === 'normal', others = normal ? 0 : open.reduce((n, x) => n + 7 - Math.min(7, seen(x)), 0);
      if (normal) return heavy * .4 + (double ? 3 : 0) + mine * 3 + rand() * 4; // mittel: schaut nur auf die eigene Hand
      let v = heavy * .6 + (double ? 4 : 0) + mine * 3 - others * 1.2 + rand();
      for (let k = 1; k < s.n; k++) if (open.every(x => s.lacks[(p + k) % s.n].includes(x))) v += 14 / k; // Gegner muss passen
      return v;
    };
    return act(l.map(m => [rate(m), m]).sort((a, b) => b[0] - a[0])[0][1]);
  }
};
