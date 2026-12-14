/* Schiffe versenken – Bot. Er bekommt nur die Sicht seines Platzes und kennt die gegnerische Flotte nicht. */
import { SIZE, FLEETS, cellsOf, around, fits, randomFleet } from './rules.js';

const ALL = Array.from({ length: SIZE * SIZE }, (_, c) => c);

/* Wie viele mögliche Schiffslagen decken jedes freie Feld ab? Angeschossene Schiffe zählen viel mehr. */
function density(v, p) {
  const sh = v.shots[p], sunk = v.fleets[1 - p] || [], left = FLEETS[v.opts.fleet].slice();
  sunk.forEach(x => left.splice(left.indexOf(x.len), 1));
  const hits = ALL.filter(c => sh[c] === 2), val = Array(SIZE * SIZE).fill(0);
  for (const len of left) for (const h of [true, false]) for (const c of ALL) {
    const ship = { c, len, h };
    if (!fits(ship, sunk, v.opts)) continue;
    const cells = cellsOf(ship);
    if (cells.some(x => sh[x] === 1 || sh[x] === 3)) continue;
    const n = cells.filter(x => sh[x] === 2).length;
    if (hits.length && !n) continue;
    cells.forEach(x => { if (!sh[x]) val[x] += 20 ** n; });
  }
  return val;
}

export default {
  act(v, p, level, { rand = Math.random } = {}) {
    if (v.phase === 'place') return { type: 'place', ships: randomFleet(v.opts, rand) };
    const sh = v.shots[p], free = ALL.filter(c => !sh[c]);
    const pick = l => ({ type: 'shoot', c: l[Math.floor(rand() * l.length)] });
    if (level === 'easy') {
      const near = free.filter(c => around(c).some(a => sh[a] === 2 && (a % SIZE === c % SIZE || Math.floor(a / SIZE) === Math.floor(c / SIZE))));
      return pick(near.length && rand() < 0.6 ? near : free);
    }
    const val = density(v, p), hunting = sh.includes(2), max = Math.max(...free.map(c => val[c]));
    if (level === 'normal' && !hunting) { const l = free.filter(c => val[c] > 0); return pick(l.length ? l : free); }
    return pick(free.filter(c => val[c] >= max));
  }
};
