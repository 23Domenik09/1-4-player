/* Würfel-Fünfer – Darstellung: fünf Würfel zum Antippen und der Punktezettel */
import { html } from '../../core/util.js';
import { createDie } from '../../core/dice.js';
import { UPPER, BONUS_FROM, ROLLS, bonusOf, lowerOf, score, upperSum, total } from './rules.js';

const NAMES = { 1: 'Einser', 2: 'Zweier', 3: 'Dreier', 4: 'Vierer', 5: 'Fünfer', 6: 'Sechser', chance: 'Chance', klein: 'Kleine Strasse', gross: 'Grosse Strasse', full: 'Full House', fuenf: 'Fünf Gleiche', paar: 'Ein Paar', paare: 'Zwei Paare' };
const label = (f, o) => NAMES[f] || (o.variant === 'nordisch' ? { drei: 'Drei Gleiche', vier: 'Vier Gleiche' } : { drei: 'Dreierpasch', vier: 'Viererpasch' })[f];

export const prompt = ({ view }) => !view.dice ? 'Würfle.' : view.left ? 'Behalte Würfel und würfle nochmals oder trage ein.' : 'Trage dein Ergebnis ein.';
export function describe(ev, name, { view }) {
  if (ev.k === 'roll') return `${name(ev.p)} würfelt ${ev.dice.join(' ')}.`;
  return `${name(ev.p)} ${ev.pts ? `trägt ${ev.pts} Punkte ein` : 'streicht'}: ${label(ev.field, view.opts)}.` + (ev.extra ? ' Dazu 50 Zusatzpunkte!' : '');
}
export const sound = ev => ev.k === 'roll' ? 'dice' : 'place';

export function mount(root, ctx) {
  let keep = 0, last = null;
  const dice = Array.from({ length: 5 }, (_, i) => {
    const die = createDie(), btn = html('button', 'die-button'); btn.type = 'button'; btn.append(die.el);
    btn.onclick = () => { keep ^= 1 << i; paint(); };
    return { die, btn };
  });
  const row = html('div', 'row dice-row'), btn = html('button', 'btn primary big'), sheets = html('div', 'sheets');
  btn.type = 'button'; btn.onclick = () => ctx.act({ type: 'roll', keep });
  row.append(...dice.map(d => d.btn));
  const bar = html('div', 'dice-bar'); bar.append(row, btn);
  root.append(bar, sheets);

  function table(title, rows) {
    const v = ctx.view, t = html('table', 'sheet'), head = html('tr');
    head.append(html('th', '', title), ...v.sheets.map((_, p) => { const th = html('th', `p${p}` + (p === v.cur && v.phase !== 'end' ? ' active' : '')); th.append(html('span', 'dot'), html('span', 'sheet-name', ctx.name(p))); return th; }));
    t.append(head, ...rows);
    return t;
  }
  function line(name, cells, cls) { const tr = html('tr', cls); tr.append(html('th', '', name), ...cells); return tr; }
  const sumLine = (name, fn, cls = 'sum') => line(name, ctx.view.sheets.map((_, p) => html('td', '', String(fn(p)))), cls);
  function fieldLine(f) {
    const v = ctx.view, can = ctx.canAct && v.dice;
    return line(label(f, v.opts), v.sheets.map((sheet, p) => {
      const td = html('td', last && last.p === p && last.field === f ? 'last' : '');
      if (sheet[f] !== undefined) td.textContent = sheet[f];
      else if (can && p === ctx.seat) {
        const pts = score(v, f), b = html('button', 'sheet-pick' + (pts ? '' : ' zero'), String(pts));
        b.type = 'button'; b.setAttribute('aria-label', `${label(f, v.opts)}: ${pts} Punkte eintragen`); b.onclick = () => ctx.act({ type: 'score', field: f });
        td.append(b);
      }
      return td;
    }));
  }
  function paint() {
    const v = ctx.view, can = ctx.canAct, choose = can && v.dice && v.left > 0;
    dice.forEach((d, i) => { const on = !!(keep >> i & 1); d.btn.disabled = !choose; d.btn.classList.toggle('held', on && !!v.dice); d.btn.setAttribute('aria-pressed', on); });
    btn.disabled = !can || !v.left || keep === 31;
    btn.textContent = v.left === ROLLS ? 'Würfeln' : `Nochmals würfeln (${v.left} übrig)`;
    const b = bonusOf(v.opts);
    sheets.replaceChildren(
      table('Oben', [...UPPER.map(fieldLine), sumLine(`Summe (ab ${BONUS_FROM}: +${b})`, p => `${upperSum(v, p)}${upperSum(v, p) >= BONUS_FROM ? ` + ${b}` : ''}`)]),
      table('Unten', [...lowerOf(v.opts).map(fieldLine), ...(v.opts.extra ? [sumLine('Zusatzpunkte', p => v.extra[p])] : []), sumLine('Total', p => total(v, p), 'sum total')]));
  }

  let shown = false;
  return {
    update(fresh) {
      const v = ctx.view, ev = fresh.filter(e => e.k === 'roll').at(-1), sc = fresh.filter(e => e.k === 'score').at(-1);
      if (!v.dice) keep = 0; else if (ev) keep = ev.keep;
      last = sc || (ev ? null : last);
      if (ev || !shown || !v.dice) dice.forEach((d, i) => d.die.show(v.dice && v.dice[i], { seat: v.cur, roll: shown && !!v.dice && !(keep >> i & 1) }));
      shown = true;
      paint();
    }
  };
}
