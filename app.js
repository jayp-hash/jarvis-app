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
function toast(m,undo){const t=$('#toast');t.innerHTML='<span>'+esc(m)+'</span>'+(undo?'<button type="button" class="undo">Undo</button>':'');t.classList.add('on');if(undo)t.querySelector('.undo').onclick=()=>{t.classList.remove('on');undo()};clearTimeout(toast.t);toast.t=setTimeout(()=>t.classList.remove('on'),undo?5000:2200)}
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
    buildTicks();setSync('Updated '+fmtT(new Date()));render();
  }catch(e){ERR=String(e.message||e);setSync('Could not update',true);if(!D)render()}
  LOADING=false;
}
let SYNC='';function setSync(t,bad){SYNC=t;const b=$('#syncBtn');b.classList.toggle('err',!!bad);b.classList.toggle('spin',t==='Updating…');b.setAttribute('aria-label','Refresh data. '+t)}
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
  buildPicks();
  for(const k in PEND){const p=PEND[k];const s=TK[k];if(p.saved&&s&&s.at>=p.at)delete PEND[k]}
  store.set('jv-pend',PEND);
}
function on(k){const p=PEND[k],s=TK[k];if(p&&(!s||p.at>=s.at))return p.done;return !!(s&&s.done)}
function tick(k,o){ /* o: {tab:'Done'|'Ticks', a: card/kind, b: title/date, c: forDate/note} */
  const now=!on(k),at=bkkNow();
  const row=[at,o.a,k,o.b||'',now?'done':'undone',o.c||''];
  PEND[k]={done:now,at,saved:false,tab:o.tab,row};store.set('jv-pend',PEND);
  render();const un=now?()=>tick(k,o):null;if(DEMO){toast(now?'Ticked (demo, not saved)':'Unticked (demo)',un);return now}
  send(k);toast(now?'Ticked':'Tick removed',un);return now;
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
const TKMETA={};
function reg(k,o){TKMETA[k]=o;return k}
const PLAY='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>';
const tkBtn=(k,label)=>'<button type="button" class="tk'+(on(k)?' on':'')+'" data-tk="'+esc(k)+'" aria-pressed="'+on(k)+'" aria-label="'+esc((on(k)?'Mark not done: ':'Mark done: ')+label)+'"><i>✓</i></button>';
function act(a){if(!a)return '';if(a.href&&!safeUrl(a.href))return '';const c='pl'+(a.pri?' pri':'');
  return a.href?'<a class="'+c+'" href="'+esc(a.href)+'" target="_blank" rel="noopener"><span>'+esc(a.label)+'</span></a>':'<button type="button" class="'+c+'" data-do="'+esc(a.do)+'"><span>'+esc(a.label)+'</span></button>'}
/* one row: {k (tick key), done (show as done without a tick), lead (html), title, meta (html), act, go:{href|do} makes the whole row tappable} */
function row(o){
  const isOn=o.k?on(o.k):!!o.done;
  const lead=o.lead!=null?o.lead:(o.k?tkBtn(o.k,o.title):(o.done?'<span class="tk on" aria-hidden="true"><i>✓</i></span>':''));
  const body='<div class="rb"><span class="rt">'+esc(o.title)+'</span>'+(o.meta?'<span class="rm">'+o.meta+'</span>':'')+'</div>';
  if(o.go){const inner=lead+body+'<span class="chev" aria-hidden="true">›</span>';
    return '<li>'+(o.go.href?'<a class="row" href="'+esc(o.go.href)+'" target="_blank" rel="noopener">'+inner+'</a>':'<button type="button" class="row" data-do="'+esc(o.go.do)+'">'+inner+'</button>')+'</li>'}
  return '<li><div class="row'+(isOn?' on':'')+'">'+lead+body+act(o.act)+'</div></li>';
}
const list=(rows,empty)=>'<ul class="list">'+(rows.join('')||'<li class="empty">'+esc(empty||'Nothing here.')+'</li>')+'</ul>';
const sec=(t,extra)=>'<h2 class="sec">'+esc(t)+(extra||'')+'</h2>';
const cnt=n=>n?'<span class="cnt">'+n+'</span>':'';
function ring(p,size,stroke,label,onHero){const r=(size-stroke)/2,c=2*Math.PI*r,d=c*Math.max(0,Math.min(1,p));
  const bg=onHero?'rgba(255,255,255,.3)':'var(--card2)',fg=onHero?'currentColor':'var(--ok)';
  return '<span class="ring" style="width:'+size+'px;height:'+size+'px"><svg width="'+size+'" height="'+size+'" viewBox="0 0 '+size+' '+size+'" aria-hidden="true"><circle cx="'+size/2+'" cy="'+size/2+'" r="'+r+'" fill="none" stroke="'+bg+'" stroke-width="'+stroke+'"/>'+(p>0?'<circle cx="'+size/2+'" cy="'+size/2+'" r="'+r+'" fill="none" stroke="'+fg+'" stroke-width="'+stroke+'" stroke-linecap="round" stroke-dasharray="'+d.toFixed(1)+' '+c.toFixed(1)+'" transform="rotate(-90 '+size/2+' '+size/2+')"/>':'')+'</svg><b>'+esc(label)+'</b></span>'}
const bar=(l,v,t)=>'<div><div class="bl"><span>'+esc(l)+'</span><b>'+(+v||0)+'/'+t+'</b></div><div class="tr"><i style="width:'+Math.min(100,Math.round((+v||0)/t*100))+'%"></i></div></div>';
const dtile=d=>'<span class="dtile" aria-hidden="true"><span>'+WD[d.getDay()].toUpperCase()+'</span><b>'+d.getDate()+'</b></span>';
const links=l=>l&&l.length?'<p class="links">'+l.map(([t,u])=>link(u,t)).join('')+'</p>':'';
const num=x=>{const n=parseFloat(String(x??'').replace(/[^0-9.\-]/g,''));return isNaN(n)?NaN:n};
const fmtN=(x,d)=>isNaN(x)?'':(d?x.toFixed(d):Math.round(x).toLocaleString('en-US'));
const clean=t=>String(t||'').replace(/^\s*\d{1,2} \w{3}\s+[\d:\-–apm ]*(Bangkok)?\s*:\s*/i,'').replace(/^[A-Z][A-Z ]{2,}:\s*/,'').replace(/(^|\s)'|'(\s|$)/g,'$1$2').replace(/\(?[^()]*trig_[A-Za-z0-9]+[^()]*\)?/g,'').replace(/\btrig_[A-Za-z0-9]+/g,'').replace(/https:\/\/\S+/g,'').replace(/\s+/g,' ').replace(/\s+([,.;:])/g,'$1').replace(/[;,:\s]+$/,'').trim();
const short=(t,n)=>{t=String(t||'').trim();if(t.length<=n)return t;const c=t.slice(0,n);const i=Math.max(c.lastIndexOf(' '),n-12);return c.slice(0,i).replace(/[,;:\s]+$/,'')+'…'};
const firstS=t=>{const m=clean(t).match(/^(.+?)[.;!?](\s|$)/);return m?m[1]:clean(t)};
const splitT=t=>{t=clean(t);const m=t.match(/^(.+?)\s*(?:\s:\s|\s-\s|\()(.+)$/);return m?[m[1].replace(/[\s:]+$/,'').trim(),m[2].replace(/^[\s:(]+|[)\s]+$/g,'').replace(/\)\s*:?\s*/,' · ').trim()]:[t,'']};
const noPar=t=>String(t||'').replace(/\s*\([^)]*\)/g,'').replace(/\s+/g,' ').trim();
const place=w=>{w=String(w||'');if(/^https:/.test(w))return '';return w.split(/[,(]/)[0].trim()};
function healthRows(){return objs(D&&D.health).filter(o=>/^\d{4}-\d{2}-\d{2}$/.test(String(o.Date).trim())).sort((a,b)=>String(a.Date).localeCompare(String(b.Date)))}
function relDay(ds){const t=TODAY();if(ds===t)return 'Today';const y=new Date();y.setDate(y.getDate()-1);if(ds===key(y))return 'Yesterday';const d=pd(ds);return d?dayLbl(d):ds}

/* ---------- calendar and loops ---------- */
const evStart=e=>e.allDay?pd(e.start):new Date(e.start);
function calToday(){const T=TODAY();return (D&&D.cal||[]).filter(e=>e.allDay?e.start===T:key(new Date(e.start))===T).sort((a,b)=>(a.allDay?'0':a.start).localeCompare(b.allDay?'0':b.start))}
function liveLoops(){return objs(D&&D.brain).filter(o=>o.Section==='OPEN LOOP'&&!/\bclosed\b/i.test(o.Item)&&!/^\s*closed\b/i.test(o.Detail)).reverse()}
function loopKey(o){return reg('o'+o.Item,{tab:'Done',a:'Needs you',b:o.Item})}
function openLoops(){return liveLoops().filter(o=>!on('o'+o.Item))}
function spToday(){const o=[];for(const r of (D&&D.sptoday||[]).slice(2)){if(/^(done today|coming up|today's outreach)/i.test(String(r[0]||'')))break;if(r[0]&&r[0]!==r[1])o.push(r)}return o}
const IV=/interview|screen|offer|assessment|video/i,DEAD=/reject|declin|closed|withdrawn|no response/i;
function jobs(){const J=objs(D&&D.jobs).filter(o=>o.Company);return {J,iv:J.filter(o=>IV.test(o.Status)&&!DEAD.test(o.Status)),
  live:J.filter(o=>!DEAD.test(o.Status)&&!IV.test(o.Status)).sort((a,b)=>String(b['Date Applied']).localeCompare(String(a['Date Applied']))),
  dead:J.filter(o=>DEAD.test(o.Status)).sort((a,b)=>String(b['Date Applied']).localeCompare(String(a['Date Applied'])))}}
const spKey=r=>reg('sp-'+TODAY()+'|'+String(r[1]||r[0]).slice(0,60),{tab:'Ticks',a:'sp',b:TODAY(),c:r[1]||r[0]});

/* ---------- TODAY ---------- */
let SHOWLOOPS=false,SHOWDONE=false,SHOWLDONE=false,SHOWSPDONE=false;
function dailyItems(){
  const c=C(),T=TODAY(),it=[];
  if(c.MOVES)it.push({k:reg('knee|'+T,{tab:'Ticks',a:'knee',b:T}),title:'Knee routine',meta:'3 moves · about 5 min',act:{label:'Start',do:'knee'}});
  if(c.DANCE)it.push({k:reg('day-'+T+'|dance',{tab:'Ticks',a:'learn',b:T}),title:'Dance practice',meta:'20 min · guided',act:{label:'Start',do:'dance'}});
  if(c.SOI)it.push({k:reg('day-'+T+'|soi',{tab:'Ticks',a:'learn',b:T}),title:'SoiTalk lesson',meta:'Under 10 min',act:{label:'Open',href:c.SOI}});
  const spr=(c.SPR||[]).find(s=>s.d===T),si=(c.SPR||[]).indexOf(spr);
  if(spr)it.push({k:reg('spr-'+T,{tab:'Ticks',a:'learn',b:T,c:spr.f}),title:spr.f,meta:'Skills sprint · day '+(si+1)+' of '+c.SPR.length,act:{label:'Open',do:'go:learn:skills'}});
  return it;
}
function vToday(){
  const T=TODAY(),n=new Date(),hr=+bkkNow().slice(11,13);
  $('#hTitle').textContent=(hr<12?'Good morning':hr<18?'Good afternoon':'Good evening')+', Jay';$('#hTitle').classList.add('sm');
  const H=healthRows(),last=H[H.length-1];const st=last?num(last.Steps):NaN;
  const sc=$('#stepsChip');if(!isNaN(st)){sc.hidden=false;sc.className='stepsline';const rd=relDay(last.Date);sc.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12h4l3-7 4 14 3-7h4"/></svg>'+esc(fmtN(st))+' steps '+esc(rd==='Today'?'today':rd==='Yesterday'?'yesterday':rd)+'<span aria-hidden="true"> ›</span>';sc.setAttribute('aria-label',fmtN(st)+' steps '+relDay(last.Date).toLowerCase()+', open Health')}else sc.hidden=true;
  const daily=dailyItems();
  const pastEv=calToday().filter(e=>!e.allDay&&e.end&&new Date(e.end)<n).map(e=>({k:reg(T+'|c'+e.id,{tab:'Done',a:'Today',b:e.title,c:T}),title:e.title,meta:esc(fmtT(new Date(e.start))),past:true}));
  const all=[...daily,...pastEv],isDone=i=>on(i.k)||i.past,dn=daily.filter(i=>on(i.k)).length;
  const soon=(D&&D.cal||[]).filter(e=>{const s=evStart(e);if(!s)return false;return e.allDay?e.start>=T:new Date(e.end||e.start)>=n}).sort((a,b)=>evStart(a)-evStart(b));
  const ev0=soon.find(e=>!e.allDay&&new Date(e.start)-n<60*60000);
  let next=daily.find(i=>!on(i.k)),hero;
  if(ev0){next=null;const s=new Date(ev0.start);hero={k:'NEXT UP · '+(s<n?'now':fmtT(s)),t:clean(ev0.title),m:esc(place(ev0.where)||'Calendar'),a:safeUrl(ev0.join)?{label:'Join',href:ev0.join}:null}}
  else if(next)hero={k:'NEXT UP',t:next.title,m:esc(next.meta),a:next.act};
  const heroH='<section class="hero"><div class="ringw">'+ring(daily.length?dn/daily.length:1,72,8,dn+'/'+daily.length,true)+'<small>done</small></div><div style="flex:1;min-width:0"><div class="k">'+esc(hero?hero.k:'ALL DONE')+'</div><div class="t">'+esc(hero?hero.t:'Nothing left today')+'</div><div class="m">'+(hero?hero.m:'Everything on today\'s list is ticked.')+'</div></div>'
    +(hero&&hero.a?(hero.a.href?'<a class="go" href="'+esc(hero.a.href)+'" target="_blank" rel="noopener">'+esc(hero.a.label)+'</a>':'<button type="button" class="go" data-do="'+esc(hero.a.do)+'">'+esc(hero.a.label)+'</button>'):'')+'</section>';
  const up=soon.filter(e=>e!==ev0).slice(0,2).map(e=>{const s=evStart(e);return row({lead:dtile(s),title:clean(e.title),meta:esc([e.allDay?'All day':fmtT(s),place(e.where)].filter(Boolean).join(' · ')),act:e.join&&!e.allDay&&s-n<15*60000?{label:'Join',href:e.join,pri:true}:null})});
  const tips=objs(D&&D.brain).filter(o=>o.Section==='SUGGESTION').map(o=>({t:o.Item,d:o.Detail,at:o.Date})).concat(objs(D&&D.feed).filter(o=>o.Kind==='tip').map(o=>({t:o.Title,d:o.Detail,at:o['Time (Bangkok)']}))).sort((a,b)=>String(b.at).localeCompare(String(a.at)));
  const loops=openLoops(),ls=SHOWLOOPS?loops:loops.slice(0,3),loopsDone=liveLoops().filter(o=>on('o'+o.Item));
  const lp=ls.map(o=>{const m=short(firstS(o.Detail),80);return row({k:loopKey(o),title:clean(o.Item),meta:m&&m.toLowerCase()!==clean(o.Item).toLowerCase()?esc(m):'',act:urlIn(o.Detail)?{label:'Open',href:urlIn(o.Detail)}:null})});
  const open=all.filter(i=>!isDone(i)),done=all.filter(isDone);
  const doneBox=(n,key,shown,rowsH)=>n?(shown?list(rowsH):'')+'<button type="button" class="more" data-do="'+key+'" style="color:var(--muted)"><span style="display:flex;align-items:center;gap:10px"><span class="tk on" style="margin:0 -10px" aria-hidden="true"><i>✓</i></span>'+n+' done</span><span aria-hidden="true">'+(shown?'Hide':'›')+'</span></button>':'';
  const sp=D&&D.outreach;
  const pt=pTop(),ptOn=pt&&pNext(pt)<=key(new Date(Date.now()+7*864e5));
  $('#v-today').innerHTML=heroH
   +(tips[0]?'<button type="button" class="tip" data-do="tip"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/></svg><span style="flex:1;min-width:0"><b>Tip:</b> '+esc(tips[0].t)+'</span><span class="chev" aria-hidden="true">›</span></button>':'')
   +sec('Your list')+'<div class="card">'+list(open.map(row),done.length?'':'Nothing else today.')+doneBox(done.length,'showdone',SHOWDONE,done.map(i=>row(Object.assign({},i,i.past?{k:null,done:true,act:null}:{act:null}))))+'</div>'
   +sec('Needs you',cnt(loops.length))+'<div class="card">'+list(lp,loopsDone.length?'':'Nothing needs you.')+(loops.length>3?'<button type="button" class="more" data-do="loops">'+(SHOWLOOPS?'Show fewer':'See all '+loops.length)+'<span aria-hidden="true">›</span></button>':'')
     +doneBox(loopsDone.length,'showldone',SHOWLDONE,loopsDone.map(o=>row({k:loopKey(o),title:clean(o.Item)})))+'</div>'
   +(up.length?sec('Coming up')+'<div class="card">'+list(up)+'</div>':'')
   +(ptOn?sec('In Bangkok this week')+'<div class="card">'+list([pRow(pt,true)])+'</div>':'')
   +(sp?sec('Outreach today')+'<div class="card"><div class="bars">'+bar('Emails',sp.em,30)+bar('LinkedIn notes',sp.li,10)+'</div></div>':'');
}

/* ---------- LEARNING ---------- */
let LSEG=store.get('jv-lseg','dance');
const segc=(cur,opts,act)=>'<div class="segc" role="tablist">'+opts.map(([v,l,n])=>'<button type="button" role="tab" aria-selected="'+(cur===v)+'" data-do="'+act+':'+v+'">'+esc(l)+(n?'<span class="cnt">'+n+'</span>':'')+'</button>').join('')+'</div>';
function stepsSheet(title,steps,prefix){return ()=>{steps.forEach(s=>reg(prefix+s.id,{tab:'Ticks',a:'learn',b:TODAY(),c:s.t}));
  return list(steps.map(s=>row({k:prefix+s.id,title:s.t,meta:esc(s.d)+(s.l&&s.l.length?' '+s.l.map(([t,u])=>link(u,t)).join(' · '):'')})))}}
function vLearn(){
  const c=C(),T=TODAY();if(!c.DANCE){$('#v-learn').innerHTML='<div class="card pad"><p class="muted">Loading your learning plan…</p></div>';return}
  let h=segc(LSEG,[['dance','Dance'],['skills','Skills'],['soi','SoiTalk']],'lseg');
  if(LSEG==='dance'){
    const [A,B]=c.DPAIRS[dayNo()%3].map(k=>c.DANCE[k]),dk='day-'+T+'|dance';reg(dk,{tab:'Ticks',a:'learn',b:T});
    h+='<div class="vcard"><button type="button" class="vhero" data-do="dance" aria-label="Start dance practice: '+esc(A.name+' and '+B.name)+', 20 minutes"><div class="stage" id="dHero"></div><span class="vplay">'+PLAY+'</span></button>'
     +'<div class="vinfo"><div style="flex:1;min-width:0"><div class="k">TODAY</div><div class="t">'+esc(A.name+' + '+B.name)+'</div><div class="m">20 min · guided with timer</div></div>'+(on(dk)?'<span class="badge-ok">✓ Done</span>':'')+'</div></div>'
     +sec("This week's moves")+'<div class="mtiles" id="dTiles"></div>'
     +sec('More videos')+'<div class="card">'+list(c.FOLLOW.map((f,i)=>row({title:f.n,meta:esc(f.by==='search'?'YouTube search':f.by),go:{do:'vid:f'+i}})))+'</div>';
    $('#v-learn').innerHTML=h;
    JarvisEngine.addStage($('#dHero'),A);
    const host=$('#dTiles');['runman','kick','glide','bounce'].forEach(k=>{const m=c.DANCE[k];if(!m)return;const b=document.createElement('button');b.type='button';b.className='mtile';b.dataset.do='dmove:'+k;b.setAttribute('aria-label',m.name+(k==='bounce'?', warm-up':'')+': how to');
      b.innerHTML='<div class="stage"></div><b>'+esc(m.name+(k==='bounce'?' (warm-up)':''))+'</b><span class="pb" aria-hidden="true">'+PLAY+'</span>';host.appendChild(b);JarvisEngine.addStage(b.querySelector('.stage'),m)});
    return;
  }
  if(LSEG==='skills'){
    const spr=c.SPR||[],sd=spr.find(s=>s.d===T),si=spr.indexOf(sd);
    if(spr.length){
      spr.forEach(s=>reg('spr-'+s.d,{tab:'Ticks',a:'learn',b:s.d,c:s.f}));
      const nxt=spr.find(s=>s.d>T);
      h+='<div class="card pad" style="border-radius:20px">'
       +(sd?'<div style="display:flex;justify-content:space-between;gap:8px"><span class="kl">Skills sprint · day '+(si+1)+' of '+spr.length+'</span><span class="small muted">'+esc(dayLbl(pd(sd.d)))+'</span></div><div class="t" style="font:700 22px Inter Tight,Inter,sans-serif;margin:4px 0 6px">'+esc(sd.f)+'</div>'
          +list(sd.i.map(([t,l])=>row({title:t,act:l&&l[0]?{label:'Open',href:l[0][1]}:null})))+list([row({k:'spr-'+T,title:'Day done',meta:'Tick when today\'s sprint work is finished'})])
         :(spr[0]&&T<spr[0].d?'<span class="kl">Skills sprint</span><p style="margin-top:6px">Starts '+esc(dayLbl(pd(spr[0].d))+' with '+spr[0].f)+'.</p>':'<span class="kl">Skills sprint</span><p style="margin-top:6px">The sprint ended on '+esc(dayLbl(pd(spr[spr.length-1].d)))+'.</p>'))
       +'</div>';
      if(sd&&nxt)h+='<p class="note" style="margin-top:-4px">Next: '+esc(dayLbl(pd(nxt.d))+', '+nxt.f)+'</p>';
    }
    const tr=[];
    if(spr.length)tr.push({title:'Sprint days',steps:spr.map(s=>({id:s.d,t:dayLbl(pd(s.d))+': '+s.f,d:'',l:[]})),p:'spr-',unit:'days'});
    if(c.SFSTEPS)tr.push({title:'Salesforce reporting',steps:c.SFSTEPS,p:'sf-',unit:'steps'});
    if(c.RSTEPS)tr.push({title:'Retention skills',steps:c.RSTEPS,p:'ret-',unit:'steps'});
    h+=sec('Tracks')+'<div class="card">'+list(tr.map((t,i)=>{const dc=t.steps.filter(s=>on(t.p+s.id)).length,ns=t.steps.find(s=>!on(t.p+s.id));SHEETS['tr'+i]=[t.title,stepsSheet(t.title,t.steps,t.p)];
      return row({title:t.title,meta:esc(dc+' of '+t.steps.length+' '+t.unit+(ns&&t.p!=='spr-'?' · Next: '+ns.t:'')),go:{do:'sheet:tr'+i}})}))+'</div>';
    $('#v-learn').innerHTML=h;return;
  }
  const bs=c.BSTEPS||[],ns=bs.find(s=>!on('step-'+s.id)),bdc=bs.filter(s=>on('step-'+s.id)).length;
  bs.forEach(s=>reg('step-'+s.id,{tab:'Ticks',a:'learn',b:T,c:s.t}));SHEETS.bsteps=['SoiTalk build steps',stepsSheet('SoiTalk build steps',bs,'step-')];
  h+=sec('Today')+'<div class="card">'+list([
     row({k:reg('day-'+T+'|soi',{tab:'Ticks',a:'learn',b:T}),title:"Today's lesson",meta:'Under 10 min',act:c.SOI?{label:'Open',href:c.SOI}:null}),
     row({k:reg('day-'+T+'|build',{tab:'Ticks',a:'learn',b:T}),title:'Build session',meta:'30 min timer',act:{label:'Start',do:'build'}})])+'</div>'
   +sec('Next build step',' <span class="r">'+bdc+' of '+bs.length+'</span>')+'<div class="card">'
   +(ns?list([row({k:'step-'+ns.id,title:ns.t,meta:esc(ns.d)})])+(ns.l&&ns.l.length?links(ns.l):''):'<p class="empty">Every build step is done.</p>')
   +'<button type="button" class="more" data-do="sheet:bsteps">All '+bs.length+' steps<span aria-hidden="true">›</span></button></div>';
  $('#v-learn').innerHTML=h;
}

/* ---------- HEALTH ---------- */
function vHealth(){
  const c=C(),T=TODAY(),H=healthRows(),last=H[H.length-1],wk=H.slice(-7);
  let h='';
  if(last){
    const st=num(last.Steps),prev=H.filter(o=>!isNaN(num(o.Steps))).slice(-8,-1).map(o=>num(o.Steps)).filter(x=>!isNaN(x)),avg=prev.length?prev.reduce((a,b)=>a+b,0)/prev.length:NaN;
    const sw=H.filter(o=>!isNaN(num(o.Steps))).slice(-7),vals=sw.map(o=>num(o.Steps)),mx=Math.max(1,...vals);
    h+='<div class="card pad" style="border-radius:20px;margin-top:8px"><div class="kl">Steps · '+esc(relDay(last.Date))+'</div><div class="big">'+esc(isNaN(st)?'–':fmtN(st))+'</div>'
     +(!isNaN(st)&&!isNaN(avg)?'<div class="'+(st>=avg?'up':'down')+'">'+(st>=avg?'↑ Above':'↓ Below')+' your 7-day average ('+esc(fmtN(avg))+')</div>':'')
     +(sw.length>=3?'<div class="sbars" role="img" aria-label="Steps for the last '+sw.length+' days">'+sw.map((o,i)=>{const v=vals[i],d=pd(o.Date);return '<div class="'+(i===sw.length-1?'now':'')+'"><div class="c"><i style="height:'+Math.max(4,Math.round(70*v/mx))+'px"></i></div><span>'+(d?WD[d.getDay()][0]:'')+'</span></div>'}).join('')+'</div>':'<p class="small muted" style="margin-top:8px">A 7-day chart fills in as your iPhone sends each night\'s numbers.</p>')+'</div>';
    const M=[['VO2 max','VO2 max',1,'ml/kg/min'],['Resting HR','Resting heart rate',0,'bpm'],['HRV ms','Heart rate variability',0,'ms'],['Exercise min','Exercise',0,'min'],['Sleep hrs','Sleep',1,'hours'],['Active cal','Active energy',0,'cal']];
    const tiles=M.map(([k,l,d,u])=>{const v=num(last[k]);if(isNaN(v))return '';const a=wk.map(o=>num(o[k])).filter(x=>!isNaN(x));
      return '<div class="tile"><div class="k">'+esc(l)+'</div><div class="v">'+esc(fmtN(v,d))+' <small>'+esc(u)+'</small></div><div class="n">'+(a.length>1?esc('7-day average '+fmtN(a.reduce((x,y)=>x+y,0)/a.length,d)):'&nbsp;')+'</div></div>'}).filter(Boolean).slice(0,4);
    if(tiles.length)h+='<div class="tiles">'+tiles.join('')+'</div>';
    
  } else h+='<div class="card pad" style="margin-top:8px"><p class="muted">No Apple Watch numbers yet. Your iPhone sends them each night at 11:30 PM.</p></div>';
  if(c.MOVES){
    const today3=c.ROT[dayNo()%3].map(id=>c.MOVES.find(m=>m.id===id)).filter(Boolean),kk=reg('knee|'+T,{tab:'Ticks',a:'knee',b:T});
    const days=[];for(let i=6;i>=0;i--){const d=new Date();d.setDate(d.getDate()-i);days.push(d)}
    const dc=days.filter(d=>on('knee|'+key(d))).length,mins=Math.round(planKnee(today3).reduce((s,x)=>s+x.secs,0)/60);
    SHEETS.kall=['All '+c.MOVES.length+' knee moves',()=>'<div class="mtiles t3" id="kAll"></div>'];
    h+=sec('Knee routine','<span class="r"><button type="button" class="lnk" data-do="sheet:kall">Move library ('+c.MOVES.length+') ›</button></span>')+'<div class="card pad">'
     +'<div style="font-size:14px;font-weight:700">'+dc+' of the last 7 days</div><div class="week">'+days.map((d,i)=>{const o=on('knee|'+key(d)),t=i===6;return '<span class="wd'+(o?' on':'')+(t?' today':'')+'" role="img" aria-label="'+esc(dayLbl(d)+(o?', done':t?', today, not done yet':', missed'))+'"><i>'+(o?'✓':'')+'</i>'+d.getDate()+'</span>'}).join('')+'</div>'
     +'<div class="mtiles t3" id="kMoves"></div>'
     +list([row({k:kk,title:"Today's "+today3.length+' moves',meta:'About '+mins+' min with timer · ticks itself at the end'})])
     +'<button type="button" class="btn" data-do="knee" style="margin-top:8px">'+PLAY+'Start, '+mins+' min with timer</button></div>';
    const sday=[1,3,5].includes(new Date().getDay());
    h+='<div class="card">'+list([sday?row({k:reg('stim|'+T,{tab:'Ticks',a:'stim',b:T}),title:'Knee stimulator',meta:'Mon, Wed, Fri · today is a session day'}):row({lead:'',title:'Knee stimulator',meta:'Mon, Wed, Fri · next session '+esc(nextStim())})])+'</div>';
    $('#v-health').innerHTML=h;
    today3.forEach(m=>moveTile(m,$('#kMoves'),'k'));
  } else $('#v-health').innerHTML=h;
}
function nextStim(){const d=new Date();for(let i=1;i<8;i++){d.setDate(d.getDate()+1);if([1,3,5].includes(d.getDay()))return WD[d.getDay()]}return ''}
function moveTile(m,host,kind){const b=document.createElement('button');b.type='button';b.className='mtile';b.dataset.do=(kind==='k'?'kmove:':'dmove:')+m.id;b.setAttribute('aria-label',m.name+': play and how to');
  b.innerHTML='<div class="stage"></div><b>'+esc(m.name)+'</b><span class="pb" aria-hidden="true">'+PLAY+'</span>';host.appendChild(b);JarvisEngine.addStage(b.querySelector('.stage'),m)}
function moveSheet(m){
  openSheet(m.name,(m.src?'<div style="margin-bottom:12px">'+videoHtml(m.src[1])+'</div>':'')+'<div class="big-stage" id="mvStage"></div>'+(m.dose?'<p class="muted" style="margin-top:6px">'+esc(m.dose)+'</p>':'')
    +'<ol class="cues">'+(m.how||m.cues||[]).map(x=>'<li>'+esc(x)+'</li>').join('')+'</ol>'
    +(m.easier?'<p class="small" style="margin-top:8px"><b>Easier:</b> '+esc(m.easier)+'</p>':'')+(m.harder?'<p class="small"><b>Harder:</b> '+esc(m.harder)+'</p>':'')+(m.why?'<p class="small muted">'+esc(m.why)+'</p>':''));
  JarvisEngine.addStage($('#mvStage'),m,{tapPause:true});
}

/* ---------- WORK ---------- */
let WSEG=store.get('jv-wseg','jobs');
function dueJobs(){const {J}=jobs(),T=TODAY(),wk=new Date();wk.setDate(wk.getDate()-7);const lo=key(wk);const lo2=(()=>{const d=new Date();d.setDate(d.getDate()-14);return key(d)})();return J.filter(o=>!DEAD.test(o.Status)&&o['Follow-up Date']&&o['Follow-up Date']<=T&&(!IV.test(o.Status)||o['Follow-up Date']>=lo2)).sort((a,b)=>String(a['Follow-up Date']).localeCompare(String(b['Follow-up Date'])))}
function workCounts(){const sp=spToday().filter(r=>!on(spKey(r)));return {jobs:dueJobs().filter(o=>IV.test(o.Status)).length,sp:sp.length}}
function vWork(){
  const {J,iv,live,dead}=jobs(),n=new Date(),wc=workCounts();
  const wk=J.filter(o=>{const d=pd(o['Date Applied']);return d&&(n-d)<7*864e5}).length;
  const dl=s=>{const d=pd(s);return d?dayLbl(d):s};
  const jr=o=>{const ap=o['Date Applied']?dl(o['Date Applied']):'',fu=o['Follow-up Date'],T=TODAY();const st=/^applied$/i.test(o.Status)?'Applied '+ap:[o.Status,ap?'applied '+ap:''].filter(Boolean).join(' · ');
    return row({title:short(noPar(o.Company)+', '+noPar(o.Position||''),80),meta:esc([st,fu&&!DEAD.test(o.Status)?(fu<=T?'follow-up due '+dl(fu):'follow up '+dl(fu)):''].filter(Boolean).join(' · ')),lead:'',act:urlIn(o['Source / Job Posting Link'])?{label:'Posting',href:urlIn(o['Source / Job Posting Link'])}:null})};
  let h=segc(WSEG,[['jobs','Jobs',wc.jobs],['sp','Stay Paying',wc.sp]],'wseg');
  if(WSEG==='jobs'){
    const ivs=iv.slice().sort((a,b)=>String(b['Date Applied']).localeCompare(String(a['Date Applied']))),due=dueJobs();SHEETS.ivall=['Interviews ('+iv.length+')',()=>list(ivs.map(jr))];SHEETS.live=['Waiting to hear ('+live.length+')',()=>list(live.map(jr))];SHEETS.dead=['Closed ('+dead.length+')',()=>list(dead.map(jr))];
    h+='<div class="tiles t3"><div class="tile"><div class="v" style="color:var(--accent)">'+wk+'</div><div class="k">applied this week</div></div><div class="tile"><div class="v">'+iv.length+'</div><div class="k">at interview stage</div></div><div class="tile"><div class="v">'+J.length+'</div><div class="k">applications in total</div></div></div>'
     +(due.length?(()=>{const di=due.filter(o=>IV.test(o.Status)),da=due.filter(o=>!IV.test(o.Status));SHEETS.due=['Follow-ups due ('+da.length+')',()=>list(da.map(jr))];return (di.length?sec('Interview follow-ups',cnt(di.length))+'<div class="card">'+list(di.map(jr))+'</div>':'')+(da.length?'<div class="card">'+list([row({title:'Application follow-ups due',meta:esc(da.length+' roles · oldest '+dl(da[0]['Follow-up Date'])),go:{do:'sheet:due'}})])+'</div>':'')})():'')+sec('Interviews')+'<div class="card">'+list(ivs.slice(0,3).map(jr),'Nothing at interview stage right now.')+(iv.length>3?'<button type="button" class="more" data-do="sheet:ivall">All '+iv.length+' interviews<span aria-hidden="true">›</span></button>':'')+'</div>'
     +sec('Latest applications')+'<div class="card">'+list(live.slice(0,3).map(jr),'No live applications.')+'</div>'
     +'<div class="card">'+list([row({title:'Waiting to hear',meta:esc(live.length+' applications'),go:{do:'sheet:live'}}),row({title:'Closed',meta:esc(dead.length+' rejections or closed roles'),go:{do:'sheet:dead'}})])+'</div>';
  } else {
    const s=D&&D.score||[],tot=s.find(r=>/^Total/.test(r[0]||''))||[],pay=s.find(r=>r[0]==='Paying clients')||[],sp=D&&D.outreach;
    const sent=num(tot[3]),rep=num(tot[5]),calls=num(tot[6]),pct=(a,b)=>!isNaN(a)&&b>0?(Math.round(1000*a/b)/10)+'%':'';
    const spT=spToday();
    h+=(sp?'<div class="card pad" style="border-radius:20px"><div class="kl">Outreach today</div><div class="bars" style="padding-bottom:0">'+bar('Emails',sp.em,30)+bar('LinkedIn notes',sp.li,10)+'</div></div>':'')
     +sec('Since you started')+'<div class="tiles">'
     +'<div class="tile"><div class="k">Sent</div><div class="v">'+esc(isNaN(sent)?'–':fmtN(sent))+'</div><div class="n">emails and notes</div></div>'
     +'<div class="tile"><div class="k">Replies</div><div class="v">'+esc(isNaN(rep)?'–':fmtN(rep))+'</div><div class="n">'+esc(pct(rep,sent)?pct(rep,sent)+' of sent':'')+'&nbsp;</div></div>'
     +'<div class="tile"><div class="k">Calls</div><div class="v">'+esc(isNaN(calls)?'–':fmtN(calls))+'</div><div class="n">'+esc(pct(calls,rep)?pct(calls,rep)+' of replies':'')+'&nbsp;</div></div>'
     +'<div class="tile"><div class="k">Paying clients</div><div class="v">'+esc(pay[2]||'0')+'</div><div class="n">'+esc(pay[1]?'goal '+pay[1]:'')+'&nbsp;</div></div></div>'
     +sec("Today's list",cnt(wc.sp))+'<div class="card">'+(()=>{const spR=r=>{const u=urlIn(r[2])||urlIn(r[3])||urlIn(r[4]);const ty=String(r[0]||'').replace(/^\s*\d+[.)]\s*/,'').toLowerCase(),dd=String(r[5]||'').trim();return row({k:spKey(r),title:short(clean(r[1]||r[0]),90),meta:esc([ty?ty.charAt(0).toUpperCase()+ty.slice(1):'',dd?(/^(mon|tue|wed|thu|fri|sat|sun|today|tomorrow|\d)/i.test(dd)?'by '+dd:dd):''].filter(Boolean).join(' · ')),act:u?{label:'Open',href:u}:null})};const op=spT.filter(r=>!on(spKey(r))),dn=spT.filter(r=>on(spKey(r)));return list(op.map(spR),dn.length?'':'Nothing on today\'s outreach list.')+(dn.length?(SHOWSPDONE?list(dn.map(spR)):'')+'<button type="button" class="more" data-do="showspdone" style="color:var(--muted)"><span style="display:flex;align-items:center;gap:10px"><span class="tk on" style="margin:0 -10px" aria-hidden="true"><i>✓</i></span>'+dn.length+' done</span><span aria-hidden="true">'+(SHOWSPDONE?'Hide':'›')+'</span></button>':'')})()+'</div>';
  }
  $('#v-work').innerHTML=h;
}

/* ---------- BANGKOK PICKS ----------
   The Picks tab arrives as extra columns beside the ticks (header starts at "ID"). Marks are saved as ticks of kind "pick". */
let PICKS=[],PM={},MSEG=store.get('jv-mseg','bkk'),PF='all',SHOWNO=false;
function buildPicks(){
  PICKS=[];PM={};const v=(D&&D.ticks)||[],h=v[0]||[],i0=h.findIndex(x=>String(x).trim()==='ID');
  for(const r of v.slice(1))if(r[1]==='pick'&&r[2]){const p=PM[r[2]],at=String(r[0]||'');if(!p||at>=p.at)PM[r[2]]={at,state:String(r[4]||'').trim().toLowerCase(),why:String(r[5]||'')}}
  if(i0<0)return;const H=h.slice(i0);
  for(const r of v.slice(1)){const o=Object.fromEntries(H.map((c,i)=>[c,String(r[i0+i]??'').trim()]));if(!o.ID)continue;
    o.kind=o.Kind.toLowerCase();o.type=o.Type.toLowerCase();o.on=(o.Dates.match(/\d{4}-\d{2}-\d{2}/g)||[]).sort();
    const m=o.Matches.match(/^\s*(book|goal)\s*:\s*(.+)$/i);o.book=m&&/book/i.test(m[1])?m[2].trim():'';o.goal=m&&!o.book?m[2].trim():(m?'':o.Matches);PICKS.push(o)}
}
const pmk=id=>{const k='pick|'+id,p=PEND[k],s=PM[k];return p&&(!s||p.at>=s.at)?{state:p.row[4],why:p.row[5]}:(s||{state:'',why:''})};
const pst=id=>{const s=pmk(id).state;return s==='interested'?'yes':s==='not for me'?'no':''};
/* hour of the last time written, so a pick stays up until it is over */
const pHr=(t,first)=>{const m=[...String(t||'').matchAll(/(\d{1,2})(?::\d{2})?\s*(am|pm)/gi)];if(!m.length)return first?0:24;const x=m[first?0:m.length-1];return (+x[1]%12)+(/pm/i.test(x[2])?12:0)};
const pNext=o=>{const T=TODAY(),H=+bkkNow().slice(11,13);return o.on.find(d=>d>T||(d===T&&pHr(o.Time)>=H))||''};
const pLive=o=>{if(o.kind==='dated')return !!pNext(o);if(o.kind!=='weekly')return false;const c=pd(o.Checked);return !!c&&(new Date()-c)<35*864e5&&(o.ID!=='va-hyrox'||!!pNext(o))};
const pSort=(a,b)=>{const k=o=>(pNext(o)||'9999')+pad(pHr(o.Time,true));return k(a).localeCompare(k(b))};
const pTop=()=>PICKS.filter(o=>(o.Top==='1'||pst(o.ID)==='yes')&&pLive(o)&&pNext(o)&&pst(o.ID)!=='no').sort(pSort)[0];
function markPick(id,state,why){
  const o=PICKS.find(x=>x.ID===id);if(!o)return;const old=pmk(id),k='pick|'+id,at=bkkNow();
  PEND[k]={done:state==='interested',at,saved:false,tab:'Ticks',row:[at,'pick',k,TODAY(),state,(why?why+' · ':'')+o.Title]};store.set('jv-pend',PEND);
  if(sheet.open)sheet.close();render();if(!DEMO)send(k);
  toast(state==='interested'?'Interested':state==='not for me'?'Hidden':'Mark removed',()=>markPick(id,old.state||'cleared',(old.why||'').split(' · ').slice(0,-1).join(' · ')));
}
const PSVG={book:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 19V5"/></svg>',goal:'<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/></svg>',heart:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20S4 15 4 9a4.3 4.3 0 0 1 8-2 4.3 4.3 0 0 1 8 2c0 6-8 11-8 11z"/></svg>'};
const pIc=o=>o.book?PSVG.book:PSVG.goal;
const dShort=s=>{const d=pd(s);return d?d.getDate()+' '+MON[d.getMonth()]:s};
const pSpan=o=>o.on.length>1&&o.kind==='dated'?dShort(o.on[0]).split(' ')[0]+(o.on[0].slice(0,7)===o.on[o.on.length-1].slice(0,7)?'':' '+dShort(o.on[0]).split(' ')[1])+' to '+dShort(o.on[o.on.length-1]):'';
const pWhen=o=>{const n=pNext(o);if(o.kind==='weekly')return o.Time;return [pSpan(o)||(n?WD[pd(n).getDay()]:''),o.Time.split(/ to /)[0]].filter(Boolean).join(pSpan(o)?', ':' ')};
const pTile=(o,dt)=>{if(o.kind==='weekly'&&!dt)return '<span class="dtile g" aria-hidden="true"><span>'+esc(o.Day||'WEEKLY')+'</span></span>';const d=pd(pNext(o)||o.on[0]);return '<span class="dtile" aria-hidden="true"><span>'+MON[d.getMonth()].toUpperCase()+'</span><b>'+d.getDate()+'</b></span>'};
const pRow=(o,dt)=>'<li><div class="pk"><button type="button" class="pko" data-do="pk:'+esc(o.ID)+'">'+pTile(o,dt===true)+'<span class="rb"><span class="rt">'+esc(o.Title)+'</span><span class="rm">'+esc([pWhen(o),place(o.Place),/^price not/i.test(o.Cost)?'':o.Cost].filter(Boolean).join(' · '))+'</span><span class="pw">'+pIc(o)+'<span>'+esc(o.book?'Like '+o.book:o.goal)+'</span></span>'+(o.Tag?'<span class="ptag">'+esc(o.Tag)+'</span>':'')+'</span></button>'
  +'<button type="button" class="pht" data-do="pheart:'+esc(o.ID)+'" aria-pressed="'+(pst(o.ID)==='yes')+'" aria-label="Interested: '+esc(o.Title)+'">'+PSVG.heart+'</button></div></li>';
const pHero=o=>'<button type="button" class="phero" data-do="pk:'+esc(o.ID)+'"><span class="k">Next good one for you</span><span class="t">'+esc(o.Title)+'</span><span class="m">'+esc([dayLbl(pd(pNext(o))),o.Time.split(/ to /)[0],place(o.Place)].filter(Boolean).join(' · '))+'</span><span class="w">'+esc(o.Why)+'</span></button>';
function pickSheet(id,ask){
  const o=PICKS.find(x=>x.ID===id);if(!o)return;const n=pNext(o),s=pst(id);
  const when=o.kind==='weekly'?[(o.Day==='SUN'?'Sundays, ':'')+o.Time,n?'Next: '+dayLbl(pd(n)):'']:[(pSpan(o)||(n?dayLbl(pd(n)):''))+(o.Time?', '+o.Time:'')];
  const L=[['When',when],['Where',[o.Place]],['Cost',[o.Cost]],['Join',[o.Join]],['Helps',[o.Helps]],['Know first',[o['Know first']],'pwarn'],['Checked',[o.Checked?dShort(o.Checked):'']]];
  openSheet(o.Title,'<div class="pbig">'+pIc(o)+'<div><b>'+esc(o.book?'From your books: '+o.book:o.goal)+'</b><br>'+esc(o.Why)+'</div></div><dl class="pdl">'+L.map(([a,b,c])=>[a,b.filter(Boolean),c]).filter(x=>x[1].length).map(([a,b,c])=>'<div class="'+(c||'')+'"><dt>'+a+'</dt><dd>'+b.map(esc).join('<br>')+'</dd></div>').join('')+'</dl>'
   +(ask?'<p class="pask">What put you off?</p><div class="prs">'+['Not my thing','Too far','Bad time','Costs too much'].map(y=>'<button type="button" data-do="pno:'+esc(id)+':'+y+'">'+y+'</button>').join('')+'</div>'
     :'<div class="pbt"><button type="button" class="btn sec2" data-do="pheart:'+esc(id)+'" aria-pressed="'+(s==='yes')+'">Interested</button><button type="button" class="btn sec2" data-do="pask:'+esc(id)+'">Not for me</button>'+(safeUrl(o.Link)?'<a class="btn wide" href="'+esc(o.Link)+'" target="_blank" rel="noopener">'+(/instagram\.com/.test(o.Link)?'Open Instagram':'Open the event page')+'</a>':'')+'</div>'));
  if(ask)$('.prs').scrollIntoView({block:'end'});
}
function vCity(evN){
  const live=PICKS.filter(pLive),no=live.filter(o=>pst(o.ID)==='no'),yes=live.filter(o=>pst(o.ID)==='yes'),T=TODAY(),lim=key(new Date(Date.now()+35*864e5));
  const vis=live.filter(o=>pst(o.ID)!=='no'&&(PF==='all'||(PF==='yes'?pst(o.ID)==='yes':o.type===PF)));
  const d=vis.filter(o=>o.kind==='dated').sort(pSort),w=vis.filter(o=>o.kind==='weekly').sort((a,b)=>(pst(b.ID)==='yes')-(pst(a.ID)==='yes')),top=pTop();
  const TY=[['all','All'],['business','Business'],['talk','Talks'],['training','Training'],['yes','Interested'+(yes.length?' '+yes.length:'')]];
  const books=[...new Set(PICKS.map(o=>o.book).filter(Boolean))].map(b=>({b,p:live.filter(o=>o.book===b&&pst(o.ID)!=='no').sort(pSort),w:PICKS.find(o=>o.book===b&&o.kind==='watch')})).filter(x=>x.p.length||x.w).sort((a,b)=>!!b.p.length-!!a.p.length);
  const mine=objs(D&&D.big).filter(o=>/^mine$/i.test(o.Type)&&!/done|deadline|cancel/i.test(o.Verdict)&&String(o.End||o.Start).slice(0,10)>=T&&String(o.Start).slice(0,10)<=lim).sort((a,b)=>String(a.Start).localeCompare(String(b.Start)));
  const empty=PF==='yes'?'Tap a heart to keep a pick here.':'Nothing here right now.';
  const chk=PICKS.map(o=>o.Checked).sort().pop();
  return (top?pHero(top):'')+'<div class="chips">'+TY.map(([v,l])=>'<button type="button" aria-pressed="'+(PF===v)+'" data-do="pf:'+v+'"><span>'+esc(l)+'</span></button>').join('')+'</div>'
   +sec('Coming up')+'<div class="card">'+list(d.map(pRow),empty)+'</div>'
   +(w.length||PF==='all'||PF==='training'?sec('Every week')+'<div class="card">'+list(w.map(pRow),empty)+'</div>':'')
   +(PF==='all'&&books.length?sec('From your books')+'<div class="card">'+list(books.map(x=>{const f=x.p[0];return f?row({lead:'',title:x.b,meta:esc([f.Title.split(/:| with /)[0],f.kind==='dated'&&pNext(f)?dShort(pNext(f)):''].filter(Boolean).join(', ')),go:{do:'pk:'+f.ID}}):row({lead:'',title:x.b,meta:esc('Looking for: '+x.w.Why.charAt(0)+x.w.Why.slice(1))})}))+'</div>':'')
   +(PF==='all'&&mine.length?sec('Already in your calendar')+'<div class="card">'+list(mine.map(o=>{const s=pd(o.Start);return '<li><div class="row"><span class="dtile g" aria-hidden="true"><span>'+MON[s.getMonth()].toUpperCase()+'</span><b>'+s.getDate()+'</b></span><div class="rb"><span class="rt">'+esc(clean(o.Title))+'</span><span class="rm">'+esc(place(o.Where))+'</span></div></div></li>'}))+'</div>':'')
   +(PF==='all'?'<div class="card">'+list([row({lead:'',title:'Everything else, next 2 weeks',meta:evN+' events, pickleball included',go:{do:'sheet:allev'}})])
     +(no.length?'<button type="button" class="more" data-do="phid" style="color:var(--muted)">'+no.length+' marked not for me<span>'+(SHOWNO?'Hide':'Show')+'</span></button>'+(SHOWNO?list(no.map(o=>row({lead:'',title:o.Title,meta:esc(pmk(o.ID).why.split(' · ').slice(0,-1).join(' · ')),act:{label:'Bring back',do:'pback:'+o.ID}}))):''):'')+'</div>':'')
   +(chk?'<p class="note">Last checked '+esc(dayLbl(pd(chk)))+'.</p>':'');
}

/* ---------- MORE ---------- */
let LIBQ='',EVF='all';
const LIC={sheet:'<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M4 10h16M4 15h16M10 4v16"/>',doc:'<path d="M6 3h9l4 4v14H6z"/><path d="M9 12h7M9 16h7M9 8h3"/>',page:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 9h18"/>'};
const licOf=(u,d)=>{const s=String(u||'')+' '+String(d||'');const k=/spreadsheets|\bsheet\b|tracker|workbook/i.test(s)?'sheet':/document|\bdoc\b|drive\.google/i.test(s)?'doc':'page';return '<span class="lic l-'+k+'" aria-hidden="true"><svg viewBox="0 0 24 24">'+LIC[k]+'</svg></span>'};
function vMore(){
  const n=new Date(),T=TODAY(),end=key(new Date(n.getTime()+14*864e5));
  const ev=[];for(const o of objs(D&&D.local))if(o.Date>=T&&o.Date<=end)ev.push({d:o.Date,s:o.Start||'',t:o.Title,ty:String(o.Type||'').toLowerCase(),w:[/^\d{1,2}:\d{2}$/.test(o.Start||'')?fmtT(new Date(o.Date+'T'+pad(o.Start.split(':')[0])+':'+o.Start.split(':')[1]+':00+07:00')):'',place(o.Where)].filter(Boolean).join(' · '),u:o.Link});
  for(const o of objs(D&&D.big))if((o.End||o.Start)>=T&&o.Start<=end&&!(PICKS.length&&/^mine$/i.test(o.Type)))ev.push({d:o.Start,s:'',t:o.Title,ty:String(o.Type||'').toLowerCase(),w:place(o.Where),u:o.Link});
  ev.sort((a,b)=>(a.d+pad(String(a.s).split(':')[0]||'99')+String(a.s).split(':')[1]).localeCompare(b.d+pad(String(b.s).split(':')[0]||'99')+String(b.s).split(':')[1]));
  const types=[...new Set(ev.map(e=>e.ty).filter(Boolean))].slice(0,4);if(EVF!=='all'&&!types.includes(EVF))EVF='all';
  const evs=ev.filter(e=>EVF==='all'||e.ty===EVF);
  SHEETS.allev=['Events, next 2 weeks ('+evs.length+')',()=>list(evs.map(evRow))];
  const libs=libsQ();
  const feed=objs(D&&D.feed).sort((a,b)=>String(b['Time (Bangkok)']).localeCompare(String(a['Time (Bangkok)']))).slice(0,15);
  SHEETS.notes=['Jarvis notes',()=>feed.length?list(feed.map((o,i)=>row({lead:'',title:o.Title,meta:esc([o.Tab,o['Time (Bangkok)']].filter(Boolean).join(' · '))+'<br>'+esc(o.Detail)+(urlIn(o.Link)?' '+link(urlIn(o.Link),'Open'):'')}))):'<p class="empty">Nothing yet.</p>'];
  const cap=s=>s.charAt(0).toUpperCase()+s.slice(1);
  const evCard=(types.length>1?'<div class="chips">'+[['all','All'],...types.map(t=>[t,cap(t)])].map(([v,l])=>'<button type="button" aria-pressed="'+(EVF===v)+'" data-do="evf:'+esc(v)+'"><span>'+esc(l)+'</span></button>').join('')+'</div>':'')
   +'<div class="card">'+list(evs.slice(0,4).map(evRow),'No events in the next 2 weeks.')+(evs.length>4?'<button type="button" class="more" data-do="sheet:allev">All '+evs.length+' events<span aria-hidden="true">›</span></button>':'')+'</div>';
  if(PICKS.length){EVF='all';SHEETS.allev=['Everything else, next 2 weeks',()=>list(ev.map(evRow))]}
  const segm=segc(MSEG,[['bkk','Bangkok'],['lib','Library'],['app','App']],'mseg');
  if(MSEG==='bkk'){$('#v-more').innerHTML=segm+(PICKS.length?vCity(ev.length):sec('Events, next 2 weeks')+evCard);return}
  if(MSEG==='lib'){$('#v-more').innerHTML=segm+sec('Library')+'<div class="card"><label class="search"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg><input type="search" id="libQ" aria-label="Search links" placeholder="Search links" value="'+esc(LIBQ)+'"></label>'
     +'<div id="libL">'+libList(libs)+'</div></div>';
    $('#libQ').addEventListener('input',e=>{LIBQ=e.target.value.trim().toLowerCase();$('#libL').innerHTML=libList(libsQ())});return}
  $('#v-more').innerHTML=segm+sec('App')+'<div class="card">'+list([
      row({title:'Jarvis notes',meta:'What ran overnight',go:{do:'sheet:notes'}}),
      row({title:'How this app was built',meta:'Case study page',go:{do:'case'}}),
      row({title:'Data sync',meta:esc(DEMO?'Demo data':(ERR?'Last update failed: '+ERR:(SYNC||'Connected'))),act:{label:'Refresh',do:'refresh'}})])+'</div>'
   +'<div class="card pad setup">'+(DEMO?'<p class="small">This is a demo with made-up data. To connect your own data, paste your data link and key.</p><label class="small">Data link<input id="cfgU" inputmode="url" placeholder="https://script.google.com/macros/s/…/exec"></label><label class="small">Key<input id="cfgK" autocomplete="off"></label><button type="button" class="btn" data-do="savecfg">Connect</button>'
       :'<p class="small muted">Connected to your Jarvis sheets.'+(D&&D.at?' Data from '+esc(D.at)+' Bangkok time.':'')+'</p><button type="button" class="btn sec2" data-do="forget">Disconnect this phone</button>')+'</div>';
}
const libsQ=()=>objs(D&&D.brain).filter(o=>o.Section==='LINK'&&(!LIBQ||(o.Item+' '+o.Detail).toLowerCase().includes(LIBQ)));
function libList(libs){return list(libs.slice(0,40).map(o=>{const u=urlIn(o.Detail)||urlIn(o.Item);const sp=splitT(o.Item);const extra=clean(String(o.Detail).replace(/https:\/\/\S+/g,''));return row({lead:licOf(u,o.Item+' '+o.Detail),title:sp[0],meta:esc(short([sp[1],extra].filter(Boolean).join(' · '),80)),go:u&&safeUrl(u)?{href:u}:null})}),'No links match.')}
function evRow(e){const d=pd(e.d);return row({lead:d?dtile(d):'',title:clean(e.t),meta:esc(e.w),go:safeUrl(urlIn(e.u))?{href:urlIn(e.u)}:null})}

/* ---------- views ---------- */
const V={today:vToday,learn:vLearn,health:vHealth,work:vWork,more:vMore};
const TITLES={today:'',learn:'Learning',health:'Health',work:'Work',more:'More'};
let CUR=store.get('jv-tab','today');if(!V[CUR])CUR='today';
const SHEETS={};let SHEETKEY='';
function badges(){
  const t=D?openLoops().length:0,w=D?(()=>{const c=workCounts();return c.jobs+c.sp})():0;
  const set=(id,n)=>{const b=$(id);b.hidden=!n;b.textContent=n;b.parentElement.setAttribute('aria-label',b.parentElement.textContent.replace(/\d+$/,'').trim()+(n?', '+n+' need you':''))};
  set('#bToday',t);set('#bWork',w);
}
function render(){
  const age=D&&D.at?(Date.now()-new Date(String(D.at).replace(' ','T')+':00+07:00'))/36e5:0;$('#hDate').innerHTML=CUR==='today'?esc(dayLbl(new Date()))+(D&&!DEMO&&D.at?' <span class="upd'+(age>6?' old':'')+'">· updated '+esc(fmtT(new Date(String(D.at).replace(' ','T')+':00+07:00')))+(age>24?' '+esc(relDay(String(D.at).slice(0,10)).toLowerCase()):'')+'</span>':''):'';
  if(CUR!=='today'){$('#hTitle').textContent=TITLES[CUR];$('#hTitle').classList.remove('sm');$('#stepsChip').hidden=true}
  $('#demoBar').hidden=!DEMO;
  for(const s of document.querySelectorAll('.view'))s.hidden=s.dataset.v!==CUR;
  for(const b of document.querySelectorAll('#tabs button'))b.dataset.v===CUR?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current');
  if(!D){$('#v-'+CUR).innerHTML='<div class="card pad"><p class="muted">'+(ERR?'Could not load your data: '+esc(ERR)+'. Tap the refresh button at the top right to try again.':'Loading…')+'</p></div>';return}
  badges();
  const keepY=window.scrollY;try{V[CUR]()}catch(e){console.error(e);$('#v-'+CUR).innerHTML='<div class="card pad"><p>Something went wrong showing this tab.</p></div>'}window.scrollTo(0,keepY);
  if(SHEETKEY&&sheet.open&&SHEETS[SHEETKEY]){const st=$('#shB').scrollTop;$('#shB').innerHTML=SHEETS[SHEETKEY][1]();$('#shB').scrollTop=st;fillSheet()}
}
function fillSheet(){if(SHEETKEY==='kall'){const host=$('#kAll');if(host&&!host.childElementCount)C().MOVES.forEach(m=>moveTile(m,host,'k'))}}
$('#tabs').addEventListener('click',e=>{const b=e.target.closest('button[data-v]');if(!b)return;if(CUR===b.dataset.v){window.scrollTo({top:0,behavior:'smooth'});return}CUR=b.dataset.v;store.set('jv-tab',CUR);window.scrollTo(0,0);render()});
$('#stepsChip').addEventListener('click',()=>{CUR='health';store.set('jv-tab',CUR);window.scrollTo(0,0);render()});

document.addEventListener('click',e=>{
  const t=e.target.closest('[data-tk]');
  if(t){e.preventDefault();const k=t.dataset.tk,m=TKMETA[k]||{tab:'Ticks',a:'learn',b:TODAY()};tick(k,m);return}
  const d=e.target.closest('[data-do]');if(!d)return;const a=d.dataset.do;
  if(a==='loops'){SHOWLOOPS=!SHOWLOOPS;render()}
  else if(a==='showdone'){SHOWDONE=!SHOWDONE;render()}
  else if(a==='showldone'){SHOWLDONE=!SHOWLDONE;render()}
  else if(a==='showspdone'){SHOWSPDONE=!SHOWSPDONE;render()}
  else if(a==='refresh'){load();flushTicks()}
  else if(a==='case'){window.open('case-study.html','_blank','noopener')}
  else if(a==='tip'){const tips=objs(D&&D.brain).filter(o=>o.Section==='SUGGESTION').map(o=>({t:o.Item,d:o.Detail,at:o.Date})).concat(objs(D&&D.feed).filter(o=>o.Kind==='tip').map(o=>({t:o.Title,d:o.Detail,at:o['Time (Bangkok)']}))).sort((a,b)=>String(b.at).localeCompare(String(a.at)));
    if(tips[0])openSheet('Tip of the day','<p><b>'+esc(tips[0].t)+'</b></p><p>'+esc(tips[0].d)+'</p>')}
  else if(a.startsWith('lseg:')){LSEG=a.slice(5);store.set('jv-lseg',LSEG);render()}
  else if(a.startsWith('wseg:')){WSEG=a.slice(5);store.set('jv-wseg',WSEG);render()}
  else if(a.startsWith('evf:')){EVF=a.slice(4);render()}
  else if(a.startsWith('mseg:')){MSEG=a.slice(5);store.set('jv-mseg',MSEG);render()}
  else if(a.startsWith('pf:')){PF=a.slice(3);render()}
  else if(a==='phid'){SHOWNO=!SHOWNO;render()}
  else if(a.startsWith('pk:'))pickSheet(a.slice(3))
  else if(a.startsWith('pask:'))pickSheet(a.slice(5),true)
  else if(a.startsWith('pheart:')){const id=a.slice(7);markPick(id,pst(id)==='yes'?'cleared':'interested')}
  else if(a.startsWith('pno:')){const[,id,y]=a.split(':');markPick(id,'not for me',y)}
  else if(a.startsWith('pback:'))markPick(a.slice(6),'cleared')
  else if(a.startsWith('sheet:')){const k=a.slice(6),s=SHEETS[k];if(s){openSheet(s[0],s[1](),k);fillSheet()}}
  else if(a.startsWith('go:')){const p=a.slice(3).split(':');CUR=p[0];if(p[1]){if(CUR==='learn'){LSEG=p[1];store.set('jv-lseg',LSEG)}}store.set('jv-tab',CUR);window.scrollTo(0,0);render()}
  else if(a.startsWith('kmove:')){const m=C().MOVES.find(x=>x.id===a.slice(6));if(m)moveSheet(m)}
  else if(a.startsWith('dmove:')){const m=C().DANCE[a.slice(6)];if(m)moveSheet(m)}
  else if(a==='knee'){const c=C();openPlayer('Knee routine',planKnee(c.ROT[dayNo()%3].map(id=>c.MOVES.find(m=>m.id===id)).filter(Boolean)),'knee|'+TODAY())}
  else if(a==='kneeall'){openPlayer('All knee moves',planKnee(C().MOVES),'knee|'+TODAY())}
  else if(a==='dance'){openPlayer('Dance practice',planDance(),'day-'+TODAY()+'|dance')}
  else if(a==='build'){openPlayer('Build SoiTalk',[{name:(C().BSTEPS.find(s=>!on('step-'+s.id))||{t:'Build time'}).t,side:'30 minutes',secs:1800,cues:['Work on the step above.','When the timer ends, today is ticked.']}],'day-'+TODAY()+'|build')}
  else if(a.startsWith('vid:')){const id=a.slice(4),c=C();let v=null;
    if(id[0]==='f'){const f=c.FOLLOW[+id.slice(1)];v=f&&[f.n,f.u]}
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
function openSheet(title,html,k){SHEETKEY=k||'';$('#shT').textContent=title;$('#shB').innerHTML=html;if(!sheet.open)sheet.showModal()}
function openVideo(t,u){openSheet(t,videoHtml(u))}
$('#shX').addEventListener('click',()=>sheet.close());
sheet.addEventListener('click',e=>{if(e.target===sheet)sheet.close()});
sheet.addEventListener('close',()=>{stopPlayer();SHEETKEY='';$('#shB').innerHTML=''});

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
  openSheet(title,'<div id="pStage" class="big-stage"></div><p class="small muted" id="pStep" style="margin:6px 0 0"></p><h3 id="pName" style="font-size:22px;margin:2px 0"></h3><p id="pSide" class="muted"></p><div id="pVid"></div><div class="timer"><b id="pTime">0:00</b></div><div class="prog"><i id="pBar" style="width:0"></i></div><p class="small muted" id="pLeft"></p><div class="pbtns"><button type="button" class="btn sec2" id="pBack">Back</button><button type="button" class="btn grow" id="pGo">Start</button><button type="button" class="btn sec2" id="pSkip">Next</button></div><ol class="cues" id="pCues"></ol>');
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
