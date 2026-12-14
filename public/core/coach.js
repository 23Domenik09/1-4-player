/* Tutorial: Übungspartie auf dem echten Spieltisch, dazu kurze Schritte aus games/<id>/tutorial.json:
     seed   Startwert der Partie, damit der Anfang immer gleich ist
     n      Anzahl Spieler (sonst die kleinste)
     opts   Hausregeln für die Übung (sonst die Voreinstellungen)
     steps  [{ t: Text, w: Aktion }] – mit w geht es weiter, sobald der Spieler diese Aktion gemacht hat
            (Name aus rules.js, auch mehrere als Liste), ohne w mit «Weiter» */
import { html } from './util.js';
import { cleanOpts, BOT_NAMES } from './rules-kit.js';

export async function loadTutorial(id) {
  const r = await fetch(new URL(`../games/${id}/tutorial.json`, import.meta.url)); if (!r.ok) throw new Error('Tutorial fehlt');
  return r.json();
}
/* Einstellungen der Übungspartie: der Mensch auf Platz 1 gegen leichte Bots */
export const practiceOf = (meta, tut, name) => ({
  players: Array.from({ length: tut.n || meta.players[0] }, (_, i) => i ? { name: BOT_NAMES[i], bot: 'easy' } : { name, bot: false }),
  opts: cleanOpts(meta, tut.opts)
});

/* Feld mit den Schritten: done(Aktion) meldet einen Zug des Spielers, onEnd öffnet das Einrichten */
export function createCoach(steps, onEnd) {
  const el = html('section', 'coach'), count = html('span', 'coach-count'), text = html('p', 'coach-text'), next = html('button', 'btn'), stay = html('button', 'btn', 'Hier weiterspielen');
  const foot = html('div', 'row');
  let i = 0;
  el.setAttribute('aria-label', 'Tutorial'); text.setAttribute('aria-live', 'polite');
  next.type = stay.type = 'button';
  foot.append(count, stay, next); el.append(text, foot);
  const last = () => i === steps.length - 1;
  function show() {
    const s = steps[i];
    count.textContent = `Schritt ${i + 1} von ${steps.length}`;
    text.textContent = s.t;
    next.textContent = last() ? 'Richtige Partie starten' : s.w ? 'Überspringen' : 'Weiter';
    next.classList.toggle('primary', !s.w);
    el.classList.toggle('waiting', !!s.w);
    stay.hidden = !last();
  }
  const go = () => { i++; show(); };
  next.onclick = () => last() ? onEnd() : go();
  stay.onclick = () => { el.hidden = true; };
  show();
  return { el, done: type => { const w = steps[i].w; if (w && [].concat(w).includes(type)) go(); } };
}
