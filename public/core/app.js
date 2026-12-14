/* Ablauf der Seite. Die Adresse bestimmt den Bildschirm:
     #spiel-<id>    Spiel einrichten
     #tutorial-<id> Übungspartie mit Erklärungen
     #partie-<id>   lokale Partie (wird nach dem Neuladen fortgesetzt)
     #raum-<CODE>   Online-Raum */
import { $, esc, store, toast, dialog, closeDialog } from './util.js';
import { APP } from '../config.js';
import { listGames, loadGame } from './games.js';
import { cleanOpts, isLevel, BOT_NAMES } from './rules-kit.js';
import { isCode, cleanName, TIMERS } from './room.js';
import { LocalSession, OnlineSession } from './session.js';
import { onlineReady, createRoom, connect } from './net.js';
import { openTable, rulesHTML, soundLabel } from './table.js';
import { loadTutorial, practiceOf, createCoach } from './coach.js';
import { homeHTML, setupHTML, joinHTML, waitHTML, lobbyHTML, MODES } from './screens.js';
import { Snd } from './sound.js';

const root = $('#app');
const A = { metas: [], name: store.get('name', ''), filter: { n: 0, cat: '' }, meta: null, cfg: null, table: null, session: null, conn: null, code: null, room: null, me: null, run: 0 };
const go = hash => { if (location.hash.slice(1) === hash) route(); else location.hash = hash; };

/* ---------- Bildschirme ---------- */
async function route() {
  const run = ++A.run, [, kind, id] = location.hash.match(/^#(spiel|tutorial|partie|raum)-(.+)$/) || [];
  leaveScreen();
  scrollTo(0, 0);
  try {
    if (kind === 'spiel' && find(id)) showSetup(find(id));
    else if (kind === 'tutorial' && find(id)) await playTutorial(id, run);
    else if (kind === 'partie' && find(id)) await playLocal(id, run);
    else if (kind === 'raum' && isCode(id.toUpperCase())) showRoom(id.toUpperCase());
    else showHome();
  } catch (e) { console.error(e); toast('Das Spiel konnte nicht geladen werden.', true); if (run === A.run) showHome(); }
}
const find = id => A.metas.find(m => m.id === id);
function leaveScreen() {
  closeDialog();
  if (A.table) A.table.destroy();
  if (A.conn) A.conn.close();
  Object.assign(A, { table: null, conn: null, code: null, room: null, online: null, meta: null, cfg: null });
  netbar(null);
}
const TROUBLE = { net: 'Keine Verbindung – verbinde neu …', host: 'Der Gastgeber ist gerade nicht erreichbar. Sein Fenster muss offen sein. Ich versuche es weiter …' };
const netbar = why => { const b = $('#netbar'); b.hidden = !why; b.textContent = why ? TROUBLE[why] : ''; };

const loadSave = id => { const s = store.get('save_' + id, null); return s && s.state && s.cfg ? s : null; };
function showHome() {
  document.title = APP.name;
  const saves = A.metas.map(meta => ({ meta, s: loadSave(meta.id) })).filter(x => x.s).sort((a, b) => (b.s.t || 0) - (a.s.t || 0)).map(x => ({ meta: x.meta, players: x.s.cfg.players.map(p => p.name) }));
  draw(homeHTML({ metas: A.metas, filter: A.filter, saves, name: A.name, onlineReady }));
  if (A.notice) { dialog(`<h2>Online-Raum</h2><p>${esc(A.notice)}</p>`); A.notice = null; }
}

/* Neu zeichnen und den Tastatur-Fokus behalten */
function draw(markup) {
  const f = document.activeElement, sel = f && f.dataset && f.dataset.set ? `[data-set="${f.dataset.set}"]${f.type === 'radio' ? ':checked' : ''}${f.dataset.seat ? `[data-seat="${f.dataset.seat}"]` : ''}` : null;
  root.innerHTML = markup;
  if (sel) { const n = $(sel, root); if (n) n.focus({ preventScroll: true }); }
}

/* ---------- Einrichten ---------- */
function showSetup(meta) {
  document.title = `${meta.name} – ${APP.name}`;
  const c = store.get('setup_' + meta.id, {});
  A.meta = meta;
  A.cfg = {
    mode: MODES.some(m => m[0] === c.mode) ? c.mode : 'bot',
    n: meta.players.includes(c.n) ? c.n : meta.players[0],
    level: isLevel(c.level) ? c.level : 'normal',
    bots: Number.isInteger(c.bots) ? c.bots : 0,
    timer: TIMERS.includes(c.timer) ? c.timer : 0,
    seats: [0, 1, 2, 3].map(i => ({ name: (c.seats && c.seats[i] && c.seats[i].name) || 'Spieler ' + (i + 1), bot: c.seats && c.seats[i] && isLevel(c.seats[i].bot) ? c.seats[i].bot : false })),
    opts: cleanOpts(meta, c.opts)
  };
  drawSetup();
}
const drawSetup = () => draw(setupHTML({ meta: A.meta, cfg: A.cfg, name: A.name, onlineReady, saved: !!loadSave(A.meta.id) }));

async function start() {
  const { meta, cfg } = A;
  if (cfg.mode === 'online') {
    if (!A.name) return needName();
    const b = $('[data-act=start]', root), run = A.run; b.disabled = true; b.textContent = 'Raum wird erstellt …';
    try { const code = await createRoom({ game: meta.id, n: cfg.n, bots: Math.min(cfg.bots, cfg.n - 1), level: cfg.level, timer: cfg.timer, opts: cfg.opts }); if (run === A.run) go('raum-' + code); }
    catch (e) { toast(e.message, true); if (run === A.run) drawSetup(); }
    return;
  }
  const seats = cfg.mode === 'bot' ? Array.from({ length: cfg.n }, (_, i) => i ? { name: BOT_NAMES[i], bot: cfg.level } : { name: A.name || 'Spieler', bot: false })
    : cfg.seats.slice(0, cfg.n).map(s => ({ ...s }));
  if (seats.every(s => s.bot)) return toast('Mindestens ein Mensch muss mitspielen.', true);
  const begin = () => { A.session = { id: meta.id, cfg: { players: seats, opts: cfg.opts } }; go('partie-' + meta.id); };
  if (loadSave(meta.id)) dialog('<h2>Neue Partie starten?</h2><p>Deine angefangene Partie geht dabei verloren.</p>', [['Neue Partie', begin, 'primary'], ['Abbrechen']]);
  else begin();
}
function needName() { toast('Bitte gib zuerst deinen Spitznamen ein.', true); const i = $('[data-set=name]', root); if (i) i.focus(); }

async function playLocal(id, run) {
  const fresh = A.session && A.session.id === id ? A.session.cfg : null, saved = fresh ? null : loadSave(id);
  A.session = null;
  if (!fresh && !saved) return go('spiel-' + id);
  const game = await loadGame(id);
  if (run !== A.run) return;
  document.title = `${game.meta.name} – ${APP.name}`;
  const t = await openTable(root, new LocalSession(game, fresh || saved.cfg, saved), { onHome: () => go('') });
  if (run === A.run) A.table = t; else t.destroy();
}

async function playTutorial(id, run) {
  const [game, tut] = await Promise.all([loadGame(id), loadTutorial(id)]), back = () => go('spiel-' + id);
  if (run !== A.run) return;
  document.title = `${game.meta.name}: Tutorial – ${APP.name}`;
  const t = await openTable(root, new LocalSession(game, practiceOf(game.meta, tut, A.name || 'Spieler'), null, tut.seed), { onHome: back, coach: createCoach(tut.steps, back) });
  if (run === A.run) A.table = t; else t.destroy();
}

/* ---------- Online ---------- */
function showRoom(code) {
  A.code = code;
  if (!onlineReady) { toast('Online geht nur über eine sichere Adresse (https).', true); return go(''); }
  if (!A.name) return draw(joinHTML(code, A.name));
  draw(waitHTML(code));
  const run = A.run;
  let queue = Promise.resolve(); // Nachrichten der Reihe nach verarbeiten
  const conn = A.conn = connect(code, A.name, {
    onStatus: why => { if (A.conn !== conn) return; if (A.room) netbar(why); else if (why) draw(waitHTML(code, TROUBLE[why])); },
    onMsg: m => { queue = queue.then(() => run === A.run ? onRoom(m, conn, run) : null).catch(e => { console.error(e); toast('Es ist ein Fehler aufgetreten. Bitte lade die Seite neu.', true); }); }
  });
}
async function onRoom(m, conn, run) {
  if (m.t === 'gone') { A.notice = m.m; return go(''); }
  if (m.t === 'err') { toast(m.m, true); return Snd.bad(); }
  if (m.t === 'emoji') return A.table && A.table.emoji(m.seat, m.e);
  if (m.t !== 'room') return;
  A.room = m.room; A.me = m.me; A.meta = find(m.room.game);
  if (m.room.status === 'lobby') {
    document.title = `Raum ${A.code} – ${APP.name}`;
    return draw(lobbyHTML({ meta: A.meta, room: m.room, me: m.me, hosting: conn.hosting }));
  }
  if (A.online) return A.online.receive(m);
  const game = await loadGame(m.room.game);
  if (run !== A.run) return;
  A.online = new OnlineSession(game, conn);
  A.online.receive(m);
  document.title = `${game.meta.name} – ${APP.name}`;
  const t = await openTable(root, A.online, { onHome: () => m.room && A.room.status === 'end' ? leaveRoom() : dialog('<h2>Partie verlassen?</h2><p>Ein Bot spielt für dich weiter. Über den Einladungslink kannst du zurückkehren.</p>' + (conn.hosting ? '<p>Dein Browser führt diese Partie: Lass das Fenster offen, damit die anderen weiterspielen können.</p>' : ''), [['Verlassen', leaveRoom, 'primary'], ['Weiterspielen']]) });
  if (run === A.run) A.table = t; else t.destroy();
}
function leaveRoom() { if (A.conn) A.conn.send({ t: 'leave' }); go(''); }
const inviteLink = () => location.href.split('#')[0] + '#raum-' + A.code;
async function copyLink() {
  try { await navigator.clipboard.writeText(inviteLink()); toast('Link kopiert.'); }
  catch (e) { dialog('<h2>Einladungslink</h2><p class="link"></p>'); $('#dialog .link').textContent = inviteLink(); }
}

/* ---------- Eingaben ---------- */
const ACTIONS = {
  home: () => go(''),
  game: b => go('spiel-' + b.dataset.id),
  resume: b => go('partie-' + b.dataset.id),
  tutorial: () => go('tutorial-' + A.meta.id),
  rules: () => dialog(rulesHTML(A.meta)),
  sound: b => { Snd.toggle(); b.textContent = soundLabel(); },
  start,
  copy: copyLink,
  share: () => navigator.share({ title: APP.name, url: inviteLink() }).catch(() => {}),
  leave: leaveRoom,
  ready: () => A.conn.send({ t: 'ready', ready: !A.room.seats[A.me].ready }),
  addBot: b => A.conn.send({ t: 'addBot', seat: +b.dataset.seat, level: 'normal' }),
  kick: b => A.conn.send({ t: 'kick', seat: +b.dataset.seat }),
  sit: b => A.conn.send({ t: 'sit', seat: +b.dataset.seat }),
  startOnline: () => A.conn.send({ t: 'start' })
};
root.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b) ACTIONS[b.dataset.act](b); });

root.addEventListener('change', e => {
  const c = e.target, key = c.dataset.set; if (!key) return;
  const value = c.type === 'checkbox' ? c.checked : key.startsWith('opt.') ? optionValue(key.slice(4), c.value) : ['n', 'bots', 'timer', 'filter.n'].includes(key) ? +c.value : c.value;
  if (key === 'name') { A.name = cleanName(value); return store.set('name', A.name); }
  if (key.startsWith('filter.')) { A.filter[key.slice(7)] = value; return showHome(); }
  if (A.room) {
    if (key === 'botLevel') return A.conn.send({ t: 'addBot', seat: +c.dataset.seat, level: value });
    return A.conn.send({ t: 'setup', ...(key.startsWith('opt.') ? { opts: { ...A.room.opts, [key.slice(4)]: value } } : { [key]: value }) });
  }
  const cfg = A.cfg, [a, b, d] = key.split('.');
  if (a === 'opt') cfg.opts[b] = value;
  else if (a === 'seat') setSeat(cfg.seats, +b, d, value);
  else cfg[key] = value;
  store.set('setup_' + A.meta.id, cfg);
  if (d !== 'name') drawSetup();
});
/* Auswahlfelder liefern Text; zurück auf den Wert aus meta.json (der auch eine Zahl sein kann) */
const optionValue = (key, text) => A.meta.options.find(o => o.key === key).choices.find(c => String(c[0]) === text)[0];
function setSeat(seats, i, key, value) {
  const s = seats[i];
  if (key === 'name') { s.name = cleanName(value) || 'Spieler ' + (i + 1); return; }
  const auto = s.name === BOT_NAMES[i] || s.name === 'Spieler ' + (i + 1); // selbst gewählte Namen behalten
  s.bot = isLevel(value) ? value : false;
  if (auto) s.name = s.bot ? BOT_NAMES[i] : 'Spieler ' + (i + 1);
}

root.addEventListener('submit', e => {
  const f = e.target;
  if (!f.dataset.form) return; // Formulare der Spiele
  e.preventDefault();
  A.name = cleanName($('[data-set=name]', f).value); store.set('name', A.name);
  if (!A.name) return needName();
  if (f.dataset.form === 'name') return route();
  const code = f.elements.code.value.trim().toUpperCase();
  if (!isCode(code)) return toast('Der Raumcode hat vier Zeichen, z. B. K7P2.', true);
  go('raum-' + code);
});

addEventListener('hashchange', route);
listGames().then(m => { A.metas = m; route(); }).catch(e => { console.error(e); root.innerHTML = '<p class="loading">Die Spiele konnten nicht geladen werden. Bitte lade die Seite neu.</p>'; });
