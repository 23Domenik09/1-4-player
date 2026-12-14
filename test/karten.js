/* Regeltests für Würfel-Fünfer, Mau-Mau und Jass (eingebunden in all.js) */
import { pointsFor, countsOf, total } from '../public/games/wuerfel-fuenfer/rules.js';
import * as jass from '../public/games/jass/rules.js';

export function cardTests({ t, ok, eq, bad, make, games }) {
  /* ---------- Würfel-Fünfer ---------- */
  const W = games['wuerfel-fuenfer'].rules, pts = (f, dice, nordic) => pointsFor(f, countsOf(dice), nordic);
  t('Würfel-Fünfer: klassische Wertung', () => {
    eq([pts('3', [3, 3, 1, 3, 6]), pts('1', [2, 3, 4, 5, 6]), pts('chance', [1, 2, 3, 4, 6])], [9, 0, 16]);
    eq([pts('drei', [4, 4, 4, 1, 2]), pts('drei', [4, 4, 3, 1, 2]), pts('vier', [4, 4, 4, 4, 2]), pts('vier', [4, 4, 4, 1, 2])], [15, 0, 18, 0]);
    eq([pts('full', [2, 2, 5, 5, 5]), pts('full', [2, 2, 5, 5, 4]), pts('full', [5, 5, 5, 5, 4])], [25, 0, 0]);
    eq([pts('klein', [1, 2, 3, 4, 4]), pts('klein', [2, 3, 4, 5, 2]), pts('klein', [3, 4, 5, 6, 1]), pts('klein', [1, 2, 3, 5, 6])], [30, 30, 30, 0]);
    eq([pts('gross', [5, 4, 3, 2, 1]), pts('gross', [2, 3, 4, 5, 6]), pts('gross', [1, 2, 3, 4, 6]), pts('fuenf', [6, 6, 6, 6, 6]), pts('fuenf', [6, 6, 6, 6, 5])], [40, 40, 0, 50, 0]);
  });
  t('Würfel-Fünfer: nordische Wertung', () => {
    eq([pts('paar', [2, 2, 5, 5, 1], true), pts('paare', [2, 2, 5, 5, 1], true), pts('paare', [5, 5, 5, 5, 1], true)], [10, 14, 0]);
    eq([pts('drei', [4, 4, 4, 1, 2], true), pts('vier', [4, 4, 4, 4, 2], true), pts('full', [2, 2, 5, 5, 5], true)], [12, 16, 19]);
    eq([pts('klein', [1, 2, 3, 4, 5], true), pts('klein', [2, 3, 4, 5, 6], true), pts('gross', [2, 3, 4, 5, 6], true), pts('gross', [1, 2, 3, 4, 5], true)], [15, 0, 20, 0]);
  });
  t('Würfel-Fünfer: würfeln, behalten, eintragen', () => {
    let s = make('wuerfel-fuenfer', 2); bad(() => W.apply(s, 0, { type: 'score', field: 'chance' })); bad(() => W.apply(s, 0, { type: 'roll', keep: 3 }), 'vor dem ersten Wurf'); eq(W.legal(s, 0).length, 1);
    s = W.apply(s, 0, { type: 'roll', keep: 0 }); const a = s.dice; s = W.apply(s, 0, { type: 'roll', keep: 5 }); eq([s.dice[0], s.dice[2]], [a[0], a[2]], 'behalten');
    bad(() => W.apply(s, 0, { type: 'roll', keep: 31 })); bad(() => W.apply(s, 0, { type: 'roll', keep: '1' })); s = W.apply(s, 0, { type: 'roll', keep: 0 }); bad(() => W.apply(s, 0, { type: 'roll', keep: 0 }), 'vierter Wurf');
    const sum = s.dice.reduce((x, y) => x + y); s = W.apply(s, 0, { type: 'score', field: 'chance' }); eq([s.sheets[0].chance, s.cur, s.dice, s.left], [sum, 1, null, 3]);
    s = W.apply(s, 1, { type: 'roll', keep: 0 }); bad(() => W.apply(s, 1, { type: 'score', field: 'paar' }), 'Feld der anderen Wertung'); s.cur = 0; bad(() => W.apply(s, 0, { type: 'score', field: 'chance' }), 'doppelt');
  });
  t('Würfel-Fünfer: Bonus und Zusatzpunkte', () => {
    const s = make('wuerfel-fuenfer', 2, { extra: true }); s.sheets[0] = { 6: 24, 5: 20, 4: 16, 3: 3, fuenf: 50 }; eq(total(s, 0), 148); s.sheets[0][3] = 2; eq(total(s, 0), 112);
    s.dice = [1, 1, 1, 1, 1]; const a = W.apply(s, 0, { type: 'score', field: '1' }); eq([a.extra[0], a.sheets[0][1]], [50, 5]); s.sheets[0].fuenf = 0; eq(W.apply(s, 0, { type: 'score', field: '1' }).extra[0], 0);
  });

  /* ---------- Mau-Mau ---------- */
  const M = games['mau-mau'].rules, c = (suit, r) => 'HPKC'.indexOf(suit) * 13 + ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'B', 'D', 'K', 'A'].indexOf(r);
  const mau = (hands, pile, o = {}, opts = {}) => Object.assign(make('mau-mau', hands.length, opts), { hands, pile: [pile], cur: 0 }, o);
  const play = (s, card, wish = null, m = false) => M.apply(s, s.cur, { type: 'play', c: card, wish, mau: m });
  const X = [c('C', 'A'), c('C', 'K'), c('C', 'D')]; // neutrale Hand
  t('Mau-Mau: austeilen', () => { for (const deck of [32, 52]) { const s = make('mau-mau', 4, { cards: 7, deck }); const all = [...s.hands.flat(), ...s.stock, ...s.pile]; eq([s.hands.map(h => h.length), all.length, new Set(all).size], [[7, 7, 7, 7], deck, deck]); } });
  t('Mau-Mau: Farbe oder Wert bedienen', () => {
    const s = mau([[c('H', '9'), c('P', '10'), c('P', '9'), c('K', 'D')], X], c('H', '10')); eq([...new Set(M.legal(s, 0).filter(a => a.type === 'play').map(a => a.c))], [c('H', '9'), c('P', '10')]);
    bad(() => play(s, c('P', '9'))); bad(() => play(s, c('C', 'A')), 'fremde Karte'); eq(play(s, c('P', '10')).cur, 1); bad(() => M.apply(s, 0, { type: 'pass' }), 'passen ohne ziehen');
  });
  t('Mau-Mau: Sieben, weitergeben oder ziehen', () => {
    const s = mau([[c('H', '7'), c('H', '8'), c('H', '9')], [c('P', '7'), c('H', '10'), c('K', 'D')], X], c('H', '10')), a = play(s, c('H', '7')); eq([a.pen, a.cur], [2, 1]);
    bad(() => play(a, c('H', '10'))); const b = play(a, c('P', '7')); eq([b.pen, b.cur], [4, 2]); const d = M.apply(b, 2, { type: 'draw' }); eq([d.hands[2].length, d.pen, d.cur], [7, 0, 0]);
    const n = play(mau(s.hands, c('H', '10'), {}, { stack: false }), c('H', '7')); eq(M.legal(n, 1), [{ type: 'draw' }]);
  });
  t('Mau-Mau: Acht, Neun und Ass', () => {
    const h = [[c('H', '8'), c('H', '9'), c('H', 'A')], X, X]; eq(play(mau(h, c('H', '10')), c('H', '8')).cur, 2); eq(play(mau([h[0], X], c('H', '10')), c('H', '8')).cur, 0);
    eq(play(mau(h, c('H', '10')), c('H', '9')).cur, 1); eq(play(mau(h, c('H', '10'), {}, { reverse: true }), c('H', '9')).cur, 2); eq(play(mau(h, c('H', '10')), c('H', 'A')).cur, 1); eq(play(mau(h, c('H', '10'), {}, { again: true }), c('H', 'A')).cur, 0);
  });
  t('Mau-Mau: Bube wünscht eine Farbe', () => {
    const h = [[c('P', 'B'), c('H', '9'), c('H', 'A')], [c('K', 'B'), c('K', '9'), c('P', 'A')]], s = mau(h, c('H', '10')); bad(() => play(s, c('P', 'B'))); bad(() => play(s, c('P', 'B'), 4));
    const a = play(s, c('P', 'B'), 2); eq(a.wish, 2); bad(() => play(a, c('P', 'A')), 'nicht die gewünschte Farbe'); bad(() => play(a, c('K', 'B'), 0), 'Bube auf Bube'); eq(play(a, c('K', '9')).wish, null);
    eq(play(play(mau(h, c('H', '10'), {}, { jacks: true }), c('P', 'B'), 2), c('K', 'B'), 0).wish, 0);
  });
  t('Mau-Mau: «Mau» vergessen kostet zwei Karten', () => {
    const s = mau([[c('H', '9'), c('H', 'D')], X], c('H', '10')); eq(play(s, c('H', '9')).hands[0].length, 3); eq(play(s, c('H', '9'), null, true).hands[0].length, 1); eq(play(mau(s.hands, c('H', '10'), {}, { mau: false }), c('H', '9')).hands[0].length, 1);
  });
  t('Mau-Mau: ziehen, Ablage neu mischen, Stillstand', () => {
    const s = mau([[c('H', '9')], X], c('P', '10'), { stock: [c('P', '8')] }), a = M.apply(s, 0, { type: 'draw' }); eq([a.hands[0].length, a.cur], [2, 0]); bad(() => M.apply(a, 0, { type: 'draw' })); eq(M.apply(a, 0, { type: 'pass' }).cur, 1);
    const b = M.apply(mau([[c('H', '9')], X], 0, { pile: [c('K', '8'), c('K', '9'), c('P', '10')], stock: [] }), 0, { type: 'draw' }); eq([b.pile, b.stock.length, b.cur, b.lacks[0]], [[c('P', '10')], 1, 1, 1]);
    let e = mau([[c('H', '9')], [c('H', 'D'), c('H', 'K')]], c('P', '10'), { stock: [] }); e = M.apply(M.apply(e, 0, { type: 'draw' }), 1, { type: 'draw' }); eq([e.phase, M.result(e)], ['end', { places: [[1], [0]] }]);
  });
  t('Mau-Mau: Runde gewinnen und Punkte', () => {
    const h = [[c('H', '9')], [c('P', 'B'), c('P', 'A')], [c('C', '7')]]; eq(M.result(play(mau(h, c('H', '10')), c('H', '9'))), { places: [[0], [2], [1]] });
    const a = play(mau(h, c('H', '10'), {}, { target: 100 }), c('H', '9')); eq([a.phase, a.scores, a.hands.map(x => x.length), a.cur], ['play', [38, 0, 0], [5, 5, 5], 1]);
    eq(play(mau(h, c('H', '10'), { scores: [70, 0, 0] }, { target: 100 }), c('H', '9')).phase, 'end');
  });

  /* ---------- Jass ---------- */
  const J = games.jass.rules, k = (suit, r) => 'RSLE'.indexOf(suit) * 9 + ['6', '7', '8', '9', '10', 'U', 'O', 'K', 'A'].indexOf(r), all = Array.from({ length: 36 }, (_, i) => i);
  t('Jass: Punkte und Stichwert', () => {
    for (let m = 0; m < 6; m++) eq(all.reduce((a, x) => a + jass.points(x, m), 0), 152, 'Trumpf ' + m);
    const win = (m, ...l) => jass.best(l, m); eq(win(0, k('R', 'A'), k('R', '9'), k('R', 'U'), k('E', 'A')), 2); eq(win(0, k('E', 'K'), k('E', 'A'), k('R', '6'), k('S', 'A')), 2);
    eq(win(4, k('E', 'K'), k('E', 'A'), k('R', 'A'), k('E', '6')), 1); eq(win(5, k('E', '7'), k('E', 'A'), k('R', '6'), k('E', '6')), 3);
  });
  t('Jass: Farbe angeben, stechen, untertrumpfen, Puur', () => {
    const h = [k('E', 'A'), k('E', '7'), k('R', '7'), k('R', '9'), k('S', '6')], may = (hand, trick, m) => jass.allowed(hand, trick, m);
    eq(may(h, [k('E', '6')], 0), [k('E', 'A'), k('E', '7'), k('R', '7'), k('R', '9')]); eq(may(h, [k('E', '6'), k('R', 'A')], 0), [k('E', 'A'), k('E', '7'), k('R', '9')]); eq(may(h, [k('E', '6')], 4), [k('E', 'A'), k('E', '7')]);
    eq(may(h, [k('L', '6'), k('R', 'A')], 0), [k('E', 'A'), k('E', '7'), k('R', '9'), k('S', '6')]); eq(may([k('R', '6'), k('R', '7')], [k('L', '6'), k('R', 'A')], 0), [k('R', '6'), k('R', '7')]);
    eq(may([k('R', 'U'), k('S', '6')], [k('R', '6')], 0), [k('R', 'U'), k('S', '6')]); eq(may([k('R', 'U'), k('R', '7'), k('S', '6')], [k('R', '6')], 0), [k('R', 'U'), k('R', '7')]);
  });
  t('Jass: Schellen 7 beginnt, schieben, ausspielen', () => {
    const s = make('jass', 4), p = s.cur, q = (p + 2) % 4; ok(s.hands[p].includes(10)); eq(new Set(s.hands.flat()).size, 36); bad(() => J.apply(s, p, { type: 'play', c: s.hands[p][0] })); bad(() => J.apply(s, p, { type: 'trump', t: 6 }));
    const a = J.apply(s, p, { type: 'push' }); eq(a.cur, q); bad(() => J.apply(a, q, { type: 'push' })); const b = J.apply(a, q, { type: 'trump', t: 2 }); eq([b.cur, b.stage], [p, 'play']);
  });
  t('Jass: Weise erkennen', () => {
    const w = l => jass.weisOf(l).map(x => [x.kind, x.points]);
    eq(w([k('R', '6'), k('R', '7'), k('R', '8'), k('E', 'A')]), [['blatt', 20]]); eq(w([0, 1, 2, 3, 4, 5]), [['blatt', 150]]); eq(w([k('R', 'K'), k('R', 'A'), k('S', '6')]), [], 'Folge über zwei Farben');
    eq(w([3, 12, 21, 30]), [['vier', 150]]); eq(w([5, 14, 23, 32]), [['vier', 200]]); eq(w([0, 9, 18, 27]), []);
    eq(w([4, 13, 22, 31, 5, 6]), [['vier', 100]], 'Karte zählt nur einmal'); eq(w([4, 13, 22, 31, 5, 6, 7]), [['vier', 100], ['blatt', 20]]);
  });
  /* Runde mit festen Händen; team 0 macht alle Stiche */
  const table = (opts, hands, o = {}) => Object.assign(make('jass', 4, opts), { hands, caller: 0, lead: 0, cur: 0 }, o);
  const suits = [0, 1, 2, 3].map(f => all.filter(x => jass.suitOf(x) === f));
  const run = s => { while (s.phase !== 'end' && s.deal === 1) s = J.apply(s, s.cur, J.legal(s, s.cur)[0]); return s; };
  t('Jass: Match, Faktor und Rundenende', () => {
    const s = run(J.apply(table({ target: 0, weis: false, multi: true }, suits), 0, { type: 'trump', t: 0 })); eq([s.phase, s.scores, J.result(s)], ['end', [257, 0], { places: [[0, 2], [1, 3]] }]);
    eq(run(J.apply(table({ target: 0, weis: false, multi: true }, suits), 0, { type: 'trump', t: 4 })).scores, [771, 0]);
    eq([0, 1, 2, 3, 4, 5].map(x => jass.factor({ multi: true, deck: 'schweiz' }, x)), [1, 2, 2, 1, 3, 3]); eq([0, 1, 2, 3].map(x => jass.factor({ multi: true, deck: 'franz' }, x)), [1, 1, 2, 2]);
    const n = run(J.apply(table({ weis: false }, suits), 0, { type: 'trump', t: 0 })); eq([n.phase, n.deal, n.caller, n.stage, n.scores], ['play', 2, 1, 'trump', [257, 0]]);
  });
  t('Jass: Weis nach dem ersten Stich, Stöck, sofortiger Sieg', () => {
    let s = J.apply(table({}, suits), 0, { type: 'trump', t: 0 }); for (let i = 0; i < 4; i++) s = J.apply(s, s.cur, J.legal(s, s.cur)[0]);
    eq([s.weis.team, s.weis.pts], [0, 600]); ok(s.weis.list.every(w => w.p % 2 === 0)); eq(s.scores[1], 0); const e = run(s); eq(e.scores[0], 600 + 20 + 257);
    const f = run(J.apply(table({}, suits, { scores: [400, 990] }), 0, { type: 'trump', t: 0 })); eq([f.phase, f.winner, f.hands[0].length, J.result(f).places], ['end', 0, 8, [[0, 2], [1, 3]]]);
  });
  t('Jass: Hände bleiben verdeckt, schwerer Bot nutzt sie nicht', () => {
    const s = make('jass', 4), v = J.view(s, 1); ok([0, 2, 3].every(p => v.hands[p].every(x => x === null)) && v.hands[1].length === 9);
    const p = s.cur, seq = () => { let x = 9; return () => (x = (x * 16807) % 2147483647) / 2147483647; }, act = z => games.jass.bot.act(J.view(z, p), p, 'hard', { rand: seq(), online: true });
    const z = JSON.parse(JSON.stringify(s)); [z.hands[(p + 1) % 4], z.hands[(p + 3) % 4]] = [z.hands[(p + 3) % 4], z.hands[(p + 1) % 4]]; eq(act(s), act(z));
  });
}
