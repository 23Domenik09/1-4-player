/* Sternhalma – Bot: verkürzt den Weg aller Steine ins Ziel. Die schwere Stufe plant den eigenen Folgezug mit ein. */
import { movesOf, goalOf, zone, finished, CELLS, DEPTH } from './rules.js';
import { pick } from '../../core/search.js';

const dist = (a, b) => Math.max(...CELLS[a].map((x, i) => Math.abs(x - CELLS[b][i])));

/* Restweg aller Steine (kleiner ist besser) */
function cost(s, p, goal, cells) {
  const free = cells.filter(c => s.board[c] !== p).sort((a, b) => DEPTH[goal][b] - DEPTH[goal][a]);
  const out = [];
  s.board.forEach((x, c) => { if (x === p && !cells.includes(c)) out.push(c); });
  let sum = 0;
  out.forEach(c => {
    const d = Math.min(...free.map(f => dist(c, f))), [x, y, z] = CELLS[c], side = [y - z, z - x, x - y][goal % 3];
    sum += d * 2 + d * d * .12 + Math.abs(side) * .1; // Nachzügler und weite Umwege zählen stärker
  });
  for (const c of cells) if (s.board[c] === p) sum -= (DEPTH[goal][c] - 5) * .4; // im Ziel nach hinten aufrücken
  return finished(s, p) ? -1000 : sum;
}

export default {
  act(s, p, level, { rand = Math.random } = {}) {
    const goal = goalOf(s.n, p), cells = zone(s, goal), all = movesOf(s, p), act = m => ({ type: 'move', from: m.from, to: m.to });
    if (level === 'easy' && rand() < .3) return act(pick(all, rand));
    const after = m => { const board = s.board.slice(); board[m.from] = null; board[m.to] = p; return { ...s, board }; };
    const rate = (st, m) => cost(st, p, goal, cells) + rand() * (level === 'easy' ? 4 : level === 'normal' ? 1.2 : .2);
    let best = all.map(m => { const st = after(m); return { m, st, v: rate(st, m) }; }).sort((a, b) => a.v - b.v);
    if (level === 'hard') {
      const look = best.slice(0, 12).filter(x => x.v > -900);
      if (look.length === Math.min(12, best.length)) best = look.map(x => {
        let low = Infinity;
        for (const m of movesOf(x.st, p)) { const b = x.st.board; b[m.from] = null; b[m.to] = p; low = Math.min(low, cost(x.st, p, goal, cells)); b[m.to] = null; b[m.from] = p; }
        return { m: x.m, v: x.v * .5 + low };
      }).sort((a, b) => a.v - b.v);
    }
    return act(best[0].m);
  }
};
