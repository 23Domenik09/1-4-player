/* Erstellt aus den meta.json aller Spiele:
     public/games/index.json  – Spieleliste für die Startseite
     server/games.js          – Regeln und Bots für den Online-Server
   Läuft automatisch auf GitHub (siehe .github/workflows). Mit SERVER_URL wird die Server-Adresse eingetragen. */
import { readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';

const root = new URL('./', import.meta.url), games = new URL('public/games/', root);
const metas = readdirSync(games).filter(id => existsSync(new URL(id + '/meta.json', games))).map(id => {
  const m = JSON.parse(readFileSync(new URL(id + '/meta.json', games), 'utf8'));
  if (m.id !== id) throw new Error(`Ordner ${id}: id in meta.json ist "${m.id}"`);
  for (const f of ['rules.js', 'bot.js', 'view.js', 'style.css', 'tutorial.json']) if (!existsSync(new URL(`${id}/${f}`, games))) throw new Error(`${id}: ${f} fehlt`);
  return m;
}).sort((a, b) => a.order - b.order);

writeFileSync(new URL('index.json', games), JSON.stringify(metas, null, 1) + '\n');
writeFileSync(new URL('server/games.js', root), `/* Automatisch erstellt von build.mjs – nicht von Hand ändern. */
${metas.map((m, i) => `import rules${i} from '../public/games/${m.id}/rules.js';\nimport bot${i} from '../public/games/${m.id}/bot.js';`).join('\n')}

export const GAMES = {
${metas.map((m, i) => `  '${m.id}': { meta: ${JSON.stringify(m)}, rules: rules${i}, bot: bot${i} }`).join(',\n')}
};
${metas.flatMap((m, i) => m.data ? [`rules${i}.load(${JSON.stringify(JSON.parse(readFileSync(new URL(`${m.id}/${m.data}`, games), 'utf8')))});`] : []).join('\n')}
`);

if (process.env.SERVER_URL) {
  const f = new URL('public/config.js', root);
  writeFileSync(f, readFileSync(f, 'utf8').replace(/server: '[^']*'/, `server: '${process.env.SERVER_URL.replace(/\/$/, '').replace(/'/g, '')}'`));
}
console.log(`${metas.length} Spiele: ${metas.map(m => m.name).join(', ')}`);
