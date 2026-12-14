/* Dame – Darstellung */
import { svg, html } from '../../core/util.js';
import { createBoard, stone, checkered, gridSpots } from '../../core/board.js';

export function prompt({ view, legal }) {
  if (view.chain !== null) return view.opts.mustHit ? 'Schlage weiter.' : 'Du kannst weiterschlagen.';
  return view.opts.mustHit && legal().some(a => jumps(view, a)) ? 'Du musst schlagen.' : 'Wähle einen Stein.';
}
export const describe = (ev, name) => `${name(ev.p)} ${ev.hit !== null ? 'schlägt' : 'zieht'}` + (ev.crown ? ' und bekommt eine Dame!' : '.');
export const sound = ev => ev.hit !== null ? 'hit' : 'place';

/* Liegt zwischen Start und Ziel eine Figur? */
function jumps(v, { from, to }) {
  const n = v.size, dr = Math.sign(Math.floor(to / n) - Math.floor(from / n)), dc = Math.sign(to % n - from % n);
  for (let c = from + dr * n + dc; c !== to; c += dr * n + dc) if (v.board[c] !== null) return true;
  return false;
}
const crown = () => svg('path', { d: 'M-18,10 L-22,-12 L-9,-2 L0,-18 L9,-2 L22,-12 L18,10 Z', class: 'crown' });

export function mount(root, ctx) {
  const n = ctx.view.size;
  const board = createBoard({
    w: n * 100, h: n * 100, r: 50, spots: gridSpots(n, ctx.home === 1), back: checkered(n),
    draw: code => [...stone(+code[0], 40), ...(code[1] ? [crown()] : [])],
    label: c => { const x = ctx.view.board[c]; return `Feld ${String.fromCharCode(97 + c % n)}${n - Math.floor(c / n)}` + (x === null ? '' : `, ${x > 1 ? 'Dame' : 'Stein'} von ${ctx.name(x & 1)}`); },
    act: ctx.act
  });
  const stop = html('button', 'btn', 'Zug beenden'); stop.type = 'button'; stop.onclick = () => ctx.act({ type: 'stop' });
  root.append(board.el, stop);
  return {
    update(fresh) {
      const v = ctx.view, l = ctx.legal();
      board.update({
        codes: v.board.map(x => x === null ? null : (x & 1) + (x > 1 ? 'K' : '')),
        moves: fresh.map(e => ({ from: e.from, to: e.to, gone: e.hit === null ? [] : [e.hit] })),
        offers: l.filter(a => a.type === 'move').map(a => ({ from: a.from, to: a.to, a })), last: v.last || []
      });
      stop.hidden = !l.some(a => a.type === 'stop');
    }
  };
}
