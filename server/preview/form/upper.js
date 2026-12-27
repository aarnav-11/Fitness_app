{
  function guide(names,poses,steps,options) {
    registerGuide(names,poses,steps,{...options,depth:depthUpper});
  }
  function depthUpper(scene,p) {
    const name=scene.baseName;
    const pair=(key,z,far=z)=>{ p[key][2]=z; p[key+'2'][2]=far; };
    const spread=(key,z)=>pair(key,z,-z);
    if (scene.overhead) {
      pair('hand',52); pair('elbow',22);
      pair('knee',1); pair('ankle',-48); pair('toe',-53);
    } else if (scene.front) {
      if (p.knee[1]===126) {
        pair('knee',42); pair('ankle',43); pair('toe',60);
      }
      pair('elbow',7); pair('hand',12);
      if (['Cable fly','Pec deck','Seated cable fly','Reverse pec deck','Cable press-around'].includes(name)) {
        const z=Math.sqrt(Math.max(35,31**2-(p.elbow[0]-121)**2-(p.elbow[1]-44)**2));
        const reach=z+Math.sqrt(Math.max(35,31**2-(p.hand[0]-p.elbow[0])**2-(p.hand[1]-p.elbow[1])**2));
        pair('elbow',z,name==='Cable press-around'?2:z);
        pair('hand',reach,name==='Cable press-around'?4:reach);
      } else if (name==='Rear delt fly' || name==='Bent-over cable fly' || name==='Chest-supported rear delt raise') {
        p.head[2]=60; pair('shoulder',41); pair('knee',20);
        pair('elbow',43); pair('hand',46);
      } else if (name.includes('Arnold') && p.elbow[0]===116) {
        pair('elbow',21); pair('hand',26);
      } else if (p.hub) {
        pair('elbow',9); pair('hand',19); p.hub[2]=19;
      } else if (name==='Cross-body triceps extension' || name==='High cable lateral raise') {
        pair('elbow',13,3); pair('hand',22,5);
      }
    } else if (scene.weight==='bar' && p.shoulder[0]<90) {
      const width=/Close|JM|Skull|Floor/.test(name)?22:34;
      spread('hand',width); spread('elbow',width);
    } else if (scene.weight==='dumbbells' && p.shoulder[0]<90 && name.includes('press')) {
      const width=16+Math.max(0,p.elbow[1]-p.shoulder[1]+31)*.54;
      spread('hand',width); spread('elbow',width);
    } else if (scene.weight==='goblet' || scene.weight==='plate') {
      spread('hand',scene.weight==='plate'?10:5); spread('elbow',15);
    } else if (name==='Face pull' || name==='Cable rear delt pull') {
      spread('elbow',p.elbow[0]<100?44:19); spread('hand',p.elbow[0]<100?24:9);
    } else if (name==='Chest press' || name.endsWith('chest press')) {
      spread('elbow',p.elbow[0]<100?39:22); spread('hand',p.elbow[0]<100?38:18);
    } else if (name==='Dumbbell row' || name==='Kroc row') {
      pair('hand',30,-11);
    } else if (scene.weight==='handle' && !name.includes('Wide')) {
      spread('hand',13); spread('elbow',20);
    }
  }
  const stand = {head:[104,20], shoulder:[100,44], hip:[100,108], knee:[101,155], ankle:[100,200], toe:[119,205]};
  const seated = {...stand,knee:[147,109],ankle:[149,154],toe:[168,159]};
  const front = {...stand,head:[100,20],shoulder:[121,44],hip:[110,108],hip2:[90,108],knee:[114,155],ankle:[117,200],toe:[129,205]};
  const seat = [[87,124,134,124,10],[105,125,105,161,7],[88,161,122,161,6]];
  const backrest = [...seat,[83,116,83,44,10]];
  const arm = (pose,elbow,hand) => ({...pose,elbow,hand});
  const arc = ([x,y],degrees,r=31) => [x+r*Math.sin(degrees*Math.PI/180),y+r*Math.cos(degrees*Math.PI/180)];
  const brace = ['core','Keep your ribs steady','Brace gently and keep your ribs over your hips. Breathe without leaning back.'];

  // Bench press. Look down the length of the pad for hand spacing and shoulder placement.
  const pad = [[23,118,152,118,10],[39,121,39,155,8],[139,121,139,155,8],[23,156,54,156,5],[125,156,152,156,5]];
  const flat = {head:[41,100],shoulder:[66,100],hip:[130,100],knee:[176,101],ankle:[172,151],toe:[190,153]};
  const press = arm(flat,[66,69],[66,38]);
  const low = arm(flat,[88,116],[88,86]);
  const rack = arm(flat,[68,70],[43,49]);
  const hooks = [...pad,...[-51,51].flatMap(z=>[
    [[34,157,z],[34,34,z],5],[[34,54,z],[48,54,z],5],[[23,157,z],[49,157,z],5]
  ])];
  const overhead = {head:[100,19],shoulder:[120,45],hip:[110,109],hip2:[90,109],knee:[124,141],ankle:[126,145],toe:[132,163]};
  const overheadPad = [[[100,4,-18],[100,128,-18],39,10],[[45,34,-56],[155,34,-56],7],
    ...[48,152].map(x=>[[x,34,-56],[x,34,47],6])];
  const grip = (width,elbow) => arm(overhead,[100+elbow,69],[100+width,46]);
  const fromAbove = {front:true,overhead:true,matZ:false,upperBody:true,yaw:0,pitch:16,props:overheadPad};
  const shoulderView = {...fromAbove,poses:[{...grip(36,44),shoulder:[125,40]},grip(36,44)]};
  const gripView = {...fromAbove,poses:[grip(23,39),grip(34,44)]};
  const closeView = {...fromAbove,poses:[grip(34,44),grip(22,30)]};
  const unrack = [rack,arm(flat,[58,69],[50,39]),press];
  const descent = [press,arm(flat,[82,83],[77,52]),low];
  const setShoulders = ['shoulders','Set your shoulder blades','Draw your shoulder blades gently together and down against the pad. Keep space between your ears and shoulders.'];
  const feet = ['feet','Plant both feet','Set your feet about hip-width apart, flat on the floor under or slightly behind your knees. Keep both heels down.'];
  const glutes = ['hips','Keep your glutes on the pad','Settle your head, upper back and glutes onto the bench. Keep a comfortable low-back curve as you press through your feet.'];
  const hands = ['hands','Find an even grip','Use the bar markings to grip equally just outside shoulder width. Wrap your thumbs and adjust until your forearms are vertical at the bottom.'];
  const spot = ['head','Line up under the bar','Use a spotter or properly set safeties. Lie with your eyes under the racked bar. Start with a light load.'];
  const pressUp = ['hands','Press up and slightly back','Keep wrists over elbows and drive the bar back over your shoulders. After the last rep, guide it over both hooks before lowering it in.'];
  guide('Bench press|Barbell bench press|Flat bench press|Flat barbell bench press|Bench', descent, [
    spot,feet,glutes,setShoulders,hands,
    ['elbows','Lift clear of the hooks','Brace and straighten your arms to clear the hooks. Move the bar over your shoulders without reaching your shoulders off the pad.'],
    ['chest','Lower to your chest','Angle your elbows slightly toward your sides. Bring the bar down to your mid to lower chest with control. Avoid bouncing.'],
    pressUp
  ], {weight:'bar', props:pad, yaw:47, pitch:18, scenes:[
    {props:hooks,poses:unrack,pitch:7,yaw:16},
    {props:hooks,yaw:42,pitch:12,poses:[{...rack,ankle:[191,141],toe:[208,148]},rack]},
    {props:hooks,yaw:22,poses:[{...rack,hip:[129,94]},rack]},
    shoulderView,gripView,
    {props:hooks,poses:unrack},
    {showPath:true},
    {showPath:true,poses:descent.slice().reverse()}
  ]});
  guide('Close-grip bench press',descent,[
    spot,feet,glutes,setShoulders,
    ['hands','Use a shoulder-width grip','Wrap your thumbs around the bar. Keep wrists over elbows with room between your hands.'],
    ['chest','Lower with elbows tucked','Guide the bar toward your lower chest with elbows close to your sides and hips on the pad.'],pressUp
  ],{weight:'bar',props:pad,yaw:47,pitch:18,scenes:[{props:hooks,poses:unrack},null,null,shoulderView,closeView]});
  const noLegs = {knee:[177,100],ankle:[222,100],toe:[228,82]};
  guide('Larsen press', [{...press,...noLegs},{...low,...noLegs}], [
    spot, setShoulders, hands,
    ['feet','Take out leg drive','With a spotter helping you unrack a lighter load, extend your legs out in front. Keep your feet off the floor and hips on the bench.'],
    ['chest','Lower without rocking','Keep your trunk still as the bar meets your mid to lower chest. Hold your legs steady.'],pressUp
  ], {weight:'bar',yaw:47,pitch:18,props:pad});

  const incline = {...flat,head:[57,57],shoulder:[78,69]};
  const inclinePad = [[37,64,124,115,10],[124,118,152,118,10],[45,69,45,155,8],...pad.slice(2)];
  const dumbbellGrip = ['hands','Stack your wrists','Hold one dumbbell in each hand with thumbs wrapped. Keep each wrist straight and directly above its elbow.'];
  const dumbbellTop = ['chest','Press both weights up','Drive the weights up over your shoulders. Finish with straight arms, keeping the weights balanced and separate.'];
  for (const [name,body,props,cue] of [
    ['Dumbbell bench press|Flat dumbbell press|DB bench press',flat,pad,feet],
    ['Incline dumbbell press|Incline dumbbell bench press|Incline DB press',incline,inclinePad,
      ['feet','Set a low incline','Raise the back pad to a modest incline. Set your feet flat and keep your hips on the seat.']],
    ['Decline dumbbell press',{...flat,head:[42,118],shoulder:[67,113],knee:[171,80],ankle:[185,124],toe:[204,119]},
      [[26,136,161,106,10],[39,134,39,155,7],[146,108,146,155,7],[181,113,185,113,12],[159,107,181,113,5]],
      ['feet','Secure your legs','Use a decline bench with leg supports. Hook your legs securely and have a partner help with the dumbbell handoff.']]
  ]) {
    const [x,y] = body.shoulder, shift = body===incline?14:21;
    guide(name, [arm(body,[x,y-31],[x,y-62]),arm(body,[x+shift,y+13],[x+shift,y-18])], [
      cue,setShoulders,dumbbellGrip,
      ['elbows','Lower beside your chest','Angle your elbows slightly in from the shoulder line. Lower evenly until you feel a comfortable stretch.'],dumbbellTop
    ], {weight:'dumbbells',props});
  }
  for (const [name,smith,close] of [
    ['Incline bench press|Incline barbell bench press|Barbell incline press',false,false],
    ['Incline Smith bench press|Smith incline bench press',true,false],
    ['Close-grip incline bench press',false,true]
  ]) {
    const x=smith?87:78;
    guide(name, [arm(incline,[x,38],[x,7]),arm(incline,[smith?x:93,79],[smith?x:93,48])], [
      ['feet','Set the incline',smith?'Position a low incline bench so the guided bar meets your upper chest. Set the stops and plant both feet.':'Set a modest incline, plant both feet and keep your hips on the seat. Set safeties or use a spotter.'],
      setShoulders,close?['hands','Narrow the grip','Wrap your thumbs around the bar at about shoulder width. Keep wrists straight and elbows closer to your ribs.']:hands,
      ['chest','Lower to the upper chest','Unrack over your shoulders and bring the bar slowly toward the upper chest. Keep your forearms upright.'],
      ['elbows','Straighten both arms',smith?'Press along the rails. Turn the bar back into both catches after the last rep.':'Press up and back over your shoulders without lifting your hips. Return the bar to both hooks.']
    ], {weight:'bar',yaw:48,pitch:22,props:smith?[...inclinePad,[[87,0,-52],[87,155,-52],4],[[87,0,52],[87,155,52],4]]:inclinePad,
      scenes:[null,shoulderView,close?closeView:gripView]});
  }
  const lying = {...flat,head:[41,143],shoulder:[66,143],hip:[130,143],knee:[166,113],ankle:[194,150],toe:[213,155]};
  for (const floor of [false,true]) {
    const body = floor?lying:flat, y=body.shoulder[1];
    guide(floor?'Floor reset skull crusher':'Skull crusher|Skull crushers|Lying triceps extension',
      [arm(body,[60,y-31],[54,y-62]),arm(body,[52,y-28],[23,y-38]),arm(body,[46,y-24],[21,y-6])], [
        ['back',floor?'Lie on the floor':'Lie on the bench',floor?'Lie on your back with knees bent. Use a light bar with room for the plates to settle behind your head.':'Plant both feet and keep your head and upper back supported. Start with a light EZ bar.'],
        ['hands','Take a secure grip','Grip evenly with thumbs wrapped. Hold the bar just behind the shoulder line with arms extended.'],
        ['elbows','Fold at the elbows',floor?'Bend your elbows slowly until the plates settle on the floor behind your head. Reset without bouncing.':'Keep elbows pointing upward. Bend them to lower the bar past the crown of your head within a comfortable range.'],
        ['elbows','Extend smoothly','Keep your upper arms steady as you straighten your elbows. Keep the bar clear of your face.']
      ], {weight:'bar',props:floor?[[0,159,223,159,3]]:pad});
  }
  guide('JM press|Barbell JM press',[press,arm(flat,[91,80],[66,62])], [
    spot,['hands','Grip near shoulder width','Wrap both thumbs and start with a very light bar above your shoulders.'],
    ['elbows','Keep the elbows high','Bend your elbows and let them travel slightly forward. Stop with the bar above the upper chest, well clear of the throat.'],
    ['hands','Extend to the start','Straighten the elbows to return the bar over your shoulders. Shorten the range if the elbows feel strained.']
  ],{weight:'bar',props:pad,scenes:[null,closeView]});

  const split = {...stand,knee:[133,151],ankle:[144,196],toe:[163,201],knee2:[92,154],ankle2:[65,194],toe2:[84,201]};
  for (const cable of [false,true]) {
    const body=cable?split:seated;
    guide(cable?'Cable chest press':'Chest press|Machine chest press|Flat chest press|Seated chest press|Plate-loaded chest press',
      [arm(body,[78,66],[109,66]),arm(body,[129,54],[160,57])], [
        cable?['feet','Step forward','Set both pulleys near chest height. Face away, take a staggered stance and keep both feet planted.']:
          ['hips','Fit the seat','Adjust the seat so the handles meet mid-chest. Keep your feet flat and your back against the pad.'],
        ['hands','Align your grip','Wrap your thumbs. Keep wrists in line with your forearms and elbows slightly below your shoulders.'],
        ['chest','Press forward','Press both handles straight ahead without lifting your shoulders toward your ears.'],
        ['elbows','Return under control','Let the elbows bend until your chest feels a gentle stretch. Keep the weights from clashing.']
      ],{weight:'handle',props:cable?[[29,22,29,202,6],[[29,60],'hand',2]]:[...backrest,[[159,151],'hand',5]]});
  }

  for (const cable of [false,true]) {
    guide(cable?'Incline cable chest press':'Incline machine chest press',
      [arm(incline,[78,84],[99,61]),arm(incline,[95,42],[111,16])],[
        ['feet','Set the incline',cable?'Center an incline bench between two low pulleys. Take a handle in each hand and plant both feet.':'Adjust the seat so the handles start near your upper chest. Keep your feet flat and your back on the pad.'],
        setShoulders,
        ['hands','Press up and forward','Keep your wrists straight. Press both handles away from your upper chest without shrugging.'],
        ['elbows','Lower together','Bring the handles back slowly, keeping elbows slightly below shoulder height.']
      ],{weight:'handle',props:[...inclinePad,...(cable?[[[43,155,58],'hand',2],[[43,155,-58],'hand2',2]]:[[[139,131],'hand',5]])]});
  }

  const seatedFront = {...front,knee:[123,126],ankle:[126,170],toe:[139,175]};
  const stool = [[74,124,126,124,10],[100,128,100,176,7],[76,176,124,176,5]];
  for (const machine of [false,true]) {
    const body = machine?seatedFront:front;
    const poses=[arm(body,[149,54],[172,61]),arm(body,[142,58],[133,63]),arm(body,[120,56],[106,60])];
    const cues = [
      ['feet','Find your base',machine?'Sit with your back supported and feet flat. Adjust the handles to mid-chest height.':'Set the pulleys around chest height and take a small step forward. Stagger your feet.'],
      ['elbows','Soften the elbows','Hold a slight elbow bend as if hugging a wide barrel. Keep your shoulders away from your ears.'],
      ['hands','Sweep inward','Bring both hands together in front of your chest. Keep your wrists straight and the bend in your elbows steady.'],
      ['chest','Open slowly','Open your arms to a comfortable stretch, stopping before the shoulders roll forward.']
    ];
    const wires=[[[8,49],'hand2',2],[[192,49],'hand',2]];
    guide(machine?'Pec deck|Machine chest fly|Chest fly machine':'Cable fly|Cable chest fly|Cable crossover',poses,cues,
      {front:true,weight:'handle',props:machine?[...stool,[[148,0],'hand',4],[[52,0],'hand2',4]]:wires});
    if (machine) guide('Seated cable fly',poses,[['hips','Set the bench','Sit on a supported bench between chest-height pulleys. Plant both feet and keep your ribs steady.'],...cues.slice(1)],
      {front:true,weight:'handle',props:[...stool,...wires]});
  }
  const oneArm = {...front,elbow2:[75,75],hand2:[76,105]};
  guide('Cable press-around', [arm(oneArm,[149,55],[166,60]),arm(oneArm,[127,56],[112,60]),arm(oneArm,[106,55],[84,62])], [
    ['feet','Stand side-on','Set one pulley at chest height. Hold the handle in the nearer hand and take a staggered stance.'],
    ['core','Stay square','Keep your hips steady and a soft bend in your working elbow.'],
    ['hands','Reach across','Sweep the handle around your chest toward the opposite shoulder. Let the shoulder blade glide forward.'],
    ['chest','Unwind slowly','Open the arm to a gentle stretch. Repeat on the other side.']
  ],{front:true,props:[[[194,51],'hand',2]]});

  // Shoulder presses, raises and upper-back work.
  const bells = {weight:'dumbbells',front:true};
  const overheadPress = ['elbows','Press overhead','Drive both hands up over your shoulders. Let your shoulder blades rotate upward and keep your ribs down.'];
  const lowerPress = ['hands','Lower evenly','Bring the weights back beside your shoulders, keeping wrists stacked above elbows.'];
  for (const standing of [true,false]) {
    const body = standing?front:seatedFront;
    const base = standing?['feet','Stand tall','Set your feet about hip-width apart with knees soft.']:['hips','Sit tall','Plant both feet and sit upright on a bench. Keep your hips steady.'];
    const start = arm(body,[149,57],[149,26]), middle = arm(body,[153,39],[145,9]), top=arm(body,[127,13],[125,-18]);
    guide(standing?'Standing Arnold press':'Arnold press|Seated Arnold press',
      [arm(body,[116,69],[112,38]),start,middle,top], [
        base,['hands','Start palms in','Hold dumbbells in front of your shoulders with palms facing you and elbows forward.'],
        ['elbows','Open as you press','Move the elbows outward and rotate your palms forward as the weights rise. Use only a comfortable rotation.'],
        overheadPress,['hands','Reverse the turn','Lower the weights slowly and turn your palms toward you as your elbows come forward.']
      ],{...bells,gripStyle:'arnold',props:standing?[]:stool});
    if (standing) {
      guide('Standing machine shoulder press',[start,middle,top],[
        base,['hands','Fit the handles','Set the handles near shoulder height. Grip evenly with your elbows under your wrists.'],
        brace,overheadPress,lowerPress
      ],{front:true,weight:'handle',props:[[[190,80],'hand',5],[[10,80],'hand2',5]]});
      guide('Overhead press|Military press|Barbell overhead press|OHP',[
        arm(stand,[122,66],[116,36]),arm({...stand,head:[98,20]},[134,45],[126,15]),arm(stand,[103,13],[102,-18])], [
        ['feet','Stand under the bar','Take the bar from a shoulder-height rack. Plant both feet under your hips and tighten your glutes.'],
        ['hands','Stack the wrists','Grip just outside shoulder width with thumbs wrapped. Rest the bar at your upper chest with elbows slightly forward.'],
        brace,['head','Clear the bar path','Draw your chin back just enough to press close past your face. Bring your head through as the bar clears it.'],
        ['elbows','Finish over midfoot','Straighten your arms over the middle of your feet. Reverse the path back to the upper chest.']
      ],{weight:'bar'});
    } else {
      guide('Shoulder press|Dumbbell shoulder press|Seated dumbbell shoulder press',[start,middle,top],[
        base,['hands','Start beside the shoulders','Hold a dumbbell in each hand. Bring the elbows slightly forward with forearms vertical.'],brace,overheadPress,lowerPress
      ],{...bells,props:stool});
      guide('Machine shoulder press|Nautilus shoulder press',[start,middle,top],[
        ['hips','Adjust the seat','Set the handles near shoulder height. Keep your hips and back on the pads with both feet supported.'],
        ['hands','Choose a comfortable grip','Wrap your thumbs and keep elbows directly below the handles.'],overheadPress,
        ['elbows','Return to the stops','Bend both elbows to lower the handles slowly. Stop before your shoulders roll forward.']
      ],{front:true,weight:'handle',props:[...stool,[[190,80],'hand',5],[[10,80],'hand2',5]]});
    }
  }
  const raise = (body,degrees) => {
    const elbow = arc(body.shoulder,degrees,32);
    return arm(body,elbow,arc(elbow,degrees-10));
  };
  const lateral = ['elbows','Lead with the elbows','Raise your arms out and slightly forward with a soft bend. Stop around shoulder height or earlier if needed.'];
  const down = ['shoulders','Lower without swinging','Keep your neck long. Control the descent all the way back to your sides.'];
  for (const type of ['standing','seated','machine']) {
    const machine=type==='machine', standing=type==='standing';
    const name=standing?'Lateral raise|Dumbbell lateral raise|Side raise':machine?'Machine lateral raise':'Seated dumbbell lateral raise';
    const body=standing?front:seatedFront;
    guide(name,[12,48,90].map(a=>raise(body,a)),[
      machine?['shoulders','Line up the pivots','Adjust the seat so the pivots align with your shoulders. Rest your upper arms against the pads.']:
        ['hands','Start at your sides',standing?'Stand tall with a light dumbbell in each hand and palms facing in.':'Sit upright with feet flat and a light dumbbell beside each thigh.'],
      brace,lateral,down
    ],{front:true,gripStyle:'neutral',weight:machine?null:'dumbbells',props:standing?[]:machine?[...stool,[[125,44],'elbow',9],[[75,44],'elbow2',9]]:stool});
  }
  guide('High cable lateral raise', [-21,19,54,90].map(a=>raise(oneArm,a)),[
    ['feet','Stand sideways','Set the pulley near hand height with your arm down. Stand side-on and hold the handle in the farther hand.'],
    ['hands','Start across the body','Start the working hand just in front of your opposite thigh. Keep a small bend in the elbow.'],lateral,down
  ],{front:true,props:[[[32,99],'hand',2]]});
  guide('Cross-body cable Y raise',[-24,25,80,134].map(a=>raise(front,a)),[
    ['hands','Cross the cables','Face two low pulleys. Take the opposite handle in each hand, starting low in front of your hips.'],brace,
    ['shoulders','Trace a Y','Lift both arms diagonally out and up. Keep your elbows soft and stop before you need to arch.'],
    ['hands','Return across the hips','Bring both hands down and in slowly. Keep tension as the cables cross.']
  ],{front:true,props:[[[9,193],'hand',2],[[191,193],'hand2',2]]});
  for (const plate of [false,true]) {
    const body=plate?stand:{...seated,head:[63,27],shoulder:[74,50]};
    guide(plate?'Plate front raise':'Incline dumbbell front raise',[6,48,94].map(a=>raise(body,a)),[
      plate?['hands','Hold opposite edges','Stand with feet under your hips. Grip both sides of a light plate at thigh height.']:
        ['back','Lean against the incline','Sit against a steep incline with feet flat. Let your dumbbells hang beside the pad.'],
      ['elbows','Soften your elbows','Keep a slight bend and wrists straight. Hold that angle as your arms rise.'],
      ['hands','Reach forward','Lift to about shoulder height without rocking or shrugging. Reverse the arc slowly.']
    ],{weight:plate?'plate':'dumbbells',props:plate?[]:[...seat,[87,116,53,44,10]]});
  }

  guide('Cable front raise',[6,48,94].map(a=>raise(stand,a)),[
    ['hands','Take the low cable','Stand facing away from a low pulley with the cable between your legs. Take a rope end in each hand with palms facing each other.'],
    brace,['shoulders','Raise the rope','Keep a slight bend in your elbows and lift the rope in front of you to shoulder height.'],
    ['hands','Control the descent','Lower toward your thighs without letting the stack touch down.']
  ],{gripStyle:'neutral',props:[[[30,200],'hand',2],[[30,200],'hand2',2]]});

  const fly = (machine,cable) => {
    const body=machine?seatedFront:{...front,head:[100,36],shoulder:[121,61],knee:[119,150]};
    const frames=machine?[arm(body,[116,56],[105,64]),arm(body,[144,55],[146,64]),arm(body,[152,46],[179,53])]:
      [8,48,90].map(a=>raise(body,a));
    const props=machine?[...stool,[[100,5],'hand',4],[[100,5],'hand2',4]]:cable?[[[12,169],'hand',2],[[188,169],'hand2',2]]:[];
    return [frames,[
      machine?['chest','Face the pad','Set the seat so the grips are level with your shoulders. Rest your chest against the pad and plant your feet.']:
        ['hips','Hinge at the hips',cable?'Cross the low cables. Soften your knees and hinge forward with a long back.':'Hold light dumbbells. Push your hips back until your chest faces the floor, keeping your back long.'],
      ['hands','Set a light grip','Start with hands in front of the chest and keep a gentle bend in the elbows.'],
      ['elbows','Open wide','Sweep the elbows apart until your upper arms are roughly in line with your torso. Keep your shoulders down.'],
      ['shoulders','Return slowly','Control the arc back to the start without lifting your chest or swinging.']
    ],{front:true,gripStyle:'neutral',weight:machine||cable?'handle':'dumbbells',props}];
  };
  guide('Rear delt fly|Reverse fly|Dumbbell reverse fly',...fly(false,false));
  const [rearPoses,rearSteps,rearOptions] = fly(false,false);
  guide('Chest-supported rear delt raise',rearPoses,[
    ['chest','Brace on an incline','Lie face down against an incline bench with feet planted wide. Let the dumbbells hang below your shoulders.'],
    ...rearSteps.slice(1)
  ],{...rearOptions,props:[[[100,113,14],[100,56,53],10],[[100,92,31],[100,205,31],7]]});
  guide('Bent-over cable fly',...fly(false,true));
  guide('Reverse pec deck|Reverse machine fly',...fly(true,false));
  for (const face of [false,true]) {
    guide(face?'Face pull|Cable face pull':'Cable rear delt pull',
      [arm(stand,[131,face?36:47],[161,face?29:48]),arm(stand,[82,52],face?[108,29]:[113,48])], [
        ['feet','Set the pulley',face?'Attach a rope at face height. Step back with arms extended and both feet steady.':'Set the cable around shoulder height. Take a wide grip on the rope and step back until taut.'],
        brace,['elbows','Lead out and back',face?'Draw your elbows wide as you pull the rope toward your brow. Finish with a hand beside each ear.':'Pull toward your upper chest with elbows spread around shoulder height. Keep your shoulders away from your ears.'],
        ['hands','Reach forward again','Extend your arms slowly, letting the shoulder blades glide forward without rounding your back.']
      ],{props:[[[212,face?20:44],'hand',2]],weight:'handle'});
  }
  for (const cable of [true,false]) {
    const start=arm(stand,[109,75],[115,106]), end=arm({...stand,shoulder:[100,34]},[109,65],[115,96]);
    guide(cable?'Cable shrug':'Shrug|Dumbbell shrug',[start,end],[
      ['hands','Let your arms hang',cable?'Face a low pulley. Hold the bar in front of your thighs with arms straight.':'Stand tall and hold a dumbbell beside each thigh. Keep your elbows straight.'],
      ['shoulders','Lift straight up','Raise your shoulders toward your ears without rolling them. Pause briefly at the top.'],
      ['head','Keep your neck neutral','Look ahead as you lower your shoulders slowly to their resting position.']
    ],{weight:cable?'handle':'dumbbells',props:cable?[[[147,203],'hand',2]]:[]});
  }

  // Pulls and rows.
  const rowReturn = ['shoulders','Reach under control','Extend your arms and let your shoulder blades glide forward without rounding your back.'];
  const rowIn = ['elbows','Pull toward the waist','Draw your elbows back toward your hips. Stop with the handle near your lower ribs and shoulders away from your ears.'];
  const hinged={...stand,hip:[78,113],shoulder:[131,77],head:[152,64],knee:[108,151]};
  for (const [name,body,weight,cue] of [
    ['Barbell row|Bent-over row|Bent-over barbell row',hinged,'bar','Grip the bar just outside your legs. Soften your knees and hinge forward with the bar hanging under your shoulders.'],
    ['Pendlay row',{...hinged,head:[158,113],shoulder:[134,117],hip:[70,122],knee:[107,153]},'bar','Set the bar over your midfoot on the floor. Hinge with your back flat and start each rep from a dead stop.'],
    ['Deficit Pendlay row',{...hinged,head:[158,113],shoulder:[134,117],hip:[70,122],knee:[107,153]},'bar','Use a stable low platform only if you can reach the bar with a flat back. Start every rep from a dead stop.'],
    ['T-bar row',hinged,'handle','Straddle the anchored bar. Take the handle in both hands and hinge with knees slightly bent.']
  ]) {
    const [x,y]=body.shoulder, start=arm(body,[x,y+32],[x,y+63]);
    guide(name,[start,arm(body,[x-31,y+6],[x-25,y+36])],[
      ['hands','Take your grip',cue],
      ['back','Hold the hinge','Brace and keep your torso angle steady. Look at the floor ahead of your feet.'],
      ['elbows','Row toward your ribs','Lead with your elbows. Draw the load toward your lower ribs without jerking your chest up.'],rowReturn
    ],{weight,props:weight==='handle'?[[[14,205],'hand',6]]:[]});
  }
  for (const kroc of [false,true]) {
    const body={...hinged,elbow2:[137,108],hand2:[143,139]};
    guide(kroc?'Kroc row':'Dumbbell row|One-arm dumbbell row|Single arm dumbbell row|DB row',
      [arm(body,[131,109],[131,140]),arm(body,[101,67],[105,98])],[
        ['feet','Brace on a bench','Stagger your feet and place the free hand firmly on a bench. Hinge until your arm hangs toward the floor.'],
        ['back','Keep a long spine',kroc?'Allow a small, controlled reach at the bottom. Keep your hips steady and avoid twisting under the load.':'Keep your shoulders level and brace your trunk. Hold one dumbbell below your shoulder.'],
        ['elbows','Drive your elbow back',kroc?'Pull the dumbbell briskly toward the hip. Finish with the elbow back without wrenching your torso.':'Bring the dumbbell toward your hip with the elbow close to your side.'],
        ['hands','Lower and switch','Lower to arm’s length under control. Complete the reps before changing sides.']
      ],{weight:'dumbbell',props:[[[132,147,-14],[183,147,-14],10],[[155,149,-14],[155,205,-14],8]]});
  }
  const prone = {...stand,head:[173,37],shoulder:[154,52],hip:[105,93],knee:[83,135],ankle:[64,175],toe:[83,180]};
  guide('Incline dumbbell row|Chest supported dumbbell row',[arm(prone,[154,84],[154,115]),arm(prone,[123,44],[126,75])],[
    ['chest','Lie against the pad','Set the bench on an incline. Rest your chest on it, feet firmly planted on either side.'],
    ['hands','Let the weights hang','Hold a dumbbell in each hand below the shoulders. Keep your neck in line with your back.'],rowIn,rowReturn
  ],{weight:'dumbbells',props:[[100,117,174,56,10],[125,100,125,183,8]]});
  const longSeat={...seated,knee:[145,97],ankle:[190,106],toe:[198,88]};
  for (const [name,cue] of [
    ['Seated cable row|Seated row','Take the handle with both hands. Sit tall with feet on the supports and a small knee bend.'],
    ['Underhand seated cable row','Sit tall with your knees slightly bent. Take the bar palms up, keeping wrists straight and elbows close to your ribs.'],
    ['Neutral-grip cable row','Take a parallel handle with palms facing each other. Push into the footrests with knees slightly bent.'],
    ['Wide-grip row','Hold a long handle wider than your shoulders. Keep your chest tall and knees softly bent.']
  ]) guide(name,[arm(longSeat,[131,60],[161,70]),arm(longSeat,[78,66],[106,81])],[
    ['hands','Set your grip',cue],brace,
    name.startsWith('Wide')?['elbows','Row wide','Draw the elbows out and back toward your upper ribs. Keep wrists in line with forearms.']:rowIn,rowReturn
  ],{weight:'handle',gripStyle:name.startsWith('Underhand')?'underhand':null,props:[[78,124,128,124,10],[190,117,207,85,7],[[225,88],'hand',2]]});
  for (const [name,cue,high] of [
    ['Machine row|Chest-supported machine row|Hammer Strength row','Take the handles with wrists straight. Start with arms extended and shoulders relaxed.'],
    ['Overhand machine row','Take an overhand grip with knuckles up. Guide the elbows slightly outward.'],
    ['Reverse-grip machine row','Hold the grips palms up, wrists straight. Keep your elbows near your sides.'],
    ['High row|Machine high row','Reach up to the high handles. Keep your ribs down and avoid lifting your chest from the pad.',true]
  ]) guide(name,[high?arm(seated,[125,24],[149,4]):arm(seated,[132,51],[162,58]),arm(seated,[82,69],[113,72])],[
    ['chest','Fit the chest pad','Plant both feet and adjust the seat so the pad supports your chest without blocking the pull.'],
    ['hands','Take the handles',cue],high?['elbows','Draw down and back','Guide your elbows down toward your sides until the handles approach your upper ribs.']:rowIn,rowReturn
  ],{weight:'handle',props:[...seat,[119,76,119,51,9],[[196,high?-15:130],'hand',6]]});
  for (const reverse of [false,true]) {
    const width=reverse?22:37;
    const top=arm(seatedFront,[120+width/4,13],[100+width,-16]);
    const bottom=arm(seatedFront,[118+width*.5,81],[100+width,53]);
    const poses = [top,arm(seatedFront,[151,42],[100+width,14]),bottom].map(p=>({...p,hub:[100,p.hand[1]]}));
    if (!reverse) guide('Machine lat pulldown|Plate-loaded lat pulldown',poses,[
      ['feet','Fit the thigh pad','Adjust the seat and thigh pad so both feet stay flat as you reach overhead.'],
      ['hands','Take both handles','Wrap your thumbs and sit tall with arms extended. Keep your ribs down.'],
      ['elbows','Pull toward your sides','Drive both elbows down toward your ribs without swinging back.'],
      ['shoulders','Return slowly','Let the handles rise evenly until your arms are long again.']
    ],{front:true,weight:'handle',props:[...stool,[[72,104,23],[128,104,23],9],[[191,-18],'hand',5],[[9,-18],'hand2',5]]});
    guide(reverse?'Underhand lat pulldown|Reverse-grip pulldown|Reverse grip lat pulldown':'Lat pulldown|Lat pull-down|Wide grip lat pulldown',
      poses,[
        ['feet','Lock in the seat','Set the thigh pad snugly, feet flat. Sit tall with a small backward lean.'],
        ['hands','Grip the bar',reverse?'Use a palms-up grip around shoulder width. Keep wrists straight and thumbs wrapped.':'Take an overhand grip a little wider than your shoulders. Wrap both thumbs around the bar.'],
        ['elbows','Draw the elbows down','Pull in front of your face toward the top of your chest. Keep elbows moving down without rocking back.'],
        ['shoulders','Reach up slowly','Allow your arms to straighten overhead while keeping your thighs under the pad.']
      ],{front:true,gripStyle:reverse?'underhand':null,props:[...stool,[[72,104,23],[128,104,23],9],['hand','hand2',5],[[100,-37],'hub',2]]});
  }
  const kneel = {...stand,knee:[145,111],ankle:[145,156],toe:[164,161],knee2:[90,155],ankle2:[43,155],toe2:[28,161],elbow2:[114,74],hand2:[135,99]};
  guide('Half-kneeling single-arm pulldown',[arm(kneel,[115,16],[130,-11]),arm(kneel,[91,74],[119,59])],[
    ['knees','Set a half kneel','Face a high cable with the working-side knee padded on the floor. Plant the opposite foot ahead.'],
    ['hands','Reach for one handle','Hold a single handle overhead. Keep your hips square and ribs stacked.'],
    ['elbows','Pull to your side','Lead with the elbow toward your hip. Keep your shoulder away from your ear.'],
    ['shoulders','Reach and switch','Return smoothly to full reach. Change knees and arms for the other side.']
  ],{props:[[[160,-44],'hand',2]]});
  guide('Lat pullover|Lat pull-through|Straight-arm pulldown|Cable pullover',[119,92,59,28,-4].map(a=>raise({...stand,head:[122,23],shoulder:[115,46],hip:[94,107]},a)),[
    ['feet','Step back','Face a high pulley. Hold a bar or rope with both hands and take a short step back.'],
    ['hips','Hinge slightly','Soften your knees and tip forward. Keep your spine long and elbows slightly bent.'],
    ['hands','Sweep down','Pull in an arc toward your thighs. Keep the bend in the elbows steady and ribs down.'],
    ['shoulders','Let the arms rise','Return to a comfortable overhead reach without changing your torso angle.']
  ],{weight:'handle',props:[[[201,0],'hand',2]]});
  guide('Dumbbell pullover',[178,209,240,268].map(a=>raise(flat,a)),[
    feet,['hands','Secure one dumbbell','Lie along the bench. Hold a fixed dumbbell securely with both hands above your chest.'],
    ['core','Keep ribs down','Brace and hold a slight elbow bend. Arc the dumbbell behind your head until you feel a comfortable stretch.'],
    ['chest','Return above the chest','Pull along the same arc without flaring your ribs or lifting your hips.']
  ],{weight:'goblet',props:pad});

  // Elbow and wrist work. Sample circular paths to keep the forearm length stable.
  const bend = (body,elbow,angles) => angles.map(a=>arm(body,elbow,arc(elbow,a)));
  const curl = ['elbows','Curl without swinging','Keep the upper arms steady and bend your elbows. Stop before your shoulders start to take over.'];
  const extend = ['hands','Control the return','Lower along the same arc until your arms are almost straight. Keep your wrists in line with your forearms.'];
  const hammer = 'Hold the dumbbells with palms facing each other and thumbs up. Keep that grip throughout.';
  const reverseGrip = 'Take an overhand grip with your palms down. Use a light load and keep your knuckles in line with your forearms.';
  const dumbbellCurl = 'Start with dumbbells beside your thighs. Turn your palms forward as you bend your elbows.';
  for (const [name,weight,instruction,sitting] of [
    ['Biceps curl|Bicep curl|Dumbbell curl|Dumbbell biceps curl|DB curl|Standing dumbbell curl','dumbbells',dumbbellCurl],
    ['Seated dumbbell curl','dumbbells',dumbbellCurl,true],
    ['Seated cable curl','handle','Sit facing a low pulley. Hold the bar palms up with your elbows close to your sides.',true],
    ['Cable hammer curl','handle','Face a low pulley. Hold the rope ends with palms facing each other and thumbs up.'],
    ['Barbell curl|Barbell biceps curl','bar','Hold the bar just in front of your thighs with a shoulder-width, palms-up grip.'],
    ['EZ-bar curl','bar','Take the angled grips symmetrically with palms turned partly up. Keep your wrists neutral.'],
    ['Reverse EZ-bar curl|Reverse curl','bar',reverseGrip],
    ['Hammer curl|Dumbbell hammer curl','dumbbells',hammer],
    ['Seated hammer curl','dumbbells',hammer,true],
    ['Cable curl|Cable biceps curl','handle','Face a low pulley. Hold the handle palms up and step back enough to keep the cable taut.']
  ]) {
    const props = sitting?[...seat]:[];
    if (weight==='handle') props.push([sitting?[184,155]:[163,202],'hand',2]);
    const gripStyle=instruction===hammer || name==='Cable hammer curl' ? 'neutral' : instruction===reverseGrip ? null
      : weight==='dumbbells' ? 'curl' : 'underhand';
    guide(name,bend(sitting?seated:stand,[106,75],[14,50,90,121,151]),[
      sitting?['hips','Sit upright','Plant your feet and let both arms hang beside the bench.']:['feet','Set your base','Stand hip-width apart with soft knees. Let your arms hang at your sides.'],
      ['hands','Set the grip',instruction],curl,extend
    ],{weight,props,gripStyle});
  }
  guide('Machine biceps curl',bend(seated,[106,75],[14,50,90,121,151]),[
    ['hips','Adjust the seat','Plant both feet and sit tall against the back pad. Align your elbows with the pivots beside your torso.'],
    ['hands','Take the handles','Wrap your thumbs and keep your wrists straight with palms up.'],curl,extend
  ],{weight:'handle',gripStyle:'underhand',props:[...backrest,[[106,75,34],'hand',4],[[106,75,-34],'hand2',4]]});
  guide('Incline dumbbell curl',bend({...seated,head:[63,27],shoulder:[74,50]},[74,82],[0,40,80,120,147]),[
    ['back','Set the bench','Sit against an incline with feet flat and arms hanging straight down beside the pad.'],
    ['hands','Turn your palms up','Keep your wrists straight and your shoulders against the pad.'],curl,extend
  ],{weight:'dumbbells',gripStyle:'underhand',props:[...seat,[87,116,53,44,10]]});
  const alternating = bend(stand,[106,75],[14,50,90,121,151,121,90,50]);
  guide('Alternating dumbbell curl',[
    ...alternating.map(p=>({...p,hand2:alternating[0].hand})),
    ...alternating.map(p=>({...alternating[0],hand2:p.hand}))
  ],[
    ['feet','Stand tall','Plant both feet and hold a dumbbell beside each thigh.'],
    ['hands','Curl one side','Turn one palm forward as you curl. Keep the other arm long and your trunk still.'],
    ['elbows','Lower and switch','Lower the weight fully under control before curling the other arm.']
  ],{weight:'dumbbells',gripStyle:'curl',loop:true,seconds:6});
  guide('Bayesian cable curl',bend({...split,elbow2:[123,64],hand2:[119,95]},[84,72],[-23,18,61,98,125]),[
    ['feet','Face away from the pulley','Hold one low cable in a staggered stance. Step forward just enough to put light tension on the cable.'],
    ['shoulders','Keep the upper arm back','Let your elbow rest a little behind your torso. Keep the shoulder comfortable and still.'],
    ['elbows','Curl the handle','Turn the palm up and bend the elbow without moving it forward. Repeat on both sides.'],extend
  ],{props:[[[12,200],'hand',2]]});
  guide('Overhead cable curl',bend(front,[152,43],[94,127,161,201,231,261]),[
    ['feet','Stand between the pulleys','Set both pulleys slightly above shoulder level. Stand centered with arms reaching out to either side.'],
    ['hands','Turn palms up','Keep your wrists straight and upper arms roughly level with the floor.'],
    ['elbows','Curl toward your ears','Bend both elbows while keeping them lifted. Pause before the handles reach your head.'],extend
  ],{front:true,props:[[[219,17],'hand',2],[[-19,17],'hand2',2]]});
  for (const [name,gripText,machine] of [
    ['Preacher curl|Barbell preacher curl','Grasp the bar evenly, palms up. Keep wrists straight.'],
    ['EZ-bar preacher curl','Use matching angled grips on the EZ bar. Let your palms face slightly inward.'],
    ['Machine preacher curl','Align your elbows with the machine pivot and take the grips with your palms up.',true],
    ['Reverse preacher curl',reverseGrip]
  ]) {
    guide(name,bend(seated,[126,65],[47,76,105,135,160]),[
      ['chest','Fit the pad','Adjust the seat to rest your upper arms fully on the sloping pad. Plant your feet.'],
      ['hands','Set the grip',gripText],
      ['elbows','Curl toward your shoulders','Keep your upper arms heavy on the pad. Bend at the elbows without lifting your chest.'],
      ['hands','Lower smoothly','Stop just short of forcing your elbows straight. Keep tension as you start the next curl.']
    ],{gripStyle:gripText===reverseGrip?null:'underhand',weight:machine?'handle':'bar',props:[...seat,[104,58,142,90,9],[134,84,134,162,6]]});
  }
  for (const cable of [false,true]) {
    const body = cable?arm(stand,[106,75],[115,106]):arm({...seated,shoulder:[128,53],head:[142,33]},[130,85],[161,85]);
    const wrist=cable?[111,99]:[154,85];
    guide(cable?'Cable forearm work|Cable wrist curl':'Wrist curl|Dumbbell wrist curl',
      (cable?[4,40,75]:[61,90,129]).map(a=>({...body,hand:arc(wrist,a,10)})),[
        ['elbows',cable?'Set a low cable':'Support your forearms',cable?'For a wrist curl, face a low cable. Hold a light handle palms forward and keep your upper arms at your sides.':'Sit with your forearms resting palms up on your thighs. Let your wrists extend just beyond your knees.'],
        ['hands','Curl at the wrists','Keep your fingers closed around the grip. Bend only your wrists to bring the weight toward your forearms.'],
        ['hands','Lower a little at a time','Let the wrists ease back into a comfortable stretch. Keep your forearms still.']
      ],{weight:cable?'handle':'dumbbells',props:cable?[[[156,202],'hand',2]]:[...seat,[118,99,150,99,8]]});
  }
  for (const [name,rope,single] of [
    ['Triceps pushdown|Tricep pushdown|Triceps pressdown|Cable triceps pushdown'],
    ['Rope triceps pushdown|Rope pushdown',true],
    ['Single-arm cable triceps extension|Single arm triceps pushdown',false,true]
  ]) {
    const body=single?{...stand,elbow2:[79,67],hand2:[92,95]}:stand;
    guide(name,bend(body,[111,74],[108,81,45,9]),[
      ['hands','Set a high cable',single?'Take a single handle. Face the pulley and hold your working elbow close to your side.':rope?'Take a rope end in each hand with palms facing each other. Stand a small step back.':'Take the bar with an even overhand grip. Face the pulley and step back slightly.'],
      ['elbows','Keep elbows by your ribs','Start with elbows bent and shoulders relaxed. Keep your upper arms quiet throughout.'],
      ['hands','Press down',rope?'Straighten both elbows and separate the rope ends slightly beside your thighs.':'Press the grip toward your thighs until the elbow straightens. Keep your wrists steady.'],
      ['elbows','Resist the cable',single?'Bend the elbow slowly without shrugging. Repeat with the other arm.':'Let your forearms rise under control until just above horizontal.']
    ],{weight:single?null:'handle',props:[[[163,0],'hand',2]]});
  }
  for (const cable of [false,true]) {
    const body = cable?{...split,head:[124,22],shoulder:[116,46]}:stand;
    guide(cable?'Overhead cable triceps extension|Rope overhead triceps extension|Cable overhead triceps extension':'Overhead triceps extension|Dumbbell overhead triceps extension',
      bend(body,cable?[121,15]:[99,12],[-42,-80,-116,-150,-189]),[
        ['hands','Set the load',cable?'Take both ends of a low rope attachment. Face away from the pulley in a split stance with a slight forward lean.':'Stand tall. Support one light fixed dumbbell securely with both hands above your head.'],
        ['core','Keep your ribs down','Brace and keep a long spine. Point your elbows up without forcing them together.'],
        ['elbows','Bend behind the head','Keep the upper arms steady and lower your hands behind your head. Stop at a comfortable stretch.'],
        ['hands','Reach overhead','Extend your elbows smoothly until your hands are over your shoulders. Keep the weight clear of your head.']
      ],{weight:cable?'handle':'goblet',props:cable?[[[9,188],'hand',2]]:[]});
  }
  guide('Single-arm overhead dumbbell triceps extension',bend({...stand,elbow2:[79,67],hand2:[92,95]},[99,12],[-42,-80,-116,-150,-189]),[
    ['hands','Start overhead','Stand tall with one light dumbbell overhead. Keep your wrist straight and thumb wrapped.'],
    brace,['elbows','Bend one elbow','Point the working elbow up and lower the dumbbell behind your head without moving your upper arm.'],
    ['hands','Extend and switch','Straighten the elbow slowly. Keep the weight clear of your head and repeat on the other side.']
  ],{weight:'dumbbell',gripStyle:'neutral'});
  guide('Cross-body triceps extension',bend(oneArm,[123,76],[-88,-53,-14,15]),[
    ['hands','Take the opposite cable','Hold a high cable from the opposite side. Stand tall with your working forearm across your chest.'],
    ['elbows','Anchor the elbow','Keep your upper arm beside your ribs. Relax the shoulder and keep the wrist straight.'],
    ['hands','Extend diagonally','Straighten the elbow to move your hand down and out toward the same-side hip.'],
    ['elbows','Return and switch','Fold the forearm back across your torso under control. Repeat on the other side.']
  ],{front:true,props:[[[35,0],'hand',2]]});
}
