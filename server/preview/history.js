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

// Count calendar days, including across daylight saving changes.
export function suggestedWorkout(workouts, routines, planned, now) {
  if (planned.length) return planned.length === 1 ? planned[0] : null;
  const day = d => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000;
  const minute = d => d.getHours() * 60 + d.getMinutes();
  const today = day(now), first = new Map();
  for (const entry of workouts) {
    const date = new Date(entry.at * 1000), key = day(date);
    if (date > now || key < today - 28) continue;
    if (key === today) return null;
    if (!first.has(key) || entry.at < first.get(key).at) first.set(key, entry);
  }
  if (first.size < 4) return null;
  const days = [...first.keys()].sort((a, b) => b - a);
  const sessions = days.map(d => first.get(d));
  const times = sessions.map(s => minute(new Date(s.at * 1000))).sort((a, b) => a - b);
  const mid = Math.floor(times.length / 2);
  const usual = Math.floor((times[mid] + times[Math.floor((times.length - 1) / 2)]) / 2);
  if (Math.abs(minute(now) - usual) > 90 || times.filter(t => Math.abs(t - usual) <= 90).length < 3) return null;

  const keys = sessions.map(({ data }) => data.routineID ? 'id:' + data.routineID : 'name:' + data.name.trim().toLowerCase());
  for (let size = 2; size <= 7 && size * 2 <= keys.length; size++) {
    const cycle = keys.slice(0, size);
    if (new Set(cycle).size < 2 || !cycle.every((key, i) => key === keys[size + i])) continue;
    const elapsed = today - days[0];
    if (elapsed < days[size - 1] - days[size] || elapsed > 7) return null;
    const next = sessions[size - 1];
    return routines.find(r => r.id === next.data.routineID) ?? next;
  }
  return null;
}
