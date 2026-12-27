{
  function guide(names, poses, steps, options) {
    if (options?.palmsDown) options.props = [[-20,210,210,210,2,92]];
    registerGuide(names, poses, steps, {...options, depth:depthCardio});
  }

  function depthCardio(scene, p) {
    const pair = (key,z,other=z) => {
      p[key][2] = z;
      p[key+'2'][2] = other;
    };
    const spread = (key,z) => pair(key,z,-z);
    if (scene.overhead) {
      const height = scene.raise ? -7 + (44-p.shoulder[1])*8 : 5;
      pair('hand',height);
      pair('elbow',height/2);
      return;
    }
    if (!scene.front) {
      if (scene.raise) {
        // Account for the sideways reach of the A, T and Y when viewed in profile.
        const width = Math.sqrt(32**2 - (p.elbow[0]-p.shoulder[0])**2);
        spread('elbow',21+width);
        spread('hand',21+2*width);
      } else if (scene.grip) {
        const low = Math.max(0,(p.shoulder[1]-143)/41);
        spread('hand',scene.grip);
        spread('elbow',(21+scene.grip)/2+low*(scene.grip<10 ? 7 : 10));
      } else if (scene.assist) {
        if (scene.assist==='left') {
          [p.elbow,p.elbow2] = [p.elbow2,p.elbow];
          [p.hand,p.hand2] = [p.hand2,p.hand];
          pair('elbow',32,-23);
          pair('hand',31,-24);
        } else {
          pair('elbow',23,-32);
          pair('hand',24,-31);
        }
      }
      if (scene.palmsDown) {
        for (const side of ['','2']) {
          const hand = p['hand'+side], [x,y,z] = hand;
          const turned = scene.assist===(side?'left':'right');
          p['fingers'+side] = y<200 ? mix(p['elbow'+side],hand,1.4)
            : turned ? [x-6,y,z+(side?-12:12)] : [x+13,y,scene.grip===8 ? z/2 : z];
        }
      }
    }
  }

  // Side view. Hands and toes stay on the same contact points through each press.
  const move = (pose, dx, dy=0) => Object.fromEntries(Object.entries(pose).map(([key,[x,y,...z]]) => [key,[x+dx,y+dy,...z]]));
  const plank = {head:[176,136], shoulder:[153,142], elbow:[149,173], hand:[145,205],
    hip:[93,160], knee:[49,173], ankle:[6,186], toe:[14,205]};
  const bent = {...plank, head:[182,158], shoulder:[159,161], elbow:[131,176],
    hip:[96,171], knee:[51,178]};
  const low = {...plank, head:[184,184], shoulder:[160,184], elbow:[129,177],
    hip:[96,185], knee:[51,185]};
  const brace = ['core','Brace in a plank','Press through your toes, tighten your glutes and keep your head, hips and heels in one line.'];
  const press = ['chest','Press away','Push the floor away until your arms straighten. Lift chest and hips together.'];
  const prone = {head:[100,20], shoulder:[120,44], hip:[110,108], hip2:[90,108],
    knee:[111,155], ankle:[112,200], toe:[113,219]};
  // Look along the body to keep both palms visible even with a narrow grip.
  const handView = {yaw:90,pitch:10};
  guide('Push-up|Push-ups', [plank, bent, low], [
    brace,
    ['hands','Set your base','Spread your fingers and place your palms about shoulder-width apart under your shoulders.'],
    ['elbows','Lower as one','Angle your elbows back diagonally. Bring your chest toward the floor as far as you can keep that line.',2],
    press
  ], {palmsDown:true, grip:20, pitch:6, scenes:[null,handView]});
  guide('Wide push-up', [{...plank, shoulder:[153,144]}, {...bent, elbow:[135,175]}, {...low, elbow:[134,176]}], [
    brace,
    ['hands','Widen your grip','Set your palms a little wider than your shoulders, fingers spread. Use a width that feels easy on your shoulders.'],
    ['elbows','Lower between hands','Guide your elbows diagonally back as your chest drops between your palms. Stop short of any shoulder pinch.',2],
    press
  ], {palmsDown:true, grip:35, pitch:6, scenes:[null,handView]});
  guide('Diamond push-up|Close-grip push-up', [{...plank, shoulder:[153,145], elbow:[145,175]},
    {...bent, elbow:[129,176]}, {...low, elbow:[129,179]}].map(p => ({...p, hand:[138,205]})), [
    brace,
    ['hands','Narrow your grip','Bring your hands close under your breastbone. Aim your thumbs and index fingers toward a diamond, leaving a gap if needed.'],
    ['elbows','Keep elbows close','Bend at the elbows, keeping them near your ribs as you lower your chest toward your thumbs.',2],
    press
  ], {palmsDown:true, grip:8, pitch:6, scenes:[null,handView]});
  for (const side of ['left','right']) {
    const assist = side === 'left' ? 'right' : 'left';
    const kneeling = {ankle:[3,197], toe:[-15,202], knee:[48,202],
      head:[168,138], shoulder:[145,150], hip:[89,180], elbow:[126,177], hand:[121,205], elbow2:[132,177], hand2:[145,205]};
    guide('Assisted supinated push-up ('+side+')', [kneeling,
      {...kneeling, head:[179,175], shoulder:[155,180], hip:[93,192],
        elbow:[124,173], elbow2:[128,175]}], [
      ['knees','Use knee support','Kneel on a mat and keep a straight line from your knees to your shoulders.'],
      ['hands','Turn the '+side+' hand','Angle your '+side+' fingers out and slightly back only as far as comfortable. Keep your '+assist+' palm forward for support.'],
      ['elbows','Lower a little','Keep the '+side+' elbow close to your ribs. Share the load with your '+assist+' hand and stop if your wrist hurts.',1],
      ['chest','Press evenly','Use both palms to push up with your chest square to the mat.',0]
    ], {palmsDown:true, assist:side, pitch:6, scenes:[null,handView]});
  }
  guide('Low push-up hold', [low, {...low, shoulder:[160,181], head:[184,181], hip:[96,183]}], [
    ['hands','Plant your palms','Start in a high plank with your palms about shoulder-width apart.'],
    ['elbows','Lower and pause','Bend your elbows diagonally back and hover with your chest just above the mat. Choose a height you can hold.'],
    ['hips','Keep the line','Squeeze your glutes and keep breathing. Set your knees down to come out before your hips sag.']
  ], {palmsDown:true});
  guide('Scapular push-up', [plank, {...plank, head:[178,146], shoulder:[155,150], elbow:[150,178], hip:[94,165]}], [
    ['elbows','Start tall','Hold a high plank, palms under shoulders. Keep your arms straight throughout.'],
    ['shoulders','Let the blades meet','Allow your chest to sink slightly as your shoulder blades glide together. Keep your hips steady.',1],
    ['back','Spread the blades','Push firmly through your palms to widen your shoulder blades and lift your upper back.',0]
  ], {palmsDown:true});
  guide('Triceps extension|Bodyweight triceps extension', [
    {...plank, head:[179,147], shoulder:[156,151], elbow:[173,178], hand:[190,205], hip:[94,165]},
    {...plank, head:[182,172], shoulder:[158,173], elbow:[158,205], hand:[190,205], hip:[95,178], knee:[51,182]}
  ], [
    ['hands','Reach forward','For the floor version, start in a plank with your palms slightly ahead of your head, shoulder-width apart.'],
    ['elbows','Fold at the elbows','Bend both elbows toward the mat until your forearms settle lightly. Keep your upper arms parallel.',1],
    ['core','Press back up','Brace your middle and press through your palms to straighten both arms. Rest your knees down for more support.',0]
  ], {palmsDown:true});
  const pike = {...plank, hip:[61,112], knee:[34,149], shoulder:[105,158], head:[114,180], elbow:[125,181]};
  guide('Pike hold', [pike, {...pike, shoulder:[103,157], head:[112,179], hip:[58,110]}], [
    ['hands','Anchor your palms','Start on hands and knees. Spread your fingers and tuck your toes.'],
    ['hips','Lift into a V','Push your hips up and back. Soften your knees if needed to keep your back long.'],
    ['head','Stay long','Keep your upper arms by your ears, look toward your legs and keep pushing through your hands as you breathe.']
  ], {palmsDown:true});
  guide('Pike push-up', [pike, {...pike, hip:[77,127], knee:[43,157], shoulder:[127,164],
    head:[143,182], elbow:[116,193]},
    {...pike, hip:[91,151], knee:[49,169], shoulder:[150,176], head:[169,190], elbow:[119,185]}], [
    ['hips','Make a high V','Press through shoulder-width palms and raise your hips. Keep your legs long or slightly bent.'],
    ['head','Aim ahead of your hands','Bend your elbows back and lower your head toward a spot just ahead of your fingertips. Keep weight off your head.'],
    ['shoulders','Push up and back','Press the mat away, bringing your upper arms back beside your ears with hips high.']
  ], {palmsDown:true});
  const sweep = {...plank, hip:[79,140], knee:[41,160], shoulder:[137,167], head:[155,182], elbow:[121,194]};
  guide('Dive bomber push-up', [pike, sweep, low,
    {...plank, hip:[93,188], knee:[49,187], shoulder:[151,166], elbow:[122,181], head:[171,152]},
    {...plank, hip:[96,188], knee:[51,187], shoulder:[145,147], elbow:[132,176], head:[159,127]}], [
    ['hips','Start high','Plant palms and toes, then raise your hips into an inverted V. Keep your neck long.'],
    ['elbows','Swoop low','Bend your elbows back. Glide your head, then chest, low between your hands.'],
    ['chest','Open the chest','Ease your hips down as you press your chest forward and up. Use a small, comfortable backbend.'],
    ['shoulders','Retrace the path','Bend the elbows again, glide back through the same low arc and press into the V.']
  ], {palmsDown:true, seconds:6});
  const loaded = {...plank, hip:[35,153], knee:[48,197], shoulder:[95,163], head:[113,179], elbow:[120,184]};
  const glide = {...plank, hip:[64,145], knee:[50,190], shoulder:[128,144], head:[151,149], elbow:[136,174]};
  guide('Blast-off push-up', [loaded, glide, plank, bent, low], [
    ['hips','Load back','From a plank, bend your knees and send your hips toward your heels. Keep your knees hovering.'],
    ['shoulders','Glide forward','Push through your toes until your shoulders are over your wrists.'],
    ['chest','Lower together','Bend your elbows back and bring your chest toward the mat, keeping your body in a line.',4],
    ['hands','Push back','Straighten your arms, then bend your knees to return to the hover.']
  ], {palmsDown:true, scenes:[null,{poses:[loaded,glide,plank]}]});
  const table = {head:[169,139], shoulder:[145,142], elbow:[145,174], hand:[145,205],
    hip:[83,154], knee:[83,201], ankle:[38,198], toe:[20,202]};
  guide('Wrist rocks', [{...table, shoulder:[125,145], head:[149,142], elbow:[135,175], hip:[64,158]}, table,
    {...table, shoulder:[160,144], head:[184,141], elbow:[152,174], hip:[98,156]}], [
    ['hands','Spread your fingers','Kneel on all fours. Place your palms flat below your shoulders and point your fingers forward.'],
    ['shoulders','Shift forward','Gently rock your shoulders toward your fingertips. Keep the heels of your palms down and stay in a comfortable range.'],
    ['hips','Rock back','Ease your hips toward your heels to take weight off your wrists. Repeat without bouncing.']
  ], {palmsDown:true});
  guide('Kneeling scapular rotation', [table,
    {...table, shoulder:[152,147], elbow:[149,176], head:[176,144]},
    {...table, shoulder:[145,150], elbow:[145,177], head:[169,147]},
    {...table, shoulder:[138,147], elbow:[141,176], head:[162,144]}], [
    ['knees','Set up on all fours','Center your knees under your hips and your hands under your shoulders. Keep your elbows straight.'],
    ['shoulders','Draw small circles','Shift your shoulders forward, lower your chest a little between them, then glide them back.'],
    ['back','Push away','Spread your shoulder blades to complete the circle. Keep your hips still and reverse direction halfway through.']
  ], {palmsDown:true, loop:true});
  guide('Child’s pose to cobra', [
    {...table, head:[110,189], shoulder:[88,179], elbow:[117,192], hip:[28,178], knee:[68,201], ankle:[23,198], toe:[4,202]},
    table,
    {...table, hip:[98,185], knee:[53,196], ankle:[8,200], toe:[-11,202], shoulder:[160,173], head:[181,162], elbow:[129,178]},
    {...table, hip:[95,187], knee:[49,195], ankle:[4,200], toe:[-15,202], shoulder:[147,150], head:[161,130], elbow:[130,177]}
  ], [
    ['hips','Sit back','Kneel and sink toward your heels with your hands reaching forward. Let your head relax.'],
    ['shoulders','Glide forward','Rise to all fours, then bend your elbows by your sides as you ease belly-down.'],
    ['chest','Lift a little','Leave the tops of your feet and pelvis down. Draw your chest forward and up with light pressure through your palms.'],
    ['knees','Return to kneeling','Lower your chest, press back to hands and knees and fold over your thighs.']
  ], {palmsDown:true, seconds:7});

  // A view from above keeps the letter shapes visible across both shoulders.
  const superman = {head:[184,186], shoulder:[160,188], elbow:[192,187], hand:[224,186],
    hip:[96,190], knee:[50,190], ankle:[5,190], toe:[-13,192]};
  const mat = [[-22,204,240,204,2,82]];
  const reach = {...prone, elbow:[123,12], hand:[126,-20]};
  const yRaise = {...prone, elbow:[139,18], hand:[158,-8]};
  const tRaise = {...prone, elbow:[152,44], hand:[184,44]};
  const aRaise = {...prone, elbow:[132,74], hand:[144,104]};
  const faceDown = ['head','Lie face down','Rest your forehead on a folded towel. Keep your neck long and your legs relaxed.'];
  for (const [letter, pose, angle, cue] of [
    ['A',aRaise,-28,'Reach toward your feet with arms slightly away from your hips and palms facing in.'],
    ['T',tRaise,8,'Stretch both arms straight out at shoulder height with your thumbs pointing up.'],
    ['Y',yRaise,26,'Extend your arms overhead at an angle to make a Y. Turn your thumbs up.']
  ]) {
    const side = [0,16].map(lift => ({...superman, elbow:[160+angle,191-lift/2], hand:[160+angle*2,195-lift]}));
    guide('Prone '+letter+' raise', [pose, {...pose, shoulder:[119,42],
      elbow:[pose.elbow[0]-2,pose.elbow[1]-3],hand:[pose.hand[0]-4,pose.hand[1]-5]}], [
      faceDown, ['hands','Make a '+letter,cue],
      ['shoulders','Lift and settle','Float your arms a few inches off the floor, keeping your shoulders away from your ears. Pause and lower slowly.']
    ], {front:true, overhead:true, reverse:true, raise:true, pitch:-32,
      scenes:[{front:false,overhead:false,reverse:false,poses:side,props:mat,pitch:9,yaw:20},null,
        {front:false,overhead:false,reverse:false,poses:side,props:mat,pitch:7,yaw:68}]});
  }
  guide('Prone W pull', [yRaise, {...prone, elbow:[152,41], hand:[163,11]}, {...prone, elbow:[149,57], hand:[156,26]}], [
    faceDown,
    ['hands','Reach overhead','Hover your arms in a wide Y, thumbs up. Keep your ribs and hips on the mat.'],
    ['elbows','Draw a W','Pull your elbows toward your back pockets and squeeze gently between your shoulder blades.'],
    ['shoulders','Lengthen again','Return to the Y without shrugging. Rest your arms if your neck starts to tense.']
  ], {front:true, overhead:true, reverse:true, pitch:-36});
  guide('Prone swimmer', [reach, yRaise, tRaise, {...prone, elbow:[147,61], hand:[174,78]}, aRaise], [
    faceDown,
    ['hands','Float your arms','Reach both arms overhead. Lift them just clear of the mat with your thumbs pointing up.'],
    ['shoulders','Sweep wide','Trace a wide arc out to the sides and down toward your hips. Rotate your palms toward the ceiling as you sweep back.'],
    ['core','Reach forward','Keep your ribs down and reverse the arc until your hands reach overhead again.']
  ], {front:true, overhead:true, reverse:true, pitch:-36, seconds:6});
  const lifted = {...superman, elbow:[192,182], hand:[223,176], knee:[50,185], ankle:[6,180], toe:[-13,181]};
  const float = ['hands','Reach long','Lie face down with your arms overhead, palms facing in. Reach in opposite directions through fingers and toes.'];
  const hover = ['hips','Lift a little','Brace your belly and squeeze your glutes. Hover both arms and legs just off the floor, keeping your pelvis grounded.'];
  guide('Superman hold', [lifted, {...lifted, hand:[223,173], ankle:[6,178], toe:[-13,179]}], [
    float, hover, ['head','Stay still','Look down and keep breathing. Maintain a small lift, then rest your limbs together.']
  ], {yaw:18,pitch:6,props:mat});
  guide('Superman pulse', [superman,lifted], [
    float, hover, ['back','Pulse gently','Lower almost to the mat and lift again in a small, controlled range. Keep your neck long and your trunk quiet.']
  ], {seconds:2,yaw:18,pitch:6,props:mat});
  const widow = {head:[22,190], shoulder:[46,191], elbow:[76,201], hand:[76,169],
    hip:[110,191], knee:[145,160], ankle:[169,200], toe:[188,205]};
  guide('Back widow', [widow, {...widow, head:[25,170], shoulder:[48,176], hand:[69,170]}], [
    ['feet','Lie on your back','Bend your knees and plant your feet. Rest your elbows on the mat beside your ribs with forearms upright.'],
    ['elbows','Drive down','Press through your elbows to lift your upper back a little. Keep pressure off your head and neck.',1],
    ['shoulders','Pause and release','Gently pinch your shoulder blades together, then lower your upper back to the mat.',0]
  ], {props:[[-5,210,203,210,2]]});
  const seated = {head:[50,105], shoulder:[50,129], elbow:[81,137], hand:[112,145],
    hip:[50,193], knee:[97,193], ankle:[142,196], toe:[145,177]};
  guide('Towel row', [seated, {...seated,knee:[88,166], ankle:[124,194], toe:[127,175], elbow:[58,160], hand:[89,152]},
    {...seated, knee:[75,156], ankle:[101,194], toe:[104,175],
    elbow:[28,152], hand:[59,159]}], [
    ['feet','Loop the towel','Sit tall with your legs out in front. Pass a long towel around the soles of your shoes at midfoot.'],
    ['hands','Take up slack','Hold an end in each hand, straighten your arms and sit high through your chest.'],
    ['elbows','Row against your feet','Pull your elbows back as your knees bend. Press out gently with your feet to keep the towel taut.'],
    ['back','Resist the return','Stay upright and slowly straighten your legs and arms together.']
  ], {props:[['hand','toe',5],['hand2','ankle',5]]});

  // A fixed bar and a belt that travels with the hips.
  for (const [name,chin,weighted,wide] of [['Pull-up|Pull-ups',false,false],['Chin-up|Chin-ups',true,false],['Weighted pull-up',false,true],
    ['Wide-grip pull-up',false,false,true]]) {
    const pull = (y, elbow) => ({
      head:[100,y-24], shoulder:[120,y], elbow:[elbow[0]+(wide?7:0),elbow[1],10], hand:[chin?122:wide?149:137,60,18],
      hip:[110,y+64], hip2:[90,y+64], knee:[114,y+111], ankle:[112,y+156], toe:[120,y+163],
      belt:[100,y+76,14], load:[100,y+86,14], bottom:[100,y+105,14]
    });
    const poses = [pull(wide?114:119,[chin?124:130,90]),pull(96,[chin?147:153,83]),
      pull(79,[chin?146:149,87]),pull(66,[chin?129:138,94])];
    const steps = [
      ['hands','Wrap the bar',wide ? 'Take a wider overhand grip with thumbs wrapped. Keep the width comfortable for your shoulders.' :
        chin ? 'Use a shoulder-width grip with palms toward you. Close your thumbs around the bar.' :
        'Take a full grip a little wider than your shoulders, palms facing away and thumbs wrapped.'],
      ['shoulders','Settle the hang','Start still with arms long. Brace your middle and gently draw your shoulders away from your ears.'],
      ['elbows','Pull toward the bar','Drive your elbows down toward your sides. Raise your chest until your chin clears the bar without craning your neck.'],
      ['core','Lower slowly','Keep your legs quiet and straighten your arms under control. Pause before pulling again.']
    ];
    const props = [[[42,60,18],[158,60,18],5]];
    if (weighted) {
      steps.unshift(['hips','Secure the load','Use a dip belt with the weight centered between your legs. Start with a load you can hold still.']);
      props.push(['hip','belt',4],['hip2','belt',4],['belt','load',3],['load','bottom',16,6]);
    }
    guide(name, poses, steps, {front:true,grasp:true,gripStyle:chin?'underhand':null,props});
  }
  const dip = {head:[101,20], shoulder:[100,44], elbow:[99,76], hand:[100,108],
    hip:[98,108], knee:[101,155], ankle:[63,179], toe:[68,197]};
  guide('Dip|Dips|Parallel bar dip', [dip,
    {...move(dip,0,14), head:[111,35], shoulder:[105,58], elbow:[83,81], hand:dip.hand},
    {...dip, head:[125,52], shoulder:[116,74], elbow:[84,80],
    hip:[96,135], knee:[105,181], ankle:[67,205], toe:[72,223]}], [
    ['hands','Support yourself','Grip parallel bars, palms facing in. Press down to straighten your arms and lift your feet clear.'],
    ['shoulders','Stay tall','Keep your shoulders away from your ears. Lean forward a little and hold your legs still.'],
    ['elbows','Lower slowly','Let your elbows bend back. Stop when your upper arms approach horizontal or sooner if your shoulders feel strained.'],
    ['chest','Press up','Push the bars down and rise smoothly to straight arms. Keep your chest open.']
  ], {grasp:true,props:[-24,24].flatMap(z => [[[74,108,z],[125,108,z],7],[[118,108,z],[118,230,z],5]])});
  const machine = {head:[99,20], shoulder:[100,44], elbow:[69,53], hand:[92,75],
    hip:[100,108], knee:[147,109], ankle:[155,153], toe:[174,158]};
  guide('Seated machine dip', [machine,{...machine, elbow:[91,75], hand:[100,105]}], [
    ['feet','Fit the seat','Plant both feet, sit against the pad and adjust the seat so your hands begin beside your lower ribs.'],
    ['hands','Grip the handles','Keep wrists straight and shoulders away from your ears. Keep your hips on the seat.'],
    ['elbows','Press down','Drive the handles toward your hips until your arms are almost straight. Keep your elbows close.',1],
    ['shoulders','Return slowly','Bend your elbows to return only as far as your shoulders stay comfortable and level.',0]
  ], {props:[[80,32,80,120,9],[80,120,135,120,10],[100,120,100,161,8],
    [[57,114,24],'hand',5],[[57,114,-24],'hand2',5]]});

  const limbs = ['elbow','hand','knee','ankle','toe'];
  function swap(pose) {
    const other = {...pose};
    for (const key of limbs) {
      other[key] = pose[key+'2'];
      other[key+'2'] = pose[key];
    }
    return other;
  }
  const stand = {head:[100,20], shoulder:[100,44], elbow:[105,76], hand:[130,56], hip:[100,108],
    knee:[109,154], ankle:[99,199], toe:[118,205]};
  const swing = {elbow:[74,64], hand:[95,88], elbow2:[120,65], hand2:[136,37]};
  const stride = {...stand, ...swing, knee2:stand.knee, ankle2:stand.ankle, toe2:stand.toe};
  const passing = {...stand, head:[100,16], shoulder:[100,40], hip:[100,104], elbow:[105,72], hand:[137,68], elbow2:[111,70], hand2:[143,66],
    knee:[121,146], ankle:[92,180], toe:[104,195], knee2:[117,147], ankle2:[88,181], toe2:[100,196]};
  const run = pose => [pose, passing, swap(pose), swap(passing)];
  const highKnee = {...stride, knee:[147,111], ankle:[144,156], toe:[163,160]};
  const upright = ['core','Stand tall','Start with your feet under your hips. Keep your ribs stacked over your pelvis as you run in place.'];
  const pump = ['elbows','Pump opposite arms','Drive the opposite arm forward with each knee lift. Keep elbows bent and hands loose.'];
  const land = ['feet','Land lightly','Return each foot under your hips and soften the knee on contact. Shorten the steps if you start to lean back.'];
  const climb = {...stride,knee:[141,131],ankle:[117,170],toe:[136,176],
    knee2:[108,154],ankle2:[89,195],toe2:[108,201]};
  const halfway = {...passing,knee:[133,139],ankle:[103,182],toe:[122,188],
    knee2:[139,131],ankle2:[99,155],toe2:[117,163]};
  guide('Stair climber', [climb,halfway,swap(climb),swap(halfway)].map(p=>({
    ...p,elbow:[125,66],hand:[156,59],elbow2:[125,66],hand2:[156,59],
    tread:[p.ankle[0]-8,p.toe[1]+3,16],end:[p.toe[0]+4,p.toe[1]+3,16],
    tread2:[p.ankle2[0]-8,p.toe2[1]+3,-16],end2:[p.toe2[0]+4,p.toe2[1]+3,-16]
  })), [
    ['hands','Start slowly','Step onto the machine and use the rails for balance. Choose a slow pace before you begin.'],
    ['feet','Place the whole foot','Keep your whole foot on each step. Press down with one leg as the other knee rises.'],
    ['hips','Alternate steps','Keep your hips level and torso tall. Alternate feet smoothly without hanging on the rails.']
  ], {loop:true,seconds:2.6,grasp:true,props:[['tread','end',6,23],['tread2','end2',6,23],[70,212,178,212,7,58],
    ...[-24,24].flatMap(z=>[[[142,64,z],[176,52,z],5],[[176,52,z],[176,206,z],5]])]});
  guide('High knees', run(highKnee), [
    upright, ['knees','Lift and switch','Raise one knee toward waist height, then quickly switch legs. Start by marching if needed.'], pump, land
  ], {loop:true, seconds:2.2});
  guide('High knee sprint', run({...highKnee, head:[110,21], shoulder:[108,44], elbow:[82,63], elbow2:[132,60], hand2:[146,32]}), [
    upright, ['knees','Build speed','Lift one thigh toward hip height. Drive that foot down while the other knee comes up. Accelerate in short steps.'],
    pump, land
  ], {loop:true, seconds:1.6});
  const kick = swap({...stride, knee:[102,155], ankle:[67,126], toe:[54,141]});
  const kicking = {...passing, knee:[106,150], ankle:[79,187], toe:[90,201],
    knee2:[104,151], ankle2:[62,168], toe2:[60,187]};
  guide('Butt kicks|Heel runs', [kick,kicking,swap(kicking),swap(kick)], [
    upright, ['feet','Lift your heels','Bend one knee and curl your heel toward your glutes. Switch as the foot returns to the floor.'],
    ['knees','Keep the knees low','Let your knees point down as you alternate. Keep your steps small and your shoulders relaxed.']
  ], {seconds:2});
  const lunge = {...stride, ...move(swing,8,49), head:[110,69], shoulder:[108,93], hip:[100,156],
    knee:[145,160], ankle:[138,200], toe:[157,205], knee2:[75,195], ankle2:[31,187], toe2:[40,205]};
  const hop = {...passing, knee:[112,146], ankle:[99,184], toe:[114,196], knee2:[108,147], ankle2:[93,185], toe2:[108,197]};
  const together = {...stride, elbow:[109,75], hand:[140,69], elbow2:[104,76], hand2:[135,70],
    knee:stand.knee, ankle:stand.ankle, toe:stand.toe};
  const split = {...hop,...swing,knee:[135,135], ankle:[123,178], toe:[140,189], knee2:[86,148], ankle2:[57,181], toe2:[70,196]};
  guide('Two-hop lunge drops', [together,hop,together,split,lunge,split,together,hop,together,swap(split),swap(lunge),swap(split)], [
    ['feet','Hop twice','Take two low hops with feet under your hips. On the second hop, split your feet forward and back.'],
    ['knees','Drop into a lunge','Land softly on two tracks. Bend both knees, keeping your front heel grounded and back knee clear of the floor.'],
    ['hips','Return and switch','Drive up through your front foot and bring your feet together. Repeat with the other leg in front.']
  ], {loop:true, seconds:6});
  const crouch = {head:[153,127], shoulder:[130,138], elbow:[138,172], hand:[145,205],
    hip:[72,162], knee:[117,159], ankle:[97,200], toe:[115,205]};
  const squat = {...crouch, head:[116,74], shoulder:[105,95], elbow:[119,124], hand:[138,150], hip:[78,153], knee:[124,163]};
  const tuck = {...plank, hip:[88,126], knee:[111,166], ankle:[66,181], toe:[72,199]};
  const extend = {...plank, hip:[90,141], knee:[70,183], ankle:[25,179], toe:[28,199]};
  const jump = {...move(stand,0,-16), elbow:[104,-4], hand:[101,-36]};
  const swingUp = {...stand, elbow:[128,60], hand:[160,62]};
  const reachUp = {...stand, elbow:[127,28], hand:[146,3]};
  guide('Push-up burpee|Burpee with push-up', [{...stand, hand:[121,104]}, squat, crouch, tuck, extend,
    plank, bent, low, bent, plank, extend, tuck, crouch, squat, swingUp, reachUp, jump, reachUp, swingUp], [
    ['hands','Plant both hands','Bend your knees and hips until you can set both hands on the floor ahead of your feet.'],
    ['feet','Shoot back','Step or hop back to a high plank, keeping your shoulders over your palms.'],
    ['chest','Do a push-up','Lower your chest with elbows angled back, then press your chest and hips up together.'],
    ['hips','Bring feet in','Hop or step both feet forward beside your hands. Sink into a squat before lifting your hands.'],
    ['knees','Jump and land','Reach overhead as you jump straight up. Land quietly, bending knees and hips before the next rep.']
  ], {palmsDown:true, loop:true,seconds:7,scenes:[null,
    {poses:[crouch,tuck,extend,plank],loop:false,seconds:3},
    {poses:[plank,bent,low],loop:false,seconds:3},
    {poses:[plank,extend,tuck,crouch,squat],loop:false,seconds:3},
    {poses:[squat,swingUp,reachUp,jump],loop:false,seconds:3}
  ]});

  const front = {head:[100,20], shoulder:[120,44], elbow:[123,76], hand:[124,108],
    hip:[110,108], hip2:[90,108], knee:[110,155], ankle:[110,200], toe:[120,205]};
  const spring = move(front,0,-9);
  const apart = {...front, hip:[110,116,-5], hip2:[90,116,-5], knee:[131,158,9], ankle:[144,200], toe:[154,205],
    head:[100,28], shoulder:[120,52]};
  const airborne = {...spring, knee:[121,146], ankle:[129,190], toe:[139,198]};
  const open = ['feet','Start narrow','Stand with feet close and knees soft. Keep your weight balanced and leave space to either side.'];
  const close = ['knees','Land softly','Hop back to the start with a little bend in your knees. Keep knees and toes pointing the same way.'];
  guide('Jumping jacks|Jumping jack', [front, {...airborne, elbow:[144,58], hand:[168,80]},
    {...airborne, elbow:[152,36], hand:[184,36]}, {...airborne, elbow:[140,10], hand:[159,-15]},
    {...apart, elbow:[126,21], hand:[108,-6]}], [
    open, ['hands','Sweep overhead','Jump your feet wider than your hips as your arms sweep out and up. Stop at a comfortable reach.'],
    ['shoulders','Sweep down','Bring your feet together while lowering your arms through the same wide arc. Keep your shoulders relaxed.'], close
  ], {front:true, seconds:2.2});
  guide('Press jacks', [{...front, elbow:[147,60], hand:[139,30]},
    {...airborne, elbow:[146,17], hand:[132,-12]}, {...apart, elbow:[125,20], hand:[124,-12]}], [
    open, ['elbows','Set your hands','Start with elbows bent and hands just outside your shoulders.'],
    ['hands','Press straight up','Hop your feet apart as you reach both hands overhead. Bring your hands back to shoulder level as your feet meet.'], close
  ], {front:true,seconds:2});
  const wideSquat = {head:[100,69,22], shoulder:[120,92,13], elbow:[130,121,24], hand:[105,101,34],
    hip:[110,148,-14], hip2:[90,148,-14], knee:[142,158,18], ankle:[144,200], toe:[154,205]};
  guide('Squat jack', [front, {...airborne, elbow:[133,64,8], hand:[115,88,18]},
    {...apart, elbow:[136,80,15], hand:[105,84,27]}, wideSquat], [
    open, ['hips','Jump into a squat','Hop wide and sit your hips back, letting your knees bend in line with your toes. Keep your heels down as you squat.'],
    ['feet','Spring together','Press through both feet to rise and hop back to a narrow stance. Step out and in for a quieter version.']
  ], {front:true,seconds:2.5});
  const guard = {elbow:[133,73,8], hand:[117,45,19], elbow2:[67,73,8], hand2:[83,45,19]};
  const punch = {...apart, elbow:[144,45,22], hand:[168,45,43], elbow2:[68,78,8], hand2:[84,50,19]};
  // Reflect a front-facing movement while keeping each limb on the same side of the body.
  function reverse(pose) {
    const mirrored = {head:[200-pose.head[0],...pose.head.slice(1)]};
    const axis = pose.hip[0] + pose.hip2[0];
    for (const key of ['shoulder','hip',...limbs]) {
      const [x,...yz] = pose[key], [a,...bc] = pose[key+'2'] ?? [axis-x,...yz];
      mirrored[key] = [200-a,...bc];
      mirrored[key+'2'] = [200-x,...yz];
    }
    return mirrored;
  }
  const guardStand = {...front,...guard};
  const jab = ['hands','Set your guard','Raise your fists beside your chin with elbows bent. Keep your wrists in line with your forearms.'];
  const retract = ['elbows','Return to guard','Keep a soft bend at full reach. Pull the fist straight back and alternate sides.'];
  const startJab = {...airborne,...move(guard,0,-9), elbow:[138,59,14], hand:[145,42,41]};
  guide('Jumping jabs', [guardStand,startJab,punch,startJab,guardStand,reverse(startJab),reverse(punch),reverse(startJab)], [
    jab, ['feet','Bounce out and in','Hop from a narrow stance to a wider one. Land with soft knees.'],
    ['shoulders','Jab on the landing','As your feet open, punch at shoulder height. Keep your other hand up.'], retract
  ], {front:true,grasp:true,loop:true,seconds:3});
  const stepPunch = {...move(punch,17,0), ankle2:[90,200], toe2:[80,205], knee2:[94,158,12]};
  const startPunch = {...move(startJab,8,7), knee2:[88,155,5], ankle2:[90,200], toe2:[80,205]};
  guide('Side step punches', [guardStand,startPunch,stepPunch,startPunch,
    guardStand,reverse(startPunch),reverse(stepPunch),reverse(startPunch)], [
    jab, ['feet','Step to the side','Step sideways with a soft knee, shifting your weight over that foot.'],
    ['hands','Punch and recover','Punch toward the side you stepped to, just below shoulder height. Bring your foot in as you reset your guard.'], retract
  ], {front:true,grasp:true,loop:true,seconds:3});
  const twist = {...front, head:[119,27,20], shoulder:[135,54,26], shoulder2:[105,46,-2],
    elbow:[126,82,38], hand:[136,51,36], elbow2:[76,46,12], hand2:[103,30,18],
    hip:[139,108], hip2:[119,108], knee:[142,155], ankle:[144,200], toe:[154,205],
    knee2:[117,112,45], ankle2:[109,153,26], toe2:[102,162,42]};
  const readySquat = {...wideSquat, elbow:[151,92,18], hand:[120,76,23]};
  const turning = {...readySquat,head:[111,45,22],shoulder:[132,68,20],shoulder2:[91,66,6],
    elbow:[149,86,41],hand:[129,62,42],elbow2:[61,66,14],hand2:[89,49,21],
    hip:[124,126,-8],hip2:[104,126,-8],knee:[145,155,18],knee2:[84,139,28],ankle2:[81,175,-2],toe2:[69,185,14]};
  guide('Squat twists', [readySquat,turning,twist,turning,readySquat,reverse(turning),reverse(twist),reverse(turning)], [
    ['hips','Sit into a squat','Stand wide, fingertips near your ears. Sit your hips back, keeping both heels on the floor.'],
    ['knees','Stand and turn','As you stand, raise one knee and turn your chest toward it. Bring your opposite elbow across without pulling on your head.'],
    ['feet','Reset your feet','Set the foot back down, face forward and squat again. Alternate sides.']
  ], {front:true,loop:true,seconds:4});
  const ready = {...front, head:[100,34,8], shoulder:[120,58,5], hip:[110,121,-10], hip2:[90,121,-10],
    elbow:[136,84,15], hand:[110,67,27], knee:[127,157,13], ankle:[120,200], toe:[130,205]};
  const quick = {...ready, knee:[124,145,27], ankle:[120,187,9], toe:[129,194,26],
    knee2:[73,157,13], ankle2:[80,200], toe2:[70,205]};
  guide('Quick feet', [ready,quick,ready,reverse(quick)], [
    ['knees','Get low','Take a shoulder-width stance, soften your knees and sit your hips back a little.'],
    ['feet','Tap the floor','Lift one foot just clear of the floor and quickly alternate. Stay light on the balls of your feet.'],
    ['head','Stay level','Look ahead. Keep your upper body steady and your steps short as you pick up the pace.']
  ], {front:true,loop:true,seconds:1.3});
  const stepping = {...stride, elbow:[90,74],hand:[120,83],elbow2:[113,73],hand2:[141,57],
    knee:[139,134], ankle:[117,174], toe:[136,180]};
  const across = {...move(stepping,16), knee:[129,154], knee2:[114,155], ankle:[131,199], toe:[150,205],
    ankle2:stand.ankle, toe2:stand.toe};
  const followStep = {...move(stepping,32), knee:[151,143], ankle:[117,172], toe:[136,178]};
  guide('On-off mat run', [together,stepping,across,swap(followStep),move(together,32),
    followStep,swap(across),swap(stepping)], [
    ['feet','Face a line','Stand just behind the edge of your mat or an imaginary line. Keep your steps small.'],
    ['knees','Run forward','Step over the line with one foot, then the other. Keep a slight bend in your knees.'],
    ['hips','Back up','Step both feet back over the line one at a time. Keep your chest up and change the lead foot on the next round.']
  ], {loop:true,seconds:2.5,props:[[126,211,179,211,4]]});
  const shuffling = {...move(ready,16), knee:[143,156,9], ankle:[155,200], toe:[165,205],
    knee2:[83,157,11], ankle2:[80,200], toe2:[70,205]};
  const end = move(ready,35);
  const floorReach = {...end, head:[175,119,54], shoulder:[184,138,32], shoulder2:[150,121,26],
    hip:[145,153,-16], hip2:[125,153,-16], elbow:[175,170,31], hand:[171,202,26],
    elbow2:[120,112,20], hand2:[93,95,13], knee:[173,166,20], knee2:[99,166,23]};
  const heisman = {...move(front,46), ...move(guard,46), knee2:[115,122,39], ankle2:[130,164,27], toe2:[121,173,43]};
  const lead = {...ready, knee:[133,151,17], ankle:[137,189,-5], toe:[147,194,12],
    knee2:[73,157,13], ankle2:[80,200], toe2:[70,205]};
  const followThrough = {...end, knee2:[100,151,16], ankle2:[96,189,-6], toe2:[86,194,11]};
  const bendDown = {...end,head:[154,64,34], shoulder:[171,86,26], shoulder2:[132,83,23],
    hip:[145,139,-14],hip2:[125,139,-14],knee:[170,161,19],knee2:[101,161,19],
    elbow:[180,116,29], hand:[161,141,32], elbow2:[105,96,20], hand2:[110,65,23]};
  function shuttle(...finish) {
    const track = [ready,lead,shuffling,followThrough,end];
    if (finish.length) track.push(...finish,end);
    track.push(followThrough,shuffling,lead);
    return track.concat(track.map(reverse));
  }
  const sideBase = ['hips','Set your stance','Stand with knees soft, hips slightly back and chest up. Keep your feet about shoulder-width apart.'];
  const follow = ['feet','Lead and follow','Push off one foot and step sideways with the other. Let the trailing foot follow without crossing your legs.'];
  const turn = ['knees','Change direction','Bend through your outside knee and hip to slow down, then push back the other way.'];
  guide('Lateral shuffle', shuttle(), [
    sideBase,follow,turn
  ], {front:true,loop:true,seconds:3});
  guide('Lateral shuffle to floor', shuttle(bendDown,floorReach,bendDown), [
    sideBase,follow,
    ['hands','Reach low','At the end of the shuffle, sit back and reach toward the floor by your outside foot. Stop where you can keep your back long.'], turn
  ], {front:true,loop:true,seconds:5});
  guide('Lateral Heisman run', shuttle(heisman), [
    sideBase,follow,
    ['knees','Drive a knee up','Plant the outside foot and lift the opposite knee toward waist height. Pause long enough to balance.'],
    ['feet','Go the other way','Set that foot down to start a quick run back. Alternate the knee drive at each end.']
  ], {front:true,loop:true,seconds:4});
  const over = {...move(ready,-25), knee:[106,130,30], ankle:[111,173,14], toe:[121,179,30],
    knee2:[58,157,13], ankle2:[55,200], toe2:[45,205]};
  guide('Lateral step over', [move(ready,-25),over,{...ready,knee:[128,157,9],ankle:[145,200],toe:[155,205]},reverse(over),move(ready,25)], [
    ['feet','Pick a marker','Stand beside an imaginary low hurdle with knees soft. Leave a clear landing space on the other side.'],
    ['knees','Lead across','Lift the knee closest to the hurdle, step over and transfer your weight onto that foot.'],
    ['hips','Bring the other leg','Lift your trailing foot clear and bring it across without crossing your legs. Reverse the sequence.']
  ], {front:true,seconds:4,props:[[100,199,100,205,5]]});
  const skate = {...move(ready,38), head:[142,58,27], shoulder:[162,78,12], shoulder2:[122,78,21],
    elbow:[188,93,0], hand:[210,113,-12], elbow2:[126,108,34], hand2:[155,120,41],
    hip:[148,134,-12], hip2:[128,134,-12], knee:[166,161,21], ankle:[156,200], toe:[166,205],
    knee2:[134,166,-44], ankle2:[173,185,-59], toe2:[182,193,-44]};
  const takeoff = {head:[120,27,11], shoulder:[140,49,6], hip:[130,111,-7], hip2:[110,111,-7],
    elbow:[158,73,8], hand:[169,102,7], elbow2:[94,80,19], hand2:[116,98,34],
    knee:[142,150,16], ankle:[139,193,3], toe:[147,201,18],
    knee2:[106,157,-18], ankle2:[132,190,-36], toe2:[143,195,-21]};
  guide('Skaters|Skater jumps', [skate,takeoff,airborne,reverse(takeoff),reverse(skate)], [
    ['hips','Load one side','Balance on one foot with your hips back, knee bent and the other leg trailing behind you.'],
    ['feet','Bound sideways','Push sideways to land on the opposite foot. Keep the distance small enough to land quietly.'],
    ['knees','Absorb the landing','Bend the landing knee in line with your toes as the free leg sweeps behind you. Tap the floor for balance if needed.'],
    ['hands','Swing across','Let the opposite hand swing toward the landing leg, then push off in the other direction.']
  ], {front:true,seconds:2.8});
  const bounce = {...spring, ankle:[110,187], toe:[119,198], elbow:[127,67], hand:[132,98]};
  const rebound = ['knees','Land quietly','Touch down on the balls of both feet with knees soft and let your ankles absorb the landing.'];
  guide('Pogo jump|Pogo jumps', [front, bounce], [
    ['feet','Stand tall','Set your feet about hip-width apart. Let your arms hang loose by your sides.'],
    ['hips','Spring straight up','Keep your torso tall and use your ankles to make a small vertical hop. Keep knee bend shallow.'], rebound
  ], {front:true,seconds:1.4});
  guide('Side-to-side pogo bounds', [move(front,-18),bounce,move(front,18),bounce], [
    ['feet','Choose a line','Start with both feet together on one side of a line.'],
    ['hips','Hop across','Spring through both ankles and travel a short distance sideways. Keep your hips over your feet.'], rebound,
    ['feet','Bounce back','Rebound in the other direction with the same small hop. Shorten the distance if your landings get loud.']
  ], {front:true,seconds:2.2,loop:true,props:[[100,200,100,207,3]]});
  const skip = {...front, knee:[115,152,4], ankle:[116,198], toe:[125,205], knee2:[79,148,19], ankle2:[84,182,-11], toe2:[78,193,4],
    elbow:[123,76], hand:[152,90], hand2:[48,90]};
  guide('Single-leg rope skip', [skip, {...move(skip,0,-5), hand:[148,96], hand2:[52,96]},
    {...move(skip,0,-12), hand:[153,80], hand2:[47,80]}, {...move(skip,0,-6), hand:[155,75], hand2:[45,75]}], [
    ['feet','Balance on one foot','Lift one foot just clear of the ground. Keep the standing knee soft and your gaze forward.'],
    ['hands','Turn an imaginary rope','Keep your elbows close and circle your wrists beside your hips as if turning a jump rope.'],
    ['knees','Hop lightly','Make one small hop per turn and land softly on the same foot. Change legs halfway through.']
  ], {front:true,loop:true,seconds:1.5});
}
