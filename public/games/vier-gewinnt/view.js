/* Vier gewinnt – Darstellung (SVG, ein Feld = 100 Einheiten) */
import { svg, press } from '../../core/util.js';
import { asset } from '../../assets.js';

export const prompt = () => 'Wähle eine Spalte.';
export const describe = (ev, name) => `${name(ev.p)} spielt einen Stein.`;
export const sound = () => 'place';

export function mount(root, ctx) {
  const { cols, rows } = ctx.view, W = cols * 100, H = rows * 100;
  const at = c => ({ cx: (c % cols) * 100 + 50, cy: Math.floor(c / cols) * 100 + 50 });
  const mask = svg('mask', { id: 'v4-holes' }, svg('rect', { width: W, height: H, fill: '#fff' }), ...Array.from({ length: cols * rows }, (_, c) => svg('circle', { ...at(c), r: 40, fill: '#000' })));
  const discs = svg('g'), hints = svg('g'), marks = svg('g');
  const hits = Array.from({ length: cols }, (_, col) => {
    const r = svg('rect', { x: col * 100, y: 0, width: 100, height: H, class: 'v4-col', role: 'button', 'aria-label': 'Spalte ' + (col + 1) });
    press(r, () => { if (ctx.legal().some(a => a.col === col)) ctx.act({ type: 'drop', col }); });
    return r;
  });
  root.append(svg('svg', { viewBox: `0 0 ${W} ${H}`, class: 'surface v4', 'aria-label': 'Spielbrett' }, svg('defs', {}, mask), svg('rect', { width: W, height: H, class: 'v4-back' }), discs, hints, svg('rect', { width: W, height: H, rx: 20, class: 'v4-board', mask: 'url(#v4-holes)' }), marks, ...hits));

  const drawn = new Map();
  function disc(c, p, fresh) {
    const src = asset('stein.' + (p + 1)), { cx, cy } = at(c);
    const g = svg('g', { class: `v4-disc p${p}` + (fresh ? ' drop' : '') }, src ? svg('image', { href: src, x: cx - 43, y: cy - 43, width: 86, height: 86 }) : svg('circle', { cx, cy, r: 43 }));
    if (!src && p === 1) g.append(svg('circle', { cx, cy, r: 20, class: 'v4-ring' })); // auch ohne Farbe unterscheidbar
    g.style.setProperty('--from', -(cy + 50) + 'px');
    return g;
  }
  return {
    update(fresh) {
      const v = ctx.view, open = new Set(ctx.legal().map(a => a.col));
      v.grid.forEach((p, c) => { if (p !== null && !drawn.has(c)) { const g = disc(c, p, fresh.some(e => e.c === c)); drawn.set(c, g); discs.append(g); } });
      hints.replaceChildren();
      hits.forEach((r, col) => {
        const on = open.has(col);
        r.classList.toggle('can', on);
        r.setAttribute('tabindex', on ? 0 : -1); r.setAttribute('aria-disabled', !on);
        if (!on) return;
        let row = rows - 1; while (v.grid[row * cols + col] !== null) row--;
        hints.append(svg('circle', { ...at(row * cols + col), r: 14, class: `v4-hint p${ctx.seat}` }));
      });
      marks.replaceChildren(...(v.win || (v.last === null ? [] : [v.last])).map(c => svg('circle', { ...at(c), r: 41, class: v.win ? 'v4-win' : 'v4-last' })));
    }
  };
}
