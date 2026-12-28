import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { Journal } from '../src/journal.js';
import { fitnessServer } from '../src/tools.js';
import presets from '../preview/creators.json' with { type: 'json' };

async function connect(t) {
  const journal = new Journal(':memory:');
  const [phone, wire] = InMemoryTransport.createLinkedPair();
  const server = fitnessServer(journal, 'Asia/Kolkata');
  const client = new Client({ name: 'test', version: '1' });
  await server.connect(wire);
  await client.connect(phone);
  t.after(async () => { await client.close(); await server.close(); journal.close(); });
  const call = async (name, args) => {
    const response = await client.callTool({ name, arguments: args });
    assert.ok(!response.isError, response.content[0].text);
    assert.deepEqual(response.structuredContent, JSON.parse(response.content[0].text));
    return response.structuredContent;
  };
  return { journal, call, client };
}

const exercises = [{ name: 'Bench press', rest_seconds: 75, sets: [{ reps: 10, weight: 135 }, { reps: 8, weight: 145 }] }];
const at = '2026-12-26T19:01:00Z';
const date = '2026-12-27';
const meal = { name: 'Rice bowl', calories: 530, protein: 32, carbs: 65, fat: 15, at };

test('Face presets, custom routines and logged moves stay separate from gym workouts', async t => {
  const { call, client, journal } = await connect(t);
  const list = () => call('list_routines', { face: true });
  const { presets, exercises } = await list();
  const areas = new Map(exercises.map(x => [x.name, x.area]));
  assert.ok(presets.length >= 3);
  for (const preset of presets) {
    assert.ok(preset.moves.every(move => areas.has(move)));
    assert.ok(new Set(preset.moves.map(move => areas.get(move))).size > 1);
  }
  const routine = { name: 'Morning', moves: ['Temple circles', 'Slow breathing'] };
  const saved = await call('create_face_routine', routine);
  assert.deepEqual((await list()).routines, [saved]);
  assert.deepEqual((await call('list_routines', {})).routines, []);
  assert.deepEqual((await call('get_log', { date })).face, []);
  const args = { ...routine, moves: routine.moves.slice(0, 1), at, request_id: 'face-1' };
  const log = await call('log_face_workout', args);
  assert.deepEqual(await call('log_face_workout', args), log);
  const day = await call('get_log', { date });
  assert.deepEqual(day.face, [log]);
  assert.deepEqual(day.workouts, []);
  assert.deepEqual(log.data.moves, args.moves);
  assert.deepEqual(journal.sync({ cursor: 0, changes: [] }).changes, [saved, log]);
  for (const moves of [[], ['Unknown'], ['Temple circles', 'Temple circles']]) {
    const result = await client.callTool({ name: 'create_face_routine', arguments: { ...routine, moves } });
    assert.ok(result.isError);
  }
});

test('MCP discovery distinguishes reads from writes and publishes usable schemas', async t => {
  const { client } = await connect(t);
  const { tools } = await client.listTools();
  assert.deepEqual(tools.map(tool => tool.name).sort(), [
    'create_face_routine', 'create_routine', 'get_exercise_history', 'get_log', 'list_presets', 'list_routines', 'log_face_workout', 'log_meal', 'log_weight',
    'log_workout', 'save_preset', 'schedule_workout', 'set_goals', 'unschedule_workout'
  ]);
  for (const tool of tools) {
    assert.equal(tool.inputSchema.type, 'object');
    assert.equal(tool.annotations.readOnlyHint, ['get_exercise_history', 'get_log', 'list_presets', 'list_routines'].includes(tool.name));
    assert.equal(tool.annotations.destructiveHint, ['set_goals', 'unschedule_workout'].includes(tool.name));
    assert.equal(tool.annotations.openWorldHint, false);
    if (tool.name === 'create_routine' || tool.name === 'log_workout') {
      const exercise = tool.inputSchema.properties.exercises.items;
      for (const schema of [exercise, exercise.properties.sets.items]) {
        assert.equal(schema.properties.weight.type, 'number');
        assert.ok(!schema.required?.includes('weight'));
      }
      assert.deepEqual(exercise.properties.youtube.required.sort(), ['end', 'id', 'start']);
      assert.ok(!exercise.required.includes('youtube'));
    }
  }
});

test('creator library has unique day links and valid timestamps for video sessions', async t => {
  const { call } = await connect(t);
  assert.equal(new Set(presets.map(p => p.id)).size, presets.length);
  assert.equal(new Set(presets.map(p => p.source ?? p.video)).size, presets.length);
  assert.deepEqual([...new Set(presets.map(p => p.creator))].sort(), ['Chris Bumstead','Jeff Nippard']);
  assert.equal(presets.length, 23);
  assert.equal(presets.flatMap(p => p.exercises).length, 146);
  assert.equal((await call('list_presets', {})).presets.length, presets.length);
  for (const p of presets) {
    assert.match(p.id, /^[a-z0-9-]+$/);
    assert.match(p.video, /^[a-zA-Z0-9_-]{11}$/);
    assert.equal(new Set(p.exercises.map(x => x.name.toLowerCase())).size, p.exercises.length);
    const results = (await call('list_presets', { query: p.id })).presets;
    assert.deepEqual(results.map(r => r.preset_id), [p.id]);
    const copy = await call('save_preset', { preset_id: p.id });
    assert.equal(copy.kind, 'routine');
    assert.deepEqual(copy.data.scheduledDays, []);
    assert.equal(copy.data.sourceURL, p.source ?? 'https://www.youtube.com/watch?v=' + p.video);
    assert.equal(results[0].source_url, copy.data.sourceURL);
    for (const [i, x] of p.exercises.entries()) {
      const saved = copy.data.exercises[i];
      const demo = results[0].movements[i];
      assert.ok(Number.isInteger(x.start) && Number.isInteger(x.end) && x.start >= 0 && x.start < x.end);
      assert.equal(demo.watch_url, 'https://www.youtube.com/watch?v=' + p.video + '&t=' + x.start + 's');
      assert.equal(demo.end_seconds, x.end);
      if (x.short) {
        assert.match(x.short, /^[a-zA-Z0-9_-]{11}$/);
        assert.ok(x.shortSeconds > 0);
        assert.equal(demo.short_url, 'https://www.youtube.com/shorts/' + x.short);
      }
      assert.ok(demo.primary.length > 0, x.name);
      assert.equal(demo.primary.some(m => demo.support.includes(m)), false);
      if (x.seconds) assert.deepEqual(demo.seconds, saved.sets.map(s => s.seconds));
      else assert.deepEqual(demo.reps, saved.sets.map(s => s.reps));
      assert.equal(demo.rest_seconds, saved.restSeconds);
      assert.equal(saved.name, x.name);
      assert.equal(saved.notes, x.notes);
      assert.equal(saved.restSeconds, x.restSeconds);
      assert.deepEqual(saved.sets, x.seconds ? x.seconds.map(seconds => ({ seconds, reps: 0, kg: 0 })) : x.reps.map(reps => ({ reps, kg: 0 })));
    }
  }
});

test('featured workouts have distinct creators, local portraits and valid destinations', async t => {
  const { call } = await connect(t);
  const { splits } = await call('list_presets', {});
  const picks = presets.filter(p => p.featured).sort((a,b) => a.featured.rank - b.featured.rank);
  assert.deepEqual(picks.map(p => p.id), ['bumstead-2020-chest','nippard-push-a']);
  assert.equal(new Set(picks.map(p => p.creator)).size, picks.length);
  for (const [i, p] of picks.entries()) {
    assert.equal(p.featured.rank, i + 1);
    const photo = readFileSync(new URL('../preview/portraits/' + p.id + '.jpg', import.meta.url));
    assert.equal(photo.readUInt16BE(0), 0xffd8);
    if (p.featured.split) assert.ok(splits.some(s => s.id === p.featured.split && s.days.includes(p.id)));
  }
});

test('creator and goal searches rank relevant titles and actual movements', async t => {
  const { call } = await connect(t);
  const search = query => call('list_presets', { query }).then(r => r.presets);
  assert.equal((await search('sebum')).length, 13);
  assert.equal((await search("Chris Bumstead’s chess"))[0].preset_id, 'bumstead-2020-chest');
  assert.deepEqual(await search('Sam Sulek'), []);
  const chest = await search('upper chest activation');
  assert.deepEqual(chest, await search('I want to target my upper pecs'));
  assert.ok(chest.every(p => p.exercises.some(x => /incline.*press|low-to-high.*fly|cable fly/i.test(x))));
  assert.ok(chest.some(p => p.preset_id === 'bumstead-2020-chest'));
  assert.deepEqual(await search('treadmill'), []);
});

test('MCP creator imports are private, reusable and never added to built-in presets', async t => {
  const owner = await connect(t), other = await connect(t);
  const args = { creator: '  New Coach  ', name: 'Back day', unit: 'kg', source_url: 'https://example.com/back',
    exercises, scheduled_for: date, request_id: 'back-day' };
  const saved = await owner.call('create_routine', args);
  assert.equal(saved.data.creator, 'New Coach');
  assert.deepEqual(await owner.call('create_routine', args), saved);
  await owner.call('create_routine', { name: 'Unrelated', unit: 'kg', exercises });
  const query = { creator: 'new coach' };
  assert.deepEqual((await owner.call('list_routines', query)).routines, [saved]);
  assert.deepEqual((await other.call('list_routines', query)).routines, []);
  assert.deepEqual((await owner.call('list_presets', { query: 'New Coach' })).presets, []);
  assert.deepEqual((await owner.call('get_log', { date })).workouts, []);
  assert.deepEqual(owner.journal.sync({ cursor: 0, changes: [] }).changes[0], saved);
  const log = await owner.call('log_workout', { name:'Back day', unit:'kg', routine_id:saved.id, exercises, at });
  assert.equal(log.data.creator, saved.data.creator);
  assert.equal(log.data.sourceURL, args.source_url);
  for (const creator of ['   ', 'x'.repeat(121)]) {
    const response = await owner.client.callTool({ name: 'create_routine', arguments: { name:'Invalid', creator, unit:'kg', exercises } });
    assert.equal(response.isError, true);
  }
  const removed = await owner.client.callTool({ name:'save_preset', arguments:{ preset_id:'sulek-back' } });
  assert.equal(removed.isError,true);
});

test('MCP finds creator presets and schedules editable copies without recording a workout', async t => {
  const { call, client, journal } = await connect(t);
  const search = query => call('list_presets', { query }).then(result => result.presets);
  assert.equal((await search('jeff nippard')).length, 10);
  assert.deepEqual((await search('CBum   pull')).map(p => p.preset_id), ['bumstead-pull']);
  assert.deepEqual((await search("Chris Bumstead's push day")).map(p => p.preset_id), ['bumstead-push']);
  assert.deepEqual((await search('Jeff Nippard Pull B')).map(p => p.preset_id), ['nippard-pull-b']);
  assert.deepEqual((await search('Jeff’s push A')).map(p => p.preset_id), ['nippard-push-a']);
  assert.deepEqual((await search('Nippard Kroc row')).map(p => p.preset_id), ['nippard-pull-b']);
  assert.equal((await search('nippard-pull-b'))[0].movements[2].watch_url, 'https://www.youtube.com/watch?v=DXL18E7QRbk&t=184s');
  assert.deepEqual(await search('made-up'), []);
  assert.deepEqual((await call('list_routines', {})).routines, []);
  const invalid = await client.callTool({ name: 'save_preset', arguments: { preset_id: 'made-up' } });
  assert.equal(invalid.isError, true);
  assert.deepEqual(journal.sync({ cursor: 0, changes: [] }).changes, []);
  const args = { preset_id: 'nippard-push-b', scheduled_for: date, request_id: 'push-today' };
  const saved = await call('save_preset', args);
  assert.deepEqual(await call('save_preset', args), saved);
  assert.deepEqual(saved.data.exercises[0].sets.map(s => s.reps), [8, 5, 15]);
  const log = await call('get_log', { date });
  assert.deepEqual(log.planned, [saved]);
  assert.deepEqual(log.workouts, []);
  const finished = await call('log_workout', { name: saved.data.name, unit: 'kg', routine_id: saved.id, at,
    exercises: [{ name: saved.data.exercises[0].name, sets: [{ reps: 8, weight: 45 }] }] });
  assert.equal(finished.data.sourceURL, saved.data.sourceURL);
  assert.deepEqual((await call('get_log', { date })).planned, []);
});

test('Calendar schedules starters, creator presets and saved routines independently by local day', async t => {
  const { call, client } = await connect(t);
  const next = '2027-01-02';
  const { starters } = await call('list_presets', { query: 'Pull' });
  assert.deepEqual(starters.map(p => p.name), ['Pull']);
  const preset_id = starters[0].preset_id;
  const pull = await call('save_preset', { preset_id, scheduled_for: next });
  const both = await call('save_preset', { preset_id, scheduled_for: date });
  assert.equal(both.id, pull.id);
  assert.deepEqual(both.data.scheduledDays, [date, next]);
  const args = { preset_id: 'bumstead-push', scheduled_for: date };
  const push = await call('save_preset', args);
  assert.deepEqual(await call('save_preset', args), push);
  assert.equal((await call('list_routines', {})).routines.length, 2);
  const before = await call('get_log', { date });
  assert.equal(before.planned.length, 2);
  assert.deepEqual(before.workouts, []);
  await call('log_workout', { name: push.data.name, routine_id: push.id, exercises, unit: 'kg', at });
  assert.deepEqual((await call('get_log', { date })).planned, [both]);
  const remove = { routine_id: pull.id, date };
  assert.deepEqual(await call('unschedule_workout', remove), pull);
  assert.deepEqual(await call('unschedule_workout', remove), pull);
  const after = await call('get_log', { date });
  assert.deepEqual(after.planned, []);
  assert.equal(after.workouts.length, 1);
  assert.deepEqual((await call('get_log', { date: next })).planned, [pull]);
  assert.deepEqual(await call('schedule_workout', remove), both);
  const invalid = await client.callTool({ name: 'unschedule_workout', arguments: { ...remove, date: '2027-02-29' } });
  assert.equal(invalid.isError, true);
  assert.deepEqual((await call('get_log', { date })).planned, [both]);
});

test('planning a preset leaves personalized weights and notes intact', async t => {
  const { call, journal } = await connect(t);
  const preset_id = 'starter-legs';
  const custom = await call('save_preset', { preset_id });
  custom.data.exercises[0].sets[0].kg = 65;
  custom.data.notes = 'My leg day';
  journal.save(custom);
  const preset = await call('save_preset', { preset_id, scheduled_for: date });
  assert.notEqual(preset.id, custom.id);
  assert.equal(preset.data.exercises[0].sets[0].kg, 0);
  assert.deepEqual(journal.get(custom.id), custom);
  const saved = await call('schedule_workout', { routine_id: custom.id, date });
  assert.deepEqual(saved.data, { ...custom.data, scheduledDays: [date] });
});

test('custom exercise demos survive a partial log and reject invalid video IDs and times', async t => {
  const { call, client, journal } = await connect(t);
  const youtube = { id: 'DXL18E7QRbk', start: 184, end: 215 };
  const row = { name: 'One-arm row', sets: [{ reps: 10, weight: 20 }] };
  const plan = { name: 'Custom pull', unit: 'kg', exercises: [row] };
  for (const change of [{ id: '../bad/path' }, { id: 'https://example.com' }, { start: -1 }, { start: 1.1 },
    { end: 184 }, { end: 170 }, { end: undefined }]) {
    const result = await client.callTool({ name: 'create_routine', arguments: {
      ...plan, exercises: [{ ...row, youtube: { ...youtube, ...change } }]
    } });
    assert.equal(result.isError, true);
  }
  assert.deepEqual(journal.list('routine'), []);
  const saved = await call('create_routine', { ...plan, exercises: [...exercises, { ...row, youtube }] });
  assert.deepEqual(saved.data.exercises[1].youtube, youtube);
  const log = await call('log_workout', { ...plan, routine_id: saved.id });
  assert.equal(log.data.exercises.length, 1);
  assert.deepEqual(log.data.exercises[0].youtube, youtube);
  const other = await call('log_workout', { ...plan, routine_id: saved.id, exercises });
  assert.equal(other.data.exercises[0].youtube, undefined);
});

test('video-derived routine can be retrieved, scheduled and completed without double counting', async t => {
  const { call, journal } = await connect(t);
  const source_url = 'https://www.youtube.com/watch?v=example';
  const args = { name: 'Chest day', exercises, unit: 'lb', source_url, scheduled_for: date, request_id: 'test-001' };
  const routine = await call('create_routine', args);
  assert.deepEqual(await call('create_routine', args), routine);
  assert.equal(routine.data.sourceURL, source_url);
  assert.equal(routine.data.exercises[0].restSeconds, 75);
  assert.ok(Math.abs(routine.data.exercises[0].sets[0].kg - 61.235) < 0.001);
  assert.equal((await call('list_routines', {})).routines.length, 1);
  const next = { routine_id: routine.id, date: '2026-12-29' };
  await call('schedule_workout', next);
  const { cursor } = journal.sync({ cursor: 0, changes: [] });
  await call('schedule_workout', next);
  assert.deepEqual(journal.sync({ cursor, changes: [] }).changes, []);
  assert.equal((await call('get_log', { date: next.date })).planned.length, 1);
  const before = await call('get_log', { date });
  assert.equal(before.planned[0].id, routine.id);
  assert.equal(before.workouts.length, 0);
  await call('log_workout', { name: 'Chest day', routine_id: routine.id, at, exercises, unit: 'lb', duration_minutes: 47 });
  const after = await call('get_log', { date });
  assert.equal(after.planned.length, 0);
  assert.equal(after.workouts[0].data.durationSeconds, 2820);
  assert.equal((await call('get_log', { date: next.date })).planned.length, 1);
});

test('exercise weights apply to routines and workouts with per-set overrides, including zero', async t => {
  const { call, client } = await connect(t);
  const exercises = [
    { name: 'Row', weight: 80, sets: [{ reps: 8 }, { reps: 10, weight: 70 }] },
    { name: 'Chin-up', weight: 10, sets: [{ reps: 6 }, { reps: 5, weight: 0 }] }
  ];
  const routine = await call('create_routine', { name: 'Pull', exercises, unit: 'kg' });
  assert.deepEqual(routine.data.exercises.map(x => x.sets.map(s => s.kg)), [[80, 70], [10, 0]]);
  const args = { name: 'Pull', exercises, unit: 'lb', at, request_id: 'weights' };
  const workout = await call('log_workout', args);
  assert.deepEqual(workout.data.exercises[0].sets.map(s => s.kg), [80 * 0.45359237, 70 * 0.45359237]);
  assert.equal(workout.data.exercises[1].sets[1].kg, 0);
  const expanded = [
    { name: 'Row', sets: [{ reps: 8, weight: 80 }, { reps: 10, weight: 70 }] },
    { name: 'Chin-up', sets: [{ reps: 6, weight: 10 }, { reps: 5, weight: 0 }] }
  ];
  assert.deepEqual(await call('log_workout', { ...args, exercises: expanded }), workout);
  assert.deepEqual((await call('get_log', { date })).workouts, [workout]);
  const bad = await client.callTool({ name: 'log_workout', arguments: {
    name: 'Pull', unit: 'kg', exercises: [{ ...exercises[0], weight: -5 }]
  } });
  assert.equal(bad.isError, true);
});

test('calorie-only logging follows the phone convention for omitted macros', async t => {
  const { call } = await connect(t);
  const result = await call('log_meal', { name: 'Snack', calories: 120, at });
  assert.deepEqual(result.data, { name: 'Snack', calories: 120, protein: 0, carbs: 0, fat: 0 });
  assert.deepEqual((await call('get_log', { date })).totals, { calories: 120, protein: 0, carbs: 0, fat: 0 });
});

test('meals, weight, partial goals and calendar days survive the round trip', async t => {
  const { call } = await connect(t);
  await call('set_goals', { calories: 2300, protein: 135, weekly_workouts: 4 });
  await call('set_goals', { target_weight: 165, unit: 'lb' });
  await call('log_weight', { weight: 170.1, unit: 'lb', at });
  await call('log_meal', { ...meal, request_id: 'photo-7' });
  await call('log_meal', { ...meal, request_id: 'photo-7' });
  await call('log_meal', { ...meal, name: 'Second bowl' });
  const log = await call('get_log', { date });
  assert.equal(log.goals.calories, 2300);
  assert.equal(log.goals.weeklyWorkouts, 4);
  assert.ok(Math.abs(log.goals.targetWeightKg - 74.8427) < 0.001);
  assert.equal(log.meals.length, 2);
  assert.equal(log.totals.calories, 1060);
  assert.equal(log.totals.protein, 64);
  assert.ok(log.meals.every(item => !('estimated' in item.data)));
  assert.ok(Math.abs(log.weights[0].data.kg - 77.1568) < 0.001);
  assert.equal((await call('get_log', { date, time_zone: 'UTC' })).meals.length, 0);
});

test('invalid writes and reused request IDs leave the database intact', async t => {
  const { client, journal, call } = await connect(t);
  await call('log_meal', { ...meal, request_id: 'once' });
  const bad = [
    ['log_meal', { ...meal, request_id: 'once', calories: 3 }],
    ['log_meal', { ...meal, calories: -1 }],
    ['log_meal', { ...meal, at: '2026-02-29' }],
    ['log_weight', { weight: 0, unit: 'kg' }],
    ['log_weight', { weight: 72, unit: 'stones' }],
    ['create_routine', { name: 'Empty', exercises: [] }],
    ['create_routine', { name: 'Unsafe URL', exercises, unit: 'kg', source_url: 'file:///etc/passwd' }],
    ['log_workout', { name: 'No reps', unit: 'kg', exercises: [{ name: 'Row', sets: [{ reps: 0 }] }] }],
    ['set_goals', {}], ['set_goals', { target_weight: 65 }],
    ['get_exercise_history', { exercise: '  ' }],
    ['get_exercise_history', { exercise: 'Squat', limit: 0 }],
    ['get_exercise_history', { exercise: 'Squat', limit: 21 }],
    ['get_log', { time_zone: 'Moon' }],
    ['schedule_workout', { date, routine_id: '6405658d-672d-445f-9e4e-9b9a826438e2' }]
  ];
  for (const [name, args] of bad) {
    const result = await client.callTool({ name, arguments: args });
    assert.equal(result.isError, true, name + ' ' + JSON.stringify(args));
  }
  assert.equal(journal.sync({ cursor: 0, changes: [] }).changes.length, 1);
});


test('Olympia and Nippard splits link to their own filmed workouts in order', async t => {
  const { call } = await connect(t);
  const { splits } = await call('list_presets', {});
  const cycle = id => splits.find(s => s.id === id).days;
  const olympia = cycle('bumstead-olympia');
  const days = olympia.map(id => presets.find(p => p.id === id));
  assert.deepEqual(days.map(p => p?.video ?? 'Rest'), [
    'yFdbirlDYsY','UCnev6usxZk','ttJKjgWG4cQ','Rest','-iRZCS0brC4','tyiDN2-zk7A','69Qyygb1gJw','Rest'
  ]);
  assert.deepEqual(days[0].exercises.map(x => x.name), [
    'Incline Smith bench press','Plate-loaded chest press','Machine chest press','Pec deck','Dip',
    'Rope triceps pushdown','Single-arm cable triceps extension'
  ]);
  assert.deepEqual(cycle('nippard-ppl'), ['nippard-push-a','nippard-pull-a','nippard-legs-a','nippard-push-b','nippard-pull-b','nippard-legs-b','Rest']);
  assert.deepEqual(cycle('nippard-year'), ['nippard-upper','nippard-lower','Rest','Push','Pull','Legs']);
  for (const id of olympia) {
    if (id === 'Rest') continue;
    const p = presets.find(entry => entry.id === id);
    assert.ok(p.loggingDefaults && p.exercises.length >= 3,id);
    assert.ok(p.exercises.every((x,i) => !i || x.start > p.exercises[i-1].start),id);
  }
});

test('latest first, creator-only Olympia videos, category, muscle and split searches', async t => {
  const { call } = await connect(t);
  const all = await call('list_presets', {});
  assert.ok(all.presets.every((p, i) => !i || (p.published ?? '') <= (all.presets[i-1].published ?? '')));
  assert.equal(all.splits.length, 3);
  assert.ok(all.splits.every(s => ['Chris Bumstead','Jeff Nippard'].includes(s.creator)));
  const chris = await call('list_presets', { query: 'CBum' });
  assert.ok(chris.presets.every(x => x.channel === 'Chris Bumstead'));
  assert.equal(chris.presets[0].source_url, 'https://www.youtube.com/watch?v=ZQPVYJc1cpM');
  assert.equal(chris.splits[0].days[3], 'Rest');
  assert.equal(chris.splits[0].days[7], 'Rest');
  assert.deepEqual((await call('list_presets', { query: 'CBum’s split' })).splits, chris.splits);
  assert.deepEqual((await call('list_presets', { query: 'Nippard PPL' })).splits.map(x => x.id), ['nippard-ppl']);
  assert.deepEqual((await call('list_presets', { category: 'cardio' })).splits, []);
  const body = await call('list_presets', { category: 'bodybuilding', query: 'chest' });
  assert.ok(body.presets.length >= 3 && body.presets.every(x => x.category === 'bodybuilding'));
  const core = await call('list_presets', { category: 'abs' });
  assert.deepEqual(core.presets, []);
});

test('timed sets accept seconds and reject mixtures with lift counts or loads', async t => {
  const { call, client } = await connect(t);
  const args = sets => ({name: 'Core', unit: 'kg', exercises: [{name:'Plank', sets}]});
  const log = await call('log_workout', args([{ seconds: 25 }, { seconds: 30 }]));
  assert.deepEqual(log.data.exercises[0].sets.map(s => s.seconds), [25, 30]);
  for (const sets of [[{}], [{seconds:0}], [{seconds:30, reps:4}], [{seconds:30, weight:5}], [{seconds:10},{reps:10}]]) {
    const result = await client.callTool({name:'create_routine',arguments:args(sets)});
    assert.equal(result.isError,true);
  }
});

test('exercise history groups completed sets by session in date order and keeps the all-time best', async t => {
  const { journal, call } = await connect(t);
  await call('create_routine', { name: 'Planned', unit: 'kg', exercises });
  await call('log_workout', { name: 'Push', at, unit: 'lb', exercises: [
    ...exercises, { name: 'BENCH PRESS', sets: [{ reps: 9, weight: 145 }] },
    { name: 'Pull-up', sets: [{ reps: 8 }, { reps: 10 }] },
    { name: 'Plank', sets: [{ seconds: 45 }] }
  ] });
  await call('log_workout', { name: 'Upper', at: '2026-12-20T12:00:00Z', unit: 'kg',
    exercises: [{ name: 'bench press', sets: [{ reps: 5, weight: 80 }] }] });
  const before = journal.sync({ cursor: 0, changes: [] });
  const history = (exercise, limit) => call('get_exercise_history', { exercise, limit });
  const bench = await history('  Bench PRESS ', 1);
  assert.equal(bench.total_sessions, 2);
  assert.deepEqual(bench.best, { kg: 80, reps: 5 });
  assert.equal(bench.sessions.length, 1);
  assert.equal(bench.sessions[0].workout, 'Push');
  assert.equal(bench.sessions[0].at, Date.parse(at) / 1000);
  assert.equal(bench.sessions[0].sets.length, 3);
  assert.deepEqual(bench.sessions[0].top, { kg: 145 * 0.45359237, reps: 9 });
  assert.deepEqual((await history('Pull-up')).best, { kg: 0, reps: 10 });
  const plank = await history('Plank');
  assert.equal(plank.best, null);
  assert.equal(plank.sessions[0].sets[0].seconds, 45);
  assert.deepEqual((await history('Bench')).sessions, []);
  assert.deepEqual(journal.sync({ cursor: 0, changes: [] }), before);
});
