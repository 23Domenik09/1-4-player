/* Wissensquiz – Bot: «weiss» die Antwort je nach Stärke und Schwierigkeit der Frage mit einer bestimmten Wahrscheinlichkeit */
import { pick } from '../../core/search.js';
import { QUESTIONS } from './rules.js';

const KNOWS = { easy: [.5, .3, .15], normal: [.72, .52, .35], hard: [.94, .82, .68] };

export default {
  act(v, p, level, { rand = Math.random, late = false } = {}) {
    if (late) return { type: 'pass' }; // Zeit abgelaufen: nicht für den Menschen raten
    const known = QUESTIONS.find(q => q.f === v.q.f), right = known ? v.q.a.indexOf(known.a[0]) : -1, knows = right >= 0 && rand() < KNOWS[level][v.q.s - 1];
    if (v.opts.mode === 'buzzer' && v.buzz === null) return { type: knows || rand() < .12 ? 'buzz' : 'pass' };
    /* Wer gebuzzert hat, war sich meistens sicher */
    if (knows || (v.buzz === p && right >= 0 && rand() < .75)) return { type: 'answer', i: right };
    return { type: 'answer', i: pick([0, 1, 2, 3].filter(i => !v.no.includes(i) && i !== right), rand) };
  }
};
