/* Paare finden – Spielregeln. cards[c] = Motiv 0–23, owner[c] = wer das Paar gefunden hat.
   seen[c] = [Motiv, Zeitpunkt]: schon einmal gezeigte Karten; daran «erinnern» sich die Bots. */
import { makeRules, fail, event, rnd, placesByScore } from '../../core/rules-kit.js';

export const MOTIFS = 24;
const shuffle = (s, l) => { for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(rnd(s) * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
const free = (s, c) => s.owner[c] === null && !s.up.includes(c);

export default makeRules({
  setup(s) {
    const motifs = shuffle(s, Array.from({ length: MOTIFS }, (_, i) => i)).slice(0, s.opts.pairs);
    s.cards = shuffle(s, [...motifs, ...motifs]);
    s.owner = s.cards.map(() => null); s.up = []; s.seen = {}; s.turn = 0;
    s.scores = Array(s.n).fill(0);
  },
  legal: s => s.owner.map((_, c) => c).filter(c => free(s, c)).map(c => ({ type: 'flip', c })),
  actions: {
    flip(s, p, a) {
      if (!Number.isInteger(a.c) || a.c < 0 || a.c >= s.cards.length) fail('Diese Karte gibt es nicht.');
      if (!free(s, a.c)) fail('Diese Karte liegt schon offen.');
      s.up.push(a.c); s.seen[a.c] = [s.cards[a.c], ++s.turn]; s.pause = 0;
      if (s.up.length < 2) return event(s, { k: 'flip', p, c: a.c });
      const [x, y] = s.up, pair = s.cards[x] === s.cards[y];
      event(s, { k: pair ? 'pair' : 'miss', p, at: [x, y], m: [s.cards[x], s.cards[y]] });
      s.up = [];
      if (pair) { s.owner[x] = s.owner[y] = p; s.scores[p]++; s.pause = 500; } else s.pause = 1500;
      if (s.owner.every(o => o !== null)) s.phase = 'end';
      else if (!pair || !s.opts.again) s.cur = (p + 1) % s.n;
    }
  },
  mask(v) { v.cards = v.cards.map((m, c) => v.owner[c] !== null || v.up.includes(c) ? m : null); },
  places: s => placesByScore(s.scores)
});
