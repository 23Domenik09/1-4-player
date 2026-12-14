/* Lädt die Spieleliste und einzelne Spiele erst bei Bedarf */
let metas = null;
const loaded = new Set();
export async function listGames() {
  if (!metas) { const r = await fetch(new URL('../games/index.json', import.meta.url)); if (!r.ok) throw new Error('Spieleliste fehlt'); metas = await r.json(); }
  return metas;
}
export async function loadGame(id) {
  const meta = (await listGames()).find(m => m.id === id);
  if (!meta) throw new Error('Unbekanntes Spiel');
  const [rules, bot] = await Promise.all([import(`../games/${id}/rules.js`), import(`../games/${id}/bot.js`)]);
  if (meta.data && !loaded.has(id)) {
    const r = await fetch(new URL(`../games/${id}/${meta.data}`, import.meta.url)); if (!r.ok) throw new Error('Spieldaten fehlen');
    rules.default.load(await r.json()); loaded.add(id);
  }
  return { meta, rules: rules.default, bot: bot.default };
}
export async function loadView(id) {
  const href = new URL(`../games/${id}/style.css`, import.meta.url).href;
  const css = [...document.styleSheets].some(s => s.href === href) ? null : new Promise(res => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = href; l.onload = l.onerror = res; document.head.append(l); });
  const [view] = await Promise.all([import(`../games/${id}/view.js`), css]);
  return view;
}
