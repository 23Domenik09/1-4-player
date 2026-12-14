/* Verbindung zum Online-Raum.
   Normalfall: Der Browser des Gastgebers führt die Partie (host.js), Mitspieler erreichen ihn verschlüsselt (relay.js)
   über öffentliche Vermittlungsserver (mqtt.js). Es braucht kein Konto und keinen eigenen Server.
   Ist in config.js ein eigener Server eingetragen (server/worker.js), führt dieser die Partie. */
import { APP } from '../config.js';
import { store, lock } from './util.js';
import { brokerBus } from './mqtt.js';
import { localBus } from './net-local.js';
import { dial } from './relay.js';
import * as host from './host.js';

const isLocal = ['localhost', '127.0.0.1'].includes(location.hostname) && !new URLSearchParams(location.search).has('online');
export const onlineReady = !!APP.server || !!(globalThis.crypto && crypto.subtle); // verschlüsseln geht nur über https oder localhost
let theBus = null;
const bus = () => theBus || (theBus = isLocal ? localBus() : brokerBus());

export async function createRoom(cfg) {
  if (!APP.server) {
    if (!await bus().ready(9000)) throw new Error('Keine Verbindung. Bitte prüfe dein Internet und versuche es nochmals.');
    return host.createRoom(bus(), cfg);
  }
  let r;
  try { r = await fetch(APP.server + '/rooms', { method: 'POST', body: JSON.stringify(cfg) }); }
  catch (e) { throw new Error('Der Online-Server ist nicht erreichbar.'); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.code) throw new Error(j.error || 'Der Raum konnte nicht erstellt werden.');
  return j.code;
}

/* ---------- Ausweis pro Raum ----------
   Damit erkennt der Raum einen Spieler nach einem Abbruch wieder. Jedes Browser-Fenster bekommt einen eigenen
   Ausweis. Ein geschlossenes Fenster gibt seinen frei, sodass man über denselben Link zurückkehren kann. */
const held = new Set();
async function claim(token) {
  if (held.has(token)) return true;
  const got = !!await lock('b14-' + token);
  if (got) held.add(token);
  return got;
}
async function tokenFor(code) {
  const key = 'token_' + code, all = store.get('tokens', {});
  let mine = null; try { mine = sessionStorage.getItem(key); } catch (e) { /* gesperrt */ }
  for (const t of [mine, ...(all[code] || [])]) if (t && await claim(t)) { try { sessionStorage.setItem(key, t); } catch (e) { /* gesperrt */ } return t; }
  const t = crypto.randomUUID();
  await claim(t);
  try { sessionStorage.setItem(key, t); } catch (e) { /* gesperrt */ }
  const codes = Object.keys(all).filter(c => c !== code).slice(-9); // nur die letzten Räume merken
  store.set('tokens', { ...Object.fromEntries(codes.map(c => [c, all[c]])), [code]: [...(all[code] || []), t].slice(-6) });
  return t;
}

/* ---------- Leitung ohne eigenen Server: selbst Gastgeber oder beim Gastgeber anklopfen ---------- */
function openRelay(code, cb) {
  let link = null, done = false;
  const leave = () => { if (done) return; done = true; removeEventListener('pagehide', leave); if (link) link.close(); else cb.close('host'); };
  const down = why => { done = true; removeEventListener('pagehide', leave); cb.close(why); };
  addEventListener('pagehide', leave);
  host.hostOf(bus(), code).then(h => { if (done) return; link = h ? h.enter({ ...cb, close: down }) : dial(bus(), code, { ...cb, close: down }); });
  return { get hosting() { return !!link && !!link.hosting; }, send: m => !!link && link.send(m), close: leave };
}

/* ---------- Leitung zu einem eigenen Server ---------- */
function openSocket(code, cb) {
  const ws = new WebSocket(APP.server.replace(/^http/, 'ws') + '/rooms/' + code);
  let seen = Date.now(), asked = 0, done = false;
  const end = () => { if (done) return; done = true; clearInterval(beat); document.removeEventListener('visibilitychange', wake); try { ws.close(); } catch (e) { /* schon zu */ } cb.close('net'); };
  /* Lebenszeichen: Wer auf das letzte «ping» nicht geantwortet hat, gilt als getrennt. Im Hintergrund laufen Zeitgeber langsamer. */
  const silent = () => asked > seen && Date.now() - asked > 3500;
  const ping = () => { if (silent()) return end(); if (ws.readyState === 1) { asked = Date.now(); ws.send('ping'); } else if (Date.now() - seen > 20000) end(); };
  const beat = setInterval(ping, 15000);
  const wake = () => { if (document.hidden) return; ping(); setTimeout(() => { if (!done && silent()) end(); }, 4000); };
  document.addEventListener('visibilitychange', wake);
  ws.onopen = () => cb.open();
  ws.onmessage = e => { seen = Date.now(); if (e.data !== 'pong') cb.msg(JSON.parse(e.data)); };
  ws.onclose = ws.onerror = end;
  return { hosting: false, send: m => { if (ws.readyState !== 1) return false; ws.send(JSON.stringify(m)); return true; }, close: end };
}

/* ---------- Verbindung mit automatischem Wiederverbinden ----------
   onMsg bekommt alle Nachrichten des Raums, onStatus den Grund einer Störung: 'net', 'host' oder null (alles gut) */
export function connect(code, name, { onMsg, onStatus }) {
  let link = null, stopped = false, retry = null, delay = 800;
  const start = async () => {
    clearTimeout(retry); retry = null;
    const token = await tokenFor(code);
    if (stopped) return;
    const l = link = (APP.server ? openSocket : openRelay)(code, {
      open: () => { delay = 800; onStatus(null); l.send({ t: 'hello', token, name }); },
      msg: m => { if (stopped) return; if (m.t === 'gone') stop(); onMsg(m); },
      status: why => { if (!stopped && link === l) onStatus(why); },
      close: why => { if (stopped || link !== l) return; onStatus(why); retry = setTimeout(start, delay); delay = Math.min(delay * 1.7, 10000); }
    });
  };
  /* Handy entsperrt oder wieder im Netz: nicht auf den nächsten Versuch warten */
  const now = () => { if (retry && !document.hidden) { delay = 800; start(); } };
  document.addEventListener('visibilitychange', now); addEventListener('online', now);
  const stop = () => { stopped = true; clearTimeout(retry); document.removeEventListener('visibilitychange', now); removeEventListener('online', now); onStatus(null); if (link) link.close(); };
  start();
  return { get hosting() { return !!link && link.hosting; }, send: m => !!link && link.send(m), close: stop };
}
