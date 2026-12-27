// Input is newest first. A workout can contain several blocks of the same movement.
export function exerciseHistory(workouts, exercise) {
  const target = exercise?.trim().toLowerCase();
  const records = new Map();
  for (const { at, data } of workouts) {
    const sessions = new Map();
    for (const { name, sets } of data.exercises) {
      const key = name.trim().toLowerCase();
      if (target && key !== target) continue;
      if (!records.has(key)) records.set(key, { name, best: null, sessions: [] });
      const record = records.get(key);
      if (!sessions.has(key)) {
        const session = { at, workout: data.name, sets: [], top: null };
        sessions.set(key, session);
        record.sessions.push(session);
      }
      const session = sessions.get(key);
      for (const set of sets) {
        session.sets.push(set);
        if (set.seconds != null) continue;
        session.top = better(session.top, set);
        record.best = better(record.best, set);
      }
    }
  }
  return [...records.values()];
}

function better(a, b) {
  return !a || b.kg > a.kg || (b.kg === a.kg && b.reps > a.reps) ? b : a;
}
