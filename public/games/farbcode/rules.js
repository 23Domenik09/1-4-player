/* Farbcode knacken – Spielregeln. Code = Liste von Farben 0 … colors-1.
   codes[p] = geheimer Code von Spieler p, guesses[p] = Versuche von p am Code des anderen: { g, hit, near } */
import { makeRules, fail, event } from '../../core/rules-kit.js';

/* Hinweise: hit = richtige Farbe am richtigen Platz, near = richtige Farbe am falschen Platz */
export function feedback(code, g) {
  const a = [0, 0, 0, 0, 0, 0, 0, 0], b = [0, 0, 0, 0, 0, 0, 0, 0]; let hit = 0, near = 0;
  for (let i = 0; i < code.length; i++) if (code[i] === g[i]) hit++; else { a[code[i]]++; b[g[i]]++; }
  for (let i = 0; i < 8; i++) near += Math.min(a[i], b[i]);
  return { hit, near };
}
function check(code, o, secret) {
  if (!Array.isArray(code) || code.length !== o.pos || code.some(x => !Number.isInteger(x) || x < 0 || x >= o.colors)) fail('Der Farbcode ist nicht vollständig.');
  if (secret && !o.repeat && new Set(code).size < code.length) fail('Jede Farbe darf nur einmal vorkommen.');
  return code.slice();
}

export default makeRules({
  setup(s) {
    s.stage = 'set'; s.public = false; s.first = s.cur;
    s.codes = [null, null]; s.ready = [false, false]; s.guesses = [[], []]; s.solved = [false, false];
  },
  actors: s => s.stage === 'set' ? [0, 1].filter(p => !s.ready[p]) : [s.cur],
  legal: () => [], // zu viele Möglichkeiten für eine Liste
  actions: {
    set(s, p, a) {
      if (s.stage !== 'set') fail('Der Code steht schon fest.');
      s.codes[p] = check(a.code, s.opts, true); s.ready[p] = true;
      event(s, { k: 'set', p });
      if (s.ready[0] && s.ready[1]) { s.stage = 'guess'; s.public = true; }
    },
    guess(s, p, a) {
      if (s.stage !== 'guess') fail('Zuerst legen beide ihren Code fest.');
      const g = check(a.code, s.opts, false), r = { g, ...feedback(s.codes[1 - p], g) };
      s.guesses[p].push(r); s.solved[p] = r.hit === s.opts.pos;
      event(s, { k: 'guess', p, hit: r.hit, near: r.near, solved: s.solved[p], n: s.guesses[p].length });
      if (p !== s.first && (s.solved[0] || s.solved[1] || s.guesses[p].length >= s.opts.tries)) { s.phase = 'end'; s.public = false; } else s.cur = 1 - p;
    }
  },
  mask(v, p) { if (v.phase !== 'end') v.codes = v.codes.map((c, q) => q === p ? c : null); },
  places: s => s.solved[0] === s.solved[1] ? [[0, 1]] : s.solved[0] ? [[0], [1]] : [[1], [0]]
});
