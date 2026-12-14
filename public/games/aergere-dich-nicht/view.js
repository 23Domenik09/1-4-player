/* Ärgere-dich-nicht – Darstellung (SVG, ein Feld = 100 Einheiten). Jedes Viertel entsteht durch Drehen des ersten. */
import { svg, html, press } from '../../core/util.js';
import { createDie } from '../../core/dice.js';
import { asset } from '../../assets.js';
import { boardOf, quarterOf, isBench, absPos } from './rules.js';

const range = (n, f) => Array.from({ length: n }, (_, i) => f(i));
const LAYOUT = {
  klassisch: {
    size: 11,
    path: [[0, 4], [1, 4], [2, 4], [3, 4], [4, 4], [4, 3], [4, 2], [4, 1], [4, 0], [5, 0]],
    goal: range(4, i => [1 + i, 5]), home: [[0, 0], [1, 0], [0, 1], [1, 1]]
  },
  eile: {
    size: 19,
    path: [...range(8, i => [i, 8]), ...range(8, i => [8, 7 - i]), [9, 0]],
    goal: range(8, i => [1 + i, 9]), home: [[2, 2], [4.5, 2], [2, 4.5], [4.5, 4.5]]
  }
};

export const prompt = ({ view }) => view.die === null ? 'Würfle.' : 'Wähle eine Figur.';
export function describe(ev, name) {
  if (ev.k === 'roll') return `${name(ev.p)} würfelt ${ev.d}` + (ev.penalty ? ' – die dritte 6, zurück ins Haus!' : ev.none ? ' – kein Zug möglich.' : '.');
  if (ev.k === 'done') return `${name(ev.p)} hat alle Figuren im Ziel!`;
  if (ev.hits.length) return `${name(ev.p)} schlägt ${[...new Set(ev.hits.map(h => name(h[0])))].join(' und ')}!`;
  return ev.from < 0 ? `${name(ev.p)} bringt eine Figur ins Spiel.` : `${name(ev.p)} zieht.`;
}
export const sound = ev => ev.k === 'roll' ? 'dice' : ev.k === 'done' ? null : ev.hits.length ? 'hit' : 'place';

export function mount(root, ctx) {
  const v0 = ctx.view, B = boardOf(v0), L = LAYOUT[v0.opts.variant], eile = v0.opts.variant === 'eile', big = eile ? 1.5 : 1;
  const turn = ([x, y], q) => { for (let i = 0; i < q; i++) [x, y] = [L.size - 1 - y, x]; return [x * 100 + 50, y * 100 + 50]; };
  const seatAt = [0, 1, 2, 3].map(q => range(v0.n, i => i).find(i => quarterOf(v0.n, i) === q));

  /* Mittelpunkt einer Position aus Sicht des Spielers */
  function spot(seat, pos, i) {
    const q = quarterOf(v0.n, seat);
    if (pos < 0) return turn(L.home[i], q);
    if (pos >= B.run) return turn(L.goal[pos - B.run], q);
    const abs = absPos(v0, seat, pos);
    return turn(L.path[abs % B.quarter], Math.floor(abs / B.quarter));
  }

  const field = ([x, y], cls) => eile && !cls.includes('home') ? svg('rect', { x: x - 47, y: y - 47, width: 94, height: 94, rx: 12, class: cls }) : svg('circle', { cx: x, cy: y, r: cls.includes('home') && eile ? 80 : 44, class: cls });
  const fields = [];
  for (let q = 0; q < 4; q++) {
    const own = seatAt[q] === undefined ? '' : ` own p${seatAt[q]}`;
    L.path.forEach((c, i) => fields.push(field(turn(c, q), 'ludo-field' + (i === B.start ? own : '') + (eile && isBench(i) ? ' bench' : ''))));
    L.goal.forEach(c => fields.push(field(turn(c, q), 'ludo-field goal' + own)));
    L.home.forEach(c => fields.push(field(turn(c, q), 'ludo-field home' + own)));
  }

  const pieces = v0.pieces.map((row, p) => row.map((pos, i) => {
    const src = asset('figur.' + (p + 1));
    const el = svg('g', { class: `ludo-piece p${p}`, role: 'button', 'aria-label': `Figur ${i + 1} von ${ctx.name(p)}` }, svg('circle', { r: 48 * big, class: 'touch' }),
      ...(src ? [svg('image', { href: src, x: -46 * big, y: -48 * big, width: 92 * big, height: 92 * big })] : [svg('circle', { r: 32 * big, class: 'body' }), svg('circle', { r: 15 * big, class: 'head' })]));
    press(el, () => { if (ctx.legal().some(a => a.type === 'move' && a.i === i) && ctx.seat === p) ctx.act({ type: 'move', i }); });
    return { el, p, i, pos, run: 0 };
  }));
  const all = pieces.flat(), layer = svg('g', {}, ...all.map(x => x.el));
  const put = (pc, [x, y]) => { pc.el.style.setProperty('--x', x + 'px'); pc.el.style.setProperty('--y', y + 'px'); };

  /* Mehrere Figuren auf einem Feld leicht versetzt */
  function rest(pc) {
    const [x, y] = spot(pc.p, pc.pos, pc.i), same = all.filter(o => { const s = spot(o.p, o.pos, o.i); return s[0] === x && s[1] === y; }), k = same.indexOf(pc) - (same.length - 1) / 2;
    put(pc, [x + k * 34, y]);
  }
  const wait = ms => new Promise(r => setTimeout(r, ms));
  /* Feld für Feld hüpfen; ein neuerer Zug derselben Figur bricht die Bewegung ab */
  async function hop(pc, from, to) {
    const run = ++pc.run;
    for (let k = Math.max(from, -1) + 1; k < to; k++) { put(pc, spot(pc.p, k, pc.i)); await wait(110); if (run !== pc.run) return; }
    all.forEach(rest);
  }

  const die = createDie(), btn = html('button', 'btn primary big', 'Würfeln'); btn.type = 'button';
  const roll = () => { if (ctx.legal().some(a => a.type === 'roll')) ctx.act({ type: 'roll' }); };
  btn.onclick = roll;
  const bar = html('div', 'row'); bar.append(die.el, btn);
  root.append(svg('svg', { viewBox: `0 0 ${L.size * 100} ${L.size * 100}`, class: 'surface ludo', 'aria-label': 'Spielbrett' }, ...fields, layer), bar);
  all.forEach(rest);

  let shown = false;
  return {
    update(fresh) {
      const v = ctx.view, can = new Set(ctx.legal().filter(a => a.type === 'move').map(a => a.i));
      const moved = fresh.filter(e => e.k === 'move').at(-1), rolled = fresh.filter(e => e.k === 'roll').at(-1) || (!shown && v.evs.filter(e => e.k === 'roll').at(-1));
      if (rolled) die.show(rolled.d, { seat: rolled.p, roll: shown });
      shown = true;
      all.forEach(pc => { const pos = v.pieces[pc.p][pc.i]; if (pos !== pc.pos) { pc.pos = pos; pc.run++; pc.moved = true; } });
      all.forEach(pc => {
        if (moved && moved.p === pc.p && moved.i === pc.i && pc.moved) hop(pc, moved.from, moved.to);
        else if (pc.moved && moved) setTimeout(() => all.forEach(rest), (moved.to - moved.from) * 110); // geschlagen, wenn der Gegner ankommt
        else if (pc.moved) rest(pc);
        pc.moved = false;
        const on = pc.p === ctx.seat && can.has(pc.i);
        pc.el.classList.toggle('can', on); pc.el.setAttribute('tabindex', on ? 0 : -1); pc.el.setAttribute('aria-disabled', !on);
      });
      btn.disabled = !ctx.legal().some(a => a.type === 'roll');
    }
  };
}
