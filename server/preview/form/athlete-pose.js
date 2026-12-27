// Transform each segment from the mesh's bind pose to the current joint path.
// +X across the body toward the athlete's left, +Y down, +Z forward.
const add = (a,b) => [a[0]+b[0],a[1]+b[1],a[2]+b[2]];
const sub = (a,b) => [a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const mul = (a,n) => [a[0]*n,a[1]*n,a[2]*n];
const dot = (a,b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross = ([x,y,z],[a,b,c]) => [y*c-z*b,z*a-x*c,x*b-y*a];
const unit = a => mul(a,1/(Math.sqrt(dot(a,a)) || 1));
const X = [1,0,0], Y = [0,1,0], Z = [0,0,1];

function axes(direction,side) {
  const down = unit(direction);
  let front = cross(side,down);
  if (dot(front,front)<.0001) front = cross(Math.abs(down[0])<.9?X:Z,down);
  front = unit(front);
  return [cross(down,front),down,front];
}

// Keep the thumb and dumbbell on the same axis as the forearm turns.
function gripAxis(scene,p,s) {
  const reach=unit(sub(p['hand'+s],p['elbow'+s]));
  const side=scene.front ? X : mul(Z,-1);
  const outward=mul(unit(cross(side,reach)),s?1:-1);
  switch (scene.gripStyle) {
    case 'neutral': return outward;
    case 'underhand': return mul(side,-1);
    case 'curl': return unit(mix(outward,mul(side,-1),Math.min(1,Math.max(0,(1-reach[1])*1.3))));
    case 'arnold': {
      const t=Math.min(1,Math.max(0,(69-p.elbow[1])/12));
      return add(mul(side,-Math.cos(t*Math.PI)),mul(outward,Math.sin(t*Math.PI)));
    }
    default: return side;
  }
}

function skeleton(bones,scene,p) {
  const shoulder = mid(p.shoulder,p.shoulder2), hip = mid(p.hip,p.hip2);
  const waist = p.spine ?? mid(shoulder,hip);
  const left = (scene.front ? 1 : -1)*(scene.reverse ? -1 : 1);
  const side = unit(mul(sub(p.shoulder,p.shoulder2),left));
  const pelvis = unit(mul(sub(p.hip,p.hip2),left));
  const forward = unit(cross(side,sub(hip,shoulder)));
  const transforms = [];
  function segment(start,end,across,stretch=true) {
    const [a,b] = bones[transforms.length];
    const before = sub(b,a), after = sub(end,start);
    const hand = transforms.length===6 || transforms.length===12;
    const thumb = [transforms.length===6?-.503:.503,-.583,.638];
    const from = axes(before,hand?thumb:X), to = axes(after,across);
    if (stretch) to[1] = mul(to[1],Math.sqrt(dot(after,after)/dot(before,before)));
    const matrix = [];
    for (let k=0;k<3;k++) {
      const row = add(add(mul(from[0],to[0][k]),mul(from[1],to[1][k])),mul(from[2],to[2][k]));
      matrix.push(...row,start[k]-dot(row,a));
    }
    transforms.push(matrix);
  }
  segment(shoulder,waist,side);
  segment(waist,hip,pelvis);
  segment(shoulder,p.head,side);
  segment(p.head,shoulder,side,false);

  for (const s of left>0?['','2']:['2','']) {
    const upper = p['shoulder'+s], elbow = p['elbow'+s], hand = p['hand'+s];
    const fingers = p['fingers'+s];
    const reach = unit(sub(hand,elbow));
    const grip = scene.grasp && !fingers;
    const direction = fingers ? unit(sub(fingers,hand)) : reach;
    let handSide = across(elbow,hand);
    if (fingers) handSide = scene.palmsDown && hand[1]>=200 ? cross(Y,direction) : side;
    else if (scene.gripStyle || scene.weight?.startsWith('dumbbell')) handSide = gripAxis(scene,p,s);
    else if (scene.weight==='bar' || scene.grasp) handSide = side;
    const thumb = mul(handSide,transforms.length===4?-1:1);
    const palm = unit(cross(direction,handSide));
    const wrist = sub(sub(hand,mul(direction,fingers?3:grip?8:6)),mul(palm,grip?2:0));
    // When arms lift laterally, keep the front of the upper arm facing forward.
    function across(a,b) {
      const d = unit(sub(b,a));
      return scene.front && Math.abs(dot(d,forward))<.94 ? cross(d,forward) : side;
    }
    segment(upper,elbow,across(upper,elbow));
    segment(elbow,wrist,across(elbow,wrist));
    segment(wrist,add(wrist,direction),thumb,false);
    const thigh = p['hip'+s], knee = p['knee'+s], ankle = p['ankle'+s];
    segment(thigh,knee,pelvis);
    segment(knee,ankle,pelvis);
    segment(ankle,p['toe'+s],pelvis,false);
  }
  return transforms;
}

function skin(model,scene,p,out) {
  const matrices = skeleton(model.bones,scene,p);
  const {weights} = model;
  const positions = scene.grasp ? model.closed : model.positions;
  for (let i=0;i<positions.length;i+=3) {
    const a = matrices[weights[i]], b = matrices[weights[i+1]], t = weights[i+2]/255;
    const x = positions[i], y = positions[i+1], z = positions[i+2];
    for (let j=0;j<3;j++) {
      const k = j*4;
      const v = a[k]*x+a[k+1]*y+a[k+2]*z+a[k+3];
      out[i+j] = v + t*(b[k]*x+b[k+1]*y+b[k+2]*z+b[k+3]-v);
    }
  }
}
