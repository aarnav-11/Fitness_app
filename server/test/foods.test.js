import { test } from 'node:test';
import assert from 'node:assert/strict';
import { searchFoods } from '../foods.js';

test('food search ranks common foods and matches partial words, brands and Indian dishes', () => {
  assert.equal(searchFoods('  BREA   chicken ').items[0].name, 'Chicken breast, roasted, skinless');
  assert.equal(searchFoods('eggs').items[0].name, 'Egg, hard-boiled');
  assert.equal(searchFoods('chapati').items[0].code, 'ASC096');
  assert.equal(searchFoods('dahi').items[0].name, 'Plain yogurt, whole milk');
  assert.equal(searchFoods('chicken biryani').items[0].name, 'Chicken biryani');
  assert.ok(searchFoods('nutella hazelnut').items.some(item => item.name.includes('Nutella')));
  assert.equal(searchFoods('coca-cola').items[0].unit, 'mL');
  assert.equal(searchFoods('butter').items[0].name, 'Butter, salted');
  assert.equal(searchFoods('maggi').items[0].name, 'Maggi masala 2-minute noodles');
});

test('food search returns bounded pages with complete values per 100 and measured portions', () => {
  const { items, more } = searchFoods('banana');
  assert.equal(items.length, 20);
  assert.equal(more, true);
  const { name, unit, calories, protein, carbs, fat, portions } = items[0];
  assert.deepEqual([name, unit, calories, protein, carbs, fat], ['Banana', 'g', 89, 1.09, 22.84, 0.33]);
  assert.deepEqual(portions[0], {name:'medium', size:118});
  const page = searchFoods('banana', 20).items;
  assert.ok(page.length > 0 && page.every(item => !items.some(first => item.code === first.code)));
  for (const term of ['', '-/()', 'zzmissing" OR *', 'zzzxnonexistent']) {
    assert.deepEqual(searchFoods(term), {items:[], more:false});
  }
});
