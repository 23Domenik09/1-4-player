/* Kalaha – Darstellung. Die eigene Seite liegt unten, der eigene Speicher rechts. */
import { svg, press } from '../../core/util.js';
import { store } from './rules.js';

const STEP = 140, wait = ms => new Promise(r => setTimeout(r, ms));
export const prompt = () => 'Wähle eine Mulde.';
export function describe(ev, name) {
  if (ev.rest) return 'Eine Seite ist leer – die übrigen Kugeln werden verteilt.';
  if (ev.caught) return `${name(ev.p)} fängt ${ev.caught.n} Kugeln!`;
  return ev.again ? `${name(ev.p)} trifft den Speicher und ist nochmals dran.` : `${name(ev.p)} verteilt ${ev.path.length === 1 ? 'eine Kugel' : ev.path.length + ' Kugeln'}.`;
}
export const sound = ev => ev.caught ? 'hit' : 'place';

export function mount(root, ctx) {
  const base = ctx.home || 0;
  const spot = i => { const k = (i - base * 7 + 14) % 14; return k === 6 ? [750, 160] : k === 13 ? [50, 160] : k < 6 ? [150 + k * 100, 235] : [150 + (12 - k) * 100, 85]; };
  const pits = Array.from({ length: 14 }, (_, i) => {
    const [x, y] = spot(i), big = i % 7 === 6, low = !big && y > 160, p = i < 7 ? 0 : 1;
    const seeds = svg('g'), num = svg('text', { y: big ? 130 : low ? 66 : -54, class: 'pit-count' });
    const shape = big ? svg('rect', { x: -42, y: -105, width: 84, height: 210, rx: 42, class: 'pit-hole' }) : svg('circle', { r: 44, class: 'pit-hole' });
    const el = svg('g', { class: `pit p${p}` + (big ? ' store' : ''), transform: `translate(${x} ${y})` }, shape, seeds, num);
    if (!big) { el.setAttribute('role', 'button'); press(el, () => { if (ctx.legal().some(a => a.i === i)) ctx.act({ type: 'sow', i }); }); }
    return { el, seeds, num, big, i };
  });
  root.append(svg('svg', { viewBox: '0 0 800 320', class: 'kalaha', 'aria-label': 'Spielbrett' }, svg('rect', { width: 800, height: 320, rx: 40, class: 'kalaha-back' }), ...pits.map(x => x.el)));

  /* Kugeln spiralförmig anordnen; viele Kugeln werden kleiner gezeichnet */
  function fill({ seeds, num, big }, n) {
    num.textContent = n;
    const r = n > 16 ? 7 : 9, gap = n > 16 ? 7.2 : 10;
    seeds.replaceChildren(...Array.from({ length: n }, (_, k) => { const d = Math.sqrt(k + .4) * gap, t = k * 2.4; return svg('circle', { cx: Math.cos(t) * d * (big ? .78 : 1), cy: Math.sin(t) * d * (big ? 1.5 : 1), r, class: 'seed' }); }));
  }
  const show = counts => counts.forEach((n, i) => fill(pits[i], n));

  let run = 0;
  async function sow(ev, end) {
    const me = ++run, now = ev.before.slice();
    now[ev.i] = 0; show(now);
    for (const k of ev.path) { await wait(STEP); if (me !== run) return; now[k]++; fill(pits[k], now[k]); pits.forEach(x => x.el.classList.toggle('hot', x.i === k)); }
    await wait(ev.caught ? 450 : 150);
    if (me !== run) return;
    pits.forEach(x => x.el.classList.remove('hot'));
    if (ev.caught) { now[ev.caught.at] = now[ev.caught.over] = 0; now[store(ev.p)] += ev.caught.n; show(now); }
    if (ev.rest) { await wait(600); if (me !== run) return; }
    show(end);
  }
  return {
    update(fresh) {
      const v = ctx.view, can = new Set(ctx.legal().map(a => a.i)), ev = fresh.at(-1);
      if (ev) sow(ev, v.pits); else { run++; show(v.pits); }
      pits.forEach(({ el, i, big }) => {
        if (big) return el.setAttribute('aria-label', `Speicher von ${ctx.name(i < 7 ? 0 : 1)}: ${v.pits[i]}`);
        el.classList.toggle('can', can.has(i)); el.setAttribute('tabindex', can.has(i) ? 0 : -1); el.setAttribute('aria-disabled', !can.has(i));
        el.setAttribute('aria-label', `Mulde ${i % 7 + 1} von ${ctx.name(i < 7 ? 0 : 1)}: ${v.pits[i]} Kugeln`);
      });
    }
  };
}
