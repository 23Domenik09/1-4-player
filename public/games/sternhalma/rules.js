/* Sternhalma – Spielregeln. Das Brett hat 121 Felder mit drei Koordinaten (x + y + z = 0).
   Ecken im Kreis: 0 = unten (x gross), 3 = oben; gegenüber liegt immer Ecke + 3. */
import { makeRules, fail, event, placesByScore } from '../../core/rules-kit.js';

export const MAX_ROUNDS = 150;
export const CELLS = [];
for (let x = -8; x <= 8; x++) for (let y = -8; y <= 8; y++) { const z = -x - y; if (Math.min(x, y, z) >= -4 || Math.max(x, y, z) <= 4) CELLS.push([x, y, z]); }
const INDEX = new Map(CELLS.map((c, i) => [c.join(), i]));
const AXIS = [c => c[0], c => -c[1], c => c[2], c => -c[0], c => c[1], c => -c[2]];
/* Wie weit liegt ein Feld in Richtung einer Ecke? 8 = Spitze, ab 5 gehört es zur Ecke */
export const DEPTH = AXIS.map(f => CELLS.map(f));
export const DIRS = [[1, -1, 0], [1, 0, -1], [0, 1, -1], [-1, 1, 0], [-1, 0, 1], [0, -1, 1]];
export const NEXT = CELLS.map(([x, y, z]) => DIRS.map(([a, b, c]) => INDEX.get([x + a, y + b, z + c].join()) ?? -1));
const CORNER = CELLS.map((_, i) => DEPTH.findIndex(d => d[i] >= 5));

export const homeOf = (n, p) => (n === 3 ? [0, 2, 4] : n === 2 ? [0, 3] : [0, 1, 3, 4])[p];
export const goalOf = (n, p) => (homeOf(n, p) + 3) % 6;
const edge = s => s.opts.stones === 6 ? 6 : 5;
export const zone = (s, corner) => [...CELLS.keys()].filter(i => DEPTH[corner][i] >= edge(s));

/* Alle Ziele eines Steins mit Weg: [{ from, to, path }] */
export function reach(s, p, from) {
  const home = homeOf(s.n, p), goal = goalOf(s.n, p), inGoal = DEPTH[goal][from] >= edge(s), b = s.board, out = [];
  const rest = c => (CORNER[c] < 0 || CORNER[c] === home || CORNER[c] === goal) && (!inGoal || DEPTH[goal][c] >= edge(s));
  const prev = new Map([[from, null]]), queue = [from];
  for (const c of queue) NEXT[c].forEach((m, d) => {
    if (m < 0 || b[m] === null || m === from) return;
    const to = NEXT[m][d];
    if (to < 0 || b[to] !== null || prev.has(to)) return;
    prev.set(to, c); queue.push(to);
  });
  for (const to of queue.slice(1)) if (rest(to)) { const path = []; for (let c = to; c !== from; c = prev.get(c)) path.unshift(c); out.push({ from, to, path }); }
  for (const to of NEXT[from]) if (to >= 0 && b[to] === null && !prev.has(to) && rest(to)) out.push({ from, to, path: [to] });
  return out;
}
export const movesOf = (s, p) => s.board.flatMap((x, c) => x === p ? reach(s, p, c) : []);

export function finished(s, p) {
  const z = zone(s, goalOf(s.n, p)), own = z.filter(c => s.board[c] === p).length;
  return own === z.length || (own > z.length / 2 && z.every(c => s.board[c] !== null));
}
export const progress = (s, p) => s.board.reduce((a, x, c) => x === p ? a + DEPTH[goalOf(s.n, p)][c] : a, 0);

function next(s, p) {
  for (let k = 1; k <= s.n; k++) {
    const q = (p + k) % s.n;
    if (s.done.includes(q)) continue;
    if (movesOf(s, q).length) { s.cur = q; return; }
    event(s, { k: 'pass', p: q });
  }
  s.phase = 'end'; // niemand kann mehr ziehen
}

export default makeRules({
  setup(s) {
    s.board = CELLS.map(() => null); s.done = []; s.turns = 0; s.last = null;
    for (let p = 0; p < s.n; p++) zone(s, homeOf(s.n, p)).forEach(c => { s.board[c] = p; });
  },
  legal: (s, p) => movesOf(s, p).map(m => ({ type: 'move', from: m.from, to: m.to })),
  actions: {
    move(s, p, a) {
      if (s.board[a.from] !== p) fail('Das ist nicht dein Stein.');
      const m = reach(s, p, a.from).find(x => x.to === a.to);
      if (!m) fail('Dorthin kommt dieser Stein nicht.');
      s.board[m.from] = null; s.board[m.to] = p; s.last = [m.from, m.to]; s.turns++;
      event(s, { k: 'move', p, from: m.from, to: m.to, path: m.path });
      if (finished(s, p)) {
        s.done.push(p);
        event(s, { k: 'done', p });
        if (!s.opts.playOut || s.n - s.done.length < 2) { s.phase = 'end'; return; }
      }
      if (s.turns >= MAX_ROUNDS * s.n) { s.phase = 'end'; return; }
      next(s, p);
    }
  },
  places: s => placesByScore(Array.from({ length: s.n }, (_, p) => { const i = s.done.indexOf(p); return i >= 0 ? 10000 - i : progress(s, p); }))
});
