{
  const guide = (names,poses,steps,options) => registerGuide(names,poses,steps,{...options,depth:depthLegs});

  function depthLegs(scene,p) {
    const name = scene.baseName;
    const both = (joint,z,far=z) => { p[joint][2]=z; p[joint+'2'][2]=far; };
    const spread = (joint,z) => both(joint,z,-z);
    // Resolve the missing depth from a projected limb length.
    const reach = (length,a,b) => Math.sqrt(Math.max(0,length**2-(a[0]-b[0])**2-(a[1]-b[1])**2));
    if (!scene.front) {
      if (['Squat','Paused squat','Barbell split squat'].includes(name)) {
        spread('elbow',33); spread('hand',37);
      } else if (name==='Front squat') {
        spread('elbow',16); spread('hand',32);
      } else if (name==='Goblet squat') {
        spread('elbow',17); spread('hand',6);
      } else if (name==='Prisoner good morning') {
        spread('elbow',46); spread('hand',14);
      } else if (name==='Good morning') {
        spread('hand',15);
      } else if (name==='Back extension' || name==='Glute-ham raise') {
        spread('elbow',20); spread('hand',3);
      } else if (/deadlift/i.test(name) || name==='Rack pull' || scene.weight==='dumbbells') {
        spread('hand',28);
      } else if (name==='Hip thrust') {
        spread('hand',31);
      } else if (name==='Seated calf raise') {
        p.pad[2]=24;
        p.padEnd=[p.pad[0],p.pad[1],-24];
      } else if (name==='Squat to stand') {
        spread('elbow',14); spread('hand',11);
      } else if (/lunge/i.test(name) || ['Bulgarian split squat','Squat hold','Kneel to squat','Calf raise','Calf raise hold','Banded sled pull'].includes(name)) {
        spread('elbow',20); spread('hand',4);
        scene.grasp=true;
      }
      if (['Squat','Paused squat','Front squat','Bodyweight squat','Goblet squat','Squat to stand','Squat hold','Pendulum squat'].includes(name)) {
        spread('knee',18+Math.max(0,p.hip[1]-108)*.12);
        spread('ankle',22); spread('toe',29);
      } else if (/leg press/i.test(name) && name!=='Single-leg press') {
        spread('knee',23); spread('ankle',20); spread('toe',24);
      } else if (name.startsWith('Single-leg calf') || name==='Single-leg deadlift') {
        // Bring the supporting foot under the body's center of mass.
        const near = p.ankle[1] > p.ankle2[1];
        both('knee',near?7:15,near?-15:-7);
        for (const joint of ['ankle','toe']) both(joint,near?3:16,near?-16:-3);
      }
      return;
    }
    if (scene.overhead) {
      both('elbow',-6); both('hand',-8); both('ankle',-7); both('toe',-8);
      both('knee',reach(47,p.hip,p.knee));
      return;
    }
    if (name==='Side-lying leg raise') {
      both('elbow',18,0); both('hand',30,0);
      return;
    }
    if (name==='Deadlift') {
      both('hip',-32); both('knee',10); both('shoulder',24); p.head[2]=44;
      both('elbow',20); both('hand',16);
      return;
    }
    if (name==='Hip abduction' || name==='Hip adduction') {
      const depth=reach(47,p.hip,p.knee);
      both('knee',depth); both('pad',depth-4); both('ankle',depth); both('toe',depth+17);
      for (const suffix of ['','2']) {
        const x=p['ankle'+suffix][0];
        p['padEnd'+suffix]=[p['pad'+suffix][0],150,depth-4];
        p['rest'+suffix]=[x-12,201,depth+8];
        p['restEnd'+suffix]=[x+12,201,depth+8];
      }
      both('elbow',6); both('hand',14);
      return;
    }
    if (name==='Hip rotation') {
      const circle=(115-p.hip[1])*3;
      both('hip',circle); both('knee',10+circle/2); both('elbow',4+circle/2); both('hand',circle+7);
      return;
    }
    if (name==='Knee rotation') {
      const forward=reach(45,p.knee,p.ankle);
      const hip=forward-reach(47,p.hip,p.knee);
      both('hip',hip); both('knee',forward);
      both('shoulder',hip+42); p.head[2]=hip+55; both('elbow',hip+36); both('hand',forward);
      return;
    }
    // In a front view the loaded knee comes forward while the hips travel back.
    const lateral = name==='Lateral squats' || name==='Side lunge';
    const far = lateral && p.knee2[1]<p.knee[1];
    const knee = far ? p.knee2 : p.knee;
    const forward = reach(45,knee,far?p.ankle2:p.ankle);
    const hips = forward-reach(47,far?p.hip2:p.hip,knee);
    both('hip',hips); both('knee',forward);
    if (lateral && p.hip[1]>140) (far?p.knee:p.knee2)[2]=hips/2;
    if (name==='Curtsy lunge' && p.hip[1]>110) {
      p.knee2[2]=hips-reach(47,p.hip2,p.knee2);
      p.ankle2[2]=p.knee2[2]-reach(45,p.knee2,p.ankle2);
      p.toe2[2]=p.ankle2[2]+reach(20,p.toe2,p.ankle2);
    }
    const lean=Math.max(0,-hips);
    const lift=64-Math.sqrt(64**2-lean**2);
    for (const joint of ['head','shoulder','elbow','hand','shoulder2','elbow2','hand2']) p[joint][1]+=lift;
    p.head[2]=6+lean*.3;
    both('elbow',scene.weight==='bar'?-15:11);
    both('hand',scene.weight==='bar'?-8:23);
    scene.grasp=true;
  }

  // Angles start at vertical and increase clockwise. Rotate each segment about its joint.
  const add = ([x,y], dx, dy) => [x+dx,y+dy];
  const arc = (p, r, angle) => add(p,r*Math.sin(angle*Math.PI/180),-r*Math.cos(angle*Math.PI/180));
  function torso(hip, lean = 0) {
    const shoulder = arc(hip,64,lean);
    return {hip, shoulder, head:arc(shoulder,24,lean+5), elbow:add(shoulder,12,29), hand:add(shoulder,27,9)};
  }
  function front(x,y) {
    return {hip:[x+10,y], hip2:[x-10,y], shoulder:[x+21,y-63], head:[x,y-87], elbow:[x+26,y-33], hand:[x+3,y-51]};
  }
  const floor = {ankle:[100,200], toe:[119,205]};
  const standing = {...torso([100,108]), ...floor, knee:[100,155]};
  const footing = ['feet','Set your stance','Start about shoulder-width apart. Turn your toes out slightly and keep your heels and forefeet down.'];
  const track = ['knees','Follow your toes','Bend at the hips and knees together. Guide each knee in the direction of its toes.'];
  const rise = ['hips','Stand up','Press the floor away. Let your hips and chest rise together until you stand tall.'];
  const rack = ['shoulders','Set the bar','Set rack safeties just below your squat depth. Rest the bar across your upper back, clear of your neck.'];
  const grip = ['hands','Grip evenly','Take an even grip outside your shoulders. Draw your shoulder blades together and brace before you unrack.'];
  const backBar = pose => ({...pose, elbow:add(pose.shoulder,-17,26), hand:add(pose.shoulder,-7,-3)});
  function squat(shin, thigh, lean) {
    const knee = arc(floor.ankle,45,shin);
    return {...torso(arc(knee,47,-thigh),lean), knee, ...floor};
  }
  const squats = [standing,squat(14,52,27),squat(23,92,34)];
  const loaded = squats.map(backBar);
  const feetApart = {...front(100,110),knee:[118,156],ankle:[122,200],toe:[134,205]};
  const feetIn = {...feetApart,knee:[114,156],ankle:[115,200],toe:[122,205]};
  const stance = {front:true,poses:[feetIn,feetApart]};
  const barFront = {...feetApart,elbow:[142,70],hand:[137,45]};
  const barSetup = [
    {front:true,poses:[{...barFront,...front(100,117),elbow:[142,77],hand:[137,52]},barFront]},
    {front:true,poses:[{...barFront,elbow:[145,71],hand:[147,45]},barFront]},
    {front:true,poses:[{...feetIn,elbow:barFront.elbow,hand:barFront.hand},barFront]},
    {front:true,poses:[barFront,
      {...barFront,...front(100,129),knee:[124,159],elbow:[142,89],hand:[137,64]},
      {...barFront,...front(100,155),knee:[125,164],elbow:[142,115],hand:[137,90]}]}
  ].map(s=>({...s,yaw:8,pitch:9}));
  guide('Squat|Back squat|Barbell squat|Barbell back squat', loaded, [
    rack, grip, footing, track,
    ['back','Control depth','Keep the bar over your midfoot. Stop before your heels lift or your back rounds.',2], rise
  ], {weight:'bar',scenes:barSetup,yaw:38,pitch:6});
  guide('Paused squat|Pause squat', [...loaded,loaded[2]], [
    rack, grip, footing, track,
    ['hips','Pause at depth','Stay braced at a comfortable depth for one or two seconds. Keep pressure across both feet.'],
    ['chest','Rise smoothly','Drive up without a bounce. Lift your chest and hips together.']
  ], {weight:'bar', scenes:barSetup, seconds:6,yaw:38,pitch:6});
  const upright = [standing,squat(17,49,14),squat(30,90,20)];
  guide('Front squat|Barbell front squat', upright.map(p => ({...p, elbow:add(p.shoulder,32,4), hand:add(p.shoulder,10,-5)})), [
    ['shoulders','Build a shelf','Use a rack with safety bars. Rest the bar on the fronts of both shoulders and steady it with your fingertips.'],
    ['elbows','Point forward','Grip just outside your shoulders. Keep both elbows lifted as you brace and stand up out of the rack.'],
    footing, track, ['chest','Lead with your chest','Keep the bar over your midfoot. Press evenly through both feet as you stand.']
  ], {weight:'bar',yaw:41,pitch:7});
  guide('Goblet squat', upright.map(p => ({...p, elbow:add(p.shoulder,6,31), hand:add(p.shoulder,22,5)})), [
    ['hands','Cup the weight','Hold the upper end of a vertical dumbbell with both hands, close to your chest.'], footing,
    ['elbows','Keep the weight close','Point your elbows down and keep your chest up as you sit between your legs.'], track, rise
  ], {weight:'goblet'});
  guide('Bodyweight squat|Air squat', squats.map(p => ({...p, elbow:add(p.shoulder,32,3), hand:add(p.shoulder,63,3)})), [
    footing, ['hands','Reach ahead','Extend both arms in front of your chest for balance as you sit back.'], track, rise
  ],{scenes:[stance]});
  guide('Squat hold', [squat(22,87,32),squat(23,90,33)], [
    footing, ['knees','Settle into the hold','Bend both knees in line with your toes. Pick a depth you can sustain.'],
    ['core','Stay steady','Breathe while holding your hips still. Stand up if you start to lose your position.']
  ]);
  guide('Squat to stand', [
    {...squat(7,39,110),elbow:[144,170],hand:[119,191]},
    {...squat(18,65,82),elbow:[146,157],hand:[119,174]},
    {...squat(27,101,38),elbow:[132,145],hand:[117,170]}
  ], [
    footing, ['hands','Hinge and reach','Soften your knees and hinge forward. Reach toward your ankles, only as far as feels easy.'],
    ['hips','Sink between your knees','Bend your knees and lower your hips. Keep your heels down as you lift your chest.',2],
    ['knees','Lift the hips','Ease your knees toward straight while keeping a long back. Release your reach if needed.']
  ]);
  const wide = {...front(100,116), knee:[128,159], ankle:[145,200], toe:[160,205]};
  guide('Sumo squat', [wide, {...wide,...front(100,136),knee:[138,162]}, {...wide,...front(100,159),knee:[147,164]}], [
    ['feet','Go wide','Step wider than your shoulders and angle your toes out comfortably.'],
    ['hips','Sit between your feet','Brace and lower your hips straight down, keeping both heels on the floor.'],
    ['knees','Keep the knees open','Track both knees over your toes. Drive evenly through both feet to rise.']
  ], {front:true});
  const narrow = {...front(100,108),knee:[112,155],ankle:[113,200],toe:[121,205]};
  const step = {...front(109,111),knee:[131,154],ankle:[135,193],toe:[144,198],knee2:[91,155],ankle2:[87,200],toe2:[79,205]};
  const apart = {...front(114,115), knee:[133,157],ankle:[141,200],toe:[151,205]};
  guide('Step-out squat', [narrow,step,apart,{...apart,...front(114,157),knee:[141,164]}], [
    ['feet','Step out','Start with your feet under your hips. Step sideways into a comfortable squat stance.'],
    ['hips','Sit into both legs','Shift your hips back and keep your weight even over both feet.',3], track,
    ['feet','Step back in','Stand, bring the stepping foot back in and repeat on the other side.']
  ], {front:true});
  const side = {...front(135,149), knee:[146,162],ankle:[145,200],toe:[160,205],knee2:[90,174],ankle2:[55,200],toe2:[40,205]};
  guide('Lateral squats|Lateral squat', [wide,side,wide,
    {...front(65,149),knee:[110,174],ankle:[145,200],toe:[160,205],knee2:[54,162],ankle2:[55,200],toe2:[40,205]}
  ], [
    ['feet','Plant both feet','Choose a wide stance and keep both soles down throughout.'],
    ['hips','Shift to one side','Send your hips back over one foot as you bend that knee. Keep the other leg long.',1],
    ['knees','Change sides','Push back to center and repeat on the other leg. Keep the bending knee in line with the foot.',3]
  ], {front:true,loop:true,seconds:5});
  guide('Side lunge|Lateral lunge', [
    {...narrow,...front(68,108), knee:[80,155], ankle:[81,200], toe:[89,205]},
    {...front(82,115),knee:[111,149],ankle:[116,191],toe:[127,196],knee2:[63,155],ankle2:[55,200],toe2:[40,205]},
    wide, side
  ], [
    ['feet','Step sideways','Take a wide step to one side. Land with the whole foot down.'],
    ['hips','Sit back','Shift your hips toward the stepping foot. Keep your other leg long and your chest lifted.',3],
    ['knees','Push back to center','Keep the bent knee tracking over the toes as you push off that foot to return. Switch sides.']
  ], {front:true});
  guide('Curtsy lunge', [narrow,{...front(109,118),knee:[113,155],ankle:[113,200],toe:[121,205],knee2:[91,153],ankle2:[106,184],toe2:[102,199]},
    {...front(109,149),knee:[114,161],ankle:[113,200],toe:[121,205],knee2:[94,184],ankle2:[133,188],toe2:[129,205]}
  ], [
    ['feet','Cross behind','Step one foot back and slightly across behind the standing leg. Keep the front foot flat.'],
    ['knees','Lower gently','Bend both knees. Keep the front knee aligned with its toes and limit the crossover to a comfortable range.',2],
    ['hips','Square up','Press through the front foot, return to standing and change sides.']
  ], {front:true});
  guide('Kneel to squat', [
    {...torso([88,151]),knee:[88,198],ankle:[43,198],toe:[25,203]},
    {...torso([90,149],8),knee:[120,184],ankle:[76,175],toe:[71,194],knee2:[88,196],ankle2:[43,198],toe2:[25,203]},
    {...torso([94,149],9),knee:[138,167],ankle:[99,187],toe:[106,203],knee2:[88,196],ankle2:[43,198],toe2:[25,203]},
    {...torso([97,150],10),knee:[144,156],ankle:[124,196],toe:[142,205],knee2:[88,197],ankle2:[43,198],toe2:[25,203]},
    {...torso([98,151],10),knee:[145,154],ankle:[140,200],toe:[159,205],knee2:[88,198],ankle2:[43,198],toe2:[25,203]},
    {...torso([105,150],15),knee:[152,156],ankle:[140,200],toe:[159,205],knee2:[100,196],ankle2:[56,177],toe2:[57,197]},
    {...torso([109,151],20),knee:[155,158],ankle:[140,200],toe:[159,205],knee2:[120,195],ankle2:[81,182],toe2:[96,196]},
    {...torso([111,152],24),knee:[157,158],ankle:[140,200],toe:[159,205],knee2:[149,177],ankle2:[109,193],toe2:[127,201]},
    {...torso([112,152],30),knee:[158,159],ankle:[140,200],toe:[159,205]}
  ], [
    ['knees','Kneel tall','Use a padded surface. Start on both knees with hips over knees.'],
    ['feet','Plant one foot','Step one foot forward and place the whole sole down.'],
    ['hips','Stay low','Shift onto that foot and bring the other foot alongside it. Settle into a low squat.'],
    ['knees','Return softly','Lower one knee at a time. Alternate which foot steps up first.']
  ], {seconds:5});
  guide('Sissy squat', [
    {...standing,elbow:[95,75],hand:[124,89]},
    {...torso([109,106],-13),knee:[120,152],ankle:[103,193],toe:[119,205],elbow:[95,76],hand:[124,89]},
    {...torso([120,116],-25),knee:[140,159],ankle:[107,189],toe:[119,205],elbow:[93,90],hand:[124,89]}
  ], [
    ['hands','Use a support','Hold a sturdy rack for balance. Start with a small range and no added weight.'],
    ['feet','Raise your heels','Stay on the balls of your feet as your knees move forward together.'],
    ['hips','Lean as one unit','Keep hips in line with knees and shoulders. Lean back only as far as you can control.',2],
    ['knees','Straighten smoothly','Use your thighs to extend your knees and come upright. Stop if your knees hurt.']
  ], {grasp:true,props:[[[124,89,-28],[124,89,28],5],[124,89,168,89,5],[168,89,168,205,5]]});
  guide('Pendulum squat', [
    {...torso([100,111],-12),knee:[113,156],ankle:[124,200],toe:[143,197]},
    {...torso([90,131],-6),knee:[130,156],ankle:[124,200],toe:[143,197]},
    {...torso([89,161],6),knee:[136,157],ankle:[124,200],toe:[143,197]}
  ].map(p=>({...p, pad:add(p.shoulder,-16,0), base:add(p.hip,-16,0),
    hook:[p.shoulder[0]-14,p.shoulder[1]-10,24],hook2:[p.shoulder[0]-14,p.shoulder[1]-10,-24]})), [
    ['back','Fit the machine','Set the stops and fit your shoulders under the pads. Keep your back and hips against the support.'],
    ['feet','Find your footing','Plant both feet on the platform around shoulder-width apart. Hold the handles before releasing the catch.'],
    ['knees','Follow the arc','Bend your knees in line with your toes. Stop before your hips peel off the pad.',2],
    ['hips','Drive up','Push with both feet, keeping the pads in contact. Re-engage the catch before stepping out.']
  ], {props:[[102,211,161,202,7,67],['pad','base',10,42],['hook','hook2',6],
    ['hook','hand',5],['hook2','hand2',5],[[5,72],'pad',6],[5,72,5,207,6]],pitch:7});

  // A planted foot stays in place while the pelvis moves through each split stance.
  const lead = {ankle:[144,200],toe:[163,205]};
  const trail = {ankle2:[53,188],toe2:[63,205]};
  const stride = {...torso([100,124],5),...lead,...trail,knee:[129,161],knee2:[91,170]};
  const low = {...torso([104,150],10),...lead,...trail,knee:[151,156],knee2:[98,197]};
  const stepUp = {...torso([144,108]),...lead,knee:[144,155]};
  const start = {...torso([60,108]),knee:[60,155],ankle:[60,200],toe:[79,205]};
  const advance = {...torso([70,112],4),knee:[105,143],ankle:[104,188],toe:[123,193],knee2:[68,157],ankle2:[60,200],toe2:[79,205]};
  const retreat = {...torso([134,112],6),...lead,knee:[152,155],knee2:[130,159],ankle2:[94,184],toe2:[108,198]};
  const forward = [start,advance,stride,low];
  const reverse = [stepUp,retreat,stride,low];
  const lower = ['knees','Lower the back knee','Bend both legs. Keep the front knee in line with its toes and stop just above the floor.'];
  const stepForward = ['feet','Stride forward','Start with feet hip-width apart. Step forward, keeping space between your feet from side to side.'];
  const balance = ['hips','Stay centered','Keep your hips level and facing forward. Let the back heel lift while the front foot stays flat.'];
  const stepBack = ['feet','Step back','Leave one foot planted. Reach the other leg back and land on the ball of the foot.'];
  guide('Lunge|Forward lunge', forward, [
    stepForward,balance,lower,['feet','Push back','Push through your front foot to return to your starting stance. Repeat on the other side.']
  ]);
  function otherLeg(p) {
    return {...p,knee:p.knee2,ankle:p.ankle2,toe:p.toe2,knee2:p.knee,ankle2:p.ankle,toe2:p.toe};
  }
  guide('Alternating lunge|Alternating lunges', [start,advance,stride,low,stride,advance,start,
    ...[advance,stride,low,stride,advance].map(otherLeg)
  ], [stepForward,balance,lower,['feet','Switch legs','Push back to your starting stance. Pause until balanced, then step forward with the opposite leg.']],
  {loop:true,seconds:7});
  guide('Reverse lunge', reverse, [
    stepBack,balance,lower,['hips','Drive forward','Press through the whole front foot to bring the rear leg forward and stand tall.']
  ]);
  for (const side of ['left','right']) {
    const chamber = {...stepUp,knee2:[182,136],ankle2:[168,178],toe2:[187,182]};
    const extend = {...stepUp,knee2:[188,127],ankle2:[209,167],toe2:[228,160]};
    const kick = {...stepUp,knee2:[189,122],ankle2:[231,138],toe2:[240,121]};
    const sequence = [low,stride,retreat,stepUp,chamber,extend,kick];
    const lifted = side==='right' ? sequence.map(p=>p.knee2 ? otherLeg(p) : p) : sequence;
    guide('Reverse lunge kick · '+side, lifted, [
      ['feet','Step back','Step the '+side+' foot back, keeping your other foot planted and your hips facing forward.'],
      lower,['knees','Drive the knee up','Rise through the front foot. Bring your '+side+' knee forward and up.',4],
      ['feet','Extend and bring it back','Kick forward at a comfortable height. Keep a soft knee, bend it again and step back into the lunge.']
    ], {seconds:5,scenes:[null,null,null,{poses:lifted.slice(4)}]});
  }
  // Follow the pelvis forward, like a camera tracking a walking lunge.
  const walk = [
    {...torso([100,110]),knee:[108,156],ankle:[100,200],toe:[119,205],knee2:[120,152],ankle2:[95,189],toe2:[113,197]},
    {...torso([100,114],5),knee:[108,160],ankle:[78,193],toe:[95,204],knee2:[132,148],ankle2:[135,193],toe2:[154,198]},
    otherLeg(stride),otherLeg(low),otherLeg(stride),
    {...torso([100,114],7),knee:[107,160],ankle:[66,179],toe:[77,195],knee2:[123,155],ankle2:[118,200],toe2:[137,205]}
  ];
  const steps = [...walk,...walk.map(otherLeg)];
  const walkUp = ['feet','Step through','Drive through your front leg to rise. Bring the rear foot past it into your next stride.'];
  guide('Walking lunge|Walking lunges', steps, [stepForward,balance,lower,walkUp], {loop:true,seconds:7});
  const looseArms = p => ({...p,elbow:add(p.shoulder,0,32),hand:add(p.shoulder,0,63)});
  guide('Dumbbell walking lunge|Dumbbell walking lunges', steps.map(looseArms), [
    ['hands','Carry the dumbbells','Hold one weight on either side with palms facing in. Keep your arms long and the weights still.'],
    stepForward,balance,lower,walkUp
  ], {weight:'dumbbells',gripStyle:'neutral',loop:true,seconds:7});
  guide('Barbell split squat', [stride,low].map(backBar), [
    rack,grip,['feet','Stagger your stance','Plant your front foot and set the back foot on its toes. Keep both feet in place through the set.'],
    lower,['hips','Rise in place','Drive up through your front foot. Keep your hips square to the front, then switch sides after the set.']
  ], {weight:'bar',yaw:38,pitch:6});
  const benchFoot = {ankle2:[48,155],toe2:[30,161]};
  guide('Bulgarian split squat|Rear foot elevated split squat', [
    {...torso([115,119],10),...lead,...benchFoot,knee:[139,159],knee2:[93,160]},
    {...torso([106,150],16),...lead,...benchFoot,knee:[153,156],knee2:[81,189]}
  ], [
    ['feet','Support the back foot','Rest the top of one foot on a stable low bench. Step far enough forward to keep your front heel down.'],
    ['hips','Load the front leg','Face forward and lean slightly from the hips. Most of your weight stays on the front foot.'],
    lower,['feet','Stand through the front foot','Push through the floor to rise. Use the back leg for balance and switch sides after the set.']
  ], {props:[[10,169,58,169,10,48],[18,172,18,206],[50,172,50,206]]});

  // The bar travels close to the legs through each hinge.
  function pull(hip,knee,lean,barX) {
    const p = torso(hip,lean);
    const hand = [barX,p.shoulder[1]+Math.sqrt(64**2-(barX-p.shoulder[0])**2)];
    return {...p,...floor,knee,hand,elbow:[(hand[0]+p.shoulder[0])/2,hand[1]-32]};
  }
  const locked = pull([100,108],[100,155],0,114);
  const passing = pull([70,123],[105,155],44,117);
  const dead = [pull([69,141],[113,157],63,118),passing,locked];
  const setup = {...front(100,139),shoulder:[121,112],head:[100,91],elbow:[125,144],hand:[128,175],
    knee:[114,160],ankle:[114,200],toe:[124,205]};
  const deadSetup = [
    {front:true,yaw:12,pitch:13,poses:[{...setup,ankle:[109,200],toe:[117,205]},setup]},
    {front:true,yaw:8,pitch:9,poses:[{...setup,elbow:[130,144],hand:[139,175]},setup]}
  ];
  const plant = ['feet','Line up with the bar','Stand about hip-width apart with the bar over the middle of each foot.'];
  const overhand = ['hands','Grip just outside your legs','Wrap both thumbs around the bar. Keep your arms long and draw the bar toward your legs.'];
  const finish = ['hips','Finish tall','Bring your hips through until you stand upright. Keep your ribs over your hips and avoid leaning back.'];
  guide('Deadlift|Conventional deadlift|Barbell deadlift', dead, [
    plant,overhand,['back','Take up the slack','Bend your hips and knees to reach the bar. Brace with a long spine and build tension before it leaves the floor.'],
    ['knees','Push the floor away','Let your chest and hips rise together. Keep the bar close as it passes your knees.',1],
    finish,['hips','Reset on the floor','Send your hips back, then bend your knees once the bar clears them. Set it down under control.']
  ], {weight:'bar',scenes:deadSetup,yaw:39,pitch:6});
  guide('Rack pull|Rack pulls', [passing,locked], [
    ['hands','Set the pins','Rest the bar on level rack pins around knee height. Stand close and take an even grip just outside your legs.'],
    ['back','Brace before lifting','Push your hips back and soften both knees. Take tension on the bar with your arms straight.'],
    finish,['hips','Return to the rack','Hinge back and lower the bar to both pins. Let it settle before you lift again.']
  ], {weight:'bar',yaw:38,pitch:6,props:[-49,49].flatMap(z=>[
    [[148,95,z],[148,206,z],5],[[90,146,z],[148,146,z],6],[[86,206,z],[157,206,z],5]
  ])});
  const hinge = ['hips','Send the hips back','Push your hips behind you while keeping your spine long. Stop when you feel a stretch along the backs of your thighs.'];
  const slide = ['hands','Stay close','Let the weight follow your thighs and shins. Keep your arms straight and stop before your back rounds.'];
  guide('Romanian deadlift|RDL|Barbell Romanian deadlift', [
    locked,pull([75,118],[106,155],37,118),pull([64,130],[104,155],61,116)
  ], [
    ['hands','Start standing','Hold the bar against the front of your thighs with a closed grip just outside your legs.'],
    ['knees','Soften both knees','Keep a small knee bend throughout. Let the hips travel back as the bar descends.'], hinge,slide,finish
  ], {weight:'bar',yaw:37,pitch:6});
  const stiff = [locked,pull([77,114],[100,155],35,114),pull([63,122],[97,155],71,111)];
  const longLegs = ['knees','Keep the legs long','Place your feet about hip-width apart. Keep the knees nearly straight without forcing them back.'];
  guide('Stiff-legged deadlift|Stiff leg deadlift', stiff, [overhand,longLegs,hinge,slide,finish], {weight:'bar',yaw:37,pitch:6});
  guide('Dumbbell stiff-legged deadlift|Dumbbell stiff leg deadlift', stiff, [
    ['hands','Set the dumbbells','Stand with a dumbbell in each hand just in front of your thighs. Keep your shoulders away from your ears.'],
    longLegs,hinge,slide,finish
  ], {weight:'dumbbells'});
  guide('Single-leg deadlift|Single-leg Romanian deadlift|Single leg RDL', [
    {...looseArms(standing),knee2:[96,154],ankle2:[82,196],toe2:[101,198]},
    {...looseArms(torso([90,111],35)),...floor,knee:[105,155],knee2:[64,150],ankle2:[37,186],toe2:[52,199]},
    {...looseArms(torso([83,116],77)),...floor,knee:[110,156],knee2:[41,126],ankle2:[-3,135],toe2:[2,154]}
  ], [
    ['feet','Balance on one foot','Plant the whole foot and soften the knee. Lift your other foot clear of the floor.'],
    ['hips','Hinge and reach back','Tip forward from the hip as the free leg reaches behind you. Keep both hip bones facing the floor.'],
    ['back','Lengthen through the crown','Let your arms hang under your shoulders. Stop before you lose your balance or round your back.',2],
    ['hips','Drive up','Press through your standing foot to bring your torso upright. Switch legs after the set.']
  ]);
  const bow = [[[100,108],100,0],[[81,116],107,32],[[68,126],106,61]];
  const soft = ['knees','Unlock your knees','Stand about hip-width apart and keep a slight bend in both knees.'];
  guide('Good morning|Bodyweight good morning', bow.map(([hip,x,lean]) => ({
    ...torso(hip,lean),...floor,knee:[x,155],elbow:arc(hip,34,lean-17),hand:arc(hip,12,lean+45)
  })), [
    soft,['hands','Find your hip crease','Rest your hands at the front of your hips. Fold at that crease while keeping your feet flat.'], hinge,finish
  ]);
  guide('Prisoner good morning', bow.map(([hip,x,lean]) => {
    const p=torso(hip,lean);
    return {...p,...floor,knee:[x,155],elbow:arc(p.shoulder,14,lean-57),hand:arc(p.head,12,lean-117)};
  }), [
    ['hands','Rest your fingertips','Touch your fingertips lightly behind your ears. Keep your elbows wide and avoid pulling your neck.'],
    soft,hinge,['head','Follow the torso','Let your gaze travel toward the floor so your neck stays aligned with your back.'],finish
  ]);
  guide('Back extension|45 degree back extension', [-45,-75,-105,-130].map(lean => {
    const p=torso([80,120],lean);
    return {...p,knee:[113,153],ankle:[145,185],toe:[131,199],elbow:arc(p.shoulder,30,lean+210),hand:arc(p.shoulder,17,lean-125)};
  }),[
    ['hips','Adjust the pad','Set the pad just below your hip crease so you can bend freely. Secure your ankles and fold your arms.'],
    ['back','Hinge over the pad','Lower from your hips with a long spine. Stop when you feel tension in your hamstrings.'],
    ['hips','Return to a straight line','Squeeze your glutes until shoulders, hips and heels line up. Stop there without arching higher.']
  ], {reverse:true,yaw:-20,props:[[93,147,111,165,18,46],[100,153,100,207,7],[142,175,153,186,9,47],[123,195,140,206,8,46]]});

  const mat = {props:[[0,205,190,205,4]]};
  const supine = {head:[18,190],shoulder:[42,190],elbow:[74,196],hand:[104,198],fingers:[117,198,24],fingers2:[117,198,-24]};
  const base = {...supine,hip:[106,194],knee:[131,154],ankle:[146,197],toe:[165,201]};
  const bridge = {...base,hip:[102,166],knee:[146,149]};
  const bridgeFeet = ['feet','Set the feet','Lie on your back. Plant your feet hip-width apart, close enough that your shins are nearly vertical at the top.'];
  const bridgeLift = ['hips','Lift from the hips','Press through your feet and squeeze your glutes until your thighs and torso form a straight line.',1];
  const bridgeBrace = ['core','Keep the ribs down','Breathe out as you lift. Stop before your lower back starts to arch.'];
  guide('Glute bridge|Hip bridge', [base,bridge], [
    bridgeFeet,['shoulders','Stay grounded','Keep your shoulders and head on the mat, arms resting by your sides.'],
    bridgeLift,bridgeBrace,['hips','Lower slowly','Keep your knees in line with your feet as your hips return to the mat.',0]
  ], mat);
  guide('Glute bridge hold', [{...bridge,hip:[103,169]},bridge], [
    bridgeFeet,bridgeLift,['core','Hold the line','Keep your hips level, ribs down and feet planted. Breathe steadily as you hold.']
  ], mat);
  guide('Single-leg glute bridge', [base,bridge].map(p=>({...p,knee2:add(p.hip,-10,-46),ankle2:add(p.hip,34,-49),toe2:add(p.hip,38,-68)})), [
    bridgeFeet,['knees','Raise one knee','Bring one knee above your hip and keep that leg bent. Let the other foot bear your weight.'],
    ['hips','Press and lift','Press through the planted foot. Squeeze that glute and stop when your hips line up with the supporting thigh.',1],
    ['core','Resist the twist','Keep both sides of your pelvis level as you lower. Switch legs after the set.']
  ], mat);
  const walkout = [
    {knee:[146,149],ankle:[146,197],toe:[165,201]},
    {knee:[147,154],ankle:[166,196],toe:[183,188]},
    {knee:[149,164],ankle:[181,198],toe:[196,185]}
  ];
  guide('Hamstring walkout|Glute bridge walkout', [[0,0],[1,0],[1,1],[2,1],[2,2]].map(([a,b]) => ({
    ...bridge, ...walkout[a],knee2:walkout[b].knee,ankle2:walkout[b].ankle,toe2:walkout[b].toe
  })), [
    bridgeFeet,['hips','Lift into a bridge','Squeeze your glutes and keep the pelvis level as you raise your hips.'],
    ['feet','Walk out on your heels','Lift your toes. Take small alternating steps away from your hips while maintaining the bridge.'],
    ['knees','Walk back in','Before your knees straighten fully or hips drop, take small steps back to the start.']
  ], {seconds:6,props:[[0,205,200,205,4]]});
  guide('Hip thrust|Barbell hip thrust', [
    {head:[26,128],shoulder:[42,146],hip:[96,180],knee:[134,153],ankle:[155,194],toe:[174,199],elbow:[71,154],hand:[99,165]},
    {head:[19,138],shoulder:[42,146],hip:[106,148],knee:[153,150],ankle:[155,194],toe:[174,199],elbow:[74,146],hand:[104,133]}
  ], [
    ['shoulders','Brace on the bench','Use a stable bench. Rest the lower edge of your shoulder blades against its padded edge.'],
    ['hands','Steady the bar','Center a padded bar across your hip crease. Hold it with both hands to prevent rolling.'],
    ['feet','Plant both feet','Start about hip-width apart. Adjust until your shins are close to vertical at the top.'],
    ['hips','Drive the bar up','Squeeze your glutes and lift until shoulders, hips and knees line up. Keep your chin gently tucked.',1],
    ['core','Control the return','Keep your ribs down. Pivot on your upper back as your hips descend.',0]
  ], {weight:'bar',yaw:35,pitch:17,props:[[-12,160,45,160,9,56],[0,165,0,203],[37,165,37,203]]});
  const lying = {head:[17,174],shoulder:[41,156],shoulder2:[41,190],hip:[105,172],hip2:[105,192],elbow:[60,176],hand:[81,196],
    elbow2:[10,190],hand2:[-18,192],fingers:[94,196,30],fingers2:[-30,192,0],knee2:[152,193],ankle2:[197,194],toe2:[201,194]};
  guide('Side-lying leg raise|Side lying hip abduction', [90,72,54].map(angle=>({
    ...lying,knee:arc(lying.hip,47,angle),ankle:arc(lying.hip,92,angle),toe:arc(lying.hip,96,angle)
  })), [
    ['shoulders','Lie on your side','Rest your head on the lower arm. Stack your shoulders and place the top hand in front for balance.'],
    ['hips','Stack the hips','Extend both legs in line with your torso. Keep your top hip directly over the lower one.'],
    ['feet','Reach through the heel','Lift your top leg without rolling back or turning the toes up. Pause, lower slowly and switch sides.']
  ], {front:true,props:[[-28,202,209,202,4,79]]});
  guide('Bent-leg hip abduction and adduction', [[12,140],[30,139],[45,136]].map(([span,y])=>({
    ...front(100,107),elbow:[128,75],hand:[132,106],knee:[100+span,y],ankle:[114,163],toe:[114,181]
  })), [
    ['hips','Lie on your back','From above, check that your hips are level. Bend both knees and place your feet on the mat.'],
    ['knees','Open both knees','Let both thighs move apart from the hips, keeping the feet in place. Stop before your pelvis rocks.'],
    ['core','Draw back together','Exhale and bring the knees toward each other while your trunk stays quiet.']
  ], {front:true,overhead:true});

  // The knee remains at the machine pivot while the roller follows the shin.
  const seat = {head:[66,66],shoulder:[67,90],elbow:[74,121],hand:[85,150],hip:[75,153],knee:[122,153]};
  const chair = [[51,80,61,167,9,42],[61,167,115,167,10,43],[68,169,68,205],
    [[85,150,-25],[85,165,-25],5],[[85,150,25],[85,165,25],5],[[85,165,-25],[85,165,25],4]];
  function curl(p,angles,side) {
    return angles.map(a => {
      const ankle=arc(p.knee,45,a);
      const pad=arc(arc(p.knee,37,a),10,a+side);
      return {...p,ankle,toe:arc(ankle,19,a-86),pivot:[...p.knee,25],
        pad:[...pad,25],pad2:[...pad,p.ankle2?5:-25]};
    });
  }
  const roller = [['pivot','pad',4],['pad','pad2',14,14]];
  const pivot = ['knees','Align the pivot','Adjust the seat so your knees line up with the machine’s pivot. Hold the handles.'];
  const extension = curl(seat,[178,148,119,95],-90);
  guide('Leg extension|Seated leg extension', extension, [
    pivot,['feet','Set the roller','Position the roller across your lower shins, just above your ankles. Keep your toes facing forward.'],
    ['hips','Stay in the seat','Keep your back against the pad and your thighs resting on the seat.'],
    ['knees','Extend and lower','Straighten your knees smoothly. Briefly squeeze your thighs and lower slowly without swinging the weight.']
  ], {grasp:true,props:[...chair,...roller]});
  guide('Single-leg extension', curl({...seat,ankle2:[109,196],toe2:[128,201]},[178,148,119,95],-90), [
    pivot,['feet','Set one shin','Place the roller just above one ankle. Rest the other foot clear of the roller.'],
    ['knees','Extend one knee','Straighten the working leg smoothly while both thighs stay on the seat.'],
    ['hips','Lower and switch','Lower slowly, keeping your hips level. Let the weight settle before changing sides.']
  ], {grasp:true,props:[...chair,...roller]});
  guide('Leg curl|Seated leg curl|Seated hamstring curl', curl(seat,[95,126,159,192],90), [
    pivot,['feet','Fit the pads','Place the roller behind your lower legs just above the heels. Secure the thigh pad.'],
    ['knees','Curl underneath','Bend your knees to draw your heels down and under the seat. Keep your hips planted.'],
    ['hips','Control the release','Ease your legs toward straight while keeping your pelvis against the seat.']
  ], {grasp:true,props:[...chair,[89,140,113,140,8,40],...roller]});
  const prone = {head:[186,148],shoulder:[162,141],elbow:[169,172],hand:[188,196],hip:[99,131],knee:[54,144]};
  guide('Lying leg curl|Prone leg curl', curl(prone,[278,318,358,382],90), [
    ['knees','Line up the knees','Lie face down with your knees near the edge of the pad, aligned with the pivot. Grasp the handles.'],
    ['feet','Set the roller','Place it on the backs of your lower legs, just above the heels.'],
    ['hips','Stay on the bench','Press your thighs into the pad as you curl your heels toward your glutes. Avoid lifting your hips.'],
    ['knees','Lower the roller','Let your knees straighten slowly. Maintain tension until the next curl.']
  ], {grasp:true,props:[[60,158,100,144,9,42],[100,144,155,154,9,42],[111,148,111,202],
    [143,159,188,196,5],[[188,196,-28],[188,196,28],5],...roller]});
  const supported = {...standing,elbow:[126,61],hand:[156,65],knee2:[104,155],ankle2:[104,200],toe2:[123,205]};
  guide('Standing leg curl', curl(supported,[186,224,263,284],90), [
    ['hands','Take support','Hold the machine handles. Keep the standing leg slightly bent and your hips facing forward.'],
    ['feet','Position the pad','Set the roller behind the working ankle and align the knee with the machine pivot.'],
    ['knees','Fold the knee','Curl your heel up behind you. Keep the thigh still, then slowly lower the heel and switch legs.']
  ], {grasp:true,props:[[156,60,156,206],[[156,65,-28],[156,65,28],5],[[156,155,0],'pivot',5],...roller]});
  const pressure = ['knees','Press smoothly','Push the platform away with the whole foot. Keep the knee tracking over the toes and stop just short of locking it.'];
  const control = ['hips','Limit the descent','Bend the knees under control. Stop before your lower back rounds or your hips lift off the pad.'];
  const seatBack = ['back','Set the seat','Adjust the stops. Rest your back and pelvis against the pad and grip the handles.'];
  const plateFeet = ['feet','Set your feet','Place both feet about shoulder-width apart on the platform with your heels supported.'];
  const press = [
    {knee:[90,114],ankle:[134,123]}, {knee:[100,117],ankle:[145,117]}, {knee:[114,128],ankle:[155,110]}
  ].map(p=>({head:[26,91],shoulder:[40,110],hip:[80,160],elbow:[58,137],hand:[84,155],...p,
    toe:add(p.ankle,-10,-17),rail:add(p.ankle,-12,-36),end:add(p.ankle,23,16)}));
  const pressProps = [[24,104,74,173,10,45],[74,173,108,156,9,45],['rail','end',8,60],
    [[84,155,24],[74,173,24],5],[[84,155,-24],[74,173,-24],5]];
  guide('Leg press|45 degree leg press', press,[seatBack,plateFeet,pressure,control],{grasp:true,yaw:-24,pitch:16,props:pressProps});
  guide('Single-leg press|Unilateral leg press',press.map(p=>({...p,knee2:[126,172],ankle2:[129,217],toe2:[148,222]})),[
    seatBack,['feet','Set one foot','Use a machine designed for single-leg work. Center one foot in line with that hip and rest the other clear of the sled.'],
    pressure,['hips','Stay square','Lower only as far as both hips stay level on the seat. Secure the sled before changing sides.']
  ],{grasp:true,yaw:-24,pitch:16,props:[...pressProps,[119,226,157,226,6,44],[77,173,120,226,6]]});
  guide('Inverted leg press|Vertical leg press', [
    {knee:[73,150],ankle:[108,121]},{knee:[80,147],ankle:[108,112]},{knee:[94,143],ankle:[108,100]}
  ].map(p=>({...supine,hip:[106,188],...p,toe:add(p.ankle,-19,0),rail:add(p.ankle,-46,-9),end:add(p.ankle,24,-9)})), [
    ['back','Use a vertical press','Set the safety stops before loading. Lie back on the pad and hold the handles.'],plateFeet,
    ['knees','Press straight up','Push evenly through both feet. Keep your knees in line with your toes and avoid snapping them straight.'],
    control,['hands','Secure the platform','Re-engage both safety catches before moving your feet off the platform.']
  ],{yaw:-24,pitch:-10,props:[[0,204,123,204,11,59],[137,55,137,203,4],['rail','end',8,60]]});
  for(const out of [true,false]) {
    const direction = out ? 1 : -1;
    const sequence = (out ? [18,33,47] : [47,33,18]).map(span=>({
      ...front(100,124),elbow:[129,92],hand:[128,121],knee:[100+span,144],ankle:[100+span,189],toe:[110+span,194],
      pad:[100+span+direction*10,129],pad2:[100-span-direction*10,129]
    }));
    guide(out?'Hip abduction|Seated hip abduction':'Hip adduction|Seated hip adduction',sequence,[
      ['hips','Set the machine','Sit tall against the backrest. Choose a comfortable starting width and hold the handles.'],
      ['knees','Fit the pads','Place the pads against the '+(out?'outsides':'insides')+' of your thighs just above the knees. Rest your feet on the supports.'],
      out ? ['knees','Press outward','Move both thighs apart evenly. Pause before your pelvis starts to tip.']
          : ['knees','Draw inward','Squeeze the pads toward each other with both thighs. Keep your hips centered.'],
      ['back','Slow the return','Stay against the backrest as you ease the pads back to the starting position.']
    ],{front:true,grasp:true,pitch:18,props:[[74,139,126,139,11,36],[100,144,100,199],
      [[83,95,-16],[117,95,-16],78,9],[[72,121,14],[72,139,14],5],[[128,121,14],[128,139,14],5],
      ['pad','padEnd',11,17],['pad2','padEnd2',11,17],['rest','restEnd',5,28],['rest2','restEnd2',5,28],
      ['padEnd',out?'restEnd':'rest',4],['padEnd2',out?'rest2':'restEnd2',4]]});
  }

  const kneeling = {knee:[75,194],ankle:[30,190],toe:[16,202]};
  const nordic = [0,23,47,72].map(angle => {
    const p = torso(arc(kneeling.knee,47,angle),angle);
    const elbow = arc(p.shoulder,32,angle+155);
    const hand=arc(elbow,31,angle+53);
    const fingers=arc(hand,14,angle+18);
    const band=arc(arc(p.shoulder,15,angle+180),13,angle+90);
    return {...p,...kneeling,elbow,hand,fingers:[...fingers,24],fingers2:[...fingers,-24],
      band:[...band,18],band2:[...band,-18]};
  });
  const secure = ['feet','Secure your ankles','Kneel on a pad with a partner firmly holding both ankles down or use a Nordic bench.'];
  const align = ['hips','Move in one line','Tighten your glutes and brace. Keep your knees, hips and shoulders in line.'];
  const resist = ['knees','Resist the descent','Pivot forward from your knees. Slow the fall with your hamstrings and keep your hands ready.'];
  const assist = ['hands','Catch and reset','Catch yourself with both hands before you lose control. Push off the mat to help you rise.',3];
  const anchor = [[9,206,210,206,4],[25,181,39,182,10,48]];
  guide('Nordic curl|Nordic hamstring curl',nordic,[secure,align,resist,assist],{props:anchor,seconds:5});
  guide('Banded Nordic curl|Band assisted Nordic curl',nordic,[
    secure,['chest','Set the assist','Attach an intact band to a secure high anchor behind you. Position it across your chest, well below your neck.'],
    align,resist,assist
  ],{props:[...anchor,[4,39,4,206],[[4,39],'band',3],[[4,39],'band2',3],['band','band2',3]],seconds:5});
  guide('Glute-ham raise|GHR', [0,30,60,90].map(angle=>{
    const p=torso(arc(kneeling.knee,47,angle),angle);
    return {...p,...kneeling,toe:[30,209],elbow:arc(p.shoulder,29,angle+154),hand:arc(p.shoulder,9,angle+90)};
  }),[
    ['feet','Set the footplate','Secure your ankles between the rollers. Press both soles into the footplate and position your thighs just above the knees on the pad.'],
    align,['knees','Extend under control','Cross your arms. Slowly straighten your knees until your body approaches horizontal.'],
    ['hips','Curl back up','Keep your hips extended as you press your feet into the platform and bend your knees to rise.']
  ], {props:[[23,170,23,218,7,49],[34,179,43,179,9,49],[34,199,43,199,9,49],[72,211,96,211,23,47],[80,212,80,246],[23,218,23,246]],seconds:5});

  const up = {...torso([111,96]),knee:[111,143],ankle:[111,188],toe:[119,205]};
  const calfFeet = ['feet','Plant the forefeet','Stand about hip-width apart. Keep pressure across the balls of your feet as your heels rise.'];
  const calfKnees = ['knees','Keep the knees quiet','Keep both legs long without locking your knees. Rise straight up through your ankles.'];
  const calfReturn = ['feet','Lower slowly','Pause at the top, then lower your heels without bouncing or rolling the ankles outward.',0];
  guide('Calf raise|Standing calf raise|Straight-leg calf raise', [standing,up],[calfFeet,calfKnees,calfReturn]);
  guide('Calf raise hold',[{...up,...torso([109,98]),knee:[109,145],ankle:[109,190]},up],[
    calfFeet,calfKnees,['hips','Hold the height','Keep your hips over your feet and hold your heels up. Breathe steadily, then lower both heels gently.']
  ]);
  for (const side of ['left','right']) {
    const raises = [
      {...supported,knee2:[93,154],ankle2:[65,189],toe2:[83,196]},
      {...up,elbow:[129,58],hand:[156,65],knee2:[104,142],ankle2:[76,177],toe2:[94,184]}
    ];
    guide('Single-leg calf raise ('+side+')',side==='right' ? raises : raises.map(otherLeg),[
      ['hands','Steady yourself','Rest your fingertips on a firm support and balance on your '+side+' foot. Bend the free leg.'],
      ['knees','Stay tall','Keep the supporting leg long with a soft knee. Keep your hips level.'],
      ['feet','Lift and lower','Rise onto the ball of your '+side+' foot. Pause and lower the heel in a slow, straight path.']
    ], {grasp:true,props:[[156,53,156,206,5],[[156,65,-28],[156,65,28],5]]});
  }
  guide('Seated calf raise',[
    {...seat,ankle:[122,198],toe:[141,203],pad:[113,141]},
    {...seat,knee:[121,141],ankle:[132,185],toe:[141,203],pad:[113,129]}
  ], [
    ['feet','Place your forefeet','Rest the balls of your feet on the platform with your heels free to move.'],
    ['knees','Adjust the pad','Fit the pad across your lower thighs, just above your knees. Lift the pad and release the catch.'],
    ['feet','Lift your heels','Press through both forefeet to raise your heels. Pause, lower slowly and re-engage the catch when done.']
  ],{grasp:true,props:[...chair,[136,211,158,211,7,52],[[37,146],'pad',7],['pad','padEnd',16,16]]});
  guide('Leg press calf raise', [
    {...press[2],rail:[134,63],end:[159,100]},
    {...press[2],toe:[158,91],rail:[147,61],end:[172,98]}
  ], [
    ['back','Set the safeties','Use a leg press approved for calf raises. Set the stops and keep your back and hips supported.'],
    ['feet','Secure the forefeet','Set both forefeet firmly on the lower platform, with heels free. Check your grip before loading.'],
    ['knees','Keep a soft bend','Hold the knee angle still. Push through the balls of your feet to move the platform.'],
    ['feet','Ease the heels down','Pause and lower slowly to a comfortable stretch. Keep both forefeet secure throughout.']
  ],{grasp:true,yaw:-24,pitch:16,props:pressProps});
  guide('Hip rotation|Hip circles',[[0,-2],[12,1],[0,5],[-12,1]].map(([x,y])=>({
    ...apart,...front(100+x,114+y),elbow:[131+x/2,81],elbow2:[69+x/2,81],hand:[113+x,107+y],hand2:[87+x,107+y],
    head:[100,27],shoulder:[121,51],shoulder2:[79,51],knee:[118+x/2,157],knee2:[82+x/2,157],
    ankle:[124,200],toe:[135,205],ankle2:[76,200],toe2:[65,205]
  })),[
    ['feet','Set a stable base','Stand a little wider than shoulder width and soften your knees. Rest your hands on your hips.'],
    ['hips','Trace a circle','Move your hips forward, sideways, back and around in a small comfortable circle.'],
    ['shoulders','Reverse direction','Keep your shoulders quiet and your feet on the floor. Repeat the circle the other way.']
  ],{front:true,loop:true});
  guide('Knee rotation|Knee circles',[[0,-3],[6,0],[0,4],[-6,0]].map(([x,y])=>({
    ...front(100,119+y),shoulder:[120,74+y],head:[100,54+y],elbow:[120,105+y],hand:[112+x,134+y],hand2:[88+x,134+y],
    knee:[109+x,160+y],knee2:[91+x,160+y],ankle:[110,200],toe:[114,205]
  })),[
    ['feet','Bring the feet close','Stand with both feet flat and parallel. Bend slightly at the knees and hips.'],
    ['knees','Make a small circle','Move both knees together in a small, gentle circle. Keep the motion easy and avoid forcing a twist.'],
    ['hips','Reverse smoothly','Allow a little movement at the hips and ankles. Repeat in the opposite direction.']
  ],{front:true,loop:true});
  const march = [
    {...torso([100,115],11),knee:[136,145],ankle:[122,188],toe:[141,192],knee2:[92,162],ankle2:[65,198],toe2:[84,205]},
    {...torso([100,115],11),knee:[120,158],ankle:[125,200],toe:[144,205],knee2:[85,160],ankle2:[61,197],toe2:[79,205]},
    {...torso([100,109],11),knee:[105,156],ankle:[100,200],toe:[119,205],knee2:[113,154],ankle2:[79,183],toe2:[98,190]}
  ];
  guide('Banded sled pull',[...march,...march.map(otherLeg)],[
    ['feet','Check the cuffs','Attach both ankle cuffs to the sled with rated bands. Use a clear lane, light resistance and an even pull on both sides.'],
    ['hips','Face away from the sled','Walk forward to take up slack. Lean slightly forward with a braced trunk and level hips.'],
    ['knees','March forward','Drive one knee forward, plant the foot, then alternate. Keep your steps short enough to control the band tension.']
  ],{props:[[-60,204,-10,204,8],[-36,173,-36,202,6],[-51,192,-22,192,10],[[-10,201],'ankle',3],[[-10,201],'ankle2',3]],loop:true,seconds:3});
}
