/* Jass – Darstellung. Der eigene Platz liegt unten, gespielt wird im Gegenuhrzeigersinn (nächster Spieler rechts). */
import { html } from '../../core/util.js';
import { cardOf, createCard, fillHand, suitIcon } from '../../core/cards.js';
import { suitOf, rankOf, factor, OBEN, UNDEN } from './rules.js';

const DECKS = {
  schweiz: { suits: [['rosen', 'Rosen'], ['schellen', 'Schellen'], ['schilten', 'Schilten'], ['eicheln', 'Eicheln']], ranks: ['6', '7', '8', '9', '10', 'U', 'O', 'K', 'A'] },
  franz: { suits: [['herz', 'Herz'], ['karo', 'Ecken'], ['pik', 'Schaufel'], ['kreuz', 'Kreuz']], ranks: ['6', '7', '8', '9', '10', 'B', 'D', 'K', 'A'] }
};
const deckOf = v => DECKS[v.opts.deck];
const card = (c, v) => c === null ? null : cardOf(...deckOf(v).suits[suitOf(c)], deckOf(v).ranks[rankOf(c)]);
const trumpName = (t, v) => t === OBEN ? 'Obenabe' : t === UNDEN ? 'Undenufe' : deckOf(v).suits[t][1];
const weisName = (w, v) => w.kind === 'vier' ? `vier ${deckOf(v).ranks[rankOf(w.cards[0])]}` : `${w.cards.length} Blatt ${card(w.cards[0], v).name}–${deckOf(v).ranks[rankOf(w.cards.at(-1))]}`;
const teamName = (t, name) => `${name(t)} & ${name(t + 2)}`;
/* Farben in der Hand abwechselnd hell und dunkel */
const ORDER = [0, 2, 1, 3], sorted = hand => [...hand].sort((a, b) => ORDER.indexOf(suitOf(a)) - ORDER.indexOf(suitOf(b)) || a - b);

export const prompt = ({ view }) => view.stage === 'play' ? (view.trick.length ? 'Spiele eine Karte.' : 'Spiele aus.') : view.pushed ? 'Dein Partner hat geschoben. Wähle den Trumpf.' : 'Wähle den Trumpf oder schiebe.';
export function describe(ev, name, { view: v }) {
  if (ev.k === 'push') return `${name(ev.p)} schiebt.`;
  if (ev.k === 'trump') return `${name(ev.p)} wählt ${trumpName(ev.t, v)}.`;
  if (ev.k === 'play') return `${name(ev.p)} spielt ${card(ev.c, v).name}.`;
  if (ev.k === 'stoeck') return `${name(ev.p)} zeigt die Stöck (+20).`;
  if (ev.k === 'weis') return `${teamName(ev.team, name)} weisen ${ev.pts} Punkte.`;
  if (ev.k === 'trick') return `${name(ev.p)} macht den Stich (${ev.pts} Punkte).`;
  return `Runde fertig: ${teamName(0, name)} ${ev.round[0]}, ${teamName(1, name)} ${ev.round[1]}${ev.factor > 1 ? ` (zählt ${ev.factor}-fach)` : ''}.` + (ev.match ? ' Match!' : '');
}
export const sound = ev => ev.k === 'play' ? 'card' : ev.k === 'weis' || ev.k === 'stoeck' ? 'turn' : null;

export function mount(root, ctx) {
  const score = html('div', 'jass-score'), table = html('div', 'jass-table'), info = html('div', 'jass-info'), pickBar = html('div', 'jass-pick'), hand = html('div', 'hand');
  root.append(score, info, table, hand, pickBar);

  function paint(fresh) {
    const v = ctx.view, seat = ctx.seat, me = seat === null ? ctx.home : seat, l = ctx.legal(), over = v.phase === 'end';
    score.replaceChildren(...[0, 1].map(t => {
      const box = html('div', 'jass-team'); box.append(html('span', '', teamName(t, ctx.name)), html('b', '', String(v.scores[t])));
      if (v.stage === 'play') box.append(html('span', 'muted', `Runde: ${v.round[t]}`));
      return box;
    }));

    /* Trumpf und Weise */
    const bits = [];
    if (v.trump !== null) {
      const x = html('span', 'jass-trump'), f = factor(v.opts, v.trump);
      x.append(v.trump < 4 ? 'Trumpf: ' : 'Ansage: ', ...(v.trump < 4 ? [suitIcon(deckOf(v).suits[v.trump][0])] : []), html('b', '', trumpName(v.trump, v) + (f > 1 ? ` (${f}-fach)` : ''))); bits.push(x);
    }
    if (v.weis && v.tricks.length < 3) bits.push(html('span', 'muted', 'Weis: ' + v.weis.list.map(w => `${ctx.name(w.p)} ${weisName(w, v)} (${w.points})`).join(', ')));
    if (v.stage === 'trump' && v.done) bits.push(html('span', 'muted', `Letzte Runde: ${teamName(0, ctx.name)} ${v.done.round[0]}, ${teamName(1, ctx.name)} ${v.done.round[1]}`));
    info.replaceChildren(...bits);

    /* Stich in der Mitte; nach dem vierten Blatt bleibt er bis zur nächsten Karte liegen */
    const shown = v.trick.length || !v.last || (v.stage === 'play' && !v.tricks.length) ? { lead: v.lead, cards: v.trick } : v.last;
    const played = fresh.some(e => e.k === 'play') ? fresh.filter(e => e.k === 'play').at(-1).p : null;
    table.replaceChildren(...[0, 1, 2, 3].map(k => {
      const p = (me + k) % 4, c = shown.cards[(p - shown.lead + 4) % 4], box = html('div', `jass-seat at-${k} p${p}` + (v.cur === p && !over ? ' active' : '') + (shown.by === p ? ' winner' : ''));
      const tag = html('span', 'jass-name'); tag.append(html('span', 'dot'), html('span', 'sheet-name', ctx.name(p)));
      const slot = html('div', 'jass-slot'); if (c !== undefined) slot.append(createCard(card(c, v), { cls: played === p ? 'fresh' : '' }));
      box.append(tag, slot);
      return box;
    }));

    /* Ansage */
    const choose = l.filter(a => a.type !== 'play');
    pickBar.hidden = !choose.length;
    table.hidden = choose.length > 0 && !v.last; // leerer Tisch: Platz für Hand und Ansage
    pickBar.replaceChildren(...choose.map(a => {
      const b = html('button', 'btn' + (a.type === 'push' ? ' primary' : '')); b.type = 'button'; b.onclick = () => ctx.act(a);
      if (a.type === 'push') b.textContent = 'Schieben';
      else { const f = factor(v.opts, a.t); if (a.t < 4) b.append(suitIcon(deckOf(v).suits[a.t][0])); b.append(trumpName(a.t, v) + (f > 1 ? ` ×${f}` : '')); }
      return b;
    }));

    const can = new Set(l.filter(a => a.type === 'play').map(a => a.c));
    fillHand(hand, seat === null ? [] : sorted(v.hands[seat]).map(c => ({ card: card(c, v), can: can.has(c), press: () => ctx.act({ type: 'play', c }) })), can.size > 0);
  }
  return { update: paint };
}
