// Orthographic projection keeps distances comparable throughout a rep.
// Frame the whole path once per step, including the ends of the bar.
function cameraFor(scene,width,height) {
  const yaw = (scene.yaw ?? (scene.overhead?0:scene.front?17:30))*Math.PI/180;
  const pitch = (scene.pitch ?? (scene.overhead?-14:12))*Math.PI/180;
  const roll = (scene.roll ?? 0)*Math.PI/180;
  const horizontal = [Math.cos(yaw),0,-Math.sin(yaw)];
  const near = [Math.sin(yaw)*Math.cos(pitch),-Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)];
  const right = add(mul(horizontal,Math.cos(roll)),mul(cross(near,horizontal),Math.sin(roll)));
  const down = cross(near,right);
  const xs=[],ys=[];
  let floor=-Infinity;
  for (const p of scene.poses) {
    const points = [...Object.values(p), ...equipment(scene,p).flatMap(([a,b])=>[a,b])];
    if (scene.weight==='bar') {
      const middle = mid(p.hand,p.hand2), end = mul(unit(sub(p.hand,p.hand2)),82);
      points.push(add(middle,end),sub(middle,end));
    }
    if (scene.overhead && scene.matZ!==false) {
      for (const x of [61,139]) for (const y of [3,207]) points.push([x,y,scene.matZ ?? -14]);
    }
    for (const point of points) {
      floor=Math.max(floor,point[1]);
      if (scene.upperBody && point[1]>115) continue;
      xs.push(dot(point,right));
      ys.push(dot(point,down));
    }
  }
  const x0=Math.min(...xs), y0=Math.min(...ys), x1=Math.max(...xs), y1=Math.max(...ys);
  const scale=Math.min(width/(x1-x0+44),height/(y1-y0+40));
  const dx=(width-(x0+x1)*scale)/2, dy=(height-(y0+y1)*scale)/2;
  const project = p => [dot(p,right)*scale+dx,dot(p,down)*scale+dy,dot(p,near)];
  return {right,down,near,scale,dx,dy,project,floor,width,height};
}

// Linear intensity ramps for skin, hair, jersey, shorts, trim, shoes and equipment.
const palette = [0xf4ad78,0x41312d,0x47c4ca,0x455170,0xcffa75,0xbcd4e6,0xb45f4c,0xf4f6fa,
  0x384965,0x8495ac,0x46546b,0x252e40,0xe3ecfa,0xa8f451].map(color=>
  Uint32Array.from({length:256},(_,i)=>{
    const shade = c=>Math.min(255,Math.round(c*i/190+Math.max(i-190,0)*.24));
    return 0xff000000 | (shade(color&255)<<16) | (shade(color>>8&255)<<8) | shade(color>>16);
  }));

// A shared depth buffer makes the hands, bar, pads and far limbs occlude
// each other correctly, including in the offline WKWebView.
function surface(ctx) {
  const {width,height} = ctx.canvas;
  const image = ctx.createImageData(width,height);
  const pixels = new Uint32Array(image.data.buffer), depth = new Float32Array(width*height);
  function triangle(v,light,i,j,k,material) {
    const x=v[i], y=v[i+1], z=v[i+2];
    const u=v[j]-x, w=v[j+1]-y, r=v[k]-x, s=v[k+1]-y;
    const det=u*s-w*r;
    if (Math.abs(det)<.001) return;
    const l=Math.max(0,Math.ceil(Math.min(x,x+u,x+r))), t=Math.max(0,Math.ceil(Math.min(y,y+w,y+s)));
    const h=Math.min(height-1,Math.max(y,y+w,y+s)), b=Math.min(width-1,Math.max(x,x+u,x+r));
    const ax=s/det, bx=-w/det, ay=-r/det, by=u/det;
    const z1=v[j+2]-z, z2=v[k+2]-z;
    const c=light[i/3], c1=light[j/3]-c, c2=light[k/3]-c;
    const ramp=palette[material];
    for (let row=t;row<=h;row++) {
      let a=(l-x)*ax+(row-y)*ay, f=(l-x)*bx+(row-y)*by;
      for (let col=l, index=row*width+l;col<=b;col++,index++,a+=ax,f+=bx) {
        if (a<-.00001 || f<-.00001 || a+f>1.00001) continue;
        const d=z+a*z1+f*z2;
        if (d<=depth[index]) continue;
        depth[index]=d;
        pixels[index]=ramp[(c+a*c1+f*c2)|0];
      }
    }
  }
  return {image,triangle,clear(){pixels.fill(0);depth.fill(-Infinity);}};
}

let athlete;
function drawAthlete(buffer,cam,scene,p) {
  if (!athlete) {
    athlete=loadAthlete();
    const n=athlete.positions.length;
    athlete.closed=athlete.positions.slice();
    for (let i=0;i<athlete.grip.length;i+=4) {
      const k=athlete.grip[i]*3;
      for (let j=0;j<3;j++) athlete.closed[k+j]=athlete.grip[i+j+1]/256;
    }
    athlete.vertices=new Float32Array(n);
    athlete.normals=new Float32Array(n);
    athlete.light=new Float32Array(n/3);
  }
  const {vertices:v,normals:n,indices:idx,materials,light}=athlete;
  skin(athlete,scene,p,v);
  n.fill(0);
  for (let t=0;t<idx.length;t+=3) {
    const a=idx[t]*3,b=idx[t+1]*3,c=idx[t+2]*3;
    const u=v[b]-v[a], w=v[b+1]-v[a+1], r=v[b+2]-v[a+2];
    const x=v[c]-v[a], y=v[c+1]-v[a+1], z=v[c+2]-v[a+2];
    const nx=y*r-z*w, ny=z*u-x*r, nz=x*w-y*u;
    for (let j=t;j<t+3;j++) {
      const k=idx[j]*3;
      n[k]+=nx; n[k+1]+=ny; n[k+2]+=nz;
    }
  }
  const {right,down,near,scale,dx,dy}=cam;
  const center=dot(mid(p.shoulder,p.shoulder2),near);
  const component=(array,i,axis)=>array[i]*axis[0]+array[i+1]*axis[1]+array[i+2]*axis[2];
  for (let i=0;i<v.length;i+=3) {
    const x=component(v,i,right), y=component(v,i,down), z=component(v,i,near);
    v[i]=x*scale+dx; v[i+1]=y*scale+dy; v[i+2]=z;
    const a=component(n,i,right), b=component(n,i,down), c=component(n,i,near);
    const length=Math.sqrt(a*a+b*b+c*c)||1;
    const key=(-.46*a-.72*b+.52*c)/length;
    const rim=Math.max(0,(.85*a-.45*b-.35*c)/length);
    light[i/3]=Math.min(255,100+Math.max(-.25,key)*115+rim*rim*110+Math.max(-35,Math.min(15,(z-center)*.6)));
  }
  for (let i=0;i<idx.length;i+=3) buffer.triangle(v,light,idx[i]*3,idx[i+1]*3,idx[i+2]*3,materials[i/3]);
}

function drawEquipment(buffer,cam,scene,p) {
  const {project,near,down,right}=cam;
  function beam(a,b,width,material,depth=width,sides=4) {
    const axis=unit(sub(b,a));
    const across=Math.abs(axis[2])>.95 ? X : Z;
    const [u,,v]=axes(axis,across);
    const ring=[];
    for (let i=0;i<sides;i++) {
      const angle=2*Math.PI*(i+.5)/sides, radius=sides===4?Math.SQRT1_2:.5;
      const offset=add(mul(u,Math.cos(angle)*depth*radius),mul(v,Math.sin(angle)*width*radius));
      ring.push([project(add(a,offset)),project(add(b,offset)),unit(offset)]);
    }
    function face(points,normal) {
      if (dot(normal,near)<-.001) return;
      const intensity=155-67*dot(normal,down)-36*dot(normal,right)+22*dot(normal,near);
      const coords=points.flat(), lights=points.map(()=>intensity);
      for (let i=2;i<points.length;i++) buffer.triangle(coords,lights,0,3*i-3,3*i,material);
    }
    face(ring.map(r=>r[0]),mul(axis,-1));
    face(ring.map(r=>r[1]),axis);
    for (let i=0;i<sides;i++) {
      const [a1,b1,n1]=ring[i], [a2,b2,n2]=ring[(i+1)%sides];
      face([a1,b1,b2,a2],unit(add(n1,n2)));
    }
  }
  if (scene.overhead && scene.matZ!==false) {
    const z=scene.matZ ?? -14;
    beam([100,3,z],[100,207,z],78,11,2);
  }
  if (scene.palmsDown && !scene.props?.length) beam([-3,210,0],[202,210,0],2,11,85);
  for (const [a,b,w,depth] of equipment(scene,p)) {
    if (w<=4 && a[1]===b[1] && Math.abs(a[0]-b[0])>125 && !scene.front) {
      beam(a,b,2,11,depth ?? 79);
      continue;
    }
    const pad=(w>=9 && w<=16) || (scene.overhead && w>=30);
    beam(a,b,w,w<=3?12:pad?10:9,depth ?? (pad?30:w));
  }
  function weight(at,direction,size,radius) {
    const point=t=>add(at,mul(direction,t));
    beam(point(-size),point(size),3.5,12,3.5,10);
    for (const sign of [1,-1]) {
      const disk=(d,w,r,mat)=>beam(point(sign*(d-w/2)),point(sign*(d+w/2)),r*2,mat,r*2,20);
      const center=size>20?size-12:size-3;
      if (size>20) {
        disk(41,2.4,2.3,4);
        disk(61,5,3,9);
      }
      disk(center,7,radius,8);
      disk(center-2.5,1.4,radius*1.02,9);
      disk(center+3.6,1,radius*.83,9);
      disk(center+4.2,1,radius*.66,10);
      disk(center+4.8,1.5,radius*.24,12);
    }
  }
  const axis=unit(sub(p.hand,p.hand2));
  const bar=mid(p.hand,p.hand2);
  switch (scene.weight) {
    case 'bar': weight(bar,axis,82,15); break;
    case 'dumbbells':
    case 'dumbbell': {
      weight(p.hand,gripAxis(scene,p,''),11,7);
      if (scene.weight==='dumbbells') weight(p.hand2,gripAxis(scene,p,'2'),11,7);
      break;
    }
    case 'goblet': weight(bar,Y,11,8); break;
    case 'plate': {
      const normal=unit(sub(bar,mid(p.shoulder,p.shoulder2)));
      beam(sub(bar,mul(normal,2)),add(bar,mul(normal,2)),22,9,22,20);
      break;
    }
    case 'wheel': beam(sub(bar,mul(axis,3)),add(bar,mul(axis,3)),22,9,22,20); break;
    case 'handle':
      if (!scene.front) beam(p.hand,p.hand2,3,9);
      for (const hand of [p.hand,p.hand2]) beam(sub(hand,mul(Y,6)),add(hand,mul(Y,6)),4,11);
  }
}

function drawFocus(ctx,cam,p,scene,phase,focus) {
  const shoulder=mid(p.shoulder,p.shoulder2),hip=mid(p.hip,p.hip2);
  const points={
    shoulders:[p.shoulder,p.shoulder2], hands:[p.hand,p.hand2], elbows:[p.elbow,p.elbow2],
    hips:[p.hip,p.hip2], knees:[p.knee,p.knee2], feet:[mix(p.ankle,p.toe,.4),mix(p.ankle2,p.toe2,.4)],
    head:[p.head], core:[mix(shoulder,hip,.68)], back:[p.spine ?? mix(shoulder,hip,.44)], chest:[mix(shoulder,hip,.23)]
  }[focus].map(cam.project);
  const {scale}=cam;
  ctx.strokeStyle='#cefa72';
  ctx.fillStyle='#cefa72';
  if (scene.showPath) {
    for (let i=0;i<=10;i++) {
      const pose=interpolate(scene.poses,i/20,false);
      const [x,y]=cam.project(mid(pose.hand,pose.hand2));
      ctx.beginPath(); ctx.arc(x,y,1.25*scale,0,2*Math.PI); ctx.fill();
    }
  }
  const [a,b]=points;
  const r=(12+Math.sin(phase*Math.PI*4))*scale;
  const overlap=b && Math.hypot(a[0]-b[0],a[1]-b[1])<r*1.7;
  for (const [x,y] of overlap?[mid(a,b)]:points) {
    ctx.beginPath(); ctx.arc(x,y,r,0,2*Math.PI);
    ctx.strokeStyle='#10172188'; ctx.lineWidth=2.4*scale; ctx.stroke();
    ctx.strokeStyle='#cefa72'; ctx.lineWidth=1.4*scale; ctx.stroke();
    ctx.fillStyle='#cefa721e'; ctx.fill();
  }
}

function drawShadows(ctx,cam,p) {
  const {scale,floor,project}=cam;
  function shadow(point,r,depth) {
    const [x,y]=project([point[0],floor+4,point[2]]);
    ctx.save();
    ctx.translate(x,y);
    ctx.scale(scale*r,scale*depth);
    const fade=ctx.createRadialGradient(0,0,0,0,0,1);
    fade.addColorStop(0,'#050812bf');
    fade.addColorStop(1,'#05081200');
    ctx.fillStyle=fade;
    ctx.fillRect(-1,-1,2,2);
    ctx.restore();
  }
  ctx.save();
  ctx.globalCompositeOperation='destination-over';
  shadow(mid(p.hip,p.hip2),70,17);
  for (const s of ['','2']) {
    const foot=mid(p['toe'+s],p['ankle'+s]);
    if (floor-foot[1]<16) shadow(foot,22,6);
  }
  ctx.restore();
}

const buffers = new WeakMap();
function drawFigure(ctx,scene,phase,focus) {
  const {width,height}=ctx.canvas;
  if (!width || !height) return;
  let buffer=buffers.get(ctx);
  if (buffer?.image.width!==width || buffer.image.height!==height) {
    buffer=surface(ctx);
    buffers.set(ctx,buffer);
  }
  if (scene.camera?.width!==width || scene.camera.height!==height) scene.camera=cameraFor(scene,width,height);
  const cam=scene.camera;
  const p=interpolate(scene.poses,phase,scene.loop);
  buffer.clear();
  drawEquipment(buffer,cam,scene,p);
  drawAthlete(buffer,cam,scene,p);
  ctx.putImageData(buffer.image,0,0);
  if (!scene.overhead) drawShadows(ctx,cam,p);
  drawFocus(ctx,cam,p,scene,phase,focus);
}
