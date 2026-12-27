// The filenames below refer to the free Your Move clips in films/.
// Match by the guide's canonical movement so e.g. "flat bench press" works too.
const localFilms = new Map([
  ['Bench press','bench-press'],
  ['Cable fly','cable-fly'],
  ['Chest press','machine-chest-press'],
  ['Deadlift','deadlift'],
  ['Face pull','face-pull'],
  ['Goblet squat','goblet-squat'],
  ['Hammer curl','hammer-curl'],
  ['Lat pulldown','lat-pulldown'],
  ['Lateral raise','lateral-raise'],
  ['Leg extension','leg-extension'],
  ['Leg press','leg-press'],
  ['Neutral-grip cable row','seated-cable-row'],
  ['Overhead cable triceps extension','overhead-cable-extension'],
  ['Rope triceps pushdown','rope-pushdown'],
  ['Seated cable row','seated-cable-row'],
  ['Squat','squat']
]);

// Dedicated demonstrations on the original publishers' YouTube channels.
const demonstrations = new Map([
  ['Arnold press',['jeJttN2EWCo','PureGym']],
  ['Back extension',['qtjJUWCnDyE','Bodybuilding.com']],
  ['Barbell curl',['N5x5M1x1Gd0','PureGym']],
  ['Barbell row',['FsK19s8eGFs','PureGym']],
  ['Barbell split squat',['r1jukGZPnZI','3v']],
  ['Biceps curl',['cBSD6mQIPQk','Nuffield Health']],
  ['Bird dog',['KA0ekfSePrQ','Tone and Tighten']],
  ['Blast-off push-up',['Y5I_vHITwlY','Live Lean TV Daily Exercises']],
  ['Bodyweight squat',['l83R5PblSMA','PureGym']],
  ['Bulgarian split squat',['TEXl2b3__S4','PureGym']],
  ['Butt kicks',['TAqzN-qbacg','OriGym']],
  ['Cable curl',['GNlopToAZyg','PureGym']],
  ['Calf raise',['Zep-wKHWkNM','PureGym']],
  ['Chin-up',['fNZ8Ty7jSFA','Bodybuilding.com']],
  ['Crunch',['NnVhqMQRvmM','PureGym']],
  ['Curtsy lunge',['yVuDrPHXhFs','Horton Barbell']],
  ['Decline dumbbell press',['Pf1nDoqx_1A','Bodybuilding.com']],
  ['Dip',['2HYAeF6o7Bc','PureGym']],
  ['Dumbbell bench press',['AduT4Eq-iP0','PureGym']],
  ['Dumbbell row',['ZRSGpBUVcNw','PureGym']],
  ['Extend to tuck',['J1QHmMKEklw','Crazy Banker']],
  ['EZ-bar preacher curl',['Zbs3ko8ycyg','PureGym']],
  ['Front squat',['Q1Ypb8ZNzI4','PureGym']],
  ['Glute bridge',['tqp5XQPpTxY','PureGym']],
  ['Hanging leg raise',['uaxEVt2z4CE','Bodybuilding.com']],
  ['Heel tap',['FCiCWTb7W5k','QuickCoach']],
  ['High row',['UHrxqmzGgVg','West Hills Athletic Club']],
  ['Hip adduction',['CjAVezAggkI','PureGym']],
  ['Hip thrust',['aweBS7K71l8','PureGym']],
  ['Hollow flutter kicks',['P_rLdx864S8','Trèvol Lleida']],
  ['Incline bench press',['2jFFCy8JBU8','PureGym']],
  ['Incline dumbbell press',['oZVCBM9f8Eo','PureGym']],
  ['Incline Smith bench press',['yFQshytandQ','James Harrison']],
  ['JM press',['Tih5iHyELsE','Renaissance Periodization']],
  ['Kneel to squat',['89FvKU7nXls','Hypoxic Fitness']],
  ['Lateral shuffle to floor',['ckanXKvUmlE','Live Lean TV Daily Exercises']],
  ['Lateral squats',['VVoUApjqTjQ','Girls Gone Strong | Women\'s Health & Fitness']],
  ['Lateral step over',['IO78Iy9kRaU','Alyssa Kuhn, Arthritis Adventure']],
  ['Leg curl',['G5iP_YcDQdE','National Academy of Sports Medicine (NASM)']],
  ['Leg raise with hip lift',['3RMPdZJqX0k','Joanna Soh']],
  ['Lunge',['g8-Ge9S0aUw','PureGym']],
  ['Machine row',['wkSb_Ojhkro','EX Health & Fitness - Dr. Matt Eichler, D.C.']],
  ['Overhand machine row',['fnXwkWPvGB8','Charlie Cuthbert']],
  ['Overhead press',['G2qpTG1Eh40','Renaissance Periodization']],
  ['Overhead triceps extension',['9wxRhONFsRA','PureGym']],
  ['Pec deck',['eGjt4lk6g34','PureGym']],
  ['Plank up-down',['rP0OPzB2oo4','The GFG Exercise Library']],
  ['Pull-up',['PHdHnZcbsB8','PureGym']],
  ['Push-up',['Env8gAr_QnE','PureGym']],
  ['Push-up burpee',['XY-IUHhS6A8','Freedom 4 Life Fitness']],
  ['Rear delt fly',['xvEkgGUrGPM','BUILT BY FITNESS']],
  ['Reverse crunch with hip lift',['R98vFRkviR8','Reload Physical Therapy and Fitness']],
  ['Reverse EZ-bar curl',['O2nSoaUSGUQ','OPEX Fitness']],
  ['Reverse lunge',['xrPteyQLGAo','PureGym']],
  ['Reverse lunge kick · left',['MburFRifRfk','Live Lean TV Daily Exercises']],
  ['Reverse lunge kick · right',['MburFRifRfk','Live Lean TV Daily Exercises']],
  ['Reverse preacher curl',['DjqgGTYNtg8','Catalyst Athletics']],
  ['Romanian deadlift',['7j-2w4-P14I','Nuffield Health']],
  ['Seated hammer curl',['obovFxPjXSM','Travis Tarrant']],
  ['Seated machine dip',['Zg0tT27iYuY','Fitness Lab']],
  ['Shoulder press',['TsduLWuhlFM','PureGym']],
  ['Shoulder tap',['DyadWzu1FDo','Horton Barbell']],
  ['Shrug',['8lP_eJvClSA','Bodybuilding.com']],
  ['Single-arm cable triceps extension',['V6uVYGlpz8E','OPEX Fitness']],
  ['Single-leg rope skip',['nAa5ftHFw9c','Horton Barbell']],
  ['Single-leg V-up',['T7dt59hNPiY','Catalyst Athletics']],
  ['Sit-up',['pCX65Mtc_Kk','Detroit Medical Center']],
  ['Sit-up with cross punch',['jHWvyaGVH4s','Live Lean TV Daily Exercises']],
  ['Skaters',['0xkONtv15fc','QuickCoach']],
  ['Skull crusher',['D47mYdoKllE','MyTraining App']],
  ['Squat twists',['2pDCNqx6MQ0','Live Lean TV Daily Exercises']],
  ['Triceps pushdown',['LXkCrxn3caQ','PureGym']],
  ['Walking lunge',['mAgbXQdd4LM','PureGym']]
]);

// Prefer a single, clearly timed movement when several sessions cover it.
const preferredSessions = new Map([
  ['Bayesian cable curl','nippard-upper'],
  ['Bicycle crunch','tiff-dan-abs'],
  ['Flutter kicks','tiff-dan-abs'],
  ['Glute-ham raise','nippard-legs-b'],
  ['High knees','nml-standing'],
  ['Lying leg curl','nippard-lower'],
  ['Machine lateral raise','nippard-push-b'],
  ['Pendulum squat','nippard-lower'],
  ['Preacher curl','nippard-pull-a'],
  ['Starfish crunch','tiff-dan-abs'],
  ['T-bar row','cutler-back'],
  ['Weighted pull-up','nippard-upper']
]);

function demonstrationFor(item, sessions) {
  const film = localFilms.get(item.baseName);
  if (film) return {file:'films/'+film+'.mp4'};
  const direct = demonstrations.get(item.baseName);
  if (direct) return {video:direct[0],publisher:direct[1]};

  const candidates = [];
  for (const session of sessions) {
    for (const move of session.exercises) {
      if (guides.get(keyFor(move.name))?.baseName!==item.baseName) continue;
      const shared = session.exercises.some(other=>other.name!==move.name && other.start===move.start);
      const estimated = ['dan-singles','dan-cardio-core','tiff-dan-circuits'].includes(session.id);
      const preferred = preferredSessions.get(move.name)===session.id;
      // Resolve ties in catalog order, with more recent uploads first.
      const rank = (shared?0:4)+(estimated?0:2)+(preferred?1:0);
      candidates.push({video:session.video,publisher:session.publisher || session.creator,
        start:move.start,end:move.end,shared,estimated,rank});
    }
  }
  return candidates.sort((a,b)=>b.rank-a.rank)[0];
}

function youtubeLinks({video,start=0,end}) {
  const params = new URLSearchParams({playsinline:1,rel:0,autoplay:1});
  if (start) params.set('start',start);
  if (end) params.set('end',end);
  return {
    embed:'https://www.youtube-nocookie.com/embed/'+video+'?'+params,
    watch:'https://www.youtube.com/watch?v='+video+(start?'&t='+start+'s':'')
  };
}
