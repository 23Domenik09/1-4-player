/* Schach – Darstellung */
import { svg, dialog } from '../../core/util.js';
import { createBoard, checkered, gridSpots } from '../../core/board.js';
import { asset } from '../../assets.js';

const NAMES = ['', 'Bauer', 'Springer', 'Läufer', 'Turm', 'Dame', 'König'];
const KEYS = ['', 'bauer', 'springer', 'laeufer', 'turm', 'dame', 'koenig'];
const REASON = { matt: ' Schachmatt!', patt: ' Patt – unentschieden.', material: ' Zu wenig Figuren – unentschieden.', wiederholung: ' Dreimal dieselbe Stellung – unentschieden.', zuege: ' 50 Züge ohne Schlagen – unentschieden.' };
const square = c => 'abcdefgh'[c & 7] + (8 - (c >> 3));

export const prompt = ({ view, seat }) => `Du spielst ${seat === view.white ? 'Weiss' : 'Schwarz'}.` + (view.check ? ' Dein König steht im Schach!' : '');
export function describe(ev, name) {
  const what = ev.rook ? 'rochiert.' : `${ev.hit ? 'schlägt mit' : 'zieht'} ${NAMES[ev.piece]} ${ev.hit ? 'auf' : 'nach'} ${square(ev.to)}.`;
  return `${name(ev.p)} ${what}` + (ev.promo ? ` Umwandlung: ${NAMES[ev.promo]}.` : '') + (ev.reason ? REASON[ev.reason] : ev.check ? ' Schach!' : '');
}
export const sound = ev => ev.hit ? 'hit' : 'place';

/* Einfache Figuren als Umrisse um den Mittelpunkt; Ersatzbilder über assets.js */
const SHAPES = [null,
  'M-9,-6 A14,14 0 1 1 9,-6 Q8,12 18,22 H-18 Q-8,12 -9,-6 Z',
  'M-17,22 C-17,8 -3,2 -4,-7 C-10,-3 -16,3 -23,0 C-30,-4 -26,-12 -20,-18 C-15,-26 -10,-29 -4,-31 L-3,-39 L5,-32 C20,-27 24,-8 19,22 Z',
  'M-4,-31 A6,6 0 1 1 4,-31 C18,-16 17,0 9,7 L13,22 H-13 L-9,7 C-17,0 -18,-16 -4,-31 Z',
  'M-21,-32 h10 v8 h7 v-8 h8 v8 h7 v-8 h10 v17 l-7,6 v21 l6,10 h-40 l6,-10 v-21 l-7,-6 Z',
  'M-29,-18 L-15,2 L-16,-30 L-5,-3 L0,-36 L5,-3 L16,-30 L15,2 L29,-18 L19,22 H-19 Z',
  'M-3,-43 h6 v6 h6 v6 h-6 v7 C13,-33 32,-23 25,-5 C22,5 17,10 18,22 H-18 C-17,10 -22,5 -25,-5 C-32,-23 -13,-33 -3,-24 v-7 h-6 v-6 h6 Z'];

export function mount(root, ctx) {
  const { white } = ctx.view, turned = ctx.home !== white, owner = x => x > 0 ? white : 1 - white;
  const draw = code => {
    const x = +code, a = Math.abs(x), src = asset(`schach.${x > 0 ? 'weiss' : 'schwarz'}.${KEYS[a]}`);
    if (src) return [svg('image', { href: src, x: -45, y: -45, width: 90, height: 90 })];
    return [svg('g', { class: `chessman ${x > 0 ? 'light' : 'dark'} p${owner(x)}`, transform: 'translate(0 4) scale(1.14)' }, svg('path', { d: SHAPES[a] }), svg('rect', { x: -24, y: 23, width: 48, height: 11, rx: 4, class: 'foot' }))];
  };
  const notes = Array.from({ length: 8 }, (_, i) => [
    svg('text', { x: 5, y: i * 100 + 22, class: 'square-note' }, String(turned ? i + 1 : 8 - i)),
    svg('text', { x: i * 100 + 95, y: 793, class: 'square-note file' }, 'abcdefgh'[turned ? 7 - i : i])
  ]).flat();
  const alarm = svg('circle', { r: 48, class: 'chess-check' });
  const board = createBoard({
    w: 800, h: 800, r: 50, quiet: true, spots: gridSpots(8, turned), back: [...checkered(8), ...notes, alarm], cls: 'chess' + (ctx.view.opts.hints ? '' : ' no-hints'), draw,
    label: c => { const x = ctx.view.b[c]; return square(c) + (x ? `, ${NAMES[Math.abs(x)]} ${x > 0 ? 'weiss' : 'schwarz'}` : ''); },
    act: ctx.act,
    choose: list => dialog('<h2>Umwandlung</h2><p>In welche Figur verwandelst du den Bauern?</p>', list.map((a, i) => [{ q: 'Dame', r: 'Turm', b: 'Läufer', n: 'Springer' }[a.promo], () => ctx.act(a), i ? '' : 'primary']))
  });
  root.append(board.el);
  return {
    update(fresh) {
      const v = ctx.view, k = v.check ? v.b.indexOf(v.cur === white ? 6 : -6) : -1, spots = gridSpots(8, turned);
      alarm.toggleAttribute('hidden', k < 0);
      if (k >= 0) { alarm.setAttribute('cx', spots[k].x); alarm.setAttribute('cy', spots[k].y); }
      board.update({
        codes: v.b.map(x => x ? String(x) : null), last: v.last || [],
        moves: fresh.flatMap(e => [{ from: e.from, to: e.to, gone: e.gone === null ? [] : [e.gone] }, ...(e.rook ? [{ from: e.rook[0], to: e.rook[1] }] : [])]),
        offers: ctx.legal().map(a => ({ from: a.from, to: a.to, a }))
      });
    }
  };
}
