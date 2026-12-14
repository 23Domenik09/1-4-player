/* Reversi – Bot: Minimax. Ecken sind wertvoll, Felder direkt daneben gefährlich, Beweglichkeit zählt. */
import { bestMove, pick } from '../../core/search.js';
import { movesFor, advance, count } from './rules.js';

const tables = {};
function weights(n) {
  if (tables[n]) return tables[n];
  const edge = i => Math.min(i, n - 1 - i);
  return tables[n] = Array.from({ length: n * n }, (_, i) => {
    const [a, b] = [edge(Math.floor(i / n)), edge(i % n)].sort((x, y) => x - y);
    return a === 0 ? [100, -20, 10, 5][Math.min(b, 3)] : a === 1 ? (b === 1 ? -45 : -3) : 1;
  });
}

const game = {
  moves(s) { const w = weights(s.size); return movesFor(s, s.cur).sort((a, b) => w[b] - w[a]); },
  play(s, c) { const n = { ...s, board: s.board.slice() }; advance(n, c); return n; },
  score(s, p) {
    const w = weights(s.size), n = s.size;
    let sum = 0;
    s.board.forEach((x, i) => { if (x !== null) sum += x === p ? w[i] : -w[i]; });
    /* Felder neben einer besetzten Ecke sind nicht mehr gefährlich */
    for (const [c, r, k] of [[0, 1, 1], [n - 1, 1, -1], [n * n - n, -1, 1], [n * n - 1, -1, -1]]) {
      if (s.board[c] === null) continue;
      for (const q of [c + k, c + r * n, c + r * n + k]) if (s.board[q] !== null) sum += s.board[q] === p ? 5 - w[q] : w[q] - 5;
    }
    return sum + 7 * (movesFor(s, p).length - movesFor(s, 1 - p).length);
  }
};

export default {
  act(v, p, level, { rand = Math.random, online = false } = {}) {
    const s = { size: v.size, board: v.board, cur: p, over: false, winner: null }, l = movesFor(s, p);
    if (level === 'easy') { // nimmt am liebsten viele Steine – genau das ist meist schlecht
      if (rand() < .4) return { type: 'place', c: pick(l, rand) };
      const gain = c => { const n = game.play(s, c); return count(n, p) + rand(); };
      return { type: 'place', c: l.map(c => [gain(c), c]).sort((a, b) => b[0] - a[0])[0][1] };
    }
    return { type: 'place', c: bestMove(game, s, level === 'normal' ? { depth: 2, noise: 12, rand } : { depth: 12, nodes: online ? 1200 : 20000, noise: 2, rand }) };
  }
};
