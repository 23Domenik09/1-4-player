/* Dame – Bot: Minimax; Schlagfolgen werden immer zu Ende gerechnet. */
import { bestMove, pick } from '../../core/search.js';
import { movesOf, advance, owner, isKing } from './rules.js';

const game = {
  moves: movesOf,
  loud: s => { const l = movesOf(s); return l.some(m => m.hit !== null) ? l.filter(m => m.hit !== null) : []; },
  play(s, m) { const n = { ...s, board: s.board.slice() }; advance(n, m); return n; },
  score(s, p) {
    const n = s.size, worth = s.opts.king === 'weit' ? 320 : 180;
    let sum = 0;
    s.board.forEach((x, i) => {
      if (x === null) return;
      const q = owner(x), r = Math.floor(i / n), c = i % n, way = q ? r : n - 1 - r, mid = n / 2 - .5 - Math.abs(c - n / 2 + .5);
      const v = isKing(x) ? worth + mid * 3 : 100 + way * 4 + mid * 2 + (way === 0 ? 12 : 0); // Grundreihe schützen
      sum += q === p ? v : -v;
    });
    return sum;
  }
};

export default {
  act(v, p, level, { rand = Math.random, online = false } = {}) {
    const s = { size: v.size, board: v.board, cur: v.cur, chain: v.chain, quiet: v.quiet, opts: v.opts, over: false, winner: null };
    const m = level === 'easy' && rand() < .4 ? pick(movesOf(s), rand)
      : bestMove(game, s, level === 'easy' ? { depth: 1, noise: 25, rand } : level === 'normal' ? { depth: 3, noise: 10, rand } : { depth: 12, nodes: online ? 4000 : 60000, noise: 2, rand });
    return { type: 'move', from: m.from, to: m.to };
  }
};
