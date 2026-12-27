// Joint centers use +x right, +y down and +z toward the viewer.
const guides = new Map();
const keyFor = name => name.toLowerCase().replace(/[\s·()'’‐‑–—-]/g, '');

function registerGuide(names, poses, steps, options = {}) {
  const aliases = names.split('|');
  for (const name of aliases) {
    if (!guides.has(keyFor(name))) guides.set(keyFor(name), { name, baseName:aliases[0], poses, steps, ...options });
  }
}

const mix = (a,b,t) => a.map((x,i)=>x+(b[i]-x)*t);
const mid = (a,b) => mix(a,b,.5);

function completePose(pose, scene) {
  const p = {};
  const spread = {shoulder:21, elbow:25, hand:24, hip:11, knee:14, ankle:16, toe:16};
  for (const [key,[x,y,z]] of Object.entries(pose)) {
    const joint = key.replace(/2$/, '');
    const side = key.endsWith('2') ? -1 : 1;
    const depth = scene.front ? (joint==='toe' && !scene.overhead ? (scene.reverse?-17:17) : 0)
                              : (spread[joint] ?? 0)*side;
    p[key] = [x,y,z ?? depth];
  }
  const axis = p.hip[0] + (p.hip2 || p.hip)[0];
  for (const joint in spread) {
    const [x,y,z] = p[joint];
    p[joint+'2'] ??= scene.front ? [axis-x,y,z] : [x,y,-z];
  }
  scene.depth(scene,p);
  return p;
}

// Ease through keyframes without stopping at each intermediate pose.
// At a reversal or a planted contact the tangent is zero.
function interpolate(poses, phase, loop) {
  const last = poses.length-1;
  const time = loop ? phase*poses.length : (1-Math.abs(phase*2-1))*last;
  const i = Math.floor(time), t = time-i;
  const frame = n => poses[loop ? (n+poses.length)%poses.length : Math.max(0,Math.min(last,n))];
  const a = frame(i-1), b = frame(i), c = frame(i+1), d = frame(i+2);
  const slope = (x,y) => x*y > 0 ? 2*x*y/(x+y) : 0;
  const p = {};
  for (const joint in b) {
    p[joint] = b[joint].map((x,k) => {
      const y = c[joint][k], m = slope(x-a[joint][k],y-x), n = slope(y-x,d[joint][k]-y);
      return x + t*(m + t*(3*(y-x)-2*m-n + t*(2*(x-y)+m+n)));
    });
  }
  return p;
}

function equipment({props = []}, p) {
  const point = key => typeof key === 'string' ? p[key] : [key[0],key[1],key[2] ?? 0];
  return props.map(([a,b,c,d,w,depth]) => typeof a === 'number'
    ? [[a,b,0],[c,d,0],w ?? 6,depth] : [point(a),point(b),c ?? 6,d]);
}

function sceneFor(item, step) {
  const target = item.steps[step][3];
  const scene = { ...item, ...item.scenes?.[step] };
  if (target != null) {
    const from = target ? target-1 : scene.poses.length-1;
    scene.poses = [scene.poses[from], scene.poses[target]];
    scene.loop = false;
  }
  scene.grasp ??= !!scene.weight || !!scene.props?.some(prop=>prop.includes('hand') || prop.includes('hand2'));
  scene.poses = scene.poses.map(p => completePose(p, scene));
  return scene;
}
