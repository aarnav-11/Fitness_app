// YouTube ID and publisher, optionally followed by the start and end of
// an exercise-specific chapter in seconds. Exact variants precede aliases.
const demonstrations = new Map([
  ['Arnold press',['jeJttN2EWCo','PureGym']],
  ['Back extension',['qtjJUWCnDyE','Bodybuilding.com']],
  ['Barbell curl',['GNO4OtYoCYk','Jeff Nippard',116,165]],
  ['Barbell row',['jLvqKgW-_G8','Jeff Nippard',299,326]],
  ['Barbell split squat',['r1jukGZPnZI','3v']],
  ['Bench press',['hWbUlkb5Ms4','Jeff Nippard']],
  ['Biceps curl',['GNO4OtYoCYk','Jeff Nippard',217,265]],
  ['Bird dog',['KA0ekfSePrQ','Tone and Tighten']],
  ['Blast-off push-up',['Y5I_vHITwlY','Live Lean TV Daily Exercises']],
  ['Bodyweight squat',['P-yaD24bUE8','Runna']],
  ['Bulgarian split squat',['TEXl2b3__S4','PureGym']],
  ['Butt kicks',['TAqzN-qbacg','OriGym']],
  ['Cable curl',['GNO4OtYoCYk','Jeff Nippard',612,628]],
  ['Cable fly',['4Y8QgiT2-OA','Physique Development']],
  ['Calf raise',['baEXLy09Ncc','Jeff Nippard']],
  ['Chest press',['unpNp3Wi2Gk','Renaissance Periodization with Jeff Nippard',733,945]],
  ['Chin-up',['jLvqKgW-_G8','Jeff Nippard',203,218]],
  ['Crunch',['NnVhqMQRvmM','PureGym']],
  ['Curtsy lunge',['yVuDrPHXhFs','Horton Barbell']],
  ['Dead bug',['YfXKQnfTSJk','Champion Physical Therapy and Performance']],
  ['Deadlift',['VL5Ab0T07e4','Jeff Nippard']],
  ['Decline dumbbell press',['Pf1nDoqx_1A','Bodybuilding.com']],
  ['Dip',['yN6Q1UI_xkE','Jeff Nippard']],
  ['Dumbbell bench press',['AduT4Eq-iP0','PureGym']],
  ['Dumbbell pullover',['moKuOuFNBDM','BarBend']],
  ['Dumbbell row',['djKXLt7kv7Q','Jeff Nippard']],
  ['Extend to tuck',['J1QHmMKEklw','Crazy Banker']],
  ['EZ-bar preacher curl',['Zbs3ko8ycyg','PureGym']],
  ['Face pull',['0Po47vvj9g4','PureGym']],
  ['Front squat',['Q1Ypb8ZNzI4','PureGym']],
  ['Glute bridge',['wPM8icPu6H8','Well+Good']],
  ['Goblet squat',['CkFzgR55gho','Physique Development']],
  ['Hammer curl',['GNO4OtYoCYk','Jeff Nippard',786,855]],
  ['Hammer Strength row',['Ss7Tv4NiQRk','Core Blend Training']],
  ['Hanging leg raise',['uaxEVt2z4CE','Bodybuilding.com']],
  ['Heel tap',['FCiCWTb7W5k','QuickCoach']],
  ['High row',['UHrxqmzGgVg','West Hills Athletic Club']],
  ['Hip abduction',['3ryh7PNhz3E','Jeff Nippard',500,543]],
  ['Hip adduction',['CjAVezAggkI','PureGym']],
  ['Hip thrust',['xDmFkJxPzeM','Jeff Nippard']],
  ['Hollow flutter kicks',['P_rLdx864S8','Trèvol Lleida']],
  ['Incline dumbbell press',['DWIRywufvvc','Chris Bumstead']],
  ['Incline Smith bench press',['yFQshytandQ','James Harrison']],
  ['JM press',['Tih5iHyELsE','Renaissance Periodization']],
  ['Kneel to squat',['89FvKU7nXls','Hypoxic Fitness']],
  ['Lat pulldown',['O94yEoGXtBY','Jeff Nippard',132,252]],
  ['Lat pullover',['jLvqKgW-_G8','Jeff Nippard',637,674]],
  ['Lateral raise',['SgyUoY0IZ7A','Jeff Nippard',100,163]],
  ['Lateral shuffle to floor',['ckanXKvUmlE','Live Lean TV Daily Exercises']],
  ['Lateral squats',['VVoUApjqTjQ','Girls Gone Strong | Women\'s Health & Fitness']],
  ['Lateral step over',['IO78Iy9kRaU','Alyssa Kuhn, Arthritis Adventure']],
  ['Leg curl',['H6mRkx1x77k','Jeff Nippard',388,501]],
  ['Leg extension',['ljO4jkwv8wQ','Jeff Nippard']],
  ['Leg press',['nDh_BlnLCGc','Jeff Nippard']],
  ['Leg raise with hip lift',['3RMPdZJqX0k','Joanna Soh']],
  ['Lunge',['g8-Ge9S0aUw','PureGym']],
  ['Machine preacher curl',['dnJ1vNlhzHY','Max Euceda']],
  ['Neutral-grip cable row',['lJoozxC0Rns','PureGym']],
  ['Overhand machine row',['fnXwkWPvGB8','Charlie Cuthbert']],
  ['Overhead cable triceps extension',['OpRMRhr0Ycc','Jeff Nippard',275,295]],
  ['Overhead press',['_RlRDWO2jfg','Jeff Nippard']],
  ['Overhead triceps extension',['9wxRhONFsRA','PureGym']],
  ['Pendlay row',['jLvqKgW-_G8','Jeff Nippard',351,378]],
  ['Plank up-down',['rP0OPzB2oo4','The GFG Exercise Library']],
  ['Preacher curl',['Fl8C_-E0Pig','Train With Cuz']],
  ['Prone W pull',['zeOUOSmioNI','Harri Flower Personal Training']],
  ['Push-up',['WDIpL0pjun0','National Academy of Sports Medicine (NASM)']],
  ['Push-up burpee',['XY-IUHhS6A8','Freedom 4 Life Fitness']],
  ['Rear delt fly',['SgyUoY0IZ7A','Jeff Nippard',696,718]],
  ['Reverse crunch with hip lift',['R98vFRkviR8','Reload Physical Therapy and Fitness']],
  ['Reverse EZ-bar curl',['O2nSoaUSGUQ','OPEX Fitness']],
  ['Reverse lunge',['xrPteyQLGAo','PureGym']],
  ['Reverse lunge kick · left',['MburFRifRfk','Live Lean TV Daily Exercises']],
  ['Reverse lunge kick · right',['MburFRifRfk','Live Lean TV Daily Exercises']],
  ['Reverse preacher curl',['DjqgGTYNtg8','Catalyst Athletics']],
  ['Romanian deadlift',['_oyxCn2iSjU','Jeff Nippard']],
  ['Rope triceps pushdown',['OpRMRhr0Ycc','Jeff Nippard',60,129]],
  ['Seated cable row',['lJoozxC0Rns','PureGym']],
  ['Seated calf raise',['6O5hh1rBtx8','Colossus Fitness']],
  ['Seated hammer curl',['obovFxPjXSM','Travis Tarrant']],
  ['Seated machine dip',['OpRMRhr0Ycc','Jeff Nippard',705,728]],
  ['Shoulder tap',['DyadWzu1FDo','Horton Barbell']],
  ['Shrug',['8lP_eJvClSA','Bodybuilding.com']],
  ['Single-arm cable triceps extension',['V6uVYGlpz8E','OPEX Fitness']],
  ['Single-leg rope skip',['nAa5ftHFw9c','Horton Barbell']],
  ['Single-leg V-up',['T7dt59hNPiY','Catalyst Athletics']],
  ['Sit-up',['pCX65Mtc_Kk','Detroit Medical Center']],
  ['Sit-up with cross punch',['jHWvyaGVH4s','Live Lean TV Daily Exercises']],
  ['Skaters',['0xkONtv15fc','QuickCoach']],
  ['Skull crusher',['popGXI-qs98','Jeff Nippard']],
  ['Squat',['bEv6CCg2BC8','Jeff Nippard']],
  ['Squat twists',['2pDCNqx6MQ0','Live Lean TV Daily Exercises']],
  ['Triceps pushdown',['OpRMRhr0Ycc','Jeff Nippard',129,161]],
  ['Walking lunge',['mAgbXQdd4LM','PureGym']],
  ['Wide-grip row',['jLvqKgW-_G8','Jeff Nippard',577,590]]
]);

// If more than one workout covers the same guide, explicitly choose one.
// An upload date or a change to the catalog order must not change the demo.
const preferredSessions = new Map([
  ['Bayesian cable curl','nippard-upper'],
  ['Bicycle crunch','tiff-dan-abs'],
  ['Cable chest press','sulek-return-chest'],
  ['Diamond push-up','nippard-push-b'],
  ['Dumbbell stiff-legged deadlift','cutler-legs'],
  ['EZ-bar curl','nippard-pull-a'],
  ['Flutter kick','tiff-dan-abs'],
  ['Glute-ham raise','nippard-legs-b'],
  ['Hamstring walkout','calisthenics-family-day-5'],
  ['High knees','nml-standing'],
  ['Incline bench press','nippard-upper'],
  ['Incline dumbbell curl','bumstead-2020-back'],
  ['Incline machine chest press','bumstead-2020-shoulders'],
  ['Lying leg curl','nippard-lower'],
  ['Machine biceps curl','sulek-arms'],
  ['Machine lateral raise','nippard-push-b'],
  ['Machine row','nippard-pull-a'],
  ['Machine shoulder press','nippard-push-b'],
  ['Overhead cable curl','nippard-pull-b'],
  ['Pec deck','bumstead-chest-shoulders'],
  ['Pendulum squat','nippard-lower'],
  ['Plate-loaded chest press','bumstead-2020-chest'],
  ['Pull-up','nippard-pull-b'],
  ['Reverse crunch','calisthenics-family-day-3'],
  ['Reverse pec deck','nippard-pull-b'],
  ['Russian twist','calisthenics-family-day-3'],
  ['Shoulder press','bumstead-chest-shoulders'],
  ['Sissy squat','fitnessfaqs-legs'],
  ['Starfish crunch','tiff-dan-abs'],
  ['T-bar row','cutler-back'],
  ['Underhand lat pulldown','bumstead-pull'],
  ['Weighted pull-up','nippard-upper']
]);

function demonstrationFor(item, sessions) {
  const exact = preferredSessions.get(item.name);
  const direct = demonstrations.get(item.name) ?? (!exact && demonstrations.get(item.baseName));
  if (direct) {
    const [video,publisher,start,end] = direct;
    return {video,publisher,start,end};
  }

  const preferred = exact ?? preferredSessions.get(item.baseName);
  for (const session of sessions) {
    if (preferred && session.id!==preferred) continue;
    const move = session.exercises.find(x=>x.name===item.name)
      ?? session.exercises.find(x=>guides.get(keyFor(x.name))?.baseName===item.baseName);
    if (!move) continue;
    const shared = session.exercises.some(x=>x.name!==move.name && x.start===move.start);
    const estimated = ['dan-singles','dan-cardio-core','tiff-dan-circuits'].includes(session.id);
    return {video:session.video,publisher:session.publisher || session.creator,
      start:move.start,end:move.end,shared,estimated};
  }
}

function youtubeWatchURL({video,start}) {
  return 'https://www.youtube.com/watch?v='+video+(start?'&t='+start+'s':'');
}
