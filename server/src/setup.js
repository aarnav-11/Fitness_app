import { randomBytes } from 'node:crypto';
import { writeFileSync } from 'node:fs';

const key = () => randomBytes(32).toString('base64url');
const contents = [
  'PUBLIC_ORIGIN=http://127.0.0.1:8787',
  'TIME_ZONE=' + Intl.DateTimeFormat().resolvedOptions().timeZone,
  'APP_KEY=' + key(),
  'OWNER_KEY=' + key(), ''
];
try {
  writeFileSync(new URL('../.env', import.meta.url), contents.join('\n'), { mode: 0o600, flag: 'wx' });
  console.log('Created server/.env. Use APP_KEY in Setline and OWNER_KEY only on your connection approval page.');
} catch (error) {
  if (error.code !== 'EEXIST') throw error;
  console.log('Kept existing server/.env.');
}

console.log('Local MCP configuration for clients that support stdio');
console.log(JSON.stringify({
  mcpServers: { setline: { command: process.execPath, args: [import.meta.dirname + '/index.js', '--stdio'] } }
}, null, 2));
