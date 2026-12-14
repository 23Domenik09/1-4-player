/* Paare finden – Darstellung */
import { html } from '../../core/util.js';
import { asset } from '../../assets.js';

/* Motive: [Schlüssel in assets.js, Name, Zeichen ohne eigenes Bild] */
const MOTIFS = [['apfel', 'Apfel', '🍎'], ['banane', 'Banane', '🍌'], ['kirschen', 'Kirschen', '🍒'], ['trauben', 'Trauben', '🍇'], ['pilz', 'Pilz', '🍄'], ['blume', 'Blume', '🌻'],
  ['baum', 'Baum', '🌲'], ['kaktus', 'Kaktus', '🌵'], ['sonne', 'Sonne', '☀️'], ['mond', 'Mond', '🌙'], ['schneemann', 'Schneemann', '⛄'], ['regenschirm', 'Regenschirm', '☂️'],
  ['katze', 'Katze', '🐱'], ['hund', 'Hund', '🐶'], ['frosch', 'Frosch', '🐸'], ['fisch', 'Fisch', '🐟'], ['biene', 'Biene', '🐝'], ['schildkroete', 'Schildkröte', '🐢'],
  ['auto', 'Auto', '🚗'], ['flugzeug', 'Flugzeug', '✈️'], ['schiff', 'Schiff', '⛵'], ['ball', 'Ball', '⚽'], ['gitarre', 'Gitarre', '🎸'], ['schluessel', 'Schlüssel', '🔑']];
const HOLD = 1400;

export const prompt = ({ view }) => view.up.length ? 'Decke die zweite Karte auf.' : 'Decke eine Karte auf.';
export const describe = (ev, name) => ev.k === 'pair' ? `${name(ev.p)} findet ein Paar: ${MOTIFS[ev.m[0]][1]}!` : ev.k === 'miss' ? `${name(ev.p)}: ${MOTIFS[ev.m[0]][1]} und ${MOTIFS[ev.m[1]][1]} passen nicht.` : null;
export const sound = ev => ev.k === 'pair' ? 'good' : 'card';

function face(m) {
  const el = html('span', 'paare-face'), [key, , sign] = MOTIFS[m], src = asset('paare.' + key);
  if (src) { const i = html('img'); i.src = src; i.alt = ''; el.append(i); } else el.textContent = sign;
  return el;
}

export function mount(root, ctx) {
  const score = html('p', 'score'), grid = html('div', `paare n${ctx.view.cards.length}`);
  const cards = ctx.view.cards.map((_, c) => {
    const b = html('button', 'paare-card'), back = html('span', 'paare-back'), src = asset('paare.rueckseite');
    if (src) { const i = html('img'); i.src = src; i.alt = ''; back.append(i); }
    b.type = 'button'; b.append(back); b.onclick = () => { if (ctx.legal().some(a => a.c === c)) ctx.act({ type: 'flip', c }); };
    grid.append(b);
    return { b, m: null };
  });
  root.append(score, grid);
  let timer;

  /* extra: Karten, die nach einem Fehlversuch noch kurz offen bleiben */
  function paint(extra = {}) {
    const v = ctx.view, can = new Set(ctx.legal().map(a => a.c));
    score.textContent = v.scores.map((x, p) => `${ctx.name(p)}: ${x}`).join(' · ');
    cards.forEach((x, c) => {
      const m = v.cards[c] ?? extra[c] ?? null, o = v.owner[c];
      if (m !== null && x.m !== m) { if (x.m !== null) x.b.lastChild.remove(); x.b.append(face(m)); x.m = m; }
      x.b.className = 'paare-card' + (m !== null ? ' open' : '') + (o !== null ? ` found p${o}` : '') + (can.has(c) ? ' can' : '');
      x.b.tabIndex = can.has(c) ? 0 : -1;
      x.b.setAttribute('aria-label', `Karte ${c + 1}: ` + (m === null ? 'verdeckt' : MOTIFS[m][1] + (o !== null ? `, Paar von ${ctx.name(o)}` : '')));
    });
  }
  return {
    update(fresh) {
      const ev = fresh.at(-1);
      if (!ev && timer) return paint(timer.extra); // nur die Verbindung hat sich geändert
      if (timer) clearTimeout(timer.id);
      timer = null;
      if (!ev || ev.k !== 'miss') return paint();
      const extra = { [ev.at[0]]: ev.m[0], [ev.at[1]]: ev.m[1] };
      timer = { extra, id: setTimeout(() => { timer = null; paint(); }, HOLD) };
      paint(extra);
    }
  };
}
