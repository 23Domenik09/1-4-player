/* Sichere Leitung zwischen Gastgeber und Mitspieler über einen Bus (mqtt.js, net-local.js).
   Öffentliche Server können mitlesen. Darum vereinbaren beide Seiten pro Verbindung einen Schlüssel (ECDH) und
   verschlüsseln jede Nachricht (AES-GCM). Verlorene Pakete werden nochmals geschickt, die Reihenfolge bleibt erhalten.

   Pakete: k = open (Anklopfen, mit pub) · d (Daten: s Nummer, iv, x) · a (Bestätigung) · p (Lebenszeichen) · x (Ende)
           id = Verbindung, a = letzte lückenlos erhaltene Nummer */
export const TIMES = { knock: 2000, ping: 5000, resend: 1500, silent: 10000, slow: 4000 };
const MAX_CONNS = 24, MAX_EARLY = 400, MAX_PACKET = 2e5;

const TE = new TextEncoder(), TD = new TextDecoder(), EC = { name: 'ECDH', namedCurve: 'P-256' };
const b64 = buf => { let s = ''; for (const c of new Uint8Array(buf)) s += String.fromCharCode(c); return btoa(s); };
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const newKeys = async () => { const k = await crypto.subtle.generateKey(EC, false, ['deriveKey']); return { own: k.privateKey, pub: b64(await crypto.subtle.exportKey('raw', k.publicKey)) }; };
const secret = async (keys, pub) => crypto.subtle.deriveKey({ name: 'ECDH', public: await crypto.subtle.importKey('raw', unb64(pub), EC, false, []) }, keys.own, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
/* Der Raumcode selbst steht nicht im Klartext auf dem Server */
const topicOf = async code => '1-4-player/v1/' + b64(await crypto.subtle.digest('SHA-256', TE.encode('1-4-player ' + code))).replace(/[^\w]/g, '').slice(0, 24);

/* Eine Richtung hin, eine zurück. side: 'h' (Gastgeber) oder 'c' (Mitspieler) */
class Pipe {
  constructor(key, side, put, onData) { Object.assign(this, { key, side, put, onData, out: 0, in: 0, open: new Map(), early: new Map(), job: Promise.resolve(), busy: false, done: false }); }
  aad(side, s) { return TE.encode(side + s); }
  send(m) {
    const s = ++this.out;
    this.job = this.job.then(async () => {
      const iv = crypto.getRandomValues(new Uint8Array(12)), x = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: this.aad(this.side, s) }, this.key, TE.encode(JSON.stringify(m)));
      const p = { k: 'd', s, iv: b64(iv), x: b64(x) };
      this.open.set(s, { p, t: Date.now() }); this.put({ ...p, a: this.in });
    });
  }
  receive(p) {
    for (const s of this.open.keys()) if (s <= p.a) this.open.delete(s);
    if (p.k !== 'd') return;
    if (Number.isInteger(p.s) && p.s > this.in && p.s < this.in + MAX_EARLY && typeof p.x === 'string' && p.x.length < MAX_PACKET && typeof p.iv === 'string') this.early.set(p.s, p);
    this.drain();
  }
  async drain() {
    if (this.busy) return;
    this.busy = true;
    for (let p; !this.done && (p = this.early.get(this.in + 1));) {
      this.early.delete(p.s);
      let m; try { m = JSON.parse(TD.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(p.iv), additionalData: this.aad(this.side === 'h' ? 'c' : 'h', p.s) }, this.key, unb64(p.x)))); } catch (e) { continue; } // gefälscht oder beschädigt
      if (this.done) break;
      this.in = p.s; this.early.delete(p.s);
      try { this.onData(m); } catch (e) { console.error(e); }
    }
    this.busy = false;
    if (!this.done) this.put({ k: 'a', a: this.in });
  }
  resend() { let n = 0; const now = Date.now(); for (const o of this.open.values()) if (now - o.t >= TIMES.resend && n++ < 8) { o.t = now; this.put({ ...o.p, a: this.in }); } }
}
const isId = x => typeof x === 'string' && /^[\w-]{8,40}$/.test(x);

/* ---------- Gastgeber ----------
   on.open(conn, { send, close }), on.msg(conn, m), on.seen(conn), on.close(conn) */
export async function serve(bus, code, on) {
  const keys = await newKeys(), topic = await topicOf(code), conns = new Map();
  const put = (id, p) => bus.pub(topic + '/' + id, p);
  const drop = (id, tell) => { const c = conns.get(id); if (!c) return; conns.delete(id); if (c.pipe) c.pipe.done = true; if (tell) put(id, { k: 'x' }); on.close(id); };
  const off = bus.sub(topic + '/host', async p => {
    const id = p.id; if (!isId(id)) return;
    let c = conns.get(id);
    if (p.k === 'open') {
      if (c) { if (c.pipe) put(id, { k: 'open', pub: keys.pub }); return; }
      if (conns.size >= MAX_CONNS || typeof p.pub !== 'string') return;
      conns.set(id, c = { pipe: null });
      let key; try { key = await secret(keys, p.pub); } catch (e) { conns.delete(id); return; }
      if (conns.get(id) !== c) return;
      c.pipe = new Pipe(key, 'h', q => put(id, q), m => { if (conns.get(id) === c) on.msg(id, m); });
      on.open(id, { send: m => c.pipe.send(m), close: () => { const j = c.pipe.job; j.then(() => drop(id, true)); } });
      put(id, { k: 'open', pub: keys.pub });
      return;
    }
    if (p.k === 'x') return drop(id);
    if (!c) return void put(id, { k: 'x' }); // z. B. nach dem Neuladen: Mitspieler soll neu anklopfen
    if (!c.pipe) return;
    on.seen(id); c.pipe.receive(p);
    if (p.k === 'p') put(id, { k: 'a', a: c.pipe.in });
  });
  const beat = setInterval(() => { for (const c of conns.values()) if (c.pipe) c.pipe.resend(); }, 500);
  return { stop() { clearInterval(beat); off(); for (const id of [...conns.keys()]) drop(id, true); } };
}

/* ---------- Mitspieler ----------
   cb.open(), cb.msg(m), cb.close(grund), cb.status(grund | null); grund: 'host' (Gastgeber schweigt) oder 'net' (kein Server) */
export function dial(bus, code, cb) {
  const id = crypto.randomUUID(), begin = Date.now();
  let pipe = null, put = null, off = null, seen = 0, asked = 0, done = false, timers = [];
  const why = () => bus.ok() ? 'host' : 'net';
  const end = () => { if (done) return; done = true; timers.forEach(clearInterval); if (pipe) pipe.done = true; if (off) off(); cb.close(why()); };
  (async () => {
    const keys = await newKeys(), topic = await topicOf(code);
    if (done) return;
    put = p => bus.pub(topic + '/host', { ...p, id });
    let joining = false;
    off = bus.sub(topic + '/' + id, async p => {
      if (done) return;
      seen = Date.now();
      if (p.k === 'open') {
        if (pipe || joining || typeof p.pub !== 'string') return;
        joining = true;
        let key; try { key = await secret(keys, p.pub); } catch (e) { joining = false; return; }
        if (done) return;
        pipe = new Pipe(key, 'c', put, m => { if (!done) cb.msg(m); });
        return cb.open();
      }
      if (p.k === 'x') return void setTimeout(end, 300); // eine letzte Nachricht kann noch unterwegs sein
      if (pipe) pipe.receive(p);
    });
    const knock = () => { if (pipe) return; put({ k: 'open', pub: keys.pub }); if (Date.now() - begin > TIMES.slow) cb.status(why()); };
    const ping = () => { if (!pipe) return; if (asked <= seen) asked = Date.now(); put({ k: 'p', a: pipe.in }); };
    const check = () => { if (!pipe) return; if (asked > seen && Date.now() - asked > TIMES.silent) return end(); pipe.resend(); };
    knock();
    timers = [setInterval(knock, TIMES.knock), setInterval(ping, TIMES.ping), setInterval(check, 500)];
    if (!bus.ok() && await bus.ready(TIMES.slow) && !done) knock(); // Server gerade erst verbunden
  })().catch(e => { console.error(e); end(); });
  return {
    send: m => { if (!pipe || done) return false; pipe.send(m); return true; },
    close: () => { const p = pipe, f = put; if (!done && f) (p ? p.job : Promise.resolve()).then(() => f({ k: 'x' })); end(); }
  };
}
