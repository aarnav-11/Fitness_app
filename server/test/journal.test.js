import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { Journal, syncInput } from '../src/journal.js';

const meal = {
  id: randomUUID(), kind: 'meal', at: 1789948800,
  data: { name: 'Oats', calories: 350, protein: 20, carbs: 48, fat: 9, estimated: true }
};

test('sync merges independent writes, tolerates retries and propagates deletions', () => {
  const db = new Journal(':memory:');
  const phone = db.sync({ cursor: 0, changes: [meal] });
  assert.deepEqual(phone.changes, [meal]);
  const again = db.sync({ cursor: 0, changes: [meal] });
  assert.deepEqual(again, phone);
  const weight = { id: randomUUID(), kind: 'weight', at: meal.at, data: { kg: 78.5 } };
  db.save(weight);
  const edit = { ...meal, data: { ...meal.data, calories: 405 } };
  const merged = db.sync({ cursor: phone.cursor, changes: [edit] });
  assert.deepEqual(merged.changes, [weight, edit]);
  assert.deepEqual(merged.conflicts, []);
  const deleted = { id: meal.id, kind: 'deleted', at: meal.at + 500 };
  db.sync({ cursor: merged.cursor, changes: [deleted] });
  const otherPhone = db.sync({ cursor: merged.cursor, changes: [] });
  assert.deepEqual(otherPhone.changes, [deleted]);
  assert.equal(db.list('meal').length, 0);
  assert.deepEqual(db.sync({ cursor: merged.cursor, changes: [edit] }).conflicts, [meal.id]);
  assert.equal(db.list('meal').length, 0);
  db.close();
});

test('remote changes are never silently lost to stale edits', () => {
  const db = new Journal(':memory:');
  db.save(meal);
  const stale = { ...meal, data: { ...meal.data, calories: 100 } };
  const response = db.sync({ cursor: 0, changes: [stale] });
  assert.deepEqual(response.conflicts, [meal.id]);
  assert.deepEqual(response.changes, [meal]);
  assert.deepEqual(db.list('meal'), [meal]);
  assert.throws(() => db.sync({ cursor: 4000, changes: [] }), /cursor/i);
  assert.throws(() => db.sync({ cursor: 0, databaseID: randomUUID(), changes: [] }), /database/i);
  db.close();
});

test('rejects invalid sync batches before writing', () => {
  const cases = [
    { ...meal, id: 'goals' }, { ...meal, at: -100 },
    { ...meal, data: { ...meal.data, protein: -5 } },
    { ...meal, data: { ...meal.data, calories: null } },
    { ...meal, kind: 'weight' },
    { ...meal, data: { ...meal.data, name: '   ' } }
  ];
  for (const entry of cases) {
    assert.equal(syncInput.safeParse({ cursor: 0, changes: [entry] }).success, false);
  }
  assert.equal(syncInput.safeParse({ cursor: 0, changes: [meal, meal] }).success, false);
  assert.equal(syncInput.safeParse({ cursor: 0, changes: [meal] }).success, true);
});
