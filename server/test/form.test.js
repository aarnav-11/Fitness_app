import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import presets from '../preview/creators.json' with { type: 'json' };

const read = file => readFileSync(new URL(file, import.meta.url), 'utf8');
const scripts = [...read('../preview/form/index.html').matchAll(/src="(.+?\.js)"/g)]
  .filter(([,name])=>name!=='player.js').map(([,name])=>read('../preview/form/'+name));
const { guides, keyFor, sceneFor, interpolate, equipment, cameraFor, gripAxis, drawFigure, demonstrationFor, youtubeWatchURL, youtubeEmbedURL, youtubeSource } = runInNewContext(
  scripts.join('\n') + '\n({ guides, keyFor, sceneFor, interpolate, equipment, cameraFor, gripAxis, drawFigure, demonstrationFor, youtubeWatchURL, youtubeEmbedURL, youtubeSource })', {atob, URL}
);

test('original creator movements and both exercise pickers have animated form guides', () => {
  const swift = read('../../Setline/Core/Presets.swift').split('extension Training {').at(-1);
  const app = read('../preview/app.js');
  const names = new Set(presets.filter(p=>!p.source).flatMap(p=>p.exercises.map(x=>x.name)));
  for (const [,name] of swift.matchAll(/\("([^"]+)", \d+\)/g)) names.add(name);
  for (const [,name] of swift.split('static let exerciseNames = ')[1].matchAll(/"([^"]+)"/g)) names.add(name);
  const basic = app.split('const presets = [')[1].split('].map')[0];
  for (const [,name] of basic.matchAll(/\['([^']+)',\d+/g)) names.add(name);
  const picker = app.split('const movements = ')[1].split(';')[0];
  for (const [,name] of picker.matchAll(/'([^']+)'/g)) names.add(name);
  for (const name of names) assert.ok(guides.has(keyFor(name)),name);
  assert.equal(guides.has(keyFor('My custom press')),false);
});

test('added training days have a form guide or an exact video for every movement', () => {
  for (const day of presets.filter(p=>p.source)) {
    for (const {name} of day.exercises) {
      const item = guides.get(keyFor(name)) ?? {name};
      const demo = demonstrationFor(item,presets);
      assert.ok(demo?.publisher,name);
      assert.match(demo.video,/^[\w-]{11}$/);
      if (demo.end !== undefined) assert.ok(demo.start >= 0 && demo.end > demo.start);
    }
  }
  assert.equal(demonstrationFor({name:'My custom press'},presets),undefined);
});

test('the five starter plans and movement choices match on iPhone and web', () => {
  const swift = read('../../Setline/Core/Presets.swift').split('extension Training {').at(-1);
  const app = read('../preview/app.js');
  const basic = app.split('const presets = [')[1].split('].map')[0];
  const plans = [...swift.matchAll(/preset\("([^"]+)", \[([^\]]+)\]\)/g)].map(([,title,moves])=>
    [title,...Array.from(moves.matchAll(/\("([^"]+)", (\d+)\)/g),([,name,reps])=>[name,Number(reps)])]);
  assert.equal(plans.length,5);
  assert.deepEqual(plans,JSON.parse('['+basic.replaceAll("'",'"')+']'));
  for (const [title,...moves] of plans) {
    const ids = moves.map(([name])=>guides.get(keyFor(name)).baseName);
    assert.equal(new Set(ids).size,moves.length,title);
  }
  const extra = swift.split('static let exerciseNames = ')[1];
  const picker = app.split('const movements = ')[1].split(';')[0];
  assert.deepEqual(Array.from(extra.matchAll(/"([^"]+)"/g),m=>m[1]),
    Array.from(picker.matchAll(/'([^']+)'/g),m=>m[1]));
});

test('every movement has a YouTube source independent of workout ordering', () => {
  const reversed = [...presets].reverse();
  for (const item of guides.values()) {
    const demo = demonstrationFor(item,presets);
    assert.ok(demo,item.name);
    assert.deepEqual(demonstrationFor(item,reversed),demo,item.name);
    assert.match(demo.video,/^[\w-]{11}$/);
    assert.ok(demo.publisher,item.name);
    const original = new URL(youtubeWatchURL(demo));
    assert.equal(original.origin,'https://www.youtube.com');
    assert.equal(original.pathname,'/watch');
    assert.equal(original.searchParams.get('v'),demo.video);
    if (demo.start) assert.equal(original.searchParams.get('t'),demo.start+'s');
    const embedded = new URL(youtubeEmbedURL(demo));
    assert.equal(embedded.origin,'https://www.youtube-nocookie.com');
    assert.equal(embedded.pathname,'/embed/'+demo.video);
    assert.equal(embedded.searchParams.get('playsinline'),'1');
    assert.equal(embedded.searchParams.get('start'),String(demo.start??0));
    assert.equal(embedded.searchParams.get('end'),demo.end===undefined?null:String(demo.end));
    if (demo.end!==undefined) {
      assert.ok(demo.start>=0 && demo.end>demo.start);
    }
  }
});

test('video sources keep their start inside the player and articles stay separate', () => {
  const splits = JSON.parse(read('../preview/splits.json'));
  for (const item of [...presets,...splits]) {
    const source = item.source ?? youtubeWatchURL(item);
    const url = new URL(source), demo = youtubeSource(source);
    if (url.host!=='www.youtube.com') {
      assert.equal(demo,undefined);
      continue;
    }
    assert.equal(demo.video,url.searchParams.get('v'));
    assert.equal(demo.start,parseInt(url.searchParams.get('t')??'0'));
    assert.equal(demo.end,undefined);
  }
  const source = 'https://youtu.be/unpNp3Wi2Gk?t=733s';
  assert.equal(youtubeEmbedURL(youtubeSource(source)),'https://www.youtube-nocookie.com/embed/unpNp3Wi2Gk?start=733&playsinline=1&rel=0&autoplay=1');
  assert.equal(youtubeSource('https://www.youtube.com.invalid/watch?v=unpNp3Wi2Gk'),undefined);
  assert.equal(youtubeSource('https://youtu.be/unpNp3Wi2Gk?start=4&end=2'),undefined);
  assert.equal(youtubeEmbedURL({video:'../bad/path'}),undefined);
});

test('bench and machine chest press open their YouTube tutorials at the correct start', () => {
  const link = name=>youtubeWatchURL(demonstrationFor(guides.get(keyFor(name)),presets));
  for (const name of ['Bench','Bench press','Barbell bench press']) {
    assert.equal(link(name),'https://www.youtube.com/watch?v=hWbUlkb5Ms4');
  }
  for (const name of ['Chest press','Machine chest press']) {
    assert.equal(link(name),'https://www.youtube.com/watch?v=unpNp3Wi2Gk&t=733s');
  }
});

test('coaching videos match the exercise, equipment, grip and range of motion', () => {
  const demo = name=>demonstrationFor(guides.get(keyFor(name)),presets);
  assert.equal(demo('Barbell bench press').publisher,'Jeff Nippard');
  assert.equal(demo('Incline dumbbell press').publisher,'Chris Bumstead');
  assert.equal(demo('Pec deck').publisher,'Chris Bumstead');
  assert.equal(demo('Leg press').publisher,'Jeff Nippard');
  for (const [a,b] of [['Bench press','Dumbbell bench press'],['Hammer curl','Seated hammer curl'],
      ['Machine row','Hammer Strength row'],['Pendlay row','Deficit Pendlay row'],
      ['Squat','Bodyweight squat'],['Rope triceps pushdown','Triceps pushdown']]) {
    assert.notEqual(youtubeWatchURL(demo(a)),youtubeWatchURL(demo(b)),a);
  }
  for (const name of ['Preacher curl','Dumbbell pullover']) {
    assert.notEqual(demo(name).video,'spKGN0XzErU','Avoid the bottom-half-only segment for '+name);
  }
  assert.equal(demo('Hip rotation').start,53);
  assert.equal(demo('Hip rotation').end,95);
  assert.equal(demo('Jumping jabs').estimated,true);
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
