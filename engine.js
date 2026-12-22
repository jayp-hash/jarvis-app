/* Jarvis stick-figure engine: animates exercise and dance moves from keyframes.
   Geometry and Stage come from the Jarvis Health page. */
(function(){
const reduce=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const el=(tag,attrs,parent)=>{const ns=['svg','g','path','line','circle','rect','polyline','text','defs','marker','ellipse'].includes(tag);const e=ns?document.createElementNS('http://www.w3.org/2000/svg',tag):document.createElement(tag);if(attrs)for(const k in attrs){if(k==='text')e.textContent=attrs[k];else e.setAttribute(k,attrs[k])}if(parent)parent.appendChild(e);return e};
/* ---------- figure geometry ---------- */
const L={T:62,UA:30,FA:28,TH:46,SH:44,FT:15,NK:18,HR:11};
const RAD=Math.PI/180;
const dir=a=>[Math.sin(a*RAD),Math.cos(a*RAD)];
const add=(a,b)=>[a[0]+b[0],a[1]+b[1]];
const mul=(a,s)=>[a[0]*s,a[1]*s];
function ik(a,b,l1,l2,s){
  const dx=b[0]-a[0],dy=b[1]-a[1];let D=Math.hypot(dx,dy)||1;const ux=dx/D,uy=dy/D;
  D=Math.min(Math.max(D,Math.abs(l1-l2)+.01),l1+l2-.01);
  const base=Math.atan2(uy,ux);const c=(l1*l1+D*D-l2*l2)/(2*l1*D);
  const ang=base+s*Math.acos(Math.max(-1,Math.min(1,c)));
  return [[a[0]+l1*Math.cos(ang),a[1]+l1*Math.sin(ang)],[a[0]+ux*D,a[1]+uy*D]];
}
function solve(p){
  const h=p.h,t=p.t==null?180:p.t,tl=p.tl==null?1:p.tl;
  const sh=add(h,mul(dir(t),L.T*tl));
  const hd=add(sh,mul(dir(p.ha==null?t:p.ha),L.NK));
  const J={h,sh,hd};
  for(const k of ['N','F']){
    const f=p['f'+k];const [kn,an]=ik(h,f,L.TH,L.SH,p['s'+k]==null?-1:p['s'+k]);
    J['k'+k]=kn;J['a'+k]=an;J['t'+k]=add(an,mul(dir(f[2]==null?90:f[2]),L.FT));
  }
  for(const k of ['N','F']){
    let tg=p['h'+k]||[4,54,'sh'];
    if(typeof tg[2]==='string')tg=add(J[tg[2]],tg);
    const [eb,hn]=ik(sh,tg,L.UA,L.FA,p['e'+k]==null?1:p['e'+k]);
    J['e'+k]=eb;J['w'+k]=hn;
  }
  return J;
}
function lerpVal(a,b,t){
  if(typeof a==='number'&&typeof b==='number')return a+(b-a)*t;
  if(Array.isArray(a)&&Array.isArray(b))return b.map((v,i)=>lerpVal(a[i]==null?v:a[i],v,t));
  return b;
}
function lerpPose(a,b,t){const o={};for(const k in b)o[k]=(k in a)?lerpVal(a[k],b[k],t):b[k];for(const k in a)if(!(k in o))o[k]=a[k];return o}
const ease=t=>t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2;
const pts=a=>a.map(p=>p[0].toFixed(1)+','+p[1].toFixed(1)).join(' ');
/* ---------- stage ---------- */
let stageCount=0;
class Stage{
  constructor(host,opts){
    this.host=host;this.opts=opts||{};this.id='s'+(++stageCount);this.running=!reduce;this.t=0;this.visible=false;
    host.classList.add('stage');host.innerHTML='';
    const svg=this.svg=el('svg',{viewBox:'0 0 360 320',role:'img'},host);
    const defs=el('defs',null,svg);
    const mk=el('marker',{id:this.id+'ah',viewBox:'0 0 10 10',refX:'6',refY:'5',markerWidth:'5',markerHeight:'5',orient:'auto-start-reverse'},defs);
    el('path',{d:'M0 0 L10 5 L0 10 z',fill:'var(--ink2)'},mk);
    this.gProps=el('g',null,svg);
    this.arrow=el('path',{fill:'none',stroke:'var(--ink2)','stroke-width':'2.5','stroke-dasharray':'5 4','marker-end':'url(#'+this.id+'ah)',opacity:'.55'},svg);
    this.band=el('line',{stroke:'var(--band)','stroke-width':'4','stroke-linecap':'round'},svg);
    const limb=(c,w)=>el('polyline',{fill:'none',stroke:c,'stroke-width':w,'stroke-linecap':'round','stroke-linejoin':'round'},svg);
    this.armF=limb('var(--fig2)',8);this.legF=limb('var(--fig2)',10);
    this.torso=limb('var(--fig)',13);
    this.head=el('circle',{r:L.HR,fill:'var(--head)'},svg);
    this.legN=limb('var(--fig)',10);this.armN=limb('var(--fig)',8);
    this.inset=el('g',null,svg);
    const cap=el('div',{class:'cap'},host);
    this.capT=el('span',{class:'capt'},cap);
    this.sideT=el('span',{class:'side'},cap);
    if(reduce){
      this.pb=el('button',{class:'btn playbtn',type:'button'},host);this.pb.textContent='Play';
      this.pb.addEventListener('click',e=>{e.stopPropagation();this.running=!this.running;this.pb.textContent=this.running?'Pause':'Play'});
    }
    if(this.opts.tapPause){host.addEventListener('click',()=>{this.running=!this.running;if(this.pb)this.pb.textContent=this.running?'Pause':'Play';this.capT.textContent=this.running?this.capT.textContent:'Paused'})}
  }
  setMove(m,side){
    if(this.m===m&&this.side===side)return;
    this.m=m;this.side=side;this.t=0;
    this.svg.setAttribute('aria-label','Animated figure: '+m.name);this.svg.setAttribute('viewBox',m.vb||'0 0 360 320');
    this.dur=m.seq.reduce((s,x)=>s+x[1],0);
    this.gProps.innerHTML='';
    el('line',{x1:0,y1:300.5,x2:360,y2:300.5,stroke:'var(--prop)','stroke-width':'3'},this.gProps);
    for(const p of m.props){
      if(p.wall!=null)el('rect',{x:p.wall-16,y:70,width:16,height:230,fill:'var(--prop)'},this.gProps);
      if(p.post!=null){el('rect',{x:p.post-4,y:200,width:12,height:100,rx:3,fill:'var(--prop)'},this.gProps);}
      if(p.box)el('rect',{x:p.box[0],y:p.box[1],width:p.box[2],height:p.box[3],rx:3,fill:'var(--prop)'},this.gProps);
      if(p.bench){const [x,y,w]=p.bench;el('rect',{x,y,width:w,height:10,rx:3,fill:'var(--prop)'},this.gProps);el('rect',{x:x+6,y:y+10,width:7,height:290-y,fill:'var(--prop)'},this.gProps);el('rect',{x:x+w-13,y:y+10,width:7,height:290-y,fill:'var(--prop)'},this.gProps);}
    }
    this.arrow.setAttribute('d',m.arrow||'');this.arrow.style.display=m.arrow?'':'none';
    this.band.style.display=m.band?'':'none';
    const both=m.sides==='B';
    this.legN.setAttribute('stroke','var(--accent)');
    this.legF.setAttribute('stroke',both?'var(--accent)':'var(--fig2)');
    this.legF.setAttribute('opacity',both?'.55':'1');
    this.sideT.textContent=side||(both?'Both legs':'Left leg shown');
    this.inset.innerHTML='';
    if(m.inset){
      const g=this.inset;
      el('circle',{cx:300,cy:62,r:46,fill:'var(--card)',stroke:'var(--line)'},g);
      el('text',{x:292,y:122,'text-anchor':'middle',fill:'var(--muted)','font-size':'11','font-family':'Inter,sans-serif',text:'Hips from above'},g);
      el('circle',{cx:300,cy:62,r:5,fill:'var(--accent)'},g);
      this.pelvis=el('g',null,g);
      el('rect',{x:-30,y:-7,width:60,height:14,rx:7,fill:'var(--fig)'},this.pelvis);
      el('circle',{cx:-22,cy:0,r:4,fill:'var(--accent)'},this.pelvis);
      el('path',{d:'M318 30 A40 40 0 0 1 336 52',fill:'none',stroke:'var(--ink2)','stroke-width':'2','marker-end':'url(#'+this.id+'ah)'},g);
    } else this.pelvis=null;
    this.render(0);
  }
  poseAt(ms){
    const m=this.m;let t=ms%this.dur;let prev=m.seq[m.seq.length-1][0];
    for(const [k,d,c] of m.seq){
      if(t<=d){const f=ease(d?t/d:1);return {pose:lerpPose(m.kf[prev],m.kf[k],f),cap:c}}
      t-=d;prev=k;
    }
    return {pose:m.kf[prev],cap:m.seq[0][2]};
  }
  render(ms){
    if(!this.m)return;
    let pose,cap;
    if(reduce&&!this.running){const key=this.m.seq[1][0];pose=this.m.kf[key];cap=this.m.seq[1][2]}
    else ({pose,cap}=this.poseAt(ms));
    const J=solve(pose);
    this.torso.setAttribute('points',pts([J.h,J.sh]));
    this.head.setAttribute('cx',J.hd[0].toFixed(1));this.head.setAttribute('cy',J.hd[1].toFixed(1));
    this.legN.setAttribute('points',pts([J.h,J.kN,J.aN,J.tN]));
    this.legF.setAttribute('points',pts([J.h,J.kF,J.aF,J.tF]));
    this.armN.setAttribute('points',pts([J.sh,J.eN,J.wN]));
    this.armF.setAttribute('points',pts([J.sh,J.eF,J.wF]));
    if(this.m.band){this.band.setAttribute('x1',this.m.band[0]);this.band.setAttribute('y1',this.m.band[1]);this.band.setAttribute('x2',J.kN[0].toFixed(1));this.band.setAttribute('y2',J.kN[1].toFixed(1))}
    if(this.pelvis)this.pelvis.setAttribute('transform','translate(300 62) rotate('+(-(pose.ins||0)).toFixed(1)+' -22 0)');
    if(this.capT.textContent!==cap&&!(this.opts.tapPause&&!this.running&&!reduce))this.capT.textContent=cap;
  }
}

const stages=[];let lastTs=0;
function loop(ts){const dt=lastTs?Math.min(100,ts-lastTs):16;lastTs=ts;for(const s of stages){if(s.visible&&s.running&&s.host.isConnected){s.t+=dt;s.render(s.t)}}requestAnimationFrame(loop)}
const io=('IntersectionObserver' in window)?new IntersectionObserver(es=>{for(const e of es){const s=stages.find(x=>x.host===e.target);if(s)s.visible=e.isIntersecting}},{rootMargin:'80px'}):null;
function addStage(host,m,opts){for(let i=stages.length-1;i>=0;i--)if(!stages[i].host.isConnected){if(io)io.unobserve(stages[i].host);stages.splice(i,1)}const s=new Stage(host,opts);s.setMove(m);stages.push(s);if(io)io.observe(host);else s.visible=true;return s}
requestAnimationFrame(loop);
window.JarvisEngine={addStage,reduce};
})();
