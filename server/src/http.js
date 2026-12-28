import express from 'express';
import { createMcpHandler } from '@modelcontextprotocol/server';
import { toNodeHandler } from '@modelcontextprotocol/node';
import { hostHeaderValidation } from '@modelcontextprotocol/sdk/server/middleware/hostHeaderValidation.js';
import { installAuth, matchesKey } from './auth.js';
import { AccountMismatch, JournalError, syncInput } from './journal.js';
import { fitnessServer } from './tools.js';

export function httpApp(journal, { origin, appKey, ownerKey, timeZone, extraRedirect }) {
  if (origin.href !== origin.origin + '/' || (origin.protocol !== 'https:' &&
    !(origin.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(origin.hostname)))) {
    throw new Error('Use an HTTPS origin without a path, or HTTP on loopback only.');
  }
  if (!appKey || !ownerKey || appKey.length < 32 || ownerKey.length < 32 || appKey === ownerKey) {
    throw new Error('Use separate random app and owner keys. Run npm run setup.');
  }

  const app = express();
  app.disable('x-powered-by');
  if (origin.protocol === 'https:') app.set('trust proxy', 'loopback');
  app.use(hostHeaderValidation([origin.hostname]));
  app.use((req, res, next) => {
    res.set({ 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer', 'X-Content-Type-Options': 'nosniff' });
    if (req.headers.origin && req.headers.origin !== origin.origin) return res.sendStatus(403);
    next();
  });
  const bearer = installAuth(app, journal, origin, ownerKey, extraRedirect);
  app.get('/health', (req, res) => res.json({ ok: true }));
  app.post('/v1/sync', (req, res, next) => {
    if (!matchesKey(req.headers.authorization, 'Bearer ' + appKey)) return res.sendStatus(401);
    next();
  }, express.json({ limit: '8mb', inflate: false }), (req, res) => {
    const parsed = syncInput.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid sync entries.', issues: parsed.error.issues });
    const result = journal.sync(parsed.data);
    // Older iPhone builds require this field to decode a v1 sync response.
    for (const entry of result.changes) if (entry.kind === 'meal') entry.data.estimated = false;
    res.json(result);
  });

  const mcp = createMcpHandler(() => fitnessServer(journal, timeZone, {
    securitySchemes: [{ type: 'oauth2', scopes: ['fitness'] }]
  }));
  const handle = toNodeHandler(mcp, { maxRequestBodySize: 1024 * 1024 });
  app.all('/mcp', bearer, (req, res) => handle(req, res));
  app.use((err, req, res, next) => {
    if (res.headersSent) return next(err);
    if (err instanceof AccountMismatch) return res.status(409).json({ code: 'account_mismatch', error: err.message });
    if (err instanceof JournalError) return res.status(409).json({ error: err.message });
    if (err.status >= 400 && err.status < 500) return res.sendStatus(err.status);
    res.sendStatus(500);
  });
  return app;
}
