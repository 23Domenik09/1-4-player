/* Kästchenspiel – Darstellung */
import { svg, html, press } from '../../core/util.js';

export const prompt = () => 'Ziehe eine Linie.';
export const describe = (ev, name) => ev.won ? `${name(ev.p)} schliesst ${ev.won === 1 ? 'ein Kästchen' : 'zwei Kästchen'}.` : `${name(ev.p)} zieht eine Linie.`;
export const sound = ev => ev.won ? 'hit' : 'place';

export function mount(root, ctx) {
  const w = ctx.view.size, size = w * 100 + 60, at = i => 30 + i * 100;
  const score = html('p', 'score');
  const boxes = Array.from({ length: w * w }, (_, b) => {
    const el = svg('g', { transform: `translate(${at(b % w)} ${at(Math.floor(b / w))})`, class: 'box' }, svg('rect', { x: 8, y: 8, width: 84, height: 84, rx: 8 }), svg('text', { x: 50, y: 66 }));
    return el;
  });
  const lines = ctx.view.lines.map((_, e) => {
    const flat = e < w * (w + 1), k = flat ? e : e - w * (w + 1), cols = flat ? w : w + 1, x = at(k % cols), y = at(Math.floor(k / cols));
    const el = svg('g', { class: 'box-line', transform: `translate(${x} ${y})` + (flat ? '' : ' rotate(90)'), role: 'button' },
      svg('path', { d: 'M8,0L50,-34L92,0L50,34Z', class: 'area' }), svg('line', { x1: 10, x2: 90, y1: 0, y2: 0 }));
    el.setAttribute('aria-label', `${flat ? 'Waagrechte' : 'Senkrechte'} Linie, Zeile ${Math.floor(k / cols) + 1}, Spalte ${k % cols + 1}`);
    press(el, () => { if (ctx.legal().some(a => a.e === e)) ctx.act({ type: 'line', e }); });
    return el;
  });
  const dots = Array.from({ length: (w + 1) ** 2 }, (_, i) => svg('circle', { cx: at(i % (w + 1)), cy: at(Math.floor(i / (w + 1))), r: 9, class: 'box-dot' }));
  root.append(score, svg('svg', { viewBox: `0 0 ${size} ${size}`, class: 'surface boxes', 'aria-label': 'Spielbrett' }, svg('rect', { width: size, height: size, rx: 18, class: 'boxes-back' }), ...boxes, ...lines, ...dots));
  return {
    update() {
      const v = ctx.view, can = ctx.canAct;
      score.textContent = v.scores.map((x, p) => `${ctx.name(p)}: ${x}`).join(' · ');
      boxes.forEach((el, b) => { const p = v.boxes[b]; el.setAttribute('class', 'box' + (p === null ? '' : ` won p${p}`)); el.lastChild.textContent = p === null ? '' : ctx.name(p).replace(/^(Bot|Spieler) /, '')[0].toUpperCase(); });
      lines.forEach((el, e) => {
        const p = v.lines[e], on = can && p === null;
        el.setAttribute('class', 'box-line' + (p === null ? '' : ` drawn p${p}`) + (on ? ' can' : '') + (v.last === e ? ' last' : ''));
        el.setAttribute('tabindex', on ? 0 : -1); el.setAttribute('aria-disabled', !on);
      });
    }
  };
}
