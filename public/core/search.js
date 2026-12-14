/* Minimax mit Alpha-Beta für Brettspiele zu zweit (Bots). Sucht schrittweise tiefer, bis Tiefe oder Rechenbudget erreicht sind.

   game = {
     moves(s)      Züge des Spielers s.cur, gute zuerst
     play(s, m)    neuer Zustand (s bleibt unverändert); s.cur bleibt gleich, wenn derselbe Spieler nochmals zieht
     score(s, p)   Bewertung aus Sicht von p
     loud(s)       optional: Züge, die am Ende der Suchtiefe noch zu Ende gerechnet werden (Schlagfolgen) }
   Zustände brauchen cur, over (Partie beendet) und winner (Spieler oder null). */
const WIN = 1e6, EXTRA = -8;

export function bestMove(game, start, { depth = 3, nodes = Infinity, noise = 0, rand = Math.random } = {}) {
  let left = nodes, stop = false;

  function search(s, d, a, b) {
    if (--left < 0) { stop = true; return 0; }
    if (s.over) return s.winner === null ? 0 : (s.winner === s.cur ? 1 : -1) * (WIN + d);
    let list;
    if (d > 0) list = game.moves(s);
    else { list = game.loud && d > EXTRA ? game.loud(s) : []; if (!list.length) return game.score(s, s.cur); }
    for (const m of list) {
      const v = follow(s, m, d, a, b);
      if (stop) return 0;
      if (v > a) a = v;
      if (a >= b) break;
    }
    return a;
  }
  function follow(s, m, d, a, b) {
    const n = game.play(s, m);
    return n.cur === s.cur ? search(n, d - 1, a, b) : -search(n, d - 1, -b, -a);
  }

  let moves = game.moves(start), scored = [];
  if (moves.length === 1) return moves[0];
  for (let d = 1; d <= depth && !stop; d++) {
    const now = []; let top = -WIN * 2;
    for (const m of moves) {
      const v = follow(start, m, d, top - noise - 1, WIN * 2);
      if (stop) break;
      now.push([m, v]);
      if (v > top) top = v;
    }
    if (!now.length) break;
    scored = now.sort((x, y) => y[1] - x[1]);
    const done = new Set(now.map(x => x[0]));
    moves = [...now.map(x => x[0]), ...moves.filter(m => !done.has(m))];
    if (Math.abs(top) > WIN - 100) break; // Sieg oder Niederlage steht fest
  }
  if (!scored.length) return moves[0];
  const good = scored.filter(x => x[1] >= scored[0][1] - noise).map(([m, v]) => [m, v + rand() * noise]);
  return good.reduce((x, y) => y[1] > x[1] ? y : x)[0];
}

export const pick = (list, rand) => list[Math.floor(rand() * list.length)];
