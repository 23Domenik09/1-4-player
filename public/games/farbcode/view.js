/* Farbcode knacken – Darstellung: zwei Tafeln mit Versuchen, darunter die Eingabe */
import { html } from '../../core/util.js';
import { asset } from '../../assets.js';

const COLORS = ['Rot', 'Blau', 'Grün', 'Gelb', 'Violett', 'Orange', 'Türkis', 'Braun'];
const hints = e => [e.hit && `${e.hit} am richtigen Platz`, e.near && `${e.near} am falschen Platz`].filter(Boolean).join(', ') || 'keine Farbe stimmt';

export const prompt = ({ view }) => view.stage === 'set' ? 'Lege deinen geheimen Farbcode fest.' : 'Versuche, den Code zu knacken.';
export const describe = (ev, name) => ev.k === 'set' ? `${name(ev.p)} hat den Code festgelegt.` : ev.solved ? `${name(ev.p)} knackt den Code im ${ev.n}. Versuch!` : `${name(ev.p)}: ${hints(ev)}.`;
export const sound = ev => ev.solved ? 'good' : 'place';

/* Farbstift; die Zahl macht die Farben auch ohne Farbsehen unterscheidbar */
function peg(c, tag = 'span') {
  const el = html(tag, 'peg' + (c === null ? ' empty' : ` c${c + 1}`), c === null ? '' : String(c + 1)), src = c === null ? null : asset('farbe.' + (c + 1));
  if (src) { const i = html('img'); i.src = src; i.alt = ''; el.replaceChildren(i); }
  if (tag === 'button') el.type = 'button';
  el.setAttribute('aria-label', c === null ? 'leer' : COLORS[c]);
  return el;
}

export function mount(root, ctx) {
  const boards = html('div', 'code-boards'), input = html('div', 'code-input-box'), slots = html('div', 'code-row'), palette = html('div', 'code-palette'), tools = html('div', 'row'), own = html('div', 'code-own');
  const ok = html('button', 'btn primary big'), clear = html('button', 'btn', 'Leeren');
  ok.type = clear.type = 'button';
  tools.append(clear, ok); input.append(slots, palette, tools);
  root.append(boards, own, input);
  let code = [], sel = 0, key = '';

  const size = () => ctx.view.opts.pos, full = () => code.every(x => x !== null);
  const reset = () => { code = Array(size()).fill(null); sel = 0; };
  clear.onclick = () => { reset(); paint(); };
  ok.onclick = () => ctx.act({ type: ctx.view.stage === 'set' ? 'set' : 'guess', code: code.slice() });
  function choose(c) { code[sel] = c; const next = code.indexOf(null); sel = next < 0 ? (sel + 1) % size() : next; paint(); }

  function board(p) {
    const v = ctx.view, el = html('section', `code-board p${p}` + (v.stage === 'guess' && v.cur === p && v.phase !== 'end' ? ' active' : '')), list = html('ol', 'code-list');
    el.append(html('h3', '', ctx.shared || p !== ctx.home ? `${ctx.name(p)} rät` : 'Deine Versuche'));
    for (let i = 0; i < v.opts.tries; i++) {
      const g = v.guesses[p][i], li = html('li', 'code-row' + (g ? '' : ' blank')), marks = html('span', `code-marks n${size()}`);
      li.append(html('span', 'code-no', String(i + 1)), ...(g ? g.g : Array(size()).fill(null)).map(c => peg(c)));
      if (g) { for (let k = 0; k < size(); k++) marks.append(html('span', 'mark' + (k < g.hit ? ' hit' : k < g.hit + g.near ? ' near' : ''))); marks.setAttribute('aria-label', hints(g)); }
      li.append(marks); list.append(li);
    }
    el.append(list);
    return el;
  }
  const secret = (label, c) => { const el = html('p', 'code-row'); el.append(html('span', 'code-label', label), ...c.map(x => peg(x))); return el; };

  function paint() {
    const v = ctx.view, me = ctx.seat, on = ctx.canAct;
    const now = `${v.stage}.${me}.${v.guesses.map(g => g.length)}`;
    if (now !== key) { key = now; reset(); }
    boards.hidden = v.stage === 'set';
    if (v.stage !== 'set') { const a = ctx.home || 0; boards.replaceChildren(board(a), board(1 - a)); }
    /* Am gemeinsamen Gerät den eigenen Code während des Spiels nicht zeigen */
    own.replaceChildren(...(v.phase === 'end' ? [0, 1].map(p => secret(`Code von ${ctx.name(p)}:`, v.codes[p])) : me !== null && v.codes[me] && !ctx.shared ? [secret('Dein Code:', v.codes[me])] : []));
    input.hidden = !on;
    slots.replaceChildren(...code.map((c, i) => { const b = peg(c, 'button'); b.classList.toggle('sel', i === sel); b.setAttribute('aria-label', `Platz ${i + 1}: ${c === null ? 'leer' : COLORS[c]}`); b.onclick = () => { if (i === sel) code[i] = null; sel = i; paint(); }; return b; }));
    palette.replaceChildren(...Array.from({ length: v.opts.colors }, (_, c) => { const b = peg(c, 'button'); b.disabled = v.stage === 'set' && !v.opts.repeat && code.includes(c) && code[sel] !== c; b.onclick = () => choose(c); return b; }));
    ok.textContent = v.stage === 'set' ? 'Code festlegen' : 'Prüfen'; ok.disabled = !full();
  }
  return { update: paint };
}
