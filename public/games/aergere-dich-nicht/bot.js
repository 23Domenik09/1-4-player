/* Ärgere-dich-nicht – Bot: bewertet jede mögliche Figur (schlagen, retten, Ziel, Fortschritt). */
import { movable, target, absPos, boardOf, isBench } from './rules.js';

/* Wie viele Gegner könnten eine Figur auf pos im nächsten Wurf treffen? */
function danger(s, p, pos) {
  const B = boardOf(s);
  if (pos < 0 || pos >= B.run) return 0;
  const abs = absPos(s, p, pos);
  if (s.opts.variant === 'eile' && isBench(abs)) return 0;
  let n = 0;
  s.pieces.forEach((row, q) => {
    if (q === p || s.done.includes(q)) return;
    for (const x of row) {
      if (x < 0) { if (pos !== 0 && absPos(s, q, 0) === abs) n++; continue; }
      if (x >= B.run) continue;
      const dist = (abs - absPos(s, q, x) + B.len) % B.len;
      if (dist >= 1 && dist <= 6 && x + dist < B.run) n++;
    }
  });
  return n;
}

export default {
  act(s, p, level, { rand = Math.random } = {}) {
    if (s.die === null) return { type: 'roll' };
    const l = movable(s, p, s.die), B = boardOf(s);
    if (level === 'easy' && rand() < 0.6) return { type: 'move', i: l[Math.floor(rand() * l.length)] };
    let best = l[0], bs = -Infinity;
    for (const i of l) {
      const pos = s.pieces[p][i], t = target(s, p, i, s.die);
      let sc = rand();
      if (level === 'hard') { // in Feldern gerechnet: erwarteter Gewinn minus erwarteter Verlust
        const worth = x => x + 8; // zurückgelegter Weg plus Wartezeit im Haus
        for (const [q, k] of t.hits) sc += worth(s.pieces[q][k]);
        sc += (danger(s, p, pos) * worth(pos) - danger(s, p, t.to) * worth(t.to)) / 6;
        sc += t.to * 0.1 + (t.to >= B.run && pos < B.run ? 10 : 0);
      } else { // mittel: schlägt gern und läuft mit der vordersten Figur, achtet aber nicht auf Gefahr
        sc += t.to * 0.15 + t.hits.length * 20;
      }
      if (sc > bs) { bs = sc; best = i; }
    }
    return { type: 'move', i: best };
  }
};
