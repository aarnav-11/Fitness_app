export function muscleTargets(names, rules) {
  const primary = new Set(), support = new Set();
  for (const name of names) {
    const key = ' ' + name.toLowerCase().replace(/[^a-z0-9]+/g, ' ');
    const rule = rules.find(r => r.words.some(w => key.includes(' ' + w)));
    if (!rule) continue;
    for (const group of rule.primary) primary.add(group);
    for (const group of rule.support) support.add(group);
  }
  return { primary: [...primary], support: [...support].filter(group => !primary.has(group)) };
}

function creatorQuery(query) {
  return query.trim().toLowerCase().replace(/['’]s\b/g, '').replace('terenician','tennyson').replace('trent twins','tren twins');
}

export function matchesSplit(split, query, workouts = []) {
  const alias = split.creator === 'Chris Bumstead' ? 'cbum' : '';
  const text = [split.creator, split.published, alias, split.title, split.id, ...workouts, 'training splits'].join(' ').toLowerCase();
  return creatorQuery(query).split(/\s+/).every(word => text.includes(word));
}

export function matchesPreset(preset, query, targets = []) {
  const alias = preset.creator === 'Chris Bumstead' ? 'CBum' : '';
  const text = [preset.creator, alias, preset.collection, preset.title, preset.category, preset.id, 'day workout', ...targets,
    ...preset.exercises.map(x => x.name)].join(' ').toLowerCase().replaceAll('-', ' ');
  const words = creatorQuery(query).split(/[\s-]+/);
  return words.every(word => {
    if (word === 'unc') return preset.collection === 'Diamond Gym';
    if (word === 'a' || word === 'b') return preset.title.toLowerCase().endsWith(' ' + word);
    if (alias && ['push', 'pull', 'legs'].includes(word) && !words.includes('up')) return preset.id === 'bumstead-' + word;
    return text.includes(word);
  });
}

export function presetTraining(preset) {
  return {
    name: preset.creator + ' · ' + preset.title, notes: preset.notes,
    sourceURL: preset.source ?? 'https://www.youtube.com/watch?v=' + preset.video,
    scheduledDays: [],
    exercises: preset.exercises.map(x => ({
      name: x.name, notes: x.notes, restSeconds: x.restSeconds,
      sets: x.seconds ? x.seconds.map(seconds => ({ kg: 0, reps: 0, seconds })) : x.reps.map(reps => ({ kg: 0, reps }))
    }))
  };
}
