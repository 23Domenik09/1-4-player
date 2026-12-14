/* Der Browser des Gastgebers führt den Raum (room.js), auch wenn er selbst gerade einen anderen Bildschirm zeigt.
   Der Stand wird laufend gespeichert: Nach dem Neuladen geht die Partie über denselben Link weiter. */
import { Room, newCode, EMPTY_TTL } from './room.js';
import { loadGame } from './games.js';
import { serve } from './relay.js';
import { store, lock } from './util.js';

const KEEP = 4, NAP = 15e3; // so viele Räume merken; so viel Verspätung bedeutet: Das Gerät hat geschlafen
const running = new Map();  // Code → Promise<Host>

const saved = () => store.get('rooms', {});
function save(code, d) {
  const all = saved(); if (d) all[code] = { t: Date.now(), d }; else delete all[code];
  store.set('rooms', Object.fromEntries(Object.entries(all).filter(([, r]) => Date.now() - r.t < EMPTY_TTL).sort((a, b) => b[1].t - a[1].t).slice(0, KEEP)));
}

export async function createRoom(bus, cfg) {
  const game = await loadGame(cfg.game), code = newCode(() => crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296);
  save(code, Room.fresh(code, game, cfg, Date.now()));
  return code;
}

/* Liefert den Gastgeber-Teil, wenn dieser Browser den Raum führt, sonst null */
export function hostOf(bus, code) {
  if (!running.has(code)) {
    const p = begin(bus, code).catch(e => { console.error(e); return null; });
    running.set(code, p);
    p.then(h => { if (!h) running.delete(code); });
  }
  return running.get(code);
}

async function begin(bus, code) {
  if (!saved()[code]) return null;
  const release = await lock('b14-raum-' + code); // nur ein Fenster führt den Raum
  if (!release) return null;
  const { t, d } = saved()[code] || {};
  if (!d || Date.now() - t > EMPTY_TTL) { release(); return null; }

  const links = new Map(); // Verbindung → { send, close, seen }
  let relay = null, timer = null, due = 0, awake = null, used = false;
  const io = {
    now: Date.now, rand: () => crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296,
    seen: c => links.has(c) ? links.get(c).seen : 0,
    send: (c, m) => { const l = links.get(c); if (l) l.send(m); },
    close: c => { const l = links.get(c); if (l) l.close(); }
  };
  const room = new Room(await loadGame(d.game), io, d);
  room.shift(Date.now() - t); room.reconcile([]);

  const stop = () => { clearTimeout(timer); running.delete(code); removeEventListener('pagehide', pause); document.removeEventListener('visibilitychange', stayAwake); if (awake) awake.release().catch(() => {}); if (relay) relay.stop(); save(code, null); release(); };
  /* Fällige Züge ausführen und den nächsten Weckruf stellen. Läuft auch bei jedem Lebenszeichen der Mitspieler,
     weil Zeitgeber in einem Fenster im Hintergrund stark gebremst werden. */
  function run(changed) {
    clearTimeout(timer);
    const nap = due ? Date.now() - due : 0;
    if (nap > NAP) { room.shift(nap); for (const l of links.values()) l.seen += nap; }
    if (room.nextWake() <= Date.now()) { changed = true; if (!room.tick()) return stop(); }
    const people = room.d.seats.some(s => s && !s.bot); used = used || people;
    if (used && !people) return stop(); // alle haben den Warteraum verlassen
    if (changed) save(code, room.d);
    due = Math.max(room.nextWake(), Date.now() + 20);
    timer = setTimeout(run, Math.min(due - Date.now(), 2e9), false);
  }
  const join = (c, l) => links.set(c, { ...l, seen: Date.now() });
  const gone = c => { if (links.delete(c)) { room.disconnect(c); run(true); } };
  const receive = (c, m) => { if (!links.has(c)) return; room.receive(c, m); run(true); };
  const touch = c => { const l = links.get(c); if (l) l.seen = Date.now(); if (due && Date.now() >= due) run(false); };

  /* Fenster geht zu: Mitspieler sofort benachrichtigen statt sie warten zu lassen */
  const pause = () => { if (relay) relay.stop(); relay = null; save(code, room.d); };
  addEventListener('pagehide', pause);
  addEventListener('pageshow', e => { if (e.persisted && running.has(code)) location.reload(); });
  /* Bildschirm des Gastgebers während der Partie nicht ausschalten (wo der Browser das erlaubt) */
  const stayAwake = async () => { if (document.hidden || !navigator.wakeLock || !links.size) return; try { awake = await navigator.wakeLock.request('screen'); } catch (e) { /* z. B. Energiesparmodus */ } };
  document.addEventListener('visibilitychange', stayAwake);

  relay = await serve(bus, code, { open: join, msg: receive, seen: touch, close: gone });
  run(true);

  let n = 0;
  return {
    /* Eigener Platz des Gastgebers, ohne Umweg über das Internet */
    enter(cb) {
      const c = 'self-' + ++n; let open = true, quiet = 0;
      const end = () => { if (!open) return; open = false; clearInterval(watch); cb.close('host'); };
      const watch = setInterval(() => { quiet = bus.ok() ? 0 : quiet + 1; cb.status(quiet > 1 ? 'net' : null); }, 2000);
      const later = (f, x) => queueMicrotask(() => { if (open) f(x); });
      join(c, { send: m => { const copy = JSON.parse(JSON.stringify(m)); later(cb.msg, copy); }, close: () => later(() => { gone(c); end(); }) });
      const alive = setInterval(() => { if (open) touch(c); else clearInterval(alive); }, 10e3);
      stayAwake();
      later(cb.open);
      return { hosting: true, send: m => { if (!open) return false; const copy = JSON.parse(JSON.stringify(m)); queueMicrotask(() => receive(c, copy)); return true; }, close: () => { if (!open) return; queueMicrotask(() => gone(c)); end(); } };
    }
  };
}
