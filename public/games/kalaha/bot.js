/* Kalaha – Bot: Minimax über die Differenz der Speicher. */
import { bestMove, pick } from '../../core/search.js';
import { movesOf, advance, pitsOf, store } from './rules.js';

const game = {
  moves: s => movesOf(s).reverse(), // nahe am Speicher zuerst: oft ein weiterer Zug
  play(s, i) { const n = { ...s, pits: s.pits.slice() }; advance(n, i); return n; },
  score(s, p) {
    const side = q => pitsOf(q).reduce((a, i) => a + s.pits[i], 0);
    return 10 * (s.pits[store(p)] - s.pits[store(1 - p)]) + side(p) - side(1 - p);
  }
};

export default {
  act(v, p, level, { rand = Math.random, online = false } = {}) {
    const s = { pits: v.pits, cur: p, opts: v.opts, over: false, winner: null };
    if (level === 'easy' && rand() < .5) return { type: 'sow', i: pick(movesOf(s), rand) };
    return { type: 'sow', i: bestMove(game, s, level === 'easy' ? { depth: 1, noise: 10, rand } : level === 'normal' ? { depth: 3, noise: 6, rand } : { depth: 14, nodes: online ? 8000 : 150000, rand }) };
  }
};
