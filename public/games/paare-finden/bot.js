/* Paare finden – Bot: erinnert sich nur an Karten, die schon offen lagen, und vergisst sie je nach Stärke wieder */
import { pick } from '../../core/search.js';

const MEMORY = { easy: 4, normal: 16, hard: 150 }; // je grösser, desto länger bleibt eine Karte im Gedächtnis

export default {
  act(v, p, level, { rand = Math.random } = {}) {
    const down = v.owner.map((_, c) => c).filter(c => v.owner[c] === null && !v.up.includes(c)), known = new Map();
    for (const c of down) {
      const s = v.seen[c]; if (!s || rand() > Math.exp(-(v.turn - s[1]) / MEMORY[level])) continue;
      known.set(s[0], [...(known.get(s[0]) || []), c]);
    }
    const flip = c => ({ type: 'flip', c }), unseen = down.filter(c => !v.seen[c]), other = () => flip(pick(unseen.length ? unseen : down, rand));
    if (v.up.length) { const mate = known.get(v.cards[v.up[0]]); return mate ? flip(mate[0]) : other(); }
    const pair = [...known.values()].find(l => l.length === 2);
    return pair ? flip(pair[0]) : other();
  }
};
