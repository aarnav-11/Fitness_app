import { DatabaseSync } from 'node:sqlite';

let db;

export function searchFoods(query, offset = 0) {
  const terms = typeof query === 'string' && query.slice(0, 120).match(/[\p{L}\p{N}]+/gu);
  if (!terms || !Number.isSafeInteger(offset) || offset < 0) return { items: [], more: false };
  db ??= new DatabaseSync(new URL('../Catalog/Foods.db', import.meta.url), { readOnly: true });
  const match = terms.map(term => `"${term}"*`).join(' ');
  const hits = db.prepare(`
    SELECT code, name, unit, calories, protein, carbs, fat, portions
    FROM foods WHERE foods MATCH ? ORDER BY rowid LIMIT 21 OFFSET ?
  `).all(match, offset);
  const items = hits.slice(0, 20).map(food => ({ ...food, portions: JSON.parse(food.portions) }));
  return { items, more: hits.length > 20 };
}
