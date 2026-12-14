/* Domino – Spielregeln. Stein = [a, b]. Die Kette ist von links nach rechts ausgerichtet: b berührt das a des nächsten Steins. */
import { makeRules, fail, event, rnd, placesByScore } from '../../core/rules-kit.js';

export const pips = hand => hand.reduce((n, t) => n + t[0] + t[1], 0);
export const ends = s => s.chain.length ? [s.chain[0].a, s.chain.at(-1).b] : null;

/* Alle Möglichkeiten anzulegen: { i, side } */
export function playable(s, p) {
  const e = ends(s);
  if (!e) return s.hands[p].map((_, i) => ({ i, side: 'r' })).filter(m => s.must === null || m.i === s.must);
  return s.hands[p].flatMap((t, i) => [['l', e[0]], ['r', e[1]]].filter(([, x]) => t.includes(x)).map(([side]) => ({ i, side })));
}

function deal(s, starter) {
  const all = [];
  for (let a = 0; a <= 6; a++) for (let b = a; b <= 6; b++) all.push([a, b]);
  for (let i = all.length - 1; i > 0; i--) { const k = Math.floor(rnd(s) * (i + 1)); [all[i], all[k]] = [all[k], all[i]]; }
  const size = s.n === 2 ? 7 : 5;
  s.hands = Array.from({ length: s.n }, () => all.splice(0, size));
  s.stock = all; s.chain = []; s.passes = 0; s.must = null; s.round++;
  s.lacks = s.hands.map(() => []); // Zahlen, die ein Spieler beim Passen sicher nicht hatte (für alle sichtbar)
  if (starter !== null) { s.cur = starter; return; }
  let best = -1;
  s.hands.forEach((h, p) => h.forEach((t, i) => { const v = t[0] + t[1] + (t[0] === t[1] ? 100 : 0); if (v > best) { best = v; s.cur = p; s.must = i; } }));
}

function endRound(s, p, blocked) {
  const left = s.hands.map(pips), min = Math.min(...left), low = left.flatMap((x, i) => x === min ? [i] : []);
  const w = blocked ? (low.length === 1 ? low[0] : null) : p, gain = w === null ? 0 : left.reduce((a, b) => a + b, 0) - 2 * left[w];
  if (w !== null) s.scores[w] += Math.max(0, gain);
  event(s, { k: 'round', p: w, gain: Math.max(0, gain), blocked, left });
  if (!s.opts.target || (w !== null && s.scores[w] >= s.opts.target)) { s.phase = 'end'; return; }
  deal(s, w ?? (p + 1) % s.n);
}

export default makeRules({
  setup(s) { s.scores = Array(s.n).fill(0); s.round = 0; s.last = null; deal(s, null); },
  legal(s, p) {
    const l = playable(s, p);
    return l.length ? l.map(m => ({ type: 'play', i: m.i, side: m.side })) : [{ type: s.opts.draw && s.stock.length ? 'draw' : 'pass' }];
  },
  actions: {
    play(s, p, a) {
      if (!playable(s, p).some(m => m.i === a.i && m.side === a.side)) fail(s.must !== null ? 'Beginne mit deinem höchsten Stein.' : 'Dieser Stein passt hier nicht.');
      const [t] = s.hands[p].splice(a.i, 1), e = ends(s);
      if (!e) s.chain.push({ a: t[0], b: t[1], p });
      else if (a.side === 'l') s.chain.unshift({ a: t[1] === e[0] ? t[0] : t[1], b: e[0], p });
      else s.chain.push({ a: e[1], b: t[0] === e[1] ? t[1] : t[0], p });
      s.must = null; s.passes = 0; s.last = a.side;
      event(s, { k: 'play', p, t, side: a.side });
      if (!s.hands[p].length) return endRound(s, p, false);
      s.cur = (p + 1) % s.n;
    },
    draw(s, p) {
      if (playable(s, p).length) fail('Du kannst einen Stein anlegen.');
      if (!s.opts.draw || !s.stock.length) fail('Der Vorrat ist leer.');
      s.hands[p].push(s.stock.pop()); s.lacks[p] = [];
      event(s, { k: 'draw', p });
    },
    pass(s, p) {
      if (playable(s, p).length) fail('Du kannst einen Stein anlegen.');
      if (s.opts.draw && s.stock.length) fail('Ziehe zuerst vom Vorrat.');
      s.lacks[p] = [...new Set([...s.lacks[p], ...ends(s)])];
      event(s, { k: 'pass', p });
      if (++s.passes >= s.n) return endRound(s, p, true);
      s.cur = (p + 1) % s.n;
    }
  },
  places: s => placesByScore(s.opts.target ? s.scores : s.hands.map(h => -pips(h))),
  mask(v, p) {
    v.stock = v.stock.map(() => null);
    if (v.phase !== 'end') v.hands = v.hands.map((h, q) => q === p ? h : h.map(() => null));
    if (v.cur !== p) v.must = null;
  }
});
