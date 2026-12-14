/* Prüft den echten Server-Code (server/worker.js) mit „wrangler dev“:
   Raum erstellen, zwei Spieler treten bei, spielen Vier gewinnt zu Ende, einer verbindet sich neu. */
import { spawn } from 'node:child_process';

const PORT = 8799, BASE = `http://127.0.0.1:${PORT}`;
const wait = ms => new Promise(r => setTimeout(r, ms));
const ok = (x, m) => { if (!x) throw new Error(m); console.log('✓', m); };

const srv = spawn('npx', ['wrangler', 'dev', '--port', String(PORT), '--ip', '127.0.0.1'], { stdio: 'inherit', shell: process.platform === 'win32', detached: process.platform !== 'win32' });
const stop = () => { try { process.platform === 'win32' ? srv.kill() : process.kill(-srv.pid); } catch (e) { /* läuft nicht mehr */ } };

function join(code, token) {
  const ws = new WebSocket(`${BASE.replace('http', 'ws')}/rooms/${code}`), c = { ws, msgs: [], send: m => ws.send(JSON.stringify(m)) };
  c.until = async (fn, what) => { for (let i = 0; i < 100; i++) { const m = c.msgs.at(-1); if (m && fn(m)) return m; await wait(50); } throw new Error('Keine passende Antwort: ' + what + ' – ' + JSON.stringify(c.msgs.at(-1))); };
  ws.onmessage = e => { if (e.data !== 'pong') c.msgs.push(JSON.parse(e.data)); };
  return new Promise((res, rej) => { ws.onopen = () => { c.send({ t: 'hello', token, name: token.slice(0, 4) }); res(c); }; ws.onerror = () => rej(new Error('Verbindung fehlgeschlagen')); });
}

try {
  let up = false;
  for (let i = 0; i < 120 && !up; i++) { await wait(500); up = await fetch(BASE).then(() => true, () => false); }
  ok(up, 'Server läuft');
  ok((await fetch(BASE + '/rooms', { method: 'POST', body: '{"game":"gibtsnicht"}' })).status === 400, 'unbekanntes Spiel wird abgelehnt');
  const { code } = await (await fetch(BASE + '/rooms', { method: 'POST', body: JSON.stringify({ game: 'vier-gewinnt', n: 2 }) })).json();
  ok(/^[A-Z2-9]{4}$/.test(code), 'Raumcode ' + code);

  const a = await join(code, 'anna_0123456789abcdef'); await a.until(m => m.t === 'room', 'Beitritt');
  let b = await join(code, 'beat_0123456789abcdef'); await b.until(m => m.t === 'room' && m.me === 1, 'Beitritt');
  b.send({ t: 'ready', ready: true }); await a.until(m => m.room && m.room.seats[1].ready, 'bereit');
  a.send({ t: 'start' }); await b.until(m => m.room && m.room.status === 'play', 'Start');
  b.send({ t: 'act', a: { type: 'drop', col: 0 } }); await b.until(() => b.msgs.some(m => m.t === 'err'), 'Ablehnung');
  ok(true, 'Zug ausser der Reihe wird abgelehnt');

  for (const [k, col] of [0, 1, 0, 1, 0, 1].entries()) { const p = k % 2 ? b : a; await p.until(m => m.view && m.view.cur === k % 2 && m.view.v === k + 1, 'Zug ' + k); p.send({ t: 'act', a: { type: 'drop', col } }); }
  b.ws.close(); await a.until(m => m.room && !m.room.seats[1].online, 'Trennung');
  b = await join(code, 'beat_0123456789abcdef'); ok((await b.until(m => m.view, 'Rückkehr')).me === 1, 'Rückkehr auf denselben Platz');
  a.send({ t: 'act', a: { type: 'drop', col: 0 } }); ok((await b.until(m => m.room && m.room.status === 'end', 'Ende')).view.winner === 0, 'Partie beendet, Sieger stimmt');
  ok(!b.msgs.some(m => JSON.stringify(m).includes('0123456789abcdef')), 'keine Ausweise verschickt');

  const r = await (await fetch(BASE + '/rooms', { method: 'POST', body: JSON.stringify({ game: 'aergere-dich-nicht', n: 2, bots: 1 }) })).json();
  const c = await join(r.code, 'cleo_0123456789abcdef'); await c.until(m => m.t === 'room', 'Beitritt'); c.send({ t: 'start' });
  for (let i = 0; i < 60 && !c.msgs.some(m => m.view && m.view.evs.some(e => e.p === 1)); i++) { const m = c.msgs.at(-1); if (m.view && m.view.cur === 0) c.send({ t: 'act', a: m.view.die === null ? { type: 'roll' } : { type: 'move', i: [0, 1, 2, 3][i % 4] } }); await wait(400); }
  ok(c.msgs.some(m => m.view && m.view.evs.some(e => e.p === 1)), 'Bot zieht über den Server-Wecker');
  console.log('ONLINE OK'); stop(); process.exit(0);
} catch (e) { console.error('✗', e.message); stop(); process.exit(1); }
