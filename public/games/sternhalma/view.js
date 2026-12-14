/* Sternhalma – Darstellung. Das Brett wird so gedreht, dass die eigene Ecke unten liegt. */
import { svg } from '../../core/util.js';
import { createBoard, stone } from '../../core/board.js';
import { CELLS, NEXT, DEPTH, homeOf, goalOf } from './rules.js';

export const prompt = () => 'Wähle einen Stein.';
export const describe = (ev, name) => ev.k === 'done' ? `${name(ev.p)} ist am Ziel!` : ev.k === 'pass' ? `${name(ev.p)} kann nicht ziehen.` : ev.path.length > 1 ? `${name(ev.p)} springt ${ev.path.length}-mal.` : `${name(ev.p)} zieht.`;
export const sound = ev => ev.k === 'move' ? 'place' : null;

const W = 1340, H = 1500;

export function mount(root, ctx) {
  const n = ctx.view.n, turn = -homeOf(n, ctx.home || 0) * Math.PI / 3;
  const spots = CELLS.map(([x, y, z]) => { const a = (y - z) * 50, b = x * 86.6; return { x: W / 2 + a * Math.cos(turn) - b * Math.sin(turn), y: H / 2 + a * Math.sin(turn) + b * Math.cos(turn) }; });
  const cornerOwner = Array.from({ length: n }, (_, p) => homeOf(n, p));
  const lines = NEXT.flatMap((l, c) => l.filter(m => m > c).map(m => `M${spots[c].x.toFixed(1)},${spots[c].y.toFixed(1)}L${spots[m].x.toFixed(1)},${spots[m].y.toFixed(1)}`)).join('');
  const holes = spots.map(({ x, y }, c) => { const p = cornerOwner.findIndex(k => DEPTH[k][c] >= 5); return svg('circle', { cx: x, cy: y, r: 34, class: 'star-hole' + (p >= 0 ? ` own p${p}` : '') }); });
  const board = createBoard({
    w: W, h: H, r: 46, round: true, quiet: true, spots, cls: 'star', back: [svg('path', { d: lines, class: 'star-lines' }), ...holes],
    draw: code => stone(+code, 39),
    label: c => { const x = ctx.view.board[c]; return `Feld ${c + 1}` + (x === null ? '' : `, Stein von ${ctx.name(x)}`) + (ctx.seat !== null && DEPTH[goalOf(n, ctx.seat)][c] >= 5 ? ', Zielecke' : ''); },
    act: ctx.act
  });
  root.append(board.el);
  return {
    update(fresh) {
      const v = ctx.view;
      board.update({ codes: v.board.map(x => x === null ? null : String(x)), moves: fresh.filter(e => e.k === 'move'), offers: ctx.legal().map(a => ({ from: a.from, to: a.to, a })), last: v.last || [] });
    }
  };
}
