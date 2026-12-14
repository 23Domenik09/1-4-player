/* Galgenmännchen – Bot. Leicht rät nach Gefühl, mittel nach der Häufigkeit der Buchstaben,
   schwer vergleicht mit der Wortliste und rät das ganze Wort, sobald nur noch eines passt. */
import { pick } from '../../core/search.js';
import { LETTERS, WORDS } from './rules.js';

const COMMON = 'ENRISTALHUKDOGBMFCPZWÄÜVÖJYXQ'; // häufige Buchstaben in deutschen Hauptwörtern zuerst
const KNOWN = 6; // von zehn Wörtern der Liste fallen dem Bot pro Runde nur so viele ein

function fitting(v) {
  return WORDS.filter(([w, topic], i) => (i * 7 + v.no * 3) % 10 < KNOWN && w.length === v.shown.length && (!v.topic || v.topic === topic) && !v.badWords.includes(w)
    && [...w].every((l, i) => v.shown[i] === null ? !v.tried.includes(l) : v.shown[i] === l)).map(x => x[0]);
}

export default {
  act(v, p, level, { rand = Math.random } = {}) {
    if (v.stage === 'set') return { type: 'set', word: pick(WORDS, rand)[0] };
    const free = [...COMMON].filter(l => !v.tried.includes(l)), letter = l => ({ type: 'letter', l });
    if (level === 'easy') return letter(rand() < .45 ? pick([...LETTERS].filter(l => !v.tried.includes(l)), rand) : free[Math.floor(rand() ** 2 * Math.min(8, free.length))]);
    const list = fitting(v), open = v.shown.filter(x => x === null).length;
    if (level === 'normal' && (list.length !== 1 || open > 3)) return letter(free[Math.floor(rand() ** 2 * Math.min(4, free.length))]);
    if (list.length === 1) return { type: 'solve', word: list[0] };
    if (!list.length) return letter(free[0]); // ausgedachtes Wort, das nicht in der Liste steht
    const count = l => list.filter(w => w.includes(l)).length + rand() * .5;
    return letter(free.map(l => [count(l), l]).sort((a, b) => b[0] - a[0])[0][1]);
  }
};
