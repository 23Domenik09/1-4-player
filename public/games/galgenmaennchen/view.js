/* Galgenmännchen – Darstellung */
import { svg, html } from '../../core/util.js';
import { LETTERS, HOLD } from './rules.js';

export const prompt = ({ view }) => view.stage === 'set' ? 'Denke dir ein Wort aus.' : 'Rate einen Buchstaben oder das ganze Wort.';
export function describe(ev, name) {
  if (ev.k === 'set') return `${name(ev.p)} hat sich ein Wort mit ${ev.n} Buchstaben ausgedacht.`;
  if (ev.k === 'letter') return ev.n ? `${name(ev.p)} rät ${ev.l}: ${ev.n} Treffer!` : `${name(ev.p)} rät ${ev.l}: kommt nicht vor.`;
  if (ev.k === 'wrong') return `${name(ev.p)} rät «${ev.word}» – leider falsch.`;
  return ev.p === null ? `Nicht gelöst! Das Wort war ${ev.word}.` : `${name(ev.p)} löst das Wort: ${ev.word}!`;
}
export const sound = ev => ev.k === 'done' ? (ev.p === null ? 'bad' : 'good') : ev.k === 'letter' && ev.n ? 'place' : ev.k === 'set' ? 'place' : 'hit';

/* Zehn Teile; bei weniger erlaubten Fehlern stehen die ersten schon da */
const PARTS = ['M20,230H140M50,230V20', 'M50,20H170M50,60L90,20', 'M170,20V50', { cx: 170, cy: 70, r: 20 }, 'M170,90V150', 'M170,105L140,130', 'M170,105L200,130', 'M170,150L145,195', 'M170,150L195,195', 'M162,66l5,5m0,-5l-5,5M174,66l5,5m0,-5l-5,5M163,81q7,-5 14,0'];

export function mount(root, ctx) {
  const parts = PARTS.map((d, i) => typeof d === 'string' ? svg('path', { d, class: i < 3 ? 'hang-wood' : 'hang-man' }) : svg('circle', { ...d, class: 'hang-man' }));
  const info = html('p', 'score'), topic = html('p', 'hang-topic'), word = html('div', 'hang-word'), keys = html('div', 'hang-keys'), form = html('form', 'hang-form'), field = html('input', 'input'), go = html('button', 'btn primary');
  const top = html('div', 'hang-top'), side = html('div', 'hang-side');
  side.append(topic, word); top.append(svg('svg', { viewBox: '0 0 220 245', class: 'hang-art', 'aria-hidden': 'true' }, ...parts), side);
  const buttons = [...LETTERS].map(l => { const b = html('button', 'btn hang-key', l); b.type = 'button'; b.onclick = () => guess(l); keys.append(b); return b; });
  Object.assign(field, { maxLength: 16, autocomplete: 'off', spellcheck: false }); field.setAttribute('autocapitalize', 'characters');
  form.append(field, go); root.append(info, top, keys, form);
  let hold = null, stage = '';

  const free = () => ctx.canAct && !hold && ctx.view.stage === 'guess';
  const guess = l => { if (free() && !ctx.view.tried.includes(l)) ctx.act({ type: 'letter', l }); };
  form.onsubmit = e => { e.preventDefault(); if (!hold && field.value.trim() && ctx.act({ type: ctx.view.stage === 'set' ? 'set' : 'solve', word: field.value })) field.value = ''; };
  /* Buchstaben auch mit der Tastatur raten */
  const onKey = e => {
    if (!root.isConnected || !root.contains(keys)) return document.removeEventListener('keydown', onKey);
    if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest('input, dialog')) return;
    const l = e.key.toUpperCase(); if (l.length === 1 && LETTERS.includes(l)) guess(l);
  };
  document.addEventListener('keydown', onKey);

  function paint() {
    const v = ctx.view, now = hold || v, on = free(), set = v.stage === 'set' && !hold, mine = set && ctx.canAct;
    info.textContent = v.scores.map((x, p) => `${ctx.name(p)}: ${x}`).join(' · ');
    const wrong = now.wrong, base = PARTS.length - v.opts.lives;
    parts.forEach((x, i) => x.classList.toggle('off', i >= base + wrong));
    const shown = hold ? [...hold.word] : v.shown, full = hold ? hold.shown : v.shown;
    word.hidden = set; word.classList.toggle('long', shown.length > 11);
    word.replaceChildren(...shown.map((l, i) => html('span', 'hang-letter' + (l && !full[i] ? ' missed' : ''), l || '')));
    word.setAttribute('aria-label', 'Gesuchtes Wort: ' + shown.map(l => l || 'Lücke').join(' '));
    /* Am gemeinsamen Gerät darf das ausgedachte Wort nicht mehr auftauchen */
    const own = !hold && v.stage === 'guess' && v.word && v.phase !== 'end' && !ctx.shared;
    topic.textContent = (v.phase === 'end' || hold ? '' : `Wort ${v.no + 1} von ${v.opts.rounds * v.n}`) + (set ? (mine ? '' : ` · ${ctx.name(v.setter)} denkt sich ein Wort aus.`) : !hold && v.topic ? ` · Thema: ${v.topic}` : '') + (own ? ` · Dein Wort: ${v.word}` : '');
    keys.hidden = set || v.phase === 'end'; form.hidden = !(mine || on);
    const tried = hold ? hold.tried : v.tried;
    buttons.forEach((b, i) => { const l = LETTERS[i], used = tried.includes(l); b.disabled = !on || used; b.classList.toggle('hit', used && shown.includes(l)); b.classList.toggle('miss', used && !shown.includes(l)); });
    field.placeholder = mine ? 'Dein Wort (3 bis 16 Buchstaben)' : 'Ganzes Wort raten'; field.setAttribute('aria-label', field.placeholder); go.textContent = mine ? 'Festlegen' : 'Raten';
    const key = v.no + v.stage + ctx.seat; if (key !== stage) { stage = key; field.value = ''; if (mine) field.focus(); }
  }
  let timer;
  return {
    note: () => hold && (hold.p === null ? 'Nicht gelöst' : 'Gelöst!'),
    update(fresh) {
      const done = fresh.filter(e => e.k === 'done').at(-1);
      if (done) { clearTimeout(timer); hold = done; timer = setTimeout(() => { hold = null; if (root.contains(keys)) { paint(); ctx.refresh(); } }, HOLD - 200); }
      paint();
    }
  };
}
