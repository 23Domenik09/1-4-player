/* Jass (Schieber) – Spielregeln. Karte = Farbe * 9 + Wert.
   Farben: 0 Rosen/Herz, 1 Schellen/Ecken, 2 Schilten/Schaufel, 3 Eicheln/Kreuz. Werte: 0 = Sechs … 4 = Zehn (Banner), Under, Ober, König, 8 = Ass.
   Trumpf: 0–3 Farbe, 4 Obenabe, 5 Undenufe. Team = Platz % 2. */
import { makeRules, fail, event, rnd, placesByScore } from '../../core/rules-kit.js';

export const OBEN = 4, UNDEN = 5, NINE = 3, UNDER = 5, OBER = 6, KING = 7;
const START_CARD = 10; // Schellen/Ecken 7
export const suitOf = c => Math.floor(c / 9), rankOf = c => c % 9;
const PLAIN = [0, 0, 0, 0, 10, 2, 3, 4, 11], TRUMP = [0, 0, 0, 14, 10, 20, 3, 4, 11], HIGH = [0, 0, 8, 0, 10, 2, 3, 4, 11], LOW = [11, 0, 8, 0, 10, 2, 3, 4, 0];
const TRUMP_ORDER = [0, 1, 2, 7, 3, 8, 4, 5, 6];

export const points = (c, t) => (t === OBEN ? HIGH : t === UNDEN ? LOW : suitOf(c) === t ? TRUMP : PLAIN)[rankOf(c)];
/* Stärke im Stich; -1 = kann nicht stechen */
export const strength = (c, t, lead) => suitOf(c) === t ? 100 + TRUMP_ORDER[rankOf(c)] : suitOf(c) !== lead ? -1 : t === UNDEN ? 8 - rankOf(c) : rankOf(c);
/* Index der stechenden Karte */
export function best(trick, t) { const lead = suitOf(trick[0]); let w = 0; for (let i = 1; i < trick.length; i++) if (strength(trick[i], t, lead) > strength(trick[w], t, lead)) w = i; return w; }

export function allowed(hand, trick, t) {
  if (!trick.length) return hand;
  const lead = suitOf(trick[0]), follow = hand.filter(c => suitOf(c) === lead);
  if (lead === t) return !follow.length || (follow.length === 1 && rankOf(follow[0]) === UNDER) ? hand : follow;
  if (hand.every(c => suitOf(c) === t)) return hand;
  const high = Math.max(-1, ...trick.filter(c => suitOf(c) === t).map(c => strength(c, t, lead)));
  return hand.filter(c => suitOf(c) === t ? strength(c, t, lead) > high : !follow.length || suitOf(c) === lead);
}
export const factor = (o, t) => !o.multi ? 1 : t >= OBEN ? 3 : (o.deck === 'schweiz' ? t === 1 || t === 2 : t >= 2) ? 2 : 1;

/* ---------- Weisen ---------- */
const FOUR = { [NINE]: 150, 4: 100, [UNDER]: 200, [OBER]: 100, [KING]: 100, 8: 100 };
const runPoints = n => n < 3 ? 0 : n === 3 ? 20 : (n - 3) * 50;
function runs(cards) {
  const out = [], l = [...cards].sort((a, b) => a - b);
  for (let i = 0; i < l.length;) { let k = i + 1; while (k < l.length && l[k] === l[k - 1] + 1 && suitOf(l[k]) === suitOf(l[i])) k++; if (k - i >= 3) out.push({ kind: 'blatt', points: runPoints(k - i), cards: l.slice(i, k) }); i = k; }
  return out;
}
/* Beste Weise einer Hand; jede Karte zählt nur einmal */
export function weisOf(hand) {
  const fours = Object.keys(FOUR).map(Number).filter(r => [0, 1, 2, 3].every(f => hand.includes(f * 9 + r)));
  let top = { sum: 0, list: [] };
  for (let m = 0; m < 1 << fours.length; m++) {
    const use = fours.filter((_, i) => m >> i & 1);
    const list = [...use.map(r => ({ kind: 'vier', points: FOUR[r], cards: [0, 1, 2, 3].map(f => f * 9 + r) })), ...runs(hand.filter(c => !use.includes(rankOf(c))))];
    const sum = list.reduce((a, w) => a + w.points, 0);
    if (sum > top.sum) top = { sum, list };
  }
  return top.list;
}
/* Rang eines Weises: Punkte, Länge, höchste Karte (bei Undenufe die tiefste), Trumpf */
const weisRank = (w, t) => { const c = t === UNDEN ? w.cards[0] : w.cards.at(-1), r = rankOf(c); return w.points * 1000 + w.cards.length * 100 + (t === UNDEN ? 8 - r : r) * 2 + (w.kind === 'blatt' && suitOf(c) === t ? 1 : 0); };

/* ---------- Ablauf ---------- */
function deal(s) {
  const d = Array.from({ length: 36 }, (_, i) => i);
  for (let i = 35; i > 0; i--) { const k = Math.floor(rnd(s) * (i + 1)); [d[i], d[k]] = [d[k], d[i]]; }
  s.hands = [0, 1, 2, 3].map(p => d.slice(p * 9, p * 9 + 9).sort((a, b) => a - b));
  s.caller = s.deal ? (s.caller + 1) % 4 : s.hands.findIndex(h => h.includes(START_CARD));
  s.deal++; s.stage = 'trump'; s.trump = null; s.pushed = false; s.trick = []; s.tricks = []; s.round = [0, 0];
  s.cur = s.lead = s.caller;
}
/* Punkte schreiben; Rückgabe true, wenn die Partie damit gewonnen ist */
function add(s, team, pts) {
  s.round[team] += pts; s.scores[team] += pts * factor(s.opts, s.trump);
  if (s.opts.target && s.scores[team] >= s.opts.target) { s.phase = 'end'; s.winner = team; return true; }
  return false;
}
const playedBy = (s, p, c) => s.tricks.some(t => t.cards[(p - t.lead + 4) % 4] === c);

function writeWeis(s, trick) {
  const all = [0, 1, 2, 3].flatMap(k => { const p = (trick.lead + k) % 4; return weisOf([...s.hands[p], trick.cards[k]]).map(w => ({ p, ...w })); });
  if (!all.length) return false;
  const top = all.reduce((a, b) => weisRank(b, s.trump) > weisRank(a, s.trump) ? b : a), list = all.filter(w => w.p % 2 === top.p % 2), pts = list.reduce((a, w) => a + w.points, 0);
  s.weis = { team: top.p % 2, pts, list };
  event(s, { k: 'weis', ...s.weis });
  return add(s, top.p % 2, pts);
}

export default makeRules({
  setup(s) { s.scores = [0, 0]; s.deal = 0; s.last = null; s.weis = null; s.done = null; s.winner = null; s.pause = 0; deal(s); },
  legal(s, p) {
    if (s.stage === 'trump') return [0, 1, 2, 3, 4, 5].map(t => ({ type: 'trump', t })).concat(s.pushed ? [] : [{ type: 'push' }]);
    return allowed(s.hands[p], s.trick, s.trump).map(c => ({ type: 'play', c }));
  },
  actions: {
    push(s, p) {
      if (s.stage !== 'trump') fail('Der Trumpf ist schon bestimmt.');
      if (s.pushed) fail('Dein Partner hat schon geschoben, du musst wählen.');
      s.pushed = true; s.cur = (p + 2) % 4; s.pause = 0;
      event(s, { k: 'push', p });
    },
    trump(s, p, { t }) {
      if (s.stage !== 'trump') fail('Der Trumpf ist schon bestimmt.');
      if (![0, 1, 2, 3, 4, 5].includes(t)) fail('Diesen Trumpf gibt es nicht.');
      s.trump = t; s.stage = 'play'; s.cur = s.caller; s.weis = null; s.pause = 400;
      event(s, { k: 'trump', p, t });
    },
    play(s, p, { c }) {
      if (s.stage !== 'play') fail('Zuerst muss der Trumpf bestimmt werden.');
      if (!s.hands[p].includes(c)) fail('Diese Karte hast du nicht.');
      if (!allowed(s.hands[p], s.trick, s.trump).includes(c)) fail('Du musst die Farbe angeben oder höher stechen.');
      s.hands[p] = s.hands[p].filter(x => x !== c); s.trick.push(c); s.pause = 0;
      event(s, { k: 'play', p, c });
      const r = rankOf(c), other = r === KING ? c - 1 : c + 1;
      if (s.opts.weis && suitOf(c) === s.trump && (r === KING || r === OBER) && playedBy(s, p, other)) { event(s, { k: 'stoeck', p }); if (add(s, p % 2, 20)) return; }
      if (s.trick.length < 4) { s.cur = (p + 1) % 4; return; }

      const t = { lead: s.lead, cards: s.trick, by: (s.lead + best(s.trick, s.trump)) % 4 }, final = !s.hands[p].length, team = t.by % 2;
      t.pts = t.cards.reduce((a, x) => a + points(x, s.trump), final ? 5 : 0);
      s.last = t; s.trick = []; s.lead = s.cur = t.by; s.pause = 1100;
      if (s.opts.weis && !s.tricks.length && writeWeis(s, t)) return;
      s.tricks.push(t);
      event(s, { k: 'trick', p: t.by, pts: t.pts });
      if (add(s, team, t.pts)) return;
      if (!final) return;
      const match = s.tricks.every(x => x.by % 2 === team);
      if (match && add(s, team, 100)) return;
      s.done = { round: s.round, trump: s.trump, factor: factor(s.opts, s.trump), match };
      event(s, { k: 'round', ...s.done });
      if (!s.opts.target) { s.phase = 'end'; return; }
      s.pause = 2500; deal(s);
    }
  },
  places(s) {
    const order = s.winner !== null ? [[s.winner], [1 - s.winner]] : placesByScore(s.scores);
    return order.map(g => [0, 1, 2, 3].filter(p => g.includes(p % 2)));
  },
  mask(v, p) { if (v.phase !== 'end') v.hands = v.hands.map((h, q) => q === p ? h : h.map(() => null)); }
});
