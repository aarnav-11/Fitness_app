// Standalone loopback demo. No production keys, DB paths or network MCP endpoint.
import express from 'express';
import { randomUUID } from 'node:crypto';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { Journal, syncInput } from './src/journal.js';
import { fitnessServer } from './src/tools.js';
import { searchFoods } from './foods.js';

const port = Number(process.env.PREVIEW_PORT || 4173);
const app = express();
const journal = new Journal(':memory:');
const client = new Client({ name: 'setline-preview', version: '1' });
const [local, remote] = InMemoryTransport.createLinkedPair();
await fitnessServer(journal, Intl.DateTimeFormat().resolvedOptions().timeZone).connect(remote);
await client.connect(local);

function seed() {
  const now = new Date();
  const timestamp = (days, hour = 10) => {
    const d = new Date(now);
    d.setDate(d.getDate() - days);
    d.setHours(hour, 32, 0, 0);
    return Math.min(now, d) / 1000;
  };
  const add = (kind, data, at) => journal.save({ id: kind === 'goals' ? 'goals' : randomUUID(), kind, data, at });
  add('goals', { weeklyWorkouts: 4, targetWeightKg: 76, calories: 2200, protein: 145, carbs: 250, fat: 65 }, timestamp(30));
  for (const [i, kg] of [82.4,82.9,83.1,82.8,83.3,84,83.8,84.2,84.7].entries()) {
    add('weight', { kg }, i ? timestamp(i * 3, 8) : Date.now() / 1000 - 1980);
  }
  add('meal', { name: 'Oats and berries', calories: 430, protein: 16, carbs: 58, fat: 14 }, timestamp(0, 8));
  add('meal', { name: 'Rice bowl with grilled chicken', calories: 625, protein: 45, carbs: 76, fat: 16 }, timestamp(0, 13));
  const menu = [
    ['Yogurt, berries and granola', 480, 32, 61, 12],
    ['Paneer and rice bowl', 680, 38, 78, 24],
    ['Salmon with vegetables', 595, 48, 40, 27],
    ['Banana smoothie', 465, 32, 74, 5]
  ];
  for (let day = 1; day <= 90; day++) {
    const count = [3,4,2,3,0,4,1,4,3,2,4,0,3][day % 13];
    for (let i = 0; i < count; i++) {
      const [name, calories, protein, carbs, fat] = menu[(i + day) % menu.length];
      add('meal', { name, calories, protein, carbs, fat }, timestamp(day, 8 + i * 4));
    }
  }
  const days = [1,2,4,6,8,9,11,13,15,17,19,20,22,23,25,27,29,31,33,34,36,37,39,41,
    43,44,46,48,50,52,54,55,57,59,61,62,64,66,68,70,72,74,75,77,78,80,82,84,86,87];
  for (const [i, day] of days.entries()) {
    const [name, lift, kg, reps] = [['Push','Bench press',45,8],['Legs','Squat',60,6],['Pull','Barbell row',36,10]][i % 3];
    const load = kg - 2.5 * Math.floor(day / 14) + (day > 14 && i % 5 === 0 ? 2.5 : 0);
    add('workout', { name, durationSeconds: 1500, exercises: [
      { name: lift, restSeconds: 90, sets: Array.from({length: 3}, () => ({kg: load, reps})) }
    ] }, timestamp(day));
  }
}
seed();

app.disable('x-powered-by');
app.use((req, res, next) => {
  if (!['localhost:'+port, '127.0.0.1:'+port].includes(req.headers.host)) return res.sendStatus(403);
  res.set({
    'Cache-Control': 'no-store', 'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Cross-Origin-Resource-Policy': 'same-origin', 'X-Content-Type-Options': 'nosniff',
    'Content-Security-Policy': "default-src 'self'; frame-src https://www.youtube-nocookie.com; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'"
  });
  next();
});
app.post('/journal', (req, res, next) => {
  if (req.headers.origin !== 'http://' + req.headers.host || !req.is('application/json')) return res.sendStatus(403);
  next();
}, express.json({ limit: '1mb' }), async (req, res) => {
  const { op, args, changes, cursor } = req.body;
  if (op === 'desktop') {
    return res.json({ command: process.execPath, args: [import.meta.dirname + '/src/index.js', '--stdio'] });
  }
  if (op === 'reset') {
    journal.db.exec('DELETE FROM entries; DELETE FROM requests;');
    seed();
  } else if (op === 'sync') {
    const parsed = syncInput.safeParse({ cursor, changes });
    if (!parsed.success) return res.status(400).json({error: 'Check the names, dates and numbers.'});
    if (journal.sync(parsed.data).conflicts.length) return res.status(409).json({error: 'This entry changed. Refresh and retry.'});
  } else if (op !== 'read') {
    if (!['log_meal','log_weight','log_workout','create_routine','save_preset','schedule_workout','unschedule_workout','set_goals'].includes(op)) {
      return res.sendStatus(400);
    }
    const result = await client.callTool({ name: op, arguments: args });
    if (result.isError) return res.status(400).json({error: 'Check the inputs and try again.'});
  }
  const result = journal.sync({ cursor: 0, changes: [] });
  res.json({ cursor: result.cursor, entries: result.changes.filter(e => e.kind !== 'deleted').reverse() });
});
app.get('/foods', (req, res) => {
  try {
    res.json(searchFoods(req.query.q, Number(req.query.offset || 0)));
  } catch {
    res.sendStatus(503);
  }
});
app.get('/icon.png', (req, res) => res.sendFile('Setline.png', {
  root: import.meta.dirname + '/../Setline/Assets.xcassets/AppIcon.appiconset'
}));
app.use(express.static(import.meta.dirname + '/preview'));
app.listen(port, '127.0.0.1', () => console.log('Setline preview · http://localhost:' + port));
