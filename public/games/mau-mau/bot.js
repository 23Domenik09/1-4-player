/* Mau-Mau – Bot: kennt nur die eigene Hand, die Ablage, die Kartenzahlen und wer bei welcher Farbe passen musste.
   leicht: spielt zufällig · mittel: Faustregeln · schwer: verteilt die unbekannten Karten oft neu und spielt die Runde zu Ende */
import { playable, suitOf, rankOf, value, handValue, SEVEN, EIGHT, NINE, JACK, ACE } from './rules.js';
import { pick } from '../../core/search.js';

const count = h => { const n = [0, 0, 0, 0]; for (const c of h) if (rankOf(c) !== JACK) n[suitOf(c)]++; return n; };
const wishFor = (hand, rand) => { const n = count(hand); let w = 0, max = -1; for (let i = 0; i < 4; i++) { const v = n[i] + rand() * .5; if (v > max) { max = v; w = i; } } return w; };
/* Faustregel: hohe Karten loswerden, Farben mit vielen eigenen Karten spielen, Buben aufheben */
function choose(l, hand, rand) {
  const n = count(hand); let top = l[0], max = -1e9;
  for (const c of l) { const v = value(c) * .3 + n[suitOf(c)] + rand() - (rankOf(c) === JACK ? (hand.length <= 2 ? -6 : 12) : 0); if (v > max) { max = v; top = c; } }
  return top;
}

/* Unbekannte Karten zufällig verteilen; wer bei einer Farbe passen musste, bekommt sie möglichst nicht */
function sample(s, p, rand) {
  const known = new Set([...s.hands[p], ...s.pile]), rest = [];
  for (let c = 0; c < 52; c++) if ((s.opts.deck === 52 || rankOf(c) >= SEVEN) && !known.has(c)) rest.push(c);
  for (let i = rest.length - 1; i > 0; i--) { const k = Math.floor(rand() * (i + 1)); [rest[i], rest[k]] = [rest[k], rest[i]]; }
  const hands = s.hands.map((h, q) => {
    if (q === p) return h.slice();
    const out = [], no = s.lacks[q];
    for (let i = rest.length - 1; i >= 0 && out.length < h.length; i--) if (no === null || suitOf(rest[i]) !== no) out.push(...rest.splice(i, 1));
    while (out.length < h.length) out.push(rest.pop());
    return out;
  });
  return { hands, stock: rest, pile: s.pile.slice(), wish: s.wish, pen: s.pen, dir: s.dir, cur: p, drew: s.drew, idle: 0 };
}
function take(g, p, k, rand) {
  for (; k > 0; k--) {
    if (!g.stock.length) { g.stock = g.pile.splice(0, g.pile.length - 1); for (let i = g.stock.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [g.stock[i], g.stock[j]] = [g.stock[j], g.stock[i]]; } }
    if (!g.stock.length) return;
    g.hands[p].push(g.stock.pop());
  }
}
const options = (g, o) => playable({ hands: g.hands, pile: g.pile, wish: g.wish, pen: g.pen, opts: o }, g.cur);
/* Einen Zug ausführen: c = Karte oder null (ziehen bzw. passen) */
function move(g, o, n, c, wish, rand) {
  const p = g.cur, go = k => { g.cur = (g.cur + g.dir * k + n * 2) % n; g.drew = false; };
  if (c === null) {
    if (g.pen) { take(g, p, g.pen, rand); g.pen = 0; return go(1); }
    if (!g.drew) { take(g, p, 1, rand); g.drew = true; if (options(g, o).length) return; }
    g.idle++; return go(1);
  }
  g.hands[p].splice(g.hands[p].indexOf(c), 1); g.pile.push(c); g.wish = rankOf(c) === JACK ? wish : null; g.idle = 0;
  const r = rankOf(c);
  if (r === SEVEN) g.pen += 2;
  if (r === NINE && o.reverse && n > 2) g.dir = -g.dir;
  if (r === ACE && o.again) { g.drew = false; return; }
  go(r === EIGHT ? 2 : 1);
}
/* Runde zu Ende spielen; Wert für Spieler p: Sieg zählt, dazu die Punkte auf den Händen */
function playOut(g, o, n, p, rand) {
  for (let k = 0; k < 120; k++) {
    const w = g.hands.findIndex(h => !h.length);
    if (w >= 0) return (w === p ? 1 : 0) + (w === p ? g.hands.reduce((t, h) => t + handValue(h), 0) : -handValue(g.hands[p])) * (o.target ? .012 : .002);
    if (g.idle > n) break;
    const l = options(g, o), c = l.length ? choose(l, g.hands[g.cur], rand) : null;
    move(g, o, n, c, c !== null && rankOf(c) === JACK ? wishFor(g.hands[g.cur], rand) : null, rand);
  }
  return 0;
}

export default {
  act(s, p, level, { rand = Math.random, online = false } = {}) {
    const hand = s.hands[p], l = playable(s, p), draw = { type: s.drew ? 'pass' : 'draw' };
    if (!l.length) return draw;
    const asks = c => rankOf(c) === JACK && hand.length > 1;
    const play = (c, wish) => ({ type: 'play', c, wish: asks(c) ? wish : null, mau: s.opts.mau && hand.length === 2 && (level !== 'easy' || rand() < .7) });
    if (level === 'easy') return play(pick(l, rand), Math.floor(rand() * 4));
    if (level === 'normal') { const c = choose(l, hand, rand); return play(c, wishFor(hand.filter(x => x !== c), rand)); }

    const tries = [...l.flatMap(c => asks(c) ? [0, 1, 2, 3].map(w => [c, w]) : [[c, null]]), [null, null]], sum = tries.map(() => 0);
    if (hand.length === 1) return play(l[0], null);
    for (let k = 0, n = online ? 100 : 400; k < n; k++) {
      const base = sample(s, p, rand);
      tries.forEach(([c, w], i) => {
        const g = { ...base, hands: base.hands.map(h => h.slice()), stock: base.stock.slice(), pile: base.pile.slice() };
        move(g, s.opts, s.n, c, w, rand);
        sum[i] += playOut(g, s.opts, s.n, p, rand);
      });
    }
    const [c, w] = tries[sum.indexOf(Math.max(...sum))];
    return c === null ? draw : play(c, w);
  }
};
