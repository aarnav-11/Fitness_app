import { DatabaseSync } from 'node:sqlite';
import { randomUUID } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import { z } from 'zod';
import face from '../preview/face.json' with { type: 'json' };

export const name = z.string().trim().min(1).max(120);
export const notes = z.string().max(2000).optional();
export const sourceURL = z.url({ protocol: /^https$/ }).max(2048).optional();
export const youtube = z.strictObject({
  id: z.string().regex(/^[A-Za-z0-9_-]{11}$/), start: z.int().nonnegative(), end: z.int().positive()
}).refine(clip => clip.end > clip.start, 'The video must end after it starts.').optional();
export const reps = z.int().min(1).max(9999);
export const rest = z.int().min(0).max(3600);
export const calories = z.number().min(0).max(100000);
export const grams = z.number().min(0).max(10000);
export const weeklyWorkouts = z.int().min(1).max(21);
const kg = z.number().min(0).max(5000);
const bodyWeight = kg.positive();
const meal = z.strictObject({ name, calories, protein: grams, carbs: grams, fat: grams, estimated: z.boolean().optional() })
  .transform(({ estimated, ...nutrition }) => nutrition);
export const faceRoutine = z.strictObject({
  name, moves: z.array(z.enum(face.exercises.map(move => move.name))).min(1).max(50)
    .refine(moves => new Set(moves).size === moves.length, 'Select each exercise once.')
});
const exercise = z.strictObject({
  name, notes, restSeconds: rest, youtube,
  sets: z.array(z.union([
    z.strictObject({ reps, kg }),
    z.strictObject({ reps: z.literal(0), kg: z.literal(0), seconds: reps })
  ])).min(1).max(50).refine(sets => sets.every(s => !!s.seconds === !!sets[0].seconds), 'Use one set type per exercise.')
});
const training = {
  name, creator: name.optional(), notes, sourceURL,
  exercises: z.array(exercise).min(1).max(50)
};
const routine = z.strictObject({ ...training, scheduledDays: z.array(z.iso.date()).max(1000) });
const workout = z.strictObject({
  ...training, routineID: z.uuid().optional(), durationSeconds: z.int().min(0).max(604800)
});
const goals = z.strictObject({
  weeklyWorkouts: weeklyWorkouts.optional(), targetWeightKg: bodyWeight.optional(),
  calories: calories.positive().optional(), protein: grams.positive().optional(),
  carbs: grams.positive().optional(), fat: grams.positive().optional()
});
const meta = { id: z.uuid(), at: z.number().min(0).max(253402300799) };
export const entry = z.discriminatedUnion('kind', [
  z.strictObject({ ...meta, kind: z.literal('routine'), data: routine }),
  z.strictObject({ ...meta, kind: z.literal('workout'), data: workout }),
  z.strictObject({ ...meta, kind: z.literal('faceRoutine'), data: faceRoutine }),
  z.strictObject({ ...meta, kind: z.literal('face'), data: faceRoutine.optional() }),
  z.strictObject({ ...meta, kind: z.literal('meal'), data: meal }),
  z.strictObject({ ...meta, kind: z.literal('weight'), data: z.strictObject({ kg: bodyWeight }) }),
  z.strictObject({ ...meta, id: z.literal('goals'), kind: z.literal('goals'), data: goals }),
  z.strictObject({ ...meta, kind: z.literal('deleted') })
]);
export const syncInput = z.strictObject({
  accountEmail: z.string().trim().toLowerCase().max(254).pipe(z.email()).optional(),
  databaseID: z.uuid().optional(), cursor: z.int().nonnegative(),
  changes: z.array(entry).max(500).refine(rows => new Set(rows.map(row => row.id)).size === rows.length,
    'Send each entry once.')
});

export class JournalError extends Error {}
export class AccountMismatch extends JournalError {}

// Normalize older meals on read so a retry without the retired flag is still the same entry.
function readEntry(row) {
  const value = JSON.parse(row.json);
  if (value.kind === 'meal') delete value.data.estimated;
  return value;
}

export class Journal {
  constructor(path) {
    this.db = new DatabaseSync(path);
    this.db.exec(`
      PRAGMA busy_timeout = 5000;
      PRAGMA journal_mode = WAL;
      CREATE TABLE IF NOT EXISTS journal (singleton INTEGER PRIMARY KEY, id TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS account (singleton INTEGER PRIMARY KEY CHECK(singleton = 1), email TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS entries (
        seq INTEGER PRIMARY KEY AUTOINCREMENT, id TEXT UNIQUE NOT NULL, kind TEXT NOT NULL, json TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS requests (key TEXT PRIMARY KEY, fingerprint TEXT NOT NULL, entryID TEXT NOT NULL);
    `);
    this.db.prepare('INSERT OR IGNORE INTO journal VALUES (1, ?)').run(randomUUID());
    this.databaseID = this.db.prepare('SELECT id FROM journal').get().id;
  }

  close() { this.db.close(); }

  transaction(fn) {
    this.db.exec('BEGIN IMMEDIATE');
    try {
      const result = fn();
      this.db.exec('COMMIT');
      return result;
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    }
  }

  get(id) {
    const row = this.db.prepare('SELECT json FROM entries WHERE id = ?').get(id);
    return row && readEntry(row);
  }

  list(kind) {
    return this.db.prepare('SELECT json FROM entries WHERE kind = ? ORDER BY seq DESC').all(kind)
      .map(readEntry);
  }

  save(value) {
    const row = entry.parse(value);
    const json = JSON.stringify(row);
    this.db.prepare('INSERT OR REPLACE INTO entries (id, kind, json) VALUES (?, ?, ?)')
      .run(row.id, row.kind, json);
    return JSON.parse(json);
  }

  // Both transports can write to the same file. Reserve the request and save in one transaction.
  write(key, fingerprint, build) {
    return this.transaction(() => {
      if (key) {
        const existing = this.db.prepare('SELECT * FROM requests WHERE key = ?').get(key);
        if (existing) {
          if (existing.fingerprint !== fingerprint) throw new JournalError('Request ID already used for different input.');
          const original = this.get(existing.entryID);
          if (original.kind === 'deleted') throw new JournalError('This entry has since been deleted.');
          return original;
        }
      }
      // Repeating an existing plan must not advance the cursor and conflict with a phone edit.
      const value = build();
      const row = isDeepStrictEqual(value, this.get(value.id)) ? value : this.save(value);
      if (key) this.db.prepare('INSERT INTO requests VALUES (?, ?, ?)').run(key, fingerprint, row.id);
      return row;
    });
  }

  sync({ databaseID, cursor, changes, accountEmail }) {
    if (databaseID && this.databaseID !== databaseID) throw new JournalError('This is a different database.');
    return this.transaction(() => {
      const latest = this.db.prepare('SELECT COALESCE(MAX(seq), 0) AS cursor FROM entries').get().cursor;
      if (cursor > latest) throw new JournalError('Sync cursor is ahead of the server.');
      const owner = this.db.prepare('SELECT email FROM account WHERE singleton = 1').get();
      if (accountEmail && owner && owner.email !== accountEmail) {
        throw new AccountMismatch('This journal is linked to another email.');
      }
      if (accountEmail && !owner) this.db.prepare('INSERT INTO account VALUES (1, ?)').run(accountEmail);
      const conflicts = [];
      const lookup = this.db.prepare('SELECT seq, json FROM entries WHERE id = ?');
      for (const change of changes) {
        const previous = lookup.get(change.id);
        if (previous && isDeepStrictEqual(readEntry(previous), change)) continue;
        if (previous && previous.seq > cursor) {
          conflicts.push(change.id);
          continue;
        }
        this.save(change);
      }
      // Keep only the most recent version of each entry, including deletion markers.
      const rows = this.db.prepare('SELECT seq, json FROM entries WHERE seq > ? ORDER BY seq').all(cursor);
      return {
        accountEmail: owner?.email ?? accountEmail,
        databaseID: this.databaseID, cursor: rows.at(-1)?.seq ?? cursor,
        changes: rows.map(readEntry), conflicts
      };
    });
  }
}
