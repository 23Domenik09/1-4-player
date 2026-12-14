/* Dame – Spielregeln. Feld = Zeile * Grösse + Spalte, Zeile 0 ist oben.
   Figuren: 0/1 = Stein von Spieler 0/1, 2/3 = Dame von Spieler 0/1. Spieler 0 zieht nach oben. */
import { makeRules, fail, event } from '../../core/rules-kit.js';

const DIAG = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
export const DRAW_AFTER = 40;
export const owner = x => x === null ? null : x & 1;
export const isKing = x => x !== null && x > 1;

/* Züge einer Figur: { from, to, hit } mit hit = geschlagenes Feld oder null */
function steps(s, from, hitsOnly) {
  const { board, size: n } = s, x = board[from], p = owner(x), king = isKing(x), far = king && s.opts.king === 'weit', ahead = p ? 1 : -1;
  const r0 = Math.floor(from / n), c0 = from % n, out = [], cell = (r, c) => r < 0 || c < 0 || r >= n || c >= n ? -1 : r * n + c;
  for (const [dr, dc] of DIAG) {
    const fwd = king || dr === ahead;
    let r = r0 + dr, c = c0 + dc, k = cell(r, c);
    while (k >= 0 && board[k] === null) {
      if (fwd && !hitsOnly) out.push({ from, to: k, hit: null });
      if (!far) { k = -1; break; }
      r += dr; c += dc; k = cell(r, c);
    }
    if (k < 0 || owner(board[k]) === p || !(fwd || s.opts.backHit)) continue;
    for (let q = cell(r += dr, c += dc); q >= 0 && board[q] === null; q = cell(r += dr, c += dc)) { out.push({ from, to: q, hit: k }); if (!far) break; }
  }
  return out;
}

/* Alle erlaubten Züge von s.cur; in einer Schlagfolge nur mit der Figur s.chain */
export function movesOf(s) {
  if (s.chain !== null) return steps(s, s.chain, true);
  const all = s.board.flatMap((x, c) => owner(x) === s.cur ? steps(s, c, false) : []), hits = all.filter(m => m.hit !== null);
  return s.opts.mustHit && hits.length ? hits : [...hits, ...all.filter(m => m.hit === null)];
}

export function endTurn(s) {
  s.chain = null; s.cur = 1 - s.cur;
  if (!movesOf(s).length) { s.over = true; s.winner = 1 - s.cur; } else if (s.quiet >= DRAW_AFTER * 2) s.over = true;
}

/* Zug ausführen (verändert s) */
export function advance(s, { from, to, hit }) {
  const x = s.board[from], row = Math.floor(to / s.size), crown = !isKing(x) && row === (owner(x) ? s.size - 1 : 0);
  s.board[from] = null; s.board[to] = crown ? x + 2 : x;
  if (hit !== null) s.board[hit] = null;
  s.quiet = hit !== null || !isKing(x) ? 0 : s.quiet + 1;
  if (hit !== null && !crown && steps(s, to, true).length) s.chain = to; else endTurn(s);
  return crown;
}

const action = m => ({ type: 'move', from: m.from, to: m.to });

export default makeRules({
  setup(s) {
    const n = s.size = s.opts.size, rows = n / 2 - 1;
    s.board = Array.from({ length: n * n }, (_, i) => { const r = Math.floor(i / n); return (r + i % n) % 2 === 0 ? null : r < rows ? 1 : r >= n - rows ? 0 : null; });
    s.chain = null; s.quiet = 0; s.over = false; s.winner = null; s.last = null;
  },
  legal(s) { const l = movesOf(s).map(action); return s.chain !== null && !s.opts.mustHit ? [...l, { type: 'stop' }] : l; },
  actions: {
    move(s, p, a) {
      const all = movesOf(s), m = all.find(x => x.from === a.from && x.to === a.to);
      if (!m) fail(all.some(x => x.hit !== null) && s.opts.mustHit ? 'Du musst schlagen.' : 'Dieser Zug geht nicht.');
      const crown = advance(s, m);
      s.last = [m.from, m.to];
      event(s, { k: 'move', p, from: m.from, to: m.to, hit: m.hit, crown });
      if (s.over) s.phase = 'end';
    },
    stop(s) {
      if (s.chain === null || s.opts.mustHit) fail('Du kannst den Zug jetzt nicht beenden.');
      endTurn(s);
      if (s.over) s.phase = 'end';
    }
  },
  places: s => s.winner === null ? [[0, 1]] : [[s.winner], [1 - s.winner]]
});
