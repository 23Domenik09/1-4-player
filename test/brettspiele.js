/* Regeltests für Dame, Schach, Mühle, Sternhalma, Leiterspiel, Reversi, Domino und Kalaha (Aufruf aus all.js) */
import * as chess from '../public/games/schach/rules.js';
import * as star from '../public/games/sternhalma/rules.js';
import * as mill from '../public/games/muehle/rules.js';
import * as ladder from '../public/games/leiterspiel/rules.js';
import * as domino from '../public/games/domino/rules.js';

/* Stellung in der üblichen Kurzschrift (FEN) einlesen */
export function fen(text) {
  const [rows, side, rights, ep] = text.split(' '), b = [];
  for (const ch of rows.replace(/\//g, '')) if (/\d/.test(ch)) b.push(...Array(+ch).fill(0)); else { const x = ' pnbrqk'.indexOf(ch.toLowerCase()); b.push(ch === ch.toLowerCase() ? -x : x); }
  return { b, side: side === 'w' ? 1 : -1, castle: [...'KQkq'].reduce((n, c, i) => n | (rights.includes(c) ? 1 << i : 0), 0), ep: ep === '-' ? -1 : (8 - ep[1]) * 8 + 'abcdefgh'.indexOf(ep[0]) };
}
const count = (pos, d) => { const l = chess.legalMoves(pos); if (d === 1) return l.length; return l.reduce((n, m) => { const u = chess.make(pos, m), k = count(pos, d - 1); chess.undo(pos, m, u); return n + k; }, 0); };

export function boardTests({ t, ok, eq, bad, make, games }) {
  const R = id => games[id].rules, go = (id, s, ...l) => l.reduce((x, a) => R(id).apply(x, x.cur, a), s), put = (id, n, opts, o) => Object.assign(make(id, n, opts), o);

  /* ---------- Dame ---------- */
  const dame = (opts, men, o = {}) => { const s = make('dame', 2, opts); s.board.fill(null); for (const [c, x] of Object.entries(men)) s.board[c] = x; return Object.assign(s, o); };
  const mv = (from, to) => ({ type: 'move', from, to }), tos = (s, from) => R('dame').legal(s, s.cur).filter(a => a.from === from).map(a => a.to).sort((a, b) => a - b);
  t('Dame: Aufstellung und erste Züge', () => {
    const s = make('dame', 2); eq([s.board.filter(x => x === 0).length, s.board.filter(x => x === 1).length, R('dame').legal(s, 0).length], [12, 12, 7]); eq(make('dame', 2, { size: 10 }).board.filter(x => x !== null).length, 40);
    bad(() => go('dame', s, mv(40, 32))); bad(() => go('dame', s, mv(17, 24))); eq(go('dame', s, mv(40, 33)).cur, 1);
  });
  t('Dame: Schlagzwang, Kette und Rückwärtsschlagen', () => {
    const men = { 42: 0, 33: 1, 17: 1, 44: 0, 7: 1 }; let s = dame({}, men); eq(R('dame').legal(s, 0), [mv(42, 24)]); bad(() => go('dame', s, mv(44, 35)));
    s = go('dame', s, mv(42, 24)); eq([s.chain, s.cur, s.board[33]], [24, 0, null]); bad(() => go('dame', s, { type: 'stop' })); s = go('dame', s, mv(24, 10)); eq([s.chain, s.cur, s.board[17]], [null, 1, null]);
    s = go('dame', dame({ mustHit: false }, men), mv(42, 24)); eq(R('dame').legal(s, 0).at(-1), { type: 'stop' }); eq(go('dame', s, { type: 'stop' }).cur, 1);
    eq(tos(dame({}, { 33: 0, 42: 1, 7: 1 }), 33), [24, 26]); eq(tos(dame({ backHit: true }, { 33: 0, 42: 1, 7: 1 }), 33), [51]);
  });
  t('Dame: Umwandlung, weite und kurze Dame', () => {
    const s = go('dame', dame({}, { 10: 0, 62: 1 }), mv(10, 1)); eq([s.board[1], s.cur], [2, 1]);
    eq(tos(dame({}, { 56: 2, 1: 1 }), 56), [7, 14, 21, 28, 35, 42, 49]); eq(tos(dame({ king: 'kurz' }, { 56: 2, 1: 1 }), 56), [49]);
    eq(tos(dame({}, { 56: 2, 35: 1, 1: 1 }), 56), [7, 14, 21, 28]); eq(tos(dame({}, { 56: 2, 35: 1, 28: 1 }), 56), [42, 49]);
  });
  t('Dame: Sieg ohne Steine oder Züge, Unentschieden', () => {
    eq(R('dame').result(go('dame', dame({}, { 42: 0, 33: 1 }), mv(42, 24))), { places: [[0], [1]] }); eq(R('dame').result(go('dame', dame({}, { 56: 1, 58: 0 }), mv(58, 49))), { places: [[0], [1]] });
    eq(R('dame').result(go('dame', dame({}, { 56: 2, 1: 3 }, { quiet: 79 }), mv(56, 49))), { places: [[0, 1]] });
  });

  /* ---------- Schach ---------- */
  t('Schach: Zuggenerator stimmt mit bekannten Zahlen überein', () => {
    for (const [pos, d, n] of [['rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq -', 3, 8902], ['r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq -', 3, 97862],
      ['8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - -', 4, 43238], ['r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq -', 3, 9467], ['rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ -', 3, 62379]]) eq(count(fen(pos), d), n, pos);
  });
  const sq = x => (8 - x[1]) * 8 + 'abcdefgh'.indexOf(x[0]), cm = (x, promo) => ({ type: 'move', from: sq(x.slice(0, 2)), to: sq(x.slice(2)), ...(promo ? { promo } : {}) });
  const chessAt = (text, o) => { const p = fen(text), s = make('schach', 2); return Object.assign(s, { b: p.b, castle: p.castle, ep: p.ep, cur: p.side > 0 ? s.white : 1 - s.white, check: chess.inCheck(p), seen: {} }, o); };
  t('Schach: Matt, Patt und ungültige Züge', () => {
    let s = go('schach', make('schach', 2), ...['f2f3', 'e7e5', 'g2g4', 'd8h4'].map(x => cm(x))); eq([R('schach').result(s), s.reason], [{ places: [[1], [0]] }, 'matt']);
    s = make('schach', 2); bad(() => go('schach', s, cm('e2e5'))); bad(() => go('schach', s, cm('e7e5'))); bad(() => go('schach', s, cm('e2e4', 'q')));
    s = go('schach', chessAt('7k/8/5KQ1/8/8/8/8/8 w - -'), cm('g6f7')); eq([R('schach').result(s), s.reason], [{ places: [[0, 1]] }, 'patt']);
    bad(() => go('schach', chessAt('4k3/8/8/8/8/8/4r3/4K2R w K -'), cm('e1g1')), 'Rochade im Schach');
  });
  t('Schach: Rochade, en passant, Umwandlung', () => {
    let s = go('schach', chessAt('4k3/8/8/8/8/8/8/R3K2R w KQ -'), cm('e1c1')); eq([s.b[sq('c1')], s.b[sq('d1')], s.b[sq('a1')], s.castle], [6, 4, 0, 0]);
    s = go('schach', make('schach', 2), ...['e2e4', 'a7a6', 'e4e5', 'd7d5', 'e5d6'].map(x => cm(x))); eq([s.b[sq('d5')], s.b[sq('d6')], s.evs.at(-1).gone], [0, 1, sq('d5')]);
    s = chessAt('7k/P7/8/8/8/8/8/K7 w - -'); bad(() => go('schach', s, cm('a7a8'))); eq(go('schach', s, cm('a7a8', 'n')).b[0], 2); eq(go('schach', s, cm('a7a8', 'q')).check, true);
  });
  t('Schach: Remis durch Wiederholung, 50 Züge und zu wenig Figuren', () => {
    const back = ['g1f3', 'g8f6', 'f3g1', 'f6g8'].map(x => cm(x)); let s = go('schach', make('schach', 2), ...back); eq(s.phase, 'play'); s = go('schach', s, ...back); eq([s.phase, s.reason], ['end', 'wiederholung']);
    s = go('schach', chessAt('4k3/8/8/8/8/8/8/R3K3 w - -', { half: 99 }), cm('a1a2')); eq(s.reason, 'zuege'); s = go('schach', chessAt('4k3/8/8/8/8/8/4r3/4K3 w - -'), cm('e1e2')); eq(s.reason, 'material');
    ok(chess.tooFew(fen('4k3/8/8/8/8/8/8/4KB2 w - -').b)); ok(!chess.tooFew(fen('4k3/8/8/8/8/8/4P3/4K3 w - -').b)); ok(!chess.tooFew(fen('4k3/8/8/8/8/8/8/4K1NN w - -').b));
  });
  t('Schach: Bot setzt matt und nimmt Figuren', () => {
    const act = (text, lv) => { const s = chessAt(text); return games.schach.bot.act(R('schach').view(s, s.cur), s.cur, lv, { rand: () => .5 }); };
    for (const lv of ['normal', 'hard']) { eq(act('6k1/5ppp/8/8/8/8/8/R3K3 w - -', lv), cm('a1a8'), lv); eq(act('4k3/8/8/3q4/4P3/8/8/4K3 w - -', lv), cm('e4d5'), lv); }
    eq(act('7k/8/8/8/8/8/R7/1R2K3 w - -', 'hard').from === sq('e1'), false, 'zwei Türme');
  });

  /* ---------- Mühle ---------- */
  t('Mühle: setzen, schliessen, nehmen', () => {
    const p = to => ({ type: 'place', to }); let s = go('muehle', make('muehle', 2), p(0), p(8), p(1), p(9), p(2)); eq([s.take, s.cur], [1, 0]); eq(R('muehle').legal(s, 0), [{ type: 'take', c: 8 }, { type: 'take', c: 9 }]);
    bad(() => go('muehle', s, p(5))); bad(() => go('muehle', s, { type: 'take', c: 0 })); s = go('muehle', s, { type: 'take', c: 8 }); eq([s.cur, s.board[8], s.hand], [1, null, [6, 7]]); bad(() => go('muehle', s, p(0))); bad(() => go('muehle', s, { type: 'move', from: 9, to: 8 }));
  });
  const mills = (a, b, o) => { const s = put('muehle', 2, o && o.opts, { hand: [0, 0] }); a.forEach(c => { s.board[c] = 0; }); b.forEach(c => { s.board[c] = 1; }); return Object.assign(s, { ...o, opts: s.opts }); };
  t('Mühle: ziehen, springen, geschützte Steine', () => {
    let s = mills([0, 2, 4, 14], [8, 9, 10, 20]); eq(R('muehle').legal(s, 0).filter(a => a.from === 0).map(a => a.to), [1, 7]); s = mills([0, 1, 11], [8, 9, 10, 20]); eq(R('muehle').legal(s, 0).filter(a => a.from === 11).length, 17); eq(R('muehle').legal(mills([0, 1, 11], [8, 9, 10, 20], { opts: { fly: false } }), 0).filter(a => a.from === 11).length, 3);
    s = go('muehle', s, { type: 'move', from: 11, to: 2 }); eq(R('muehle').legal(s, 0), [{ type: 'take', c: 20 }]); s = go('muehle', mills([0, 1, 11], [8, 9, 10]), { type: 'move', from: 11, to: 2 }); eq(R('muehle').legal(s, 0).length, 3);
    eq(R('muehle').result(go('muehle', s, { type: 'take', c: 8 })), { places: [[0], [1]] }); eq(mill.MILLS.length, 16); ok(mill.NEAR.every((l, c) => l.every(k => mill.NEAR[k].includes(c))));
  });
  t('Mühle: eingesperrt verliert, 50 Züge ohne Schlagen sind unentschieden', () => {
    const s = mills([1, 7, 9, 12], [0, 2, 8, 10]); s.board[3] = 0; s.board[11] = 0; s.board[15] = 0; s.board[12] = 0; // Schwarz: 2 und 10, 0, 8 eingeschlossen
    s.board[4] = 0; s.board[3] = null; const e = go('muehle', s, { type: 'move', from: 4, to: 3 }); eq(R('muehle').result(e), { places: [[0], [1]] });
    eq(R('muehle').result(go('muehle', mills([0, 2, 4, 14], [8, 9, 10, 20], { quiet: 99 }), { type: 'move', from: 0, to: 1 })).places, [[0, 1]]);
  });

  /* ---------- Sternhalma ---------- */
  t('Sternhalma: Brett und Startstellungen', () => {
    eq(star.CELLS.length, 121); for (let k = 0; k < 6; k++) eq(star.DEPTH[k].filter(x => x >= 5).length, 10);
    for (const n of [2, 3, 4]) { const s = make('sternhalma', n); eq(s.board.filter(x => x !== null).length, n * 10); for (let p = 0; p < n; p++) ok(R('sternhalma').legal({ ...s, cur: p }, p).length >= 14); }
    ok(star.NEXT.every((l, c) => l.every((m, d) => m < 0 || star.NEXT[m][5 - d] === c || star.NEXT[m].includes(c)))); eq(make('sternhalma', 2, { stones: 6 }).board.filter(x => x !== null).length, 12);
  });
  t('Sternhalma: Sprungkette, Ziel nicht verlassen, Ende', () => {
    const id = (x, y) => star.CELLS.findIndex(c => c[0] === x && c[1] === y), s = make('sternhalma', 2); s.board.fill(null);
    s.board[id(4, -2)] = 0; s.board[id(3, -2)] = 1; s.board[id(1, -2)] = 1; const r = star.reach(s, 0, id(4, -2)); eq(r.find(m => m.to === id(0, -2)).path, [id(2, -2), id(0, -2)]);
    const e = go('sternhalma', s, { type: 'move', from: id(4, -2), to: id(0, -2) }); eq([e.board[id(3, -2)], e.cur], [1, 1]); bad(() => go('sternhalma', s, { type: 'move', from: id(4, -2), to: id(1, -1) }));
    s.board.fill(null); const goal = star.zone(s, star.goalOf(2, 0)); s.board[goal[0]] = 0; ok(star.reach(s, 0, goal[0]).every(m => goal.includes(m.to)));
    goal.forEach(c => { s.board[c] = 0; }); const gate = goal.find(c => star.DEPTH[3][c] === 5), out = star.NEXT[gate].find(c => !goal.includes(c)); s.board[gate] = null; s.board[out] = 0; s.board[id(0, 0)] = 1;
    eq(R('sternhalma').result(go('sternhalma', s, { type: 'move', from: out, to: gate })), { places: [[0], [1]] });
  });

  /* ---------- Leiterspiel ---------- */
  t('Leiterspiel: Leitern, Schlangen und Ziel', () => {
    const o = { board: 'ruhig', goal: 'bounce' }; eq(ladder.step(o, 1, 3), { mid: 4, to: 25 }); eq(ladder.step(o, 24, 3), { mid: 27, to: 5 }); eq(ladder.step(o, 98, 5), { mid: 97, to: 97 }); eq(ladder.step(o, 98, 3), { mid: 99, to: 41 }); eq(ladder.step(o, 96, 4).to, 100);
    eq(ladder.step({ ...o, goal: 'wait' }, 98, 5).to, 98); eq(ladder.step({ ...o, goal: 'free' }, 98, 5).to, 100);
    for (const l of Object.values(ladder.LINKS)) { const all = l.flat(); eq(new Set(all).size, all.length, 'doppelte Felder'); ok(all.every(x => x > 1 && x < 100)); }
    for (let seed = 1; seed < 30; seed++) { const s = R('leiterspiel').apply(make('leiterspiel', 3, {}, seed), 0, { type: 'roll' }); eq(s.cur, s.evs[0].d === 6 ? 0 : 1); }
  });

  /* ---------- Reversi ---------- */
  t('Reversi: umdrehen, ungültige Felder, aussetzen, Ende', () => {
    const s = make('reversi', 2); eq(R('reversi').legal(s, 0).map(a => a.c), [19, 26, 37, 44]); const a = go('reversi', s, { type: 'place', c: 19 }); eq([a.board[27], a.cur], [0, 1]); bad(() => go('reversi', s, { type: 'place', c: 0 })); bad(() => go('reversi', s, { type: 'place', c: 27 }));
    const b = put('reversi', 2, {}); b.board.fill(null); b.board[0] = 0; b.board[1] = 1; b.board[8] = 1; b.board[17] = 1; let e = go('reversi', b, { type: 'place', c: 2 }); eq([e.cur, e.evs.at(-1).pass, e.phase], [0, true, 'play']); e = go('reversi', e, { type: 'place', c: 16 }); eq(R('reversi').result({ ...e, phase: 'end' }).places, [[0], [1]]);
  });

  /* ---------- Domino ---------- */
  t('Domino: austeilen, höchster Doppelstein beginnt, verdeckte Hände', () => {
    for (const n of [2, 3, 4]) { const s = make('domino', n), all = [...s.hands.flat(), ...s.stock]; eq([all.length, new Set(all.map(String)).size, s.hands[0].length], [28, 28, n === 2 ? 7 : 5]); eq(R('domino').legal(s, s.cur).length, 1); const v = R('domino').view(s, 0); ok([...v.hands[1], ...v.stock].every(x => x === null)); eq(v.hands[0], s.hands[0]); ok(R('domino').view(s, null).hands.flat().every(x => x === null)); }
  });
  const dom = (hands, chain, o, opts) => put('domino', hands.length, opts, { hands, chain: chain.map(([a, b]) => ({ a, b, p: 0 })), stock: [], must: null, cur: 0, ...o });
  t('Domino: anlegen und ausrichten, ziehen, passen', () => {
    const s = dom([[[1, 2], [3, 3], [0, 0]], [[5, 5], [6, 6]]], [[2, 4], [4, 3]]); eq(R('domino').legal(s, 0), [{ type: 'play', i: 0, side: 'l' }, { type: 'play', i: 1, side: 'r' }]); const a = go('domino', s, { type: 'play', i: 0, side: 'l' }); eq(domino.ends(a), [1, 3]); ok(a.chain.every((t, i) => !i || a.chain[i - 1].b === t.a));
    bad(() => go('domino', s, { type: 'play', i: 0, side: 'r' })); bad(() => go('domino', s, { type: 'draw' })); bad(() => go('domino', s, { type: 'pass' })); eq(R('domino').legal(a, 1), [{ type: 'pass' }]);
    const d = { ...a, stock: [[1, 6]] }; eq(R('domino').legal(d, 1), [{ type: 'draw' }]); bad(() => go('domino', d, { type: 'pass' })); const e = go('domino', d, { type: 'draw' }); eq([e.hands[1].length, e.cur, e.stock.length], [3, 1, 0]); ok(!JSON.stringify(e.evs.at(-1)).includes('6'), 'gezogener Stein verraten');
  });
  t('Domino: Rundenende, Blockade und Punkte', () => {
    let s = go('domino', dom([[[1, 2]], [[5, 5], [6, 6]]], [[2, 4]]), { type: 'play', i: 0, side: 'l' }); eq(R('domino').result(s), { places: [[0], [1]] }); s = go('domino', dom([[[1, 2]], [[5, 5], [6, 6]]], [[2, 4]], {}, { target: 50 }), { type: 'play', i: 0, side: 'l' }); eq([s.scores, s.phase, s.round, s.cur], [[22, 0], 'play', 2, 0]);
    s = go('domino', dom([[[1, 1]], [[5, 5], [6, 6]]], [[2, 4]]), { type: 'pass' }, { type: 'pass' }); eq([s.phase, s.scores], ['end', [20, 0]]); eq(R('domino').result(go('domino', dom([[[1, 1]], [[0, 0], [2, 0]].slice(1)], [[3, 4]]), { type: 'pass' }, { type: 'pass' })), { places: [[0, 1]] });
  });

  /* ---------- Kalaha ---------- */
  t('Kalaha: verteilen, nochmals, fangen, Ende', () => {
    const sow = i => ({ type: 'sow', i }), K = pits => put('kalaha', 2, {}, { pits }); let s = go('kalaha', make('kalaha', 2), sow(2)); eq([s.pits, s.cur], [[4, 4, 0, 5, 5, 5, 1, 4, 4, 4, 4, 4, 4, 0], 0]); s = go('kalaha', s, sow(5)); eq([s.pits[6], s.pits[7], s.cur], [2, 5, 1]); bad(() => go('kalaha', s, sow(0)));
    eq(go('kalaha', K([0, 0, 0, 0, 0, 8, 0, 1, 1, 1, 1, 1, 1, 9]), sow(5)).pits.reduce((a, b) => a + b), 23); s = go('kalaha', K([1, 0, 0, 0, 0, 3, 0, 1, 1, 1, 1, 5, 1, 0]), sow(0)); eq([s.pits[6], s.pits[1], s.pits[11]], [6, 0, 0]);
    const o = K([1, 0, 0, 0, 0, 3, 0, 1, 1, 1, 1, 5, 1, 0]); o.opts.capture = false; eq(go('kalaha', o, sow(0)).pits[6], 0); s = go('kalaha', K([0, 0, 0, 0, 0, 1, 20, 1, 1, 1, 1, 1, 1, 9]), sow(5)); eq([s.pits[6], s.pits[13], R('kalaha').result(s).places], [21, 15, [[0], [1]]]);
    bad(() => go('kalaha', make('kalaha', 2), sow(6)));
  });
}
