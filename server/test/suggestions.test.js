import { test } from 'node:test';
import assert from 'node:assert/strict';
import { suggestedWorkout } from '../preview/history.js';

const date = (day, hour = 18, minute = 0) => new Date(2026, 2, day, hour, minute);
const session = (day, name, routineID, hour) => ({ at: date(day, hour) / 1000, data: { name, routineID } });
const split = [session(5, 'Push'), session(6, 'Pull'), session(7, ' push '), session(8, 'Pull')];

test('the next session follows the split only around the usual time', () => {
  const suggest = now => suggestedWorkout(split, [], [], now);
  assert.equal(suggest(date(9, 16, 29)), null);
  assert.equal(suggest(date(9, 16, 30)), split[2]);
  assert.equal(suggest(date(9, 19, 30)), split[2]);
  assert.equal(suggest(date(9, 19, 31)), null);
  assert.equal(suggest(date(16)), null);
  const trained = [session(9, 'Push'), ...split];
  assert.equal(suggestedWorkout(trained, [], [], date(9, 19)), null);
  assert.equal(suggestedWorkout(trained, [], [], date(10)), split[3]);
});

test('a three-day split respects rest gaps and opens the current saved routine', () => {
  const history = [session(1, 'Upper', 'a'), session(2, 'Pull'), session(3, 'Legs'),
    session(5, 'Push', 'a'), session(6, 'Pull'), session(7, 'Legs')];
  const saved = { id: 'a', data: { name: 'Push B' } };
  assert.equal(suggestedWorkout(history, [saved], [], date(8)), null);
  assert.equal(suggestedWorkout(history, [saved], [], date(9)), saved);
  assert.equal(suggestedWorkout(history, [], [], date(9)), history[3]);
});

test('explicit plans take precedence and uneven training does not invent a split', () => {
  const plan = { id: 'a', data: { name: 'Legs' } };
  assert.equal(suggestedWorkout(split, [], [plan], date(9)), plan);
  assert.equal(suggestedWorkout(split, [], [plan, { id: 'b' }], date(9)), null);
  const incomplete = split.slice(0, 3);
  for (const extra of [[], [session(7, 'Pull', null, 20)], [session(8, 'Legs')], [session(10, 'Pull')]]) {
    assert.equal(suggestedWorkout([...incomplete, ...extra], [], [], date(9)), null);
  }
});
