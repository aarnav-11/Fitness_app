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
const day = d => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000;
const nameKey = name => name.trim().toLowerCase();

export function suggestedWorkout(workouts, routines, planned, now) {
  if (planned.length) return planned.length === 1 ? planned[0] : null;
  const minute = d => d.getHours() * 60 + d.getMinutes();
  const today = day(now), first = new Map();
  for (const entry of workouts) {
    const date = new Date(entry.at * 1000), key = day(date);
    if (date > now || key < today - 28) continue;
    if (key === today) return null;
    if (!first.has(key) || entry.at < first.get(key).at) first.set(key, entry);
  }
  if (first.size < 3) return null;
  const days = [...first.keys()].sort((a, b) => b - a);
  const elapsed = today - days[0];
  if (elapsed > 7) return null;
  const sessions = days.map(d => first.get(d));
  const keys = sessions.map(({ data }) => data.routineID ? 'id:' + data.routineID : 'name:' + nameKey(data.name));
  const weekdays = days.map((d, i) => i).filter(i => (today - days[i]) % 7 === 0);
  let rotation;
  for (let size = 2; size <= 7 && size * 2 <= keys.length; size++) {
    const cycle = keys.slice(0, size);
    if (new Set(cycle).size < 2 || !cycle.every((key, i) => key === keys[size + i])) continue;
    if (elapsed < days[size - 1] - days[size]) return null;
    rotation = size;
    break;
  }
  const index = rotation ? rotation - 1 : weekdays[0];
  if (index === undefined || (!rotation && keys[index] === 'name:workout')) return null;
  const next = sessions[index];
  const weekly = weekdays.filter(i => keys[i] === keys[index]).map(i => sessions[i]);
  const timedSessions = weekly.length < 3 && rotation ? sessions : weekly;
  const times = timedSessions.map(s => minute(new Date(s.at * 1000))).sort((a, b) => a - b);
  const mid = Math.floor(times.length / 2);
  const usual = Math.floor((times[mid] + times[Math.floor((times.length - 1) / 2)]) / 2);
  if (Math.abs(minute(now) - usual) > 90 || times.filter(t => Math.abs(t - usual) <= 90).length < 3) return null;
  return routines.find(r => r.id === next.data.routineID) ?? next;
}

function frequentChoices(samples) {
  const groups = new Map();
  for (const { name, at, value } of samples) {
    const key = nameKey(name);
    if (!groups.has(key)) groups.set(key, { key, at, value, days: new Set() });
    const item = groups.get(key);
    item.days.add(day(new Date(at * 1000)));
    if (at > item.at) Object.assign(item, { at, value });
  }
  return [...groups.values()].filter(item => item.days.size >= 2)
    .sort((a, b) => b.days.size - a.days.size || b.at - a.at || a.key.localeCompare(b.key))
    .slice(0, 3).map(item => item.value);
}

export function mealSlot(date) {
  const hour = date.getHours();
  if (hour >= 5 && hour < 11) return 'breakfast';
  if (hour >= 11 && hour < 16) return 'lunch';
  if (hour >= 16 && hour < 23) return 'dinner';
}

export function suggestedMeals(meals, date) {
  const slot = mealSlot(date), today = day(date);
  if (!slot) return [];
  const logged = new Set(), samples = [];
  for (const entry of meals) {
    const time = new Date(entry.at * 1000), age = today - day(time);
    if (age < 0 || age > 28 || mealSlot(time) !== slot) continue;
    if (age === 0) logged.add(nameKey(entry.data.name));
    else samples.push({ name: entry.data.name, at: entry.at, value: entry });
  }
  return frequentChoices(samples.filter(item => !logged.has(nameKey(item.name))));
}

export function suggestedExercises(workouts, selected, now) {
  const keys = selected.map(nameKey), samples = [];
  for (const { at, data } of workouts) {
    const time = new Date(at * 1000);
    if (time > now || day(now) - day(time) >= 28) continue;
    data.exercises.forEach(({ name }, i, moves) => {
      const previous = i ? nameKey(moves[i - 1].name) : undefined;
      if (previous === keys.at(-1) && !keys.includes(nameKey(name))) samples.push({ name, at, value: name });
    });
  }
  return frequentChoices(samples);
}
