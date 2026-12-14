/* Schiffe versenken – Spielregeln. Feld = Zeile * 10 + Spalte.
   Schiff: { c: erstes Feld, len: Länge, h: waagrecht? }
   shots[p][c]: Schüsse von Spieler p – 0 = nichts, 1 = Wasser, 2 = Treffer, 3 = versenkt */
import { makeRules, fail, event } from '../../core/rules-kit.js';

export const SIZE = 10;
export const FLEETS = { gross: [5, 4, 4, 3, 3, 3, 2, 2, 2, 2], klein: [5, 4, 3, 3, 2] };

/* Felder eines Schiffs oder null, wenn es über den Rand ragt */
export function cellsOf({ c, len, h }) {
  const x = c % SIZE, y = Math.floor(c / SIZE);
  if (c < 0 || (h ? x : y) + len > SIZE || y >= SIZE) return null;
  return Array.from({ length: len }, (_, k) => c + k * (h ? 1 : SIZE));
}
export function around(c) {
  const x = c % SIZE, y = Math.floor(c / SIZE), out = [];
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    const X = x + dx, Y = y + dy;
    if ((dx || dy) && X >= 0 && X < SIZE && Y >= 0 && Y < SIZE) out.push(Y * SIZE + X);
  }
  return out;
}
/* Passt ein Schiff neben die anderen? */
export function fits(ship, others, opts) {
  const cells = cellsOf(ship);
  if (!cells) return false;
  const bad = new Set();
  for (const o of others) for (const c of cellsOf(o)) { bad.add(c); if (!opts.touch) around(c).forEach(a => bad.add(a)); }
  return !cells.some(c => bad.has(c));
}
export function randomFleet(opts, rand) {
  for (;;) {
    const ships = [];
    for (const len of FLEETS[opts.fleet]) {
      const spots = [];
      for (const h of [true, false]) for (let c = 0; c < SIZE * SIZE; c++) if (fits({ c, len, h }, ships, opts)) spots.push({ c, len, h });
      if (!spots.length) break;
      ships.push(spots[Math.floor(rand() * spots.length)]);
    }
    if (ships.length === FLEETS[opts.fleet].length) return ships;
  }
}

const isSunk = (ship, shots) => cellsOf(ship).every(c => shots[c] >= 2);

export default makeRules({
  setup(s) {
    s.phase = 'place';
    s.fleets = [null, null]; s.ready = [false, false];
    s.shots = [0, 1].map(() => Array(SIZE * SIZE).fill(0));
    s.winner = null;
  },
  actors: s => s.phase === 'place' ? [0, 1].filter(p => !s.ready[p]) : [s.cur],
  /* Beim Aufstellen gibt es zu viele Möglichkeiten für eine Liste */
  legal: (s, p) => s.phase === 'place' ? [] : s.shots[p].map((x, c) => x ? -1 : c).filter(c => c >= 0).map(c => ({ type: 'shoot', c })),
  actions: {
    place(s, p, a) {
      if (s.phase !== 'place') fail('Die Flotten stehen schon.');
      const want = FLEETS[s.opts.fleet];
      if (!Array.isArray(a.ships) || a.ships.length !== want.length) fail('Die Flotte ist nicht vollständig.');
      const ships = [];
      for (const x of a.ships) {
        if (!x || !Number.isInteger(x.c) || !Number.isInteger(x.len) || typeof x.h !== 'boolean') fail('Ungültiges Schiff.');
        const ship = { c: x.c, len: x.len, h: x.h };
        if (!fits(ship, ships, s.opts)) fail('Die Schiffe liegen nicht richtig.');
        ships.push(ship);
      }
      if (ships.map(x => x.len).sort().join() !== want.slice().sort().join()) fail('Die Flotte hat falsche Schiffe.');
      s.fleets[p] = ships; s.ready[p] = true;
      event(s, { k: 'ready', p });
      if (s.ready[0] && s.ready[1]) s.phase = 'play';
    },
    shoot(s, p, a) {
      if (s.phase !== 'play') fail('Zuerst müssen beide ihre Flotte aufstellen.');
      const sh = s.shots[p];
      if (!Number.isInteger(a.c) || a.c < 0 || a.c >= sh.length) fail('Dieses Feld gibt es nicht.');
      if (sh[a.c]) fail('Auf dieses Feld hast du schon geschossen.');
      const foe = s.fleets[1 - p], ship = foe.find(x => cellsOf(x).includes(a.c));
      sh[a.c] = ship ? 2 : 1;
      const sunk = !!ship && isSunk(ship, sh);
      if (sunk) cellsOf(ship).forEach(c => { sh[c] = 3; });
      event(s, { k: 'shot', p, c: a.c, r: sunk ? 3 : sh[a.c], len: sunk ? ship.len : 0 });
      if (foe.every(x => isSunk(x, sh))) { s.winner = p; s.phase = 'end'; }
      else if (!ship || !s.opts.again) s.cur = 1 - p;
    }
  },
  /* Gegnerische Flotte: nur versenkte Schiffe sind sichtbar. Nach Spielende liegt alles offen. */
  mask(v, p) {
    if (v.phase === 'end') return;
    [0, 1].forEach(q => { if (q !== p && v.fleets[q]) v.fleets[q] = v.fleets[q].filter(x => isSunk(x, v.shots[1 - q])); });
  },
  places: s => [[s.winner], [1 - s.winner]]
});
