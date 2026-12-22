/* Jarvis app. Reads one JSON feed (your Google Apps Script link, or demo.json), shows it in five tabs,
   and saves ticks back through the same link. No data is stored in this code. */
{
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
const pad=n=>String(n).padStart(2,'0');
const key=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'],WD=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
const pd=s=>{const m=String(s||'').match(/(\d{4})-(\d{2})-(\d{2})/);return m?new Date(+m[1],m[2]-1,+m[3]):null};
const dayLbl=d=>WD[d.getDay()]+' '+d.getDate()+' '+MON[d.getMonth()];
const fmtT=d=>{let h,m;try{const o={};for(const x of new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Bangkok',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(d))o[x.type]=x.value;h=+o.hour;m=+o.minute}catch(e){h=d.getHours();m=d.getMinutes()}const ap=h<12?'am':'pm';h=h%12||12;return h+(m?':'+pad(m):'')+ap};
const urlIn=s=>(String(s||'').match(/https:\/\/[^\s)"<>]+/)||[])[0];
const safeUrl=u=>/^https:\/\//.test(u||'')?u:'';
const link=(u,t)=>safeUrl(u)?'<a href="'+esc(u)+'" target="_blank" rel="noopener">'+esc(t||'Open')+'</a>':'';
let NS='';const store={get(k,d){try{const v=localStorage.getItem(NS+k);return v?JSON.parse(v):d}catch(e){return d}},set(k,v){try{localStorage.setItem(NS+k,JSON.stringify(v))}catch(e){}}};
function toast(m){const t=$('#toast');t.textContent=m;t.classList.add('on');clearTimeout(toast.t);toast.t=setTimeout(()=>t.classList.remove('on'),2200)}
function bkkNow(){try{const p={};for(const x of new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Bangkok',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).formatToParts(new Date()))p[x.type]=x.value;return p.year+'-'+p.month+'-'+p.day+' '+p.hour+':'+p.minute+':'+p.second}catch(e){const d=new Date();return key(d)+' '+pad(d.getHours())+':'+pad(d.getMinutes())+':'+pad(d.getSeconds())}}

/* ---------- config: the link and key live in the page address after #, so they stay on this phone ---------- */
function readCfg(){
  if(new URLSearchParams(location.search).has('demo'))return null;
  const h=new URLSearchParams(location.hash.slice(1));
  if(h.get('u')&&h.get('k')){const c={u:h.get('u'),k:h.get('k')};store.set('jv-cfg',c);return c}
  return store.get('jv-cfg',null);
}
let CFG=readCfg();
const okUrl=u=>/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(u||'');
if(CFG&&!okUrl(CFG.u))CFG=null;
const DEMO=!CFG;
if(DEMO)NS='demo:'; /* demo ticks never mix with real ones */
window.addEventListener('hashchange',()=>{const h=new URLSearchParams(location.hash.slice(1));if(h.get('u')&&h.get('k'))location.reload()});

/* ---------- data ---------- */
let D=null,LOADING=false,ERR='';
const objs=rows=>{const v=rows||[];const h=v[0]||[];return v.slice(1).filter(r=>r.some(c=>String(c).trim())).map(r=>Object.fromEntries(h.map((c,i)=>[c,r[i]??''])))};
async function load(){
  if(LOADING)return;LOADING=true;setSync('Updating…');
  try{
    let j;
    if(DEMO){const t=await (await fetch('demo.json',{cache:'no-store'})).text();
      j=JSON.parse(t.replace(/\{D([+-]?\d+)?\}/g,(m,o)=>{const d=new Date();d.setDate(d.getDate()+(+o||0));return key(d)}))}
    else j=await (await fetch(CFG.u+'?k='+encodeURIComponent(CFG.k),{cache:'no-store'})).json();
    if(!j||j.ok===false)throw new Error(j&&j.error==='key'?'the key did not match':(j&&j.error)||'no data');
    D=j;ERR='';if(!DEMO)store.set('jv-data',j);
    buildTicks();render();setSync('Updated '+fmtT(new Date()));
  }catch(e){ERR=String(e.message||e);setSync('Could not update',true);if(!D)render()}
  LOADING=false;
}
function setSync(t,bad){$('#syncTxt').textContent=t;$('#syncBtn').classList.toggle('err',!!bad)}
$('#syncBtn').addEventListener('click',()=>{load();flushTicks()});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'){const age=Date.now()-(load.last||0);if(age>5*60000){load.last=Date.now();load()}}});

/* ---------- ticks ---------- */
let TK={};let PEND=store.get('jv-pend',{});
function col(h,n){return h.findIndex(x=>String(x).trim().toLowerCase()===n)}
function buildTicks(){
  TK={};
  const add=(rows,kc,sc,tc)=>{const v=rows||[];const h=v[0]||[];const K=col(h,kc),S=col(h,sc),T=col(h,tc);if(K<0||S<0)return;
    for(const r of v.slice(1)){const k=String(r[K]||'').trim();if(!k)continue;const at=String(r[T]||'');const p=TK[k];if(!p||at>=p.at)TK[k]={done:!/undone|not done|^no$|false/i.test(String(r[S]||'')),at}}};
  if(D){add(D.done,'key','state','time (bangkok)');add(D.ticks,'key','state','time (bangkok)')}
  for(const k in PEND){const p=PEND[k];const s=TK[k];if(p.saved&&s&&s.at>=p.at)delete PEND[k]}
  store.set('jv-pend',PEND);
}
function on(k){const p=PEND[k],s=TK[k];if(p&&(!s||p.at>=s.at))return p.done;return !!(s&&s.done)}
function tick(k,o){ /* o: {tab:'Done'|'Ticks', a: card/kind, b: title/date, c: forDate/note} */
  const now=!on(k),at=bkkNow();
  const row=[at,o.a,k,o.b||'',now?'done':'undone',o.c||''];
  PEND[k]={done:now,at,saved:false,tab:o.tab,row};store.set('jv-pend',PEND);
  render();if(DEMO){toast(now?'Ticked (demo, not saved)':'Unticked (demo)');return now}
  send(k);toast(now?'Ticked':'Tick removed');return now;
}
async function send(k){
  const p=PEND[k];if(!p||p.saved||DEMO)return;
  try{const r=await fetch(CFG.u,{method:'POST',body:JSON.stringify({k:CFG.k,a:'tick',tab:p.tab,row:p.row})});const j=await r.json().catch(()=>({ok:true}));
    if(j.ok===false)throw new Error(j.error);if(PEND[k]===p){p.saved=true;store.set('jv-pend',PEND)}}
  catch(e){toast('Saved on this phone. It sends when you are online.')}
}
function flushTicks(){for(const k in PEND)if(!PEND[k].saved)send(k)}
setInterval(flushTicks,60000);

/* ---------- helpers for content ---------- */
const TODAY=()=>key(new Date());
const dayNo=()=>Math.floor(new Date(TODAY()+'T12:00:00Z').getTime()/864e5);
const C=()=>(D&&D.content)||{};
const tkBtn=(k,label)=>'<button type="button" class="tk" data-tk="'+esc(k)+'" aria-pressed="'+on(k)+'" aria-label="'+esc((on(k)?'Mark not done: ':'Mark done: ')+label)+'"><i>✓</i></button>';
function row(o){ /* {k, tick:{...}, time, title, meta, act:{label,href|do,pri}} */
  const isOn=o.k?on(o.k):false;
  return '<li class="row'+(isOn?' on':'')+'">'+(o.k?tkBtn(o.k,o.title):'')+(o.time!=null?'<span class="time">'+esc(o.time)+'</span>':'')
   +'<div class="rb"><span class="rt">'+esc(o.title)+'</span>'+(o.meta?'<span class="rm">'+o.meta+'</span>':'')+'</div>'
   +(o.act?(o.act.href?'<a class="ra'+(o.act.pri?' pri':'')+'" href="'+esc(o.act.href)+'" target="_blank" rel="noopener">'+esc(o.act.label)+'</a>':'<button type="button" class="ra'+(o.act.pri?' pri':'')+'" data-do="'+esc(o.act.do)+'">'+esc(o.act.label)+'</button>'):'')+'</li>';
}
const TKMETA={};
function reg(k,o){TKMETA[k]=o;return k}

/* ---------- calendar ---------- */
function calToday(){const T=TODAY();return (D&&D.cal||[]).filter(e=>e.allDay?e.start===T:key(new Date(e.start))===T).sort((a,b)=>(a.allDay?'0':a.start).localeCompare(b.allDay?'0':b.start))}
function liveLoops(){return objs(D&&D.brain).filter(o=>o.Section==='OPEN LOOP'&&!/\bclosed\b/i.test(o.Item)&&!/^\s*closed\b/i.test(o.Detail)).reverse()}

/* ---------- TODAY ---------- */
let SHOWLOOPS=false;
function vToday(){
  const T=TODAY(),n=new Date(),hr=n.getHours();
  $('#hTitle').textContent=(hr<12?'Good morning':hr<18?'Good afternoon':'Good evening')+', Jay';
  const cal=calToday().map(e=>{const k=reg(T+'|c'+e.id,{tab:'Done',a:'Today',b:e.title,c:T});const s=new Date(e.start),past=!e.allDay&&e.end&&new Date(e.end)<n;
    return row({k,time:e.allDay?'All day':fmtT(s),title:e.title,meta:[e.where&&!/^https:/.test(e.where)?esc(e.where.split(',')[0]):'',past?'done':''].filter(Boolean).join(' · '),act:e.join&&!past?{label:'Join',href:e.join,pri:true}:null})});
  const c=C(),rt=[];
  if(c.MOVES)rt.push(row({k:reg('knee|'+T,{tab:'Ticks',a:'knee',b:T}),title:'Knee routine',meta:"Today's 3 moves, about 5 min",act:{label:'Start',do:'knee'}}));
  if(c.SOI)rt.push(row({k:reg('day-'+T+'|soi',{tab:'Ticks',a:'learn',b:T}),title:'SoiTalk lesson',meta:'Under 10 min',act:{label:'Open',href:c.SOI}}));
  if(c.DANCE)rt.push(row({k:reg('day-'+T+'|dance',{tab:'Ticks',a:'learn',b:T}),title:'Dance practice',meta:'20 min with videos',act:{label:'Start',do:'dance'}}));
  const spr=(c.SPR||[]).find(s=>s.d===T);
  if(spr)rt.push(row({k:reg('spr-'+T,{tab:'Ticks',a:'learn',b:T}),title:'Learning: '+spr.f,meta:esc(spr.i.length+(spr.i.length===1?' item':' items')),act:{label:'See',do:'go:learn'}}));
  const loops=liveLoops(),ls=SHOWLOOPS?loops:loops.slice(0,5);
  const lp=ls.map(o=>row({k:reg('o'+o.Item,{tab:'Done',a:'Needs you',b:o.Item}),title:o.Item,meta:esc(String(o.Detail||'').slice(0,140)),act:urlIn(o.Detail)?{label:'Open',href:urlIn(o.Detail)}:null}));
  const all=[...calToday().map(e=>T+'|c'+e.id),...(c.MOVES?['knee|'+T]:[]),...(c.SOI?['day-'+T+'|soi']:[]),...(c.DANCE?['day-'+T+'|dance']:[]),...(spr?['spr-'+T]:[])];
  const dn=all.filter(on).length;
  const sp=D&&D.outreach;
  const tips=objs(D&&D.brain).filter(o=>o.Section==='SUGGESTION').map(o=>({t:o.Item,d:o.Detail,at:o.Date})).concat(objs(D&&D.feed).filter(o=>o.Kind==='tip').map(o=>({t:o.Title,d:o.Detail,at:o['Time (Bangkok)']}))).sort((a,b)=>String(b.at).localeCompare(String(a.at)));
  const feedT=objs(D&&D.feed).filter(o=>String(o['Time (Bangkok)']).startsWith(T)&&o.Kind!=='tip');
  $('#v-today').innerHTML=
   '<div class="card"><h2>Today <small>'+dn+' of '+all.length+' done</small></h2>'
   +'<h3 class="muted small" style="margin:0 0 2px">Calendar</h3><ul class="list">'+(cal.join('')||'<li class="empty">Nothing on your calendar today.</li>')+'</ul>'
   +'<h3 class="muted small" style="margin:12px 0 2px">Daily</h3><ul class="list">'+(rt.join('')||'<li class="empty">Loading…</li>')+'</ul></div>'
   +'<div class="card"><h2>Needs you <small>'+loops.length+' open</small></h2><ul class="list">'+(lp.join('')||'<li class="empty">Nothing needs you.</li>')+'</ul>'+(loops.length>5?'<button type="button" class="more-btn" data-do="loops">'+(SHOWLOOPS?'Show fewer':'Show all '+loops.length)+'</button>':'')+'</div>'
   +(sp?'<div class="card hero"><h2>Outreach today <small>Stay Paying</small></h2>'+bar('Emails',sp.em,30)+bar('LinkedIn',sp.li,10)+'</div>':'')
   +(tips[0]?'<div class="card"><h2>Tip of the day</h2><p><b>'+esc(tips[0].t)+'</b></p><p class="small muted">'+esc(tips[0].d)+'</p></div>':'')
   +(feedT.length?'<div class="card"><h2>What Jarvis did today <small>'+feedT.length+'</small></h2>'+feedT.slice(0,8).map(o=>'<details class="x"><summary>'+esc(o.Title)+'</summary><div class="in"><p>'+esc(o.Detail)+'</p>'+(urlIn(o.Link)?'<p class="links">'+link(urlIn(o.Link),'Open')+'</p>':'')+'</div></details>').join('')+'</div>':'');
}
const bar=(l,v,t)=>'<div class="bar'+(v>=t?' ok':'')+'"><span>'+esc(l)+'</span><span class="tr"><i style="width:'+Math.min(100,Math.round((+v||0)/t*100))+'%"></i></span><b>'+(+v||0)+' / '+t+'</b></div>';

/* ---------- LEARNING ---------- */
function stepCard(title,steps,prefix,sub){
  const done=s=>on(prefix+s.id);const ns=steps.find(s=>!done(s)),dc=steps.filter(done).length;
  steps.forEach(s=>reg(prefix+s.id,{tab:'Ticks',a:'learn',b:TODAY(),c:s.t}));
  return '<div class="card"><h2>'+esc(title)+' <small>'+dc+' of '+steps.length+'</small></h2>'+(sub?'<p class="small muted">'+esc(sub)+'</p>':'')
   +(ns?'<p><b>Next: '+esc(ns.t)+'</b></p><p class="small">'+esc(ns.d)+'</p>'+links(ns.l)+'<div class="btns"><button type="button" class="btn pri" data-tk="'+esc(prefix+ns.id)+'">Step done</button></div>':'<p>Every step is done.</p>')
   +'<details class="x"><summary>All steps</summary><div class="in"><ul class="list">'+steps.map(s=>row({k:prefix+s.id,title:s.t,meta:esc(s.d.slice(0,120))+(s.d.length>120?'…':'')})).join('')+'</ul></div></details></div>';
}
const links=l=>l&&l.length?'<p class="links">'+l.map(([t,u])=>link(u,t)).join('')+'</p>':'';
function vLearn(){
  const c=C(),T=TODAY();if(!c.DANCE){$('#v-learn').innerHTML='<div class="card"><p class="muted">Loading your learning plan…</p></div>';return}
  const [A,B]=c.DPAIRS[dayNo()%3].map(k=>c.DANCE[k]);
  const spr=c.SPR||[],sd=spr.find(s=>s.d===T);
  let h='<div class="card hero"><h2>Today <small>'+['soi','build','dance'].filter(f=>on('day-'+T+'|'+f)).length+' of 3</small></h2><ul class="list">'
   +row({k:reg('day-'+T+'|soi',{tab:'Ticks',a:'learn',b:T}),title:'SoiTalk lesson',meta:'Under 10 min',act:{label:'Open',href:c.SOI}})
   +row({k:reg('day-'+T+'|build',{tab:'Ticks',a:'learn',b:T}),title:'Build SoiTalk, 30 min',meta:esc((c.BSTEPS.find(s=>!on('step-'+s.id))||{t:'All steps done'}).t),act:{label:'Timer',do:'build'}})
   +row({k:reg('day-'+T+'|dance',{tab:'Ticks',a:'learn',b:T}),title:'Dance practice, 20 min',meta:esc(A.name+' + '+B.name),act:{label:'Start',do:'dance',pri:true}})
   +'</ul></div>';
  if(spr.length){
    spr.forEach(s=>reg('spr-'+s.d,{tab:'Ticks',a:'learn',b:s.d,c:s.f}));
    const dc=spr.filter(s=>on('spr-'+s.d)).length,lbl=s=>dayLbl(pd(s.d));
    const items=s=>'<ul class="cues">'+s.i.map(([t,l])=>'<li>'+esc(t)+links(l)+'</li>').join('')+'</ul>';
    h+='<div class="card"><h2>Skills sprint <small>'+dc+' of '+spr.length+' days</small></h2>'
     +(sd?'<p><b>'+esc(lbl(sd)+': '+sd.f)+'</b></p>'+items(sd)+'<div class="btns"><button type="button" class="btn '+(on('spr-'+T)?'done':'pri')+'" data-tk="spr-'+T+'">'+(on('spr-'+T)?'✓ Day done':'Day done')+'</button></div>'
       :T<spr[0].d?'<p>Starts '+esc(lbl(spr[0])+': '+spr[0].f)+'</p>'+items(spr[0]):'<p>The sprint ended on '+esc(lbl(spr[spr.length-1]))+'.</p>')
     +'<details class="x"><summary>All days</summary><div class="in"><ul class="list">'+spr.map(s=>row({k:'spr-'+s.d,title:lbl(s)+': '+s.f})).join('')+'</ul></div></details></div>';
  }
  if(c.SFSTEPS)h+=stepCard('Salesforce reporting',c.SFSTEPS,'sf-');
  if(c.RSTEPS)h+=stepCard('Retention skills, 6 weeks',c.RSTEPS,'ret-');
  if(c.BSTEPS)h+=stepCard('SoiTalk build steps',c.BSTEPS,'step-');
  h+='<div class="card"><h2>Dance moves <small>4 moves</small></h2><div class="moves" id="dMoves"></div><h3 class="small muted" style="margin:14px 0 4px">Follow-along videos</h3><ul class="list">'
   +c.FOLLOW.map((f,i)=>row({title:f.n,meta:esc(f.by),act:{label:'Watch',do:'vid:f'+i}})).join('')+'</ul></div>';
  $('#v-learn').innerHTML=h;
  const host=$('#dMoves');['bounce','runman','kick','glide'].forEach(k=>{const m=c.DANCE[k];if(!m)return;const a=document.createElement('article');a.className='mv';
    a.innerHTML='<div class="st"></div><div><div class="mv-n">'+esc(m.name)+'</div><span class="mv-d">'+(k==='bounce'?'Warm-up and cool-down':'In the daily rotation')+'</span><ol class="cues small">'+m.cues.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ol>'+(m.src?'<div class="btns"><button type="button" class="btn" data-do="vid:d'+k+'">'+(/youtu/.test(m.src[1])?'Watch the video':'Watch the reel')+'</button></div>':'')+'</div>';
    host.appendChild(a);JarvisEngine.addStage(a.querySelector('.st'),m,{tapPause:true})});
}

/* ---------- HEALTH ---------- */
function vHealth(){
  const c=C(),T=TODAY();
  const num=x=>{const n=parseFloat(String(x??'').replace(/[^0-9.\-]/g,''));return isNaN(n)?NaN:n};
  const H=objs(D&&D.health).filter(o=>/^\d{4}-\d{2}-\d{2}$/.test(String(o.Date).trim())).sort((a,b)=>String(a.Date).localeCompare(String(b.Date)));
  const last=H[H.length-1],wk=H.slice(-7);
  const fmt=(x,d)=>isNaN(x)?'':(d?x.toFixed(d):Math.round(x).toLocaleString('en-US'));
  const M=[['Steps','Steps',0,'steps'],['Sleep hrs','Sleep',1,'hours'],['Resting HR','Resting HR',0,'bpm'],['HRV ms','HRV',0,'ms'],['Exercise min','Exercise',0,'min'],['Active cal','Active',0,'cal'],['VO2 max','VO2 max',1,'ml/kg/min']];
  let tiles='';
  if(last)tiles=M.map(([k,l,d,u])=>{const v=num(last[k]);if(isNaN(v))return '';const a=wk.map(o=>num(o[k])).filter(x=>!isNaN(x));return '<div class="tile"><div class="k">'+esc(l)+'</div><div class="v">'+esc(fmt(v,d))+'</div><div class="n">'+esc(u+(a.length>1?' · '+a.length+'-day avg '+fmt(a.reduce((x,y)=>x+y,0)/a.length,d):''))+'</div></div>'}).join('');
  let h='<div class="card"><h2>Apple Watch <small>'+(last?esc(dayLbl(pd(last.Date))):'')+'</small></h2>'+(tiles?'<div class="tiles">'+tiles+'</div>':'<p class="muted">No numbers yet. Your iPhone sends them each night at 11:30 PM.</p>')
   +(last&&isNaN(num(last['Sleep hrs']))?'<p class="small muted" style="margin-top:8px">No sleep for this night. Sleep shows only when the Watch is worn to bed.</p>':'')+'</div>';
  if(c.MOVES){
    const today3=c.ROT[dayNo()%3].map(id=>c.MOVES.find(m=>m.id===id)).filter(Boolean);
    const kk=reg('knee|'+T,{tab:'Ticks',a:'knee',b:T});
    const last7=[];for(let i=6;i>=0;i--){const d=new Date();d.setDate(d.getDate()-i);last7.push(d)}
    h+='<div class="card"><h2>Knee routine <small>'+esc(Math.round(planKnee(today3).reduce((s,x)=>s+x.secs,0)/60))+' min</small></h2>'
     +'<p class="small muted">Last 7 days: '+last7.map(d=>(on('knee|'+key(d))?'●':'○')).join(' ')+'</p>'
     +'<div class="moves" id="kMoves"></div><div class="btns"><button type="button" class="btn pri" data-do="knee">Start today\'s 3</button><button type="button" class="btn '+(on(kk)?'done':'')+'" data-tk="'+kk+'">'+(on(kk)?'✓ Done today':'Mark done')+'</button></div>'
     +'<details class="x" id="kAllD"><summary>All '+c.MOVES.length+' moves</summary><div class="in"><div class="moves" id="kAll"></div><div class="btns"><button type="button" class="btn" data-do="kneeall">Start all '+c.MOVES.length+'</button></div></div></details></div>';
    const sk=reg('stim|'+T,{tab:'Ticks',a:'stim',b:T}),sday=[1,3,5].includes(new Date().getDay());
    h+='<div class="card"><h2>Stimulator <small>Mon, Wed, Fri</small></h2><p class="small">'+(sday?'Today is a stimulator day.':'Not a stimulator day. Next one is '+esc(nextStim())+'.')+'</p><div class="btns"><button type="button" class="btn '+(on(sk)?'done':'')+'" data-tk="'+sk+'">'+(on(sk)?'✓ Session done':'Session done')+'</button></div></div>';
    $('#v-health').innerHTML=h;
    today3.forEach(m=>moveCard(m,$('#kMoves')));
    $('#kAllD').addEventListener('toggle',e=>{const host=$('#kAll');if(e.target.open&&!host.childElementCount)c.MOVES.forEach(m=>moveCard(m,host))});
  } else $('#v-health').innerHTML=h;
}
function nextStim(){const d=new Date();for(let i=1;i<8;i++){d.setDate(d.getDate()+1);if([1,3,5].includes(d.getDay()))return WD[d.getDay()]}return ''}
function moveCard(m,host){const a=document.createElement('article');a.className='mv';
  a.innerHTML='<div class="st"></div><div><div class="mv-n">'+esc(m.name)+'</div><span class="mv-d">'+esc(m.dose||'')+'</span><details class="x"><summary class="small">How to do it</summary><div class="in small"><ol class="cues">'+(m.how||[]).map(x=>'<li>'+esc(x)+'</li>').join('')+'</ol>'+(m.easier?'<p>Easier: '+esc(m.easier)+'</p>':'')+(m.harder?'<p>Harder: '+esc(m.harder)+'</p>':'')+(m.why?'<p>Why: '+esc(m.why)+'</p>':'')+'</div></details>'+(m.src?'<div class="btns"><button type="button" class="btn" data-do="vid:k'+esc(m.id)+'">'+(/youtu/.test(m.src[1])?'Watch the video':'Watch the reel')+'</button></div>':'')+'</div>';
  host.appendChild(a);JarvisEngine.addStage(a.querySelector('.st'),m,{tapPause:true})}

/* ---------- WORK ---------- */
const IV=/interview|screen|offer|assessment|video/i,DEAD=/reject|declin|closed|withdrawn|no response/i;
let SHOWJOBS=false;
function vWork(){
  const J=objs(D&&D.jobs).filter(o=>o.Company),n=new Date();
  const iv=J.filter(o=>IV.test(o.Status)&&!DEAD.test(o.Status));
  const live=J.filter(o=>!DEAD.test(o.Status)&&!IV.test(o.Status)).sort((a,b)=>String(b['Date Applied']).localeCompare(String(a['Date Applied'])));
  const wk=J.filter(o=>{const d=pd(o['Date Applied']);return d&&(n-d)<7*864e5}).length,rej=J.filter(o=>/reject/i.test(o.Status)).length;
  const jr=o=>row({title:o.Company,meta:esc([o.Position,o.Status,o['Date Applied']?'applied '+o['Date Applied']:''].filter(Boolean).join(' · ')),act:urlIn(o['Source / Job Posting Link'])?{label:'Posting',href:urlIn(o['Source / Job Posting Link'])}:null});
  const s=D&&D.score||[],tot=s.find(r=>/^Total/.test(r[0]||''))||[],pay=s.find(r=>r[0]==='Paying clients')||[];
  const spT=(()=>{const o=[];for(const r of (D&&D.sptoday||[]).slice(2)){if(/^(done today|coming up|today's outreach)/i.test(String(r[0]||'')))break;if(r[0]&&r[0]!==r[1])o.push(r)}return o})();const sp=D&&D.outreach;
  $('#v-work').innerHTML=
   '<div class="card"><h2>Job search</h2><div class="stats"><div class="stat"><b>'+J.length+'</b><span>applications</span></div><div class="stat"><b>'+wk+'</b><span>applied this week</span></div><div class="stat"><b>'+iv.length+'</b><span>at interview stage</span></div><div class="stat"><b>'+rej+'</b><span>rejections</span></div></div></div>'
   +'<div class="card"><h2>Interviews <small>'+iv.length+'</small></h2><ul class="list">'+(iv.map(jr).join('')||'<li class="empty">Nothing at interview stage right now.</li>')+'</ul></div>'
   +'<div class="card"><h2>Waiting to hear <small>'+live.length+'</small></h2><ul class="list">'+(live.slice(0,SHOWJOBS?999:6).map(jr).join('')||'<li class="empty">No live applications.</li>')+'</ul>'+(live.length>6?'<button type="button" class="more-btn" data-do="jobs">'+(SHOWJOBS?'Show fewer':'Show all '+live.length)+'</button>':'')+'</div>'
   +'<div class="card"><h2>Stay Paying</h2>'+(sp?bar('Emails',sp.em,30)+bar('LinkedIn',sp.li,10):'')
   +'<div class="stats" style="margin-top:12px"><div class="stat"><b>'+esc(tot[3]||'–')+'</b><span>outreaches</span></div><div class="stat"><b>'+esc(tot[5]||'–')+'</b><span>replies</span></div><div class="stat"><b>'+esc(tot[6]||'–')+'</b><span>calls booked</span></div><div class="stat"><b>'+esc((pay[2]||'0')+' of '+(pay[1]||'1'))+'</b><span>paying clients</span></div></div>'
   +(spT.length?'<h3 class="small muted" style="margin:14px 0 2px">Today\'s list</h3><ul class="list">'+spT.map(r=>row({title:r[1]||r[0],meta:esc([r[0],r[5]?'by '+r[5]:''].filter(Boolean).join(' · ')),act:(urlIn(r[2])||urlIn(r[3])||urlIn(r[4]))?{label:'Open',href:urlIn(r[2])||urlIn(r[3])||urlIn(r[4])}:null})).join('')+'</ul>':'')+'</div>';
}

/* ---------- MORE ---------- */
let LIBQ='';
function vMore(){
  const n=new Date(),T=TODAY(),end=key(new Date(n.getTime()+14*864e5));
  const ev=[];for(const o of objs(D&&D.local))if(o.Date>=T&&o.Date<=end)ev.push({d:o.Date,t:o.Title,w:[o.Start,o.Where].filter(Boolean).join(' · '),u:o.Link});
  for(const o of objs(D&&D.big))if((o.End||o.Start)>=T&&o.Start<=end)ev.push({d:o.Start,t:o.Title,w:o.Where||'',u:o.Link});
  ev.sort((a,b)=>a.d.localeCompare(b.d));
  const libs=objs(D&&D.brain).filter(o=>o.Section==='LINK'&&(!LIBQ||(o.Item+' '+o.Detail).toLowerCase().includes(LIBQ)));
  const feed=objs(D&&D.feed).sort((a,b)=>String(b['Time (Bangkok)']).localeCompare(String(a['Time (Bangkok)']))).slice(0,15);
  $('#v-more').innerHTML=
   '<div class="card"><h2>Events, next 2 weeks <small>'+ev.length+'</small></h2><ul class="list">'+(ev.slice(0,25).map(e=>row({time:dayLbl(pd(e.d)),title:e.t,meta:esc(e.w),act:safeUrl(urlIn(e.u))?{label:'Page',href:urlIn(e.u)}:null})).join('')||'<li class="empty">No events in the next 2 weeks.</li>')+'</ul></div>'
   +'<div class="card"><h2>Library</h2><input type="search" id="libQ" placeholder="Search links" value="'+esc(LIBQ)+'" style="width:100%;min-height:44px;border:1px solid var(--line);border-radius:12px;padding:0 12px;background:var(--card2);font-size:16px"><ul class="list">'+(libs.slice(0,40).map(o=>row({title:o.Item,meta:esc(String(o.Detail).slice(0,120)),act:urlIn(o.Detail)?{label:'Open',href:urlIn(o.Detail)}:null})).join('')||'<li class="empty">No links.</li>')+'</ul></div>'
   +'<div class="card"><h2>Jarvis notes</h2>'+(feed.map(o=>'<details class="x"><summary>'+esc(o.Title)+' <span class="pill">'+esc(o.Tab)+'</span></summary><div class="in"><p>'+esc(o.Detail)+'</p><p class="small muted">'+esc(o['Time (Bangkok)'])+'</p>'+(urlIn(o.Link)?'<p class="links">'+link(urlIn(o.Link),'Open')+'</p>':'')+'</div></details>').join('')||'<p class="empty">Nothing yet.</p>')+'</div>'
   +'<div class="card setup"><h2>About this app</h2>'
   +(DEMO?'<p class="small">This is a demo with made-up data. To connect your own data, paste your data link and key.</p><label class="small">Data link<input id="cfgU" inputmode="url" placeholder="https://script.google.com/macros/s/…/exec"></label><label class="small">Key<input id="cfgK" autocomplete="off"></label><button type="button" class="btn pri" data-do="savecfg">Connect</button>'
       :'<p class="small">Connected to your Jarvis sheets. '+(D&&D.at?'Data from '+esc(D.at)+' Bangkok.':'')+(ERR?' Last update failed: '+esc(ERR)+'.':'')+'</p><div class="btns"><button type="button" class="btn" data-do="forget">Disconnect this phone</button></div>')
   +'<p class="links small"><a href="case-study.html" target="_top">How this app was built</a></p></div>';
  $('#libQ').addEventListener('input',e=>{LIBQ=e.target.value.trim().toLowerCase();const p=e.target.selectionStart;vMore();const q=$('#libQ');q.focus();try{q.setSelectionRange(p,p)}catch(x){}});
}

/* ---------- views ---------- */
const V={today:vToday,learn:vLearn,health:vHealth,work:vWork,more:vMore};
let CUR=store.get('jv-tab','today');if(!V[CUR])CUR='today';
function render(){
  $('#hDate').textContent=dayLbl(new Date());
  $('#demoBar').hidden=!DEMO;
  for(const s of document.querySelectorAll('.view'))s.hidden=s.dataset.v!==CUR;
  for(const b of document.querySelectorAll('#tabs button'))b.toggleAttribute('aria-current',b.dataset.v===CUR),b.dataset.v===CUR&&b.setAttribute('aria-current','page');
  if(!D){$('#v-'+CUR).innerHTML='<div class="card"><p class="muted">'+(ERR?'Could not load your data: '+esc(ERR)+'. Tap the button at the top right to try again.':'Loading…')+'</p></div>';return}
  const keepY=window.scrollY;try{V[CUR]()}catch(e){console.error(e);$('#v-'+CUR).innerHTML='<div class="card"><p>Something went wrong showing this tab.</p></div>'}window.scrollTo(0,keepY);
}
$('#tabs').addEventListener('click',e=>{const b=e.target.closest('button[data-v]');if(!b)return;if(CUR===b.dataset.v){window.scrollTo({top:0,behavior:'smooth'});return}CUR=b.dataset.v;store.set('jv-tab',CUR);window.scrollTo(0,0);render()});

document.addEventListener('click',e=>{
  const t=e.target.closest('[data-tk]');
  if(t){e.preventDefault();const k=t.dataset.tk,m=TKMETA[k]||{tab:'Ticks',a:'learn',b:TODAY()};tick(k,m);return}
  const d=e.target.closest('[data-do]');if(!d)return;const a=d.dataset.do;
  if(a==='loops'){SHOWLOOPS=!SHOWLOOPS;render()}
  else if(a==='jobs'){SHOWJOBS=!SHOWJOBS;render()}
  else if(a.startsWith('go:')){CUR=a.slice(3);store.set('jv-tab',CUR);window.scrollTo(0,0);render()}
  else if(a==='knee'){const c=C();openPlayer('Knee routine',planKnee(c.ROT[dayNo()%3].map(id=>c.MOVES.find(m=>m.id===id)).filter(Boolean)),'knee|'+TODAY())}
  else if(a==='kneeall'){openPlayer('All knee moves',planKnee(C().MOVES),'knee|'+TODAY())}
  else if(a==='dance'){openPlayer('Dance practice',planDance(),'day-'+TODAY()+'|dance')}
  else if(a==='build'){openPlayer('Build SoiTalk',[{name:(C().BSTEPS.find(s=>!on('step-'+s.id))||{t:'Build time'}).t,side:'30 minutes',secs:1800,cues:['Work on the step above.','When the timer ends, today is ticked.']}],'day-'+TODAY()+'|build')}
  else if(a.startsWith('vid:')){const id=a.slice(4),c=C();let v=null;
    if(id[0]==='f'){const f=c.FOLLOW[+id.slice(1)];v=f&&[f.n,f.u]}else if(id[0]==='d'){const m=c.DANCE[id.slice(1)];v=m&&m.src&&[m.name,m.src[1]]}else if(id[0]==='k'){const m=c.MOVES.find(x=>x.id===id.slice(1));v=m&&m.src&&[m.name,m.src[1]]}
    if(v)openVideo(v[0],v[1])}
  else if(a==='savecfg'){const u=$('#cfgU').value.trim(),k=$('#cfgK').value.trim();if(!okUrl(u)||!k){toast('Check the link: it should end in /exec');return}location.hash='u='+encodeURIComponent(u)+'&k='+encodeURIComponent(k);location.reload()}
  else if(a==='forget'){try{localStorage.removeItem('jv-cfg');localStorage.removeItem('jv-data')}catch(x){}location.hash='';location.reload()}
});

/* ---------- video sheet ---------- */
function embedUrl(u){
  let m=String(u).match(/instagram\.com\/(p|reel|reels|tv)\/([A-Za-z0-9_-]+)/);if(m)return {kind:'ig',src:'https://www.instagram.com/'+(m[1]==='reels'?'reel':m[1])+'/'+m[2]+'/embed/'};
  m=String(u).match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/);if(m)return {kind:'yt',src:'https://www.youtube-nocookie.com/embed/'+m[1]+'?playsinline=1&rel=0&modestbranding=1'};
  return null}
function videoHtml(u){const e=embedUrl(u);if(!e)return '<p class="links">'+link(u,'Open the video')+'</p>';
  return '<div class="vid '+e.kind+'"><iframe src="'+esc(e.src)+'" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen loading="lazy" referrerpolicy="strict-origin-when-cross-origin" title="Video"></iframe></div><p class="links small">'+link(u,e.kind==='ig'?'Open in Instagram if it does not play':'Open in YouTube')+'</p>'}
const sheet=$('#sheet');
function openSheet(title,html){$('#shT').textContent=title;$('#shB').innerHTML=html;if(!sheet.open)sheet.showModal()}
function openVideo(t,u){openSheet(t,videoHtml(u))}
$('#shX').addEventListener('click',()=>sheet.close());
sheet.addEventListener('click',e=>{if(e.target===sheet)sheet.close()});
sheet.addEventListener('close',()=>{stopPlayer();$('#shB').innerHTML=''});

/* ---------- guided player (knee, dance, build timer) ---------- */
function planKnee(list){const P=[];list.forEach(m=>{P.push({move:m,name:m.name,side:'Get ready: '+(m.dose||''),secs:8,cues:m.how||[]});
  if(m.sides==='LR'){P.push({move:m,name:m.name,side:m.top?'Left leg on top':'Left leg',secs:m.secs,cues:m.how||[],work:1});P.push({move:m,name:'Switch sides',side:m.top?'Right leg on top':'Right leg',secs:5,cues:[]});P.push({move:m,name:m.name,side:m.top?'Right leg on top':'Right leg',secs:m.secs,cues:m.how||[],work:1})}
  else P.push({move:m,name:m.name,side:'Both legs',secs:m.secs,cues:m.how||[],work:1})});return P}
function planDance(){const c=C(),[A,B]=c.DPAIRS[dayNo()%3].map(k=>c.DANCE[k]),F=c.FOLLOW[dayNo()%4],bn=c.DANCE.bounce,P=[];
  P.push({move:bn,name:'Warm-up bounce',side:'2 minutes',secs:120,cues:bn.cues});
  for(const m of [A,B]){P.push({move:m,name:'Watch: '+m.name,side:'Watch the video 2 or 3 times',secs:60,cues:[],video:m.src&&m.src[1]});
    for(let i=0;i<4;i++){P.push({move:m,name:m.name,side:'Round '+(i+1)+' of 4',secs:45,cues:m.cues});P.push({move:m,name:'Rest',side:'Shake out the legs',secs:15,cues:['Next round starts with a beep.']})}}
  for(let i=0;i<4;i++){P.push({move:A,alt:B,name:'Combo: '+A.name+' + '+B.name,side:'Round '+(i+1)+' of 4, switch every 8 counts',secs:45,cues:['8 counts of '+A.name.toLowerCase()+', then 8 counts of '+B.name.toLowerCase()+'.']});P.push({move:A,name:'Rest',side:'Shake out the legs',secs:15,cues:[]})}
  P.push({move:bn,name:'Follow along: '+F.n,side:'3 minutes',secs:180,cues:['Play the video and copy it.'],video:F.u});
  P.push({move:bn,name:'Cool down',side:'1 minute',secs:60,cues:['Walk in place and slow your breathing.']});return P}
const PL={plan:[],i:0,rem:0,run:false,iv:null,last:0,tk:'',stage:null,actx:null,wake:null};
function openPlayer(title,plan,tk){
  stopPlayer();PL.plan=plan;PL.i=0;PL.rem=plan[0].secs*1000;PL.tk=tk;PL.fin=false;
  openSheet(title,'<div id="pStage" class="big-stage"></div><p class="small muted" id="pStep" style="margin:6px 0 0"></p><h3 id="pName" style="font-size:22px;margin:2px 0"></h3><p id="pSide" class="muted"></p><div id="pVid"></div><div class="timer"><b id="pTime">0:00</b></div><div class="prog"><i id="pBar" style="width:0"></i></div><p class="small muted" id="pLeft"></p><div class="btns"><button type="button" class="btn" id="pBack">Back</button><button type="button" class="btn pri" id="pGo" style="flex:1">Start</button><button type="button" class="btn" id="pSkip">Next</button></div><ol class="cues" id="pCues"></ol>');
  const m0=plan.find(s=>s.move);if(m0)PL.stage=JarvisEngine.addStage($('#pStage'),m0.move);else $('#pStage').hidden=true;
  $('#pGo').addEventListener('click',()=>{audio();if(PL.fin){PL.fin=false;go(0)}if(PL.run)pause();else start()});
  $('#pBack').addEventListener('click',()=>go(PL.rem<PL.plan[PL.i].secs*1000-2000?PL.i:PL.i-1));
  $('#pSkip').addEventListener('click',()=>{if(PL.i>=PL.plan.length-1)finish();else go(PL.i+1)});
  show();
}
const mmss=ms=>{const s=Math.max(0,Math.ceil(ms/1000));return Math.floor(s/60)+':'+pad(s%60)};
const TOT=()=>PL.plan.reduce((s,x)=>s+x.secs,0)*1000;
function show(){const s=PL.plan[PL.i];if(!s||!$('#pName'))return;
  $('#pStep').textContent='Step '+(PL.i+1)+' of '+PL.plan.length;$('#pName').textContent=s.name;$('#pSide').textContent=s.side||'';
  $('#pCues').innerHTML=(s.cues||[]).map(c=>'<li>'+esc(c)+'</li>').join('');
  const v=$('#pVid');if(v.dataset.u!==(s.video||'')){v.dataset.u=s.video||'';v.innerHTML=s.video?videoHtml(s.video):''}
  if(PL.stage&&s.move){const m=s.alt&&Math.floor((s.secs*1000-PL.rem)/4000)%2?s.alt:s.move;PL.stage.setMove(m,s.side&&s.side.length<24?s.side:(m.sides==='B'?'Both legs':''))}
  $('#pTime').textContent=mmss(PL.rem);const done=PL.plan.slice(0,PL.i).reduce((a,x)=>a+x.secs*1000,0)+(s.secs*1000-PL.rem);
  $('#pBar').style.width=(100*done/TOT()).toFixed(1)+'%';$('#pLeft').textContent=mmss(TOT()-done)+' left';}
function go(i){PL.i=Math.max(0,Math.min(i,PL.plan.length-1));PL.rem=PL.plan[PL.i].secs*1000;show()}
function start(){PL.run=true;PL.last=Date.now();PL.iv=setInterval(tickP,250);$('#pGo').textContent='Pause';wakeOn()}
function pause(){PL.run=false;clearInterval(PL.iv);PL.iv=null;const g=$('#pGo');if(g)g.textContent=PL.fin?'Start again':'Resume';wakeOff()}
function stopPlayer(){if(PL.run)pause();PL.stage=null}
function tickP(){const n=Date.now(),b4=Math.ceil(PL.rem/1000);PL.rem-=n-PL.last;PL.last=n;const af=Math.ceil(PL.rem/1000);
  if(PL.rem<=0){if(PL.i>=PL.plan.length-1){finish();return}beep(880,.25);PL.i++;PL.rem=PL.plan[PL.i].secs*1000}else if(af<b4&&af>0&&af<=3)beep(660,.12);show()}
function finish(){PL.fin=true;PL.rem=0;pause();show();beep(880,.25);setTimeout(()=>beep(1175,.35),260);if(PL.tk&&!on(PL.tk)){tick(PL.tk,TKMETA[PL.tk]||{tab:'Ticks',a:PL.tk.split('|')[0].replace(/^day-.*/,'learn'),b:TODAY()})}toast('Done and ticked')}
function audio(){try{if(!PL.actx){const A=window.AudioContext||window.webkitAudioContext;if(A)PL.actx=new A()}if(PL.actx&&PL.actx.state==='suspended')PL.actx.resume()}catch(e){}}
function beep(f,d){const a=PL.actx;if(!a)return;try{const o=a.createOscillator(),g=a.createGain();o.frequency.value=f;o.connect(g);g.connect(a.destination);const t=a.currentTime;g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.25,t+.01);g.gain.exponentialRampToValueAtTime(.0001,t+d);o.start(t);o.stop(t+d+.02)}catch(e){}}
async function wakeOn(){try{if('wakeLock' in navigator&&!PL.wake)PL.wake=await navigator.wakeLock.request('screen')}catch(e){}}
function wakeOff(){try{if(PL.wake){PL.wake.release();PL.wake=null}}catch(e){}}

/* ---------- start ---------- */
if(!DEMO){const c=store.get('jv-data',null);if(c&&c.ok){D=c;buildTicks()}}
render();load.last=Date.now();load();flushTicks();
}
