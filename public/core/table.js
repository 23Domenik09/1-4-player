/* Spieltisch: gemeinsamer Rahmen für alle Spiele (Spielerleiste, Hinweis, Ton, Sichtschutz, Siegerbildschirm).

   Ein Spiel liefert view.js mit:
     mount(root, ctx) → { update(neueEreignisse) }   Brett aufbauen und nachführen; optional note(): Hinweis, solange
                                                     noch eine Lösung gezeigt wird (danach ctx.refresh() aufrufen)
     prompt(ctx)                                     Hinweistext, wenn man selbst dran ist (optional); { all: Text } = gilt für alle
     describe(ev, name, ctx)                         Verlaufstext zu einem Ereignis (optional)
     sound(ev)                                       Name eines Tons aus sound.js (optional) */
import { $, html, esc, toast, dialog, closeDialog } from './util.js';
import { Snd } from './sound.js';
import { loadView } from './games.js';
import { EMOJIS } from './room.js';
import { preload } from '../assets.js';

export const soundLabel = () => Snd.on ? 'Ton: an' : 'Ton: aus';
export const rulesHTML = meta => `<h2>${esc(meta.name)} – Regeln</h2><ul class="rules">${meta.rules.map(r => `<li>${esc(r)}</li>`).join('')}</ul>`;

export async function openTable(root, session, { onHome, coach }) {
  preload(session.meta.id);
  const mod = await loadView(session.meta.id);
  let view = null, gen = -1, lastEv = 0, wasMine = false, endT = null;

  root.innerHTML = `<section class="table">
    <header class="bar"><button class="btn" type="button" data-t="home">Zurück</button><h1>${esc(session.meta.name)}</h1>
      <button class="btn" type="button" data-t="rules">Regeln</button><button class="btn" type="button" data-t="sound"></button></header>
    <ul class="players"></ul>
    <p class="prompt" aria-live="polite"></p>
    <div class="board"></div>
    <p class="log"></p>
    <div class="emojis" ${session.online ? '' : 'hidden'}>${EMOJIS.map(e => `<button class="btn icon" type="button" data-emoji="${e}" aria-label="${e} senden">${e}</button>`).join('')}</div>
    <div class="cover" hidden></div></section>`;
  const el = { players: $('.players', root), prompt: $('.prompt', root), board: $('.board', root), log: $('.log', root), cover: $('.cover', root), sound: $('[data-t=sound]', root) };
  el.sound.textContent = soundLabel();
  if (coach) el.players.after(coach.el);
  root.firstElementChild.addEventListener('click', e => {
    const b = e.target.closest('[data-t],[data-emoji]'); if (!b) return;
    if (b.dataset.emoji) session.emoji(b.dataset.emoji);
    if (b.dataset.t === 'home') onHome();
    if (b.dataset.t === 'rules') dialog(rulesHTML(session.meta));
    if (b.dataset.t === 'sound') { Snd.toggle(); el.sound.textContent = soundLabel(); }
  });

  const name = i => session.players[i].name;
  const ctx = {
    get view() { return session.view; }, get seat() { return session.seat; }, get canAct() { return session.canAct; }, get players() { return session.players; },
    /* Platz, dessen Seite unten liegen soll (am gemeinsamen Gerät bleibt das Brett stehen) */
    get home() { const h = session.players.flatMap((p, i) => p.bot ? [] : [i]); return session.online ? session.seat : h.length === 1 ? h[0] : 0; },
    /* Mehrere Menschen schauen auf denselben Bildschirm */
    get shared() { return !session.online && session.players.filter(p => !p.bot).length > 1; },
    get online() { return session.online; },
    refresh: () => prompt(),
    name, legal: () => session.legal(),
    act(a, p) {
      const err = session.act(a, p);
      if (err) { toast(err, true); Snd.bad(); return false; }
      if (coach) coach.done(a.type);
      if (session.online) render(); // Eingabe bis zur Antwort des Servers sperren
      return true;
    }
  };

  function render() {
    const v = session.view;
    if (session.gen !== gen) {
      gen = session.gen; clearTimeout(endT); endT = null; closeDialog();
      el.board.replaceChildren(); el.log.textContent = ''; lastEv = v.evN; wasMine = false;
      view = mod.mount(el.board, ctx);
    }
    const acts = session.actors, fresh = v.evs.filter(e => e.id > lastEv);
    lastEv = v.evN;

    el.players.replaceChildren(...session.players.map((p, i) => {
      const li = html('li', `player p${i}` + (acts.includes(i) ? ' active' : ''));
      li.append(html('span', 'dot'), html('span', 'name', p.name));
      if (session.online && i === session.seat) li.append(html('span', 'tag', 'du'));
      if (!p.online) li.append(html('span', 'tag', p.auto ? 'Bot übernimmt' : 'getrennt'));
      return li;
    }));

    el.cover.hidden = session.cover === null;
    el.board.hidden = !el.cover.hidden;
    if (session.cover !== null) {
      const b = html('button', 'btn primary big', 'Ich bin bereit'); b.type = 'button'; b.onclick = () => session.uncover();
      el.cover.replaceChildren(html('h1', '', `Gerät an ${name(session.cover)} weitergeben`), html('p', '', 'Die anderen schauen bitte weg.'), b);
      b.focus();
    }

    const last = fresh.map(e => mod.describe && mod.describe(e, name, ctx)).filter(Boolean).at(-1);
    if (last) el.log.textContent = last;
    view.update(fresh);
    prompt();
    fresh.forEach(e => { const s = mod.sound && mod.sound(e); if (s) Snd[s](); });

    const mine = session.canAct;
    if (mine && !wasMine && !fresh.length && session.online) Snd.turn();
    wasMine = mine;
    if (session.result && endT === null) endT = setTimeout(showEnd, fresh.length ? Math.max(1500, v.pause || 0) : 300);
  }

  function prompt() {
    const acts = session.actors;
    let t;
    const note = view.note && view.note();
    if (session.result) t = 'Partie beendet';
    else if (note) t = note;
    else if (session.canAct) { const x = (mod.prompt && mod.prompt(ctx)) || 'Du bist dran.'; t = x.all || (ctx.shared ? name(session.seat) + ': ' : '') + x; }
    else if (session.pending) t = '…';
    else t = acts.map(name).join(' und ') + (acts.length > 1 ? ' sind dran.' : ' ist dran.');
    if (session.deadline && !session.result) t += ` (${Math.max(0, Math.ceil((session.deadline - Date.now()) / 1000))} s)`;
    if (el.prompt.textContent !== t) el.prompt.textContent = t;
  }

  function showEnd() {
    const places = session.result.places, top = places[0];
    const teams = session.meta.teams && places.length > 1; // Teams teilen sich einen Platz
    const title = teams ? `${top.map(name).join(' und ')} gewinnen!` : top.length > 1 ? 'Unentschieden' : `${name(top[0])} gewinnt!`;
    let rank = 1;
    const rows = places.map(g => { const r = rank; rank += teams ? 1 : g.length; return g.map(i => `<li class="p${i}"><b>${r}.</b><span class="dot"></span>${esc(name(i))}</li>`).join(''); }).join('');
    const btns = session.practice ? [['Richtige Partie starten', onHome, 'primary'], ['Brett ansehen']] : [['Brett ansehen'], ['Zurück zur Übersicht', onHome]];
    if (session.canRematch) btns.unshift(['Revanche', () => session.rematch(), 'primary']);
    dialog(`<h2>${esc(title)}</h2><ol class="ranking">${rows}</ol>${session.canRematch || session.practice ? '' : '<p class="muted">Der Gastgeber kann eine Revanche starten.</p>'}`, btns);
    Snd.win();
  }

  session.onchange = render;
  const tick = setInterval(() => { if (session.deadline) prompt(); }, 500);
  session.start();

  return {
    emoji(seat, e) { const li = el.players.children[seat]; if (!li) return; const b = html('span', 'bubble', e); li.append(b); setTimeout(() => b.remove(), 2500); },
    destroy() { clearInterval(tick); clearTimeout(endT); closeDialog(); session.stop(); }
  };
}
