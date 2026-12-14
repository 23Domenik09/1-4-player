/* Wissensquiz – Darstellung */
import { html } from '../../core/util.js';
import { HOLD, PASS } from './rules.js';

const LEVEL = ['leicht', 'mittel', 'schwer'], points = n => n === 1 ? '1 Punkt' : n + ' Punkte';
export const prompt = ({ view }) => view.opts.mode !== 'buzzer' ? 'Wähle eine Antwort.' : view.buzz === null ? { all: 'Wer weiss es? Drückt den Buzzer!' } : 'Du hast gebuzzert. Wähle eine Antwort.';
export function describe(ev, name) {
  if (ev.k === 'buzz') return `${name(ev.p)} buzzert!`;
  if (ev.k === 'wrong') return `${name(ev.p)} liegt falsch (−1 Punkt).`;
  if (ev.k === 'pass') return `${name(ev.p)} weiss es nicht.`;
  if (ev.k === 'locked') return `${name(ev.p)} hat geantwortet.`;
  const ok = ev.picks.flatMap((x, p) => x === ev.r ? [name(p)] : []);
  return ok.length ? `Richtig: ${ok.join(', ')} (+${points(ev.s)}).` : 'Das wusste niemand.';
}
export const sound = ev => ev.k === 'reveal' ? (ev.picks.includes(ev.r) ? 'good' : 'bad') : ev.k === 'wrong' ? 'bad' : ev.k === 'buzz' ? 'turn' : null;

export function mount(root, ctx) {
  const score = html('ul', 'quiz-scores'), card = html('section', 'quiz-card'), info = html('p', 'muted'), text = html('h2', 'quiz-question'), list = html('div', 'quiz-answers'), bar = html('div', 'row quiz-bar'), next = html('button', 'btn primary big', 'Weiter');
  const answers = [0, 1, 2, 3].map(i => { const b = html('button', 'quiz-answer'); b.type = 'button'; b.onclick = () => ctx.act({ type: 'answer', i }); list.append(b); return b; });
  next.type = 'button'; next.onclick = () => release();
  card.append(info, text, list); root.append(score, card, bar);
  let hold = null, timer;
  const release = () => { clearTimeout(timer); hold = null; if (root.contains(card)) { paint(); ctx.refresh(); } };

  function button(label, cls, fn) { const b = html('button', 'btn big ' + cls, label); b.type = 'button'; b.onclick = fn; return b; }

  function paint() {
    const v = ctx.view, buzzer = v.opts.mode === 'buzzer', end = v.phase === 'end';
    /* Am Schluss bleibt die letzte Lösung stehen */
    const r = hold || (end ? v.evs.filter(e => e.k === 'reveal').at(-1) : null), q = r || v.q, on = !r && ctx.canAct && !(buzzer && v.buzz === null);
    score.replaceChildren(...v.scores.map((x, p) => {
      const pk = r ? r.picks[p] : v.picks[p], li = html('li', `quiz-score p${p}` + (!r && v.buzz === p ? ' buzz' : ''));
      const state = r ? (pk === r.r ? '✓' : pk === null ? '' : pk === PASS ? '–' : '✗') : pk === null ? (v.out[p] ? '✗' : '') : pk === PASS ? '–' : v.out[p] ? '✗' : '…';
      li.append(html('span', 'dot'), html('span', 'quiz-name', ctx.name(p)), html('b', '', String(x)), html('span', 'quiz-state', state));
      return li;
    }));
    info.textContent = `Frage ${Math.min(v.i + (r && !end ? 0 : 1), v.total)} von ${v.total} · ${q.g} · ${LEVEL[q.s - 1]} (${points(q.s)})`;
    text.textContent = q.f;
    answers.forEach((b, i) => {
      const mine = !r && ctx.seat !== null && !ctx.shared && v.picks[ctx.seat] === i, bad = r ? r.no.includes(i) || r.picks.includes(i) : v.no.includes(i);
      b.disabled = !on || v.no.includes(i);
      b.className = 'quiz-answer' + (r && i === r.r ? ' right' : bad ? ' wrong' : mine ? ' mine' : '');
      const who = r ? r.picks.flatMap((x, p) => x === i ? [p] : []) : [];
      b.replaceChildren(html('b', 'quiz-letter', 'ABCD'[i]), html('span', '', q.a[i]), ...who.map(p => { const d = html('span', `dot p${p}`); d.title = ctx.name(p); return d; }));
      b.setAttribute('aria-label', `${'ABCD'[i]}: ${q.a[i]}` + (r && i === r.r ? ' (richtig)' : '') + who.map(p => ', ' + ctx.name(p)).join(''));
    });
    /* Knöpfe: Buzzer (am gleichen Gerät einer pro Person), passen, weiter */
    const out = [];
    if (hold && !end) { if (!ctx.online && (!ctx.shared || !buzzer)) out.push(next); }
    else if (!end && ctx.canAct) {
      if (buzzer && v.buzz === null) {
        const who = ctx.shared ? ctx.players.flatMap((x, p) => x.bot || v.out[p] ? [] : [p]) : [ctx.seat];
        for (const p of who) { const b = button(ctx.shared ? ctx.name(p) : 'Buzzer', `quiz-buzzer p${p}`, () => ctx.act({ type: 'buzz' }, p)); b.setAttribute('aria-label', `Buzzer von ${ctx.name(p)}`); out.push(b); }
        out.push(button(ctx.shared ? 'Niemand weiss es' : 'Weiss nicht', '', () => who.every(p => ctx.act({ type: 'pass' }, p))));
      } else out.push(button('Weiss nicht', '', () => ctx.act({ type: 'pass' })));
    }
    bar.replaceChildren(...out);
  }
  return {
    note: () => hold && 'Auflösung',
    update(fresh) {
      const ev = fresh.filter(e => e.k === 'reveal').at(-1);
      if (ev) { clearTimeout(timer); hold = ev; timer = setTimeout(release, HOLD - 200); }
      paint();
    }
  };
}
