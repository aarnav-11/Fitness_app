import { test } from 'node:test';
import assert from 'node:assert/strict';
import { macroPills } from '../preview/pills.js';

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
