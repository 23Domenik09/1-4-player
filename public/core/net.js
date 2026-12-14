/* Verbindung zum Online-Raum. Ohne Server-Adresse gibt es auf localhost einen Testraum zwischen Browser-Fenstern. */
import { APP } from '../config.js';
import { store } from './util.js';

const isLocal = ['localhost', '127.0.0.1'].includes(location.hostname);
const testMode = !APP.server && isLocal;
export const onlineReady = !!APP.server || testMode;
const local = () => import('./net-local.js');

export async function createRoom(cfg) {
  if (testMode) return (await local()).createRoom(cfg);
  let r;
  try { r = await fetch(APP.server + '/rooms', { method: 'POST', body: JSON.stringify(cfg) }); }
  catch (e) { throw new Error('Der Online-Server ist nicht erreichbar.'); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.code) throw new Error(j.error || 'Der Raum konnte nicht erstellt werden.');
  return j.code;
}

/* ---------- Ausweis pro Raum ----------
   Damit erkennt der Server einen Spieler nach einem Abbruch wieder. Jedes Browser-Fenster bekommt einen eigenen
   Ausweis. Ein geschlossenes Fenster gibt seinen frei, sodass man über denselben Link zurückkehren kann. */
const held = new Set();
async function claim(token) {
  if (held.has(token) || !navigator.locks) return true;
  const got = await new Promise(res => { navigator.locks.request('b14-' + token, { ifAvailable: true }, lock => { res(!!lock); return lock ? new Promise(() => {}) : undefined; }); });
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

/* ---------- Verbindung mit automatischem Wiederverbinden ---------- */
function openSocket(code, cb) {
  const ws = new WebSocket(APP.server.replace(/^http/, 'ws') + '/rooms/' + code);
  let seen = Date.now(), asked = 0, done = false;
  const end = () => { if (done) return; done = true; clearInterval(beat); document.removeEventListener('visibilitychange', wake); try { ws.close(); } catch (e) { /* schon zu */ } cb.close(); };
  /* Lebenszeichen: Wer auf das letzte «ping» nicht geantwortet hat, gilt als getrennt. Im Hintergrund laufen Zeitgeber langsamer. */
  const silent = () => asked > seen && Date.now() - asked > 3500;
  const ping = () => { if (silent()) return end(); if (ws.readyState === 1) { asked = Date.now(); ws.send('ping'); } else if (Date.now() - seen > 20000) end(); };
  const beat = setInterval(ping, 15000);
  const wake = () => { if (document.hidden) return; ping(); setTimeout(() => { if (!done && silent()) end(); }, 4000); };
  document.addEventListener('visibilitychange', wake);
  ws.onopen = () => cb.open();
  ws.onmessage = e => { seen = Date.now(); if (e.data !== 'pong') cb.msg(JSON.parse(e.data)); };
  ws.onclose = ws.onerror = end;
  return { send: m => { if (ws.readyState !== 1) return false; ws.send(JSON.stringify(m)); return true; }, close: end };
}

/* onMsg bekommt alle Nachrichten des Raums, onStatus(true|false) den Zustand der Verbindung */
export function connect(code, name, { onMsg, onStatus }) {
  let link = null, stopped = false, retry = null, delay = 800;
  const dial = async () => {
    clearTimeout(retry); retry = null;
    const [token, open] = [await tokenFor(code), testMode ? (await local()).open : openSocket];
    if (stopped) return;
    const l = link = open(code, {
      open: () => { delay = 800; onStatus(true); l.send({ t: 'hello', token, name }); },
      msg: m => { if (stopped) return; if (m.t === 'gone') stop(); onMsg(m); },
      close: () => { if (stopped || link !== l) return; onStatus(false); retry = setTimeout(dial, delay); delay = Math.min(delay * 1.7, 10000); }
    });
  };
  /* Handy entsperrt oder wieder im Netz: nicht auf den nächsten Versuch warten */
  const now = () => { if (retry && !document.hidden) { delay = 800; dial(); } };
  document.addEventListener('visibilitychange', now); addEventListener('online', now);
  const stop = () => { stopped = true; clearTimeout(retry); document.removeEventListener('visibilitychange', now); removeEventListener('online', now); onStatus(true); if (link) link.close(); };
  dial();
  return { send: m => !!link && link.send(m), close: stop };
}
