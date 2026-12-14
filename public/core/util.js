/* Kleine Helfer für die Oberfläche */
export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];
export const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const store = {
  get(k, d) { try { const v = localStorage.getItem('b14_' + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('b14_' + k, JSON.stringify(v)); } catch (e) { /* Speicher voll oder gesperrt */ } },
  del(k) { try { localStorage.removeItem('b14_' + k); } catch (e) { /* gesperrt */ } }
};

/* Sperre über alle Fenster dieses Browsers. Liefert eine Funktion zum Freigeben oder null, wenn ein anderes Fenster sie hat. */
export const lock = name => navigator.locks
  ? new Promise(res => { navigator.locks.request(name, { ifAvailable: true }, l => l ? new Promise(free => res(free)) : res(null)); })
  : Promise.resolve(() => {});

export function svg(tag, attrs = {}, ...kids) {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const k in attrs) el.setAttribute(k, attrs[k]);
  el.append(...kids);
  return el;
}
export function html(tag, cls, text) { const el = document.createElement(tag); if (cls) el.className = cls; if (text !== undefined) el.textContent = text; return el; }

/* Klick, Tippen und Tastatur für Elemente, die kein <button> sind */
export function press(el, fn) {
  el.addEventListener('click', fn);
  el.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fn(e); } });
}

export function toast(msg, err) {
  const w = $('#toasts');
  if ([...w.children].some(d => d.textContent === msg)) return;
  const d = html('div', 'toast' + (err ? ' err' : ''), msg);
  w.append(d);
  setTimeout(() => d.remove(), 3500);
}

/* Dialog mit Knöpfen: buttons = [[Beschriftung, Funktion, 'primary'?], …] */
export function dialog(body, buttons = [['Schliessen']]) {
  const d = $('#dialog'), box = html('div', 'dialog-body'), foot = html('div', 'row');
  box.innerHTML = body;
  buttons.forEach(([label, fn, cls]) => { const b = html('button', 'btn ' + (cls || ''), label); b.type = 'button'; b.onclick = () => { d.close(); if (fn) fn(); }; foot.append(b); });
  box.append(foot);
  d.replaceChildren(box);
  if (!d.open) d.showModal();
}
export function closeDialog() { const d = $('#dialog'); if (d.open) d.close(); }
