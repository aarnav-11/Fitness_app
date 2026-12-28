import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { randomBytes, randomUUID, createHash } from 'node:crypto';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { httpApp } from '../src/http.js';
import { Journal } from '../src/journal.js';
import { Client as ClientV2, StreamableHTTPClientTransport as HTTPv2 } from '@modelcontextprotocol/client';
import { StdioClientTransport as StdioV2 } from '@modelcontextprotocol/client/stdio';

const key = () => randomBytes(32).toString('base64url');
const appKey = key(), ownerKey = key();
const chatGPT = 'https://chatgpt.com/connector/oauth/callback-id';
const claude = 'https://claude.ai/api/mcp/auth_callback';

async function fixture(t, extraRedirect, hosted = false) {
  const dir = mkdtempSync(resolve(tmpdir(), 'setline-'));
  const path = resolve(dir, 'journal.sqlite');
  const journal = new Journal(path);
  const server = createServer();
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const base = 'http://127.0.0.1:' + server.address().port;
  const origin = new URL(hosted ? base.replace('http:', 'https:') : base);
  const resource = origin.origin + '/mcp';
  server.on('request', httpApp(journal, { origin, appKey, ownerKey, timeZone: 'UTC', extraRedirect }));
  t.after(() => {
    server.close();
    server.closeAllConnections();
    journal.close();
    rmSync(dir, { recursive: true, force: true });
  });

  const post = (url, data, token, form = false) => fetch(base + url, {
    method: 'POST', redirect: 'manual',
    headers: { 'Content-Type': form ? 'application/x-www-form-urlencoded' : 'application/json',
      ...(token ? { Authorization: 'Bearer ' + token } : {}) },
    body: form ? new URLSearchParams(data) : JSON.stringify(data)
  });
  const sync = (cursor = 0, changes = [], token = appKey) => post('/v1/sync', { cursor, changes }, token);
  const register = (uri, method = 'none') => post('/register', {
    client_name: 'Test assistant', redirect_uris: [uri], token_endpoint_auth_method: method,
    grant_types: ['authorization_code', 'refresh_token'], response_types: ['code']
  });
  const form = (url, data) => post(url, data, null, true);
  async function authorization(uri = chatGPT, secret = ownerKey, method = 'none', scope = 'fitness offline_access') {
    const registered = await register(uri, method);
    assert.equal(registered.status, 201);
    const client = await registered.json();
    const verifier = key();
    const params = {
      response_type: 'code', redirect_uri: uri, client_id: client.client_id, resource, state: 'my-state',
      scope, code_challenge_method: 'S256',
      code_challenge: createHash('sha256').update(verifier).digest('base64url')
    };
    const page = await fetch(base + '/authorize?' + new URLSearchParams(params), { redirect: 'manual' });
    assert.equal(page.status, 200);
    const html = await page.text();
    assert.ok(!html.includes(ownerKey));
    const pending = html.match(/name="pending" value="([^"]+)"/)[1];
    const response = await form('/consent', { pending, key: secret, decision: secret ? 'allow' : 'deny' });
    if (secret !== ownerKey) return response;
    assert.equal(response.status, 303);
    const callback = new URL(response.headers.get('location'));
    assert.equal(callback.origin + callback.pathname, uri);
    assert.equal(callback.searchParams.get('state'), params.state);
    const credentials = { client_id: client.client_id };
    if (client.client_secret) credentials.client_secret = client.client_secret;
    const grant = { grant_type: 'authorization_code', code_verifier: verifier, redirect_uri: uri, resource,
      code: callback.searchParams.get('code'), ...credentials };
    return { grant, credentials, pending, params };
  }
  const token = args => form('/token', args);
  return { journal, path, resource, base, post, sync, register, form, authorization, token };
}

test('legacy phone sync still accepts meals and keeps the retired flag out of the journal', async t => {
  const { sync, journal } = await fixture(t);
  const meal = { id: randomUUID(), kind: 'meal', at: 1789948800,
    data: { name: 'Rice bowl', calories: 625, protein: 45, carbs: 76, fat: 16 } };
  const old = { ...meal, data: { ...meal.data, estimated: true } };
  const result = await (await sync(0, [old])).json();
  assert.equal(result.changes[0].data.estimated, false);
  assert.deepEqual(journal.get(meal.id), meal);
  assert.deepEqual((await (await sync(0, [meal])).json()).conflicts, []);
});

test('OAuth discovery, separation of credentials and sync validation', async t => {
  const { base, resource, sync, post } = await fixture(t);
  const unauthorized = await post('/mcp', {}, appKey);
  assert.equal(unauthorized.status, 401);
  assert.ok(unauthorized.headers.get('www-authenticate').includes('/.well-known/oauth-protected-resource/mcp'));
  const metadata = await (await fetch(base + '/.well-known/oauth-protected-resource/mcp')).json();
  assert.equal(metadata.resource, resource);
  assert.deepEqual(metadata.authorization_servers, [base + '/']);
  const auth = await (await fetch(base + '/.well-known/oauth-authorization-server')).json();
  assert.deepEqual(auth.code_challenge_methods_supported, ['S256']);
  assert.equal(auth.registration_endpoint, base + '/register');
  assert.equal((await sync(0, [], ownerKey)).status, 401);
  assert.equal((await sync(0, [], null)).status, 401);
  assert.equal((await sync(0, [{ kind: 'bogus' }])).status, 400);
  assert.equal((await sync(999)).status, 409);
  assert.equal((await sync()).status, 200);
  assert.equal((await fetch(base + '/mcp', { headers: { Origin: 'https://unexpected.example' } })).status, 403);
});

test('invalid redirects, owner approval, state and resource are enforced', async t => {
  const { base, register, authorization, form } = await fixture(t);
  assert.equal((await register('https://unknown.example/callback')).status, 400);
  assert.equal((await register('https://chatgpt.com/connector_platform_oauth_redirect')).status, 201);
  assert.equal((await authorization(claude, appKey)).status, 403);
  const { params, pending } = await authorization();
  const replay = await form('/consent', { pending, key: ownerKey, decision: 'allow' });
  assert.equal(replay.status, 400);
  const invalid = await fetch(base + '/authorize?' + new URLSearchParams({ ...params, resource: base + '/v1/sync' }), { redirect: 'manual' });
  assert.equal(new URL(invalid.headers.get('location')).searchParams.get('error'), 'invalid_target');
});

test('hosted Codex pairing accepts the native callback and binds approval to its exact address', async t => {
  const { authorization, register, token, sync } = await fixture(t, undefined, true);
  const callback = 'http://127.0.0.1:58472/callback/8WFXH4TVhk0a';
  const { grant } = await authorization(callback);
  assert.equal((await token({ ...grant, redirect_uri: callback.replace('58472', '59888') })).status, 400);
  const response = await token(grant);
  assert.equal(response.status, 200);
  assert.equal((await sync(0, [], (await response.json()).access_token)).status, 401);
  assert.equal((await register('http://127.0.0.1:51401/callback')).status, 201);
  for (const bad of [callback + '/next', callback + '?next=x', callback.replace('127.0.0.1', '127.0.0.1.example.org'),
    callback.replace('58472', '80'), callback.replace('/callback/', '/redirect/')]) {
    assert.equal((await register(bad)).status, 400, bad);
  }
});

test('an optional third-party callback has to match exactly and still needs owner consent', async t => {
  const uri = 'https://other.example/connect/callback';
  const { register, authorization, token } = await fixture(t, uri);
  for (const unregistered of [uri + '/other', uri + '?x=y', 'http://other.example/connect/callback']) {
    assert.equal((await register(unregistered)).status, 400);
  }
  assert.equal((await authorization(uri, appKey)).status, 403);
  const { grant } = await authorization(uri);
  assert.ok((await (await token(grant)).json()).access_token);
});

test('cancel issues no code and a connection without offline access gets no refresh token', async t => {
  const { authorization, token, journal } = await fixture(t);
  const cancelled = await authorization(chatGPT, '');
  assert.equal(cancelled.status, 303);
  const callback = new URL(cancelled.headers.get('location'));
  assert.equal(callback.searchParams.get('error'), 'access_denied');
  assert.equal(callback.searchParams.get('state'), 'my-state');
  assert.equal(callback.searchParams.has('code'), false);
  assert.equal(journal.db.prepare('SELECT COUNT(*) AS n FROM oauth_tokens').get().n, 0);
  const { grant } = await authorization(claude, ownerKey, 'none', 'fitness');
  const session = await (await token(grant)).json();
  assert.ok(session.access_token);
  assert.equal(session.refresh_token, undefined);
});

test('one approved client cannot exchange or revoke another client’s grant', async t => {
  const { authorization, token, form } = await fixture(t);
  const first = await authorization(chatGPT);
  const second = await authorization(claude);
  assert.equal((await token({ ...first.grant, ...second.credentials })).status, 400);
  const { refresh_token } = await (await token(first.grant)).json();
  assert.ok(refresh_token);
  const refresh = { grant_type: 'refresh_token', refresh_token };
  assert.equal((await token({ ...refresh, ...second.credentials })).status, 400);
  await form('/revoke', { ...second.credentials, token: refresh_token });
  assert.equal((await token({ ...refresh, ...first.credentials })).status, 200);
});

test('actual HTTP MCP client creates a routine while the phone is closed', async t => {
  const { authorization, resource, token, sync } = await fixture(t);
  const { grant } = await authorization();
  const initial = await (await sync()).json();
  assert.deepEqual(initial.changes, []);
  const { access_token } = await (await token(grant)).json();
  assert.ok(access_token);
  const client = new Client({ name: 'remote-assistant', version: '1' });
  const transport = new StreamableHTTPClientTransport(new URL(resource), {
    requestInit: { headers: { Authorization: 'Bearer ' + access_token } }
  });
  await client.connect(transport);
  const { tools } = await client.listTools();
  assert.equal(tools.length, 13);
  for (const tool of tools) {
    assert.deepEqual(tool._meta?.securitySchemes, [{ type: 'oauth2', scopes: ['fitness'] }]);
  }
  const youtube = { id: 'DXL18E7QRbk', start: 106, end: 140 };
  const result = await client.callTool({ name: 'create_routine', arguments: {
    name: 'Pull', unit: 'kg', scheduled_for: '2026-12-30',
    exercises: [{ name: 'Pull-up', youtube, weight: 5, sets: [{ reps: 7 }, { reps: 6, weight: 0 }] }]
  } });
  assert.ok(!result.isError, result.content[0].text);
  await client.close();
  const next = await (await sync(initial.cursor)).json();
  assert.deepEqual(next.changes, [result.structuredContent]);
  assert.deepEqual(next.changes[0].data.exercises[0].youtube, youtube);
  assert.deepEqual(next.changes[0].data.exercises[0].sets, [{ kg: 5, reps: 7 }, { kg: 0, reps: 6 }]);
  assert.equal((await sync(0, [], access_token)).status, 401);
});

test('PKCE, code reuse, resource binding, refresh rotation and revocation', async t => {
  const { authorization, resource, token, post, form } = await fixture(t);
  const { grant, credentials } = await authorization(claude, ownerKey, 'client_secret_post');
  for (const invalid of [{ code_verifier: key() }, { resource: resource + '-other' }, { redirect_uri: chatGPT }]) {
    assert.equal((await token({ ...grant, ...invalid })).status, 400);
  }
  const first = await (await token(grant)).json();
  assert.ok(first.refresh_token && first.access_token);
  assert.equal((await token(grant)).status, 400);
  const refresh = { ...credentials, grant_type: 'refresh_token', refresh_token: first.refresh_token, resource };
  const next = await (await token(refresh)).json();
  assert.ok(next.refresh_token && next.refresh_token !== first.refresh_token);
  assert.equal((await token(refresh)).status, 400);
  assert.equal((await form('/revoke', { ...credentials, token: next.refresh_token })).status, 200);
  assert.equal((await post('/mcp', {}, next.access_token)).status, 401);
  assert.equal((await post('/mcp', {}, first.access_token)).status, 401);
});

test('expired access and refresh tokens cannot be used', async t => {
  const { authorization, resource, token, post, journal } = await fixture(t);
  const { grant, credentials } = await authorization();
  const first = await (await token(grant)).json();
  journal.db.exec('UPDATE oauth_tokens SET expires = 0');
  assert.equal((await post('/mcp', {}, first.access_token)).status, 401);
  assert.equal((await token({ ...credentials, grant_type: 'refresh_token', refresh_token: first.refresh_token, resource })).status, 400);
});

test('local stdio client and phone share a durable journal across process restarts', async t => {
  const { path, sync } = await fixture(t);
  async function start() {
    const client = new Client({ name: 'local-assistant', version: '1' });
    await client.connect(new StdioClientTransport({
      command: process.execPath, args: [resolve(import.meta.dirname, '../src/index.js'), '--stdio'], cwd: tmpdir(),
      env: { DB_PATH: path, TIME_ZONE: 'UTC' }, stderr: 'ignore'
    }));
    return client;
  }
  const local = await start();
  const result = await local.callTool({ name: 'log_weight', arguments: { weight: 75.3, unit: 'kg', at: '2026-12-26T08:00:00Z' } });
  await local.close();
  const phone = await (await sync()).json();
  assert.deepEqual(phone.changes, [result.structuredContent]);
  const edit = { ...phone.changes[0], data: { kg: 75.1 } };
  assert.equal((await sync(phone.cursor, [edit])).status, 200);
  const restarted = await start();
  const read = await restarted.callTool({ name: 'get_log', arguments: { date: '2026-12-26' } });
  assert.deepEqual(read.structuredContent.weights, [edit]);
  await restarted.close();
});

async function autoOAuth(t, ClientType, Transport, options) {
  const { resource, form, journal } = await fixture(t);
  const redirectUrl = 'http://127.0.0.1:54321/callback';
  let clientData, tokens, verifier, authorizationURL, discovery;
  const authProvider = {
    redirectUrl,
    discoveryState: () => discovery,
    saveDiscoveryState: value => { discovery = value; },
    clientMetadata: {
      redirect_uris: [redirectUrl], client_name: 'Setline integration test', token_endpoint_auth_method: 'none',
      response_types: ['code'], grant_types: ['authorization_code', 'refresh_token'], scope: 'fitness offline_access'
    },
    clientInformation: () => clientData,
    saveClientInformation: info => { clientData = info; },
    tokens: () => tokens,
    saveTokens: data => { tokens = data; },
    codeVerifier: () => verifier,
    saveCodeVerifier: value => { verifier = value; },
    redirectToAuthorization: url => { authorizationURL = url; }
  };
  const connect = () => new Transport(new URL(resource), { authProvider });
  const first = new ClientType({ name: 'sdk', version: '1' }, options);
  const wire = connect();
  await assert.rejects(first.connect(wire), /Unauthorized/i);
  assert.ok(authorizationURL);
  assert.equal(authorizationURL.searchParams.get('resource'), resource);
  const page = await fetch(authorizationURL, { redirect: 'manual' });
  assert.equal(page.status, 200);
  const pending = (await page.text()).match(/name="pending" value="([^"]+)"/)[1];
  const response = await form('/consent', { pending, key: ownerKey, decision: 'allow' });
  const callback = new URL(response.headers.get('location'));
  await wire.finishAuth(callback.searchParams.get('code'));
  await first.close();
  assert.ok(tokens.access_token);
  assert.ok(tokens.refresh_token, 'The client must be able to renew the connection');
  const after = new ClientType({ name: 'sdk', version: '1' }, options);
  await after.connect(connect());
  if (options) assert.equal(after.getProtocolEra(), 'modern');
  const original = tokens.access_token;
  journal.db.exec("UPDATE oauth_tokens SET expires = 0 WHERE type = 'access'");
  assert.equal((await after.listTools()).tools.length, 13);
  assert.notEqual(tokens.access_token, original);
  await after.close();
}

test('MCP SDK discovers OAuth from 401 and renews a grant', t =>
  autoOAuth(t, Client, StreamableHTTPClientTransport));
test('new clients can discover and renew OAuth during version negotiation', t =>
  autoOAuth(t, ClientV2, HTTPv2, { versionNegotiation: { mode: 'auto' } }));

test('clients pinned to MCP 2026-07-28 can use HTTP and stdio with the same journal', async t => {
  const { path, resource, authorization, token } = await fixture(t);
  const { grant } = await authorization();
  const { access_token } = await (await token(grant)).json();
  const options = { versionNegotiation: { mode: { pin: '2026-07-28' } } };
  const remote = new ClientV2({ name: 'remote', version: '1' }, options);
  const local = new ClientV2({ name: 'desktop', version: '1' }, options);
  try {
    await remote.connect(new HTTPv2(new URL(resource), { authProvider: { token: async () => access_token } }));
    await local.connect(new StdioV2({
      command: process.execPath, args: [resolve(import.meta.dirname, '../src/index.js'), '--stdio'],
      env: { DB_PATH: path, TIME_ZONE: 'UTC' }, stderr: 'ignore'
    }));
    for (const client of [local, remote]) {
      assert.equal(client.getProtocolEra(), 'modern');
      const { tools } = await client.listTools();
      assert.equal(tools.length, 13);
      for (const tool of tools) {
        assert.deepEqual(tool._meta?.securitySchemes,
          client === remote ? [{ type: 'oauth2', scopes: ['fitness'] }] : undefined);
      }
    }
    const written = await remote.callTool({ name: 'set_goals', arguments: { protein: 75 } });
    assert.equal(written.structuredContent.data.protein, 75);
    const read = await local.callTool({ name: 'get_log', arguments: {} });
    assert.equal(read.structuredContent.goals.protein, 75);
    const result = await local.callTool({ name: 'list_presets', arguments: { query: 'bumstead push' } });
    const { preset_id } = result.structuredContent.presets[0];
    const saved = await remote.callTool({ name: 'save_preset', arguments: { preset_id, scheduled_for: '2026-12-29' } });
    const day = await local.callTool({ name: 'get_log', arguments: { date: '2026-12-29' } });
    assert.equal(day.structuredContent.planned[0].id, saved.structuredContent.id);
    assert.equal(saved.structuredContent.data.sourceURL, 'https://www.youtube.com/watch?v=ynbS3UZT2O8');
  } finally {
    await Promise.all([remote.close(), local.close()]);
  }
});

test('the app key pairs one account and a different email cannot merge journals', async t => {
  const { post, sync } = await fixture(t);
  const data = { cursor: 0, changes: [], accountEmail: '  User+Gym@Example.COM ' };
  const pair = accountEmail => post('/v1/sync', { ...data, accountEmail }, appKey);
  assert.equal((await post('/v1/sync', data)).status, 401);
  assert.equal((await post('/v1/sync', data, ownerKey)).status, 401);
  for (const email of [' ', 'alice', 'alice@', 'alice@local', 'a..b@example.org', 'a'.repeat(250)+'@example.org']) {
    assert.equal((await pair(email)).status, 400);
  }
  assert.equal((await (await sync()).json()).accountEmail, undefined);
  const created = await (await pair(data.accountEmail)).json();
  assert.equal(created.accountEmail, 'user+gym@example.com');
  assert.equal(created.cursor, 0);
  assert.deepEqual(await (await pair(created.accountEmail)).json(), created);
  const change = { id: randomUUID(), kind: 'weight', at: 1, data: { kg: 75 } };
  const rejected = await post('/v1/sync', { ...data, accountEmail: 'other@example.org', changes: [change] }, appKey);
  assert.equal(rejected.status, 409);
  assert.equal((await rejected.json()).code, 'account_mismatch');
  assert.deepEqual(await (await sync()).json(), created);
});
