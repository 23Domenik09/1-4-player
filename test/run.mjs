/* Tests in Node: node test/run.mjs (vorher: node build.mjs) */
import { readFileSync, existsSync } from 'node:fs';
import { GAMES } from '../server/games.js';
import { tests } from './all.js';
import { ASSETS } from '../public/assets.js';

for (const id in GAMES) GAMES[id].tutorial = JSON.parse(readFileSync(new URL(`../public/games/${id}/tutorial.json`, import.meta.url), 'utf8'));
let failed = 0;
for (const [name, fn] of tests(GAMES)) {
  try { await fn(); console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e.stack); }
}
const missing = Object.values(ASSETS).filter(f => !existsSync(new URL('../public/' + f, import.meta.url)));
if (missing.length) { failed++; console.error('✗ Bilder fehlen:', missing.join(', ')); } else console.log('✓ Alle eingetragenen Bilder sind da');
console.log(failed ? `${failed} Fehler` : 'ALLES OK');
process.exit(failed ? 1 : 0);
