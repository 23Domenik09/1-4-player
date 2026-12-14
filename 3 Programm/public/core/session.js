/* Eine laufende Partie. LocalSession und OnlineSession haben dieselbe Schnittstelle für den Spieltisch (table.js):
     meta, players[{ name, bot, online, auto }], view, seat, gen, result, cover, deadline
     canAct, legal(), act(a), rematch(), canRematch, onchange */
import { RuleError } from './rules-kit.js';
import { store } from './util.js';

const BOT_DELAY = 900, LINGER = 1600;

export class LocalSession {
  /* cfg = { players: [{ name, bot: false | Stufe }], opts }, saved = gespeicherter Stand,
     seed = Übungspartie (Tutorial): immer gleicher Anfang, wird nicht gespeichert */
  constructor(game, cfg, saved, seed) {
    Object.assign(this, { game, cfg, seed, practice: seed !== undefined, meta: game.meta, online: false, seat: null, cover: null, gen: 0, round: 0, onchange: () => {} });
    this.players = cfg.players.map(p => ({ name: p.name, bot: !!p.bot, level: p.bot, online: true, auto: false }));
    this.humans = this.players.map((p, i) => i).filter(i => !this.players[i].bot);
    if (saved) { this.round = saved.round; this.gen++; this.state = saved.state; } else this.begin();
  }
  begin() {
    const seed = this.practice ? this.seed : crypto.getRandomValues(new Uint32Array(1))[0];
    this.state = this.game.rules.create(this.players.length, this.cfg.opts, seed, this.round++);
    this.gen++; this.seat = null; this.cover = null; this.handed = false;
  }
  get view() { return this.game.rules.view(this.state, this.seat); }
  get actors() { return this.game.rules.actors(this.state); }
  get result() { return this.game.rules.result(this.state); }
  get canAct() { return this.cover === null && !this.handing && this.seat !== null && this.actors.includes(this.seat); }
  get canRematch() { return !this.practice; }
  legal() { return this.canAct ? this.game.rules.legal(this.view, this.seat) : []; }

  start() { this.step(); }
  stop() { clearTimeout(this.botT); clearTimeout(this.coverT); this.onchange = () => {}; }
  rematch() { this.begin(); this.step(); }

  /* p: anderer Platz am gleichen Gerät, z. B. beim Buzzer, wo alle gleichzeitig dran sind */
  act(a, p = this.seat) {
    if (!this.canAct || this.players[p].bot) return 'Du bist gerade nicht dran.';
    return this.apply(p, a);
  }
  apply(p, a) {
    try { this.state = this.game.rules.apply(this.state, p, a); }
    catch (e) { if (!(e instanceof RuleError)) console.error(e); return e instanceof RuleError ? e.message : 'Das hat nicht geklappt.'; }
    this.step();
    return null;
  }

  /* Nach jeder Änderung: speichern, Sitz bestimmen, Sichtschutz und Bot-Zug planen */
  step() {
    clearTimeout(this.botT); clearTimeout(this.coverT);
    const key = 'save_' + this.meta.id;
    if (this.state.phase === 'end') { if (!this.practice) store.del(key); if (this.seat === null) this.seat = this.humans[0]; return this.onchange(); }
    if (!this.practice) store.set(key, { cfg: this.cfg, state: this.state, round: this.round, t: Date.now() });

    const acts = this.actors, human = acts.includes(this.seat) && !this.players[this.seat].bot ? this.seat : acts.find(i => !this.players[i].bot);
    this.handing = false;
    if (!this.meta.hidden || this.humans.length < 2 || this.state.public) { this.seat = human ?? this.seat ?? this.humans[0]; this.handed = false; }
    else if (human !== undefined && (human !== this.seat || !this.handed)) {
      const show = () => { this.handing = false; this.cover = human; this.onchange(); };
      if (this.seat === null) this.cover = human; else { this.handing = true; this.coverT = setTimeout(show, Math.max(LINGER, this.state.pause || 0)); } // letzten Zug noch kurz zeigen
    }
    const bot = acts.find(i => this.players[i].bot);
    if (bot !== undefined) this.botT = setTimeout(() => this.botMove(bot), (this.meta.pace || BOT_DELAY) + (this.state.pause || 0));
    this.onchange();
  }
  uncover() { this.seat = this.cover; this.cover = null; this.handed = true; this.onchange(); }

  botMove(i) {
    const { rules, bot } = this.game, v = rules.view(this.state, i);
    const err = this.apply(i, bot.act(v, i, this.players[i].level));
    if (err) { console.error('Bot-Zug ungültig:', err); const l = rules.legal(v, i); if (l.length) this.apply(i, l[0]); }
  }
}

export class OnlineSession {
  constructor(game, conn) { Object.assign(this, { game, conn, meta: game.meta, online: true, cover: null, view: null, pending: false, onchange: () => {} }); }
  /* Nachricht vom Server übernehmen */
  receive({ room, me, view }) {
    this.room = room; this.seat = me; this.view = view; this.gen = room.round; this.pending = false;
    this.players = room.seats; this.deadline = room.left ? Date.now() + room.left : 0;
    this.onchange();
  }
  get actors() { return this.game.rules.actors(this.view); }
  get result() { return this.game.rules.result(this.view); }
  get canAct() { return !this.pending && this.actors.includes(this.seat); }
  get canRematch() { return this.room.host === this.seat; }
  legal() { return this.canAct ? this.game.rules.legal(this.view, this.seat) : []; }
  start() { this.onchange(); }
  stop() { this.onchange = () => {}; }
  act(a) {
    if (!this.canAct) return 'Du bist gerade nicht dran.';
    if (!this.conn.send({ t: 'act', a })) return 'Keine Verbindung – bitte kurz warten.';
    this.pending = true; return null;
  }
  rematch() { this.conn.send({ t: 'rematch' }); }
  emoji(e) { this.conn.send({ t: 'emoji', e }); }
}
