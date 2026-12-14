/* Vermittlung über öffentliche MQTT-Server (WebSocket), nach dem Vorbild von Inselreich.
   Die Server reichen nur Nachrichten weiter. Alle laufen gleichzeitig: Fällt einer aus, merkt es niemand.
   Ein «Bus» kann: sub(thema, fn) → abmelden, pub(thema, paket), ok(), ready(ms). Für Tests auf localhost: net-local.js */
export const BROKERS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'];

const TE = new TextEncoder(), TD = new TextDecoder();
const join = (...parts) => { const o = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let i = 0; for (const p of parts) { o.set(p, i); i += p.length; } return o; };
const text = s => { const b = TE.encode(s); return join([b.length >> 8, b.length & 255], b); };
const packet = (type, ...parts) => { const body = join(...parts), len = []; let x = body.length; do { len.push(x % 128 | (x > 127 ? 128 : 0)); x = Math.floor(x / 128); } while (x); return join([type], len, body); };
const id = () => crypto.randomUUID().replace(/-/g, '').slice(0, 16);

const PING = 20e3, CONNECT = 9e3;

/* Verbindung zu einem Server, verbindet sich selbst neu */
class Broker {
  constructor(url, subs, onMsg, onState) { Object.assign(this, { url, subs, onMsg, onState, ok: false, pid: 1, delay: 800, ws: null }); this.connect(); }
  connect() {
    clearTimeout(this.retry); this.retry = null;
    let ws; try { ws = new WebSocket(this.url, ['mqtt']); } catch (e) { return this.later(); }
    this.ws = ws; this.buf = new Uint8Array(0); this.asked = 0; this.heard = 1;
    ws.binaryType = 'arraybuffer';
    this.wait = setTimeout(() => this.lost(ws), CONNECT);
    ws.onopen = () => ws.send(packet(0x10, text('MQTT'), [4, 2, 0, 90], text('b14' + id())));
    ws.onmessage = e => { if (this.ws === ws) this.feed(new Uint8Array(e.data)); };
    ws.onclose = ws.onerror = () => this.lost(ws);
  }
  lost(ws) {
    if (!ws || this.ws !== ws) return;
    clearTimeout(this.wait); clearInterval(this.beat); this.ws = null;
    try { ws.close(); } catch (e) { /* schon zu */ }
    const was = this.ok; this.ok = false; if (was) this.onState();
    this.later();
  }
  later() { this.retry = setTimeout(() => this.connect(), this.delay); this.delay = Math.min(this.delay * 1.7, 15e3); }
  now() { if (this.retry) { this.delay = 800; this.connect(); } }
  stop() { const ws = this.ws; this.ws = null; this.ok = false; clearTimeout(this.wait); clearTimeout(this.retry); clearInterval(this.beat); if (ws) try { ws.close(); } catch (e) { /* schon zu */ } }
  raw(b) { if (!this.ok || !this.ws || this.ws.readyState !== 1) return false; this.ws.send(b); return true; }
  next() { this.pid = this.pid % 65000 + 1; return [this.pid >> 8, this.pid & 255]; }
  sub(t) { this.raw(packet(0x82, this.next(), text(t), [0])); }
  unsub(t) { this.raw(packet(0xA2, this.next(), text(t))); }
  pub(t, s) { return this.raw(packet(0x30, text(t), TE.encode(s))); }
  ping() { if (this.asked > this.heard) return this.lost(this.ws); this.asked = Date.now(); this.raw(new Uint8Array([0xC0, 0])); }
  feed(chunk) {
    let b = this.buf.length ? join(this.buf, chunk) : chunk;
    this.heard = Date.now();
    for (;;) {
      let len = 0, mul = 1, i = 1, d = 128;
      while (d & 128 && i < b.length && i < 5) { d = b[i++]; len += (d & 127) * mul; mul *= 128; }
      if (d & 128 || b.length < i + len) break;
      const type = b[0] >> 4, body = b.subarray(i, i + len);
      b = b.subarray(i + len);
      if (type === 2) {
        if (body[1]) return this.lost(this.ws); // abgelehnt
        clearTimeout(this.wait); this.ok = true; this.delay = 800;
        for (const t of this.subs.keys()) this.sub(t);
        this.beat = setInterval(() => this.ping(), PING); this.onState();
      } else if (type === 3) { const n = body[0] << 8 | body[1]; this.onMsg(TD.decode(body.subarray(2, 2 + n)), TD.decode(body.subarray(2 + n))); }
    }
    this.buf = b.slice();
  }
}

export function brokerBus(urls = BROKERS) {
  const subs = new Map(), seen = new Set();
  let list = [], waiting = [], idle = null;
  const ok = () => list.some(b => b.ok);
  const onState = () => { if (ok()) { waiting.forEach(f => f(true)); waiting = []; } };
  const onMsg = (t, s) => {
    let m; try { m = JSON.parse(s); } catch (e) { return; }
    if (!m || typeof m !== 'object' || seen.has(m.m)) return; // kommt über jeden Server einmal an
    seen.add(m.m); if (seen.size > 3000) seen.delete(seen.values().next().value);
    for (const f of [...subs.get(t) || []]) f(m);
  };
  const start = () => { clearTimeout(idle); if (!list.length) list = urls.map(u => new Broker(u, subs, onMsg, onState)); };
  const wake = () => { if (!document.hidden) list.forEach(b => b.now()); };
  document.addEventListener('visibilitychange', wake); addEventListener('online', wake);
  return {
    ok,
    ready(ms) { start(); return ok() ? Promise.resolve(true) : new Promise(res => { waiting.push(res); setTimeout(() => res(ok()), ms); }); },
    sub(t, f) {
      start();
      if (!subs.has(t)) { subs.set(t, new Set()); list.forEach(b => b.sub(t)); }
      subs.get(t).add(f);
      return () => {
        const set = subs.get(t); if (!set || !set.delete(f) || set.size) return;
        subs.delete(t); list.forEach(b => b.unsub(t));
        if (!subs.size) { clearTimeout(idle); idle = setTimeout(() => { if (!subs.size) { list.forEach(b => b.stop()); list = []; } }, 10e3); } // nichts mehr zu tun: Verbindungen schliessen
      };
    },
    pub(t, m) { const s = JSON.stringify({ ...m, m: id() }); return list.map(b => b.pub(t, s)).some(Boolean); }
  };
}
