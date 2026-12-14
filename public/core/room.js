/* Online-Raum – prüft alle Züge und schickt jedem Spieler nur seine eigene Sicht.
   Bewusst ohne Wissen über die Verbindung: Der Browser des Gastgebers (host.js) oder ein eigener Server (server/worker.js)
   rufen nur receive(), disconnect() und tick() auf und stellen io = { send(conn, msg), close(conn), seen(conn), now(), rand() }. */
import { RuleError, cleanOpts, isLevel, BOT_NAMES } from './rules-kit.js';

export const GRACE = { lobby: 180e3, play: 45e3 };   // so lange darf jemand weg sein
export const CHECK = 20e3, SILENT = 75e3;            // Lebenszeichen prüfen; wer so lange schweigt, gilt als getrennt
export const EMPTY_TTL = 6 * 3600e3;                 // leere Räume verfallen
export const BOT_DELAY = 900;
export const TIMERS = [0, 30, 60, 120];              // Sekunden pro Zug, 0 = aus
export const EMOJIS = ['👍', '👏', '😂', '😮', '😢', '😡', '🍀', '🎉'];
const EMOJI_GAP = 600;                               // höchstens ein Emoji in dieser Zeit
const CODE = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export const newCode = rand => Array.from({ length: 4 }, () => CODE[Math.floor(rand() * CODE.length)]).join('');
export const isCode = c => typeof c === 'string' && /^[A-HJ-NP-Z2-9]{4}$/.test(c);
export const cleanName = n => String(n == null ? '' : n).replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 18);

export class Room {
  /* game = { meta, rules, bot }, data = gespeicherter Stand (Room.fresh) */
  constructor(game, io, data) { this.game = game; this.io = io; this.d = data; }

  static fresh(code, game, cfg, now) {
    const m = game.meta, c = cfg || {}, n = m.players.includes(c.n) ? c.n : m.players[0];
    const d = { code, game: m.id, n, opts: cleanOpts(m, c.opts), timer: TIMERS.includes(c.timer) ? c.timer : 0, status: 'lobby', host: null, pidN: 0, round: 0, seats: Array(n).fill(null), state: null, botAt: 0, deadline: 0, checkAt: 0, emptyAt: now };
    const bots = Math.min(n - 1, Math.max(0, Math.floor(Number(c.bots)) || 0));
    for (let i = 0; i < bots; i++) d.seats[n - 1 - i] = bot(n - 1 - i, isLevel(c.level) ? c.level : 'normal');
    return d;
  }

  /* ---------- Eingang ---------- */
  receive(conn, m) {
    if (!m || typeof m !== 'object') return;
    if (m.t === 'hello') return this.hello(conn, m);
    const i = this.d.seats.findIndex(s => s && s.conn === conn);
    if (i < 0) return;
    const fn = Object.hasOwn(OPS, m.t) && OPS[m.t];
    if (!fn) return;
    try { fn(this, i, m); }
    catch (e) {
      if (!(e instanceof RuleError)) console.error(e);
      this.io.send(conn, { t: 'err', m: e instanceof RuleError ? e.message : 'Das hat nicht geklappt.' });
      this.sendTo(i);
    }
  }

  hello(conn, m) {
    const d = this.d;
    if (typeof m.token !== 'string' || !/^[\w-]{16,64}$/.test(m.token)) return this.refuse(conn, 'Ungültige Anmeldung.');
    let i = d.seats.findIndex(s => s && s.token === m.token), wake = !!d.emptyAt;
    if (d.seats.some((s, k) => s && s.conn === conn && k !== i)) return; // eine Verbindung, ein Platz
    if (i >= 0) {
      const s = d.seats[i]; wake = wake || s.auto;
      if (s.conn && s.conn !== conn) this.refuse(s.conn, 'Diese Partie wurde in einem anderen Fenster geöffnet.');
      Object.assign(s, { conn, lostAt: 0, auto: false });
    } else {
      if (d.status !== 'lobby') return this.refuse(conn, 'Diese Partie läuft bereits.');
      i = d.seats.indexOf(null);
      if (i < 0) return this.refuse(conn, 'Dieser Raum ist voll.');
      d.seats[i] = { pid: ++d.pidN, token: m.token, name: this.freeName(cleanName(m.name) || 'Spieler ' + (i + 1), i), ready: false, conn, lostAt: 0, auto: false, bot: false };
    }
    d.emptyAt = 0; d.checkAt = d.checkAt || this.io.now() + CHECK;
    const h = d.seats[this.hostSeat()];
    if (!h || (h.auto && !h.conn)) d.host = d.seats[i].pid; // Gastgeber ist gegangen
    if (d.status === 'play' && wake) this.schedule(); // blosses Neuladen verlängert die Bedenkzeit nicht
    this.broadcast();
  }

  /* Gleiche Spitznamen nummerieren: Anna, Anna 2 */
  freeName(name, i) {
    const used = this.d.seats.filter((s, k) => s && k !== i).map(s => s.name.toLowerCase());
    let x = name; for (let k = 2; used.includes(x.toLowerCase()); k++) x = name.slice(0, 16) + ' ' + k;
    return x;
  }

  refuse(conn, msg) { this.io.send(conn, { t: 'gone', m: msg }); this.io.close(conn); }

  disconnect(conn) {
    const s = this.d.seats.find(x => x && x.conn === conn);
    if (!s) return;
    s.conn = null; s.lostAt = this.io.now();
    this.checkEmpty(); this.broadcast();
  }

  /* Nach einem Server-Neustart: Verbindungen, die es nicht mehr gibt, als getrennt markieren */
  reconcile(live) { for (const s of this.d.seats) if (s && s.conn && !live.includes(s.conn)) { s.conn = null; s.lostAt = this.io.now(); } this.checkEmpty(); }

  /* Das Gerät des Gastgebers hat geschlafen: Alle laufenden Fristen um diese Zeit verschieben */
  shift(ms) { for (const k of ['botAt', 'deadline', 'checkAt']) if (this.d[k]) this.d[k] += ms; for (const s of this.d.seats) if (s && s.lostAt) s.lostAt += ms; }

  checkEmpty() { if (!this.d.seats.some(s => s && s.conn)) this.d.emptyAt = this.d.emptyAt || this.io.now(); }
  hostSeat() { return this.d.seats.findIndex(s => s && !s.bot && s.pid === this.d.host); }
  passHost() { const s = this.d.seats.find(x => x && !x.bot && x.conn) || this.d.seats.find(x => x && !x.bot); this.d.host = s ? s.pid : null; }

  /* ---------- Partie ---------- */
  start() {
    const d = this.d;
    d.state = this.game.rules.create(d.n, d.opts, this.seed(), d.round);
    d.round++; d.status = 'play';
    this.schedule();
  }
  seed() { return Math.floor(this.io.rand() * 4294967296) >>> 0; }

  apply(i, action) {
    const d = this.d;
    d.state.rs = this.seed(); // frischer Zufall pro Zug: Würfe lassen sich nicht vorausberechnen
    d.state = this.game.rules.apply(d.state, i, action);
    if (d.state.phase === 'end') { d.status = 'end'; d.botAt = d.deadline = 0; } else this.schedule();
  }

  /* Nächsten Bot-Zug und Zeitlimit planen */
  schedule() {
    const d = this.d, now = this.io.now(), acts = this.game.rules.actors(d.state);
    d.botAt = acts.some(i => d.seats[i].bot || d.seats[i].auto) ? now + (this.game.meta.pace || BOT_DELAY) + (d.state.pause || 0) : 0;
    d.deadline = d.timer && acts.some(i => !d.seats[i].bot && !d.seats[i].auto) ? now + d.timer * 1000 : 0;
  }

  /* late: Die Zeit eines Menschen ist abgelaufen */
  botMove(i, level, late = false) {
    const { rules, bot } = this.game, view = rules.view(this.d.state, i);
    try { this.apply(i, bot.act(view, i, level, { rand: this.io.rand, online: true, late })); }
    catch (e) {
      console.error('Bot-Zug ungültig', this.d.game, e);
      const l = rules.legal(view, i);
      if (l.length) this.apply(i, l[0]);
    }
  }

  /* ---------- Zeit ---------- */
  /* Wann muss tick() das nächste Mal laufen? */
  nextWake() {
    const d = this.d;
    if (d.emptyAt) return d.emptyAt + EMPTY_TTL;
    const t = [d.checkAt];
    if (d.status === 'play') { if (d.botAt) t.push(d.botAt); if (d.deadline) t.push(d.deadline); }
    for (const s of d.seats) if (s && !s.bot && s.lostAt && !s.auto) t.push(s.lostAt + (d.status === 'lobby' ? GRACE.lobby : GRACE.play));
    return Math.min(...t);
  }

  /* Rückgabe false: Raum ist verfallen und kann gelöscht werden */
  tick() {
    const d = this.d, now = this.io.now();
    if (d.emptyAt) return now < d.emptyAt + EMPTY_TTL;
    let changed = false;
    if (now >= d.checkAt) {
      for (const s of d.seats) if (s && s.conn && now - this.io.seen(s.conn) > SILENT) { const c = s.conn; s.conn = null; s.lostAt = now; this.io.close(c); changed = true; }
      this.checkEmpty(); d.checkAt = d.emptyAt ? 0 : now + CHECK;
      if (d.emptyAt) return true;
    }
    d.seats.forEach((s, i) => {
      if (!s || s.bot || s.auto || !s.lostAt || now < s.lostAt + (d.status === 'lobby' ? GRACE.lobby : GRACE.play)) return;
      this.drop(i); changed = true;
    });
    if (d.status === 'play') {
      const acts = this.game.rules.actors(d.state);
      if (d.botAt && now >= d.botAt) {
        const i = acts.find(x => d.seats[x].bot || d.seats[x].auto);
        if (i !== undefined) this.botMove(i, d.seats[i].bot ? d.seats[i].level : 'normal'); else d.botAt = 0;
        changed = true;
      } else if (d.deadline && now >= d.deadline) {
        acts.filter(i => !d.seats[i].bot && !d.seats[i].auto).forEach(i => { if (d.status === 'play' && this.game.rules.actors(d.state).includes(i)) this.botMove(i, 'easy', true); });
        changed = true;
      }
    }
    if (changed) this.broadcast();
    return true;
  }

  /* Spieler ist weg: in der Lobby wird der Platz frei, im Spiel übernimmt ein Bot */
  drop(i) {
    const d = this.d, s = d.seats[i], wasHost = s.pid === d.host;
    if (d.status === 'lobby') d.seats[i] = null;
    else { s.auto = true; if (d.status === 'play') this.schedule(); }
    if (wasHost) this.passHost();
  }

  /* ---------- Ausgang ---------- */
  publicRoom() {
    const d = this.d;
    return {
      code: d.code, game: d.game, n: d.n, opts: d.opts, timer: d.timer, status: d.status, round: d.round, host: this.hostSeat(),
      left: d.deadline ? Math.max(0, d.deadline - this.io.now()) : 0,
      seats: d.seats.map(s => s && { name: s.name, bot: s.bot, level: s.level, ready: s.ready, online: s.bot || !!s.conn, auto: !!s.auto })
    };
  }
  sendTo(i, room = this.publicRoom()) {
    const s = this.d.seats[i];
    if (s && s.conn) this.io.send(s.conn, { t: 'room', room, me: i, view: this.d.state && this.d.status !== 'lobby' ? this.game.rules.view(this.d.state, i) : null });
  }
  broadcast() { const room = this.publicRoom(); this.d.seats.forEach((s, i) => this.sendTo(i, room)); }
}

const bot = (i, level) => ({ name: BOT_NAMES[i], bot: true, level, ready: true });
const no = m => { throw new RuleError(m); };
const hostOnly = (r, i) => { if (r.hostSeat() !== i) no('Das darf nur der Gastgeber.'); };
const inLobby = r => { if (r.d.status !== 'lobby') no('Das geht nur im Warteraum.'); };
const seatArg = (r, m) => { if (!Number.isInteger(m.seat) || m.seat < 0 || m.seat >= r.d.n) no('Diesen Platz gibt es nicht.'); return m.seat; };

const OPS = {
  ready(r, i, m) { inLobby(r); r.d.seats[i].ready = !!m.ready; r.broadcast(); },
  name(r, i, m) { inLobby(r); const n = cleanName(m.name); if (n) r.d.seats[i].name = r.freeName(n, i); r.broadcast(); },
  addBot(r, i, m) {
    hostOnly(r, i); inLobby(r); const k = seatArg(r, m), s = r.d.seats[k];
    if (s && !s.bot) no('Dieser Platz ist besetzt.');
    r.d.seats[k] = bot(k, isLevel(m.level) ? m.level : 'normal'); r.broadcast();
  },
  kick(r, i, m) {
    hostOnly(r, i); inLobby(r); const k = seatArg(r, m), s = r.d.seats[k];
    if (k === i || !s) return;
    r.d.seats[k] = null;
    if (s.conn) r.refuse(s.conn, 'Der Gastgeber hat dich aus dem Raum entfernt.');
    r.broadcast();
  },
  /* Auf einen freien oder von einem Bot besetzten Platz wechseln (wichtig bei Teams) */
  sit(r, i, m) {
    inLobby(r); const k = seatArg(r, m), seats = r.d.seats, s = seats[k];
    if (s && !s.bot) no('Dieser Platz ist besetzt.');
    seats[k] = seats[i]; seats[i] = s; if (s) s.name = BOT_NAMES[i];
    r.broadcast();
  },
  setup(r, i, m) {
    hostOnly(r, i); inLobby(r); const d = r.d, meta = r.game.meta;
    if (m.n !== undefined && m.n !== d.n) {
      if (!meta.players.includes(m.n)) no('Diese Spielerzahl geht bei diesem Spiel nicht.');
      const people = d.seats.filter(s => s && !s.bot), bots = d.seats.filter(s => s && s.bot);
      if (people.length > m.n) no('Dafür sind schon zu viele Spieler im Raum.');
      d.seats = people.concat(bots).slice(0, m.n); while (d.seats.length < m.n) d.seats.push(null);
      d.seats.forEach((s, k) => { if (s && s.bot) s.name = BOT_NAMES[k]; });
      d.n = m.n;
    }
    if (m.opts) d.opts = cleanOpts(meta, m.opts);
    if (TIMERS.includes(m.timer)) d.timer = m.timer;
    d.seats.forEach(s => { if (s && !s.bot) s.ready = false; }); // neue Regeln: alle bestätigen nochmals
    r.broadcast();
  },
  start(r, i) {
    hostOnly(r, i); inLobby(r);
    if (r.d.seats.some(s => !s)) no('Es sind noch Plätze frei. Fülle sie mit Bots oder warte auf Mitspieler.');
    if (r.d.seats.some((s, k) => k !== i && !s.bot && (!s.ready || !s.conn))) no('Es sind noch nicht alle bereit.');
    r.start(); r.broadcast();
  },
  act(r, i, m) { if (r.d.status !== 'play') no('Die Partie läuft nicht.'); r.apply(i, m.a); r.broadcast(); },
  rematch(r, i) { hostOnly(r, i); if (r.d.status !== 'end') no('Die Partie läuft noch.'); r.start(); r.broadcast(); },
  emoji(r, i, m) {
    const me = r.d.seats[i], now = r.io.now();
    if (!EMOJIS.includes(m.e) || now - (me.emojiAt || 0) < EMOJI_GAP) return;
    me.emojiAt = now;
    r.d.seats.forEach(s => { if (s && s.conn) r.io.send(s.conn, { t: 'emoji', seat: i, e: m.e }); });
  },
  leave(r, i) {
    const s = r.d.seats[i], conn = s.conn;
    s.conn = null; s.lostAt = r.io.now();
    r.drop(i); r.io.close(conn); r.checkEmpty(); r.broadcast();
  }
};
