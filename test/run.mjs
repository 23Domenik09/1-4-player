/* Tests in Node: node test/run.mjs (vorher: node build.mjs) */
import { GAMES } from '../server/games.js';
import { tests } from './all.js';

let failed = 0;
for (const [name, fn] of tests(GAMES)) {
  try { fn(); console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e.stack); }
}
console.log(failed ? `${failed} Fehler` : 'ALLES OK');
process.exit(failed ? 1 : 0);
