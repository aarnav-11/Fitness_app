import { randomBytes, randomUUID, createHmac, timingSafeEqual } from 'node:crypto';
import express from 'express';
import { getOAuthProtectedResourceMetadataUrl, mcpAuthRouter } from '@modelcontextprotocol/sdk/server/auth/router.js';
import { requireBearerAuth } from '@modelcontextprotocol/sdk/server/auth/middleware/bearerAuth.js';
import {
  InvalidClientMetadataError, InvalidGrantError, InvalidRequestError, InvalidScopeError, InvalidTargetError, InvalidTokenError
} from '@modelcontextprotocol/sdk/server/auth/errors.js';

const now = () => Math.floor(Date.now() / 1000);
const scopes = ['fitness', 'offline_access'];

export function matchesKey(value, expected) {
  return typeof value === 'string' && Buffer.byteLength(value) === Buffer.byteLength(expected)
    && timingSafeEqual(Buffer.from(value), Buffer.from(expected));
}

function permittedRedirect(uri, local, extraRedirect) {
  // Codex listens on a temporary loopback port and can append a per-server callback ID.
  const desktop = /^http:\/\/127\.0\.0\.1:(\d{4,5})\/callback(?:\/[A-Za-z0-9_-]{12})?$/.exec(uri);
  if (desktop && Number(desktop[1]) >= 1024 && Number(desktop[1]) <= 65535) return true;
  return uri === 'https://claude.ai/api/mcp/auth_callback'
    || uri === 'https://chatgpt.com/connector_platform_oauth_redirect'
    || /^https:\/\/chatgpt\.com\/connector\/oauth\/[A-Za-z0-9_-]+$/.test(uri)
    || uri === extraRedirect
    || (local && /^http:\/\/(127\.0\.0\.1|localhost):\d+\/[A-Za-z0-9_\/-]*$/.test(uri));
}

// One owner per deployment. MCP SDK handles discovery, client authentication, PKCE and rate limits.
export function installAuth(app, journal, origin, ownerKey, extraRedirect) {
  const db = journal.db;
  const resource = new URL('/mcp', origin);
  const local = origin.protocol === 'http:';
  if (extraRedirect) {
    const callback = new URL(extraRedirect);
    if (callback.protocol !== 'https:' || callback.username || callback.password || callback.hash || extraRedirect.includes('*')) {
      throw new Error('EXTRA_MCP_REDIRECT_URI must be an exact HTTPS callback URL.');
    }
  }
  const allowed = uri => permittedRedirect(uri, local, extraRedirect);
  const digest = token => createHmac('sha256', ownerKey).update(token).digest('hex');
  db.exec(`
    CREATE TABLE IF NOT EXISTS oauth_clients (id TEXT PRIMARY KEY, json TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS oauth_tokens (
      hash TEXT PRIMARY KEY, type TEXT NOT NULL, grantID TEXT NOT NULL, expires INTEGER NOT NULL, json TEXT NOT NULL
    );
  `);

  function issue(type, data, lifetime) {
    const token = randomBytes(32).toString('base64url');
    db.prepare('DELETE FROM oauth_tokens WHERE expires <= ?').run(now());
    db.prepare('INSERT INTO oauth_tokens VALUES (?, ?, ?, ?, ?)')
      .run(digest(token), type, data.grantID, now() + lifetime, JSON.stringify(data));
    return token;
  }

  function lookup(token, type, clientID) {
    if (typeof token !== 'string') return;
    const row = db.prepare('SELECT * FROM oauth_tokens WHERE hash = ? AND expires > ?').get(digest(token), now());
    if (!row || (type && row.type !== type)) return;
    const data = JSON.parse(row.json);
    if (data.resource !== resource.href || (clientID && data.clientID !== clientID)) return;
    return { ...data, expiresAt: row.expires, type: row.type };
  }

  function checkResource(requested) {
    if (requested && requested.href !== resource.href) throw new InvalidTargetError('Incorrect MCP resource.');
  }

  function exchange(token, type, client, requested, redirect, requestedScopes) {
    checkResource(requested);
    return journal.transaction(() => {
      const saved = lookup(token, type, client.client_id);
      if (!saved || (redirect && redirect !== saved.redirect)) throw new InvalidGrantError('Invalid or expired grant.');
      if (requestedScopes && (!requestedScopes.includes('fitness') || requestedScopes.some(s => !saved.scopes.includes(s)))) {
        throw new InvalidScopeError('Invalid refresh scope.');
      }
      const data = { clientID: saved.clientID, grantID: saved.grantID, resource: resource.href,
        scopes: requestedScopes ?? saved.scopes };
      db.prepare('DELETE FROM oauth_tokens WHERE hash = ?').run(digest(token));
      return {
        access_token: issue('access', data, 3600), token_type: 'Bearer', expires_in: 3600, scope: data.scopes.join(' '),
        refresh_token: data.scopes.includes('offline_access') ? issue('refresh', data, 30 * 86400) : undefined
      };
    });
  }

  const provider = {
    clientsStore: {
      getClient(id) {
        const row = db.prepare('SELECT json FROM oauth_clients WHERE id = ?').get(id);
        const client = row && JSON.parse(row.json);
        if (client?.redirect_uris.every(allowed)) return client;
      },
      registerClient(client) {
        if (!client.redirect_uris.length || !client.redirect_uris.every(allowed)) {
          throw new InvalidClientMetadataError('Use a callback approved by the journal owner.');
        }
        if (!['none', 'client_secret_post', undefined].includes(client.token_endpoint_auth_method)) {
          throw new InvalidClientMetadataError('Use none or client_secret_post.');
        }
        db.prepare('INSERT INTO oauth_clients VALUES (?, ?)').run(client.client_id, JSON.stringify(client));
        return client;
      }
    },
    authorize(client, params, res) {
      checkResource(params.resource);
      if (!/^[A-Za-z0-9_-]{43}$/.test(params.codeChallenge)) throw new InvalidRequestError('Invalid S256 challenge.');
      const requested = params.scopes.length ? params.scopes : ['fitness'];
      if (!requested.includes('fitness') || requested.some(s => !scopes.includes(s))) {
        throw new InvalidScopeError('Request the fitness scope.');
      }
      const pending = issue('pending', {
        clientID: client.client_id, grantID: randomUUID(), resource: resource.href, scopes: requested,
        challenge: params.codeChallenge, redirect: params.redirectUri, state: params.state
      }, 300);
      const callback = new URL(params.redirectUri);
      res.set('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'; form-action 'self' " + callback.origin);
      res.type('html').send(consent(callback.host, pending, requested.includes('offline_access')));
    },
    challengeForAuthorizationCode(client, code) {
      const grant = lookup(code, 'code', client.client_id);
      if (!grant) throw new InvalidGrantError('Invalid or expired code.');
      return grant.challenge;
    },
    exchangeAuthorizationCode(client, code, verifier, redirect, requested) {
      return exchange(code, 'code', client, requested, redirect);
    },
    exchangeRefreshToken(client, token, requestedScopes, requested) {
      return exchange(token, 'refresh', client, requested, undefined, requestedScopes);
    },
    verifyAccessToken(token) {
      const grant = lookup(token, 'access');
      if (!grant?.scopes.includes('fitness') || !provider.clientsStore.getClient(grant.clientID)) {
        throw new InvalidTokenError('Invalid or expired token.');
      }
      return { token, clientId: grant.clientID, scopes: grant.scopes, expiresAt: grant.expiresAt, resource };
    },
    revokeToken(client, { token }) {
      const grant = lookup(token, undefined, client.client_id);
      if (grant) db.prepare('DELETE FROM oauth_tokens WHERE grantID = ?').run(grant.grantID);
    }
  };

  app.use(mcpAuthRouter({
    provider, issuerUrl: origin, resourceServerUrl: resource, resourceName: 'Setline',
    scopesSupported: scopes, clientRegistrationOptions: { clientSecretExpirySeconds: 0 }
  }));
  app.get('/.well-known/oauth-protected-resource', (req, res) => {
    res.json({ resource: resource.href, authorization_servers: [origin.href], scopes_supported: scopes });
  });
  app.post('/consent', express.urlencoded({ extended: false, limit: '4kb', inflate: false }), (req, res) => {
    const pending = req.body?.pending;
    const grant = lookup(pending, 'pending');
    if (!grant) return res.status(400).send('That request expired. Reconnect from your assistant.');
    db.prepare('DELETE FROM oauth_tokens WHERE hash = ?').run(digest(pending));
    const redirect = new URL(grant.redirect);
    if (grant.state) redirect.searchParams.set('state', grant.state);
    if (req.body.decision === 'deny') {
      redirect.searchParams.set('error', 'access_denied');
    } else if (req.body.decision === 'allow' && matchesKey(req.body.key, ownerKey)) {
      redirect.searchParams.set('code', issue('code', grant, 90));
    } else {
      return res.status(403).send('Invalid owner key. Reconnect from your assistant.');
    }
    res.redirect(303, redirect.href);
  });

  return requireBearerAuth({
    // Let clients discover both scopes from resource metadata, including optional offline access.
    verifier: provider, expectedResource: resource,
    resourceMetadataUrl: getOAuthProtectedResourceMetadataUrl(resource)
  });
}

function consent(host, pending, offline) {
  return `<!doctype html><html lang="en"><meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1"><title>Connect Setline</title>
    <style>
      *{box-sizing:border-box}body{background:#0b0b0f;color:#fafafa;font:17px/1.45 system-ui;margin:0;color-scheme:dark}
      main{margin:12vh auto 0;max-width:440px;padding:24px}h1{letter-spacing:-.04em}p{color:#bdbdc6}
      input,button{font:inherit;border:0;border-radius:14px;padding:14px;background:#25252b;color:inherit}
      input{width:100%;margin:8px 0 20px}button{cursor:pointer;font-weight:600;margin-right:8px}
      button[value=allow]{background:#cefa72;color:#10110e}small{color:#cefa72;font-weight:bold}
    </style><main><small>Setline</small><h1>Connect ${host}?</h1>
    <p>This assistant will be able to read your journal, save and schedule routines, log workouts, meals and weight, and change your goals.${offline ? ' It can stay connected after you close the app.' : ''}</p>
    <p>Only continue if you just requested this connection. Enter the owner key here, never in chat.</p>
    <form method="post" action="/consent"><input type="hidden" name="pending" value="${pending}">
    <label>Owner key<input name="key" type="password" autocomplete="current-password" required></label>
    <button name="decision" value="allow">Connect</button><button name="decision" value="deny" formnovalidate>Cancel</button>
    </form></main></html>`;
}
