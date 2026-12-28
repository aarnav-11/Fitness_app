import { createServer } from 'node:http';
import { once } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import assert from 'node:assert/strict';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { Journal } from './src/journal.js';
import { httpApp } from './src/http.js';

const folder = mkdtempSync(resolve(tmpdir(), 'setline-sync-'));
const db = resolve(folder, 'integration.sqlite');
const journal = new Journal(db);
const key = () => randomBytes(32).toString('base64url');
const appKey = key();
const service = createServer();
const client = new Client({ name: 'Setline integration', version: '1' });
try {
  service.listen(0, '127.0.0.1');
  await once(service, 'listening');
  const origin = new URL('http://127.0.0.1:' + service.address().port);
  service.on('request', httpApp(journal, { origin, appKey, ownerKey: key(), timeZone: 'UTC' }));
  await client.connect(new StdioClientTransport({
    command: process.execPath, args: [resolve(import.meta.dirname, 'src/index.js'), '--stdio'],
    env: { DB_PATH: db, TIME_ZONE: 'UTC' }, stderr: 'ignore'
  }));
  const phone = async phase => {
    await promisify(execFile)(process.argv[2], [phase], {
      env: { ...process.env, TZ: 'UTC', TEST_FOLDER: folder, TEST_ORIGIN: origin.origin, TEST_KEY: appKey }
    });
    console.log('Swift process exited after ' + phase + ' sync.');
  };
  const call = async (name, args) => {
    const result = await client.callTool({ name, arguments: args });
    assert.ok(!result.isError, result.content[0].text);
    return result.structuredContent;
  };
  const day = { date: '2026-12-27' };
  const at = '2026-12-27T11:00:00Z';
  await phone('first');
  assert.equal(JSON.stringify(await call('get_log', day)).includes('lifter+test@example.com'), false);
  assert.equal((await call('get_log', day)).weights[0].data.kg, 80.75);
  const youtube = { id: 'DXL18E7QRbk', start: 184, end: 215 };
  const routine = await call('create_routine', { name: 'Pull', creator: 'Test coach', unit: 'kg', scheduled_for: day.date, exercises: [
    { name: 'Row', youtube, rest_seconds: 75, weight: 42.5, sets: [{ reps: 12 }, { weight: 45, reps: 10 }] }
  ] });
  const { presets } = await call('list_presets', { query: 'CBum pull' });
  assert.equal(presets.length, 1);
  const creatorPlan = await call('save_preset', { preset_id: presets[0].preset_id, scheduled_for: '2026-12-30' });
  await call('log_meal', { name: 'Lunch', calories: 570, protein: 40, carbs: 60, fat: 18, at });
  await call('set_goals', { protein: 130, weekly_workouts: 3 });
  await call('log_weight', { weight: 175, unit: 'lb', at });
  await call('create_face_routine', { name: 'Morning', moves: ['Brow fan', 'Temple circles'] });
  await phone('reopen');
  const plannedDate = { date: '2026-12-31' };
  const [legs] = (await call('get_log', plannedDate)).planned;
  assert.equal(legs.data.name, 'Legs');
  const saved = await call('save_preset', { preset_id: 'starter-legs', scheduled_for: plannedDate.date });
  assert.equal(saved.id, legs.id);
  await call('unschedule_workout', { routine_id: legs.id, ...plannedDate });
  assert.deepEqual((await call('get_log', plannedDate)).planned, []);
  assert.equal(journal.list('face').length, 2);
  assert.equal(journal.list('workout').length, 1);
  const history = await call('get_exercise_history', { exercise: 'Row' });
  assert.equal(history.total_sessions, 1);
  assert.deepEqual(history.best, { kg: 42.5, reps: 11 });
  assert.deepEqual(history.sessions[0].sets, [history.best]);
  const result = await call('get_log', day);
  assert.deepEqual(result.face.find(row => row.data)?.data, { name: 'Morning', moves: ['Brow fan'] });
  assert.equal(result.weights.length, 3);
  assert.equal(result.totals.calories, 620);
  assert.equal(result.planned.length, 0);
  assert.deepEqual(result.workouts[0].data.exercises[0].sets, [{ kg: 42.5, reps: 11 }]);
  assert.deepEqual(result.workouts[0].data.exercises[0].youtube, youtube);
  assert.equal(result.workouts[0].data.creator, 'Test coach');
  assert.deepEqual((await call('list_routines', {creator:'Test coach'})).routines, [routine]);
  await call('set_goals', { calories: 2300 });
  await call('schedule_workout', { routine_id: routine.id, date: '2026-12-29' });
  await phone('final');
  const final = await call('get_log', day);
  assert.equal(final.meals.length, 0);
  assert.deepEqual(final.goals, { calories: 2300, protein: 130, weeklyWorkouts: 3 });
  assert.equal((await call('get_log', { date: '2026-12-26' })).weights.length, 60);
  assert.equal((await call('get_log', { date: '2026-12-29' })).planned[0].id, routine.id);
  assert.deepEqual((await call('get_log', { date: '2026-12-30' })).planned, [creatorPlan]);
  console.log('Passed Swift storage ↔ HTTP ↔ SQLite ↔ MCP round trip.');
} finally {
  await client.close();
  service.close();
  service.closeAllConnections();
  journal.close();
  rmSync(folder, { recursive: true, force: true });
}
