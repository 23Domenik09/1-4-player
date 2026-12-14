/* Regeltests für Paare finden, Kästchenspiel, Tic-Tac-Toe, Galgenmännchen, Farbcode und Wissensquiz (eingebunden in all.js) */
import { sidesOf, lineCount, boxesOf } from '../public/games/kaestchenspiel/rules.js';
import { feedback } from '../public/games/farbcode/rules.js';
import { WORDS, LETTERS } from '../public/games/galgenmaennchen/rules.js';
import { QUESTIONS, PASS, HIDDEN } from '../public/games/wissensquiz/rules.js';

export function puzzleTests({ t, ok, eq, bad, make, games }) {
  /* ---------- Paare finden ---------- */
  const P = games['paare-finden'].rules, flip = (s, c) => P.apply(s, s.cur, { type: 'flip', c });
  const pairs = (n, opts) => Object.assign(make('paare-finden', n, { pairs: 8, ...opts }), { cards: [0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7] });
  t('Paare: jedes Bild genau zweimal', () => { for (const n of [8, 12, 18, 24]) { const s = make('paare-finden', 2, { pairs: n }); eq(s.cards.length, 2 * n); eq(new Set(s.cards).size, n); ok([...new Set(s.cards)].every(m => s.cards.filter(x => x === m).length === 2)); } });
  t('Paare: Paar bleibt, Fehlversuch wechselt den Spieler', () => {
    let s = flip(flip(pairs(3), 0), 1); eq([s.scores, s.owner.slice(0, 3), s.cur, s.up], [[1, 0, 0], [0, 0, null], 0, []]); bad(() => flip(s, 0), 'gefundene Karte');
    s = flip(s, 2); bad(() => flip(s, 2), 'zweimal dieselbe'); bad(() => flip(s, 16)); s = flip(s, 4); eq([s.cur, s.up, s.evs.at(-1).k], [1, [], 'miss']);
    eq(flip(flip(pairs(2, { again: false }), 0), 1).cur, 1);
  });
  t('Paare: verdeckte Karten sind nicht in der Spielersicht', () => {
    const s = flip(pairs(2), 2), v = P.view(s, 1); eq(v.cards.filter(x => x !== null), [1]); ok(v.rs === undefined); let e = pairs(2); for (let c = 0; c < 16; c++) e = flip(e, c); eq(P.result(e), { places: [[0], [1]] });
  });

  /* ---------- Kästchenspiel ---------- */
  const K = games.kaestchenspiel.rules, line = (s, e) => K.apply(s, s.cur, { type: 'line', e });
  t('Kästchen: Linien und Kästchen passen zusammen', () => { for (const w of [4, 5, 8]) { const B = boxesOf(w); eq([lineCount(w), B.length], [2 * w * (w + 1), 2 * w * (w + 1)]); ok(B.every(l => l.length === 1 || l.length === 2)); eq(B.flat().length, 4 * w * w); } eq(sidesOf(4, 5), [5, 9, 26, 27]); });
  t('Kästchen: schliessen, nochmals dran, doppelt', () => {
    let s = make('kaestchenspiel', 2, { size: 4 }); const [a, b, c, d] = sidesOf(4, 0); for (const e of [a, b, c]) s = line(s, e); eq(s.cur, 1); bad(() => line(s, a)); bad(() => line(s, 40)); s = line(s, d); eq([s.boxes[0], s.scores, s.cur], [1, [0, 1], 1]);
    let z = make('kaestchenspiel', 3, { size: 4 }); const x = sidesOf(4, 0), y = sidesOf(4, 1); for (const e of [...x.slice(0, 3), y[0], y[1], y[3]]) z = line(z, e); const p = z.cur; z = line(z, x[3]); eq([z.scores[p], z.cur], [2, p]);
  });
  t('Kästchen: schwerer Bot lässt zwei Kästchen liegen, um die lange Reihe zu bekommen', () => {
    /* Zwei senkrechte Gänge der Breite 1 und Länge 4, der Rest ist schon verteilt; der erste Gang ist offen */
    let s = make('kaestchenspiel', 2, { size: 4 }); const open = new Set([0, 1, 2, 3].flatMap(y => [y * 4, y * 4 + 4, y * 4 + 2, y * 4 + 6])); // waagrechte Linien der Spalten 0 und 2
    s.lines = s.lines.map((_, e) => open.has(e) && e < 20 ? null : 0); s.lines[0] = 0; s.lines[16] = 0; s.lines[2] = 0; s.lines[18] = 0;
    s.sides = s.boxes.map((_, b) => sidesOf(4, b).filter(e => s.lines[e] !== null).length); s.boxes = s.sides.map(k => k === 4 ? 0 : null); s.scores = [0, 0]; s.left = s.lines.filter(x => x === null).length; s.cur = 0;
    eq([s.left, s.boxes.filter(x => x === null).length], [6, 8]); while (s.phase !== 'end') s = K.apply(s, s.cur, games.kaestchenspiel.bot.act(K.view(s, s.cur), s.cur, s.cur === 0 ? 'hard' : 'normal', { rand: () => .5 }));
    ok(s.scores[0] > s.scores[1], 'schwer verliert das Endspiel: ' + s.scores);
  });

  /* ---------- Tic-Tac-Toe ---------- */
  const X = games['tic-tac-toe'].rules, put = (s, ...l) => l.reduce((x, c) => X.apply(x, x.cur, { type: 'place', c }), s), ttt = games['tic-tac-toe'].bot;
  t('Tic-Tac-Toe: Sieg, Unentschieden, ungültig', () => {
    const s = make('tic-tac-toe', 2); eq(X.result(put(s, 0, 3, 1, 4, 2)), { places: [[0], [1]] }); eq(X.result(put(s, 8, 2, 0, 4, 1, 6)), { places: [[1], [0]] }); eq(X.result(put(s, 0, 1, 2, 4, 3, 5, 7, 6, 8)), { places: [[0, 1]] });
    bad(() => put(s, 0, 0)); bad(() => put(s, 9)); bad(() => X.apply(s, 1, { type: 'place', c: 0 }));
  });
  t('Tic-Tac-Toe: schwerer Bot verliert nie', () => {
    let seed = 3; const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    for (let i = 0; i < 60; i++) { let s = X.create(2, { variant: 'klein' }, i + 1, i); const me = i % 2; while (s.phase !== 'end') { const l = X.legal(s, s.cur); s = X.apply(s, s.cur, s.cur === me ? ttt.act(X.view(s, me), me, 'hard', { rand }) : l[Math.floor(rand() * l.length)]); } ok(s.winner !== 1 - me, 'verloren'); }
  });
  t('Ultimate: Feld bestimmt das nächste Brett', () => {
    const s = make('tic-tac-toe', 2, { variant: 'ultimate' }), a = put(s, 4); eq([a.next, X.legal(a, 1).length], [4, 9]); bad(() => put(a, 0)); const b = put(a, 36); eq(b.next, 0);
    const z = { ...s, small: [0, ...Array(8).fill(null)] }; eq([put(z, 9).next, X.legal(put(z, 9), 1).length], [null, 71]);
  });
  t('Ultimate: kleines und grosses Brett gewinnen', () => {
    const s = make('tic-tac-toe', 2, { variant: 'ultimate' }); s.cells[18] = s.cells[19] = 0; s.small = [0, 0, null, 1, 1, null, null, null, null]; s.next = 2; const e = put(s, 20); eq([e.small[2], e.line, X.result(e)], [0, [0, 1, 2], { places: [[0], [1]] }]);
    const d = make('tic-tac-toe', 2, { variant: 'ultimate' }); d.small = [0, 1, 0, 0, 1, 1, 1, 0, null]; d.next = 8; for (const [i, x] of [0, 1, 0, 0, 1, 1, 1, 0].entries()) d.cells[72 + i] = x; const u = put(d, 80); eq([u.small[8], X.result(u)], [-1, { places: [[0, 1]] }], 'alles voll');
  });

  /* ---------- Farbcode ---------- */
  const F = games.farbcode.rules, code = (s, p, c) => F.apply(s, p, { type: s.stage === 'set' ? 'set' : 'guess', code: c });
  t('Farbcode: Hinweise', () => {
    const f = (a, b) => { const r = feedback(a, b); return [r.hit, r.near]; };
    eq([f([0, 1, 2, 3], [0, 1, 2, 3]), f([0, 1, 2, 3], [3, 2, 1, 0]), f([0, 0, 1, 1], [0, 1, 0, 2]), f([0, 1, 2, 3], [4, 4, 4, 4]), f([0, 1, 1, 2], [1, 1, 3, 1])], [[4, 0], [0, 4], [1, 2], [0, 0], [1, 1]]);
  });
  t('Farbcode: festlegen, raten, letzter Versuch', () => {
    let s = make('farbcode', 2); eq(F.actors(s), [0, 1]); bad(() => code(s, 0, [0, 1, 2])); bad(() => code(s, 0, [0, 1, 2, 6])); bad(() => F.apply(s, 0, { type: 'guess', code: [0, 1, 2, 3] })); bad(() => code(make('farbcode', 2, { repeat: false }), 0, [1, 1, 2, 3]));
    s = code(s, 1, [4, 4, 5, 5]); bad(() => code(s, 1, [0, 0, 0, 0])); ok(!s.public); s = code(s, 0, [0, 1, 2, 3]); ok(s.public);
    const a = code(s, 0, [4, 4, 5, 5]); eq([a.phase, a.cur], ['play', 1], 'der andere darf noch'); eq(F.result(code(a, 1, [0, 0, 0, 0])), { places: [[0], [1]] }); eq(F.result(code(a, 1, [0, 1, 2, 3])), { places: [[0, 1]] });
    eq(F.result(code(code(s, 0, [0, 0, 0, 0]), 1, [0, 1, 2, 3])), { places: [[1], [0]] });
  });
  t('Farbcode: Code bleibt verdeckt', () => { let s = code(code(make('farbcode', 2), 0, [0, 1, 2, 3]), 1, [4, 4, 5, 5]); eq([F.view(s, 0).codes, F.view(s, 1).codes, F.view(s, null).codes], [[[0, 1, 2, 3], null], [null, [4, 4, 5, 5]], [null, null]]); });
  t('Farbcode: Bots knacken jeden Code', () => {
    let seed = 11; const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647, bot = games.farbcode.bot;
    for (const lv of ['normal', 'hard']) for (let i = 0; i < 8; i++) {
      const s = make('farbcode', 2, { pos: 4, colors: 6 }); s.stage = 'guess'; const c = bot.act({ ...s, stage: 'set' }, 1, 'hard', { rand }).code; s.guesses = [[], []];
      for (let k = 0; ; k++) { ok(k < 10, lv + ' braucht zu viele Versuche'); const g = bot.act(s, 0, lv, { rand }).code, r = feedback(c, g); s.guesses[0].push({ g, ...r }); if (r.hit === 4) break; }
    }
  });

  /* ---------- Galgenmännchen ---------- */
  const G = games.galgenmaennchen.rules, g = (s, l) => G.apply(s, s.cur, { type: 'letter', l }), solve = (s, word) => G.apply(s, s.cur, { type: 'solve', word });
  const hang = (word, n, opts, o) => Object.assign(make('galgenmaennchen', n, { rounds: 1, ...opts }), { word, shown: [...word].map(() => null) }, o);
  t('Galgenmännchen: Wortliste ist gültig', () => { ok(WORDS.length > 300); eq(new Set(WORDS.map(w => w[0])).size, WORDS.length, 'doppelte Wörter'); const wrong = WORDS.filter(([w]) => w.length < 3 || w.length > 16 || ![...w].every(l => LETTERS.includes(l))); eq(wrong, []); });
  t('Galgenmännchen: Treffer, Fehler, lösen', () => {
    let s = hang('BANANE', 3); s = g(s, 'N'); eq([s.scores, s.cur, s.shown], [[2, 0, 0], 0, [null, null, 'N', null, 'N', null]]); bad(() => g(s, 'N')); bad(() => g(s, 'n')); bad(() => g(s, '?')); s = g(s, 'X'); eq([s.cur, s.wrong], [1, 1]);
    bad(() => solve(s, 'ABC')); const f = solve(s, 'BANALE'); eq([f.wrong, f.cur, f.badWords], [2, 2, ['BANALE']]); const e = solve(s, 'banane'); eq([e.scores, e.no, e.evs.at(-1).word], [[2, 7, 0], 1, 'BANANE']); ok(e.word !== 'BANANE' && e.cur === 1);
    let z = hang('OTTO', 2); z = g(g(z, 'O'), 'T'); eq(z.scores, [7, 0], 'fertig mit Buchstaben');
  });
  t('Galgenmännchen: verloren, Wort ausgedacht', () => {
    let s = hang('ABC', 2, { lives: 6 }); for (const l of 'XYZQWV') s = g(s, l); eq([s.no, s.scores, s.evs.at(-1).p], [1, [0, 0], null]);
    let o = make('galgenmaennchen', 3, { source: 'spieler', lives: 6, rounds: 1 }); eq([o.stage, o.public, G.actors(o)], ['set', false, [0]]); const set = word => G.apply(o, 0, { type: 'set', word }); for (const w of ['AB', 'zwei worte', 'a1b', '', null, 'x'.repeat(17)]) bad(() => set(w), String(w)); eq(set('Strasse').word, 'STRASSE'); eq(set('Straße').word, 'STRASSE');
    o = set('Hund'); eq([o.cur, o.public, G.view(o, 1).word, G.view(o, 0).word], [1, true, null, 'HUND']); for (const l of 'XYZQWV') { ok(o.cur !== 0, 'Setzer rät mit'); o = g(o, l); } eq([o.scores, o.setter, o.stage, o.public], [[5, 0, 0], 1, 'set', false]);
  });
  t('Galgenmännchen: Wort bleibt verdeckt', () => { const s = make('galgenmaennchen', 2), v = G.view(s, 0); ok(!JSON.stringify(v).includes(s.word) && v.used === undefined && v.topic); eq(G.view(make('galgenmaennchen', 2, { hint: false }), 0).topic, null); });

  /* ---------- Wissensquiz ---------- */
  const Q = games.wissensquiz.rules, quiz = (n, opts) => make('wissensquiz', n, { count: 5, ...opts }), right = s => s.list[s.i].r, ans = (s, p, i) => Q.apply(s, p, { type: 'answer', i }), other = s => (right(s) + 1) % 4;
  t('Wissensquiz: Fragen sind vollständig', () => { ok(QUESTIONS.length > 100); eq(new Set(QUESTIONS.map(q => q.f)).size, QUESTIONS.length, 'doppelte Fragen'); for (const q of QUESTIONS) ok([1, 2, 3].includes(q.s) && q.a.length === 4 && new Set(q.a).size === 4 && q.a.every(a => typeof a === 'string' && a), q.f); });
  t('Wissensquiz: alle antworten', () => {
    const s = quiz(2), pts = s.list[0].s, a = ans(s, 1, right(s)); eq([a.i, a.scores, Q.actors(a)], [0, [0, pts], [0]]); bad(() => ans(a, 1, 0), 'zweimal'); eq([Q.view(a, 0).scores, Q.view(a, 0).picks[1]], [[0, 0], HIDDEN], 'Antwort bleibt geheim');
    const b = ans(a, 0, other(a)); eq([b.i, b.scores, b.evs.at(-1).k, b.picks], [1, [0, pts], 'reveal', [null, null]]); const c = Q.apply(Q.apply(s, 0, { type: 'pass' }), 1, { type: 'pass' }); eq([c.i, c.evs.at(-1).picks], [1, [PASS, PASS]]);
  });
  t('Wissensquiz: Buzzer', () => {
    const s = quiz(3, { mode: 'buzzer' }), pts = s.list[0].s; bad(() => ans(s, 0, 0), 'ohne Buzzer'); const b = Q.apply(s, 2, { type: 'buzz' }); eq(Q.actors(b), [2]); bad(() => Q.apply(b, 0, { type: 'buzz' })); eq(ans(b, 2, right(b)).scores, [0, 0, pts]);
    const f = ans(b, 2, other(b)); eq([f.scores, f.i, Q.actors(f).sort()], [[0, 0, -1], 0, [0, 1]]); const c = Q.apply(f, 0, { type: 'buzz' }); bad(() => ans(c, 0, other(s)), 'falsche Antwort nochmals'); eq(Q.apply(Q.apply(f, 0, { type: 'pass' }), 1, { type: 'pass' }).i, 1);
  });
  t('Wissensquiz: reihum gleich viele Fragen, Lösung bleibt verdeckt', () => {
    let s = quiz(3, { mode: 'reihum' }); eq(s.total, 15); const turns = [0, 0, 0]; while (s.phase !== 'end') { const v = Q.view(s, s.cur); ok(v.list === undefined && v.q.r === undefined); turns[s.cur]++; s = ans(s, s.cur, right(s)); } eq(turns, [5, 5, 5]);
  });
}
