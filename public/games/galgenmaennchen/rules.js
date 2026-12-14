/* Galgenmännchen – Spielregeln.
   word = gesuchtes Wort (verdeckt), shown = aufgedeckte Buchstaben, tried = geratene Buchstaben, wrong = Fehler,
   setter = wer sich das Wort ausgedacht hat (null = aus der Wortliste), no = wievieltes Wort */
import { makeRules, fail, event, rnd, placesByScore } from '../../core/rules-kit.js';

export const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÜ';
export const SOLVE = 3, HANGED = 5, HOLD = 3200; // HOLD: so lange zeigt die Oberfläche die Lösung
/* Wortliste aus woerter.json: { Thema: [Wörter] } → [Wort, Thema] */
export let WORDS = [];
export const clean = w => typeof w === 'string' ? w.trim().replace(/ß/g, 'SS').toUpperCase() : '';

const total = s => s.opts.rounds * s.n;
function begin(s) {
  const first = (s.first + s.no) % s.n, own = s.opts.source === 'spieler';
  Object.assign(s, { word: null, topic: null, shown: [], tried: [], badWords: [], wrong: 0, setter: own ? first : null, cur: first, stage: own ? 'set' : 'guess', public: !own });
  if (own) return;
  const pool = WORDS.filter(([w]) => !s.used.includes(w)), [word, topic] = pool[Math.floor(rnd(s) * pool.length)];
  s.used.push(word); hide(s, word, topic);
}
function hide(s, word, topic) { s.word = word; s.topic = topic; s.shown = [...word].map(() => null); }
function next(s) { do s.cur = (s.cur + 1) % s.n; while (s.cur === s.setter); }

function finish(s, p) {
  if (p === null && s.setter !== null) s.scores[s.setter] += HANGED;
  event(s, { k: 'done', p, word: s.word, setter: s.setter, wrong: s.wrong, shown: s.shown, tried: s.tried });
  s.no++; s.pause = HOLD;
  if (s.no === total(s)) { s.phase = 'end'; s.shown = [...s.word]; } else begin(s);
}
function miss(s) { s.wrong++; if (s.wrong >= s.opts.lives) finish(s, null); else next(s); }

const rules = makeRules({
  load(data) { WORDS = Object.entries(data).flatMap(([topic, l]) => l.map(w => [clean(w), topic])); },
  setup(s) { s.first = s.cur; s.no = 0; s.used = []; s.scores = Array(s.n).fill(0); begin(s); },
  legal: s => s.stage === 'set' ? [] : [...LETTERS].filter(l => !s.tried.includes(l)).map(l => ({ type: 'letter', l })),
  actions: {
    set(s, p, a) {
      if (s.stage !== 'set') fail('Das Wort steht schon fest.');
      const w = clean(a.word);
      if (![...w].every(l => LETTERS.includes(l))) fail('Das Wort darf nur Buchstaben enthalten.');
      if (w.length < 3 || w.length > 16) fail('Das Wort braucht 3 bis 16 Buchstaben.');
      const known = WORDS.find(x => x[0] === w);
      hide(s, w, known ? known[1] : null);
      s.stage = 'guess'; s.public = true; s.pause = 0;
      event(s, { k: 'set', p, n: w.length });
      next(s);
    },
    letter(s, p, a) {
      if (s.stage !== 'guess') fail('Zuerst braucht es ein Wort.');
      if (typeof a.l !== 'string' || a.l.length !== 1 || !LETTERS.includes(a.l)) fail('Das ist kein Buchstabe.');
      if (s.tried.includes(a.l)) fail('Dieser Buchstabe wurde schon geraten.');
      s.tried.push(a.l); s.pause = 0;
      let n = 0; [...s.word].forEach((l, i) => { if (l === a.l) { s.shown[i] = l; n++; } });
      event(s, { k: 'letter', p, l: a.l, n });
      if (!n) return miss(s);
      s.scores[p] += n;
      if (!s.shown.includes(null)) { s.scores[p] += SOLVE; finish(s, p); }
    },
    solve(s, p, a) {
      if (s.stage !== 'guess') fail('Zuerst braucht es ein Wort.');
      const w = clean(a.word);
      if (w.length !== s.word.length || ![...w].every(l => LETTERS.includes(l))) fail(`Das Wort hat ${s.word.length} Buchstaben.`);
      s.pause = 0;
      if (w !== s.word) { s.badWords.push(w); event(s, { k: 'wrong', p, word: w }); return miss(s); }
      s.scores[p] += s.shown.filter(x => x === null).length + SOLVE;
      finish(s, p);
    }
  },
  mask(v, p) {
    delete v.used;
    if (v.phase !== 'end' && (v.setter === null || v.setter !== p)) v.word = null;
    if (!v.opts.hint) v.topic = null;
  },
  places: s => placesByScore(s.scores)
});
export default rules;
