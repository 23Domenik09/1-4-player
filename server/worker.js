/* Online-Server (Cloudflare Workers): ein Durable Object pro Raum.
   Die Raum-Logik steckt in public/core/room.js, hier ist nur die Anbindung an Cloudflare. */
import { DurableObject } from 'cloudflare:workers';
import { Room, newCode, isCode } from '../public/core/room.js';
import { GAMES } from './games.js';

const rand = () => crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296;
const MAX_MSG = 8192;

/* ORIGINS: erlaubte Webseiten, durch Komma getrennt (leer = alle) */
function originOk(req, env) {
  const list = (env.ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean);
  return !list.length || list.includes(req.headers.get('Origin'));
}
const cors = req => ({ 'Access-Control-Allow-Origin': req.headers.get('Origin') || '*', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Allow-Methods': 'POST', Vary: 'Origin' });

export default {
  async fetch(req, env) {
    const path = new URL(req.url).pathname;
    if (!originOk(req, env)) return new Response('Nicht erlaubt', { status: 403 });
    if (req.method === 'OPTIONS') return new Response(null, { headers: cors(req) });
    if (path === '/rooms' && req.method === 'POST') {
      const text = await req.text();
      let cfg = null;
      try { cfg = text.length <= MAX_MSG ? JSON.parse(text) : null; } catch (e) { /* unten behandelt */ }
      if (!cfg || !Object.hasOwn(GAMES, cfg.game)) return Response.json({ error: 'Unbekanntes Spiel.' }, { status: 400, headers: cors(req) });
      for (let i = 0; i < 8; i++) {
        const code = newCode(rand);
        if (await env.ROOMS.get(env.ROOMS.idFromName(code)).create(code, cfg)) return Response.json({ code }, { headers: cors(req) });
      }
      return Response.json({ error: 'Kein freier Raumcode.' }, { status: 503, headers: cors(req) });
    }
    const code = path.startsWith('/rooms/') ? path.slice(7) : '';
    if (isCode(code) && req.headers.get('Upgrade') === 'websocket') return env.ROOMS.get(env.ROOMS.idFromName(code)).fetch(req);
    return new Response('Nicht gefunden', { status: 404 });
  }
};

export class RoomObject extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
    ctx.blockConcurrencyWhile(async () => {
      const d = await ctx.storage.get('room');
      if (d) { this.open(d); this.room.reconcile(ctx.getWebSockets().map(connOf)); }
    });
  }
  open(d) {
    this.room = new Room(GAMES[d.game], {
      now: Date.now, rand,
      seen: conn => { const ws = this.socket(conn); if (!ws) return 0; const ping = this.ctx.getWebSocketAutoResponseTimestamp(ws); return Math.max(ping ? ping.getTime() : 0, ws.deserializeAttachment().t); },
      send: (conn, m) => { const ws = this.socket(conn); if (ws) try { ws.send(JSON.stringify(m)); } catch (e) { /* Verbindung schon zu */ } },
      close: conn => { const ws = this.socket(conn); if (ws) try { ws.close(1000, 'Ende'); } catch (e) { /* schon zu */ } }
    }, d);
  }
  socket(conn) { return this.ctx.getWebSockets().find(ws => connOf(ws) === conn); }

  async create(code, cfg) {
    if (this.room) return false;
    this.open(Room.fresh(code, GAMES[cfg.game], cfg, Date.now()));
    await this.save();
    return true;
  }
  async save() {
    await this.ctx.storage.put('room', this.room.d);
    const t = this.room.nextWake();
    if (t) await this.ctx.storage.setAlarm(Math.max(t, Date.now() + 1)); else await this.ctx.storage.deleteAlarm();
  }

  fetch() {
    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ conn: crypto.randomUUID(), t: Date.now() });
    if (!this.room) { server.send(JSON.stringify({ t: 'gone', m: 'Diesen Raum gibt es nicht (mehr).' })); server.close(1000, 'Ende'); }
    return new Response(null, { status: 101, webSocket: client });
  }
  async webSocketMessage(ws, text) {
    if (!this.room || typeof text !== 'string' || text.length > MAX_MSG) return;
    let m; try { m = JSON.parse(text); } catch (e) { return; }
    this.room.receive(connOf(ws), m);
    await this.save();
  }
  async webSocketClose(ws) { if (this.room) { this.room.disconnect(connOf(ws)); await this.save(); } }
  async webSocketError(ws) { await this.webSocketClose(ws); }
  async alarm() {
    if (!this.room) return;
    if (this.room.tick()) return this.save();
    this.room = null;
    await this.ctx.storage.deleteAll();
  }
}
const connOf = ws => (ws.deserializeAttachment() || {}).conn;
