import { test } from 'node:test';
import assert from 'node:assert/strict';
import { suggestedExercises, suggestedMeals, suggestedWorkout } from '../preview/history.js';
import { suggestedFace, suggestedSplit } from '../preview/presets.js';
import splits from '../preview/splits.json' with { type: 'json' };
import workouts from '../preview/creators.json' with { type: 'json' };
import face from '../preview/face.json' with { type: 'json' };

test('setup only suggests playable weeks with the requested number of workouts', () => {
  for (let count = 2; count <= 6; count++) {
    const split = suggestedSplit(splits, workouts, count);
    assert.equal(split.days.length, 7);
    assert.equal(split.days.filter(day => day !== 'Rest').length, count);
    assert.equal(suggestedSplit(splits, [], count), undefined);
  }
  for (const count of [undefined, 1, 7, 21]) assert.equal(suggestedSplit(splits, workouts, count), undefined);
});

test('the selected Face area overrides local time and every suggested move is playable', () => {
  assert.equal(suggestedFace(face, 'All', 7).name, 'Morning massage');
  assert.equal(suggestedFace(face, 'All', 12).name, 'Jaw & cheeks');
  assert.equal(suggestedFace(face, 'All', 17).name, 'Evening reset');
  assert.equal(suggestedFace(face, 'Jaw', 18).name, 'Jaw & cheeks');
  for (const area of new Set(face.exercises.map(move => move.area))) {
    const plan = suggestedFace(face, area, 8);
    assert.deepEqual(plan, suggestedFace(face, area, 19));
    const moves = plan.moves.map(name => face.exercises.find(x => x.name === name));
    assert.ok(moves.every(move => move.youtube.end > move.youtube.start));
    assert.ok(moves.some(move => move.area === area));
  }
});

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

test('recurring weekday sessions use their own time when there is no repeating split', () => {
  const mondays = [2, 9, 16].map(d => session(d, 'Swim', null, 7));
  const other = [session(4, 'Push'), session(13, 'Yoga'), session(19, 'Pull')];
  const history = [...mondays, ...other];
  const suggest = (time, source = history) => suggestedWorkout(source, [], [], time);
  assert.equal(suggest(date(23, 7)), mondays.at(-1));
  assert.equal(suggest(date(23, 18)), null);
  assert.equal(suggest(date(24, 7)), null);
  assert.equal(suggest(date(23, 7), [...mondays.slice(0, 2), ...other]), null);
  assert.equal(suggest(date(23, 7), [...history, session(23, 'Swim', null, 6)]), null);
  assert.equal(suggest(date(23), [2, 9, 16].map(d => session(d, 'Workout'))), null);
});

test('exercise choices learn starts and transitions, excluding already selected moves', () => {
  const workout = (d, ...names) => ({ at: date(d) / 1000, data: { exercises: names.map(name => ({ name })) } });
  const history = [workout(2, 'Bench', 'Row', 'Curl'), workout(5, 'bench', 'ROW', 'Curl'),
    workout(8, 'Bench', 'Fly'), workout(8, 'Bench', 'Fly'), workout(11, 'Bench', 'Fly')];
  const picks = names => suggestedExercises(history, names, date(10));
  assert.deepEqual(picks([]), ['Bench']);
  assert.deepEqual(picks([' BENCH ']), ['ROW']);
  assert.deepEqual(picks(['Bench', 'Row']), ['Curl']);
  assert.deepEqual(picks(['row', 'Bench']), []);
  assert.deepEqual(picks(['Squat']), []);
});

test('a split can alternate between morning and evening training', () => {
  const mornings = [2, 9, 16].map(d => session(d, 'Push', null, 7));
  const evenings = [5, 12, 19].map(d => session(d, 'Pull', null, 18));
  const history = [...mornings, ...evenings];
  assert.equal(suggestedWorkout(history, [], [], date(23, 7)), mornings.at(-1));
  assert.equal(suggestedWorkout(history, [], [], date(23, 12)), null);
  history.push(session(23, 'Push', null, 7));
  assert.equal(suggestedWorkout(history, [], [], date(26)), evenings.at(-1));
});

test('meal choices use distinct days in the chosen window and the latest matching portion', () => {
  const meal = (d, name, hour = 12, calories = 200) => ({ at: date(d, hour) / 1000, data: { name, calories } });
  const latest = meal(6, 'Rice', 12, 425);
  const history = [latest, meal(4, ' rice '), meal(5, 'Rice'), meal(7, 'Soup'), meal(8, 'Soup'),
    meal(8, 'Tea'), meal(8, 'Tea'), meal(-21, 'Tea'), meal(12, 'Tea'), meal(8, 'Oats', 8), meal(9, 'Oats', 9)];
  const picks = hour => suggestedMeals(history, date(10, hour));
  assert.deepEqual(picks(13), [latest, history[4]]);
  assert.deepEqual(picks(9), [history[10]]);
  assert.deepEqual(picks(2), []);
  history.push(meal(10, 'RICE'));
  assert.deepEqual(picks(13), [history[4]]);
});
