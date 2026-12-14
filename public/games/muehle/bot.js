/* Mühle – Bot: Minimax über Steine, Mühlen, offene Mühlen und Beweglichkeit. */
import { bestMove, pick } from '../../core/search.js';
import { movesOf, advance, actionOf, MILLS, NEAR, onBoard } from './rules.js';

const game = {
  /* Züge in eine Linie mit eigenen oder gegnerischen Paaren zuerst */
  moves(s) {
    const l = movesOf(s); if (s.take) return l;
    const hot = new Set();
    for (const m of MILLS) { const free = m.filter(c => s.board[c] === null); if (free.length === 1 && s.board[m.find(c => c !== free[0])] === s.board[m.findLast(c => c !== free[0])]) hot.add(free[0]); }
    return l.sort((a, b) => hot.has(b.to) - hot.has(a.to));
  },
  play(s, m) { const n = { ...s, board: s.board.slice(), hand: s.hand.slice() }; advance(n, m); return n; },
  score(s, p) {
    const b = s.board;
    let v = 0;
    for (const [q, sign] of [[p, 1], [1 - p, -1]]) {
      const stones = onBoard(s, q) + s.hand[q];
      v += sign * (stones * 100 + (stones === 3 && !s.opts.fly ? -40 : 0));
      if (s.take && s.cur === q) v += sign * 90;
      b.forEach((x, c) => { if (x === q) v += sign * (NEAR[c].length * 2 + NEAR[c].filter(k => b[k] === null).length * 4); });
    }
    for (const m of MILLS) {
      let mine = 0, his = 0;
      for (const c of m) if (b[c] === p) mine++; else if (b[c] !== null) his++;
      if (!his) v += [0, 1, 16, 14][mine]; else if (!mine) v -= [0, 1, 16, 14][his];
    }
    return v;
  }
};

export default {
  act(v, p, level, { rand = Math.random, online = false } = {}) {
    const s = { board: v.board, hand: v.hand, take: v.take, quiet: v.quiet, cur: p, opts: v.opts, over: false, winner: null };
    if (level === 'easy' && rand() < .4) return actionOf(pick(movesOf(s), rand));
    return actionOf(bestMove(game, s, level === 'easy' ? { depth: 1, noise: 20, rand } : level === 'normal' ? { depth: 2, noise: 8, rand } : { depth: 10, nodes: online ? 4000 : 70000, noise: 2, rand }));
  }
};
