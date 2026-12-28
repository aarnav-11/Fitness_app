import { test } from 'node:test';
import assert from 'node:assert/strict';
import { macroPills, palettes, readDesign, shapes } from '../preview/pills.js';

test('pill outlines show each completed activity independently without requiring meals', () => {
  for (const face of [true, false]) {
    for (const workout of [true, false]) {
      const svg = macroPills(null, {}, workout, face);
      assert.ok(svg.includes('stroke="var(--face)" opacity="' + (face ? 1 : 0.18) + '"'));
      assert.ok(svg.includes('stroke="var(--workout)" opacity="' + (workout ? 1 : 0.18) + '"'));
      assert.ok(!svg.includes('var(--protein)'));
    }
  }
});

test('macro progress is proportional on the calendar and the full-size pills', () => {
  for (const large of [false, true]) {
    const svg = macroPills({ protein: 60, carbs: 260, fat: 30 }, { protein: 150, carbs: 250 }, false, true, large);
    assert.ok(svg.includes(large ? 'viewBox="0 0 312 160"' : 'viewBox="0 0 236 160"'));
    assert.deepEqual(Array.from(svg.matchAll(/stroke-dasharray="([^"]+)"/g), m => m[1]), ['0.4 1', '1 1']);
    assert.match(svg, /var\(--fat\)/);
    assert.doesNotMatch(svg, /NaN|Infinity/);
  }
});

test('gallery choices persist independently, with Setline pills as the fallback', () => {
  const original = {shape:'Pills',colors:['#D3FA72','#B6A1FF','#FFA778','#FF8BBF','#65D7FF']};
  const custom = ['#123456',...palettes.Mono.slice(1)];
  for (const shape of shapes) {
    for (const colors of [...Object.values(palettes), custom]) {
      assert.deepEqual(readDesign([shape,...colors].join('|')), {shape,colors});
    }
  }
  assert.deepEqual(palettes.Fitness.slice(0,3), ['#FA114F','#A6FF00','#00FFF6']);
  for (const value of [null, 'Cube', 'unknown|' + custom.join('|'), 'Dots|red|' + custom.slice(1).join('|')]) {
    assert.deepEqual(readDesign(value), original);
  }
  readDesign(null).colors[0] = '#111111';
  assert.deepEqual(readDesign(null), original);
});

test('each design handles activity-only days, unset goals, partial and completed meals at both sizes', () => {
  const goals = {protein: 100, carbs: 200, fat: 50};
  const ids = new Set();
  for (const shape of shapes) {
    for (const large of [false,true]) {
      const draw = (sum, target = goals) => macroPills(sum,target,true,false,large,shape);
      const empty = draw(null);
      assert.match(empty, /stroke="var\(--face\)" opacity="0.18"/);
      assert.match(empty, /stroke="var\(--workout\)" opacity="1"/);
      assert.doesNotMatch(empty, /var\(--protein\)/);
      for (const svg of [draw(goals,{}),draw({protein:35,carbs:234,fat:15}),draw(goals)]) {
        assert.ok(svg.includes(`data-shape="${shape}"`));
        for (const key of ['protein','carbs','fat','face','workout']) assert.ok(svg.includes(`var(--${key})`));
        assert.doesNotMatch(svg, /NaN|Infinity|undefined/);
        for (const [,id] of svg.matchAll(/clipPath id="([^"]+)"/g)) {
          assert.ok(!ids.has(id));
          assert.ok(svg.includes(`url(#${id})`));
          ids.add(id);
        }
      }
    }
  }
});
