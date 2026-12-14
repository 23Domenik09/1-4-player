/* Schiffe versenken – Darstellung: Flotte aufstellen, danach zwei Meere */
import { html, toast } from '../../core/util.js';
import { SIZE, cellsOf, fits, randomFleet } from './rules.js';

const label = c => 'ABCDEFGHIJ'[c % SIZE] + (Math.floor(c / SIZE) + 1);
const RESULT = { 1: 'Wasser', 2: 'Treffer', 3: 'versenkt!' };

export const prompt = ({ view }) => view.phase === 'place' ? 'Stelle deine Flotte auf.' : 'Schiess auf das gegnerische Meer.';
export const describe = (ev, name) => ev.k === 'ready' ? `${name(ev.p)} ist bereit.` : `${name(ev.p)}: ${label(ev.c)} – ${RESULT[ev.r]}`;
export const sound = ev => ev.k === 'ready' ? 'place' : ev.r === 1 ? 'splash' : 'hit';

function sea(title, onPick) {
  const el = html('section', 'sea-box'), grid = html('div', 'sea'), head = html('h3', '', title);
  grid.append(html('span', 'sea-label'), ...[...'ABCDEFGHIJ'].map(x => html('span', 'sea-label', x)));
  const cells = [];
  for (let c = 0; c < SIZE * SIZE; c++) {
    if (c % SIZE === 0) grid.append(html('span', 'sea-label', String(c / SIZE + 1)));
    const b = html('button', 'sea-cell'); b.type = 'button'; b.onclick = () => onPick(c);
    cells.push(b); grid.append(b);
  }
  el.append(head, grid);
  return { el, head, cells };
}

export function mount(root, ctx) {
  let draft = null, draftSeat = null, sel = 0;
  const boards = html('div', 'sea-boards'), tools = html('div', 'row'), left = html('p', 'muted');
  const foe = sea('', c => { if (ctx.legal().some(a => a.c === c)) ctx.act({ type: 'shoot', c }); });
  const own = sea('', pickOwn);
  const button = (text, cls, fn) => { const b = html('button', 'btn ' + cls, text); b.type = 'button'; b.onclick = fn; tools.append(b); return b; };
  button('Drehen', '', () => turnShip());
  button('Zufällig', '', () => { draft = randomFleet(ctx.view.opts, Math.random); sel = 0; draw(); });
  button('Flotte ist bereit', 'primary', () => ctx.act({ type: 'place', ships: draft }));
  boards.append(foe.el, own.el);
  root.append(boards, left, tools);

  const placing = () => ctx.view.phase === 'place' && ctx.seat !== null && !ctx.view.ready[ctx.seat];
  const others = () => draft.filter((_, i) => i !== sel);

  /* Aufstellen: Schiff antippen, dann Zielfeld antippen. Nochmals antippen dreht. */
  function pickOwn(c) {
    if (!placing()) return;
    const i = draft.findIndex(x => cellsOf(x).includes(c));
    if (i >= 0 && i !== sel) { sel = i; return draw(); }
    if (i === sel) return turnShip();
    const moved = { ...draft[sel], c };
    if (!fits(moved, others(), ctx.view.opts)) return toast('Hier passt das Schiff nicht hin.', true);
    draft[sel] = moved; draw();
  }
  /* Um das erste Feld drehen; ist dort kein Platz, die nächstgelegene Lage nehmen */
  function turnShip() {
    const x = draft[sel], spots = [], dist = c => Math.abs(c % SIZE - x.c % SIZE) + Math.abs(Math.floor(c / SIZE) - Math.floor(x.c / SIZE));
    for (let c = 0; c < SIZE * SIZE; c++) { const t = { ...x, c, h: !x.h }; if (fits(t, others(), ctx.view.opts)) spots.push(t); }
    if (!spots.length) return toast('Dieses Schiff lässt sich hier nicht drehen.', true);
    draft[sel] = spots.sort((a, b) => dist(a.c) - dist(b.c))[0]; draw();
  }

  function paint(board, { ships = [], shots = [], can = [], selected = null, spots = [], last = null }) {
    const ship = new Set(ships.flatMap(cellsOf)), pick = new Set(selected ? cellsOf(selected) : []), ok = new Set(can), free = new Set(spots);
    board.cells.forEach((b, c) => {
      const s = shots[c] || 0;
      b.className = 'sea-cell' + (ship.has(c) ? ' ship' : '') + (pick.has(c) ? ' picked' : '') + (free.has(c) ? ' spot' : '') + ['', ' miss', ' hit', ' sunk'][s] + (ok.has(c) ? ' can' : '') + (last === c ? ' last' : '');
      b.tabIndex = ok.has(c) || free.has(c) || (selected && ship.has(c)) ? 0 : -1;
      b.setAttribute('aria-label', label(c) + (s ? ', ' + RESULT[s] : ship.has(c) ? ', Schiff' : ''));
    });
  }

  function draw() {
    const v = ctx.view, me = ctx.seat, on = placing();
    if (me === null) return; // Sichtschutz: nichts zeichnen
    if (on && draftSeat !== me) { draft = randomFleet(v.opts, Math.random); draftSeat = me; sel = 0; }
    if (v.phase !== 'place') draftSeat = null;
    tools.hidden = !on; foe.el.hidden = v.phase === 'place';
    boards.classList.toggle('single', v.phase === 'place');
    own.head.textContent = ctx.players.filter(p => !p.bot).length > 1 ? `Flotte von ${ctx.name(me)}` : 'Deine Flotte';
    foe.head.textContent = `Meer von ${ctx.name(1 - me)}`;
    if (on) {
      const spots = []; for (let c = 0; c < SIZE * SIZE; c++) if (fits({ ...draft[sel], c }, others(), v.opts)) spots.push(c);
      left.textContent = 'Tippe auf ein Schiff und dann auf das neue Feld. Nochmals tippen dreht es.';
      return paint(own, { ships: draft, selected: draft[sel], spots });
    }
    const lastOf = p => { const e = v.evs.filter(x => x.k === 'shot').at(-1); return e && e.p === p ? e.c : null; };
    const sunk = v.fleets[1 - me] || [], open = v.phase === 'end' ? 0 : v.fleets[me].length - sunk.length;
    left.textContent = v.phase === 'play' ? `Noch ${open} ${open === 1 ? 'Schiff' : 'Schiffe'} zu versenken.` : v.phase === 'place' ? 'Warte auf die andere Flotte.' : '';
    paint(own, { ships: v.fleets[me] || [], shots: v.shots[1 - me], last: lastOf(1 - me) });
    paint(foe, { ships: sunk, shots: v.shots[me], can: ctx.legal().map(a => a.c), last: lastOf(me) });
  }
  return { update: draw };
}
