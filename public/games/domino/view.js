/* Domino – Darstellung. Ein halber Stein = 100 Einheiten; die Kette schlängelt sich zeilenweise über den Tisch. */
import { svg, html, press } from '../../core/util.js';
import { ends } from './rules.js';

export function prompt({ legal }) { const t = legal()[0]?.type; return t === 'draw' ? 'Nichts passt – ziehe einen Stein.' : t === 'pass' ? 'Nichts passt – du musst passen.' : 'Lege einen Stein an.'; }
export function describe(ev, name) {
  if (ev.k === 'play') return `${name(ev.p)} legt ${ev.t[0]}|${ev.t[1]}.`;
  if (ev.k === 'draw') return `${name(ev.p)} zieht einen Stein.`;
  if (ev.k === 'pass') return `${name(ev.p)} passt.`;
  const why = ev.blocked ? 'Niemand kann mehr legen. ' : '';
  return why + (ev.p === null ? 'Gleichstand – niemand bekommt Punkte.' : `${name(ev.p)} gewinnt die Runde (+${ev.gain} Punkte).`);
}
export const sound = ev => ev.k === 'play' ? 'place' : ev.k === 'draw' ? 'card' : null;

const DOTS = { 0: [], 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 1, 2, 6, 7, 8] };
const half = (n, x) => DOTS[n].map(i => svg('circle', { cx: x + (Math.floor(i / 3) - 1) * 26, cy: (i % 3 - 1) * 26, r: 9 }));
const tile = (a, b) => [svg('rect', { x: -97, y: -47, width: 194, height: 94, rx: 14 }), svg('path', { d: 'M0,-38V38' }), ...half(a, -50), ...half(b, 50)];

/* Lage jedes Kettensteins bei Zeilenbreite width (in halben Steinen): { x, y, turn } */
function layout(chain, width) {
  let x = 0, y = 0, dir = 1, corner = false;
  const out = chain.map(({ a, b }) => {
    const cross = a === b && !corner, len = cross ? 1 : 2, room = dir > 0 ? width - x : x;
    if (room - len < 1) { // am Rand: Stein senkrecht, danach in Gegenrichtung weiter
      const t = { x: x + dir / 2, y: y + .5, turn: 90 };
      x += dir; y += 2; dir = -dir; corner = true;
      return t;
    }
    const t = { x: x + dir * len / 2, y, turn: cross ? 90 : dir > 0 ? 0 : 180 };
    x += dir * len; corner = false;
    return t;
  });
  return { out, rows: y };
}

export function mount(root, ctx) {
  const info = html('p', 'score'), table = svg('svg', { class: 'domino-table', 'aria-label': 'Kette' }), hint = html('p', 'muted'), hand = html('div', 'domino-hand'), btn = html('button', 'btn primary big');
  btn.type = 'button'; btn.onclick = () => { const a = ctx.legal()[0]; if (a && a.type !== 'play') ctx.act(a); };
  root.append(info, table, hint, hand, btn);
  let sel = null;

  function choose(i) {
    const l = ctx.legal().filter(a => a.type === 'play' && a.i === i), e = ends(ctx.view);
    if (!l.length) return;
    if (l.length === 1 || e[0] === e[1]) { sel = null; ctx.act(l.at(-1)); return; }
    sel = sel === i ? null : i; paint([]);
  }
  function paint(fresh) {
    const v = ctx.view, seat = ctx.seat, l = ctx.legal(), width = root.clientWidth < 560 ? 11 : 18;
    const { out, rows } = layout(v.chain, width), played = fresh.some(e => e.k === 'play');
    table.setAttribute('viewBox', `-20 -120 ${width * 100 + 40} ${Math.max(rows * 100 + 240, 440)}`);
    table.replaceChildren(...out.map((t, i) => {
      const c = v.chain[i], first = i === 0, last = i === out.length - 1, side = v.last === 'l' ? first : last;
      const el = svg('g', { class: `domino p${c.p}` + (side ? ' newest' : '') + (side && played ? ' fresh' : ''), transform: `translate(${t.x * 100} ${t.y * 100}) rotate(${t.turn})` }, ...tile(c.a, c.b));
      if (sel !== null && (first || last)) {
        el.classList.add('open'); el.setAttribute('role', 'button'); el.setAttribute('tabindex', 0); el.setAttribute('aria-label', `An der ${first ? c.a : c.b} anlegen`);
        press(el, () => { const i = sel; sel = null; ctx.act({ type: 'play', i, side: first ? 'l' : 'r' }); });
      }
      return el;
    }));
    info.textContent = v.hands.map((h, p) => `${ctx.name(p)}: ${h.length} ${h.length === 1 ? 'Stein' : 'Steine'}` + (v.opts.target ? `, ${v.scores[p]} Punkte` : '')).join(' · ') + ` · Vorrat: ${v.stock.length}`;
    hint.textContent = sel === null ? '' : 'An welches Ende? Tippe auf einen der beiden markierten Steine der Kette.';
    hand.replaceChildren(...(seat === null ? [] : v.hands[seat]).map((t, i) => {
      const b = html('button', 'domino-tile' + (sel === i ? ' sel' : '')), on = l.some(a => a.type === 'play' && a.i === i);
      b.type = 'button'; b.disabled = !on; b.setAttribute('aria-label', `Stein ${t[0]} ${t[1]}`);
      b.append(svg('svg', { viewBox: '-50 -100 100 200' }, svg('g', { class: `domino p${seat}`, transform: 'rotate(90)' }, ...tile(...t))));
      b.onclick = () => choose(i);
      return b;
    }));
    const a = l[0];
    btn.hidden = !a || a.type === 'play'; btn.textContent = a && a.type === 'draw' ? 'Stein ziehen' : 'Passen';
  }
  return { update(fresh) { sel = null; paint(fresh); } };
}
