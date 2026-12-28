import { macroPills, macros, tracks, shapes, palettes, readDesign } from './pills.js';
import { exerciseHistory, mealSlot, suggestedExercises, suggestedMeals, suggestedWorkout } from './history.js';
import { starters as presets, searchPresets, matchesSplit, muscleTargets, presetTraining, suggestedFace, suggestedSplit } from './presets.js';

const $ = s => document.querySelector(s);
const page = $('#page'), overlay = $('#overlay');
const paths = {
  sparkle:'M10 4c0 6 3 9 8 9-5 0-8 3-8 9 0-6-3-9-8-9 5 0 8-3 8-9ZM19 2v6m-3-3h6',
  form:'M12 3a2 2 0 1 1 0 4 2 2 0 0 1 0-4ZM2 6v4m20-4v4M2 8h4l1 3h10l1-3h4M12 11v5m-5 6 5-6 5 6',
  plus: 'M12 4v16M4 12h16', close: 'M6 6l12 12M18 6L6 18', check: 'M5 12l5 5L20 6',
  next: 'M9 5l7 7-7 7', back: 'M15 5l-7 7 7 7', down: 'M5 9l7 7 7-7',
  settings: 'M3 6h5m4 0h9M3 12h11m4 0h3M3 18h3m4 0h11M9 3v6m7 0v6m-8 0v6',
  grid: 'M4.5 3h4A1.5 1.5 0 0 1 10 4.5v4A1.5 1.5 0 0 1 8.5 10h-4A1.5 1.5 0 0 1 3 8.5v-4A1.5 1.5 0 0 1 4.5 3Z M15.5 3h4A1.5 1.5 0 0 1 21 4.5v4A1.5 1.5 0 0 1 19.5 10h-4A1.5 1.5 0 0 1 14 8.5v-4A1.5 1.5 0 0 1 15.5 3Z M4.5 14h4A1.5 1.5 0 0 1 10 15.5v4A1.5 1.5 0 0 1 8.5 21h-4A1.5 1.5 0 0 1 3 19.5v-4A1.5 1.5 0 0 1 4.5 14Z M15.5 14h4A1.5 1.5 0 0 1 21 15.5v4A1.5 1.5 0 0 1 19.5 21h-4A1.5 1.5 0 0 1 14 19.5v-4A1.5 1.5 0 0 1 15.5 14Z',
  meals: 'M3 2v6q0 3 3 3h1q3 0 3-3V2M6.5 2v20M19 22V2c-3 2-4.5 7-4.5 12H19',
  calendar:'M5 4h14q2 0 2 2v13q0 2-2 2H5q-2 0-2-2V6q0-2 2-2ZM3 9h18M8 2v4m8-4v4M8 13h.1M12 13h.1M16 13h.1M8 17h.1M12 17h.1M16 17h.1',
  chart:'M5 21v-8m7 8V3m7 18V9',
  face:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M8 9v1m8-1v1m-8 4q4 5 8 0',
  info:'M12 11v7m0-12v.3',
  search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6',
  timer:'M21 13a9 9 0 1 1-18 0 9 9 0 1 1 18 0M10 1h4m-2 3V1m6 5 2-2M12 8v5l3 2',
  play:'M5 3.8Q5 2 6.7 3L21 11.2Q22.3 12 21 12.8L6.7 21Q5 22 5 20.2Z',
  arrow:'M4 12h16m-7-7 7 7-7 7', minus:'M5 12h14',
};
const icon = (name, size=20) => `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="${name==='play'?'currentColor':'none'}" stroke="currentColor" stroke-width="${name==='play'?0:2}" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name]}"/></svg>`;
const esc = s => String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const button = (action,title,cls='',label='') => `<button type="button" class="${cls}" data-go="${esc(action)}" ${label?'aria-label="'+esc(label)+'"':''}>${title}</button>`;
const round = (action,name,label) => button(action,icon(name,21),'round',label);
const arrow = `<span class="chevron">${icon('next',16)}</span>`;
const header = (name,actions='') => `<header><h1>${name}</h1>${actions}</header>`;
const label = (title,sub='') => `<div class="grow"><h3>${esc(title)}</h3>${sub?`<p>${esc(sub)}</p>`:''}</div>`;
const heading = (title,actions='') => `<div class="heading"><h2>${title}</h2>${actions}</div>`;
const fmt = n => (+n).toLocaleString('en-US',{maximumFractionDigits:2});
const fix = n => +(+n).toFixed(2);
const pad = n => (''+n).padStart(2,'0');
const dateKey = d => `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const date = k => new Date(k+'T12:00');
const shift = (d,n) => new Date(d.getFullYear(), d.getMonth(), d.getDate()+n,12);
const today = () => dateKey(new Date());
const localDate = e => new Date(e.at*1000);
const asDate = e => dateKey(localDate(e));
const dayLabel = (d,opts={weekday:'short',day:'numeric',month:'short'}) => d.toLocaleDateString('en-US',opts);
const timeLabel = d => d.toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'});
const volume = w => w.exercises.reduce((n,x)=>n+x.sets.reduce((m,s)=>m+s.kg*s.reps,0),0);
const seconds = n => Math.floor(n/60)+':'+pad(n%60);
const tabs = ['Workouts','Nutrition','Calendar','Progress','Face'];
let entries=[], cursor=0, goals={}, tab=0, day=today(), history=today(), unit=localStorage.getItem('unit')||'kg';
let active=JSON.parse(localStorage.getItem('session')||'null'), editing=null, selected=null, toastTimeout;
let design=readDesign(localStorage.getItem('progressDesign'));
const dailyMark=(sum,goals,workout,face,large)=>macroPills(sum,goals,workout,face,large,design.shape);
function applyColors(){
  tracks.forEach((key,i)=>document.documentElement.style.setProperty('--'+key,design.colors[i]));
}
applyColors();
const creatorPlans = [];
const byId = id => [...entries,...presets,...creatorPlans].find(r=>r.id===id);
const planFor = source => creatorPlans.find(p=>p.data.sourceURL===source);
const creators = () => [...new Set(creatorPlans.map(p=>p.info.creator))];
const rows = kind => entries.filter(e=>e.kind===kind);
const faceDays = () => new Set(rows('face').map(asDate));
const plans = key => rows('routine').filter(r=>r.data.scheduledDays.includes(key) && !rows('workout').some(e=>asDate(e)===key&&e.data.routineID===r.id));
const fromKg = (kg,u=unit) => u==='lb'?kg/0.45359237:kg;
const toKg = (n,u=unit) => u==='lb'?n*0.45359237:+n;
const mass = kg => fmt(fromKg(kg))+' '+unit;
const recent = n => rows('workout').filter(e=>asDate(e)>=dateKey(shift(new Date(),1-n))&&asDate(e)<=today());
const total = list => list.reduce((t,e)=>t+volume(e.data),0);
function toast(text) {
  clearTimeout(toastTimeout);
  $('#toast').textContent=text;
  toastTimeout=setTimeout(()=>$('#toast').textContent='',2400);
}
async function request(op='read',args={}) {
  const payload = op==='sync'?{op,changes:args,cursor}:{op,args};
  const response = await fetch('/journal',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
  const data = await response.json();
  if(!response.ok) throw Error(data.error||'Save failed. Please try again.');
  if(op==='desktop')return data;
  cursor=data.cursor;
  entries=data.entries.sort((a,b)=>b.at-a.at);
  goals=rows('goals')[0]?.data||{};
}
function workoutMonth(d,meals,trained,faces) {
  const y=d.getFullYear(), m=d.getMonth(), offset=mondayOffset(d);
  const days=new Date(y,m+1,0).getDate();
  let html=`<b>${dayLabel(d,{month:'short'})}</b>`;
  for(let i=1;i<=days;i++){
    const k=dateKey(new Date(y,m,i)), start=i===1?`style="grid-column:${offset+1}"`:'';
    const food=meals.get(k), workout=trained.has(k), face=faces.has(k);
    html+=`<div ${start} data-date="${k}" class="${k>today()?'future':''}">${food||workout||face?dailyMark(food,goals,workout,face):'<i></i>'}</div>`;
  }
  return `<div class="month">${html}</div>`;
}
function routineLabel(r,title) {
  const n=r.data.exercises.length, sets=r.data.exercises.reduce((t,x)=>t+x.sets.length,0);
  return label(r.data.creator?r.data.creator+" · "+r.data.name:title,`${n} exercise${n===1?'':'s'}  ·  ${sets} set${sets===1?'':'s'}`);
}
function routineItem(r) {
  return button('detail:'+r.id,routineLabel(r,r.info?.title??r.data.name)+arrow,'item');
}
function ago(e) {
  if(!e) return 'Log a weigh-in';
  const minutes=Math.floor((Date.now()/1000-e.at)/60);
  return minutes<1?'Just now':minutes<60?minutes+'m ago':minutes<1440?Math.floor(minutes/60)+'h ago':dayLabel(localDate(e));
}
function workoutActions(now) {
  const planned=plans(dateKey(now)), history=rows('workout');
  const next=suggestedWorkout(history,rows('routine'),planned,now);
  const name=next?.data.name;
  const title=next?'Start your '+esc(name)+(/workout$/i.test(name)?'':' workout'):'Start workout';
  const empty=next||planned.length?button('start','Start an empty workout','muted'):'';
  const repeat=!planned.length&&history.length&&history[0].id!==next?.id?button('start:'+history[0].id,'<span>Repeat '+esc(history[0].data.name)+'</span>','link repeat'):'';
  return `${planned.length?`<h2>Planned for today</h2><div class="card list">${planned.map(routineItem).join('')}</div>`:next?'<p>Based on your recent workouts</p>':''}
    ${next||!planned.length?button(next?'start:'+next.id:'start',title,'primary'):''}
    ${empty||repeat?`<div class="row">${empty}${repeat}</div>`:''}`;
}
function workouts() {
  const now=new Date(), latest=rows('weight')[0], target=goals.weeklyWorkouts;
  const count=recent((now.getDay()+6)%7+1).length;
  const months=[-1,0].map(i=>new Date(now.getFullYear(),now.getMonth()+i,1));
  const first=dateKey(months[0]);
  const trained=new Set(rows('workout').map(asDate).filter(k=>k>=first&&k<=today())), meals=foodDays(), faces=faceDays();
  const ring=`<div class="ring"><svg width="66" height="66" viewBox="0 0 66 66" fill="none"><circle cx="33" cy="33" r="31" stroke="#414148" stroke-width="3.6"/><circle cx="33" cy="33" r="31" stroke="var(--accent)" stroke-width="3.6" stroke-linecap="round" stroke-dasharray="${target&&count?194.78*Math.min(count/target,1):0} 195" transform="rotate(-90 33 33)"/></svg>${count}</div>`;
  const saved=rows('routine');
  return header('Workouts',round('suggestions','sparkle','Suggested for you')+round('settings','settings','Settings')+round('add','plus','Add'))+`<div class="stack">
    <div class="tilegrid">
    ${button('goals',ring+label('This week',target?'Goal of '+target+' workout'+(target===1?'':'s'):'Set a weekly goal'),'tile card')}
    ${button('weight',`<div class="mass ${latest&&fmt(fromKg(latest.data.kg)).length>5?'long':''}">${latest?fmt(fromKg(latest.data.kg)):'—'} <span>${unit}</span></div>`+label('Body weight',ago(latest)),'tile card')}
    </div>
    ${button('workout-calendar',`<div class="months">${months.map(d=>workoutMonth(d,meals,trained,faces)).join('')}</div><div class="row">${label('Workout days','Last 2 months')}<strong>${trained.size}</strong>${arrow}</div>`,'activity card')}
    ${button('tab:3',label('Volume lifted','Last 7 days')+`<strong>${fmt(Math.round(fromKg(total(recent(7)))))} <span>${unit}</span></strong>`+arrow,'volume card row')}
    ${active?'':`<div id="workout-actions" class="stack" data-minute="${Math.floor(now/60000)}">${workoutActions(now)}</div>`}
  </div>
  ${heading('Routines',button('new','New','link'))}
  ${creatorPlans.length?button('creators',label('Creator workouts',creatorPlans.length+' presets · '+creators().length+' creators')+arrow,'card row creator-entry'):''}
  ${saved.length?`<div class="card list">${saved.map(routineItem).join('')}</div><p style="margin:16px 0 10px">Presets</p>`:''}
  <div class="card list">${presets.map(routineItem).join('')}</div>`;
}
function fit(){document.documentElement.style.setProperty('--fit',Math.min(1,(innerHeight-32)/880,(innerWidth-24)/421));}
window.addEventListener('resize',fit);
fit();


const bar = (value,target) => target?`<div class="track"><div style="width:${Math.min(100,value/target*100)}%"></div></div>`:'';
function mealCard(e){
  const m=e.data;
  return button('meal:'+e.id,`<div class="row">${label(m.name)}<b>${fmt(m.calories)} kcal</b>${arrow}</div>
    <p>${fmt(m.protein)}g protein · ${fmt(m.carbs)}g carbs · ${fmt(m.fat)}g fat</p><small>${timeLabel(localDate(e))}</small>`,'card meal');
}
const macroName=k=>k[0].toUpperCase()+k.slice(1);
function foodDays(){
  const days=new Map();
  for(const e of rows('meal')){
    const key=asDate(e);
    if(!days.has(key))days.set(key,{protein:0,carbs:0,fat:0,calories:0});
    const sum=days.get(key);
    for(const [k] of targets)sum[k]+=e.data[k]||0;
  }
  return days;
}
function macroSummary(sum,workouts,face){
  return `<div class="daily-pills" role="img" aria-label="Face ${face?'done':'pending'}, ${workouts} workout${workouts===1?'':'s'} logged">
    ${dailyMark(sum||{},goals,workouts>0,face,true)}
  </div><div class="macro">${macros.map(k=>
    `<div><b style="color:var(--${k})">${macroName(k)}</b>
    <strong>${fmt(sum?.[k]||0)}<span>${goals[k]?' / '+fmt(goals[k]):''} g</span></strong>
    ${goals[k]&&sum?.[k]>goals[k]?`<small>${fmt(sum[k]-goals[k])} g over</small>`:''}</div>`
  ).join('')}</div>`;
}
function meals(){
  const list=rows('meal').filter(e=>asDate(e)===day), sum=foodDays().get(day);
  const kcal=sum?.calories||0, target=goals.calories;
  const workouts=rows('workout').filter(e=>asDate(e)===day).length;
  return header('Nutrition',button('food-calendar','Calendar','link','Open nutrition calendar')+round('meal','plus','Log meal'))+
  `<div class="between daybar">${button('day-prev',icon('back',17),'','Previous day')}
    <label>${day===today()?'Today':dayLabel(date(day))} ${icon('down',13)}<input type="date" aria-label="Food log day" id="food-date" max="${today()}" value="${day}"></label>
    <button aria-label="Next day" data-go="day-next" ${day===today()?'disabled':''}>${icon('next',17)}</button></div>
    <section class="card food"><div class="between"><h3>Calories</h3>${button('goals',target?'Edit goals':'Set goals','link')}</div>
    <div class="metric">${fmt(Math.round(kcal))} <span>${target?'/ '+fmt(target)+' ':''}kcal</span></div>
    ${bar(kcal,target)}${target?`<p>${fmt(Math.round(Math.abs(target-kcal)))} kcal ${kcal>target?'over goal':'left'}</p>`:''}
    <div class="divided macro-block">${macroSummary(sum,workouts,faceDays().has(day))}</div></section>
    ${heading('Food log')}<div class="stack">${list.map(mealCard).join('')||button('meal','Log your first meal','primary')}</div>`;
}
function weightCard(e){
  return button('weight:'+e.id,label('Body weight',dayLabel(localDate(e))+' · '+timeLabel(localDate(e)))+`<b>${mass(e.data.kg)}</b>`+arrow,'row card');
}
const weekdays=()=>'MTWTFSS'.split('').map(letter=>`<small>${letter}</small>`).join('');
const mondayOffset=d=>(d.getDay()+6)%7;
function activityGrid(start,through,overview,days=foodDays()){
  const workouts=new Set(rows('workout').map(asDate)), faces=faceDays(), current=today();
  const done=new Set(rows('workout').map(e=>e.data.routineID+':'+asDate(e)));
  const planned=new Set(rows('routine').flatMap(r=>r.data.scheduledDays.filter(k=>!done.has(r.id+':'+k))));
  let html='';
  for(let d=start;d<=through;d=shift(d,1)){
    const k=dateKey(d), sum=days.get(k), trained=workouts.has(k), face=faces.has(k), upcoming=!overview&&planned.has(k);
    if(overview&&d.getDay()===1){
      const end=shift(d,6);
      if(end.getMonth()!==d.getMonth()||d.getDate()===1){
        const month=new Date(end.getFullYear(),end.getMonth(),1);
        if(month<=through)html+=`<div class="month-marker"><strong style="grid-column:${mondayOffset(month)+1}">${dayLabel(month,{month:'short'})}${month.getMonth()===0?`<small>${month.getFullYear()}</small>`:''}</strong></div>`;
      }
    }
    const label=sum?macros.map(key=>macroName(key)+' '+fmt(sum[key])+' g').join(', '):'No meals';
    const first=d===start?`style="grid-column:${mondayOffset(d)+1}"`:'';
    html+=`<button ${first} data-go="day:${k}" aria-label="${k}, ${trained?'Workout completed, ':''}${upcoming?'Workout planned, ':''}${face?'Facial exercise completed, ':''}${label}" aria-pressed="${k===history}" class="${upcoming?'planned':k>current?'future':''}">
      <span>${d.getDate()}</span>${sum||trained||face?dailyMark(sum,goals,trained,face):'<i></i>'}</button>`;
  }
  return `<div class="food-grid">${overview?'':weekdays()}${html}</div>`;
}
function dailyHistory(){
  const earliest=entries.filter(e=>e.kind==='meal'||e.kind==='workout'||e.kind==='face').at(-1);
  const d=new Date(Math.min(earliest?localDate(earliest):new Date(),date(history),shift(new Date(),-365)));
  d.setDate(1);
  show('Daily history',activityGrid(shift(d,-mondayOffset(d)),date(today()),true),'close',button('history-today','Today','link'),true);
  const body=$('.sheetbody');
  body.classList.add('daily-history');
  body.insertAdjacentHTML('beforebegin',`<div class="weekday-row">${weekdays()}</div>`);
  const selected=body.querySelector('[aria-pressed="true"]');
  body.scrollTop=selected?selected.offsetTop-body.offsetTop-body.clientHeight/2:body.scrollHeight;
}
function calendarView(){
  const d=date(history), y=d.getFullYear(), m=d.getMonth(), pending=plans(history);
  const days=foodDays(), sum=days.get(history);
  const grid=activityGrid(new Date(y,m,1),new Date(y,m+1,0),false,days);
  const head=`<div class="between">${button('month-prev',icon('back',17),'','Previous month')}<h3>${dayLabel(d,{month:'long',year:'numeric'})}</h3>
    ${button('food-zoom','Zoom out','link','Zoom out to daily history')}
    ${button('month-next',icon('next',17),'','Next month')}</div>`;
  const logs=entries.filter(e=>['workout','meal','weight'].includes(e.kind)&&asDate(e)===history);
  const completed=logs.filter(e=>e.kind==='workout').length, face=faceDays().has(history);
  return header('Calendar',button('today','Today','link')+(history<=today()?round('add-history','plus','Add an entry'):round('plan','plus','Plan workout')))+
    `<div class="card calcard">${head}${grid}</div>`+
    heading(dayLabel(d,{weekday:'long',month:'short',day:'numeric'}),sum?`<small>${fmt(sum.calories)} kcal</small>`:'')+
    `<div class="stack">
    ${history>=today()&&!pending.length?button('plan',icon('plus')+'Plan workout','card link plan-workout'):''}
    ${pending.map(e=>list(`<div class="between"><small class="plannedLabel">Planned</small>${button('remove-plan:'+e.id,'Remove','muted','Remove '+e.data.name+' from this day')}</div>`+routineItem(e))).join('')}
    ${sum||completed||face?`<div class="card">${macroSummary(sum,completed,face)}</div>`:''}
    ${rows('face').filter(e=>e.data&&asDate(e)===history).map(e=>list(button('face-plan:'+e.id,label(e.data.name,'Face · '+faceSummary(e.data))+arrow,'item'))).join('')}
    ${logs.map(e=>e.kind==='workout'?`<div class="card list">${routineItem(e)}</div>`:e.kind==='meal'?mealCard(e):weightCard(e)).join('')||(history<today()&&!pending.length&&!face?'<p>No entries for this day.</p>':'')}</div>`;
}
function planWorkout(){
  show('Plan workout',`<div class="stack">
    <h3>${dayLabel(date(history),{dateStyle:'full'})}</h3>
    <label class="face-search">${icon('search',18)}<input type="search" id="plan-search" placeholder="Workout, creator or exercise" aria-label="Find a workout"></label>
    ${list(line('plan-new','New workout'))}</div><div id="plan-options"></div>`,'close','',true);
  planOptions('');
}
function planOptions(query){
  const saved=rows('routine'), term=query.trim().toLowerCase();
  const done=new Set(rows('workout').filter(e=>asDate(e)===history).map(e=>e.data.routineID));
  const template=({data})=>JSON.stringify(data,['name','creator','sourceURL','notes','exercises','restSeconds','sets','kg','reps','seconds','youtube']);
  const copies=new Set(saved.map(template));
  const section=(title,options)=>{
    const items=options.filter(r=>r.kind==='routine'||!copies.has(template(r))).filter(({data})=>
      [data.name,data.creator,...data.exercises.map(x=>x.name)].some(s=>s?.toLowerCase().includes(term)));
    return items.length?heading(title)+list(items.map(r=>{
      const name=routineLabel(r,r.data.name);
      if(done.has(r.id)||r.data.scheduledDays.includes(history))return `<div class="item">${name}<small>${done.has(r.id)?'Done':'Planned'}</small></div>`;
      return button('plan-add:'+r.id,name+icon('plus',18),'item');
    }).join('')):'';
  };
  $('#plan-options').innerHTML=section('Saved routines',saved)+section('Presets',presets)+section('Creator workouts',creatorPlans)||'<p class="note">No matches</p>';
}
function progress(){
  const weights=rows('weight'), recentWeights=weights.filter(e=>asDate(e)>=dateKey(shift(new Date(),-29))).reverse();
  const values=recentWeights.map(e=>fromKg(e.data.kg));
  const low=Math.min(...values)-1, high=Math.max(...values)+1;
  const start=recentWeights[0]?.at, span=recentWeights.at(-1)?.at-start;
  const points=values.map((v,i)=>[span?(recentWeights[i].at-start)*268/span:10,120-118*(v-low)/(high-low)]);
  const chart=values.length>1?`<svg viewBox="-4 -5 319 136" width="100%" aria-label="Body weight trend">
    <defs><linearGradient id="weight-fade" x2="0" y2="1"><stop stop-color="var(--accent)" stop-opacity=".18"/><stop offset="1" stop-color="var(--accent)" stop-opacity="0"/></linearGradient></defs>
    <polygon points="0,120 ${points.join(' ')} 268,120" fill="url(#weight-fade)"/>
    ${[0,1,2,3,4].map(i=>`<path d="M0 ${i*30}H273" stroke="#ffffff22"/><text x="281" y="${i*30+4}" fill="#acacb7" font-size="11">${fmt(Math.round((high-(high-low)*i/4)*10)/10)}</text>`).join('')}
    <polyline points="${points.join(' ')}" stroke="var(--accent)" stroke-width="2.6" fill="none"/>
    ${points.map(([x,y])=>`<circle cx="${x}" cy="${y}" r="3" fill="var(--accent)"/>`).join('')}</svg>
    <div class="between">${[recentWeights[0],recentWeights.at(-1)].map(e=>`<small>${dayLabel(localDate(e),{month:'short',day:'numeric'})}</small>`).join('')}</div>`:
    '<p>Add two weigh-ins in the last 30 days to see your trend.</p>';
  const dates=Array.from({length:7},(_,i)=>shift(new Date(),i-6));
  const volumes=dates.map(d=>total(recent(7).filter(e=>asDate(e)===dateKey(d))));
  const records=liftRecords();
  return header('Progress',button('goals','Goals','link','Edit goals')+round('weight','plus','Log weight'))+`<div class="stack">
    <section class="card weight-trend"><div class="between"><h3>Body weight</h3><small>Last 30 days</small>${weights.length?button('weights',arrow,'','Weight history'):''}</div>
    <div class="between"><div class="metric">${weights.length?fmt(fromKg(weights[0].data.kg)):'—'} <span>${unit}</span></div>
    <p>${goals.targetWeightKg?'Goal '+mass(goals.targetWeightKg):''}</p></div>
    ${chart}</section>
    <section class="card"><div class="between"><h3>Volume lifted</h3><small>Last 7 days</small></div>
    <div class="metric">${fmt(Math.round(fromKg(total(recent(7)))))} <span>${unit}</span></div>
    <div class="row bars">${volumes.map((v,i)=>`<div title="${mass(v)}"><i style="height:${Math.max(4,84*v/Math.max(1,...volumes))}px;background:${v?'var(--accent)':'#ffffff30'}"></i>${dayLabel(dates[i],{weekday:'narrow'})}</div>`).join('')}</div></section></div>
    ${heading('Personal bests')}${records.length?`<div class="card list">${records.map((r,i)=>
      button('lift:'+i,label(r.name,setSummary(r.best))+liftChart(r,true).html+arrow,'item')).join('')}</div>`:'<p>Finish a workout to see your best sets.</p>'}`;
}
function liftRecords(){
  return exerciseHistory(rows('workout')).filter(r=>r.best).map(r=>({
    ...r, sessions:r.sessions.filter(s=>s.top)
  })).sort((a,b)=>a.name.localeCompare(b.name));
}
const setSummary = s => s.kg?mass(s.kg)+' × '+s.reps:s.reps+(s.reps===1?' rep':' reps');
const liftDate = s => dayLabel(localDate(s),{day:'numeric',month:'short',year:'numeric'});
function liftChart(record,compact=false){
  const sessions=record.sessions.slice(0,compact?12:record.sessions.length).reverse();
  if(sessions.length<2)return {html:''};
  const values=sessions.map(s=>record.best.kg?fromKg(s.top.kg):s.top.reps);
  const min=Math.min(...values), max=Math.max(...values);
  const pad=Math.max(1,(max-min)*0.15), low=min-pad, high=max+pad;
  const width=compact?74:272, height=compact?28:130;
  const points=values.map((v,i)=>[i*width/(values.length-1),height*(high-v)/(high-low)]);
  const line=`<polyline points="${points.join(' ')}" stroke="var(--accent)" stroke-width="${compact?1.8:2.5}" stroke-linejoin="round" fill="none"/>`;
  if(compact)return {html:`<svg width="74" height="28" aria-hidden="true">${line}</svg>`};
  return {points,html:`<div class="between"><small>${record.best.kg?'Top weight':'Most reps'}</small><small id="lift-date"></small></div>
    <div class="lift-chart">
      <svg viewBox="0 0 272 130" aria-hidden="true">
        <defs><linearGradient id="fade" x2="0" y2="1"><stop stop-color="var(--accent)" stop-opacity=".22"/><stop offset="1" stop-color="var(--accent)" stop-opacity="0"/></linearGradient></defs>
        <polygon points="0,130 ${points.join(' ')} 272,130" fill="url(#fade)"/>${line}
        <path id="guide" stroke="var(--accent)" opacity=".4"/><circle id="marker" fill="var(--accent)" r="5"/>
      </svg>
      <input aria-label="Session" type="range" min="0" max="${sessions.length-1}" value="${sessions.length-1}">
    </div><h3 id="lift-set"></h3>`};
}
function liftHistory(record){
  const sessions=record.sessions, {html,points}=liftChart(record);
  show('Exercise history',`<div class="stack"><h1>${esc(record.name)}</h1>
    <section class="card"><div class="between"><h3>Personal best</h3><small>${sessions.length} session${sessions.length===1?'':'s'}</small></div>
    <div class="metric">${setSummary(record.best)}</div>${html}</section>
    <h2>Sessions</h2><div class="card list">${sessions.map(s=>`<div class="item"><div class="grow">
      <div class="between"><h3>${esc(s.workout)}</h3><small>${liftDate(s)}</small></div>
      <p>${s.sets.filter(set=>set.seconds==null).map(setSummary).join(' · ')}</p></div></div>`).join('')}</div></div>`,'close','',true);
  const range=$('.lift-chart input');
  if(!range)return;
  range.oninput=()=>{
    const s=sessions[sessions.length-1-range.value];
    const [x,y]=points[range.value];
    $('#guide').setAttribute('d',`M${x} 0V130`);
    $('#marker').setAttribute('cx',x);
    $('#marker').setAttribute('cy',y);
    $('#lift-date').textContent=liftDate(s);
    $('#lift-set').textContent=setSummary(s.top);
    range.setAttribute('aria-valuetext',liftDate(s)+', '+setSummary(s.top));
  };
  range.oninput();
}
let faceLibrary, faceArea='All', faceQuery='';
const faceCheckIn='<div class="card row face-check"></div>';
function refreshFaceCheck(){
  const key=today(), done=faceDays().has(key), trained=rows('workout').some(e=>asDate(e)===key);
  const logged=rows('face').some(e=>e.data&&asDate(e)===key);
  for(const card of document.querySelectorAll('.face-check')){
    const focused=card.contains(document.activeElement);
    card.dataset.day=key;
    card.innerHTML=dailyMark(null,goals,trained,done)+`<div class="grow"><h3>Today’s exercise</h3>
      <span style="color:var(--workout)" aria-label="Workout ${trained?'done':'pending'}">${trained?'✓':'○'} Workout</span>
      <span style="color:var(--face)" aria-label="Face ${done?'done':'pending'}">${done?'✓':'○'} Face</span></div>`+
      (logged?button('face-log','View log','link'):button(done?'face-undo':'face-done',done?'Undo face':'Mark face done','link'));
    if(focused)card.querySelector('button').focus({preventScroll:true});
  }
}
async function markFace(done,key){
  const day=key||today(), marks=rows('face').filter(e=>!e.data&&asDate(e)===day);
  if(done!==!!marks.length){
    const at=Date.now()/1000;
    await request('sync',done?[{id:crypto.randomUUID(),kind:'face',at:day===today()?at:date(day).getTime()/1000}]
      :marks.map(e=>({id:e.id,kind:'deleted',at})));
  }
  if(key)close();else refreshFaceCheck();
}
function faceDiagram(move){
  return `<svg class="face-map" aria-hidden="true" viewBox="0 0 120 120" fill="none" stroke-linejoin="round" stroke-linecap="round">
    <path d="${esc(faceLibrary.outline)}"/><path d="${esc(move.highlight)}"/></svg>`;
}
const faceMove=name=>faceLibrary.exercises.find(m=>m.name===name);
const faceDuration=move=>move.youtube.end-move.youtube.start;
let facePick;
const facePlan=id=>id==='suggested'?facePick:byId(id)?.data??faceLibrary.routines[Number(id)];
const faceSummary=plan=>plan.moves.length+' exercise'+(plan.moves.length===1?'':'s')+' · '+
  seconds(plan.moves.reduce((total,name)=>total+faceDuration(faceMove(name)),0));

function faceRoutines(){
  const row=(plan,id)=>button('face-plan:'+id,label(plan.name,faceSummary(plan))+arrow,'item');
  return heading('Routines',button('face-new','New','link','New Face routine'))+
    list(rows('faceRoutine').map(e=>row(e.data,e.id)).join('')+faceLibrary.routines.map(row).join(''));
}
function faceDetail(id){
  const plan=facePlan(id), entry=byId(id), logged=entry?.kind==='face';
  const play=active?button('resume','Resume '+esc(active.name),'primary'):button('face-start:'+id,logged?'Repeat workout':'Start workout','primary');
  const edit=logged?'':button('face-edit:'+id,entry?'Edit':'Customize','link');
  const cards=plan.moves.map(name=>{
    const m=faceMove(name);
    return button('face-video:'+faceLibrary.exercises.indexOf(m),faceDiagram(m)+label(name,m.area+' · '+seconds(faceDuration(m)))+'<span>Watch</span>','face-move card row');
  }).join('');
  show(logged?'Face workout':'Face routine',`<div class="stack"><div><h2>${esc(plan.name)}</h2><p>${faceSummary(plan)}</p></div>
    ${active?'<p>Finish your current workout before starting another.</p>':''}${play}${cards}
    <p>Use a light touch. Avoid your eyes and stop if it hurts.</p>
    ${entry?button('delete:'+id,logged?'Delete workout':'Delete routine','destructive'):''}</div>`,id==='suggested'?'back-suggestions':'close',edit,true);
}
let faceDraft;
function faceBuilder(id){
  const plan=id?facePlan(id):null;
  faceDraft={id:byId(id)?.id,moves:[...(plan?.moves??[])]};
  show(faceDraft.id?'Edit routine':'New routine',`<input id="face-name" class="workoutName" placeholder="Routine name" aria-label="Routine name" maxlength="120" value="${esc(plan?.name)}">
    <div id="face-selected"></div>${heading('Exercises')}
    <label class="face-search">${icon('search',18)}<input id="face-filter" type="search" placeholder="Search by name or area" aria-label="Search by name or area"></label>
    <div class="card list" id="face-options"></div>`,'close',button('face-save','Save','link'),true);
  faceOptions();
}
function faceOptions(){
  const {moves}=faceDraft, q=$('#face-filter').value.trim().toLowerCase();
  $('#face-selected').innerHTML=moves.length?heading(faceSummary(faceDraft))+list(moves.map((name,i)=>
    `<div class="row face-picked"><h3 class="grow">${esc(name)}</h3>${i?button('face-up:'+i,icon('back',16),'muted','Move '+name+' up'):''}
    ${button('face-remove:'+i,icon('close',16),'muted','Remove '+name)}</div>`).join('')):'';
  $('#face-options').innerHTML=faceLibrary.exercises.map((move,i)=>{
    if(![move.name,move.area,move.keywords].join(' ').toLowerCase().includes(q))return '';
    const picked=moves.includes(move.name);
    return button('face-pick:'+i,faceDiagram(move)+label(move.name,move.area+' · '+seconds(faceDuration(move)))+
      icon(picked?'check':'plus',18),'item'+(picked?' picked':''),(picked?'Remove ':'Add ')+move.name);
  }).join('')||'<p class="note">No exercises found.</p>';
}
async function saveFace(){
  const name=$('#face-name').value.trim(), {moves}=faceDraft;
  if(!name||!moves.length)throw Error('Name your routine and select at least one exercise.');
  const id=faceDraft.id||crypto.randomUUID();
  await request('sync',[{id,kind:'faceRoutine',at:Date.now()/1000,data:{name,moves}}]);
  render();
  faceDetail(id);
}
function startFace(id){
  if(active)return begin('live');
  const {name,moves}=facePlan(id);
  active={mode:'live',isFace:true,id:crypto.randomUUID(),name,start:Date.now(),deadline:0,
    exercises:moves.map(name=>({name,rest:0,sets:[{seconds:faceDuration(faceMove(name)),done:false}]}))};
  persist();
  begin('live');
}
function faceSet(x,i){
  const move=faceMove(x.name), key=i+':0', done=x.sets[0].done, timing=editor.working&&editor.resting===key;
  return `<div class="card face-set"><div class="row">${faceDiagram(move)}<h3 class="grow">${esc(x.name)}</h3>
    ${button('check:'+key,icon('check',20),'check'+(done?' done':''),(done?'Uncheck ':'Complete ')+x.name)}</div>
    <p>${esc(move.cue)}</p><div class="between">
    ${button('face-demo:'+i,icon('play',13)+'Watch','link','Watch '+x.name)}
    <button class="face-timer" data-go="interval:${key}" aria-label="${timing?'Stop':'Start'} timer for ${esc(x.name)}" ${done?'disabled':''}>
    ${icon('timer',16)}${timing?'Stop':seconds(x.sets[0].seconds)}</button></div></div>`;
}
function faceScreen(){
  const {featured,exercises,instructor}=faceLibrary;
  const areas=['All',...new Set(exercises.map(m=>m.area))];
  const duration=seconds(featured.youtube.end-featured.youtube.start);
  return header('Facial exercises',round('suggestions','sparkle','Suggested Face routine')+round('face-info','info','Before you start'))+faceCheckIn+
    faceRoutines()+button('face-video:featured',`<div class="grow"><b>Guided massage</b><h2>${esc(featured.name)}</h2><p>${esc(instructor)}</p>
      <span>${icon('play',14)} Play · ${duration}</span></div>`+faceDiagram(featured),'face-feature card row')+`
    <p class="face-hint">Use a light touch. Avoid your eyes and stop if it hurts.</p>
    ${heading('Exercises','<span id="face-count" class="muted" aria-live="polite"></span>')}
    <label class="face-search">${icon('search',19)}<input type="search" id="face-search" placeholder="Search exercises" aria-label="Search exercises" value="${esc(faceQuery)}"></label>
    <div class="categories" id="face-areas">${areas.map(name=>button('face-area:'+name,esc(name))).join('')}</div>
    <div id="face-list" class="stack"></div>`;
}
function filterFace(){
  const words=faceQuery.trim().toLowerCase().split(/[\s-]+/);
  const results=[];
  faceLibrary.exercises.forEach((move,i)=>{
    const {name,area,cue,keywords,youtube}=move;
    if(faceArea!=='All'&&area!==faceArea)return;
    const text=[name,area,cue,keywords].join(' ').toLowerCase();
    if(!words.every(word=>text.includes(word)))return;
    const duration=youtube.end-youtube.start;
    results.push(button('face-video:'+i,faceDiagram(move)+label(name,area)+`<span>${icon('play',13)}${seconds(duration)}</span>`,
      'face-move card row',`Watch ${name}, ${area}, ${duration} seconds`));
  });
  const areas=$('#face-areas');
  for(const option of areas.children){
    const picked=option.textContent===faceArea;
    if(picked&&!option.classList.contains('picked'))areas.scrollLeft=option.offsetLeft-areas.offsetLeft+(option.offsetWidth-areas.clientWidth)/2;
    option.classList.toggle('picked',picked);
    option.setAttribute('aria-pressed',picked);
  }
  $('#face-count').textContent=results.length;
  $('#face-list').innerHTML=results.join('')||'<p>No matches. Try a different search or area.</p>';
}
function render(reset=false) {
  page.innerHTML=[workouts,meals,calendarView,progress,faceScreen][tab]();
  if(tab===4)filterFace();
  $('#tabs').innerHTML=tabs.map((t,i)=>`<button data-go="tab:${i}" ${tab===i?'aria-current="page"':''}>${icon(['grid','meals','calendar','chart','face'][i],24)}${t}</button>`).join('');
  $('#resume').innerHTML=active?button('resume',icon('play',15)+label(active.name||'Workout','Resume workout')+'<b class="elapsed"></b>'):'';
  if(reset)page.scrollTop=0;
  tick();
}
function show(title,content,action='',right='',full=false) {
  overlay.innerHTML=`<div class="shade"><section role="dialog" aria-modal="true" aria-label="${esc(title)}" class="sheet ${full?'full':''}">
    <div class="toolbar">${button(action||'close',action==='minimize'?icon('down'):action?.startsWith('back-')?'Back':'Close','link')}<h3>${esc(title)}</h3><div>${right}</div></div>
    <div class="sheetbody">${content}</div></section></div>`;
  page.inert=$('#tabs').inert=$('#resume').inert=true;
}
function close(){
  facePick=null;
  overlay.replaceChildren();page.inert=$('#tabs').inert=$('#resume').inert=false;
  render();
}
function ask(question, action, destructive=true){
  const mask=document.createElement('div');
  mask.className='confirm';
  mask.innerHTML=`<div role="alertdialog" aria-modal="true" aria-label="${esc(question)}"><h3>${esc(question)}</h3><button class="${destructive?'danger':'link'}" data-accept>${esc(action)}</button><button data-cancel>Cancel</button></div>`;
  $('.screen').append(mask);
  overlay.inert=true;
  mask.querySelector('[data-cancel]').focus();
  return new Promise(resolve=>{
    mask.onclick=e=>{
      if(e.target!==mask&&!e.target.matches('button'))return;
      mask.remove();overlay.inert=false;resolve(e.target.hasAttribute('data-accept'));
    };
  });
}
function tick(){
  if(tab===4&&$('.face-check')?.dataset.day!==today())refreshFaceCheck();
  $('#clock').textContent=timeLabel(new Date()).split(' ')[0];
  const actions=$('#workout-actions'), minute=Math.floor(Date.now()/60000);
  if(actions&&!active&&+actions.dataset.minute!==minute){
    actions.dataset.minute=minute;
    const html=workoutActions(new Date());
    if(actions.innerHTML!==html)actions.innerHTML=html;
  }
  if(!active)return;
  const left=Math.max(0,Math.ceil((active.deadline-Date.now())/1000));
  const elapsed=seconds(Math.max(0,Math.floor((Date.now()-active.start)/1000)));
  const work=active.working, countdown=(work?'Set ':'Rest ')+seconds(left);
  document.querySelectorAll('.elapsed').forEach(el=>el.textContent=left&&el.closest('#resume')?(work?'Set ':'Rest ')+seconds(left):elapsed);
  const rest=$('#rest');
  if(!rest)return;
  const action=work?(left?'Cancel':'Close'):(left?'Skip':'Done');
  if(!active.deadline){rest.replaceChildren();return;}
  if(rest.querySelector('[data-go="skip"]')?.textContent===action){
    if(left)rest.querySelector('.restTime').textContent=countdown;
    return;
  }
  const title=left?countdown:work?'Time’s up':'Rest complete';
  rest.innerHTML=`<div class="row rest"><b class="grow restTime">${title}</b>${left&&!work?button('shorter','−15')+button('longer','+15'):''}${button('skip',action,'link')}</div>`;
}
setInterval(tick,1000);


const field = (key,title,value='',type='number',suffix='',opts='') => `<label class="item">${title}<input name="${key}" type="${type}" value="${esc(value)}" ${type==='number'?'min="0" step="any" placeholder="—"':''} ${opts}>${suffix?`<span class="muted">${suffix}</span>`:''}</label>`;
const list = content => `<div class="card list">${content}</div>`;
const line = (action,text,tail=arrow) => button(action,esc(text)+tail,'item');
const units = (u,action) => `<div class="segment">${['kg','lb'].map(v=>button(action+':'+v,v==='kg'?'Kilograms':'Pounds',v===u?'selected':'')).join('')}</div>`;
const saveBtn = (text='Save') => button('save',text,'link');
const localTime = d => dateKey(d)+'T'+pad(d.getHours())+':'+pad(d.getMinutes());
const stamp = k => (k===today()?new Date():date(k)).toISOString();
let formDay, formUnit, setup, editor;
function accountScreen(fromSettings=false){
  const email=localStorage.getItem('accountEmail')||'';
  const title=email?'Edit email':'Create account';
  show(title,`<form id="account" novalidate>
    <div>
      <h1>${title}</h1>
      <p>Use a sample email. This preview saves it only in this browser.</p>
      <label for="account-email">Email address</label>
      <input type="email" id="account-email" value="${esc(email)}" placeholder="you@example.com"
        autocomplete="off" spellcheck="false" autocapitalize="none" required aria-describedby="email-error">
      <p id="email-error" role="alert"></p>
      <button class="primary" type="submit">${email?'Save email':'Create account'}</button>
    </div></form>`,fromSettings?'settings':'skip-account','',true);
  $('.toolbar').classList.add('account-header');
  $('.toolbar h3').textContent='Setline';
  $('.toolbar button').textContent=fromSettings?'Cancel':'Skip for now';
  const field=$('#account-email');
  field.oninput=()=>{
    field.removeAttribute('aria-invalid');
    $('#email-error').textContent='';
  };
  $('#account').onsubmit=e=>{
    e.preventDefault();
    e.stopPropagation();
    const address=field.value.trim().toLowerCase();
    if(address.length>254||!/^(?:[a-z0-9_'+-]+\.)*[a-z0-9_'+-]*[a-z0-9_+-]@(?:[a-z0-9][a-z0-9-]*\.)+[a-z]{2,}$/.test(address)){
      field.setAttribute('aria-invalid','true');
      $('#email-error').textContent='Enter a valid email address.';
      field.focus();
      return;
    }
    localStorage.setItem('accountEmail',address);
    if(fromSettings)settings();else initGoals(true);
  };
}
function assistantLinks(source){
  if(!localStorage.getItem('accountEmail'))return '';
  return `<div class="assistants">${button('pair:codex:'+source,'Add to Codex','link')}<span>·</span>${button('pair:claude:'+source,'Add to Claude','link')}</div>`;
}
function hostedEndpoint(address){
  try{
    const u=new URL(address);
    if(u.protocol!=='https:'||u.username||u.password||u.search||u.hash||!/^\/(mcp\/?)?$/.test(u.pathname))return;
    if(/^(localhost|127\..*|\[::1\]|.*\.local)$/.test(u.hostname))return;
    return u.origin+'/mcp';
  }catch{return;}
}
async function pairAssistant(client,source){
  if(!localStorage.getItem('accountEmail'))return;
  if(source==='setup')Object.assign(setup,editingForm());
  const codex=client==='codex';
  const saved=sessionStorage.getItem('setlineServer')||'';
  const desktop=await request('desktop').catch(()=>null);
  const quote=s=>"'"+s.replaceAll("'","'\\''")+"'";
  show(codex?'Add to Codex':'Add to Claude',`<div class="stack pairing">
    <div class="segment"><button type="button" id="mac">This Mac</button><button type="button" id="hosted">Hosted</button></div>
    <div id="server-address"><label for="mcp-host">Setline server URL</label>
      <input id="mcp-host" type="url" placeholder="https://fitness.example.com" autocomplete="off" spellcheck="false" value="${esc(saved)}"></div>
    <p id="pair-how"></p><pre id="pair-value" tabindex="0"></pre>
    <a id="open-claude" class="primary" target="_blank" rel="noopener noreferrer"></a>
    ${button('copy-pair','Copy','primary')}
    <small id="pair-note"></small></div>`,'back-'+source,'',true);
  const input=$('#mcp-host'), copy=$('[data-go="copy-pair"]'), open=$('#open-claude'), value=$('#pair-value');
  function draw(hosted){
    $('#mac').classList.toggle('selected',!hosted);
    $('#hosted').classList.toggle('selected',hosted);
    $('#server-address').hidden=!hosted;
    const endpoint=hosted&&hostedEndpoint(input.value.trim());
    const ready=hosted?!!endpoint:!!desktop;
    value.hidden=copy.hidden=!ready;
    open.hidden=codex||!endpoint;
    open.removeAttribute('href');
    copy.className=open.hidden?'primary':'link';
    $('#pair-note').textContent=hosted?'Approve access only on your Setline server. Keep your keys out of chat.':'This connects to your private local journal. Preview entries stay separate.';
    if(!ready){
      $('#pair-how').textContent=hosted?'Enter your public HTTPS address without keys or query parameters.':'Restart the preview to load the setup details for this Mac.';
      return;
    }
    if(hosted)sessionStorage.setItem('setlineServer',endpoint);
    if(codex){
      const args=hosted?'--url '+quote(endpoint):'-- '+[desktop.command,...desktop.args].map(quote).join(' ');
      value.textContent='codex mcp add setline '+args;
      copy.textContent='Copy command';
      $('#pair-how').textContent='Run this in Terminal on your Mac. '+(hosted?'Approve access, then restart':'Restart')+' Codex and type /mcp.';
    }else if(hosted){
      value.textContent=endpoint;
      open.textContent='Open Claude';
      open.href='https://claude.ai/customize/connectors?modal=add-custom-connector&connectorName=Setline&connectorUrl='+encodeURIComponent(endpoint);
      copy.textContent='Copy server URL';
      $('#pair-how').textContent='Review Setline in Claude and choose Connect. If the form is blank, paste this URL in Add custom connector.';
    }else{
      value.textContent=JSON.stringify({mcpServers:{setline:desktop}},null,2);
      copy.textContent='Copy configuration';
      $('#pair-how').textContent='In Claude Desktop, open Settings → Developer → Edit Config. Merge Setline into mcpServers and restart Claude.';
    }
  }
  $('#mac').onclick=()=>draw(false);
  $('#hosted').onclick=()=>draw(true);
  input.oninput=()=>{sessionStorage.removeItem('setlineServer');draw(true)};
  draw(!!saved||!desktop);
}
const example={protein:78,carbs:56,fat:36}, exampleGoals={protein:100,carbs:100,fat:100};
const sampleMark=(shape,large=false)=>macroPills(example,exampleGoals,true,true,large,shape);
function designGallery(){
  const options=(key,names,art)=>`<div class="design-grid">${names.map(name=>
    `<button type="button" data-go="${key}:${name}">${art(name)}${name}</button>`).join('')}</div>`;
  const swatch=name=>`<span class="design-swatch">${palettes[name].slice(0,3).map(c=>`<i style="background:${c}"></i>`).join('')}</span>`;
  show('Design gallery',`<div class="design-preview"></div>
    ${heading('Shape')}${options('shape',shapes,name=>sampleMark(name))}
    ${heading('Palette','<small id="palette-name"></small>')}${options('palette',Object.keys(palettes),swatch)}
    ${heading('Custom colors',button('reset-design','Reset design','link'))}
    <div class="design-colors">${tracks.map((k,i)=>`<label><input type="color" data-color="${i}">${macroName(k)}</label>`).join('')}</div>`,
    'back-settings',button('close','Done','link'),true);
  updateGallery();
}
function updateGallery(save=false){
  if(save){
    localStorage.setItem('progressDesign',[design.shape,...design.colors].join('|'));
    applyColors();
  }
  const palette=Object.keys(palettes).find(name=>palettes[name].every((c,i)=>c===design.colors[i]));
  $('#palette-name').textContent=palette||'Custom';
  $('.design-preview').innerHTML=sampleMark(design.shape,true);
  for(const option of overlay.querySelectorAll('.design-grid button')){
    const key=option.dataset.go;
    option.setAttribute('aria-pressed',String(key==='shape:'+design.shape||key==='palette:'+palette));
  }
  for(const input of overlay.querySelectorAll('input[data-color]')){
    if(input.value.toUpperCase()!==design.colors[input.dataset.color])input.value=design.colors[input.dataset.color];
  }
}
function settings(){
  const email=localStorage.getItem('accountEmail');
  show('Settings',`${heading('Account')}${list(line('account',email||'Create account')+assistantLinks('settings'))}
    ${heading('Appearance')}${list(line('designs','Design gallery',`<span class="design-current">${sampleMark(design.shape)}${arrow}</span>`))}
    ${heading('Weight unit')}${units(unit,'unit')}${heading('Training & nutrition')}
    ${list(line('goals','Edit goals')+line('setup','Walk through setup'))}
    ${heading('Local preview')}${list(line('reset','Reset sample journal'))}
    <p class="note">This preview uses the Setline MCP tools with sample data on this laptop. Changes last until the preview server stops. Your personal journal is separate.</p>`);
}
function addMenu(past=false) {
  formDay=past?history:today();
  const done=faceDays().has(formDay);
  const face=past&&!rows('face').some(e=>e.data&&asDate(e)===formDay)?line((done?'face-undo:':'face-done:')+formDay,done?'Undo face exercise':'Mark face done'):'';
  const plan=past&&formDay===today()?line('plan','Plan workout'):'';
  show('Add',list(plan+line(past?'backfill':'start',past?'Log workout':'Start workout')+face+line('new','New routine')+line('add-weight','Log weight')+line('add-meal','Log meal')));
}
const targets=[['calories','Calories','kcal'],['protein','Protein','g'],['carbs','Carbs','g'],['fat','Fat','g']];
const foodFields = data => targets.map(([key,name,u])=>field(key,name,data[key]??'','number',u,'max="'+(key==='calories'?100000:10000)+'"')).join('');
const nutrition = data => Object.fromEntries(targets.filter(([k])=>data[k]!=='').map(([k])=>[k,+data[k]]));
const editingForm = () => Object.fromEntries(new FormData($('#entry')));
function mealPicks(date){
  const items=suggestedMeals(rows('meal'),date);
  const section=$('#meal-picks');
  section.hidden=!items.length;
  section.innerHTML=items.length?`<p>Often at ${mealSlot(date)}</p>`+list(items.map(({id,data})=>
    button('use-meal:'+id,label(data.name)+`<small>${fmt(data.calories)} kcal</small>`,'item')).join('')):'';
}
function useMeal(id){
  $('#food-portion').replaceChildren();
  fillMeal(byId(id).data);
}
function fillMeal(meal){
  const form=$('#entry');
  form.elements.name.value=meal.name;
  for(const [key] of targets)form.elements[key].value=meal[key];
}
function foodPortion(food){
  const container=$('#food-portion'), options=food.portions.map(({name,size},i)=>
    `<option value="${i}">${esc(name||'serving')} (${fmt(size)} ${food.unit})</option>`);
  const picker=options.length?`<label class="item">Portion<select id="food-unit">${options.join('')}<option value="">${food.unit==='g'?'Grams':'Milliliters'}</option></select></label>`:'';
  const source=/^\d/.test(food.code)?'USDA FoodData Central':'Indian Nutrient Databank · Recipe estimate';
  container.innerHTML=heading(esc(food.name))+list(picker+`<label class="item">Quantity<input type="number" id="food-quantity" inputmode="decimal" step="any" required><span class="muted"></span></label>`)+`<small>${source}</small>`;
  const select=$('#food-unit'), quantity=$('#food-quantity'), note=container.querySelector('small');
  const portion=()=>food.portions[select?.value];
  function update(){
    const amount=quantity.valueAsNumber*(portion()?.size??1);
    const valid=amount>=0.01&&amount<=100000;
    note.textContent=valid?source:'Enter a positive quantity for this portion.';
    quantity.setCustomValidity(valid?'':note.textContent);
    if(!valid)return;
    const meal={name:food.name+' · '+fix(amount)+' '+food.unit};
    for(const [key] of targets)meal[key]=fix(food[key]*(amount/100));
    fillMeal(meal);
  }
  function reset(){
    quantity.value=portion()?1:100;
    quantity.nextElementSibling.textContent=portion()?'':food.unit;
    update();
  }
  if(select)select.onchange=reset;
  quantity.oninput=update;
  reset();
}
function initFoodSearch(){
  const input=$('#food-search'), results=$('#food-results'), form=$('#entry'), save=$('.toolbar [data-go="save"]');
  let timer, revision=0, foods=[];
  function choose(food){
    const name=input.value.trim();
    input.value='';input.oninput();input.blur();
    $('.sheetbody').scrollTop=0;
    if($('#recent-meal'))$('#recent-meal').value='';
    if(food)foodPortion(food);
    else{
      $('#food-portion').replaceChildren();
      fillMeal({name,calories:'',protein:'',carbs:'',fat:''});
    }
  }
  async function load(query,request){
    try{
      const response=await fetch('/foods?q='+encodeURIComponent(query)+'&offset='+foods.length);
      if(!response.ok)throw Error();
      const {items,more}=await response.json();
      if(request!==revision||!input.isConnected)return;
      foods.push(...items);
      const rows=foods.map((food,i)=>{
        const portion=food.portions[0], size=portion?.size??100, scale=size/100;
        const serving=portion?`1 ${esc(portion.name||'serving')} (${fmt(size)} ${food.unit})`:`100 ${food.unit}`;
        const macros=targets.slice(1).map(([key,title])=>`<abbr title="${title}">${title[0]}</abbr> ${fmt(food[key]*scale)} g`);
        return `<button type="button" class="item" data-food="${i}"><div class="between"><h3>${esc(food.name)}</h3><b>${fmt(food.calories*scale)} kcal</b></div><small>${serving} · ${macros.join(' · ')}</small></button>`;
      });
      results.innerHTML=foods.length?list(rows.join('')+(more?'<button class="item link" data-more>Show more foods</button>':'')):
        '<p>No matching foods.</p><button class="link">Enter manually</button>';
    }catch{
      if(request===revision)results.innerHTML='<p>Food search is unavailable.</p><button class="link">Enter manually</button>';
    }
  }
  input.oninput=()=>{
    clearTimeout(timer);
    const query=input.value.trim(), request=++revision;
    foods=[];
    form.hidden=save.disabled=!!query;
    results.textContent=query?'Searching foods…':'';
    if(query)timer=setTimeout(()=>load(query,request),120);
  };
  input.onkeydown=e=>{
    if(e.key==='Enter'&&foods.length){e.preventDefault();choose(foods[0]);}
    if(e.key==='Escape'&&input.value){e.stopPropagation();input.value='';input.oninput();}
  };
  results.onclick=e=>{
    const target=e.target.closest('button');
    if(!target)return;
    if(target.hasAttribute('data-more')){
      target.disabled=true;
      return load(input.value.trim(),revision);
    }
    choose(foods[target.dataset.food]);
  };
}
function entry(kind,id,k){
  editing=byId(id);
  formDay=editing?asDate(editing):k;
  formUnit=unit;
  const m=editing?.data||{}, d=editing?localDate(editing):new Date(stamp(k));
  const meals=rows('meal').filter((e,i,a)=>a.findIndex(x=>x.data.name===e.data.name)===i).slice(0,8);
  const reusable=meals.length&&!id?`<label class="item">Recent<select id="recent-meal"><option value="">Choose meal</option>${meals.map(e=>`<option value="${e.id}">${esc(e.data.name)}</option>`).join('')}</select></label>`:'';
  const search=kind==='meal'?`<div class="food-search">${icon('search')}<input type="search" id="food-search" maxlength="120" placeholder="Search foods or brands" aria-label="Search foods or brands" autocomplete="off" autocorrect="off"></div><div id="food-results" aria-live="polite"></div>`:'';
  show((editing?'Edit ':'Log ')+kind,`${search}<form id="entry" data-kind="${kind}" class="stack">
  ${kind==='meal'?'<div id="food-portion"></div>':''}
  ${kind==='meal'&&!editing?'<div id="meal-picks"></div>':''}
  ${kind==='meal'?list(reusable+field('name','Meal name',m.name,'text','','required maxlength="120" placeholder="Name"')):units(unit,'form-unit')}
  ${list((kind==='weight'?field('weight','Body weight',m.kg?fix(fromKg(m.kg)):'','number',unit,'required max="5000"'):'')+field('time','Time',localTime(d),'datetime-local','','required min="1970-01-02T00:00" max="'+localTime(new Date())+'"'))}
  ${kind==='meal'?list(foodFields(m))+'<p>Enter a name and calories. Blank macros count as zero.</p>':''}
  ${id?button('delete:'+id,'Delete entry','destructive'):''}</form>`,'',saveBtn());
  if(kind==='meal'){
    initFoodSearch();
    $('#entry input[name="calories"]').required=true;
    if(!editing)mealPicks(d);
  }
}
const trainingGoals = (g,u) => field('target','Goal weight',g.target,'number',u,'max="5000"')+field('weekly','Workouts per week',g.weekly,'number','','max="21"');
function initGoals(walk=false){
  editing=rows('goals')[0];
  setup={...goals,unit,current:'',target:goals.targetWeightKg?fix(fromKg(goals.targetWeightKg)):'',weekly:goals.weeklyWorkouts??'',step:walk?0:-1};
  goalSheet();
}
function goalSheet(){
  const {step,unit:u}=setup;
  const fields=trainingGoals(setup,u);
  if(step<0) return show('Goals',`<form id="entry" data-kind="goals">${heading('Training')}${list(fields)}${heading('Daily nutrition')}${list(foodFields(setup))}<p class="note">Leave a goal blank to clear it.</p></form>`,'',saveBtn());
  const review=[['Weight unit',u],['Today’s weight',setup.current,u],['Goal weight',setup.target,u],['Workouts per week',setup.weekly],...targets.map(([k,n,s])=>[n,setup[k],s])];
  const content=[
    `<h1>Weight & training</h1><p>Choose your unit for body weight and lifts. Add a weigh-in and a weekly workout goal, or leave them blank.</p>${units(u,'setup-unit')}${list(field('current','Current weight',setup.current,'number',u,'max="5000"')+fields)}<p class="note">Your current weight is saved as a new weigh-in for today.</p>`,
    `<h1>Daily nutrition</h1><p>Enter your daily calorie target and macros in grams. You can track meals even if you skip these goals.</p>${list(foodFields(setup))}<p class="note">You’ll see your daily totals alongside these targets in Nutrition.</p>`,
    `<h1>Review your goals</h1><p>You can change these anytime in Settings.</p>${list(review.filter(([,v])=>v).map(([name,val,s])=>`<div class="item"><span class="muted">${name}</span><b>${esc(val)} ${s||''}</b></div>`).join(''))}`
  ][step];
  show('Setline',`<form class="setup" id="entry" data-kind="goals"><div class="steps">${[0,1,2].map(i=>`<i class="${i<=step?'lit':''}"></i>`).join('')}</div>${content}
    ${button('save',step===2?'Save and finish':'Continue','primary')}${step===0?assistantLinks('setup'):''}</form>`,step?'setup-back':'close',button('close','Skip setup','link'),true);
  $('.toolbar>button').textContent=step?'Back':'Close';
}
async function saveEntry(){
  const form=$('#entry');
  if(!form.reportValidity())return;
  const values=editingForm(), kind=form.dataset.kind;
  if(kind==='goals'){
    Object.assign(setup,values);
    if(Object.values(values).some(v=>v!==''&&+v<=0)||!Number.isInteger(+setup.weekly))throw Error('Use positive goals and whole workouts, or leave them blank.');
    if(setup.step===0||setup.step===1){setup.step++;goalSheet();return;}
    const data=nutrition(setup);
    if(setup.target)data.targetWeightKg=toKg(setup.target,setup.unit);
    if(setup.weekly)data.weeklyWorkouts=+setup.weekly;
    const previous=Object.keys(goals);
    if(previous.some(k=>!(k in data))) {
      await request('sync',[{id:'goals',kind:'goals',at:Date.now()/1000,data}]);
    } else if(Object.keys(data).length){
      const args=nutrition(setup);
      if(setup.target)Object.assign(args,{target_weight:+setup.target,unit:setup.unit});
      if(setup.weekly)args.weekly_workouts=+setup.weekly;
      await request('set_goals',args);
    }
    if(setup.current)await request('log_weight',{weight:+setup.current,unit:setup.unit});
    unit=setup.unit;localStorage.setItem('unit',unit);
    if(setup.step===2)tab=0;
    close();
    if(setup.step===2)return suggestions();
    toast('Goals saved');return;
  }
  const at=new Date(values.time).toISOString();
  const args=kind==='meal'?{name:values.name.trim(),protein:0,fat:0,carbs:0,...nutrition(values)}:{weight:+values.weight,unit:formUnit};
  if(kind==='meal'&&!args.name)throw Error('Enter a meal name.');
  if(kind==='weight'&&!(args.weight>0))throw Error('Enter a positive weight.');
  if(editing)await request('sync',[{...editing,at:Date.parse(at)/1000,data:kind==='meal'?args:{kg:toKg(args.weight,formUnit)}}]);
  else await request('log_'+kind,{...args,at});
  if(kind==='meal')day=dateKey(new Date(at));
  close();toast(kind==='meal'?'Meal saved':'Weight saved');
}


function suggestions(){
  const weekly=goals.weeklyWorkouts, split=suggestedSplit(splits,creatorPlans,weekly);
  const areas=['All',...new Set(faceLibrary.exercises.map(m=>m.area))];
  const focus=localStorage.getItem('faceFocus');
  const options=areas.map(a=>`<option value="${esc(a)}" ${a===focus?'selected':''}>${a==='All'?'Time of day':esc(a)}</option>`).join('');
  let training='';
  if(tab!==4){
    if(split){
      const bars=split.days.map(d=>`<i class="${d==='Rest'?'off':''}"></i>`).join('');
      training='<h2>Your week</h2>'+button('split:'+split.id,`<p class="link">Matches your goal of ${weekly} workouts a week</p>
        <div class="between">${label(split.title,split.creator)}${arrow}</div><div class="cycle">${bars}</div>
        <p>Preview the workouts and choose a start date.</p>`,'card split-card');
    }
    const singles=presets.filter(p=>['Full body','Bodyweight'].includes(p.data.name)).map(p=>
      button('detail:'+p.id,label(p.data.name+(p.data.name==='Full body'?' · Gym':' · No equipment'),
        p.data.exercises.length+' exercises · '+p.data.exercises.reduce((n,x)=>n+x.sets.length,0)+' sets')+arrow,'item'));
    training+='<h2>Single workouts</h2>'+list(singles.join(''));
  }
  const picker=`<label class="item">Focus<select id="face-focus" class="link">${options}</select></label>`;
  show('For you','<div class="stack">'+training+'<h2>Face routine</h2>'+
    list(picker+'<div id="face-suggestion" aria-live="polite"></div>')+'</div>','close','',true);
  updateFacePick();
}
function updateFacePick(){
  facePick=suggestedFace(faceLibrary,$('#face-focus').value,new Date().getHours());
  $('#face-suggestion').innerHTML=button('face-plan:suggested',faceDiagram(faceMove(facePick.moves[0]))+
    label(facePick.name,faceSummary(facePick))+arrow,'item');
}

const splitFor=id=>id==='sample-week'?suggestedSplit(splits,creatorPlans,goals.weeklyWorkouts):splits.find(p=>p.id===id);
let libraryQuery='', libraryTop=0, libraryMode='Workouts', featured=[], splits=[], rankedSplits=[], atlas;
const mappedMuscles=names=>muscleTargets(names,atlas.rules);
function diagram(m){
  const tint=name=>m.primary.includes(name)?'var(--accent)':m.support.includes(name)?'var(--assist)':'#525252';
  return `<svg class="anatomy" viewBox="0 0 270 298" aria-hidden="true">${['front','back'].map((face,i)=>{
    const half=`<path d="${atlas.outline}" fill="#303035"/>`+atlas.parts.map(r=>
      r.both||r[face]?`<path fill="${tint(r.name)}" d="${r.both||r[face]}"/>`:'').join('');
    return `<g transform="translate(${65+i*140} 0)">${half}<g transform="scale(-1 1)">${half}</g></g>`;
  }).join('')}</svg>`;
}
function previewMuscles(exercises){
  const m=mappedMuscles(exercises.map(x=>x.name));
  return m.primary.length?button('muscles:view:all',diagram(m)+label('Muscles worked',m.primary.join(' · '))+arrow,'card row muscle-preview'):'';
}
function editLinks(plan,x,i){
  const map=mappedMuscles([x.name]).primary.length?button('muscles:edit:'+i,'Muscles','link muscle-link'):'';
  return formButton(x.name,'edit:'+i)+demoButton(plan,x,'edit:'+i)+map;
}
function formButton(name,position){
  return name.trim()?button('form:'+position,icon('form',18)+'Form','link form-link','Form guide for '+name):'';
}
function showForm(name){
  const mask=document.createElement('div'), origin=document.activeElement;
  mask.className='shade form-sheet';
  mask.innerHTML=`<section class="sheet" role="dialog" aria-modal="true" aria-label="Form guide">
    <div class="between"><h3>Form guide</h3>${button('end-form',icon('close'),'round','Close form guide')}</div>
    <form-guide exercise="${esc(name)}"></form-guide></section>`;
  const done=mask.querySelector('button');
  const guide=mask.querySelector('form-guide');
  guide.sessions=creatorPlans.map(plan=>plan.info);
  guide.playVideo=(name,demo)=>watchDemo(demo.video,name,demo,demo.publisher);
  overlay.inert=true;
  $('.screen').append(mask);
  done.focus();
  mask.onclick=e=>{
    if(e.target!==mask&&!done.contains(e.target))return;
    e.stopPropagation();
    mask.remove();overlay.inert=false;origin?.focus({preventScroll:true});
  };
}
function showMuscles(mode,index){
  const ex=(mode==='edit'?editor:selected.data).exercises;
  const mask=document.createElement('div'), origin=document.activeElement;
  mask.className='shade muscle-sheet';
  mask.innerHTML=`<section class="sheet" role="dialog" aria-modal="true" aria-label="Muscles worked">
    <div class="between"><h2>Muscles worked</h2>${button('end-map',icon('close'),'round','Close muscle map')}</div>
    <select aria-label="Movement"><option value="all">Whole workout</option>${ex.map((x,i)=>`<option value="${i}">${esc(x.name)}</option>`).join('')}</select>
    <div class="target-details"></div><p class="note">Typical muscle involvement varies with technique and equipment.</p></section>`;
  function renderMap(value){
    const m=mappedMuscles((value==='all'?ex:[ex[value]]).map(x=>x.name));
    const legend=(title,names)=>names.length?`<div><small>${title}</small><h3>${names.map(esc).join(' · ')}</h3></div>`:'';
    mask.querySelector('.target-details').innerHTML=diagram(m)+`<div class="card legend">${legend('Primary',m.primary)}${legend('Supporting',m.support)}${m.primary.length?'':'No muscle map for this movement yet.'}</div>`;
  }
  const pick=mask.querySelector('select');
  pick.value=index;pick.onchange=()=>renderMap(pick.value);
  renderMap(index);
  overlay.inert=true;$('.screen').append(mask);mask.querySelector('button').focus();
  mask.onclick=e=>{
    if(e.target!==mask&&!e.target.closest('[data-go="end-map"]'))return;
    e.stopPropagation();mask.remove();overlay.inert=false;origin?.focus({preventScroll:true});
  };
}
function library(back=false){
  if(!back){libraryQuery='';libraryTop=0;libraryMode='Workouts';}
  show('Creator workouts',`<div class="library-toggle">${['Workouts','Training splits'].map(name=>button('library-mode:'+name,name,libraryMode===name?'picked':'')).join('')}</div>
    <input type="search" id="creator-search" placeholder="${libraryMode==='Training splits'?'Creator or split':'Creator, goal or exercise'}" aria-label="Search creator workouts" value="${esc(libraryQuery)}">
    <div id="creator-list"></div>${libraryMode==='Workouts'?button('creator-import',icon('plus',16)+'Add with MCP','link import-creator'):''}`,'close','',true);
  filterLibrary(libraryQuery);
  $('.sheetbody').scrollTop=libraryTop;
}
const splitByline = s => esc(s.creator)+(s.published?' · '+esc(s.published):'');
function filterLibrary(q){
  libraryQuery=q;
  const empty='<p>No matches. Try a different search.</p>';
  if(libraryMode==='Training splits'){
    const cycles=rankedSplits.filter(s=>matchesSplit(s,q,s.days.map(day=>byId(day)?.info?.title||day)));
    $('#creator-list').innerHTML=cycles.map(s=>{
      const bars=s.days.map(d=>`<i class="${d==='Rest'?'off':''}"></i>`).join('');
      const names=s.days.map(day=>byId(day)?.info?.title||day).map(esc).join(' · ');
      return button('split:'+s.id,`<p>${splitByline(s)}</p><div class="between"><h3>${esc(s.title)}</h3>${arrow}</div><div class="cycle">${bars}</div><p>${names}</p>`,'card split-card');
    }).join('')||empty;
    return;
  }
  const words=q.toLowerCase().trim().split(/\s+/);
  const saved=rows('routine').filter(({data})=>{
    if(!data.creator)return false;
    const text=[data.creator,data.name,...data.exercises.map(x=>x.name)].join(' ').toLowerCase();
    return words.every(w=>text.includes(w));
  });
  const matches=q.trim()?searchPresets(creatorPlans.map(p=>p.info),q,atlas.rules).map(({preset,movement})=>{
    const {id,creator,title,exercises}=preset;
    const count=exercises.length+(exercises.length===1?' exercise':' exercises');
    return button('detail:'+id,diagram(byId(id).targets)+`<div class="grow"><p>${esc(creator)}</p><h3>${esc(title)}</h3><small>${esc(movement??count)}</small></div>`+arrow,'card row creator-session');
  }):featured.map(({id,info})=>{
    const count=creatorPlans.filter(p=>p.info.creator===info.creator).length;
    return button('creator-search:'+info.creator,`<img class="portrait" src="./portraits/${esc(id)}.jpg" alt="">`+label(info.creator,count+' workouts')+arrow,'card row creator-session');
  });
  if(saved.length)matches.push('<h2>Yours</h2>',list(saved.map(routineItem).join('')));
  $('#creator-list').innerHTML=matches.join('')||empty;
}
function trainingSource(url,title,splitID=''){
  if(youtubeSource(url))return button('source:'+splitID,icon('play',12)+esc(title),'demo link');
  return `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(title)} ↗</a>`;
}
function showSplit(id){
  if($('#creator-search'))libraryTop=$('.sheetbody').scrollTop;
  const s=splitFor(id);
  const complete=s.days.every(d=>d==='Rest'||byId(d)?.info);
  show('Training split',`<div class="stack"><div><p>${splitByline(s)}</p><h2>${esc(s.title)}</h2></div><p>${esc(s.notes)}</p>
    <div class="card list">${s.days.map((day,i)=>{
      const plan=byId(day)?.info;
      const title=`<span class="day-dot">${i+1}</span>${label(plan?.title||day,plan?plan.exercises.length+' exercises':'')}`;
      return plan?button('split-day:'+id+':'+day,title+arrow,'item'):`<div class="item ${day==='Rest'?'muted':''}">${title}</div>`;
    }).join('')}</div>
    ${s.source?trainingSource(s.source,'Original split',id):''}
    ${complete?list(field('date','First day',today(),'date','','min="'+today()+'" id="schedule"'))+button('schedule-split:'+id,'Schedule these days','primary'):''}
    </div>`,facePick?'back-suggestions':'back-creators','',true);
}
async function scheduleSplit(id){
  const first=$('#schedule');
  if(!first.value||!first.reportValidity())return;
  const s=splitFor(id), changes=[];
  for(const [i,key] of s.days.entries()){
    if(key==='Rest')continue;
    const plan=presetTraining(byId(key).info);
    const day=dateKey(shift(date(first.value),i));
    if(rows('routine').some(r=>r.data.sourceURL===plan.sourceURL&&r.data.scheduledDays.includes(day)))continue;
    const previous=changes.find(r=>r.data.sourceURL===plan.sourceURL);
    if(previous)previous.data.scheduledDays.push(day);
    else changes.push({id:crypto.randomUUID(),at:Date.now()/1000,kind:'routine',data:{...plan,scheduledDays:[day]}});
  }
  if(changes.length)await request('sync',changes);
  history=first.value;close();toast(changes.length?'Workouts scheduled':'Already scheduled');
}
function demoButton(plan,exercise,position){
  const {name,youtube}=exercise;
  if(youtube){
    const title='Watch · '+seconds(youtube.start);
    return button('clip:'+position,icon('play',12)+title,'demo link','Watch '+name+' at '+seconds(youtube.start));
  }
  if(!plan?.info.video)return '';
  const idx=plan.info.exercises.findIndex(x=>x.name.toLowerCase()===name.trim().toLowerCase());
  if(idx<0)return '';
  const x=plan.info.exercises[idx];
  const shared=plan.info.exercises.some(other=>other!==x&&other.start===x.start);
  const title=plan.info.loggingDefaults?'Watch at '+seconds(x.start):
    x.short?'Short · '+seconds(x.shortSeconds):(shared?'Sequence':'Watch')+' · '+seconds(x.start);
  return button('demo:'+plan.id+':'+idx,icon('play',12)+title,'demo link','Watch '+name+' at '+seconds(x.start));
}
function watchDemo(video,name,{start=0,end,short,shortSeconds},channel,cue){
  const clip=short?{video:short,start:0,end:shortSeconds}:{video,start,end};
  if(!youtubeEmbedURL(clip))return;
  const player=document.createElement('div'), previousFocus=document.activeElement?.shadowRoot?.activeElement??document.activeElement;
  player.className='shade demo-sheet';
  player.innerHTML=`<section class="sheet" role="dialog" aria-modal="true" aria-label="Exercise video">
    <div class="between"><div>${label(name,channel?channel+' · YouTube':'YouTube')}</div>${button('end-demo',icon('close'),'round','Close video')}</div>
    <iframe title="${esc(name)}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>
    <div class="between"><small></small>
      <button class="link full-video"${end?'':' hidden'}>Full video</button>
      <button class="link copy-video">Copy link</button></div>
    ${cue?`<p class="demo-cue">${esc(cue)}</p>${faceCheckIn}`:''}</section>`;
  const toggle=player.querySelector('.full-video'), copy=player.querySelector('.copy-video');
  let current;
  function play(full){
    current=full?{video,start}:clip;
    player.classList.toggle('portrait',!!short&&!full);
    player.querySelector('iframe').src=youtubeEmbedURL(current);
    player.querySelector('small').textContent=current.end?seconds(current.start)+' – '+seconds(current.end):start?'From '+seconds(start):'Full video';
    toggle.textContent=full?'Back to clip':'Full video';
    copy.textContent='Copy link';copy.hidden=false;
    player.querySelector('input')?.remove();
  }
  play(false);
  toggle.onclick=()=>play(current===clip);
  copy.onclick=async()=>{
    const link=youtubeWatchURL(current);
    try{await navigator.clipboard.writeText(link);copy.textContent='Copied';}
    catch{
      const field=document.createElement('input');
      field.readOnly=true;field.value=link;field.setAttribute('aria-label','Video link');
      copy.hidden=true;copy.after(field);field.select();
    }
  };
  const form=$('.form-sheet');
  const background=form?[form]:overlay.childElementCount?[overlay]:[page,$('#tabs'),$('#resume')];
  for(const el of background)el.inert=true;
  $('.screen').append(player);
  if(cue)refreshFaceCheck();
  player.querySelector('button').focus();
  player.onclick=e=>{
    if(e.target!==player&&!e.target.closest('[data-go="end-demo"]'))return;
    e.stopPropagation();
    player.remove();
    for(const el of background)el.inert=false;
    previousFocus?.focus({preventScroll:true});
  };
}
function summary(x,plan,compact,i){
  const rest=x.restSeconds?'Rest '+seconds(x.restSeconds):'Rest off';
  const note=x.notes?`<p class="exercise-note">${esc(x.notes)}</p>`:'';
  const reps=x.sets.map(s=>s.seconds??s.reps);
  const scheme=reps.every(n=>n===reps[0])?reps.length+' × '+reps[0]:reps.join(' / ');
  const info=compact&&plan?.info.loggingDefaults?'':compact?scheme+(x.sets[0].seconds?' sec · ':' reps · ')+rest:rest;
  const title=mappedMuscles([x.name]).primary.length?button('muscles:view:'+i,label(x.name,info),'muscle-title grow','Muscles for '+x.name):label(x.name,info);
  return `<div class="card list"><div class="item">${title}${formButton(x.name,'view:'+i)}</div>${note}${demoButton(plan,x,'view:'+i)}
    ${compact?'':x.sets.map((s,i)=>`<div class="item"><p>Set ${i+1}</p><span>${s.kg?mass(s.kg)+' × ':''}${s.seconds?s.seconds+' sec':s.reps+' reps'}</span></div>`).join('')}</div>`;
}
function detail(id,split){
  if($('#creator-search'))libraryTop=$('.sheetbody').scrollTop;
  selected=byId(id);
  const {kind,data:t,info}=selected;
  const fromLibrary=!!$('#creator-search');
  const isWorkout=kind==='workout', plan=planFor(t.sourceURL);
  const dates=(t.scheduledDays||[]).filter(k=>k>=today());
  const source=plan?trainingSource(t.sourceURL,(plan.info.publisher||plan.info.creator)+' · '+(plan.info.published??'Week 1')):
    youtubeSource(t.sourceURL)?trainingSource(t.sourceURL,'Watch video'):
    t.sourceURL?.startsWith('https://')?trainingSource(t.sourceURL,'Original source'):'';
  show(isWorkout?'Workout':kind==='preset'?'Preset':'Routine',`<div class="stack">
    <div>${info||t.creator?`<p>${esc(info?.creator??t.creator)}</p>`:''}<h1>${esc(info?.title??t.name)}</h1><p>${isWorkout?dayLabel(localDate(selected))+' · '+seconds(t.durationSeconds)+' · '+mass(volume(t)):t.exercises.length+' exercises · '+(info?.loggingDefaults?(!info.video?'Published program':info.source?'Creator video':'Filmed session'):t.exercises.reduce((m,e)=>m+e.sets.length,0)+' sets')}</p></div>
    ${previewMuscles(t.exercises)}
    ${t.notes?`<p>${esc(t.notes)}</p>`:''}${source}
    ${button('start:'+id,active?'Resume current workout':isWorkout?'Repeat workout':'Start workout','primary')}
    ${kind==='routine'?list(line('schedule','Schedule',`<p>${dates[0]||''}</p>`+arrow)):button('copy:'+id,'Save as routine','link')}
    ${t.exercises.map((x,i)=>summary(x,plan,!!info,i)).join('')}
    ${kind!=='preset'?button('delete:'+id,'Delete '+kind,'destructive'):''}</div>`,split?'back-split:'+split:facePick?'back-suggestions':info||fromLibrary?'back-creators':'close',button('edit:'+id,'Edit','link'),true);
}
function schedule(){
  show('Schedule',`<div class="stack"><h2>${esc(selected.data.name)}</h2>${list(field('date','Workout day',today(),'date','','min="'+today()+'" id="schedule"'))}
  ${button('schedule-save','Schedule workout','primary')}
  ${selected.data.scheduledDays.filter(k=>k>=today()).map(k=>list(line('unschedule:'+k,dayLabel(date(k)),'<span class="danger">Remove</span>'))).join('')}</div>`);
}
const movements = [...new Set(presets.flatMap(e=>e.data.exercises.map(x=>x.name)).concat([
  'Arnold press','Back extension','Barbell curl','Barbell row','Bench press','Bodyweight triceps extension',
  'Bulgarian split squat','Cable curl','Cable fly','Calf raise','Chin-up','Crunch',
  'Deadlift','Dip','Dumbbell bench press','Dumbbell row','Face pull','Front squat',
  'Goblet squat','Hammer curl','Hanging leg raise','Incline bench press','Incline dumbbell press','Lunge',
  'Overhead press','Overhead triceps extension','Pull-up','Rear delt fly','Reverse lunge','Romanian deadlift',
  'Seated cable row','Shoulder press','Shrug','Side plank','Sit-up','Skull crusher',
  'Squat','Triceps pushdown','Walking lunge'
]))].sort();
const previous = (name,timed) => rows('workout').flatMap(e=>e.data.exercises)
  .find(x=>x.name.trim().toLowerCase()===name.trim().toLowerCase()&&(timed==null||(x.sets[0].seconds!=null)===timed))?.sets;
function setValues(s,u=unit) {
  if(s.seconds!=null)return {seconds:s.seconds,done:false};
  return {weight:s.kg?fix(fromKg(s.kg,u)):'',originalKg:s.kg,reps:s.reps,done:false};
}
function persist(){
  if(active)localStorage.setItem('session',JSON.stringify(active));
  else localStorage.removeItem('session');
}
function begin(mode,id,scheduledFor){
  if(active&&mode==='live'){editor=active;drawEditor();return;}
  const source=byId(id), t=source?.data;
  editor={mode,id:mode==='copy'?null:id,sourceURL:t?.sourceURL,creator:t?.creator,name:t?.name??(mode==='routine'?'':'Workout'),notes:t?.notes||'',unit,start:Date.now(),deadline:0,
    scheduledFor,date:mode==='backfill'?history:mode==='editWorkout'?asDate(source):today(),
    exercises:(t?.exercises||[]).map(x=>({name:x.name,notes:x.notes,youtube:x.youtube,rest:x.restSeconds,sets:x.sets.map(s=>setValues(s))}))};
  if(mode==='copy')editor.mode='routine';
  if(mode==='live'){active=editor;persist();}
  drawEditor();
}
function drawEditor(scrollTop=0) {
  const live=editor.mode==='live', u=editor.unit, plan=planFor(editor.sourceURL);
  const number=(i,j,key,val,locked=false)=>`<input data-bind="${i}:${j}:${key}" aria-label="Set ${j+1} ${key}" type="number"
    ${key==='seconds'?'min="1" max="9999" step="1" required':'min="0" step="any"'} value="${esc(val)}" placeholder="${key==='weight'?'0':'—'}" ${locked?'disabled':''}>`;
  const cards=editor.isFace?editor.exercises.map(faceSet).join(''):editor.exercises.map((x,i)=>{
    const timed=x.sets[0].seconds!=null, last=previous(x.name,timed)||[];
    const rowClass='setrow'+(live?' live':'')+(timed?' timed':'');
    return `<div class="card exercise">
      <div class="row"><input class="grow" data-bind="${i}:name" maxlength="120" aria-label="Exercise" placeholder="Exercise" value="${esc(x.name)}">
      <label class="row restSelect">Rest <select data-bind="${i}:rest" aria-label="Rest between sets">${[...new Set([0,10,15,20,30,45,60,75,90,120,150,180,240,300,x.rest])].sort((a,b)=>a-b).map(n=>`<option value="${n}" ${x.rest===n?'selected':''}>${n?seconds(n):'Off'}</option>`).join('')}</select></label>
      ${button('remove-ex:'+i,icon('close',16),'muted','Remove exercise')}</div>
      <div class="demo-row">${editLinks(plan,x,i)}</div>
      ${x.notes?`<p class="exercise-note">${esc(x.notes)}</p>`:''}
      <div class="${rowClass} muted"><span>Set</span>${live?'<span>Previous</span>':''}
        ${timed?'<span>Seconds</span>'+(live?'<span>Timer</span>':''):'<span>Weight ('+esc(u)+')</span><span>Reps</span>'}${live?icon('check',15):''}</div>
      ${x.sets.map((s,j)=>{
        const key=i+':'+j, timing=editor.working&&editor.resting===key;
        const prior=last[j]&&(timed?seconds(last[j].seconds):fmt(fromKg(last[j].kg,u))+' × '+last[j].reps);
        return `<div class="${rowClass}">
        ${x.sets.length>1?button('remove-set:'+i+':'+j,(j+1)+icon('down',9),'','Remove set '+(j+1)):`<span>${j+1}</span>`}
        ${live?(prior&&!timing?button('previous:'+key,prior,'previous','Copy previous set'):`<span class="muted">${prior||'—'}</span>`):''}
        ${timed?number(i,j,'seconds',s.seconds,timing):number(i,j,'weight',s.weight)+number(i,j,'reps',s.reps)}
        ${timed&&live?`<button type="button" class="interval" data-go="interval:${key}" aria-label="${timing?'Cancel':'Start'} timer for set ${j+1}" ${s.done||!valid(s)?'disabled':''}>
          ${timing?'<span class="stop"></span>':icon('play',13)}</button>`:''}
        ${live?button('check:'+i+':'+j,icon('check',21),'check '+(s.done?'done':''),(s.done?'Uncheck':'Complete')+' set '+(j+1)):''}
      </div>`;
      }).join('')}
      ${x.sets.length<50?button('add-set:'+i,icon('plus',16)+'Add set','add-set'):''}</div>`;
  }).join('');
  show(live?'Workout':editor.mode==='routine'?'Routine':'Log workout',`<div class="stack">
    ${editor.scheduledFor?`<p>${dayLabel(date(editor.scheduledFor),{dateStyle:'full'})}</p>`:''}
    ${editor.isFace?`<h2>${esc(editor.name)}</h2><p>Use a light touch. Avoid your eyes and stop if it hurts.</p>`:`<input data-bind="name" class="workoutName" maxlength="120" aria-label="Workout name" placeholder="Workout name" value="${esc(editor.name)}">
    <input data-bind="notes" aria-label="Workout note" maxlength="2000" placeholder="Add a note" value="${esc(editor.notes)}">`}
    ${cards}
    ${!editor.isFace&&editor.exercises.length<50?button('exercise',icon('plus')+'Add exercise','card link addMove'):''}
    ${live?button('discard','Discard workout','destructive'):''}</div>`,live?'minimize':'close',button('finish',live?'Finish':'Save','link'),true);
  if(live){
    $('.toolbar h3').innerHTML=`<span class="elapsed"></span>${button('manual',icon('timer',18),'link','Start rest timer')}`;
    $('.toolbar>button').setAttribute('aria-label','Minimize workout');
    const sets=editor.exercises.flatMap(x=>x.sets), done=sets.filter(s=>s.done).length;
    if(sets.length)$('.toolbar').insertAdjacentHTML('afterend',`<div class="set-progress row">
      <progress class="grow" aria-label="Completed sets" value="${done}" max="${sets.length}"></progress><small>${done} / ${sets.length} ${editor.isFace?'exercises':'sets'}</small></div>`);
    $('.sheet').insertAdjacentHTML('beforeend','<div id="rest"></div>');
    tick();
  }
  $('.sheetbody').scrollTop=scrollTop;
}
let pickerNames=[];
function picker(){
  const history=rows('workout').flatMap(e=>e.data.exercises.map(x=>x.name));
  pickerNames=[...new Set([...movements,...history])].sort();
  show('Add exercise',`<input type="search" id="find" placeholder="Find or create an exercise" aria-label="Find or create an exercise"><div id="matches"></div>`,'return-editor','',true);
  matches('');$('#find').focus();
}
function matches(q){
  const query=q.toLowerCase();
  const selected=editor.exercises.map(x=>x.name);
  const picks=q?[]:suggestedExercises(rows('workout'),selected,new Date());
  const suggested=new Set(picks.map(n=>n.trim().toLowerCase()));
  const names=pickerNames.filter(n=>n.toLowerCase().includes(query)&&!suggested.has(n.trim().toLowerCase()));
  if(q&&!names.some(n=>n.toLowerCase()===query))names.unshift(q);
  const exerciseRow=n=>{
    const index=pickerNames.indexOf(n);
    const add=index<0?'create-ex':'exercise-add:'+index;
    const title=index<0?'Add “'+n+'”':n;
    return `<div class="row">${button(add,icon('plus',16)+esc(title),'item')}${formButton(n,'pick:'+index)}</div>`;
  };
  const title=selected.length?'Often after '+esc(selected.at(-1)):'Often first';
  const section=picks.length?`<p>${title}</p>${list(picks.map(exerciseRow).join(''))}<p>Exercises</p>`:'';
  $('#matches').innerHTML=section+list(names.map(exerciseRow).join(''));
}
function addExercise(name){
  if(!name||name.length>120)throw Error('Use an exercise name up to 120 characters.');
  if(!movements.includes(name))movements.push(name);
  const sets=previous(name)?.map(s=>setValues(s,editor.unit))||Array.from({length:3},()=>({weight:'',reps:8,done:false}));
  editor.exercises.push({name,sets,rest:90});persist();drawEditor(1e6);
}
function valid(s){
  if(s.seconds!=null)return /^\d+$/.test(s.seconds)&&s.seconds>0&&s.seconds<=9999;
  return Number.isInteger(+s.reps)&&s.reps>0&&s.reps<=9999&&+s.weight>=0&&+s.weight<=5000;
}
async function finish(){
  const {name,notes,unit:u,mode,id,scheduledFor}=editor;
  const live=mode==='live';
  const exercises=editor.exercises.map(x=>({...x,sets:x.sets.filter(s=>!live||s.done)})).filter(x=>x.sets.length);
  if(!name.trim())throw Error('Name your workout first.');
  if(!exercises.length)throw Error(editor.isFace?'Check off at least one exercise.':live?'Check off at least one set.':'Add an exercise first.');
  if(exercises.some(x=>!x.name.trim()||x.sets.some(s=>!valid(s))))throw Error('Check exercise names, weights, reps and seconds.');
  const items=editor.isFace?'exercises':'sets';
  if(live&&editor.exercises.some(x=>x.sets.some(s=>!s.done))&&!await ask(`Save completed ${items} only? Unchecked ${items} will be skipped.`,'Save completed '+items,false))return;
  if(editor.isFace){
    await request('sync',[{id,kind:'face',at:editor.start/1000,data:{name,moves:exercises.map(x=>x.name)}}]);
    active=editor=null;persist();close();toast('Face workout saved');return;
  }
  // Preserve exact loads when only the displayed unit or reps changed.
  const kg=s=>s.originalKg!=null&&+s.weight===fix(fromKg(s.originalKg,u))?s.originalKg:toKg(s.weight,u);
  const input=s=>s.seconds!=null?{seconds:+s.seconds}:{weight:kg(s),reps:+s.reps};
  const stored=s=>s.seconds!=null?{kg:0,reps:0,seconds:+s.seconds}:{kg:kg(s),reps:+s.reps};
  const args={name,creator:editor.creator,notes,source_url:editor.sourceURL,unit:'kg',exercises:exercises.map(x=>({name:x.name,notes:x.notes,youtube:x.youtube,rest_seconds:x.rest,sets:x.sets.map(input)}))};
  const source=byId(id);
  if(!live&&['routine','workout'].includes(source?.kind)){
    const data={...source.data,name,notes,exercises:exercises.map(x=>({name:x.name,notes:x.notes,youtube:x.youtube,restSeconds:x.rest,sets:x.sets.map(stored)}))};
    await request('sync',[{...source,data}]);
  }else if(mode==='routine')await request('create_routine',{...args,scheduled_for:scheduledFor});
  else{
    if(source?.kind==='routine')args.routine_id=id;
    if(live)args.duration_minutes=(Date.now()-editor.start)/60000;
    args.at=live?new Date(editor.start).toISOString():stamp(editor.date);
    await request('log_workout',args);
  }
  if(live){active=null;persist();}
  editor=null;close();toast(scheduledFor?'Workout scheduled':mode==='routine'?'Routine saved':'Workout saved');
}


function setRest(seconds,key=null,working=false) {
  active.deadline=seconds>0?Date.now()+seconds*1000:0;
  active.resting=seconds>0?key:null;
  active.working=working;
  persist();tick();
}
function changeUnit(u,scope){
  const form=$('#entry');
  const before=scope==='form'?formUnit:setup.unit;
  const convert=v=>v?fix(fromKg(toKg(+v,before),u)):'';
  if(scope==='form'){
    const input=form.elements.weight;
    input.value=convert(input.value);input.nextElementSibling.textContent=u;formUnit=u;
    $('.segment').innerHTML=units(u,'form-unit').replace(/^<div.*?>|<\/div>$/g,'');
  }else{
    Object.assign(setup,editingForm());
    setup.current=convert(setup.current);setup.target=convert(setup.target);setup.unit=u;goalSheet();
  }
}
async function action(command){
  const [a,id,j]=command.split(':'), top=$('.sheetbody')?.scrollTop||0;
  switch(a){
    case 'close':case 'minimize':return close();
    case 'suggestions':case 'back-suggestions':return suggestions();
    case 'tab':tab=+id;render(true);return;
    case 'face-info':return show('Before you start','<div class="stack">'+faceLibrary.safety.split('\n\n').map(p=>`<p>${esc(p)}</p>`).join('')+'</div>');
    case 'face-new':return faceBuilder();
    case 'face-plan':return faceDetail(id);
    case 'face-edit':return faceBuilder(id);
    case 'face-save':return saveFace();
    case 'face-start':return startFace(id);
    case 'face-log':
      $('.demo-sheet [data-go="end-demo"]')?.click();
      if(overlay.childElementCount)close();
      history=today();tab=2;render(true);return;
    case 'face-demo':{
      const move=faceMove(editor.exercises[id].name);
      return watchDemo(move.youtube.id,move.name,move.youtube,faceLibrary.instructor);
    }
    case 'face-pick':{
      const name=faceLibrary.exercises[id].name, moves=faceDraft.moves, index=moves.indexOf(name);
      if(index>=0)moves.splice(index,1);
      else if(moves.length<50)moves.push(name);
      else throw Error('Choose up to 50 exercises.');
      return faceOptions();
    }
    case 'face-remove':faceDraft.moves.splice(+id,1);return faceOptions();
    case 'face-up':{
      const moves=faceDraft.moves;
      moves.splice(id-1,0,...moves.splice(+id,1));return faceOptions();
    }
    case 'face-area':faceArea=id;return filterFace();
    case 'face-done':case 'face-undo':return markFace(a==='face-done',id);
    case 'face-video':{
      const move=id==='featured'?faceLibrary.featured:faceLibrary.exercises[id];
      return watchDemo(move.youtube.id,move.name,move.youtube,faceLibrary.instructor,move.cue);
    }
    case 'settings':return settings();
    case 'designs':return designGallery();
    case 'shape':design.shape=id;return updateGallery(true);
    case 'palette':design.colors=[...palettes[id]];return updateGallery(true);
    case 'reset-design':design=readDesign(null);return updateGallery(true);
    case 'pair':return pairAssistant(id,j);
    case 'back-setup':return goalSheet();
    case 'back-settings':return settings();
    case 'copy-pair':{
      const value=$('#pair-value');
      try{await navigator.clipboard.writeText(value.textContent);toast('Copied');}
      catch{window.getSelection().selectAllChildren(value);toast('Press ⌘C to copy');}
      return;
    }
    case 'account':return accountScreen(true);
    case 'skip-account':localStorage.setItem('skippedAccount','1');return initGoals(true);
    case 'unit':unit=id;localStorage.setItem('unit',unit);render();settings();return;
    case 'form-unit':return changeUnit(id,'form');
    case 'setup-unit':return changeUnit(id,'setup');
    case 'setup':return initGoals(true);
    case 'goals':return initGoals();
    case 'setup-back':Object.assign(setup,editingForm());setup.step--;return goalSheet();
    case 'save':return saveEntry();
    case 'add':case 'add-history':return addMenu(a==='add-history');
    case 'plan':return planWorkout();
    case 'plan-new':return begin('routine',null,history);
    case 'plan-add':
      if(byId(id).kind==='preset')await request('save_preset',{preset_id:id,scheduled_for:history});
      else await request('schedule_workout',{routine_id:id,date:history});
      close();toast('Workout scheduled');return;
    case 'remove-plan':
      if(await ask(`Remove ${byId(id).data.name} from ${dayLabel(date(history))}?`,'Remove from day')){
        await request('unschedule_workout',{routine_id:id,date:history});
        render();toast('Removed from day');
      }
      return;
    case 'use-meal':
      $('#recent-meal').value='';
      return useMeal(id);
    case 'weight':case 'meal':return entry(a,id,a==='meal'?day:today());
    case 'add-weight':case 'add-meal':return entry(a.slice(4),null,formDay);
    case 'day-prev':case 'day-next':day=dateKey(shift(date(day),a==='day-prev'?-1:1));return render();
    case 'workout-calendar':tab=2;history=today();return render(true);
    case 'food-calendar':tab=2;history=day;return render(true);
    case 'food-zoom':return dailyHistory();
    case 'history-today':$('.sheetbody').scrollTop=$('.sheetbody').scrollHeight;return;
    case 'month-prev':case 'month-next':{
      const d=date(history);d.setDate(1);d.setMonth(d.getMonth()+(a==='month-prev'?-1:1));
      history=dateKey(d);return render();
    }
    case 'today':case 'day':history=id||today();if($('.daily-history'))close();return render(true);
    case 'lift':return liftHistory(liftRecords()[id]);
    case 'weights':return show('Weight history','<div class="stack">'+rows('weight').map(weightCard).join('')+'</div>');
    case 'reset':
      if(!await ask('Clear the sample journal and active test workout?', 'Reset preview'))return;
      await request('reset');sessionStorage.removeItem('setlineServer');localStorage.removeItem('accountEmail');localStorage.removeItem('skippedAccount');
      unit='kg';localStorage.removeItem('unit');active=null;persist();tab=0;day=history=today();close();render(true);return;
    case 'delete':
      if(!await ask('Delete this entry?', 'Delete'))return;
      await request('sync',[{id,kind:'deleted',at:Date.now()/1000}]);close();return;
    case 'creators':return library();
    case 'creator-import':
      return show('Add with MCP',`<div class="stack"><p>Connect your iPhone and assistant to the same Setline server. Share a workout video, transcript or exercise list with your assistant.</p>
        <div class="card">“Save this as a creator workout in Setline. Include the creator’s name, source link, sets, reps and rest times.”</div>
        <p>After sync, the routine appears under Yours in your iPhone app. The laptop preview uses a separate sample journal.</p>
        ${button('settings','Open settings','primary')}</div>`,'back-creators');
    case 'creator-search':$('#creator-search').value=id;return filterLibrary(id);
    case 'library-mode':libraryMode=id;libraryTop=0;return library(true);
    case 'split':case 'back-split':return showSplit(id);
    case 'split-day':return detail(j,id);
    case 'schedule-split':return scheduleSplit(id);
    case 'muscles':return showMuscles(id,j);
    case 'form':
      if(id==='pick')return showForm(pickerNames[j]??$('#find').value.trim());
      return showForm((id==='edit'?editor:selected.data).exercises[j].name);
    case 'back-creators':return library(true);
    case 'source':{
      const split=id&&splits.find(s=>s.id===id);
      const source=youtubeSource(split?split.source:selected.data.sourceURL);
      const plan=split||planFor(selected.data.sourceURL)?.info;
      return watchDemo(source.video,plan?.title??selected.data.name,source,plan?.publisher||plan?.creator);
    }
    case 'demo':{
      const plan=byId(id).info, move=plan.exercises[j];
      return watchDemo(plan.video,move.name,move,plan.publisher||plan.creator);
    }
    case 'clip':{
      const move=(id==='edit'?editor:selected.data).exercises[j];
      return watchDemo(move.youtube.id,move.name,move.youtube);
    }
    case 'detail':return detail(id);
    case 'schedule':return schedule();
    case 'schedule-save':
      if(!$('#schedule').value||!$('#schedule').reportValidity())return;
      await request('schedule_workout',{routine_id:selected.id,date:$('#schedule').value});
      history=$('#schedule').value;close();toast('Workout scheduled');return;
    case 'unschedule':
      await request('unschedule_workout',{routine_id:selected.id,date:id});
      selected=byId(selected.id);return schedule();
    case 'new':return begin('routine');
    case 'edit':return begin(byId(id).kind==='workout'?'editWorkout':'routine',id);
    case 'copy':return begin('copy',id);
    case 'backfill':return begin('backfill');
    case 'resume':case 'start':return begin('live',id);
    case 'return-editor':return drawEditor();
    case 'exercise':return picker();
    case 'create-ex':return addExercise($('#find').value.trim());
    case 'exercise-add':return addExercise(pickerNames[id]);
    case 'discard':
      if(await ask('Discard this workout?', 'Discard workout')){active=null;persist();close();}return;
    case 'finish':return finish();
    case 'skip':{
      const work=active.working;
      setRest(0);
      if(work)drawEditor(top);
      return;
    }
    case 'shorter':case 'longer':return setRest(Math.ceil((active.deadline-Date.now())/1000)+(a==='longer'?15:-15),active.resting);
    case 'manual':
      show('Start rest timer',list([30,60,90,120,180,300].map(s=>line('timer:'+s,seconds(s))).join('')),'return-editor');return;
    case 'timer':setRest(+id);return drawEditor();
  }
  const x=editor.exercises[id], s=x.sets[j], key=id+':'+j;
  switch(a){
    case 'add-set':x.sets.push({...(x.sets.findLast(s=>!s.done)??x.sets.at(-1)),done:false});break;
    case 'remove-ex':if(!await ask('Remove this exercise?', 'Remove exercise'))return;editor.exercises.splice(+id,1);break;
    case 'remove-set':x.sets.splice(+j,1);break;
    case 'previous':{
      const prior=previous(x.name,s.seconds!=null)?.[j];
      if(prior)Object.assign(s,setValues(prior,editor.unit),{done:s.done});
      break;
    }
    case 'interval':
      if(active.working&&active.resting===key)setRest(0);
      else if(!s.done&&valid(s))setRest(+s.seconds,key,true);
      break;
    case 'check':
      if(!s.done&&!valid(s))throw Error(s.seconds!=null?'Enter 1 to 9,999 whole seconds.':'Check the weight and reps first.');
      s.done=!s.done;
      if(s.done)setRest(x.rest,key);else if(active.resting===key)setRest(0);
      break;
  }
  if(editor===active&&a.startsWith('remove')&&active.resting){
    const [i,k]=active.resting.split(':').map(Number);
    if(a==='remove-ex'&&i===+id||a==='remove-set'&&active.resting===key)setRest(0);
    else if(a==='remove-ex'&&i>+id)active.resting=(i-1)+':'+k;
    else if(a==='remove-set'&&i===+id&&k>+j)active.resting=i+':'+(k-1);
  }
  persist();drawEditor(top);
}
document.addEventListener('input',({target:t})=>{
  if(t.hasAttribute('data-color')){
    design.colors[t.dataset.color]=t.value.toUpperCase();
    return updateGallery(true);
  }
  if(t.id==='face-filter')return faceOptions();
  if(t.id==='face-search'){faceQuery=t.value;return filterFace();}
  if(t.id==='plan-search')return planOptions(t.value);
  if(t.id==='creator-search')return filterLibrary(t.value);
  if(t.id==='find')return matches(t.value.trim());
  if(!t.dataset.bind)return;
  const [i,j,k]=t.dataset.bind.split(':');
  if(j===undefined)editor[i]=t.value;
  else if(k===undefined){
    const x=editor.exercises[i];
    if(j==='name'&&x.name.trim().toLowerCase()!==t.value.trim().toLowerCase())delete x.youtube;
    x[j]=j==='rest'?+t.value:t.value;
    const row=t.closest('.exercise')?.querySelector('.demo-row');
    if(row&&j==='name')row.innerHTML=editLinks(planFor(editor.sourceURL),x,i);
  }else{
    const sets=editor.exercises[i].sets;
    sets[j][k]=t.value;
    if(k==='seconds'&&editor===active){
      const timer=t.closest('.setrow').querySelector('.interval');
      timer.disabled=sets[j].done||!valid(sets[j]);
    }
  }
  persist();
});
document.addEventListener('change',({target:t})=>{
  if(t.id==='face-focus'){localStorage.setItem('faceFocus',t.value);updateFacePick();}
  if(t.id==='food-date'&&t.value&&t.reportValidity()){day=t.value;render();}
  if(t.id==='recent-meal'&&t.value)useMeal(t.value);
  if(t.name==='time'&&$('#meal-picks'))mealPicks(new Date(t.value));
});
let busy=false;
async function run(command){
  if(busy)return;
  busy=true;
  try{await action(command);}catch(e){toast(e.message);}
  finally{busy=false;}
}
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-go]');
  if(b)run(b.dataset.go);
  else if(e.target.classList.contains('shade')&&!$('.sheet.full'))run('close');
});
document.addEventListener('securitypolicyviolation',e=>{
  if(e.effectiveDirective!=='frame-src')return;
  const message=document.createElement('p');
  message.className='between';
  message.textContent='This browser blocked the player. You can still copy the video link.';
  const toggle=$('.demo-sheet .full-video');
  if(toggle)toggle.hidden=true;
  $('.demo-sheet iframe')?.replaceWith(message);
});
document.addEventListener('pointerdown',()=>document.documentElement.classList.add('pointer-focus'),true);
document.addEventListener('keydown',e=>{
  if(e.key==='Tab')document.documentElement.classList.remove('pointer-focus');
  if(e.key==='Escape'&&$('.demo-sheet'))return $('[data-go="end-demo"]').click();
  if(e.key==='Escape'&&$('.form-sheet'))return $('[data-go="end-form"]').click();
  if(e.key==='Escape'&&$('.muscle-sheet'))return $('[data-go="end-map"]').click();
  if(e.key==='Escape'&&$('.confirm'))return $('[data-cancel]').click();
  if(e.key==='Escape'&&$('.sheet'))run($('.toolbar>button').dataset.go);
  if(e.key==='Enter'&&e.target.id==='find'&&$('#matches button'))run($('#matches button').dataset.go);
});
document.addEventListener('submit',e=>{e.preventDefault();run('save');});
try{
  const data=await Promise.all(['creators','muscles','splits','face'].map(key=>fetch('/'+key+'.json').then(r=>r.json())));
  atlas=data[1];splits=data[2];faceLibrary=data[3];
  for(const info of data[0])creatorPlans.push({id:info.id,kind:'preset',info,data:presetTraining(info),targets:mappedMuscles(info.exercises.map(x=>x.name))});
  featured=creatorPlans.filter(p=>p.info.featured).sort((a,b)=>a.info.featured.rank-b.info.featured.rank);
  const ranks=new Map(featured.map(p=>[p.info.featured.split,p.info.featured.rank]));
  rankedSplits=[...splits].sort((a,b)=>(ranks.get(a.id)??splits.length)-(ranks.get(b.id)??splits.length));
  await request();
  const query=new URLSearchParams(location.search);
  if(query.has('nutrition')||query.has('designs'))tab=1;
  if(query.has('calendar'))tab=2;
  if(query.has('progress'))tab=3;
  if(query.has('face'))tab=4;
  render();
  if(query.has('account')||(!query.size&&!active&&!localStorage.getItem('accountEmail')&&!localStorage.getItem('skippedAccount')))accountScreen();
  else if(query.has('designs'))designGallery();
  else if(query.get('calendar')==='overview')dailyHistory();
  else if(query.has('setup'))initGoals(true);
  else if(query.has('creators')){
    libraryQuery=query.get('q')||'';library(true);
  }else if(query.has('splits')){
    libraryMode='Training splits';
    if(splits.some(s=>s.id===query.get('splits')))showSplit(query.get('splits'));else library(true);
  }
  else if(creatorPlans.some(p=>p.id===query.get('preset')))detail(query.get('preset'));
}catch{page.innerHTML='<p class="loading">Couldn’t open the local preview. Reload to retry.</p>';}
