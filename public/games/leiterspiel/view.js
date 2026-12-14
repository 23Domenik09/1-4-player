/* Leiterspiel – Darstellung (SVG, ein Feld = 100 Einheiten, darunter der Startstreifen) */
import { svg, html } from '../../core/util.js';
import { createDie } from '../../core/dice.js';
import { asset } from '../../assets.js';
import { LINKS } from './rules.js';

export const prompt = () => 'Würfle.';
export function describe({ p, d, from, mid, to }, name) {
  const tail = to === 100 ? ' und ist im Ziel!' : to > mid ? ` und klettert die Leiter hoch auf Feld ${to}.` : to < mid ? ` und rutscht die Schlange hinunter auf Feld ${to}.` : mid === from ? ' und bleibt stehen.' : mid < from + d ? ` und prallt zurück auf Feld ${to}.` : '.';
  return `${name(p)} würfelt ${d}${tail}`;
}
export const sound = ev => ev.to < ev.mid ? 'hit' : 'dice';

/* Mittelpunkt eines Felds; die Reihen laufen abwechselnd nach rechts und links */
function spot(n) {
  if (n <= 0) return [50, 1055];
  const r = Math.floor((n - 1) / 10), k = (n - 1) % 10;
  return [(r % 2 ? 9 - k : k) * 100 + 50, (9 - r) * 100 + 50];
}
const line = (from, to) => { const [x1, y1] = spot(from), [x2, y2] = spot(to), len = Math.hypot(x2 - x1, y2 - y1); return { x1, y1, len, angle: Math.atan2(y2 - y1, x2 - x1) * 180 / Math.PI }; };

function ladder([from, to]) {
  const { x1, y1, len, angle } = line(from, to), rungs = Math.round(len / 45);
  const d = `M10,-17H${len - 10}M10,17H${len - 10}` + Array.from({ length: rungs - 1 }, (_, i) => `M${(i + 1) * len / rungs},-17V17`).join('');
  return svg('path', { d, class: 'ladder', transform: `translate(${x1} ${y1}) rotate(${angle})` });
}
function snake([from, to]) {
  const { x1, y1, len, angle } = line(from, to), waves = Math.max(2, Math.round(len / 130)), w = len / waves;
  const d = 'M0,0' + Array.from({ length: waves }, (_, i) => `Q${(i + .5) * w},${i % 2 ? 50 : -50} ${(i + 1) * w},0`).join('');
  return svg('g', { transform: `translate(${x1} ${y1}) rotate(${angle})` }, svg('path', { d, class: 'snake' }), svg('circle', { r: 20, class: 'snake-head' }), svg('circle', { cx: -6, cy: -8, r: 4, class: 'snake-eye' }), svg('circle', { cx: -6, cy: 8, r: 4, class: 'snake-eye' }));
}

const wait = ms => new Promise(r => setTimeout(r, ms));

export function mount(root, ctx) {
  const links = LINKS[ctx.view.opts.board], fields = [];
  for (let n = 1; n <= 100; n++) { const [x, y] = spot(n); fields.push(svg('rect', { x: x - 50, y: y - 50, width: 100, height: 100, class: 'square' + ((x + y) % 200 ? ' dark' : '') + (n === 100 ? ' goal' : '') }), svg('text', { x: x - 43, y: y - 26, class: 'field-number' }, String(n))); }
  const men = ctx.view.pos.map((pos, p) => {
    const src = asset('figur.' + (p + 1));
    const el = svg('g', { class: `walker p${p}` }, ...(src ? [svg('image', { href: src, x: -32, y: -32, width: 64, height: 64 })] : [svg('circle', { r: 27, class: 'body' }), svg('text', { class: 'walker-number' }, String(p + 1))]));
    return { el, p, pos, run: 0 };
  });
  const put = (m, [x, y]) => { m.el.style.setProperty('--x', x + 'px'); m.el.style.setProperty('--y', y + 'px'); };
  const rest = () => men.forEach(m => {
    const [x, y] = spot(m.pos), same = men.filter(o => o.pos === m.pos), k = same.indexOf(m);
    if (m.pos === 0) return put(m, [x + m.p * 70, y]);
    put(m, same.length === 1 ? [x, y] : [x + (k % 2 ? 20 : -20), y + (same.length > 2 ? (k > 1 ? 20 : -20) : 0)]);
  });
  async function walk(m, ev) {
    const run = ++m.run;
    await wait(500); // Würfel ausrollen lassen
    const bounced = ev.mid < ev.from + ev.d && ev.mid !== ev.from && ev.mid !== 100, top = bounced ? 100 : ev.mid;
    for (let k = ev.from + 1; k <= top; k++) { if (run !== m.run) return; put(m, spot(k)); await wait(130); }
    for (let k = top - 1; bounced && k >= ev.mid; k--) { if (run !== m.run) return; put(m, spot(k)); await wait(130); }
    if (run !== m.run) return;
    if (ev.to !== ev.mid) { m.el.classList.add('slide'); await wait(150); put(m, spot(ev.to)); await wait(550); m.el.classList.remove('slide'); }
    if (run === m.run) rest();
  }

  const die = createDie(), btn = html('button', 'btn primary big', 'Würfeln'), bar = html('div', 'row');
  btn.type = 'button'; btn.onclick = () => { if (ctx.canAct) ctx.act({ type: 'roll' }); };
  bar.append(die.el, btn);
  root.append(svg('svg', { viewBox: '0 0 1000 1110', class: 'surface ladders', 'aria-label': 'Spielbrett' }, ...fields, svg('text', { x: 990, y: 1066, class: 'start-note' }, 'Start'), ...links.filter(l => l[1] > l[0]).map(ladder), ...links.filter(l => l[1] < l[0]).map(snake), ...men.map(m => m.el)), bar);
  rest();

  let shown = false;
  return {
    update(fresh) {
      const v = ctx.view, ev = fresh.at(-1) || (!shown && v.evs.at(-1));
      if (ev) die.show(ev.d, { seat: ev.p, roll: shown });
      shown = true;
      men.forEach(m => { m.pos = v.pos[m.p]; });
      const last = fresh.at(-1);
      if (last) walk(men[last.p], last); else rest();
      btn.disabled = !ctx.canAct;
    }
  };
}
