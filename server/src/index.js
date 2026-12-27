import { existsSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { serveStdio } from '@modelcontextprotocol/server/stdio';
import { Journal } from './journal.js';
import { fitnessServer } from './tools.js';
import { httpApp } from './http.js';

process.umask(0o077);
const env = resolve(import.meta.dirname, '../.env');
if (existsSync(env)) process.loadEnvFile(env);
const { PUBLIC_ORIGIN, APP_KEY, OWNER_KEY, TIME_ZONE, DB_PATH, PORT } = process.env;
const path = resolve(import.meta.dirname, '..', DB_PATH || 'data/setline.sqlite');
mkdirSync(dirname(path), { recursive: true });
const journal = new Journal(path);
const timeZone = new Intl.DateTimeFormat('en', { timeZone: TIME_ZONE }).resolvedOptions().timeZone;

if (process.argv.includes('--stdio')) {
  serveStdio(() => fitnessServer(journal, timeZone));
} else {
  if (!PUBLIC_ORIGIN) throw new Error('Run npm run setup first.');
  const origin = new URL(PUBLIC_ORIGIN);
  const app = httpApp(journal, { origin, appKey: APP_KEY, ownerKey: OWNER_KEY, timeZone,
    extraRedirect: process.env.EXTRA_MCP_REDIRECT_URI });
  const port = Number(PORT ?? 8787);
  app.listen(port, '127.0.0.1', () => console.log('Setline listening on 127.0.0.1:' + port + ' for ' + origin.origin));
}
