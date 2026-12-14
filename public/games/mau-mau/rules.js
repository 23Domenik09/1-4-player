/* Mau-Mau – Spielregeln. Karte = Farbe * 13 + Wert; Farben Herz, Pik, Karo, Kreuz; Werte 0 = Zwei … 8 = Zehn, Bube, Dame, König, 12 = Ass. */
import { makeRules, fail, event, rnd, placesByScore } from '../../core/rules-kit.js';

export const SEVEN = 5, EIGHT = 6, NINE = 7, JACK = 9, ACE = 12;
export const suitOf = c => Math.floor(c / 13), rankOf = c => c % 13;
const VALUES = [2, 3, 4, 5, 6, 7, 8, 9, 10, 20, 3, 4, 11];
export const value = c => VALUES[rankOf(c)];
export const handValue = h => h.reduce((t, c) => t + value(c), 0);
export const top = s => s.pile.at(-1);
/* Farbe, die gerade verlangt ist */
export const wanted = s => s.wish !== null ? s.wish : suitOf(top(s));

export function fits(s, c) {
  const r = rankOf(c), t = top(s);
  if (s.pen) return s.opts.stack && r === SEVEN;
  if (r === JACK) return s.opts.jacks || rankOf(t) !== JACK;
  return suitOf(c) === wanted(s) || (s.wish === null && r === rankOf(t));
}
export const playable = (s, p) => s.hands[p].filter(c => fits(s, c));

function shuffle(s, l) { for (let i = l.length - 1; i > 0; i--) { const k = Math.floor(rnd(s) * (i + 1)); [l[i], l[k]] = [l[k], l[i]]; } return l; }
/* Karten ziehen; ist der Stapel leer, wird die Ablage neu gemischt */
function take(s, p, k) {
  let got = 0;
  for (; got < k; got++) {
    if (!s.stock.length) s.stock = shuffle(s, s.pile.splice(0, s.pile.length - 1));
    if (!s.stock.length) break;
    s.hands[p].push(s.stock.pop());
  }
  s.hands[p].sort((a, b) => a - b);
  if (got) s.lacks[p] = null;
  return got;
}
function next(s, steps = 1) { s.cur = (((s.cur + s.dir * steps) % s.n) + s.n) % s.n; s.drew = false; }

function deal(s) {
  const deck = [];
  for (let c = 0; c < 52; c++) if (s.opts.deck === 52 || rankOf(c) >= SEVEN) deck.push(c);
  shuffle(s, deck);
  s.hands = Array.from({ length: s.n }, () => deck.splice(0, s.opts.cards).sort((a, b) => a - b));
  s.pile = [deck.pop()]; s.stock = deck;
  s.wish = null; s.pen = 0; s.dir = 1; s.drew = false; s.idle = 0; s.by = null;
  s.lacks = Array(s.n).fill(null); // Farbe, die ein Spieler beim Passen sicher nicht hatte (für alle sichtbar)
  s.cur = s.first; s.first = (s.first + 1) % s.n;
}
function endRound(s, p) {
  const left = s.hands.map(handValue), min = Math.min(...left), low = left.flatMap((x, i) => x === min ? [i] : []);
  const w = p !== null ? p : low.length === 1 ? low[0] : null, gain = w === null ? 0 : left.reduce((a, b) => a + b, 0) - left[w];
  if (w !== null) s.scores[w] += gain;
  event(s, { k: 'round', p: w, gain, blocked: p === null });
  if (!s.opts.target || (w !== null && s.scores[w] >= s.opts.target)) { s.phase = 'end'; return; }
  s.pause = 1500; deal(s);
}
/* Zug ohne gelegte Karte beenden */
function skipTurn(s, p) {
  event(s, { k: 'pass', p });
  if (++s.idle >= s.n) return endRound(s, null); // alle Karten sind verteilt und niemand kann legen
  next(s);
}

export default makeRules({
  setup(s) { s.scores = Array(s.n).fill(0); s.first = s.cur; s.pause = 0; deal(s); },
  legal(s, p) {
    const n = s.hands[p].length, maus = s.opts.mau && n === 2 ? [true, false] : [false];
    const l = playable(s, p).flatMap(c => (rankOf(c) === JACK && n > 1 ? [0, 1, 2, 3] : [null]).flatMap(wish => maus.map(mau => ({ type: 'play', c, wish, mau }))));
    return [...l, { type: s.drew ? 'pass' : 'draw' }];
  },
  actions: {
    play(s, p, a) {
      const hand = s.hands[p];
      if (!hand.includes(a.c) || !fits(s, a.c)) fail(s.pen ? 'Du musst ziehen' + (s.opts.stack ? ' oder eine Sieben legen.' : '.') : 'Diese Karte passt nicht.');
      const r = rankOf(a.c), choose = r === JACK && hand.length > 1, wish = choose ? a.wish : null;
      if (choose && ![0, 1, 2, 3].includes(wish)) fail('Wünsche dir eine Farbe.');
      s.hands[p] = hand.filter(c => c !== a.c); s.pile.push(a.c);
      s.wish = wish; s.by = p; s.idle = 0; s.pause = 0;
      const left = s.hands[p].length, mau = left === 1 && a.mau === true;
      event(s, { k: 'play', p, c: a.c, wish, mau });
      if (!left) return endRound(s, p);
      if (left === 1 && s.opts.mau && !mau) event(s, { k: 'forgot', p, n: take(s, p, 2) });
      if (r === SEVEN) s.pen += 2;
      if (r === NINE && s.opts.reverse && s.n > 2) s.dir = -s.dir;
      if (r === ACE && s.opts.again) { s.drew = false; return; }
      next(s, r === EIGHT ? 2 : 1);
    },
    draw(s, p) {
      if (s.drew) fail('Du hast schon gezogen.');
      s.pause = 0;
      if (s.pen) { const n = take(s, p, s.pen); s.pen = 0; s.idle = 0; event(s, { k: 'take', p, n }); return next(s); }
      const n = take(s, p, 1); if (n) s.idle = -1; // gezogen zählt nicht als Stillstand
      s.drew = true;
      event(s, { k: 'draw', p, n });
      if (!playable(s, p).length) { s.lacks[p] = wanted(s); skipTurn(s, p); }
    },
    pass(s, p) { if (!s.drew) fail('Ziehe zuerst eine Karte.'); skipTurn(s, p); }
  },
  places: s => placesByScore(s.opts.target ? s.scores : s.hands.map(h => -handValue(h))),
  mask(v, p) {
    v.stock = v.stock.map(() => null);
    if (v.phase !== 'end') v.hands = v.hands.map((h, q) => q === p ? h : h.map(() => null));
  }
});
