/* Tic-Tac-Toe – Darstellung (klassisch und Ultimate) */
import { svg, press } from '../../core/util.js';

const PLACES = ['oben links', 'oben Mitte', 'oben rechts', 'Mitte links', 'Mitte', 'Mitte rechts', 'unten links', 'unten Mitte', 'unten rechts'];
export const prompt = ({ view }) => !view.small ? 'Setze dein Zeichen.' : view.next === null ? 'Setze auf ein beliebiges offenes Brett.' : `Setze auf dem Brett ${PLACES[view.next]}.`;
export const describe = (ev, name) => ev.won ? `${name(ev.p)} gewinnt das Brett ${PLACES[Math.floor(ev.c / 9)]}!` : null;
export const sound = ev => ev.won ? 'good' : 'place';

/* Kreuz für Spieler 1, Kreis für Spieler 2, gezeichnet in ein Feld von 100 × 100 */
const sign = p => svg('g', { class: `ttt-sign p${p}` }, p === 0 ? svg('path', { d: 'M24,24L76,76M76,24L24,76' }) : svg('circle', { cx: 50, cy: 50, r: 29 }));
const grid = cls => svg('path', { d: 'M100,4V296M200,4V296M4,100H296M4,200H296', class: cls });
const pos = i => [i % 3 * 100, Math.floor(i / 3) * 100];

export function mount(root, ctx) {
  const big = !!ctx.view.small, cells = [], boards = [];
  function board(b) {
    const g = svg('g'), back = svg('rect', { x: -6, y: -6, width: 312, height: 312, rx: 14, class: 'ttt-board' });
    g.append(back, grid('ttt-grid'));
    for (let i = 0; i < 9; i++) {
      const c = b * 9 + i, [x, y] = pos(i), mark = svg('g'), el = svg('g', { class: 'ttt-cell', transform: `translate(${x} ${y})`, role: 'button' }, svg('rect', { x: 6, y: 6, width: 88, height: 88, rx: 8, class: 'area' }), mark);
      press(el, () => { if (ctx.legal().some(a => a.c === c)) ctx.act({ type: 'place', c }); });
      cells[c] = { el, mark, x: null }; g.append(el);
    }
    const over = svg('g', { class: 'ttt-over', transform: 'scale(3)' }); g.append(over);
    boards[b] = { g, over, won: null };
    return g;
  }
  const strike = svg('g');
  let el;
  if (big) {
    el = svg('svg', { viewBox: '0 0 1080 1080', class: 'surface ttt ultimate', 'aria-label': 'Spielbrett' });
    for (let b = 0; b < 9; b++) { const g = board(b); g.setAttribute('transform', `translate(${30 + b % 3 * 360} ${30 + Math.floor(b / 3) * 360})`); el.append(g); }
    el.append(strike);
  } else el = svg('svg', { viewBox: '-10 -10 320 320', class: 'surface ttt', 'aria-label': 'Spielbrett' }, board(0), strike);
  root.append(el);

  return {
    update() {
      const v = ctx.view, can = new Set(ctx.legal().map(a => a.c));
      cells.forEach((x, c) => {
        const p = v.cells[c], on = can.has(c);
        if (p !== null && x.x === null) { x.x = p; x.mark.append(sign(p)); }
        x.el.setAttribute('class', 'ttt-cell' + (on ? ' can' : '') + (v.last === c ? ' last' : ''));
        x.el.setAttribute('tabindex', on ? 0 : -1); x.el.setAttribute('aria-disabled', !on);
        x.el.setAttribute('aria-label', (big ? `Brett ${PLACES[Math.floor(c / 9)]}, Feld ` : 'Feld ') + PLACES[c % 9] + (p === null ? '' : `, ${ctx.name(p)}`));
      });
      if (big) boards.forEach((x, b) => {
        const w = v.small[b], open = v.phase !== 'end' && w === null && (v.next === null || v.next === b);
        x.g.setAttribute('class', 'ttt-small' + (open ? ` open p${v.cur}` : '') + (w === null ? '' : w < 0 ? ' draw' : ` won p${w}`));
        if (w !== null && x.won === null) { x.won = w; if (w >= 0) x.over.append(sign(w)); }
      });
      if (v.line && !strike.firstChild) {
        const size = big ? 360 : 100, mid = i => [pos(i)[0] / 100 * size + (big ? 180 : 50), pos(i)[1] / 100 * size + (big ? 180 : 50)], [a, , c] = v.line.map(mid);
        strike.append(svg('line', { x1: a[0], y1: a[1], x2: c[0], y2: c[1], class: 'ttt-strike' }));
      }
    }
  };
}
