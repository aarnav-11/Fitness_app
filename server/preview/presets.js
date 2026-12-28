export const starters = [
  ['Full body',['Leg press',8],['Machine chest press',10],['Chest-supported machine row',10],['Seated leg curl',12],['Lat pulldown',10]],
  ['Push',['Machine chest press',10],['Machine shoulder press',10],['Pec deck',12],['Lateral raise',12],['Rope triceps pushdown',12]],
  ['Pull',['Lat pulldown',10],['Chest-supported machine row',10],['Reverse pec deck',12],['Dumbbell curl',12]],
  ['Legs',['Leg press',10],['Hip thrust',10],['Seated leg curl',12],['Leg extension',12],['Seated calf raise',15]],
  ['Bodyweight',['Bodyweight squat',12],['Push-up',8],['Glute bridge',12],['Prone W pull',10],['Dead bug',10]]
].map(([name,...ex])=>({id:'starter-'+name.toLowerCase().replace(' ','-'),kind:'preset',data:{name,scheduledDays:[],
  notes:'Warm up first. Choose a load or variation that leaves 2–3 good reps in reserve. Use a comfortable range and stop if you feel pain.',
  exercises:ex.map(([name,reps])=>({name,restSeconds:90,sets:Array.from({length:3},()=>({kg:0,reps}))}))}}));

export function suggestedSplit(splits, workouts, weekly) {
  const ready = day => day === 'Rest' || workouts.some(w => w.id === day);
  const published = splits.find(s => s.days.length === 7 &&
    s.days.filter(day => day !== 'Rest').length === weekly && s.days.every(ready));
  if (published) return published;

  const sample = {
    2: 'upper - - lower - - -',
    3: 'push-a - pull-a - legs-a - -',
    4: 'upper lower - upper lower - -',
    5: 'upper lower - push-a pull-a legs-a -'
  }[weekly];
  if (!sample) return;
  const days = sample.split(' ').map(d => d === '-' ? 'Rest' : 'nippard-' + d);
  if (days.every(ready)) return { id:'sample-week', title:weekly+'-day week', creator:'Setline',
    notes:'A sample week using Jeff Nippard’s individual workouts.', days };
}

export function suggestedFace(library, focus, hour) {
  const jaw = library.routines.find(r => r.name === 'Jaw & cheeks');
  if (focus === 'Jaw' && jaw) return jaw;
  const moves = library.exercises.filter(m => m.area === focus).slice(0, 3).map(m => m.name);
  if (moves.length) return { name: focus + ' focus', moves };
  if (hour >= 12 && hour < 17 && jaw) return jaw;
  const name = hour >= 5 && hour < 12 ? 'Morning massage' : 'Evening reset';
  return library.routines.find(r => r.name === name);
}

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
  return query.trim().toLowerCase().replace(/['’]s\b/g, '')
    .replace(/\b(c ?bomb|c bum|sebum)\b/g,'cbum').replace(/\bchess\b/g,'chest');
}

export function matchesSplit(split, query, workouts = []) {
  const alias = split.creator === 'Chris Bumstead' ? 'cbum' : '';
  const text = [split.creator, split.published, alias, split.title, split.id, ...workouts, 'training splits'].join(' ').toLowerCase();
  return creatorQuery(query).split(/\s+/).every(word => text.includes(word));
}

function searchWords(query) {
  const words = creatorQuery(query).replace(/[-\s]+/g, ' ')
    .replace(/\bpecs?\b/g, 'chest').replace(/\bcore\b/g, 'abs')
    .replace(/\b(upper|incline) chest\b/g, 'upperchest')
    .replace(/\b(fat (burn(ing)?|loss)|burn(ing)? (fat|calories)|weight loss|lose (weight|fat)|calorie burn)\b/g, 'cardio')
    .split(/[^a-z0-9]+/).filter(Boolean);
  const ignore = ['i','want','to','my','on','the','for','with','get','how','do','workouts','workout','exercises','activation','activate','focus','focused','target','targeting','build','bigger','grow','strengthen'];
  if (words.at(-1) !== 'a') ignore.push('a');
  const terms = words.filter(w => !ignore.includes(w));
  return terms.length ? terms : words;
}

// Rank by movements actually present.
export function searchPresets(presets, query, rules) {
  const words = searchWords(query);
  if (!words.length) return [];
  const exact = presets.find(p => p.id === query.trim().toLowerCase());
  if (exact) return [{ preset: exact, score: 0 }];
  const results = [];
  for (const preset of presets) {
    const alias = preset.creator === 'Chris Bumstead' ? 'cbum' : '';
    const title = preset.title.toLowerCase();
    const names = preset.exercises.map(x => x.name);
    let movement, score = 0;
    if (words.includes('upperchest')) {
      const chest = preset.exercises.filter(x =>
        (/incline|low-to-high/i.test(x.name) || /incline setup/i.test(x.notes)) && muscleTargets([x.name], rules).primary.includes('Chest'));
      if (!chest.length) continue;
      movement = chest[0].name;
      score = chest.length;
    } else if (words.some(w => title.includes(w) && !['day','a','b'].includes(w))) {
      score = preset.featured ? 2 : 1;
    }
    const text = [preset.creator, alias, title, preset.category, preset.id, 'day workout', ...names,
      ...muscleTargets(names, rules).primary].join(' ').toLowerCase().replaceAll('-', ' ');
    const matches = words.every(word => {
      if (word === 'upperchest') return true;
      if (word === 'a' || word === 'b') return title.endsWith(' ' + word);
      if (alias && ['push', 'pull', 'legs'].includes(word) && !words.includes('up')) return preset.id === 'bumstead-' + word;
      return text.includes(word);
    });
    if (matches) results.push({ preset, score, movement });
  }
  return results.sort((a,b) => b.score - a.score);
}

export function presetTraining(preset) {
  return {
    name: preset.creator + ' · ' + preset.title, notes: preset.notes,
    sourceURL: preset.source ?? 'https://www.youtube.com/watch?v=' + preset.video,
    scheduledDays: [],
    exercises: preset.exercises.map(x => ({
      name: x.name, ...(x.notes != null ? { notes: x.notes } : {}), restSeconds: x.restSeconds,
      sets: x.seconds ? x.seconds.map(seconds => ({ kg: 0, reps: 0, seconds })) : x.reps.map(reps => ({ kg: 0, reps }))
    }))
  };
}
