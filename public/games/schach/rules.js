/* Schach – Spielregeln. Feld = Zeile * 8 + Spalte, Zeile 0 ist die achte Reihe (Seite von Schwarz).
   Figuren: 1 Bauer, 2 Springer, 3 Läufer, 4 Turm, 5 Dame, 6 König; Weiss positiv, Schwarz negativ, 0 = leer.
   Eine Stellung hat { b, side, castle, ep }: side 1/-1, castle Bits 1 = K, 2 = D (weiss), 4 = K, 8 = D (schwarz), ep = Feld oder -1. */
import { makeRules, fail, event } from '../../core/rules-kit.js';

export const PROMO = { q: 5, r: 4, b: 3, n: 2 };
const BACK = [4, 2, 3, 5, 6, 3, 2, 4];
const DIAG = [[1, 1], [1, -1], [-1, 1], [-1, -1]], LINE = [[1, 0], [-1, 0], [0, 1], [0, -1]], KNIGHT = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]];

/* Felder in jede Richtung vorausberechnet */
const ray = (c, [dr, dc]) => { const out = []; let r = (c >> 3) + dr, k = (c & 7) + dc; while (r >= 0 && k >= 0 && r < 8 && k < 8) { out.push(r * 8 + k); r += dr; k += dc; } return out; };
const each = f => Array.from({ length: 64 }, (_, c) => f(c));
const DRAYS = each(c => DIAG.map(d => ray(c, d)).filter(l => l.length)), LRAYS = each(c => LINE.map(d => ray(c, d)).filter(l => l.length));
const KING = each(c => [...DRAYS[c], ...LRAYS[c]].map(l => l[0]));
const HOPS = each(c => KNIGHT.map(([dr, dc]) => [(c >> 3) + dr, (c & 7) + dc]).filter(([r, k]) => r >= 0 && k >= 0 && r < 8 && k < 8).map(([r, k]) => r * 8 + k));

/* Greift die Seite by das Feld c an? */
export function attacked(b, c, by) {
  for (const k of HOPS[c]) if (b[k] === 2 * by) return true;
  for (const k of KING[c]) if (b[k] === 6 * by) return true;
  const r = (c >> 3) + by, f = c & 7; // Bauern der Seite by stehen eine Zeile „hinter“ dem Zielfeld
  if (r >= 0 && r < 8 && ((f > 0 && b[r * 8 + f - 1] === by) || (f < 7 && b[r * 8 + f + 1] === by))) return true;
  for (const l of DRAYS[c]) for (const k of l) { const x = b[k] * by; if (x === 0) continue; if (x === 3 || x === 5) return true; break; }
  for (const l of LRAYS[c]) for (const k of l) { const x = b[k] * by; if (x === 0) continue; if (x === 4 || x === 5) return true; break; }
  return false;
}
export const kingAt = (b, side) => b.indexOf(6 * side);
export const inCheck = (pos, side = pos.side) => attacked(pos.b, kingAt(pos.b, side), -side);

/* Züge ohne Prüfung, ob der eigene König danach im Schach steht: { f, t, pr?, ep?, cs? } */
export function pseudo(pos, loud = false) {
  const { b, side } = pos, out = [];
  for (let f = 0; f < 64; f++) {
    const x = b[f] * side;
    if (x <= 0) continue;
    if (x === 1) {
      const r = f >> 3, k = f & 7, last = side > 0 ? 1 : 6, t = f - 8 * side;
      const push = (t, o) => { if (r === last) for (const pr of [5, 4, 3, 2]) out.push({ f, t, pr }); else out.push(o || { f, t }); };
      if (b[t] === 0 && (!loud || r === last)) { push(t); if (!loud && r === (side > 0 ? 6 : 1) && b[t - 8 * side] === 0) out.push({ f, t: t - 8 * side }); }
      for (const d of [-1, 1]) { if (k + d < 0 || k + d > 7) continue; const c = t + d; if (b[c] * side < 0) push(c); else if (c === pos.ep) out.push({ f, t: c, ep: c + 8 * side }); }
    } else if (x === 2 || x === 6) {
      for (const t of x === 2 ? HOPS[f] : KING[f]) { const y = b[t] * side; if (y < 0 || (y === 0 && !loud)) out.push({ f, t }); }
      if (x === 6 && !loud && pos.castle & (side > 0 ? 3 : 12) && !attacked(b, f, -side)) {
        const [kk, qq] = side > 0 ? [1, 2] : [4, 8];
        if (pos.castle & kk && !b[f + 1] && !b[f + 2] && !attacked(b, f + 1, -side)) out.push({ f, t: f + 2, cs: [f + 3, f + 1] });
        if (pos.castle & qq && !b[f - 1] && !b[f - 2] && !b[f - 3] && !attacked(b, f - 1, -side)) out.push({ f, t: f - 2, cs: [f - 4, f - 1] });
      }
    } else for (const rays of x === 3 ? [DRAYS[f]] : x === 4 ? [LRAYS[f]] : [DRAYS[f], LRAYS[f]]) for (const l of rays) for (const t of l) {
      const y = b[t] * side;
      if (y > 0) break;
      if (y < 0) { out.push({ f, t }); break; }
      if (!loud) out.push({ f, t });
    }
  }
  return out;
}

/* Rochaderecht, das beim Ziehen von oder auf dieses Feld verfällt */
const RIGHTS = { 60: 3, 63: 1, 56: 2, 4: 12, 7: 4, 0: 8 };

/* Zug ausführen und für undo merken */
export function make(pos, m) {
  const { b, side } = pos, u = { x: b[m.f], y: b[m.t], castle: pos.castle, ep: pos.ep };
  b[m.f] = 0; b[m.t] = m.pr ? m.pr * side : u.x;
  if (m.ep !== undefined) { u.y = b[m.ep]; b[m.ep] = 0; }
  if (m.cs) { b[m.cs[1]] = b[m.cs[0]]; b[m.cs[0]] = 0; }
  pos.castle &= ~((RIGHTS[m.f] || 0) | (RIGHTS[m.t] || 0));
  pos.ep = -1;
  if (u.x * side === 1 && Math.abs(m.t - m.f) === 16) { // nur merken, wenn ein gegnerischer Bauer daneben steht
    const k = m.t & 7;
    if ((k > 0 && b[m.t - 1] === -side) || (k < 7 && b[m.t + 1] === -side)) pos.ep = (m.t + m.f) / 2;
  }
  pos.side = -side;
  return u;
}
export function undo(pos, m, u) {
  const { b } = pos;
  pos.side = -pos.side; pos.castle = u.castle; pos.ep = u.ep;
  b[m.f] = u.x;
  if (m.ep !== undefined) { b[m.t] = 0; b[m.ep] = u.y; } else b[m.t] = u.y;
  if (m.cs) { b[m.cs[0]] = b[m.cs[1]]; b[m.cs[1]] = 0; }
}

export function legalMoves(pos) {
  const side = pos.side;
  return pseudo(pos).filter(m => { const u = make(pos, m), ok = !inCheck(pos, side); undo(pos, m, u); return ok; });
}

/* Kann mit diesen Figuren niemand mehr matt setzen? */
export function tooFew(b) {
  const l = []; b.forEach((x, c) => { if (x && Math.abs(x) !== 6) l.push([Math.abs(x), ((c >> 3) + c) % 2]); });
  return !l.length || (l.length === 1 && l[0][0] < 4 && l[0][0] > 1) || l.every(([x, color]) => x === 3 && color === l[0][1]);
}

export const sideOf = (s, p) => p === s.white ? 1 : -1;
export const posOf = s => ({ b: s.b.slice(), side: sideOf(s, s.cur), castle: s.castle, ep: s.ep });
const LETTER = Object.fromEntries(Object.entries(PROMO).map(([k, v]) => [v, k]));
export const actionOf = m => ({ type: 'move', from: m.f, to: m.t, ...(m.pr ? { promo: LETTER[m.pr] } : {}) });
const keyOf = pos => pos.b.join('') + '/' + pos.castle + '/' + pos.ep + '/' + pos.side;

export default makeRules({
  setup(s) {
    s.white = s.cur;
    s.b = [...BACK.map(x => -x), ...Array(8).fill(-1), ...Array(32).fill(0), ...Array(8).fill(1), ...BACK];
    s.castle = 15; s.ep = -1; s.half = 0; s.check = false; s.winner = null; s.reason = null; s.last = null;
    s.seen = { [keyOf(posOf(s))]: 1 };
  },
  legal: s => legalMoves(posOf(s)).map(actionOf),
  actions: {
    move(s, p, a) {
      const pos = posOf(s), m = legalMoves(pos).find(x => x.f === a.from && x.t === a.to && (x.pr ? LETTER[x.pr] === a.promo : a.promo === undefined));
      if (!m) fail(s.check ? 'Dein König steht im Schach – dieser Zug hilft ihm nicht.' : 'Dieser Zug geht nicht.');
      const piece = Math.abs(pos.b[m.f]), u = make(pos, m), quiet = !u.y && piece !== 1;
      Object.assign(s, { b: pos.b, castle: pos.castle, ep: pos.ep, half: quiet ? s.half + 1 : 0, last: [m.f, m.t], cur: 1 - p });
      const key = keyOf(pos);
      if (!quiet) s.seen = {}; // frühere Stellungen können nicht wiederkehren
      s.seen[key] = (s.seen[key] || 0) + 1;
      s.check = inCheck(pos);
      if (!legalMoves(pos).length) { s.reason = s.check ? 'matt' : 'patt'; if (s.check) s.winner = p; }
      else if (tooFew(s.b)) s.reason = 'material';
      else if (s.seen[key] >= 3) s.reason = 'wiederholung';
      else if (s.half >= 100) s.reason = 'zuege';
      if (s.reason) s.phase = 'end';
      event(s, { k: 'move', p, from: m.f, to: m.t, piece, hit: !!u.y, gone: m.ep ?? null, rook: m.cs || null, promo: m.pr || null, check: s.check, reason: s.reason });
    }
  },
  places: s => s.winner === null ? [[0, 1]] : [[s.winner], [1 - s.winner]]
});
