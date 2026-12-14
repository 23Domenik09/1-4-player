/* Grundlage für alle rules.js – rein, ohne Oberfläche. Läuft im Browser, auf dem Server und in den Tests.

   Ein Spiel beschreibt sich mit makeRules({ setup, legal, actions, places, [actors], [mask] }):
     setup(s)          Startzustand ergänzen
     legal(s, p)       Liste erlaubter Aktionen (zum Hervorheben und für Bots)
     actions.<typ>     (s, p, a) prüft und verändert s; ungültig → fail('Grund')
     places(s)         Rangliste als Gruppen, z. B. [[1], [0]] oder [[0, 1]] bei Unentschieden
     actors(s)         wer handeln darf (Standard: nur s.cur)
     mask(v, p)        verdeckte Infos für Spieler p entfernen (p = null: Zuschauer)
     load(daten)       Inhalt der Datei aus meta.data übernehmen (z. B. Fragen oder Wörter), vor der ersten Partie
   s.pause (ms) lässt Bots vor dem nächsten Zug länger warten, z. B. nach einem Stich.
   s.public = true: Der Bildschirm zeigt gerade nichts Geheimes, am gleichen Gerät braucht es keinen Sichtschutz. */

export class RuleError extends Error {}
export const fail = msg => { throw new RuleError(msg); };
export const clone = o => JSON.parse(JSON.stringify(o));

/* Zufall: Der Stand liegt im Spielzustand (s.rs) und wird nie an Spieler geschickt. */
export function rnd(s) {
  s.rs = (s.rs + 0x6D2B79F5) >>> 0;
  let t = s.rs;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const rollDie = s => 1 + Math.floor(rnd(s) * 6);

/* Ereignisse für Animation, Ton und Verlaufstext */
export function event(s, ev) {
  ev.id = ++s.evN;
  s.evs.push(ev);
  if (s.evs.length > 12) s.evs.shift();
}

export function makeRules(def) {
  const actors = s => s.phase === 'end' ? [] : def.actors ? def.actors(s) : [s.cur];
  return {
    create(n, opts, seed, start = 0) {
      const s = { v: 1, n, opts, rs: (seed >>> 0) || 1, cur: start % n, phase: 'play', evs: [], evN: 0 };
      def.setup(s);
      return s;
    },
    actors, load: def.load,
    legal: (s, p) => actors(s).includes(p) ? def.legal(s, p) : [],
    apply(s0, p, a) {
      if (s0.phase === 'end') fail('Die Partie ist beendet.');
      if (!actors(s0).includes(p)) fail('Du bist gerade nicht dran.');
      if (!a || typeof a !== 'object' || !Object.hasOwn(def.actions, a.type)) fail('Unbekannte Aktion.');
      const s = clone(s0);
      def.actions[a.type](s, p, a);
      s.v++;
      return s;
    },
    view(s, p) {
      const v = clone(s);
      delete v.rs;
      if (def.mask) def.mask(v, p);
      return v;
    },
    result: s => s.phase === 'end' ? { places: def.places(s) } : null
  };
}

/* Rangliste aus Punkten: gleiche Punkte = gleicher Platz */
export function placesByScore(scores) {
  const groups = new Map();
  scores.forEach((x, i) => groups.set(x, [...(groups.get(x) || []), i]));
  return [...groups.keys()].sort((a, b) => b - a).map(k => groups.get(k));
}

/* ---------- Einstellungen (Hausregeln) aus meta.json ---------- */
export function cleanOpts(meta, opts) {
  const out = {};
  for (const o of meta.options || []) {
    const v = opts && opts[o.key];
    const ok = o.type === 'toggle' ? typeof v === 'boolean' : o.choices.some(c => c[0] === v);
    out[o.key] = ok ? v : o.default;
  }
  return out;
}
export const LEVELS = [['easy', 'leicht'], ['normal', 'mittel'], ['hard', 'schwer']];
export const isLevel = l => LEVELS.some(x => x[0] === l);
export const BOT_NAMES = ['Bot Anna', 'Bot Beat', 'Bot Cleo', 'Bot Dario'];
