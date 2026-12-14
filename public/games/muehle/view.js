/* Mühle – Darstellung */
import { svg, html } from '../../core/util.js';
import { createBoard, stone } from '../../core/board.js';

export const prompt = ({ view, seat }) => view.take ? 'Mühle! Nimm einen gegnerischen Stein.' : view.hand[seat] ? 'Setze einen Stein.' : 'Ziehe einen Stein.';
export const describe = (ev, name) => `${name(ev.p)} ${ev.k === 'take' ? 'nimmt einen Stein.' : (ev.k === 'place' ? 'setzt' : 'zieht') + (ev.closed ? ' und schliesst eine Mühle!' : '.')}`;
export const sound = ev => ev.k === 'take' ? 'hit' : 'place';

const CORNERS = [[-1, -1], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0]];
const spots = Array.from({ length: 24 }, (_, c) => { const d = [300, 200, 100][Math.floor(c / 8)], [x, y] = CORNERS[c % 8]; return { x: 360 + x * d, y: 360 + y * d }; });

export function mount(root, ctx) {
  const lines = [300, 200, 100].map(d => svg('rect', { x: 360 - d, y: 360 - d, width: d * 2, height: d * 2, class: 'mill-line' }));
  const board = createBoard({
    w: 720, h: 720, r: 48, round: true, spots, cls: 'mill',
    back: [...lines, svg('path', { d: 'M360,60V260M360,460V660M60,360H260M460,360H660', class: 'mill-line' }), ...spots.map(({ x, y }) => svg('circle', { cx: x, cy: y, r: 11, class: 'mill-dot' }))],
    draw: code => stone(+code, 38),
    label: c => { const x = ctx.view.board[c]; return `Punkt ${c + 1}` + (x === null ? ', frei' : `, Stein von ${ctx.name(x)}`); },
    act: ctx.act
  });
  const hand = html('p', 'score');
  root.append(hand, board.el);
  return {
    update(fresh) {
      const v = ctx.view;
      board.update({
        codes: v.board.map(x => x === null ? null : String(x)), last: v.last,
        moves: fresh.filter(e => e.k !== 'place').map(e => e.k === 'take' ? { from: e.take, to: e.take, gone: [e.take] } : { from: e.from, to: e.to }),
        offers: ctx.legal().map(a => ({ from: a.from, to: a.type === 'take' ? a.c : a.to, a }))
      });
      hand.textContent = v.hand[0] + v.hand[1] ? 'Noch zu setzen: ' + [0, 1].map(p => `${ctx.name(p)} ${v.hand[p]}`).join(' · ') : 'Steine: ' + [0, 1].map(p => `${ctx.name(p)} ${v.board.filter(x => x === p).length}`).join(' · ');
    }
  };
}
