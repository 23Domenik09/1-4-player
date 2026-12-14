/* Ärgere-dich-nicht – Spielregeln (klassisch und „Eile mit Weile“).
   Position einer Figur aus Sicht ihres Spielers:
     -1 = im Haus, 0 = Startfeld, 0 … run-1 = Laufbahn, run … last = Ziel bzw. Himmelsleiter */
import { makeRules, fail, event, rollDie, placesByScore } from '../../core/rules-kit.js';

export const BOARDS = {
  klassisch: { len: 40, quarter: 10, start: 0, run: 40, last: 43, exit: 6 },
  eile: { len: 68, quarter: 17, start: 4, run: 64, last: 71, exit: 5 }
};
export const boardOf = s => BOARDS[s.opts.variant];
/* Zu zweit sitzt man sich gegenüber */
export const quarterOf = (n, seat) => n === 2 ? seat * 2 : seat;
export function absPos(s, seat, pos) { const B = boardOf(s); return (quarterOf(s.n, seat) * B.quarter + B.start + pos) % B.len; }
export const isBench = abs => [4, 11, 16].includes(abs % 17);

/* Gegnerische Figuren auf einem Laufbahnfeld: [[Spieler, Figur], …] */
function foesAt(s, p, abs) {
  const run = boardOf(s).run, out = [];
  s.pieces.forEach((row, q) => { if (q !== p) row.forEach((pos, i) => { if (pos >= 0 && pos < run && absPos(s, q, pos) === abs) out.push([q, i]); }); });
  return out;
}

/* Wohin käme Figur i mit Wurf d? → { to, hits } oder null */
export function target(s, p, i, d) {
  const B = boardOf(s), own = s.pieces[p], pos = own[i], eile = s.opts.variant === 'eile';
  if (pos === B.last) return null;
  if (pos < 0) {
    if (d !== B.exit || (!eile && own.includes(0))) return null;
    return { to: 0, hits: foesAt(s, p, absPos(s, p, 0)) };
  }
  const to = pos + (eile && d === 6 ? 12 : d);
  if (to > B.last) return null;
  if (!eile) {
    if (own.includes(to)) return null;
    if (!s.opts.goalJump) for (let k = Math.max(pos + 1, B.run); k < to; k++) if (own.includes(k)) return null;
    return { to, hits: to < B.run ? foesAt(s, p, absPos(s, p, to)) : [] };
  }
  const hits = [];
  for (let k = pos + 1; k <= Math.min(to, B.run - 1); k++) {
    const abs = absPos(s, p, k), foes = foesAt(s, p, abs);
    if (isBench(abs)) { if (foes.some(([q], x) => foes.some(([r], y) => y > x && r === q))) return null; } // Sperre
    else if (k === to || s.opts.passHit) hits.push(...foes);
  }
  return { to, hits };
}

/* Erlaubte Figuren für den Wurf d */
export function movable(s, p, d) {
  const B = boardOf(s), own = s.pieces[p];
  let l = own.map((pos, i) => i).filter(i => target(s, p, i, d));
  const out = l.filter(i => own[i] < 0);
  if (out.length) return out; // Herauskommen ist Pflicht
  if (s.opts.variant === 'klassisch' && own.includes(-1)) { const st = l.filter(i => own[i] === 0); if (st.length) return st; } // Startfeld räumen
  if (s.opts.mustHit) { const h = l.filter(i => target(s, p, i, d).hits.length); if (h.length) l = h; }
  return l;
}

const finished = (s, p) => { const B = boardOf(s); return s.pieces[p].every(x => s.opts.variant === 'eile' ? x === B.last : x >= B.run); };

function next(s) {
  do s.cur = (s.cur + 1) % s.n; while (s.done.includes(s.cur));
  s.die = null; s.tries = 0; s.sixes = 0;
}
function again(s) { s.die = null; s.tries = 0; }

export default makeRules({
  setup(s) {
    s.pieces = Array.from({ length: s.n }, () => [-1, -1, -1, -1]);
    s.die = null; s.tries = 0; s.sixes = 0; s.done = [];
  },
  legal: (s, p) => s.die === null ? [{ type: 'roll' }] : movable(s, p, s.die).map(i => ({ type: 'move', i })),
  actions: {
    roll(s, p) {
      if (s.die !== null) fail('Du hast schon gewürfelt. Wähle eine Figur.');
      const d = rollDie(s), B = boardOf(s), eile = s.opts.variant === 'eile';
      s.sixes = d === 6 ? s.sixes + 1 : 0;
      if (eile && s.sixes === 3) {
        s.pieces[p] = s.pieces[p].map(x => x < B.run ? -1 : x);
        event(s, { k: 'roll', p, d, penalty: true });
        return next(s);
      }
      const can = movable(s, p, d).length > 0;
      event(s, { k: 'roll', p, d, none: !can });
      if (can) { s.die = d; return; }
      if (d === 6) return again(s);
      s.tries++;
      const stuck = !eile && ![1, 2, 3, 4, 5].some(x => movable(s, p, x).length);
      if (!stuck || s.tries >= 3) next(s);
    },
    move(s, p, a) {
      if (s.die === null) fail('Zuerst würfeln.');
      if (!movable(s, p, s.die).includes(a.i)) fail('Diese Figur darf jetzt nicht ziehen.');
      const t = target(s, p, a.i, s.die), from = s.pieces[p][a.i], six = s.die === 6;
      s.pieces[p][a.i] = t.to;
      t.hits.forEach(([q, i]) => { s.pieces[q][i] = -1; });
      event(s, { k: 'move', p, i: a.i, from, to: t.to, hits: t.hits });
      if (finished(s, p)) {
        s.done.push(p);
        event(s, { k: 'done', p });
        if (!s.opts.playOut || s.n - s.done.length < 2) { s.phase = 'end'; return; }
        return next(s);
      }
      if (six) again(s); else next(s);
    }
  },
  places(s) {
    const score = s.pieces.map((row, p) => { const i = s.done.indexOf(p); return i >= 0 ? 10000 - i : row.reduce((a, b) => a + b + 1, 0); });
    return placesByScore(score);
  }
});
