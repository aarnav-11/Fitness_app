export const macros = ['protein', 'carbs', 'fat'];

export function macroPills(sum, goals, workout, face, large = false) {
  const width = large ? 312 : 236;
  const mid = width / 2, left = 80, right = width - 80;
  const half = (key, done, side) => {
    const x = mid + side * (large ? 6 : 8);
    const center = side === 1 ? right : left;
    const d = `M${x} 6 H${center} A74 74 0 0 ${side === 1 ? 1 : 0} ${center} 154 H${x}`;
    return `<path d="${d}" stroke="var(--${key})" opacity="${done ? 1 : 0.18}"/>`;
  };
  const tracks = sum ? macros.map((key, i) => {
    const r = large ? 61 - 15 * i : 57 - 18 * i;
    const d = `M${mid} ${80-r} H${right} a${r} ${r} 0 0 1 0 ${2*r} H${left} a${r} ${r} 0 0 1 0 -${2*r} Z`;
    const fraction = goals[key] ? Math.min(1, (sum[key] || 0) / goals[key]) : 0;
    return `<g stroke="var(--${key})"><path d="${d}" opacity=".15"/>
      ${fraction ? `<path d="${d}" pathLength="1" stroke-dasharray="${fraction} 1"/>` : ''}</g>`;
  }).join('') : '';
  return `<svg class="macro-pills" viewBox="0 0 ${width} 160" fill="none" aria-hidden="true">
    <g stroke-linecap="round" stroke-width="${large ? 5 : 11}">${half('face',face,-1)}${half('workout',workout,1)}</g>
    <g stroke-width="${large ? 10 : 13}">${tracks}</g>
  </svg>`;
}
