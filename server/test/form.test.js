import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import presets from '../preview/creators.json' with { type: 'json' };

const read = file => readFileSync(new URL(file, import.meta.url), 'utf8');
const scripts = [...read('../preview/form/index.html').matchAll(/src="(.+?\.js)"/g)]
  .filter(([,name])=>name!=='player.js').map(([,name])=>read('../preview/form/'+name));
const { guides, keyFor, sceneFor, interpolate, equipment, cameraFor, gripAxis, drawFigure } = runInNewContext(
  scripts.join('\n') + '\n({ guides, keyFor, sceneFor, interpolate, equipment, cameraFor, gripAxis, drawFigure })', {atob}
);

test('all creator movements and both exercise pickers have form guides', () => {
  const swift = read('../../Setline/Core/Presets.swift').split('extension Training {').at(-1);
  const app = read('../preview/app.js');
  const names = new Set(presets.flatMap(p=>p.exercises.map(x=>x.name)));
  for (const [,name] of swift.matchAll(/\("([^"]+)", \d+\)/g)) names.add(name);
  for (const [,name] of swift.split('static let exerciseNames = ')[1].matchAll(/"([^"]+)"/g)) names.add(name);
  const basic = app.split('const presets = [')[1].split('].map')[0];
  for (const [,name] of basic.matchAll(/\['([^']+)',\d+/g)) names.add(name);
  const picker = app.split('const movements = ')[1].split(';')[0];
  for (const [,name] of picker.matchAll(/'([^']+)'/g)) names.add(name);
  for (const name of names) assert.ok(guides.has(keyFor(name)),name);
  assert.equal(guides.has(keyFor('My custom press')),false);
});

test('all steps animate finite joint and equipment coordinates', () => {
  for (const guide of guides.values()) {
    assert.ok(guide.steps.length>=3,guide.name);
    for (const [i,[focus,title,cue]] of guide.steps.entries()) {
      assert.ok(focus && title && cue,guide.name);
      const scene = sceneFor(guide,i);
      assert.ok(new Set(scene.poses.map(p=>JSON.stringify(p))).size>=2,guide.name);
      const camera = cameraFor(scene,320,240);
      for (const phase of [0,.125,.375,.5,.75,1]) {
        const pose = interpolate(scene.poses,phase,scene.loop);
        const points = [...Object.values(pose), ...equipment(scene,pose).flatMap(([a,b])=>[a,b])];
        for (const point of points) {
          assert.equal(point.length,3,guide.name);
          assert.ok(camera.project(point).every(Number.isFinite),guide.name);
        }
      }
    }
  }
});

test('bench setup shows both the side and overhead views', () => {
  const bench = guides.get(keyFor(' Barbell Bench-Press '));
  for (const part of ['feet','hips','shoulders','hands','elbows','chest']) {
    const i = bench.steps.findIndex(([focus])=>focus===part);
    assert.ok(i>=0,part);
    const scene = sceneFor(bench,i);
    assert.equal(!!scene.front,['hands','shoulders'].includes(part));
    assert.equal(scene.weight,'bar');
  }
});

test('bench setup separates the feet and widens the grip symmetrically', () => {
  const bench = guides.get(keyFor('Bench press'));
  const feet = sceneFor(bench,1), hands = sceneFor(bench,4);
  const planted = feet.poses.at(-1);
  assert.equal(planted.ankle[1],planted.ankle2[1]);
  assert.ok(planted.ankle[2]>planted.ankle2[2]);
  const [start,end] = hands.poses;
  assert.equal(hands.overhead,true);
  assert.ok(end.hand[0]>start.hand[0]);
  assert.equal(end.hand[0]-end.shoulder[0],end.shoulder2[0]-end.hand2[0]);
});

test('hammer and supinated curls hold the weights on different axes', () => {
  const curl = sceneFor(guides.get(keyFor('Dumbbell curl')),1);
  const hammer = sceneFor(guides.get(keyFor('Hammer curl')),1);
  assert.equal(Math.abs(gripAxis(curl,curl.poses.at(-1),'')[2]),1);
  assert.equal(Math.abs(gripAxis(hammer,hammer.poses.at(-1),'')[2]),0);
});

test('the clothed 3D athlete renders different frames across exercise families', () => {
  const canvas = {width:320,height:240};
  const ctx = {
    canvas,
    createImageData(width,height) { return {width,height,data:new Uint8ClampedArray(width*height*4)}; },
    putImageData({data}) { this.frame = data.slice(); },
    createRadialGradient() { return {addColorStop(){}}; }
  };
  for (const method of ['beginPath','arc','stroke','fill','save','restore','scale','translate','fillRect']) {
    ctx[method] = (...args) => assert.ok(args.every(Number.isFinite),method);
  }
  for (const [name,i] of [['Bench press',4],['Bench press',6],['Squat',1],['Push-up',1],['Dead bug',0]]) {
    const guide = guides.get(keyFor(name)), scene = sceneFor(guide,i);
    const render = t => {
      drawFigure(ctx,scene,t,guide.steps[i][0]);
      assert.ok(ctx.frame.filter((v,j)=>j%4===3 && v).length>1000,name);
      return ctx.frame;
    };
    assert.notDeepEqual(render(0),render(.375),name);
    assert.deepEqual(render(.375),render(.375),name);
  }
});
