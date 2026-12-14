/* Testraum ohne Server, nur auf localhost: Das Fenster des Gastgebers führt dieselbe Raum-Logik aus wie der
   Online-Server, andere Fenster desselben Browsers verbinden sich über einen BroadcastChannel. */
import { Room, newCode } from './room.js';
import { loadGame } from './games.js';

const channel = code => new BroadcastChannel('b14-raum-' + code);

export async function createRoom(cfg) {
  const game = await loadGame(cfg.game), code = newCode(Math.random), ch = channel(code);
  let timer; const seen = new Map();
  const io = { now: Date.now, rand: Math.random, seen: c => seen.get(c) || 0, send: (to, m) => ch.postMessage({ to, k: 'msg', m }), close: to => ch.postMessage({ to, k: 'close' }) };
  const room = new Room(game, io, Room.fresh(code, game, cfg, Date.now()));
  const plan = () => { clearTimeout(timer); const t = room.nextWake(); if (t) timer = setTimeout(() => { if (room.tick()) plan(); else ch.close(); }, Math.max(0, t - Date.now())); };
  ch.onmessage = ({ data }) => {
    if (data.to) return;
    seen.set(data.from, Date.now());
    if (data.k === 'ping') return;
    if (data.k === 'open') ch.postMessage({ to: data.from, k: 'open' });
    if (data.k === 'msg') room.receive(data.from, data.m);
    if (data.k === 'close') room.disconnect(data.from);
    plan();
  };
  return code;
}

export function open(code, cb) {
  const ch = channel(code), from = crypto.randomUUID();
  let ok = false, done = false;
  const end = tell => { if (done) return; done = true; clearTimeout(wait); clearInterval(beat); removeEventListener('pagehide', leave); if (tell) ch.postMessage({ from, k: 'close' }); setTimeout(() => ch.close(), 50); cb.close(); };
  const leave = () => end(true);
  const wait = setTimeout(() => { if (!ok) { cb.msg({ t: 'gone', m: 'Diesen Raum gibt es nicht (mehr).' }); end(false); } }, 2500);
  const beat = setInterval(() => ch.postMessage({ from, k: 'ping' }), 15000);
  addEventListener('pagehide', leave);
  ch.onmessage = ({ data }) => {
    if (data.to !== from || done) return;
    if (data.k === 'open') { ok = true; clearTimeout(wait); cb.open(); }
    if (data.k === 'msg') cb.msg(data.m);
    if (data.k === 'close') end(false);
  };
  ch.postMessage({ from, k: 'open' });
  return { send: m => { if (!ok || done) return false; ch.postMessage({ from, k: 'msg', m }); return true; }, close: leave };
}
