/* Mau-Mau – Darstellung */
import { html } from '../../core/util.js';
import { cardOf, createCard, fillHand, suitIcon } from '../../core/cards.js';
import { suitOf, rankOf, JACK } from './rules.js';

const SUITS = [['herz', 'Herz'], ['pik', 'Pik'], ['karo', 'Karo'], ['kreuz', 'Kreuz']], RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'B', 'D', 'K', 'A'];
const card = c => c === null ? null : cardOf(...SUITS[suitOf(c)], RANKS[rankOf(c)]);

export function prompt({ view: s, seat }) {
  if (s.pen) return `Ziehe ${s.pen} Karten` + (s.hands[seat].some(c => rankOf(c) === 5) && s.opts.stack ? ' oder lege eine Sieben.' : '.');
  if (s.drew) return 'Lege eine Karte oder passe.';
  return s.wish !== null ? `Gewünscht ist ${SUITS[s.wish][1]}.` : 'Lege eine Karte oder ziehe.';
}
export function describe(ev, name) {
  const n = name(ev.p);
  if (ev.k === 'play') return `${n} legt ${card(ev.c).name}` + (ev.wish !== null ? ` und wünscht sich ${SUITS[ev.wish][1]}.` : ev.mau ? ' und sagt «Mau»!' : '.');
  if (ev.k === 'draw') return `${n} zieht eine Karte.`;
  if (ev.k === 'take') return `${n} zieht ${ev.n} Karten und setzt aus.`;
  if (ev.k === 'forgot') return `${n} hat «Mau» vergessen und zieht ${ev.n} Strafkarten.`;
  if (ev.k === 'round') return (ev.blocked ? 'Niemand kann mehr legen. ' : '') + (ev.p === null ? 'Gleichstand – keine Punkte.' : `${n} gewinnt die Runde (+${ev.gain} Punkte).`);
  return `${n} zieht und passt.`;
}
export const sound = ev => ev.k === 'forgot' ? 'bad' : ['play', 'draw', 'take'].includes(ev.k) ? 'card' : null;

export function mount(root, ctx) {
  const others = html('div', 'mau-others'), table = html('div', 'mau-table'), wishes = html('div', 'row mau-wishes'), hand = html('div', 'hand'), bar = html('div', 'row');
  const mauBtn = html('button', 'btn big', '«Mau» sagen'), btn = html('button', 'btn big');
  mauBtn.type = btn.type = 'button';
  mauBtn.onclick = () => { mau = !mau; paint([]); };
  btn.onclick = () => ctx.act(ctx.legal().at(-1));
  bar.append(mauBtn, btn);
  root.append(others, table, wishes, hand, bar);
  let sel = null, mau = false;

  const play = (c, wish) => { const m = mau; sel = null; ctx.act({ type: 'play', c, wish, mau: m }); };
  function choose(c) {
    if (!ctx.canAct) return;
    if (rankOf(c) === JACK && ctx.view.hands[ctx.seat].length > 1) { sel = sel === c ? null : c; paint([]); } else play(c, null);
  }
  function paint(fresh) {
    const v = ctx.view, seat = ctx.seat, me = seat === null ? ctx.home : seat, l = ctx.legal(), can = new Set(l.filter(a => a.type === 'play').map(a => a.c));
    const score = p => v.opts.target ? ` · ${v.scores[p]} Punkte` : '';
    others.replaceChildren(...Array.from({ length: v.n - 1 }, (_, k) => (me + k + 1) % v.n).map(p => {
      const box = html('div', `mau-player p${p}` + (v.cur === p && v.phase !== 'end' ? ' active' : '')), fan = html('div', 'mau-fan');
      fan.append(...v.hands[p].slice(0, 12).map(c => { const slot = html('div'); slot.append(createCard(card(c))); return slot; }));
      const n = v.hands[p].length;
      box.append(html('b', '', ctx.name(p)), fan, html('span', 'muted', `${n} ${n === 1 ? 'Karte' : 'Karten'}${score(p)}`));
      return box;
    }));

    const stock = html('div', 'mau-pile'), pile = html('div', 'mau-pile'), draw = l.find(a => a.type === 'draw');
    stock.append(createCard(null, { press: () => ctx.act({ type: 'draw' }), disabled: !draw, cls: draw ? 'can' : '' }), html('span', 'muted', `Stapel: ${v.stock.length}`));
    stock.firstChild.setAttribute('aria-label', 'Karte ziehen');
    pile.append(createCard(card(v.pile.at(-1)), { cls: fresh.some(e => e.k === 'play') ? 'fresh' : '' }), html('span', 'muted', `Ablage: ${v.pile.length}`));
    table.replaceChildren(stock, pile);
    if (v.wish !== null) { const w = html('div', 'mau-wish'); w.append(html('span', '', 'Wunsch'), suitIcon(SUITS[v.wish][0]), html('b', '', SUITS[v.wish][1])); table.append(w); }
    if (v.pen) table.append(html('div', 'mau-wish', `+${v.pen} Karten`));
    if (v.opts.reverse && v.n > 2) table.append(html('div', 'mau-wish', v.dir > 0 ? 'Richtung: ↻' : 'Richtung: ↺'));

    wishes.hidden = sel === null;
    if (sel !== null) wishes.replaceChildren(html('b', '', 'Welche Farbe wünschst du dir?'), ...SUITS.map(([id, label], w) => { const b = html('button', 'btn wish'); b.type = 'button'; b.append(suitIcon(id), label); b.onclick = () => play(sel, w); return b; }));

    fillHand(hand, (seat === null ? [] : v.hands[seat]).map(c => ({ card: card(c), can: can.has(c), sel: sel === c, press: () => choose(c) })), ctx.canAct);
    const needMau = v.opts.mau && ctx.canAct && v.hands[seat].length === 2 && can.size > 0;
    mauBtn.hidden = !needMau; mauBtn.classList.toggle('primary', mau); mauBtn.setAttribute('aria-pressed', mau); mauBtn.textContent = mau ? '«Mau!» ✓' : '«Mau» sagen';
    const a = l.at(-1);
    btn.hidden = !a; btn.textContent = a && a.type === 'pass' ? 'Passen' : v.pen ? `${v.pen} Karten ziehen` : 'Karte ziehen';
  }
  return { update(fresh) { sel = null; mau = false; paint(fresh); } };
}
