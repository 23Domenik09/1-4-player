/* Jass – Bot: kennt nur die eigene Hand und die gespielten Karten.
   leicht: spielt fast zufällig · mittel: Faustregeln · schwer: spielt viele mögliche Kartenverteilungen durch */
import { OBEN, UNDEN, NINE, UNDER, suitOf, rankOf, points, strength, best, allowed, factor } from './rules.js';
import { pick } from '../../core/search.js';

const seenCards = s => { const g = new Uint8Array(36); for (const t of s.tricks) for (const c of t.cards) g[c] = 1; for (const c of s.trick) g[c] = 1; return g; };
/* Ist keine stärkere Karte derselben Farbe mehr bei den anderen? */
function boss(c, hand, t, gone) {
  const f = suitOf(c), v = strength(c, t, f);
  for (let x = f * 9; x < f * 9 + 9; x++) if (!gone[x] && x !== c && strength(x, t, f) > v && !hand.includes(x)) return false;
  return true;
}

/* Faustregeln: Note für jede erlaubte Karte */
function choose(hand, trick, t, gone, l = allowed(hand, trick, t)) {
  if (l.length === 1) return l[0];
  let top = l[0], max = -1e9;
  const take = (c, v) => { if (v > max) { max = v; top = c; } };
  if (!trick.length) {
    let trumps = 0, out = 0;
    if (t < 4) for (let c = t * 9; c < t * 9 + 9; c++) { if (hand.includes(c)) trumps++; else if (!gone[c]) out++; }
    for (const c of l) {
      const b = boss(c, hand, t, gone), pts = points(c, t);
      if (suitOf(c) === t) take(c, b ? (out ? 14 + trumps * 2 : -12) : trumps > 3 ? 2 - pts : -10 - pts);
      else take(c, b ? 12 + pts * .5 - (out > 2 ? 5 : 0) : -pts - strength(c, t, suitOf(c)) * .2);
    }
    return top;
  }
  const lead = suitOf(trick[0]), w = best(trick, t), high = strength(trick[w], t, lead), last = trick.length === 3, friend = trick.length - w === 2;
  let pot = 0; for (const c of trick) pot += points(c, t);
  const safe = friend && (last || (boss(trick[w], hand, t, gone) && (t >= 4 || suitOf(trick[w]) === t || trick.length > 1)));
  for (const c of l) {
    const pts = points(c, t), st = strength(c, t, lead), wins = st > high, trump = suitOf(c) === t;
    const p = wins ? (last ? 1 : boss(c, hand, t, gone) && (trump || t >= 4) ? .95 : boss(c, hand, t, gone) ? .8 : .4) : friend ? (safe ? .95 : .5) : last ? 0 : .25;
    const keep = trump ? 6 + (st - 100) * 1.3 : boss(c, hand, t, gone) ? 6 : strength(c, t, suitOf(c)) * .3;
    take(c, (2 * p - 1) * (pot + pts) - keep);
  }
  return top;
}

/* Restliche Karten passend zum bisherigen Spiel zufällig verteilen */
function sample(s, p, unknown, voids, rand) {
  const need = s.hands.map((h, q) => q === p ? 0 : h.length);
  for (let tries = 0; tries < 12; tries++) {
    const hands = s.hands.map((h, q) => q === p ? h.slice() : []), strict = tries < 11;
    const cards = unknown.map(c => [rand() + (strict ? [0, 1, 2, 3].filter(q => need[q] && !voids[q].has(c)).length : 0), c]).sort((a, b) => a[0] - b[0]);
    let good = true;
    for (const [, c] of cards) {
      let sum = 0; const w = need.map((n, q) => { const k = strict && voids[q].has(c) ? 0 : n - hands[q].length; const x = q === p ? 0 : k; sum += x; return x; });
      if (sum <= 0) { good = false; break; }
      let r = rand() * sum, q = 0; while (q < 3 && (r -= w[q]) >= 0) q++;
      while (!w[q]) q = (q + 1) % 4;
      hands[q].push(c);
    }
    if (good) return hands;
  }
}
/* Karten, die ein Spieler nach seinem bisherigen Spiel nicht haben kann */
function voidsOf(s) {
  const v = [0, 1, 2, 3].map(() => new Set());
  for (const { lead, cards } of [...s.tricks, { lead: s.lead, cards: s.trick }]) {
    if (!cards.length) continue;
    const f = suitOf(cards[0]);
    cards.forEach((c, k) => { if (k && suitOf(c) !== f && suitOf(c) !== s.trump) for (let x = f * 9; x < f * 9 + 9; x++) if (f !== s.trump || rankOf(x) !== UNDER) v[(lead + k) % 4].add(x); });
  }
  return v;
}
/* Rest der Runde nach Faustregeln ausspielen; Rückgabe: Punktevorsprung von Team team */
function playOut(hands, trick, lead, t, gone, team) {
  let diff = 0, won = 0;
  hands = hands.map(h => h.slice()); trick = trick.slice(); gone = gone.slice();
  let p = (lead + trick.length) % 4, tricks = 0;
  while (hands[p].length || trick.length) {
    while (trick.length < 4) { const c = choose(hands[p], trick, t, gone); hands[p].splice(hands[p].indexOf(c), 1); trick.push(c); gone[c] = 1; p = (p + 1) % 4; }
    p = lead = (lead + best(trick, t)) % 4;
    let pts = hands[p].length ? 0 : 5; for (const c of trick) pts += points(c, t);
    diff += p % 2 === team ? pts : -pts; tricks++; if (p % 2 === team) won++;
    trick = [];
  }
  if (tricks === 9) diff += won === 9 ? 100 : won === 0 ? -100 : 0;
  return diff;
}

/* Grobe Güte der eigenen Hand für eine Ansage */
function rateTrump(hand, t) {
  let v = 0;
  for (let f = 0; f < 4; f++) {
    const r = hand.filter(c => suitOf(c) === f).map(rankOf);
    if (f === t) { v += r.length * 9 + (r.includes(UNDER) ? 24 : 0) + (r.includes(NINE) ? (r.length > 2 ? 14 : 7) : 0) + (r.includes(8) ? 7 : 0); continue; }
    if (t < 4) { v += r.includes(8) ? 9 + (r.includes(7) ? 3 : 0) : 0; continue; }
    for (let k = 0, run = true; k < 9; k++) { const has = r.includes(t === OBEN ? 8 - k : k); run = run && has; v += run ? 14 - k : has && k < 3 ? 3 : 0; }
  }
  return v;
}

function chooseTrump(s, p, level, rand, deals) {
  const hand = s.hands[p], modes = [0, 1, 2, 3, OBEN, UNDEN], team = p % 2;
  let l;
  if (level === 'hard') {
    const gone = new Uint8Array(36), unknown = Array.from({ length: 36 }, (_, c) => c).filter(c => !hand.includes(c)), none = [0, 1, 2, 3].map(() => new Set()), sum = modes.map(() => 0);
    for (let k = 0; k < deals; k++) { const h = sample(s, p, unknown, none, rand); modes.forEach(t => { sum[t] += playOut(h, [], s.caller, t, gone, team); }); }
    l = modes.map(t => [sum[t] / deals * factor(s.opts, t), t]);
  } else l = modes.map(t => [rateTrump(hand, t) * (s.opts.multi ? .7 + .3 * factor(s.opts, t) : 1) + (level === 'easy' ? rand() * 40 : 0), t]);
  l.sort((a, b) => b[0] - a[0]);
  const limit = level === 'hard' ? (s.opts.multi ? 70 : 38) : s.opts.multi ? 85 : 66;
  return !s.pushed && l[0][0] < limit ? { type: 'push' } : { type: 'trump', t: l[0][1] };
}

export default {
  act(s, p, level, { rand = Math.random, online = false } = {}) {
    if (s.stage === 'trump') return chooseTrump(s, p, level, rand, online ? 16 : 200);
    const hand = s.hands[p], l = allowed(hand, s.trick, s.trump), gone = seenCards(s);
    if (l.length === 1) return { type: 'play', c: l[0] };
    if (level === 'easy' && rand() < .6) return { type: 'play', c: pick(l, rand) };
    if (level !== 'hard') return { type: 'play', c: choose(hand, s.trick, s.trump, gone, l) };

    const unknown = Array.from({ length: 36 }, (_, c) => c).filter(c => !gone[c] && !hand.includes(c)), voids = voidsOf(s), sum = l.map(() => 0);
    for (let k = 0, n = online ? 30 : 300; k < n; k++) {
      const hands = sample(s, p, unknown, voids, rand);
      l.forEach((c, i) => {
        const h = hands.slice(); h[p] = hand.filter(x => x !== c);
        const g = gone.slice(); g[c] = 1;
        sum[i] += playOut(h, [...s.trick, c], s.lead, s.trump, g, p % 2);
      });
    }
    return { type: 'play', c: l[sum.indexOf(Math.max(...sum))] };
  }
};
