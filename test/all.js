/* Tests für Regeln, Bots und Online-Raum. Läuft in Node (test/run.mjs) und im Browser (test/index.html).
   games = { id: { meta, rules, bot, tutorial } } */
import { RuleError, cleanOpts, LEVELS } from '../public/core/rules-kit.js';
import { Room, GRACE, EMPTY_TTL } from '../public/core/room.js';
import { serve, dial, TIMES } from '../public/core/relay.js';
import * as ludo from '../public/games/aergere-dich-nicht/rules.js';
import * as ships from '../public/games/schiffe-versenken/rules.js';
import { boardTests } from './brettspiele.js';
import { cardTests } from './karten.js';
import { puzzleTests } from './raetsel.js';

const ok = (x, m) => { if (!x) throw new Error(m || 'Erwartung nicht erfüllt'); };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m || 'Wert'}: ${JSON.stringify(a)} statt ${JSON.stringify(b)}`);
const bad = (fn, m) => { try { fn(); } catch (e) { if (e instanceof RuleError) return; throw e; } throw new Error(m || 'Ungültiger Zug wurde erlaubt'); };
const prng = seed => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

/* Bei diesen Spielen rechnet die schwere Stufe lange; ganze Partien laufen hier nur mit leicht und mittel */
const SLOW = ['vier-gewinnt', 'dame', 'schach', 'muehle', 'reversi', 'kalaha', 'jass'];

export function tests(games) {
  const T = [], t = (name, fn) => T.push([name, fn]);
  const make = (id, n, opts, seed = 7) => games[id].rules.create(n, cleanOpts(games[id].meta, opts), seed);

  /* ---------- Tutorials ---------- */
  const lesson = id => { const g = games[id], t = g.tutorial; return { ...g, t, start: g.rules.create(t.n || g.meta.players[0], cleanOpts(g.meta, t.opts), t.seed) }; };
  for (const id in games) t(`Tutorial ${id}: vollständig und durchspielbar`, () => {
    const { rules, bot, t: tut, start, meta } = lesson(id), opts = cleanOpts(meta, tut.opts);
    ok(Number.isInteger(tut.seed) && tut.seed > 0, 'seed'); for (const k in tut.opts || {}) eq(opts[k], tut.opts[k], 'Hausregel ' + k);
    ok(!tut.n || meta.players.includes(tut.n), 'n'); ok(tut.steps.length >= 4 && tut.steps.length <= 6, 'Anzahl Schritte');
    tut.steps.forEach(x => ok(typeof x.t === 'string' && x.t.length >= 30 && x.t.length <= 190 && !x.t.includes('ß'), 'Text: ' + x.t));
    ok(tut.steps.some(x => x.w), 'ohne Mitmachen'); ok(!tut.steps.at(-1).w, 'letzter Schritt ist Text');
    ok(rules.actors(start).includes(0), 'der Spieler beginnt');
    /* Ein Bot spielt den Lernenden: Jede verlangte Aktion muss der Reihe nach vorkommen */
    const want = tut.steps.filter(x => x.w).map(x => [].concat(x.w)); let s = start;
    for (let k = 0; want.length && !rules.result(s) && k < 400; k++) { const p = rules.actors(s)[0], a = bot.act(rules.view(s, p), p, 'easy'); s = rules.apply(s, p, a); if (p === 0 && want[0].includes(a.type)) want.shift(); }
    eq(want, [], 'nie verlangt');
  });
  t('Tutorials: der Anfang passt zum Text', () => {
    let x = lesson('aergere-dich-nicht'), s = x.rules.apply(x.start, 0, { type: 'roll' }); eq(s.die, 6, 'Ärgere'); s = x.rules.apply(s, 0, { type: 'move', i: 0 }); s = x.rules.apply(s, 0, { type: 'roll' }); ok(s.die > 0 && s.die < 6, 'Ärgere: zweiter Wurf');
    x = lesson('leiterspiel'); eq(x.rules.apply(x.start, 0, { type: 'roll' }).pos[0], 25, 'Leiter');
    x = lesson('wuerfel-fuenfer'); const d = x.rules.apply(x.start, 0, { type: 'roll', keep: 0 }).dice; ok(d.some(a => d.filter(b => b === a).length === 3), 'drei Gleiche');
    x = lesson('kalaha'); eq(x.rules.apply(x.start, 0, { type: 'sow', i: 2 }).cur, 0, 'Kalaha: nochmals dran');
    x = lesson('domino'); const st = x.start.hands[0][x.start.must]; eq(st[0], st[1], 'Doppelstein');
    x = lesson('mau-mau'); ok(x.rules.legal(x.start, 0).some(a => a.type === 'play'), 'Mau-Mau: Karte passt');
  });
  /* ---------- Vier gewinnt ---------- */
  const V = games['vier-gewinnt'].rules, drops = (s, cols) => cols.reduce((x, col) => V.apply(x, x.cur, { type: 'drop', col }), s);
  t('Vier gewinnt: Stein fällt nach unten, Zug wechselt', () => { const s = drops(make('vier-gewinnt', 2), [3, 3]); eq([s.grid[38], s.grid[31], s.cur], [0, 1, 0]); });
  t('Vier gewinnt: falscher Spieler, falsche und volle Spalte', () => {
    const s = make('vier-gewinnt', 2);
    bad(() => V.apply(s, 1, { type: 'drop', col: 0 })); bad(() => V.apply(s, 0, { type: 'drop', col: 7 })); bad(() => V.apply(s, 0, { type: 'drop', col: '1' })); bad(() => V.apply(s, 0, { type: 'toString' }));
    bad(() => drops(s, [0, 0, 0, 0, 0, 0, 0]));
  });
  t('Vier gewinnt: waagrecht, senkrecht, diagonal', () => {
    for (const l of [[0, 0, 1, 1, 2, 2, 3], [0, 1, 0, 1, 0, 1, 0], [0, 1, 1, 2, 2, 3, 2, 3, 3, 6, 3], [6, 5, 5, 4, 4, 3, 4, 3, 3, 0, 3]]) {
      const s = drops(make('vier-gewinnt', 2), l); eq(V.result(s), { places: [[0], [1]] }, l.join()); eq(s.win.length, 4); bad(() => V.apply(s, 1, { type: 'drop', col: 5 }));
    }
  });
  t('Vier gewinnt: volles Brett ist unentschieden', () => {
    const s = make('vier-gewinnt', 2); // Muster ohne Viererreihe, ein Feld frei
    s.grid = s.grid.map((_, c) => (Math.floor((c % 7) / 2) + Math.floor(c / 7)) % 2); s.grid[0] = null; s.cur = 0;
    const e = V.apply(s, 0, { type: 'drop', col: 0 }); eq(V.result(e), { places: [[0, 1]] });
  });
  t('Vier gewinnt: Bot gewinnt und verteidigt', () => {
    for (const lv of ['normal', 'hard']) {
      let s = drops(make('vier-gewinnt', 2), [0, 6, 0, 6, 0, 5]); eq(games['vier-gewinnt'].bot.act(s, 0, lv).col, 0, 'gewinnt');
      s = drops(make('vier-gewinnt', 2), [0, 6, 0, 5, 0]); eq(games['vier-gewinnt'].bot.act(s, 1, lv).col, 0, 'blockt');
    }
  });

  /* ---------- Ärgere-dich-nicht ---------- */
  const L = games['aergere-dich-nicht'].rules;
  const set = (opts, n, o) => Object.assign(make('aergere-dich-nicht', n, opts), o);
  const move = (s, i) => L.apply(s, s.cur, { type: 'move', i });
  t('Ärgere: Laufbahn jedes Spielers endet vor seinem Ziel', () => {
    for (const [variant, starts] of [['klassisch', [0, 10, 20, 30]], ['eile', [4, 21, 38, 55]]]) eq([0, 1, 2, 3].map(p => ludo.absPos(make('aergere-dich-nicht', 4, { variant }), p, 0)), starts);
    eq(ludo.absPos(make('aergere-dich-nicht', 4, { variant: 'eile' }), 0, 63), 67); eq(ludo.absPos(make('aergere-dich-nicht', 2), 1, 0), 20);
  });
  t('Ärgere: heraus nur mit 6, danach nochmals', () => {
    const s = set({}, 2, { die: 6 }); eq(ludo.movable(s, 0, 5), []); const a = move(s, 2);
    eq([a.pieces[0], a.cur, a.die], [[-1, -1, 0, -1], 0, null]); bad(() => move(a, 2), 'ohne Würfeln'); bad(() => L.apply(s, 0, { type: 'roll' }), 'doppelt würfeln');
  });
  t('Ärgere: drei Versuche ohne bewegliche Figur', () => {
    let n = 0;
    for (let seed = 1; seed < 80; seed++) {
      let s = make('aergere-dich-nicht', 2, {}, seed), k = 0;
      while (s.cur === 0 && s.die === null) { s = L.apply(s, 0, { type: 'roll' }); k++; }
      if (s.cur === 1) { eq(k, 3, 'Versuche'); n++; } else eq(s.die, 6);
    }
    ok(n > 10);
  });
  t('Ärgere: schlagen schickt ins Haus', () => {
    const s = set({}, 2, { die: 3, pieces: [[17, -1, -1, -1], [0, 5, -1, -1]] }), a = move(s, 0); // Feld 20 = Start von Spieler 2
    eq(a.pieces, [[20, -1, -1, -1], [-1, 5, -1, -1]]); eq(a.cur, 1);
  });
  t('Ärgere: eigene Figur blockiert, Startfeld räumen, Schlagzwang', () => {
    eq(ludo.movable(set({}, 2, { pieces: [[5, 8, 20, 43], [-1, -1, -1, -1]] }), 0, 3), [1, 2]);
    eq(ludo.movable(set({}, 2, { pieces: [[0, 8, -1, -1], [-1, -1, -1, -1]] }), 0, 4), [0]);
    eq(ludo.movable(set({}, 2, { pieces: [[0, 8, -1, -1], [-1, -1, -1, -1]] }), 0, 6), [0]);
    const p = [[17, 8, 30, 43], [0, -1, -1, -1]]; eq(ludo.movable(set({}, 2, { pieces: p }), 0, 3), [0, 1, 2]); eq(ludo.movable(set({ mustHit: true }, 2, { pieces: p }), 0, 3), [0]);
  });
  t('Ärgere: Ziel passend, überspringen nur als Hausregel', () => {
    const p = [[39, 41, 43, 10], [-1, -1, -1, -1]]; eq(ludo.movable(set({}, 2, { pieces: p }), 0, 3), [3]); eq(ludo.movable(set({ goalJump: true }, 2, { pieces: p }), 0, 3), [0, 3]); eq(ludo.movable(set({}, 2, { pieces: p }), 0, 5), [3]);
  });
  t('Ärgere: Sieg und Rangliste', () => {
    const s = set({}, 3, { die: 1, pieces: [[43, 42, 41, 39], [5, -1, -1, -1], [20, 3, -1, -1]] }); eq(L.result(move(s, 3)), { places: [[0], [2], [1]] });
    const a = move(set({ playOut: true }, 3, { die: 1, pieces: s.pieces }), 3); eq([a.phase, a.done, a.cur], ['play', [0], 1]);
  });
  t('Eile mit Weile: 5 bringt heraus, 6 zählt 12, Bank ist sicher', () => {
    const o = { variant: 'eile' }; eq(ludo.movable(set(o, 2), 0, 6), []); eq(ludo.movable(set(o, 2), 0, 5), [0, 1, 2, 3]);
    const s = set(o, 2, { die: 6, pieces: [[0, -1, -1, -1], [-1, -1, -1, -1]] }); eq(move(s, 0).pieces[0][0], 12);
    const bank = set(o, 2, { die: 4, pieces: [[30, -1, -1, -1], [0, -1, -1, -1]] }); eq(move(bank, 0).pieces, [[34, -1, -1, -1], [0, -1, -1, -1]]);
  });
  t('Eile mit Weile: Sperre, überholen, drei Sechser', () => {
    const o = { variant: 'eile' }; eq(ludo.movable(set(o, 2, { pieces: [[30, -1, -1, -1], [0, 0, -1, -1]] }), 0, 4), []); eq(ludo.movable(set(o, 2, { pieces: [[33, -1, -1, -1], [0, 0, -1, -1]] }), 0, 2), []);
    const p = [[35, -1, -1, -1], [2, -1, -1, -1]]; eq(move(set(o, 2, { die: 3, pieces: p }), 0).pieces[1][0], -1); eq(move(set({ ...o, passHit: false }, 2, { die: 3, pieces: p }), 0).pieces[1][0], 2);
    let n = 0;
    for (let seed = 1; seed < 60; seed++) { const a = L.apply(Object.assign(set(o, 2, { sixes: 2, pieces: [[20, 66, -1, 71], [-1, -1, -1, -1]] }), { rs: seed * 7919 }), 0, { type: 'roll' }); if (a.evs.at(-1).penalty) { n++; eq([a.pieces[0], a.cur], [[-1, 66, -1, 71], 1]); } }
    ok(n > 0);
  });

  /* ---------- Schiffe versenken ---------- */
  const S = games['schiffe-versenken'].rules, line = [5, 4, 3, 3, 2].map((len, k) => ({ c: k * 20, len, h: true }));
  const battle = o => { let s = make('schiffe-versenken', 2, { fleet: 'klein', ...o }); s = S.apply(s, 1, { type: 'place', ships: line }); return S.apply(s, 0, { type: 'place', ships: line }); };
  t('Schiffe: ungültige Flotten', () => {
    const s = make('schiffe-versenken', 2, { fleet: 'klein' }), put = ships => S.apply(s, 0, { type: 'place', ships });
    bad(() => put(line.slice(1)), 'zu wenige'); bad(() => put(line.map(x => ({ ...x, c: 0 }))), 'übereinander'); bad(() => put([{ ...line[0], c: 7 }, ...line.slice(1)]), 'über den Rand');
    bad(() => put(line.map((x, k) => ({ ...x, c: k * 10 }))), 'berühren sich'); bad(() => put(line.map((x, k) => ({ ...x, len: 2, c: k * 20 }))), 'falsche Längen'); bad(() => put(null));
    const u = make('schiffe-versenken', 2, { fleet: 'klein', touch: true }); ok(S.apply(u, 0, { type: 'place', ships: line.map((x, k) => ({ ...x, c: k * 10 })) }).ready[0]);
  });
  t('Schiffe: schiessen, nochmals nach Treffer, versenkt', () => {
    let s = battle(); bad(() => S.apply(s, 1, { type: 'shoot', c: 0 })); bad(() => S.apply(s, 0, { type: 'shoot', c: 100 }));
    s = S.apply(s, 0, { type: 'shoot', c: 80 }); eq([s.shots[0][80], s.cur], [2, 0]); bad(() => S.apply(s, 0, { type: 'shoot', c: 80 }));
    s = S.apply(s, 0, { type: 'shoot', c: 81 }); eq([s.shots[0][80], s.shots[0][81]], [3, 3]); s = S.apply(s, 0, { type: 'shoot', c: 99 }); eq(s.cur, 1);
    eq(S.apply(battle({ again: false }), 0, { type: 'shoot', c: 0 }).cur, 1);
  });
  t('Schiffe: Sieg', () => { let s = battle(); for (const x of line) for (const c of ships.cellsOf(x)) s = S.apply(s, 0, { type: 'shoot', c }); eq(S.result(s), { places: [[0], [1]] }); });
  t('Schiffe: gegnerische Flotte bleibt verdeckt', () => {
    let s = battle(); eq(S.view(s, 0).fleets, [line, []]); eq(S.view(s, null).fleets, [[], []]);
    s = S.apply(S.apply(s, 0, { type: 'shoot', c: 80 }), 0, { type: 'shoot', c: 81 }); eq(S.view(s, 0).fleets[1], [line[4]]);
  });

  boardTests({ t, ok, eq, bad, make, games });
  cardTests({ t, ok, eq, bad, make, games });
  puzzleTests({ t, ok, eq, bad, make, games });

  /* ---------- Alle Spiele ---------- */
  for (const [id, g] of Object.entries(games)) {
    t(`${g.meta.name}: Bots spielen ganze Partien (alle Spielerzahlen und Einstellungen)`, () => {
      const variants = [{}];
      for (const o of g.meta.options) for (const v of o.type === 'toggle' ? [true, false] : o.choices.map(c => c[0])) variants.push({ [o.key]: v });
      if (id === 'aergere-dich-nicht') variants.push({ variant: 'eile', mustHit: true, playOut: true }, { variant: 'eile', passHit: false });
      const rand = prng(42);
      for (const n of g.meta.players) variants.forEach((opts, k) => {
        let s = g.rules.create(n, cleanOpts(g.meta, opts), 1000 + k, k), steps = 0;
        while (s.phase !== 'end') {
          const p = g.rules.actors(s)[0], lv = LEVELS[(p + k) % (SLOW.includes(id) ? 2 : 3)][0], view = g.rules.view(s, p);
          ok(view.rs === undefined, 'Zufallsstand ist sichtbar');
          const l = g.rules.legal(view, p); eq(l, g.rules.legal(s, p), 'Züge aus der Spielersicht');
          const a = g.bot.act(view, p, lv, { rand, online: true });
          /* «solve» (ganzes Wort raten) steht nicht in der Liste, apply prüft es */
          if (l.length && a.type !== 'solve') ok(l.some(x => JSON.stringify(x) === JSON.stringify(a)), 'Bot-Zug nicht erlaubt: ' + JSON.stringify(a));
          s = g.rules.apply(s, p, a); ok(++steps < 20000, 'Partie endet nicht');
        }
        eq(g.rules.result(s).places.flat().sort(), Array.from({ length: n }, (_, i) => i), 'Rangliste');
      });
    });
  }

  /* ---------- Online-Raum ---------- */
  function setup(id, cfg) {
    let now = 1e6; const out = {}, dead = {}, rand = prng(5), tok = x => 'token_' + x.repeat(16);
    const io = { now: () => now, rand, seen: c => dead[c] || now, send: (c, m) => { (out[c] = out[c] || []).push(JSON.parse(JSON.stringify(m))); }, close: () => {} };
    const r = new Room(games[id], io, Room.fresh('K7P2', games[id], cfg, now));
    return { r, out, kill: c => { dead[c] = now; }, last: c => out[c].filter(m => m.t === 'room').at(-1), tail: c => out[c].at(-1), join: (c, x = c) => r.receive(c, { t: 'hello', token: tok(x), name: x }), wait: ms => { const end = now + ms; for (let w; (w = r.nextWake()) && w <= end;) { now = Math.max(now, w); if (!r.tick()) return false; } now = end; return true; } };
  }
  t('Raum: beitreten, bereit, starten', () => {
    const { r, last, tail, join } = setup('vier-gewinnt', { n: 2 }); join('a'); join('b'); join('c'); eq(tail('c').t, 'gone', 'voll');
    r.receive('a', { t: 'start' }); eq(tail('a').room.status, 'lobby'); r.receive('b', { t: 'start' }); eq(r.d.status, 'lobby');
    r.receive('b', { t: 'ready', ready: true }); r.receive('a', { t: 'start' }); eq([last('a').room.status, last('b').me], ['play', 1]);
    ok(!JSON.stringify(last('b')).includes('token_'), 'Geheimnis verschickt');
  });
  t('Raum: Server weist ungültige Züge ab', () => {
    const { r, out, last, join } = setup('vier-gewinnt', { n: 2 }); join('a'); join('b'); r.receive('b', { t: 'ready', ready: true }); r.receive('a', { t: 'start' });
    r.receive('b', { t: 'act', a: { type: 'drop', col: 0 } }); eq(out.b.at(-2), { t: 'err', m: 'Du bist gerade nicht dran.' }); r.receive('x', { t: 'act', a: { type: 'drop', col: 0 } }); eq(last('a').view.last, null);
    r.receive('a', { t: 'act', a: { type: 'drop', col: 0 } }); eq(last('b').view.grid[35], 0); r.receive('a', { t: '__proto__' }); r.receive('a', null);
  });
  t('Raum: verdeckte Flotte wird nie verschickt', () => {
    const { r, out, join } = setup('schiffe-versenken', { n: 2, opts: { fleet: 'klein' } }); join('a'); join('b'); r.receive('b', { t: 'ready', ready: true }); r.receive('a', { t: 'start' });
    r.receive('b', { t: 'act', a: { type: 'place', ships: line } }); r.receive('a', { t: 'act', a: { type: 'place', ships: line } });
    ok(out.a.filter(m => m.view).every(m => !(m.view.fleets[1] || []).length && m.view.rs === undefined)); ok(out.b.filter(m => m.view).every(m => !(m.view.fleets[0] || []).length));
  });
  t('Raum: Domino-Hände und Vorrat werden nie verschickt', () => {
    const { r, out, join } = setup('domino', { n: 2, opts: { target: 50 } }); join('a'); join('b'); r.receive('b', { t: 'ready', ready: true }); r.receive('a', { t: 'start' });
    for (let i = 0; i < 60 && r.d.status === 'play'; i++) { const s = r.d.state, p = s.cur; r.receive('ab'[p], { t: 'act', a: games.domino.bot.act(games.domino.rules.view(s, p), p, 'normal', { rand: () => .5 }) }); }
    ok(r.d.state.v > 20, 'Partie läuft nicht');
    for (const [c, q] of [['a', 1], ['b', 0]]) ok(out[c].filter(m => m.view && m.view.phase !== 'end').every(m => m.view.rs === undefined && [...m.view.hands[q], ...m.view.stock].every(x => x === null)), 'verdeckte Steine verschickt');
  });
  t('Raum: Karten der anderen und Stapel werden nie verschickt', () => {
    for (const [id, opts] of [['mau-mau', { target: 100 }], ['jass', {}]]) {
      const { r, out, join } = setup(id, { n: id === 'jass' ? 4 : 2, bots: id === 'jass' ? 2 : 0, opts }); join('a'); join('b'); r.receive('b', { t: 'ready', ready: true }); r.receive('a', { t: 'start' });
      for (let i = 0; i < 120 && r.d.status === 'play'; i++) { const s = r.d.state, p = s.cur, a = games[id].bot.act(games[id].rules.view(s, p), p, 'normal', { rand: () => .5 }); if (p < 2) r.receive('ab'[p], { t: 'act', a }); else r.apply(p, a); }
      ok(r.d.state.v > 60, 'Partie läuft nicht');
      for (const [c, q] of [['a', 0], ['b', 1]]) ok(out[c].filter(m => m.view && m.view.phase !== 'end').every(m => m.view.rs === undefined && m.view.hands.every((h, p) => p === q || h.every(x => x === null)) && (m.view.stock || []).every(x => x === null)), id + ': verdeckte Karten verschickt');
    }
  });
  t('Raum: Codes, Wörter und Lösungen werden nie verschickt', () => {
    const open = { farbcode: (m, q) => m.view.codes[1 - q] !== null, galgenmaennchen: (m, q) => m.view.word !== null && m.view.setter !== q, wissensquiz: m => m.view.list !== undefined || m.view.q.r !== undefined, 'paare-finden': m => m.view.cards.some((x, c) => x !== null && m.view.owner[c] === null && !m.view.up.includes(c)) };
    for (const [id, opts] of [['farbcode', {}], ['galgenmaennchen', {}], ['galgenmaennchen', { source: 'spieler' }], ['wissensquiz', {}], ['wissensquiz', { mode: 'buzzer' }], ['paare-finden', {}]]) {
      const { r, out, join } = setup(id, { n: 2, opts }), rand = prng(3); join('a'); join('b'); r.receive('b', { t: 'ready', ready: true }); r.receive('a', { t: 'start' });
      for (let i = 0; i < 80 && r.d.status === 'play'; i++) { const s = r.d.state, p = games[id].rules.actors(s)[0]; r.receive('ab'[p], { t: 'act', a: games[id].bot.act(games[id].rules.view(s, p), p, 'normal', { rand }) }); }
      ok(r.d.state.v > 8, id + ': Partie läuft nicht');
      for (const [c, q] of [['a', 0], ['b', 1]]) { ok(!out[c].some(m => m.t === 'err'), id + ': Fehler'); ok(out[c].filter(m => m.view && m.view.phase !== 'end').every(m => m.view.rs === undefined && !open[id](m, q)), id + ': Geheimnis verschickt'); }
    }
  });
  t('Raum: Platz wechseln', () => {
    const { r, last, tail, join } = setup('jass', { n: 4, bots: 2 }); join('a'); join('b'); r.receive('b', { t: 'sit', seat: 0 }); eq(tail('b').t, 'room'); eq(last('b').me, 1, 'besetzter Platz');
    r.receive('b', { t: 'sit', seat: 2 }); eq([last('b').me, last('a').me, last('a').room.seats.map(s => s.bot)], [2, 0, [false, true, false, true]]); eq(last('a').room.seats[1].name, 'Bot Beat'); eq(last('a').room.host, 0);
    r.receive('a', { t: 'sit', seat: 3 }); eq([last('a').me, last('a').room.host], [3, 3]); r.receive('b', { t: 'sit', seat: 9 }); eq(last('b').me, 2);
  });
  t('Raum: Bots füllen Plätze, Gastgeber entfernt Spieler', () => {
    const { r, tail, last, join, wait } = setup('aergere-dich-nicht', { n: 4, bots: 1 }); join('a'); join('b'); r.receive('b', { t: 'kick', seat: 0 }); ok(r.d.seats[0]);
    r.receive('a', { t: 'kick', seat: 1 }); eq(tail('b').t, 'gone'); r.receive('a', { t: 'addBot', seat: 1, level: 'hard' }); r.receive('a', { t: 'setup', n: 3 }); eq(last('a').room.seats.map(s => s.bot), [false, true, true]);
    r.receive('a', { t: 'start' }); eq(r.d.status, 'play'); r.d.state.cur = 1; r.schedule(); const v = r.d.state.v; wait(5000); ok(r.d.state.v > v, 'Bot zieht');
  });
  t('Raum: Abbruch → Bot übernimmt → Rückkehr', () => {
    const { r, last, join, wait } = setup('vier-gewinnt', { n: 2 }); join('a'); join('b'); r.receive('b', { t: 'ready', ready: true }); r.receive('a', { t: 'start' });
    r.disconnect('a'); eq(last('b').room.seats[0].online, false); wait(GRACE.play - 1000); eq(r.d.state.last, null, 'zu früh übernommen'); wait(5000); ok(r.d.state.last !== null && r.d.seats[0].auto, 'Bot übernimmt'); eq(last('b').room.host, 1, 'Gastgeber wechselt');
    join('a2', 'a'); eq([last('a2').me, last('a2').room.seats[0].auto], [0, false]);
  });
  t('Raum: Neuladen verlängert die Bedenkzeit nicht', () => {
    const { r, join, wait } = setup('vier-gewinnt', { n: 2, timer: 30 }); join('a'); join('b'); r.receive('b', { t: 'ready', ready: true }); r.receive('a', { t: 'start' });
    wait(20000); r.disconnect('a'); join('a2', 'a'); wait(9000); eq(r.d.state.last, null); wait(2000); ok(r.d.state.last !== null, 'Zeit wurde verlängert');
  });
  t('Raum: wer zurückkommt, wird Gastgeber, wenn der alte gegangen ist', () => {
    const { r, last, join, wait } = setup('vier-gewinnt', { n: 2 }); join('a'); join('b'); r.receive('b', { t: 'ready', ready: true }); r.receive('a', { t: 'start' });
    r.disconnect('b'); wait(GRACE.play + 1000); r.receive('a', { t: 'leave' }); ok(r.d.emptyAt); wait(60000); join('b2', 'b'); eq([last('b2').me, last('b2').room.host], [1, 1]);
    const v = r.d.state.v; wait(5000); ok(r.d.state.v > v, 'Bot übernimmt nicht'); join('a2', 'a'); eq(last('a2').room.host, 1, 'Gastgeber bleibt');
  });
  t('Raum: eine Verbindung belegt nur einen Platz, Emojis sind begrenzt', () => {
    const { r, out, join, wait } = setup('aergere-dich-nicht', { n: 3 }); join('a'); join('a', 'x'); join('b'); eq(r.d.seats.map(s => !!s), [true, true, false]);
    const n = () => out.b.filter(m => m.t === 'emoji').length; for (let i = 0; i < 9; i++) r.receive('a', { t: 'emoji', e: '👍' }); eq(n(), 1); wait(1000); r.receive('a', { t: 'emoji', e: '🎉' }); r.receive('a', { t: 'emoji', e: '<b>' }); eq(n(), 2);
  });
  t('Raum: gleiche Spitznamen werden nummeriert', () => {
    const { r } = setup('aergere-dich-nicht', { n: 4 }); ['Anna', 'anna', 'Anna', ''].forEach((name, i) => r.receive('c' + i, { t: 'hello', token: 'token_' + String(i).repeat(16), name }));
    eq(r.d.seats.map(s => s.name), ['Anna', 'anna 2', 'Anna 3', 'Spieler 4']); r.receive('c3', { t: 'name', name: 'Anna' }); eq(r.d.seats[3].name, 'Anna 4');
  });
  t('Raum: schläft das Gerät des Gastgebers, verschieben sich die Fristen', () => {
    const { r, join, wait } = setup('vier-gewinnt', { n: 2, timer: 30 }); join('a'); join('b'); r.receive('b', { t: 'ready', ready: true }); r.receive('a', { t: 'start' });
    r.disconnect('b'); const { deadline, checkAt } = r.d, lost = r.d.seats[1].lostAt; r.shift(60000); eq([r.d.deadline, r.d.checkAt, r.d.seats[1].lostAt, r.d.seats[0].lostAt, r.d.botAt], [deadline + 60000, checkAt + 60000, lost + 60000, 0, 0]);
  });
  /* Leitung über einen schlechten Bus: Pakete gehen verloren, kommen doppelt, verspätet und in falscher Reihenfolge an */
  t('Leitung: verschlüsselt, vollständig und in der richtigen Reihenfolge', async () => {
    const before = { ...TIMES }, rand = prng(5), subs = new Map(), log = [], sleep = ms => new Promise(f => setTimeout(f, ms));
    Object.assign(TIMES, { knock: 60, ping: 80, resend: 40, silent: 5000, slow: 50 });
    const bus = { ok: () => true, ready: async () => true, sub(x, f) { if (!subs.has(x)) subs.set(x, new Set()); subs.get(x).add(f); return () => subs.get(x).delete(f); },
      pub(x, m) { const s = JSON.stringify(m); log.push([x, s]); for (let k = rand() < .25 ? 0 : rand() < .3 ? 2 : 1; k--;) setTimeout(() => (subs.get(x) || []).forEach(f => f(JSON.parse(s))), rand() * 40); return true; } };
    const got = { h: [], c: [] }, links = new Map(), closed = [];
    const h = await serve(bus, 'K7P2', { open: (c, l) => links.set(c, l), msg: (c, m) => got.h.push(m.n), seen() {}, close: c => closed.push(c) });
    let up = 0, down = 0; const c = dial(bus, 'K7P2', { open: () => up++, msg: m => got.c.push(m.n), close: () => down++, status() {} });
    for (let i = 0; i < 100 && !up; i++) await sleep(20); eq(up, 1, 'Anklopfen');
    const want = Array.from({ length: 30 }, (_, n) => n), [id, l] = [...links][0]; for (const n of want) { c.send({ n, text: 'geheime-Karte' }); l.send({ n, text: 'geheime-Karte' }); }
    for (let i = 0; i < 400 && got.h.length + got.c.length < 60; i++) await sleep(20);
    eq([got.h, got.c], [want, want]); ok(!log.some(([x, s]) => (x + s).includes('geheim') || (x + s).includes('K7P2')), 'Klartext verschickt');
    /* Ein Fremder kennt die Verbindung, aber nicht den Schlüssel */
    const topic = log[0][0].split('/').slice(0, -1).join('/'), d = log.map(x => JSON.parse(x[1])).find(p => p.k === 'd');
    for (let i = 0; i < 5; i++) bus.pub(topic + '/host', { k: 'd', id, s: 31, iv: d.iv, x: d.x }); await sleep(200); eq(got.h.length, 30, 'fremdes Paket angenommen');
    c.send({ n: 'echt' }); for (let i = 0; i < 200 && got.h.length < 31; i++) await sleep(20); eq(got.h.at(-1), 'echt');
    h.stop(); for (let i = 0; i < 100 && !down; i++) { await sleep(20); bus.pub(topic + '/' + id, { k: 'x' }); } eq([closed, down], [[id], 1]);
    Object.assign(TIMES, before);
  });
  t('Raum: alle Spiele überstehen Abbruch und Rückkehr mitten in der Partie', () => {
    for (const [id, g] of Object.entries(games)) {
      const n = g.meta.players.at(-1), { r, last, join, wait } = setup(id, { n, bots: n - 2, level: 'easy' }), rand = prng(9); join('a'); join('b'); r.receive('b', { t: 'ready', ready: true }); r.receive('a', { t: 'start' });
      const play = (k, who) => { for (let i = 0; i < k && r.d.status === 'play'; i++) { const p = g.rules.actors(r.d.state).find(x => x in who); if (p === undefined) wait(4000); else r.receive(who[p], { t: 'act', a: g.bot.act(g.rules.view(r.d.state, p), p, 'easy', { rand, online: true }) }); } };
      play(6, ['a', 'b']); r.disconnect('b'); wait(GRACE.play + 1000); const v = r.d.state.v; for (let i = 0; i < 12; i++) { play(1, ['a']); wait(4000); }
      ok(r.d.state.v > v || r.d.status === 'end', id + ': bleibt stehen'); if (r.d.status === 'play') ok(r.d.seats[1].auto, id + ': Bot übernimmt nicht');
      join('b2', 'b'); eq([last('b2').me, r.d.seats[1].auto], [1, false], id); const w = r.d.state.v; play(8, ['a', 'b2']); ok(r.d.state.v > w || r.d.status === 'end', id + ': geht nach der Rückkehr nicht weiter');
    }
  });
  t('Raum: stumme Verbindung wird erkannt', () => {
    const { r, last, join, wait, kill } = setup('vier-gewinnt', { n: 2 }); join('a'); join('b'); r.receive('b', { t: 'ready', ready: true }); r.receive('a', { t: 'start' });
    kill('a'); wait(60000); ok(r.d.seats[0].conn, 'zu früh getrennt'); wait(40000); eq(last('b').room.seats[0].online, false); wait(60000); ok(r.d.state.last !== null, 'Bot übernimmt nicht'); ok(r.d.seats[1].conn, 'falscher Spieler getrennt');
    kill('b'); wait(120000); ok(r.d.emptyAt, 'leerer Raum nicht erkannt');
  });
  t('Raum: Zug-Timer, leerer Raum, Revanche', () => {
    const { r, join, wait, last } = setup('vier-gewinnt', { n: 2, timer: 30 }); join('a'); join('b'); r.receive('b', { t: 'ready', ready: true }); r.receive('a', { t: 'start' });
    wait(29000); eq(r.d.state.last, null); wait(2000); ok(r.d.state.last !== null, 'Zeit abgelaufen'); for (let i = 0; i < 50 && r.d.status === 'play'; i++) wait(31000); eq(r.d.status, 'end');
    r.receive('b', { t: 'rematch' }); eq(r.d.status, 'end'); r.receive('a', { t: 'rematch' }); eq([r.d.status, last('b').view.cur, last('b').room.round], ['play', 1, 2]);
    r.disconnect('a'); r.disconnect('b'); const v = r.d.state.v; ok(wait(EMPTY_TTL - 1000)); eq(r.d.state.v, v, 'spielt ohne Menschen weiter'); eq(wait(2000), false, 'verfällt');
  });
  return T;
}
