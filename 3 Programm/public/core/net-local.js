/* Vermittlung nur für Tests auf dem eigenen PC: verbindet mehrere Fenster desselben Browsers ohne Internet.
   Mit «?online» in der Adresse laufen auch lokale Tests über die echten Vermittlungsserver (mqtt.js). */
export function localBus() {
  const ch = new BroadcastChannel('b14-bus'), subs = new Map();
  ch.onmessage = ({ data: { t, m } }) => { for (const f of [...subs.get(t) || []]) f(m); };
  return {
    ok: () => true,
    ready: async () => true,
    sub(t, f) { if (!subs.has(t)) subs.set(t, new Set()); subs.get(t).add(f); return () => subs.get(t).delete(f); },
    pub(t, m) { ch.postMessage({ t, m }); return true; }
  };
}
