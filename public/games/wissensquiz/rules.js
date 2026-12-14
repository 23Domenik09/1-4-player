/* Wissensquiz – Spielregeln.
   list = gezogene Fragen mit gemischten Antworten (verdeckt), q = aktuelle Frage ohne Lösung (nur in der Spielersicht)
   picks[p] = Antwort, PASS oder null · Buzzer: out[p] = darf nicht mehr, buzz = wer gerade antworten darf, no = falsche Antworten */
import { makeRules, fail, event, rnd, placesByScore } from '../../core/rules-kit.js';

export const PASS = -1, HIDDEN = -2, HOLD = 4200; // HOLD: so lange zeigt die Oberfläche die Lösung
/* Fragen aus fragen.json: { Gebiet: [{ stufe, frage, richtig, falsch: [drei] }] } */
export let QUESTIONS = [];

const shuffle = (s, l) => { for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(rnd(s) * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
const mode = s => s.opts.mode;

function ask(s, hold) {
  const q = s.list[s.i];
  s.picks = Array(s.n).fill(null); s.out = Array(s.n).fill(false); s.buzz = null; s.no = [];
  s.order = shuffle(s, Array.from({ length: s.n }, (_, i) => i)); // in dieser Reihenfolge reagieren die Bots
  s.cur = (s.first + s.i) % s.n;
  s.pause = hold + 1500 + q.f.length * 40 + Math.floor(rnd(s) * (mode(s) === 'buzzer' ? 4000 : 1500)); // Lesezeit für Bots
}
function resolve(s) {
  const q = s.list[s.i];
  event(s, { k: 'reveal', f: q.f, g: q.g, a: q.a, r: q.r, s: q.s, picks: s.picks, no: s.no });
  s.i++;
  if (s.i === s.total) { s.phase = 'end'; s.pause = HOLD; } else ask(s, HOLD);
}

export default makeRules({
  load(data) { QUESTIONS = Object.entries(data).flatMap(([g, l]) => l.map(x => ({ g, s: x.stufe, f: x.frage, a: [x.richtig, ...x.falsch] }))); },
  setup(s) {
    const pool = QUESTIONS.filter(q => s.opts.level === 'alle' || (s.opts.level === 'leicht' ? q.s === 1 : q.s > 1));
    s.first = s.cur; s.i = 0; s.scores = Array(s.n).fill(0);
    s.total = Math.min(s.opts.count * (mode(s) === 'reihum' ? s.n : 1), pool.length);
    if (mode(s) === 'reihum') s.total -= s.total % s.n;
    s.list = shuffle(s, pool.slice()).slice(0, s.total).map(q => { const o = shuffle(s, [0, 1, 2, 3]); return { g: q.g, s: q.s, f: q.f, a: o.map(i => q.a[i]), r: o.indexOf(0) }; });
    ask(s, 0);
  },
  actors: s => mode(s) === 'reihum' ? [s.cur] : mode(s) === 'alle' ? s.order.filter(p => s.picks[p] === null) : s.buzz !== null ? [s.buzz] : s.order.filter(p => !s.out[p]),
  legal: s => mode(s) === 'buzzer' && s.buzz === null ? [{ type: 'buzz' }, { type: 'pass' }] : [...[0, 1, 2, 3].filter(i => !s.no.includes(i)).map(i => ({ type: 'answer', i })), { type: 'pass' }],
  actions: {
    buzz(s, p) {
      if (mode(s) !== 'buzzer' || s.buzz !== null) fail('Gerade darf niemand buzzern.');
      s.buzz = p; s.pause = 900;
      event(s, { k: 'buzz', p });
    },
    answer(s, p, a) {
      if (mode(s) === 'buzzer' && s.buzz !== p) fail('Zuerst musst du buzzern.');
      if (!Number.isInteger(a.i) || a.i < 0 || a.i > 3 || s.no.includes(a.i)) fail('Diese Antwort geht nicht.');
      const q = s.list[s.i], right = a.i === q.r;
      s.picks[p] = a.i; s.pause = 500;
      if (right) s.scores[p] += q.s;
      if (mode(s) !== 'buzzer') { event(s, { k: 'locked', p }); if (mode(s) === 'reihum' || !s.picks.includes(null)) resolve(s); return; }
      if (right) return resolve(s);
      s.scores[p]--; s.out[p] = true; s.buzz = null; s.no.push(a.i); s.pause = 1800;
      event(s, { k: 'wrong', p, i: a.i });
      if (!s.out.includes(false)) resolve(s);
    },
    pass(s, p) {
      s.picks[p] = PASS; s.pause = 500;
      event(s, { k: 'pass', p });
      if (mode(s) === 'buzzer') { s.out[p] = true; s.buzz = null; if (!s.out.includes(false)) resolve(s); }
      else if (mode(s) === 'reihum' || !s.picks.includes(null)) resolve(s);
    }
  },
  mask(v, p) {
    const q = v.phase === 'end' ? null : v.list[v.i];
    v.q = q && { g: q.g, s: q.s, f: q.f, a: q.a };
    delete v.list;
    /* Punkte verraten sonst, ob die Antwort der anderen richtig war */
    if (v.phase !== 'end' && v.opts.mode === 'alle') { v.scores = v.scores.map((x, i) => v.picks[i] !== null && v.picks[i] === q.r ? x - q.s : x); v.picks = v.picks.map((x, i) => x === null || i === p ? x : HIDDEN); }
  },
  places: s => placesByScore(s.scores)
});
