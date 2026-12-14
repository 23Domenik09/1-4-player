/* Tic-Tac-Toe – Bot: Minimax. Klassisch spielt «schwer» fehlerfrei, bei Ultimate sucht er so tief wie erlaubt. */
import { bestMove, pick } from '../../core/search.js';
import { LINES, movesOf, advance } from './rules.js';

const VALUE = [3, 2, 3, 2, 4, 2, 3, 2, 3]; // Ecken, Seiten, Mitte
/* Offene Reihen aus Sicht von p: zwei gleiche zählen viel mehr als eines */
function lines(c, o, p) {
  let sum = 0;
  for (const l of LINES) {
    let me = 0, foe = 0;
    for (const i of l) { const x = c[o + i]; if (x === p) me++; else if (x !== null) foe += x === -1 ? 9 : 1; }
    if (!foe && me) sum += me === 2 ? 5 : 1; else if (!me && foe && foe < 9) sum -= foe === 2 ? 5 : 1;
  }
  return sum;
}

const game = {
  moves(s) {
    const l = movesOf(s);
    return l.sort((a, b) => VALUE[b % 9] - VALUE[a % 9]);
  },
  play(s, c) { const n = { ...s, cells: s.cells.slice(), small: s.small && s.small.slice() }; advance(n, c); return n; },
  score(s, p) {
    if (!s.small) return lines(s.cells, 0, p);
    let sum = lines(s.small, 0, p) * 25 + (s.next === null ? (s.cur === p ? 8 : -8) : 0);
    for (let b = 0; b < 9; b++) { const w = s.small[b]; sum += w === null ? lines(s.cells, b * 9, p) * VALUE[b] / 3 : w === -1 ? 0 : (w === p ? 12 : -12) * VALUE[b]; }
    return sum;
  }
};

export default {
  act(v, p, level, { rand = Math.random, online = false } = {}) {
    const place = c => ({ type: 'place', c }), s = { cells: v.cells, small: v.small, next: v.next, last: null, line: null, cur: p, over: false, winner: null }, l = movesOf(s);
    if (level === 'easy' && rand() < .55) return place(pick(l, rand));
    if (level === 'hard' && !v.small) {
      if (l.length === 9) return place(pick([0, 2, 4, 6, 8], rand)); // leeres Brett: kurz gehalten
      return place(bestMove(game, s, { depth: 9, noise: .5, rand }));
    }
    if (v.small) return place(bestMove(game, s, level === 'hard' ? { depth: 14, nodes: online ? 900 : 25000, noise: 1, rand } : { depth: level === 'normal' ? 2 : 1, noise: level === 'normal' ? 12 : 25, rand }));
    return place(bestMove(game, s, { depth: level === 'normal' ? 2 : 1, noise: 3, rand }));
  }
};
