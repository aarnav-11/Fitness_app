{
  const guide = (names, poses, steps, options) => registerGuide(names, poses, steps, {...options,depth:depthCore});

  function depthCore(scene, p) {
    const name = scene.baseName;
    const pair = (joint,z,z2=z) => { p[joint][2]=z; p[joint+'2'][2]=z2; };
    const width = (joint,z) => pair(joint,z,-z);
    if (scene.overhead) {
      // Height above the mat. Keep grounded limbs fixed while rotating the torso or pelvis.
      if (name==='Heel tap' || name==='Butterfly side crunch' || name==='Frog crunch') {
        const curled = !scene.openKnees;
        p.head[2]=curled?34:0;
        pair('shoulder',curled?20:0);
        pair('elbow',curled?6:-5);
        pair('hand',-6);
        pair('knee',name==='Heel tap'?40:p.knee[0]>130?29:43);
        pair('ankle',name==='Heel tap'?-5:4);
        pair('toe',-8);
      }
      return;
    }
    if (scene.front) return;
    if (name==='Crunch' || name==='Sit-up') {
      width('elbow',23);
      width('hand',3);
      p.fingers=[p.hand[0]-7,p.hand[1]-3,-13];
      p.fingers2=[p.hand2[0]-7,p.hand2[1]-3,13];
    } else if (name==='Weighted decline crunch') {
      width('hand',9);
    } else if (name==='Frog crunch' || name==='Butterfly side crunch') {
      width('knee',43); width('ankle',6); width('toe',5);
    } else if (name==='Russian twist') {
      width('hand',5);
    } else if (name==='Hanging leg raise') {
      width('hand',26);
    } else if (name==='Ab wheel rollout') {
      width('hand',13); width('elbow',17);
    } else if (name==='Alternating standing plank') {
      for (const s of ['', '2']) {
        const [x,y,z]=p['hand'+s];
        p['fingers'+s]=[x+3,y-15,z];
      }
    } else if (name==='Shoulder tap' || name==='Single-leg V-up' || name==='Sit-up with cross punch' || name==='Bicycle crunch') {
      for (const s of ['', '2']) {
        const side = s ? -1 : 1;
        const hand=p['hand'+s], elbow=p['elbow'+s];
        if (name==='Shoulder tap') {
          const t = (107-hand[1])/50;
          hand[2]=side*(23-40*t);
          elbow[2]=side*(25-20*t);
        } else if (name==='Single-leg V-up') {
          const t = Math.max(0,hand[0])/115;
          hand[2]=side*(24-34*t);
          elbow[2]=side*(25-20*t);
        } else if (name==='Sit-up with cross punch') {
          const t = Math.max(0,hand[0]-103)/44;
          hand[2]=side*(13-17*t);
          elbow[2]=side*(22-13*t);
        } else {
          const t = Math.max(0,elbow[0]-45)/18;
          elbow[2]=side*(31-22*t);
          hand[2]=side*14;
          p['fingers'+s]=[p.head[0]-6,p.head[1]-7,side*12];
        }
      }
    }
    // Bend the wrists at floor contact. Keep a fingertip path when one hand comes up.
    if (scene.palms) {
      for (const s of ['', '2']) {
        const hand=p['hand'+s], elbow=p['elbow'+s];
        if (hand[1]>=104) hand[1]=103;
        const [x,y,z]=hand;
        p['fingers'+s] = name==='Thread the needle' && !s && z<0 ? [x+1,105,z-14]
          : y===103 ? [x+14,105,z] : hand.map((v,i)=>v+(v-elbow[i])*.4);
      }
    }
  }

  // Floor contact is at y = 112. Angles for straight legs run up from the mat.
  const mat = {props:[[0,113,212,113,3]]};
  const palmsDown = {...mat,palms:true};
  const fromAbove = {front:true,overhead:true,roll:90,yaw:-31,pitch:-20};
  const profile = (...poses) => ({...mat,front:false,overhead:false,roll:0,yaw:30,pitch:12,loop:false,poses});
  const far = points => Object.fromEntries(Object.entries(points).map(([joint,p])=>[joint+'2',p]));
  function leg(degrees, x=100, y=100) {
    const angle = degrees * Math.PI / 180;
    const point = d => [x+d*Math.cos(angle), y-d*Math.sin(angle)];
    return {knee:point(47), ankle:point(92), toe:point(108)};
  }

  const flat = {head:[12,98], shoulder:[36,100], elbow:[68,104], hand:[99,104], hip:[100,100]};
  const bent = {knee:[130,64], ankle:[157,104], toe:[176,110]};
  const tabletop = {knee:[100,53], ankle:[145,53], toe:[162,53]};
  const curl = {head:[27,61], shoulder:[44,78], elbow:[73,89], hand:[103,98]};
  const fold = {head:[71,16], shoulder:[76,40], elbow:[105,51], hand:[134,63]};
  const sit = {head:[44,32], shoulder:[58,52], elbow:[89,57], hand:[120,60], hip:flat.hip};
  const crossArms = {elbow:[65,96], hand:[49,84]};
  const start = {...flat, ...bent, ...crossArms};
  const curled = {...start, ...curl, elbow:[74,81], hand:[61,67]};
  const plant = ['feet','Set your base','Lie on your back. Bend your knees and plant both feet about hip-width apart.'];
  const crunch = ['shoulders','Curl your shoulders','Exhale and bring your lower ribs toward your hips until your shoulder blades clear the mat.'];
  const uncurl = ['head','Lower smoothly','Keep space under your chin. Slowly lower your shoulders and head together.'];
  guide('Crunch|Abdominal crunch', [start,curled], [
    plant,
    ['hands','Rest your hands','Bring your hands together on your chest and let your neck relax.'],
    crunch, uncurl
  ],{...mat,grasp:true});

  const sitting = {...start, ...fold, elbow:[95,64], hand:[91,42]};
  guide('Sit-up', [start,curled,{...sit,...bent,elbow:[86,67],hand:[76,47]},sitting], [
    plant,
    ['hands','Rest your hands','Bring your hands together on your chest and keep your chin gently tucked.'],
    ['core','Sit up','Exhale and curl up, then bend at your hips to sit tall. Keep both feet down.'],
    ['back','Roll down','Lean back and lower your spine onto the mat a little at a time.']
  ],{...mat,grasp:true});

  const guard = {...sitting,elbow:[90,67],hand:[99,38],elbow2:[98,64],hand2:[103,35]};
  const punch = {shoulder:[85,39],elbow:[115,36],hand:[144,34]};
  const boxStart = {...start,elbow:[64,101],hand:[55,71]};
  const boxMid = {...sit,...bent,elbow:[85,68],hand:[88,39]};
  guide('Sit-up with cross punch',[boxStart,boxMid,guard,{...guard,...punch,shoulder2:[72,42]},guard,boxMid,boxStart,boxMid,guard,{...guard,...far(punch),shoulder:[72,42]},guard,boxMid], [
    plant,
    ['hands','Bring your guard up','Hold your fists near your chin. Curl up until you are sitting tall.'],
    ['shoulders','Punch across','Turn your chest slightly and send one fist across your body. Leave a soft bend at the elbow.'],
    ['core','Recover and switch','Draw the fist back before rolling down. Lead with the other hand on the next sit-up.']
  ],{...mat,grasp:true,loop:true,seconds:7});

  guide('Weighted decline crunch', [
    {head:[12,137], shoulder:[34,126], elbow:[63,116], hand:[45,106], hip:[90,99], knee:[120,63], ankle:[154,92], toe:[173,91]},
    {head:[16,101], shoulder:[39,110], elbow:[70,105], hand:[53,90], hip:[90,99], knee:[120,63], ankle:[154,92], toe:[173,91]}
  ],[
    ['feet','Secure your legs','Set a gentle decline. Hook your feet under the rollers and settle your hips on the bench.'],
    ['hands','Keep the load close','Start unloaded. When ready, hold a light plate against your chest with both hands.'],
    ['core','Curl your upper back','Draw your ribs toward your pelvis. Stop with your hips still in contact with the pad.',1],
    ['head','Uncurl slowly','Keep your neck relaxed and lower your shoulders back onto the bench.',0]
  ],{weight:'plate',yaw:16,props:[[0,157,144,87,9],[106,107,106,157,6],[[154,80,-28],[154,80,28],12,12]]});

  // Overhead views make side bends, hip circles and cross-body reaches visible.
  const overhead = {head:[100,20], shoulder:[120,44], hip:[111,107], hip2:[89,107], elbow:[126,75], hand:[132,106],
    knee:[117,129], ankle:[119,151], toe:[119,166]};
  const bend = {...overhead,head:[120,25],shoulder:[134,52],shoulder2:[95,47],elbow:[140,83],hand:[137,114],elbow2:[77,72],hand2:[69,102]};
  function mirror(pose) {
    const points = {...pose};
    for (const [key,[x,y,...z]] of Object.entries(pose)) {
      const other = key === 'head' ? key : key.endsWith('2') ? key.slice(0,-1) : key+'2';
      points[other] = [200-x,y,...z];
    }
    return points;
  }
  const heels = {...overhead,ankle:[136,124],toe:[138,142],knee:[131,115]};
  const sideBend = {...bend,ankle:heels.ankle,toe:heels.toe,knee:heels.knee,knee2:[69,115],ankle2:[64,124],toe2:[62,142]};
  const reach = ['hands','Reach along the mat','Reach toward one heel by shortening that side of your waist. Keep your arms long.'];
  const switchBend = ['core','Pass through center','Return to the middle and bend toward the other side. Keep your shoulder blades lifted.'];
  const heelSetup = profile({...flat,...bent},{...flat,...bent,...curl});
  guide('Heel tap|Heel tap crunch|Alternating heel touches',[heels,sideBend,heels,mirror(sideBend)],[
    ['feet','Bring your heels close','Lie face up with knees bent. Place your heels just beyond your fingertips.'],
    crunch, reach, switchBend
  ],{...fromAbove,loop:true,scenes:[heelSetup,heelSetup]});

  const butterfly = {knee:[143,126], ankle:[107,144], toe:[105,160]};
  const frog = {...flat,knee:[125,78],ankle:[146,99],toe:[161,103]};
  const openKnees = {...fromAbove,openKnees:true,poses:[{...overhead,knee:[113,126],ankle:[111,144],toe:[111,160]},{...overhead,...butterfly}]};
  guide('Butterfly side crunch',[{...overhead,...butterfly},{...bend,...butterfly}, {...overhead,...butterfly},mirror({...bend,...butterfly,knee2:[57,126],ankle2:[93,144],toe2:[95,160]})],[
    ['knees','Open your knees','Lie face up, bring the soles of your feet together and let both knees relax outward.'],
    crunch,
    ['hands','Reach to one side','Slide one hand toward the same-side knee. Keep both hips on the mat.'],
    switchBend
  ],{...fromAbove,loop:true,scenes:[openKnees,profile(frog,{...frog,...curl})]});

  const sideRest = {head:[12,83],shoulder:[36,65],shoulder2:[36,103],elbow:[44,40,14],hand:[24,64],elbow2:[59,106,23],hand2:[81,106,44],
    hip:[100,80],hip2:[100,102],knee:[142,82,21],knee2:[142,102,21],ankle:[182,87],ankle2:[182,105],toe:[184,88,18],toe2:[184,105,18]};
  const sideCurl = {...sideRest,head:[29,48],shoulder:[39,42],shoulder2:[53,81],elbow:[51,15,14],hand:[28,34]};
  for (const side of ['right','left']) {
    const opposite = side === 'right' ? 'left' : 'right';
    const poses = [sideRest,sideCurl];
    guide('Side crunch · '+side, side==='left' ? poses : poses.map(mirror), [
      ['hips','Stack your hips','Lie on your '+opposite+' side with your knees gently bent. Stack your hips and rest your lower arm on the mat.'],
      ['hands','Support your head','Touch your '+side+' temple lightly with your fingertips. Leave your neck relaxed.'],
      ['core','Shorten your '+side+' side','Lift your upper ribs toward your '+side+' hip. Keep your chest facing forward.',1],
      ['shoulders','Ease down','Let your waist lengthen as you lower your shoulders without rolling back.',0]
    ],{...mat,front:true});
  }

  guide('Frog crunch',[frog,{...frog,...curl,knee:[99,67],ankle:[125,76],toe:[142,81],hand:[106,85]}],[
    ['knees','Make a diamond','Lie back with your soles together and knees comfortably apart.'],
    ['core','Bring both ends in','Curl your shoulders up as you bring the open knees toward your ribs. Keep your feet together.',1],
    ['hips','Unfold slowly','Lower your hips, heels and shoulders with control. Keep the range small if your back begins to arch.',0]
  ],{...mat,scenes:[{...openKnees,props:[]}]});

  const legsUp = {...flat,...leg(90)};
  const low = {...flat,...leg(12)};
  const mid = {...flat,...leg(51)};
  const lifted = {...flat,hip:[94,88],...leg(94,94,88)};
  const brace = ['back','Anchor your back','Lie face up with arms at your sides. Exhale and gently draw your lower back toward the mat.'];
  const raise = ['feet','Lift together','Bring your legs up over your hips. Keep a slight bend in your knees if needed.'];
  const lower = ['core','Lower under control','Lower your legs slowly. Stop before your back starts to arch and lift again.'];
  const lift = ['hips','Lift your tailbone','Use a small pelvic curl to lift your hips just off the mat. Keep your weight off your neck.'];
  const settle = ['hips','Settle softly','Lower your pelvis to the mat before the next rep. Keep your legs quiet.'];
  guide('Leg raise|Lying leg raise',[legsUp,mid,low],[brace,raise,lower],mat);
  guide('Hip lift',[legsUp,lifted],[brace,raise,lift,settle],mat);
  guide('Leg raise with hip lift',[low,mid,legsUp,lifted],[brace,raise,lift,
    ['core','Separate the movements','Set your hips down first, then lower both legs only as far as you can keep your back steady.']
  ],{...mat,seconds:5});

  const reverse = {...flat,...tabletop};
  const tabletopSetup = profile({...flat,...bent},reverse);
  const roll = {...flat,hip:[95,91],knee:[74,49],ankle:[118,39],toe:[135,35]};
  const kneesUp = ['knees','Stack your knees','Bend your knees over your hips with your shins parallel to the mat.'];
  guide('Reverse crunch',[reverse,roll],[brace,kneesUp,
    ['hips','Roll your pelvis','Exhale and curl your tailbone toward your ribs. Let your knees move a little closer without swinging.',1],
    ['knees','Return to center','Roll down slowly until your knees are back above your hips.',0]
  ],mat);
  guide('Reverse crunch with hip lift',[reverse,roll,{...lifted,knee:[82,42],ankle:[108,5],toe:[118,-10]}],[brace,kneesUp,
    ['hips','Curl inward','Roll your pelvis up, drawing your knees toward your chest.',1],
    ['feet','Reach up','Extend your legs partway toward the ceiling. Keep your shoulders heavy.',2],
    ['core','Reverse the motion','Fold your knees and ease your hips back down. Pause with knees above hips.']
  ],mat);

  const circleStart = {...overhead,elbow:[126,75,-5],hand:[132,106,-7],knee:[111,105,46],ankle:[111,147,46],toe:[111,163,46]};
  const circleSide = {...circleStart,shoulder2:[80,44],elbow2:[74,75,-5],hand2:[68,106,-7],hip:[122,103,2],hip2:[100,107,2],
    knee:[130,99,48],knee2:[110,100,48],ankle:[136,140,50],ankle2:[116,141,50],toe:[139,156,50],toe2:[119,157,50]};
  const circleTop = {...circleStart,knee:[110,86,54],ankle:[110,127,62],toe:[110,144,62],hip:[111,99,8],hip2:[89,99,8]};
  for(const side of ['right','left']) {
    const right = side === 'right';
    guide('Reverse crunch circle · '+side,[circleStart,right ? mirror(circleSide) : circleSide,circleTop,right ? circleSide : mirror(circleSide)],[
      ['knees','Start in tabletop','Lie on your back with knees bent over hips. Keep your knees together and arms by your sides.'],
      ['hips','Start toward the '+side,'Shift both knees slightly to your '+side+'. Keep your shoulders planted.'],
      ['core','Trace a small circle','Curl the hips toward your ribs, sweep the knees to the other side and settle back in the middle.']
    ],{...fromAbove,loop:true,scenes:[tabletopSetup]});
    const single = angle => ({...flat,...leg(right ? angle : 90),...far(leg(right ? 90 : angle))});
    guide('Single-leg lower · '+side,[single(90),single(51),single(12)],[brace,raise,
      ['feet','Lower your '+side+' leg','Keep the opposite foot pointing up as you lower the '+side+' heel. Stop before your back lifts.'],
      ['hips','Bring it back','Keep both hips heavy and bring the moving leg back beside the other one.']
    ],mat);
  }

  const hollow = {...flat,...curl,elbow:[13,68],hand:[-18,61],...leg(23)};
  const hollowCue = ['shoulders','Reach long','Curl your shoulder blades up. Reach overhead only as far as your lower back can stay in contact with the mat.'];
  guide('Hollow body hold|Hollow hold',[hollow,{...hollow,shoulder:[45,76],head:[28,59],...leg(25)}],[brace,hollowCue,
    ['feet','Hover and breathe','Hold your feet above the floor. Raise your legs or bend your knees to keep your back steady as you breathe.']
  ],mat);

  const kick = (p,a,b) => ({...p,...leg(a),...far(leg(b,105,98))});
  const flutter = ['feet','Alternate small kicks','Move one foot up as the other moves down. Kick from your hips and keep your knees soft.'];
  const flutterRange = ['core','Find your height','Raise your feet higher if your back arches. Keep breathing as you switch legs.'];
  guide('Flutter kick|Flutter kicks',[kick(flat,12,30),kick(flat,30,12)],[brace,flutter,flutterRange],{...mat,seconds:1.4});
  guide('Hollow flutter kicks',[kick(hollow,18,34),kick(hollow,34,18)],[brace,hollowCue,flutter,flutterRange],{...mat,seconds:1.4});

  const bug = {...reverse,elbow:[36,68],hand:[36,37]};
  const bugReach = (a,b) => ({...bug,...a,...far({...tabletop,elbow:bug.elbow,hand:bug.hand,...b})});
  const backArm = {elbow:[6,89], hand:[-23,78]};
  const midArm = {elbow:[18,74], hand:[0,49]};
  const midLeg = {knee:[127,62],ankle:[170,72],toe:[186,76]};
  const bugStart = ['hands','Reach up','Lie on your back. Reach straight up over both shoulders with palms facing each other.'];
  guide('Dead bug hold',[bug,{...bug,hand:[36,35],shoulder:[36,98],knee:[102,53]}],[bugStart,kneesUp,
    ['back','Stay steady','Exhale gently to keep your ribs down. Hold your arms and legs still while breathing freely.']
  ],mat);
  guide('Dead bug',[bug,bugReach(midArm,midLeg),bugReach(backArm,leg(16)),bugReach(midArm,midLeg),bug,bugReach(midLeg,midArm),bugReach(leg(16),backArm),bugReach(midLeg,midArm)],
    [bugStart,kneesUp,
      ['back','Reach in opposition','Lower one arm behind you and extend the opposite leg. Stop before your low back lifts from the mat.'],
      ['core','Reset and change sides','Return to center, pause, then reach with the other arm and leg. Keep your hips still.']
    ],{...mat,loop:true,seconds:7});

  guide('Guitar leg with arm reach',[bug,bugReach(midArm,{knee:[117,57],ankle:[154,83],toe:[167,95]}),
    bugReach(backArm,{knee:[121,58],ankle:[134,101],toe:[152,106]})],[bugStart,kneesUp,
    ['feet','Lower a bent leg','Keep one knee above your hip. Lower the other heel in an arc while reaching the opposite arm overhead.'],
    ['core','Draw back in','Return the arm and leg together. Shorten the reach if your back lifts. Repeat on the other side.']
  ],mat);

  const bike = {...reverse,...curl,elbow:[45,47],hand:[31,61],elbow2:[45,47],hand2:[31,61]};
  const bikeBend = {knee:[80,58],ankle:[124,62],toe:[141,64]};
  const bikeReach = {shoulder:[55,69],elbow:[63,43],hand:[38,57]};
  const bikeTurn = {...bike,head:[32,57],shoulder:[39,78,17],shoulder2:[39,78,-17]};
  guide('Bicycle crunch|Bicycle crunches',[bike,{...bikeTurn,...bikeBend,...far({...leg(16),...bikeReach})},bike,
    {...bikeTurn,...bikeReach,...leg(16),...far(bikeBend)}],[
    ['hands','Lift your shoulders','Rest your hands lightly beside your ears. Lift your shoulders and bring your knees above your hips.'],
    ['shoulders','Cross and extend','Turn one shoulder toward the opposite knee as the other leg reaches forward. Keep your elbows open.'],
    ['core','Pedal smoothly','Pass through the middle and switch sides. Keep your low back supported and your chin free.']
  ],{...mat,grasp:true,yaw:40,pitch:16,loop:true,seconds:3.6});

  const hundred = {...curl,...leg(43),hip:flat.hip};
  guide('Pilates hundred',[hundred,{...hundred,elbow:[76,79],hand:[107,81]}],[
    ['core','Curl and hold','Lie face up. Lift your shoulders, keeping your lower back supported and your neck relaxed.'],
    ['feet','Choose your leg angle','Reach both legs diagonally up. Bend your knees over your hips if your back starts to lift.'],
    ['hands','Pump your arms','Reach toward your heels and pump both arms in small strokes. Breathe in for five pumps and out for five.']
  ],{...mat,seconds:0.7});

  const vStart = {...flat,...leg(0),elbow:[5,102],hand:[-26,102]};
  const vMid = {...curl,hip:flat.hip,...leg(33),elbow:[49,46],hand:[57,16]};
  const vTop = {...sit,elbow:[87,40],hand:[115,28],...leg(70)};
  const longLeg = leg(0);
  const singleV = (p,swap) => {
    const reach = {elbow:p.elbow,hand:p.hand};
    const rest = p===vTop ? {elbow:[27,61],hand:[1,77]} : {elbow:[14,88],hand:[-16,95]};
    return swap ? {...p,...longLeg,...far({...leg(p===vTop ? 70 : 33),...rest})}
      : {...p,...rest,...far({...longLeg,...reach})};
  };
  guide('Single-leg V-up',[vStart,singleV(vMid,false),singleV(vTop,false),singleV(vMid,false),vStart,singleV(vMid,true),singleV(vTop,true),singleV(vMid,true)],[
    ['back','Start long','Lie face up with legs extended. Reach past your head without arching your back.'],
    ['core','Fold at the hips','Lift one leg and curl your chest up as you breathe out. Keep the other leg long on the mat.'],
    ['hands','Reach across','Bring the opposite hand toward the lifted shin. Lower slowly, then repeat on the other side.']
  ],{...mat,loop:true,seconds:6});

  const star = {...overhead,elbow:[145,24,-4],hand:[170,6,-6],knee:[134,148],ankle:[157,187,-5],toe:[165,200,-5]};
  const starReach = {...star,head:[95,24,20],shoulder:[119,46,19],shoulder2:[79,45,6.25],elbow:[126,44,50],hand:[129,43,80],elbow2:[55,24,-4],hand2:[30,6,-6],
    knee2:[75,139,30],ankle2:[64,168,63],toe2:[57,177,76]};
  const cross = {...star,head:[89,37,44],shoulder:[111,57,41],shoulder2:[78,49,13.75],elbow:[90,82,53],hand:[68,104,69],elbow2:[58,29,-4],hand2:[33,10,-6],
    knee2:[70,117,42],ankle2:[56,119,84],toe2:[48,120,98]};
  guide('Starfish crunch',[star,starReach,cross,starReach,star,mirror(starReach),mirror(cross),mirror(starReach)],[
    ['feet','Make a star','Lie on your back. Spread both legs and reach your arms out diagonally overhead.'],
    ['hands','Reach diagonally','Curl one shoulder up toward the opposite foot as that leg lifts. Reach toward your shin.'],
    ['hips','Unfold','Lower to the star position and switch diagonals. Keep your pelvis steady as you reach.']
  ],{...fromAbove,yaw:-40,pitch:-32,loop:true,seconds:5});

  const tucked = {...sit,knee:[113,55],ankle:[157,64],toe:[174,67],elbow:[88,64],hand:[118,72]};
  const extended = {...curl,hip:flat.hip,...leg(18)};
  const balance = ['hips','Find your balance','Sit with knees bent. Lean back slightly on your sitting bones and lift your chest.'];
  guide('Extend to tuck|Knee tuck to extension',[tucked,{...sit,...leg(28),knee:[134,68],elbow:[86,68],hand:[115,79]},extended],[
    balance,
    ['feet','Reach away','Lean back as you extend both legs forward. Keep your heels hovering and your ribs down.'],
    ['knees','Draw in','Bring both knees toward your chest as your torso rises. Pause in balance before extending again.']
  ],mat);
  guide('Boat hold|Boat pose',[tucked,{...tucked,head:[46,31],shoulder:[60,51],ankle:[158,59],toe:[175,60]}],[
    balance,
    ['knees','Float your feet','Raise both shins until nearly parallel to the mat. Bend the knees more if your back rounds.'],
    ['hands','Hold and breathe','Reach your arms alongside your thighs. Keep your neck long and your chest lifted.']
  ],mat);
  guide('Lean-back pulses',[{...sit,...bent},{...sit,...bent,head:[35,42],shoulder:[53,57],elbow:[84,62],hand:[115,65]}],[
    balance,
    ['feet','Anchor your heels','Set your heels on the mat and reach your arms toward your knees.'],
    ['core','Pulse backward','Lean a few inches farther back and return. Keep your chest lifted and your feet still.']
  ],mat);

  const compress = {head:[115,16],shoulder:[107,40],elbow:[112,72],hand:[118,104],hip:flat.hip};
  guide('Core compression|Seated pike lift',[{...compress,...longLeg},{...compress,...leg(11)}],[
    ['feet','Sit long','Sit with both legs straight out together. Let your knees soften if needed.'],
    ['hands','Press down','Plant your hands beside your thighs. Tip your chest forward slightly and push into the floor.'],
    ['hips','Lift both heels','Draw your thighs toward your torso to float both heels. Lower gently without rocking back.']
  ],palmsDown);

  const twist = {...overhead,head:[100,50,67],shoulder:[120,64,48],elbow:[128,81,24],hand:[104,98,42],knee:[116,137,36],ankle:[119,163,-4],toe:[119,181,-8]};
  const turn = {...twist,head:[108,50,67],shoulder:[114,53,38],shoulder2:[86,75,58],elbow:[142,61,24],hand:[139,87,42],elbow2:[106,97,47],hand2:[133,91,42]};
  const leanBack = profile({...sitting,elbow:[90,68],hand:[109,50]},{...sit,...bent,elbow:[81,74],hand:[98,52]});
  guide('Russian twist',[twist,turn,twist,mirror(turn)],[balance,
    ['feet','Steady your legs','Keep your heels down and both knees pointing forward. Join your hands in front of your chest.'],
    ['chest','Turn through your ribs','Turn your chest to one side and let your hands follow. Keep both hips weighted.'],
    ['shoulders','Return through center','Turn smoothly through the middle toward the other side. Keep the range small enough to stay tall.']
  ],{...fromAbove,pitch:-36,loop:true,scenes:[leanBack,leanBack]});

  const wiper = {...overhead,elbow:[152,44,-5],hand:[183,44,-7],knee:[111,103,46],ankle:[111,143,46],toe:[111,160,46]};
  const wipe = {...wiper,hip2:[89,107,10],knee:[145,102,19],ankle:[145,143,19],toe:[145,160,19],knee2:[135,104,37],ankle2:[135,145,37],toe2:[135,162,37]};
  guide('Windshield wiper|Windshield wipers',[wiper,wipe,wiper,mirror(wipe)],[
    ['shoulders','Set a wide base','Lie on your back with your arms out in a T. Keep both shoulders against the mat.'],
    kneesUp,
    ['knees','Sweep to one side','Lower your bent knees together toward one side. Stop before the opposite shoulder lifts.'],
    ['core','Bring them back','Exhale to pull the knees through center. Pause before moving to the other side.']
  ],{...fromAbove,loop:true,seconds:6,scenes:[null,tabletopSetup]});

  const stand = {...overhead,head:[100,20,3],shoulder:[120,44,3],elbow:[142,65,12],hand:[112,59,28],knee:[116,154],ankle:[120,199],toe:[125,205]};
  const rotate = {...stand,head:[108,20,3],shoulder:[124,45,-8],shoulder2:[90,45,14],elbow:[150,62,-2],hand:[137,59,20],elbow2:[103,70,26],hand2:[130,59,36]};
  guide('Standing trunk rotation',[stand,rotate,stand,mirror(rotate)],[
    ['feet','Stand balanced','Stand with feet about shoulder-width apart. Soften both knees.'],
    ['hands','Relax your arms','Bring your hands near your chest. Stand tall with your ribs stacked over your hips.'],
    ['chest','Turn side to side','Turn your chest and gaze together through a comfortable arc. Return through center without forcing the end of the turn.']
  ],{front:true,loop:true});
  const open = {...stand,head:overhead.head,shoulder:overhead.shoulder,elbow:[149,39,4],hand:[117,26]};
  const march = {...open,head:[107.5,23,14],shoulder:[124,46,8.5],shoulder2:[85,46,19.5],elbow:[152,41,4],hand:[125,32,10],elbow2:[70,57,38],hand2:[91,39,18],
    knee:[119,133,37],ankle:[125,177,35],toe:[130,191,48],knee2:[84,154],ankle2:[80,199],toe2:[75,205]};
  const standingCross = {...open,head:[115,32,28],shoulder:[128,55,17],shoulder2:[94,60,39],elbow:[153,42,4],hand:[130,37,20],elbow2:[121,69,49],hand2:[103,42,36],
    knee:[121,89,43],ankle:[132,132,35],toe:[142,143,48],knee2:[84,154],ankle2:[80,199],toe2:[75,205]};
  guide('Standing elbow to knee',[open,march,standingCross,march,open,mirror(march),mirror(standingCross),mirror(march)],[
    ['hands','Open your elbows','Stand tall and touch your fingertips lightly to your temples.'],
    ['knees','March up','Shift onto one foot and bring the other knee toward your ribs. Keep the standing knee soft.'],
    ['elbows','Turn across','Rotate the opposite elbow toward your lifted knee. Keep your neck relaxed. Stand tall before switching.']
  ],{front:true,loop:true});

  const hang = {head:[100,20],shoulder:[100,44],hip:[100,108],elbow:[105,12],hand:[109,-18]};
  const grip = {...stand,head:overhead.head,shoulder:overhead.shoulder,elbow:[123,12,5],hand:[126,-18,9]};
  const chair = {...hang,elbow:[99,76],hand:[130,72]};
  const supports = [-24,24].flatMap(z => [[[78,85,z],[132,85,z],8],[[130,85,z],[130,64,z],5],[[58,226,z],[153,226,z],6]]);
  const raiseLegs = ['feet','Lift without swinging','Keep your legs together and lift them forward toward hip height. Bend your knees to shorten the lever.'];
  const slowDown = ['hips','Finish still','Lower your legs slowly. Let any swing settle before the next lift.'];
  guide('Hanging leg raise',[-90,-45,0].map(a=>({...hang,...leg(a,100,108)})),[
    ['hands','Take a secure grip','Use a stable overhead bar. Wrap your thumbs around it with hands just outside shoulder width.'],
    ['shoulders','Set your shoulders','Hang with straight arms and lightly engaged shoulders. Keep your ribs down.'],
    raiseLegs, slowDown
  ],{grasp:true,props:[[[109,-18,-63],[109,-18,63],5]],scenes:[{front:true,poses:[{...grip,hand:[136,-18,9]},grip],props:[[[37,-18,9],[163,-18,9],5]]}]});
  guide('Roman chair leg raise|Captain’s chair leg raise',[-90,-45,0].map(a=>({...chair,...leg(a,100,108)})),[
    ['elbows','Use the pads','Rest your forearms on the pads with elbows under shoulders. Hold the handles securely.'],
    ['back','Stay supported','Press gently down through your forearms and keep your back against the support.'],
    raiseLegs, slowDown
  ],{grasp:true,props:[[80,42,80,111,12],[74,47,74,226,6],[[74,85,-24],[74,85,24],6],[[74,226,-24],[74,226,24],6],...supports]});

  const high = {head:[189,43],shoulder:[165,46],elbow:[165,78],hand:[165,107],hip:[104,64],knee:[59,77],ankle:[16,90],toe:[25,108]};
  const plank = {head:[196,75],shoulder:[172,76],elbow:[172,105],hand:[203,103],hip:[108,82],knee:[61,87],ankle:[16,91],toe:[25,108]};
  const forearms = ['elbows','Press the floor away','Place your forearms parallel with elbows under shoulders. Extend your legs and tuck your toes.'];
  const palms = ['hands','Set a high plank','Plant both palms under your shoulders. Step back onto your toes and spread your feet for balance.'];
  const long = ['hips','Make a straight line','Gently squeeze your glutes and draw your ribs in. Line up your shoulders, hips and heels.'];
  guide('Plank|Forearm plank',[plank,{...plank,head:[196,73],shoulder:[172,74],hip:[108,81]}],[forearms,long,
    ['head','Stay long','Look down just beyond your hands. Keep breathing and stop the hold if your hips start to sag.']
  ],mat);
  guide('Plank saw|Body saw',[plank,{...plank,head:[186,77],shoulder:[162,78],hip:[98,82],knee:[51,87],ankle:[8,97]}],[forearms,long,
    ['shoulders','Glide back','Press your forearms down and shift your shoulders just behind your elbows. Pivot on your toes.',1],
    ['core','Pull forward','Draw your body forward as one piece until your shoulders are over your elbows again.',0]
  ],mat);
  guide('Plank knee drop',[plank,{...plank,hip:[111,91],knee:[67,106],ankle:[24,90],toe:[25,108]}],[forearms,long,
    ['knees','Bend gently','Soften both knees and lower them until they lightly touch the floor. Keep your toes tucked.',1],
    ['feet','Push back up','Press through your toes and tighten your thighs to straighten your legs again.',0]
  ],mat);
  const raised = {knee:[61,79],ankle:[16,75],toe:[17,92]};
  const alternatingLift = [plank,{...plank,...raised,...far({knee:plank.knee,ankle:plank.ankle,toe:plank.toe})},plank,{...plank,...far(raised)}];
  guide('Elbow plank leg lift|Plank leg lift',alternatingLift,[forearms,long,
    ['feet','Reach one heel back','Squeeze one glute and lift that leg a few inches. Keep your pelvis facing the mat.'],
    ['hips','Set it down','Return your toes to the floor without dipping your hips. Repeat with the other leg.']
  ],{...mat,loop:true});

  const tuck = {knee:[137,95],ankle:[93,100],toe:[76,105]};
  const stagger = {knee:[96,107],ankle:[55,91],toe:[38,96]};
  const support = {knee:high.knee,ankle:high.ankle,toe:high.toe};
  const drive = (p,right) => right ? {...high,...p,...far(support)} : {...high,...far(p)};
  guide('Mountain climber|Mountain climbers',[high,drive(stagger,true),drive(tuck,true),drive(stagger,true),high,drive(stagger,false),drive(tuck,false),drive(stagger,false)],[
    palms,
    ['knees','Drive one knee in','Bring one knee toward your chest. Keep your shoulders over your hands.'],
    ['hips','Change feet','Send the leg back and draw the other knee forward. Keep your hips low and steady as you alternate.']
  ],{...palmsDown,loop:true,seconds:2.4});
  for(const side of ['right','left']) {
    const right = side==='right';
    guide('Plank knee tuck · '+side,[high,drive(stagger,right),drive({...tuck,knee:[144,85],ankle:[102,99],toe:[86,102]},right)],[
      palms,
      ['knees','Tuck your '+side+' knee','Bend your '+side+' leg and bring the knee toward the same-side elbow. Keep the opposite foot planted.'],
      ['core','Reach back','Keep your ribs tucked and send your '+side+' foot back into plank. Pause before repeating on the same side.']
    ],{...palmsDown,yaw:right?24:156});
  }

  const touch = {elbow:[153,72],hand:[168,57]};
  const midway = {elbow:[141,66],hand:[168,81]};
  const post = {elbow:high.elbow,hand:high.hand};
  const tap = p => ({...high,...p,...far(post)});
  guide('Shoulder tap|Shoulder taps|Plank shoulder taps',[high,tap(midway),tap(touch),tap(midway),high,{...high,...far(midway)},{...high,...far(touch)},{...high,...far(midway)}],[
    palms,
    ['hips','Hold your hips square','Shift a little weight onto one hand. Widen your feet if you need more stability.'],
    ['hands','Touch and replace','Lift the free hand to the opposite shoulder. Replace it under its own shoulder before switching hands.']
  ],{...palmsDown,yaw:63,pitch:6,loop:true,seconds:4.5});
  const oneDown = {...high,shoulder:[168,62],shoulder2:[168,58],head:[191,59],hip:[106,73],knee:[60,82],
    elbow:[157,91],hand:[184,106],elbow2:[148,82],hand2:[165,107]};
  guide('Plank up-down|Commando plank|Up-down plank',[high,oneDown,plank],[
    palms,
    ['elbows','Lower one at a time','Bring one forearm down, then the other. Finish with elbows directly below shoulders.'],
    ['hands','Press up','Plant one palm under its shoulder and press up, then follow with the other hand.'],
    ['hips','Change the lead','Keep your hips level. Lead with the other arm next time.']
  ],palmsDown);

  const side = {...plank,head:[185,54],shoulder:[165,76],shoulder2:[159,37],hip:[103,81],hip2:[100,59],
    elbow:[165,107],hand:[165,107,31],elbow2:[129,41],hand2:[102,54,10],knee:[58,94],knee2:[57,74],ankle:[15,106],ankle2:[14,92],toe:[19,106],toe2:[18,92]};
  const sideSetup = ['elbows','Support one side','Lie on one side with your lower elbow under your shoulder. Stack your feet or stagger them for balance.'];
  const sideRise = ['hips','Lift your waist','Press into the forearm and the edge of your lower foot. Lift your hips into line with your shoulders and ankles.'];
  const sideLift = [{...side,hip:[104,101],hip2:[104,79],elbow2:[129,55],hand2:[105,76,10],knee:[57,101],knee2:[57,84]},side];
  guide('Side plank',[side,{...side,hip:[103,75],hip2:[100,53],hand2:[102,52,10]}],[sideSetup,sideRise,
    ['shoulders','Stack and hold','Keep the upper shoulder over the lower one. Stay long through your neck and breathe. Repeat on the other side.']
  ],{...mat,front:true,scenes:[null,{poses:sideLift}]});
  guide('Plank side thrust|Side plank hip lift',sideLift,
    [sideSetup,sideRise,['core','Dip and lift','Lower your hips a few inches. Use the underside of your waist to lift back up. Repeat on the other side.']],
    {...mat,front:true});

  const rev = {head:[20,38],shoulder:[42,46],elbow:[42,77],hand:[42,107],hip:[102,68],knee:[146,84],ankle:[189,100],toe:[196,82]};
  const seat = {...rev,head:[60,27],shoulder:[73,47],elbow:[57,77],hip:[109,100],knee:[148,87],ankle:[189,100]};
  const revHands = ['hands','Plant your palms','Sit with legs out long. Set both palms just behind your hips, fingers pointing forward or slightly out.'];
  const revLift = ['hips','Lift from the hips','Press through your heels and palms. Squeeze your glutes and lift your hips into a line with shoulders and heels.'];
  guide('Reverse plank lift|Reverse plank',[seat,rev],[revHands,revLift,
    ['shoulders','Lower smoothly','Keep your chest open and shoulders away from your ears. Bend at the hips to sit back down.',0]
  ],palmsDown);
  guide('Reverse plank tuck-up',[rev,{...rev,knee:[147,85],ankle:[190,101],knee2:[140,41],ankle2:[175,69],toe2:[190,78]},
    {...rev,knee:[147,85],ankle:[190,101],knee2:[112,22],ankle2:[154,39],toe2:[169,46]}],[revHands,revLift,
    ['knees','Draw one knee in','Keep one heel planted. Pull your other knee toward your chest while your hips stay lifted.'],
    ['feet','Extend and switch','Reach the moving foot back out and replace your heel. Alternate sides without letting your hips twist.']
  ],{...palmsDown,yaw:155,scenes:[{poses:[seat,rev]},{poses:[seat,rev]}]});

  const table = {head:[187,48],shoulder:[165,46],elbow:[165,77],hand:[165,107],hip:[103,59],knee:[103,106],ankle:[58,105],toe:[40,106]};
  guide('Cat-cow|Cat cow stretch',[{...table,spine:[134,52]},{...table,head:[181,63],shoulder:[164,44],spine:[134,40]},
    {...table,spine:[134,52]},{...table,head:[188,37],shoulder:[164,48],spine:[134,61]}],[
    ['hands','Start on all fours','Stack shoulders over wrists and hips over knees. Spread your fingers and look down.'],
    ['back','Round into cat','Breathe out, press the floor away and round your spine. Let your head follow the curve.',1],
    ['chest','Open into cow','Inhale and gently tip the pelvis forward. Let your chest move forward without tipping your head far back.',3]
  ],{...palmsDown,loop:true,seconds:8});

  const bird = {elbow:[197,45],hand:[228,44],knee2:[56,59],ankle2:[11,59],toe2:[-6,59]};
  const pulse = {elbow:[196,50],hand:[227,54],knee2:[56,64],ankle2:[12,69],toe2:[-5,71]};
  const reachBird = ['hands','Reach in opposite directions','Reach one arm forward and the opposite leg back. Stop at shoulder and hip height.'];
  const pulseBird = ['hips','Pulse with control','Lower the reaching arm and leg a few inches, then return to level. Keep your pelvis square. Switch sides after the set.'];
  const dog = p => ({...table,...p,...far(post)});
  const birdPlank = p => ({...high,...p,...far(post)});
  const extend = {elbow:[189,67],hand:[211,88],...far(post)};
  const dogReach = [table,{...table,...extend,knee2:[68,90],ankle2:[24,91],toe2:[7,91]},dog(bird)];
  const plankReach = [high,{...high,...extend,knee2:[57,72],ankle2:[12,80],toe2:[-4,83]},birdPlank(bird)];
  guide('Bird dog pulse',[dog(pulse),dog(bird)],[
    ['knees','Balance on all fours','Start with knees under hips and hands under shoulders. Look between your hands.'],reachBird,pulseBird
  ],{...palmsDown,scenes:[{poses:dogReach},{poses:dogReach},{seconds:2}]});
  guide('Bird dog plank pulse',[birdPlank(pulse),birdPlank(bird)],[palms,reachBird,pulseBird],
    {...palmsDown,scenes:[{poses:plankReach},{poses:plankReach},{seconds:2}]});
  guide('Bird dog',dogReach,[
    ['hands','Build your base','Place your hands beneath your shoulders and your knees beneath your hips.'],
    reachBird,['hips','Stay square','Pause briefly. Return your hand and knee to the floor and change sides without rocking your hips.']
  ],palmsDown);
  guide('Thread the needle',[table,{...table,shoulder:[155,66,17],elbow:[154,93,8],hand:[153,104,-21],shoulder2:[170,45,-17],elbow2:[174,76],hand2:[170,105],head:[185,60]},
    {...table,head:[177,89],shoulder:[148,100,10],elbow:[152,105,-20],hand:[156,106,-50],shoulder2:[164,68,-10],elbow2:[187,84],hand2:[170,105]}],[
    ['hands','Start on all fours','Place hands under shoulders and knees under hips.'],
    ['shoulders','Thread one arm through','Slide one arm palm up beneath the supporting arm. Turn your chest and lower your shoulder toward the mat.'],
    ['back','Unwind gently','Keep hips above the knees. Press into the planted hand and rotate back to center, then change sides.']
  ],{...palmsDown,yaw:137});

  const wall = {head:[144,35],shoulder:[136,57],elbow:[168,57],hand:[199,57],hip:[117,118],knee:[103,163],ankle:[90,206],toe:[109,211]};
  const wallReach = {elbow:[159,35],hand:[181,13]};
  const wallArm = {elbow:wall.elbow,hand:wall.hand};
  guide('Alternating standing plank',[wall,{...wall,...wallReach,...far(wallArm)},wall,{...wall,...far(wallReach)}],[
    ['hands','Lean into a wall','Place both palms on a wall at shoulder height. Walk your feet back until you lean forward in a straight line.'],
    ['core','Resist rotation','Press into one palm and reach the other arm overhead. Keep your ribs over your pelvis.'],
    ['hips','Alternate arms','Put the palm back before switching. Keep your hips square to the wall.']
  ],{yaw:-26,props:[[205,0,205,216,5,76],[66,216,205,216,4,76]],loop:true,seconds:5});

  const kneel = {knee:[64,106],ankle:[19,105],toe:[1,106]};
  guide('Ab wheel rollout|Ab rollout',[
    {...kneel,hip:[68,59],shoulder:[125,35],head:[147,28],elbow:[126,66],hand:[126,98]},
    {...kneel,hip:[89,66],shoulder:[149,44],head:[172,38],elbow:[165,71],hand:[180,98]},
    {...kneel,hip:[106,85],shoulder:[165,59],head:[187,52],elbow:[190,78],hand:[215,98]}
  ],[
    ['knees','Kneel on a mat','Grip both handles with straight wrists. Place the wheel beneath your shoulders.'],
    ['core','Brace before rolling','Gently tuck your ribs down and squeeze your glutes. Keep your elbows nearly straight.'],
    ['back','Roll a short distance','Let your shoulders and hips travel forward together. Stop before your lower back starts to dip.'],
    ['hands','Draw the wheel back','Press down through the handles and pull the wheel toward your knees as you return to the start.']
  ],{weight:'wheel',props:[[0,113,233,113,3],['hand','hand2',4]],seconds:5});
}
