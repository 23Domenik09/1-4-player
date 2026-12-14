/* HTML für Startseite, Einrichten und Warteraum (nur Darstellung, Ablauf in app.js) */
import { esc } from './util.js';
import { asset } from '../assets.js';
import { APP } from '../config.js';
import { LEVELS } from './rules-kit.js';
import { TIMERS } from './room.js';
import { soundLabel } from './table.js';

export const CATEGORIES = [['brett', 'Brett'], ['karten', 'Karten'], ['wuerfel', 'Würfel'], ['raetsel', 'Rätsel']];
export const MODES = [['bot', 'Allein gegen Bots'], ['local', 'Lokal am gleichen Gerät'], ['online', 'Online']];
const playersText = l => (l.length > 1 ? `${l[0]}–${l.at(-1)}` : l[0]) + ' Spieler';

/* Auswahlgruppe: data-set sagt app.js, welcher Wert geändert wird */
export const choices = (key, label, list, value, off) => `<fieldset class="choices"><legend>${esc(label)}</legend>${list.map(([v, l]) =>
  `<label class="choice"><input type="radio" name="${key}" data-set="${key}" value="${esc(v)}" ${v === value ? 'checked' : ''} ${off ? 'disabled' : ''}><span>${esc(l)}</span></label>`).join('')}</fieldset>`;
export const optionsHTML = (meta, opts, off) => (meta.options || []).map(o => o.type === 'toggle'
  ? `<label class="toggle"><input type="checkbox" data-set="opt.${o.key}" ${opts[o.key] ? 'checked' : ''} ${off ? 'disabled' : ''}>${esc(o.label)}</label>`
  : choices('opt.' + o.key, o.label, o.choices, opts[o.key], off)).join('');
const timerHTML = (value, off) => choices('timer', 'Zeit pro Zug', TIMERS.map(t => [t, t ? t + ' s' : 'ohne Limit']), value, off);
const countHTML = (meta, n, off) => meta.players.length > 1 ? choices('n', 'Spielerzahl', meta.players.map(x => [x, String(x)]), n, off) : '';
const noteHTML = meta => meta.note ? `<p class="muted">${esc(meta.note)}</p>` : '';
const nameHTML = name => `<label class="field">Dein Spitzname<input class="input" data-set="name" maxlength="18" autocomplete="nickname" value="${esc(name)}"></label>`;

const SAVES = 3; // so viele angefangene Partien sind sofort sichtbar
const savesHTML = l => `<ul class="seats">${l.map(s => `<li class="seat"><span class="name">${esc(s.meta.name)}<br><span class="muted">${esc(s.players.join(', '))}</span></span><button class="btn" type="button" data-act="resume" data-id="${s.meta.id}">Fortsetzen</button></li>`).join('')}</ul>`;

export function homeHTML({ metas, filter, saves, name, onlineReady }) {
  const list = metas.filter(m => (!filter.n || m.players.includes(filter.n)) && (!filter.cat || m.categories.includes(filter.cat)));
  return `<header class="bar"><h1>${esc(APP.name)}</h1><button class="btn" type="button" data-act="sound">${soundLabel()}</button></header>
  <section class="home-tools" ${onlineReady || saves.length ? '' : 'hidden'}>
    ${onlineReady ? `<form class="panel" data-form="join"><h2>Online-Raum beitreten</h2>${nameHTML(name)}
      <label class="field" for="code">Raumcode</label><div class="join"><input class="input code-input" id="code" name="code" maxlength="4" autocomplete="off" autocapitalize="characters" placeholder="K7P2"><button class="btn primary">Beitreten</button></div></form>` : ''}
    ${saves.length ? `<div class="panel"><h2>Partie fortsetzen</h2>${savesHTML(saves.slice(0, SAVES))}${saves.length > SAVES ? `<details class="more"><summary>${saves.length - SAVES} weitere anzeigen</summary>${savesHTML(saves.slice(SAVES))}</details>` : ''}</div>` : ''}
  </section>
  <section class="panel">${choices('filter.n', 'Spielerzahl', [[0, 'Alle'], [2, '2'], [3, '3'], [4, '4']], filter.n)}${choices('filter.cat', 'Kategorie', [['', 'Alle'], ...CATEGORIES], filter.cat)}</section>
  <ul class="games">${list.map(m => `<li><button class="game-tile" type="button" data-act="game" data-id="${m.id}">
    <span class="game-art" aria-hidden="true">${asset('spiel.' + m.id) ? `<img src="${esc(asset('spiel.' + m.id))}" alt="">` : esc(m.symbol)}</span>
    <h3>${esc(m.name)}</h3><span>${esc(m.short)}</span><span class="muted">${playersText(m.players)} · ${m.categories.map(c => CATEGORIES.find(x => x[0] === c)[1]).join(', ')}</span></button></li>`).join('')}</ul>
  ${list.length ? '' : '<p class="loading">Kein Spiel passt zu diesem Filter.</p>'}`;
}

export function setupHTML({ meta, cfg, name, onlineReady, saved }) {
  const bots = [0, 1, 2, 3].filter(b => b < cfg.n), types = [['', 'Mensch'], ...LEVELS.map(([v, l]) => [v, 'Bot ' + l])];
  const body = {
    bot: () => `${nameHTML(name)}${countHTML(meta, cfg.n)}${choices('level', 'Bot-Stärke', LEVELS, cfg.level)}`,
    local: () => `${countHTML(meta, cfg.n)}<ul class="seats">${cfg.seats.slice(0, cfg.n).map((s, i) => `<li class="seat p${i}"><span class="dot"></span>
      <input class="input" data-set="seat.${i}.name" maxlength="18" value="${esc(s.name)}" aria-label="Name von Spieler ${i + 1}">
      <select class="select" data-set="seat.${i}.bot" aria-label="Spieler ${i + 1} ist">${types.map(([v, l]) => `<option value="${v}" ${v === (s.bot || '') ? 'selected' : ''}>${l}</option>`).join('')}</select></li>`).join('')}</ul>`,
    online: () => onlineReady ? `${nameHTML(name)}${countHTML(meta, cfg.n)}${choices('bots', 'Plätze für Bots', bots.map(b => [b, String(b)]), Math.min(cfg.bots, cfg.n - 1))}${cfg.bots ? choices('level', 'Bot-Stärke', LEVELS, cfg.level) : ''}${timerHTML(cfg.timer)}`
      : '<p>Online geht nur über eine sichere Adresse (https). Gegen Bots und lokal kannst du trotzdem spielen.</p>'
  };
  return `<div class="narrow"><header class="bar"><button class="btn" type="button" data-act="home">Zurück</button><h1>${esc(meta.name)}</h1><button class="btn" type="button" data-act="rules">Regeln</button></header>
  ${saved ? `<div class="panel"><p>Du hast eine angefangene Partie.</p><button class="btn" type="button" data-act="resume" data-id="${meta.id}">Fortsetzen</button></div>` : ''}
  <div class="panel coach-offer"><p>Neu hier? Das Tutorial erklärt dir das Spiel Schritt für Schritt in einer Übungspartie.</p><button class="btn" type="button" data-act="tutorial">Tutorial starten</button></div>
  <section class="panel">${choices('mode', 'Spielmodus', MODES, cfg.mode)}${body[cfg.mode]()}${noteHTML(meta)}</section>
  ${meta.options.length ? `<section class="panel"><h2>Hausregeln</h2>${optionsHTML(meta, cfg.opts)}</section>` : ''}
  <button class="btn primary big" type="button" data-act="start" ${cfg.mode === 'online' && !onlineReady ? 'disabled' : ''}>${cfg.mode === 'online' ? 'Raum erstellen' : 'Spiel starten'}</button></div>`;
}

export function joinHTML(code, name) {
  return `<form class="narrow panel" data-form="name"><h1>Raum ${esc(code)} beitreten</h1>${nameHTML(name)}<div class="row"><button class="btn primary">Beitreten</button><button class="btn" type="button" data-act="home">Abbrechen</button></div></form>`;
}

export const waitHTML = (code, trouble) => `<div class="narrow panel"><h1>Raum ${esc(code)}</h1><p>${esc(trouble || 'Verbinde …')}</p>${trouble ? '<p class="muted">Stimmt der Code? Ist dort das Handy gesperrt, geht es weiter, sobald die Seite wieder offen ist.</p>' : ''}<button class="btn" type="button" data-act="home">Abbrechen</button></div>`;

export function lobbyHTML({ meta, room, me, hosting }) {
  const host = room.host === me, free = room.seats.some(s => !s), waiting = room.seats.some((s, i) => s && !s.bot && i !== room.host && (!s.ready || !s.online));
  const seat = (s, i) => {
    const sit = meta.teams && (!s || s.bot) ? `<button class="btn" type="button" data-act="sit" data-seat="${i}">Hierhin setzen</button>` : '';
    const kick = host && s && i !== me ? `<button class="btn" type="button" data-act="kick" data-seat="${i}">Entfernen</button>` : '';
    if (!s) return `<li class="seat p${i}"><span class="dot"></span><span class="name muted">Freier Platz</span>${host ? `<button class="btn" type="button" data-act="addBot" data-seat="${i}">Bot hinzufügen</button>` : ''}${sit}</li>`;
    const level = s.bot && (host ? `<select class="select" data-set="botLevel" data-seat="${i}" aria-label="Stärke von ${esc(s.name)}">${LEVELS.map(([v, l]) => `<option value="${v}" ${v === s.level ? 'selected' : ''}>${l}</option>`).join('')}</select>` : `<span class="tag">${LEVELS.find(l => l[0] === s.level)[1]}</span>`);
    const tag = s.bot ? level : !s.online ? '<span class="tag">getrennt</span>' : i === room.host ? '<span class="tag">Gastgeber</span>' : s.ready ? '<span class="tag ok">bereit</span>' : '<span class="tag">wartet</span>';
    return `<li class="seat p${i}"><span class="dot"></span><span class="name">${esc(s.name)}${i === me ? ' (du)' : ''}</span>${tag}${sit}${kick}</li>`;
  };
  const hint = free ? 'Es sind noch Plätze frei.' : waiting ? 'Warte, bis alle bereit sind.' : 'Alle sind bereit.';
  return `<div class="narrow"><header class="bar"><h1>${esc(meta.name)}: Warteraum</h1><button class="btn" type="button" data-act="rules">Regeln</button><button class="btn" type="button" data-act="leave">Verlassen</button></header>
  <section class="panel"><h2>Raumcode</h2><p class="room-code">${esc(room.code)}</p><div class="row"><button class="btn" type="button" data-act="copy">Einladungslink kopieren</button><button class="btn" type="button" data-act="share" ${navigator.share ? '' : 'hidden'}>Teilen</button></div>
    ${hosting ? '<p class="muted">Lass dieses Fenster offen: Dein Browser führt die Partie. Nach dem Verschicken des Links kehre wieder hierher zurück.</p>' : ''}</section>
  <section class="panel"><h2>Spieler</h2>${noteHTML(meta)}<ul class="seats">${room.seats.map(seat).join('')}</ul>
  ${host ? `<p class="muted">${hint}</p><button class="btn primary big" type="button" data-act="startOnline" ${free || waiting ? 'disabled' : ''}>Spiel starten</button>`
    : `<button class="btn big ${room.seats[me].ready ? '' : 'primary'}" type="button" data-act="ready">${room.seats[me].ready ? 'Doch nicht bereit' : 'Ich bin bereit'}</button><p class="muted">Der Gastgeber startet, sobald alle bereit sind.</p>`}</section>
  <section class="panel"><h2>Einstellungen</h2>${host ? '' : '<p class="muted">Diese legt der Gastgeber fest.</p>'}${countHTML(meta, room.n, !host)}${timerHTML(room.timer, !host)}${optionsHTML(meta, room.opts, !host)}</section></div>`;
}
