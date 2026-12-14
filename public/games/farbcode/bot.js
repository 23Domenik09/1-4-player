/* Farbcode knacken – Bot. Er kennt nur seine Versuche und die Hinweise dazu.
   Leicht beachtet nur die letzten zwei Hinweise, mittel übersieht manchmal den ersten, schwer beachtet alle und wählt den Versuch, der am meisten verrät. */
import { pick } from '../../core/search.js';
import { feedback } from './rules.js';

function random(o, rand) {
  const c = [], pool = Array.from({ length: o.colors }, (_, i) => i);
  while (c.length < o.pos) { const i = Math.floor(rand() * pool.length); c.push(pool[i]); if (!o.repeat) pool.splice(i, 1); }
  return c;
}
/* Alle Codes, die zu den Hinweisen passen */
function matching(o, hints) {
  const out = [], code = Array(o.pos).fill(0), total = o.colors ** o.pos;
  for (let k = 0; k < total; k++) {
    let x = k, used = 0, ok = true;
    for (let i = 0; i < o.pos; i++) { const c = x % o.colors; code[i] = c; x = (x - c) / o.colors; if (used & 1 << c && !o.repeat) ok = false; used |= 1 << c; }
    for (let h = 0; ok && h < hints.length; h++) { const f = feedback(code, hints[h].g); ok = f.hit === hints[h].hit && f.near === hints[h].near; }
    if (ok) out.push(code.slice());
  }
  return out;
}

export default {
  act(v, p, level, { rand = Math.random } = {}) {
    const o = v.opts;
    if (v.stage === 'set') return { type: 'set', code: random(o, rand) };
    const all = v.guesses[p];
    if (!all.length) {
      if (level !== 'hard' || !o.repeat) return { type: 'guess', code: random(o, rand) };
      const [a, b, c] = random({ ...o, pos: 3, repeat: false }, rand); // zwei Paare verraten zu Beginn am meisten
      return { type: 'guess', code: o.pos === 4 ? [a, a, b, b] : [a, a, b, b, c] };
    }
    const list = matching(o, level === 'easy' ? all.slice(-2) : level === 'normal' && all.length > 1 && rand() < .35 ? all.slice(1) : all);
    if (level !== 'hard' || list.length < 3) return { type: 'guess', code: pick(list, rand) };
    /* Stichprobe: Welcher Versuch lässt im Schnitt am wenigsten Möglichkeiten übrig? */
    const sample = n => list.length <= n ? list : Array.from({ length: n }, () => pick(list, rand)), codes = sample(60);
    let best = null, low = Infinity;
    for (const g of sample(40)) {
      const groups = {}; let sum = 0;
      for (const c of codes) { const f = feedback(c, g), k = f.hit * 9 + f.near; sum += 2 * (groups[k] = (groups[k] || 0) + 1) - 1; }
      if (sum < low) { low = sum; best = g; }
    }
    return { type: 'guess', code: best };
  }
};
