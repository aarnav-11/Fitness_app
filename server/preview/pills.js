export const macros = ['protein', 'carbs', 'fat'];
export const tracks = [...macros, 'face', 'workout'];
export const shapes = ['Pills','Circles','Cube','Petals','Tiles','Ticks','Radar','Split','Dots','Columns','Stripes','Dials'];
export const palettes = {
  Setline: ['#D3FA72','#B6A1FF','#FFA778','#FF8BBF','#65D7FF'],
  Mono:    ['#F5F4EF','#B5B5BE','#858792','#C8C8D0','#FFFFFF'],
  Dusk:    ['#FFB783','#BFABFB','#82CFBE','#FF96B4','#94C6FF'],
  Berry:   ['#F299B4','#F5D48D','#9DADF5','#DE9FF9','#81D4D9'],
  Moss:    ['#C5DC96','#85B3C4','#E8C2AB','#D2ACCE','#88D7B7'],
  Sand:    ['#F6DEAD','#D8966E','#C09FB8','#FDAE97','#A1C5DB'],
  Ember:   ['#FF6D29','#FFB589','#FFF1DD','#FF95A3','#BABABA'],
  Fitness: ['#FA114F','#A6FF00','#00FFF6','#FF8BBF','#65D7FF']
};

export function readDesign(value) {
  const [shape,...colors] = (value || '').split('|');
  return shapes.includes(shape) && colors.length === tracks.length && colors.every(c => /^#[0-9a-fA-F]{6}$/.test(c))
    ? {shape,colors} : {shape:'Pills',colors:[...palettes.Setline]};
}

const ink = i => `var(--${tracks[i]})`;
let clipID = 0;
function filled(area, transform, value, i, top, height) {
  const id = 'fill' + ++clipID;
  return `<g transform="${transform}" fill="${ink(i)}"><g opacity=".16">${area}</g>
    <clipPath id="${id}"><rect x="-160" width="320" y="${top+height*(1-value)}" height="${height}"/></clipPath>
    <g clip-path="url(#${id})">${area}</g></g>`;
}

function track(d, value, i, weight) {
  return `<g stroke="${ink(i)}" stroke-width="${weight}"><path d="${d}" opacity=".15"/>
    ${value ? `<path d="${d}" pathLength="1" stroke-dasharray="${value} 1"/>` : ''}</g>`;
}

function diagram(shape, values, width, large) {
  if (shape === 'Radar') {
    const points = levels => [[0,-65],[55,33],[-55,33]].map(([x,y],i) => [80+x*levels[i],96+y*levels[i]]);
    const outer = points([1,1,1]), actual = points(values);
    return `<g stroke-linejoin="round">
      <polygon points="${outer.join(' ')}" fill="#ffffff13" stroke="#ffffff3d" stroke-width="2.6"/>
      ${outer.map((p,i)=>`<path d="M80 96 L${p}" stroke="${ink(i)}" opacity=".45" stroke-width="2"/>`).join('')}
      <polygon points="${actual.join(' ')}" fill="${ink(0)}" fill-opacity=".37" stroke="${ink(0)}" stroke-width="4"/>
      ${actual.map(([x,y],i)=>`<circle cx="${x}" cy="${y}" r="6" fill="${ink(i)}"/>`).join('')}</g>`;
  }
  return values.map((v,i)=>{
    switch (shape) {
      case 'Pills':
      case 'Circles': {
        const r = large ? 61 - 15*i : 57 - 18*i;
        const d = `M${width/2} ${80-r} H${width-80} a${r} ${r} 0 0 1 0 ${2*r} H80 a${r} ${r} 0 0 1 0 -${2*r} Z`;
        return track(d,v,i,large ? 10 : 13);
      }
      case 'Dots':
      case 'Dials': {
        const step = (width-58)/3, x = width/2 + (i-1)*step;
        if (shape === 'Dials') {
          const r = step*.35;
          return track(`M${x} ${80-r} a${r} ${r} 0 0 1 0 ${2*r} a${r} ${r} 0 0 1 0 -${2*r} Z`,v,i,step*.18);
        }
        const r = step*.45;
        return filled(`<circle r="${r}"/>`,`translate(${x} 80)`,v,i,-r,2*r);
      }
      case 'Cube': {
        const matrix = ['.866 .5 -.866 .5 80 23','.866 .5 0 1 31 53.5','.866 -.5 0 1 82 80.5'];
        return filled('<rect width="54" height="54" rx="3.5"/>',`matrix(${matrix[i]})`,v,i,0,54);
      }
      case 'Petals':
        return filled('<path d="M0 -4 C-10 -4 -26 -24 -26 -38 C-26 -52 -15 -62 0 -62 C15 -62 26 -52 26 -38 C26 -24 10 -4 0 -4Z"/>',
          `translate(80 88) rotate(${120*i})`,v,i,-62,58);
      case 'Tiles':
        return filled('<rect width="63" height="63" rx="16"/>',`translate(${i===1?83:14} ${i===2?83:14})`,v,i,0,63);
      case 'Split': {
        const wedge = n => `M0 0 L0 -58 A58 58 0 0 1 ${58*Math.sin(2*Math.PI*n/3)} ${-58*Math.cos(2*Math.PI*n/3)} Z`;
        return `<g transform="translate(80 80) rotate(${120*i}) translate(2 -1)" fill="${ink(i)}"><path d="${wedge(1)}" opacity=".16"/><path d="${wedge(v)}"/></g>`;
      }
      case 'Columns':
        return filled('<rect width="32" height="110" rx="11"/>',`translate(${26+38*i} 25)`,v,i,0,110);
      case 'Ticks':
      case 'Stripes': {
        const count = shape === 'Ticks' ? 5 : 1, step = 116/count;
        return Array.from({length:count},(_,j)=>{
          const w = step-4, fill = w*Math.max(0,Math.min(1,count*v-j));
          const rect = `<rect x="${24+step*j}" y="${31+35*i}" rx="${count===1?14:4}" height="28"`;
          return `<g fill="${ink(i)}">${rect} width="${w}" opacity=".16"/>${rect} width="${fill}"/></g>`;
        }).join('');
      }
    }
  }).join('');
}

export function macroPills(sum, goals, workout, face, large = false, shape = 'Pills') {
  const wide = ['Pills','Dots','Dials'].includes(shape);
  const width = wide ? (large ? 312 : 236) : 160;
  const gap = large ? 6 : 8;
  const half = (key, done, side) => {
    const style = `stroke="var(--${key})" opacity="${done ? 1 : 0.18}"`;
    if (shape === 'Tiles' && sum) return `<path d="M${side<0?97:132} 97 v35" stroke-width="28" ${style}/>`;
    const x = width/2 + side*gap;
    let d;
    if (wide) {
      const center = side === 1 ? width-80 : 80;
      d = `M${x} 6 H${center} A74 74 0 0 ${side===1?1:0} ${center} 154 H${x}`;
    } else if (['Circles','Petals','Split'].includes(shape)) {
      const y = 80-Math.sqrt(74*74-gap*gap);
      d = `M${x} ${y} A74 74 0 0 ${side===1?1:0} ${x} ${160-y}`;
    } else if (shape === 'Cube') {
      d = `M${x} 10 L${80+side*64} 43 V117 L${x} 150`;
    } else {
      const edge = 80+side*74, corner = 80+side*42;
      d = `M${x} 6 H${corner} Q${edge} 6 ${edge} 38 V122 Q${edge} 154 ${corner} 154 H${x}`;
    }
    return `<path d="${d}" ${style}/>`;
  };
  const values = sum && macros.map(k=>goals[k]>0 ? Math.max(0,Math.min(1,(sum[k]||0)/goals[k])) : 0);
  return `<svg class="macro-pills${wide?'':' square'}" data-shape="${shape}" viewBox="0 0 ${width} 160" fill="none" aria-hidden="true">
    <g stroke-linecap="round" stroke-linejoin="round" stroke-width="${large ? 5 : 11}">${half('face',face,-1)}${half('workout',workout,1)}</g>
    ${values ? diagram(shape,values,width,large) : ''}
  </svg>`;
}
