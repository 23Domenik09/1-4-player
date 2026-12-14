/* Reversi – Darstellung */
import { svg, html } from '../../core/util.js';
import { createBoard, stone, gridSpots } from '../../core/board.js';
import { count } from './rules.js';

export const prompt = () => 'Lege einen Stein.';
export const describe = (ev, name) => `${name(ev.p)} dreht ${ev.n === 1 ? 'einen Stein' : ev.n + ' Steine'} um.` + (ev.pass ? ` ${name(1 - ev.p)} kann nicht legen und setzt aus.` : '');
export const sound = () => 'place';

export function mount(root, ctx) {
  const n = ctx.view.size, size = n * 100;
  const lines = Array.from({ length: n - 1 }, (_, i) => `M${(i + 1) * 100},0V${size}M0,${(i + 1) * 100}H${size}`).join('');
  const board = createBoard({
    w: size, h: size, r: 50, spots: gridSpots(n), cls: 'reversi', back: [svg('rect', { width: size, height: size, class: 'reversi-back' }), svg('path', { d: lines, class: 'reversi-lines' })],
    draw: code => stone(+code, 41),
    label: c => { const x = ctx.view.board[c]; return `Feld ${String.fromCharCode(97 + c % n)}${n - Math.floor(c / n)}` + (x === null ? '' : `, Stein von ${ctx.name(x)}`); },
    act: ctx.act
  });
  const score = html('p', 'score');
  root.append(score, board.el);
  return {
    update() {
      const v = ctx.view;
      board.update({ codes: v.board.map(x => x === null ? null : String(x)), offers: ctx.legal().map(a => ({ to: a.c, a })), last: v.last === null ? [] : [v.last] });
      score.textContent = [0, 1].map(p => `${ctx.name(p)}: ${count(v, p)}`).join(' · ');
    }
  };
}
