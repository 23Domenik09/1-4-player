/* Wiederverwendbares Brett mit Feldern und Figuren (Dame, Schach, Mühle, Sternhalma, Reversi).
   Übernimmt Auswahl, Hervorhebung, Tastatur und Bewegung; das Spiel liefert nur Aussehen und erlaubte Züge.

   createBoard({ w, h, spots, r, draw, label, … }) → { el, update }
     spots   [{ x, y }] Mittelpunkt jedes Felds, r = halbe Feldgrösse, round = runde Felder
     back    SVG-Elemente hinter den Figuren
     draw    (code) → SVG-Elemente einer Figur um den Punkt 0,0
     label   (c) → Name des Felds für Vorleseprogramme
     quiet   bewegliche Figuren nicht eigens umranden
     choose  (Züge) → wird gefragt, wenn mehrere Züge dasselbe Ziel haben (z. B. Umwandlung) */
import { svg, press } from './util.js';
import { asset } from '../assets.js';

const wait = ms => new Promise(r => setTimeout(r, ms));
export const STEP = 190;

export function createBoard({ w, h, spots, r, round = false, back = [], cls = '', draw, label, quiet = false, act, choose }) {
  const at = new Map(), pieces = svg('g'), marks = svg('g');
  let offers = [], sel = null, shown = false;

  const touch = spots.map(({ x, y }, c) => {
    const area = round ? svg('circle', { r, class: 'area' }) : svg('rect', { x: -r, y: -r, width: r * 2, height: r * 2, class: 'area' });
    const el = svg('g', { class: 'spot', transform: `translate(${x} ${y})`, role: 'button' }, area, svg('circle', { r: r * .28, class: 'aim' }), svg('circle', { r: r * .88, class: 'ring' }));
    press(el, () => tap(c));
    return el;
  });
  const el = svg('svg', { viewBox: `0 0 ${w} ${h}`, class: `surface field-board ${cls}` + (quiet ? ' quiet' : ''), 'aria-label': 'Spielbrett' }, ...back, marks, pieces, ...touch);

  function tap(c) {
    const direct = offers.filter(o => o.from === undefined && o.to === c), go = sel === null ? [] : offers.filter(o => o.from === sel && o.to === c), list = direct.length ? direct : go;
    if (list.length) { sel = null; paint(); return list.length === 1 || !choose ? act(list[0].a) : choose(list.map(o => o.a)); }
    sel = sel !== c && offers.some(o => o.from === c) ? c : null;
    paint();
  }
  function paint() {
    touch.forEach((el, c) => {
      const from = offers.some(o => o.from === c), to = offers.find(o => o.to === c && (o.from === undefined || o.from === sel)), on = from || !!to;
      el.classList.toggle('from', from); el.classList.toggle('sel', sel === c && sel !== null); el.classList.toggle('to', !!to); el.classList.toggle('full', !!to && at.has(c));
      el.setAttribute('tabindex', on ? 0 : -1); el.setAttribute('aria-disabled', !on);
      el.setAttribute('aria-label', label(c));
    });
  }

  const put = (pc, c) => { pc.el.style.setProperty('--x', spots[c].x + 'px'); pc.el.style.setProperty('--y', spots[c].y + 'px'); };
  function add(c, code, isNew) {
    const body = svg('g', { class: 'body' + (isNew ? ' new' : '') }, ...draw(code)), pc = { code, body, run: 0, el: svg('g', { class: 'piece' }, body) };
    put(pc, c); at.set(c, pc); pieces.append(pc.el);
  }
  function drop(c, ms) {
    const pc = at.get(c); if (!pc) return;
    at.delete(c); pc.run++;
    setTimeout(() => { pc.el.classList.add('gone'); setTimeout(() => pc.el.remove(), 250); }, ms);
  }
  /* Felder der Reihe nach ablaufen; ein neuerer Zug bricht die Bewegung ab */
  async function walk(pc, path) {
    const run = ++pc.run;
    pieces.append(pc.el);
    for (const [i, c] of path.entries()) { if (i) await wait(STEP); if (run !== pc.run) return; put(pc, c); }
  }

  return {
    el,
    /* codes  je Feld eine Zeichenkette oder null
       moves  neue Bewegungen [{ from, to, path?, gone? }], gone = geschlagene Felder
       offers erlaubte Züge [{ from?, to, a }], last = Felder des letzten Zugs */
    update({ codes, moves = [], offers: list = [], last = [] }) {
      for (const { from, to, path = [to], gone = [] } of moves) {
        const pc = at.get(from), ms = (path.length - 1) * STEP + 120;
        gone.forEach(c => drop(c, ms));
        if (!pc || from === to) continue;
        at.delete(from); drop(to, ms); at.set(to, pc); walk(pc, path);
      }
      codes.forEach((code, c) => {
        const pc = at.get(c);
        if (code === null) { if (pc) drop(c, 0); } else if (!pc) add(c, code, shown);
        else if (pc.code !== code) { pc.code = code; pc.body.replaceChildren(...draw(code)); pc.body.classList.remove('new', 'turn'); void pc.el.getBoundingClientRect(); pc.body.classList.add('turn'); }
      });
      shown = true;
      marks.replaceChildren(...last.map(c => round ? svg('circle', { cx: spots[c].x, cy: spots[c].y, r: r * .97, class: 'last' }) : svg('rect', { x: spots[c].x - r, y: spots[c].y - r, width: r * 2, height: r * 2, class: 'last' })));
      offers = list;
      const froms = new Set(list.map(o => o.from)), only = froms.size === 1 ? [...froms][0] : undefined;
      sel = only === undefined ? null : only; // nur eine Figur möglich: gleich auswählen
      paint();
    }
  };
}

/* Runder Spielstein; die Zeichnung in der Mitte macht die Spieler auch ohne Farbe unterscheidbar */
export function stone(p, r) {
  const src = asset('stein.' + (p + 1));
  if (src) return [svg('image', { href: src, x: -r, y: -r, width: r * 2, height: r * 2 })];
  const out = [svg('circle', { r, class: `stone p${p}` })];
  if (p === 1 || p === 3) out.push(svg('circle', { r: r * .55, class: 'stone-ring' }));
  if (p === 2 || p === 3) out.push(svg('circle', { r: r * .25, class: 'stone-dot' }));
  return out;
}

/* Karierte Grundfläche für n × n Felder à 100 Einheiten */
export const checkered = n => Array.from({ length: n * n }, (_, i) => svg('rect', { x: i % n * 100, y: Math.floor(i / n) * 100, width: 100, height: 100, class: (i % n + Math.floor(i / n)) % 2 ? 'square dark' : 'square' }));
/* Feldmitten; turned = Brett um 180° gedreht, damit die eigene Seite unten liegt */
export const gridSpots = (n, turned) => Array.from({ length: n * n }, (_, i) => { const c = turned ? n * n - 1 - i : i; return { x: c % n * 100 + 50, y: Math.floor(c / n) * 100 + 50 }; });
