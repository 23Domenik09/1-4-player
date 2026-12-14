/* Wiederverwendbare Spielkarten.
   Karte = { suit, rank, name }, z. B. { suit: 'herz', rank: 'K', name: 'Herz König' }; null = Rückseite.
   Farben: herz, karo, pik, kreuz (französisch) und rosen, schellen, schilten, eicheln (schweizerisch). */
import { svg, html } from './util.js';
import { asset } from '../assets.js';

const RANK_NAMES = { A: 'Ass', K: 'König', D: 'Dame', B: 'Bube', O: 'Ober', U: 'Under' };
export const cardOf = (suit, suitName, rank) => ({ suit, rank, name: `${suitName} ${RANK_NAMES[rank] || rank}` });

/* Farbzeichen auf 100 × 100; Klasse a = Hauptfarbe, b = zweite Farbe */
const path = (d, cls = 'a') => ['path', { d, class: cls }];
const dot = (cx, cy, r, cls = 'a') => ['circle', { cx, cy, r, class: cls }];
const SUITS = {
  herz: [path('M50 90C22 66 8 50 8 31A21 21 0 0 1 50 25A21 21 0 0 1 92 31C92 50 78 66 50 90Z')],
  karo: [path('M50 6L84 50L50 94L16 50Z')],
  pik: [path('M50 6C58 26 90 42 90 63A19 19 0 0 1 56 74C57 84 60 89 67 94H33C40 89 43 84 44 74A19 19 0 0 1 10 63C10 42 42 26 50 6Z')],
  kreuz: [dot(50, 28, 21), dot(27, 60, 21), dot(73, 60, 21), path('M44 46H56C56 76 59 87 68 94H32C41 87 44 76 44 46Z')],
  rosen: [...[0, 1, 2, 3, 4].map(i => dot(50 + 27 * Math.sin(i * 1.2566), 50 - 27 * Math.cos(i * 1.2566), 20)), dot(50, 50, 15, 'b')],
  schellen: [path('M42 6H58V22H42Z', 'b'), dot(50, 56, 37), path('M13 50H87V60H13Z', 'b'), path('M46 66H54V90H46Z', 'b')],
  schilten: [path('M14 10H86V48C86 72 70 86 50 94C30 86 14 72 14 48Z'), path('M26 22H74V46C74 62 64 72 50 79C36 72 26 62 26 46Z', 'b'), path('M44 22H56V76L50 79L44 76Z')],
  eicheln: [path('M46 4H54V24H46Z', 'b'), path('M24 44H76C76 70 64 86 50 95C36 86 24 70 24 44Z'), path('M18 46C18 28 32 20 50 20C68 20 82 28 82 46Z', 'b')]
};
export const suitIcon = suit => svg('svg', { viewBox: '0 0 100 100', class: 'suit suit-' + suit, 'aria-hidden': 'true' }, ...SUITS[suit].map(([tag, attrs]) => svg(tag, attrs)));

/* Eine Karte; mit press wird sie anklickbar */
export function createCard(c, { press, cls = '', disabled = false } = {}) {
  const el = html(press ? 'button' : 'div', `card ${c ? '' : 'back '}${cls}`), src = asset(c ? `karte.${c.suit}.${c.rank.toLowerCase()}` : 'karte.rueckseite');
  if (press) { el.type = 'button'; el.disabled = disabled; el.onclick = press; } else el.setAttribute('role', 'img');
  el.setAttribute('aria-label', c ? c.name : 'Verdeckte Karte');
  if (src) { const img = html('img', 'card-art'); img.src = src; img.alt = ''; el.append(img); }
  else if (c) { const corner = html('span', 'card-corner'); corner.append(html('b', 'card-rank suit-' + c.suit, c.rank), suitIcon(c.suit)); el.append(corner, suitIcon(c.suit)); }
  return el;
}

/* Handkarten überlappen und brechen bei Bedarf in mehrere Reihen um.
   items = [{ card, can, sel, press }]; active = man ist dran (unspielbare Karten werden blasser) */
const MIN_STEP = 34;
export function fillHand(el, items, active) {
  const w = parseFloat(getComputedStyle(el).getPropertyValue('--card-w')) || 70, width = el.clientWidth || document.documentElement.clientWidth - 32;
  const max = Math.max(1, Math.floor((width - w) / MIN_STEP) + 1), rows = Math.ceil(items.length / max) || 1, per = Math.ceil(items.length / rows);
  el.classList.toggle('active', !!active);
  el.replaceChildren(...Array.from({ length: rows }, (_, r) => {
    const row = html('div', 'hand-row');
    row.append(...items.slice(r * per, (r + 1) * per).map(x => { const slot = html('div', 'hand-slot'); slot.append(createCard(x.card, { press: x.press, disabled: !x.can, cls: x.sel ? 'sel' : '' })); return slot; }));
    return row;
  }));
}
