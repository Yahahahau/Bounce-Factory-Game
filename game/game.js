"use strict";
/* ---------- Upgrades ---------- */
const UP=[{k:'p',n:'POWER',base:10,g:1.45},{k:'s',n:'SPEED',base:15,g:1.5,max:12},{k:'b',n:'BOUNCE',base:12,g:1.45,max:12},{k:'c',n:'COIN',base:20,g:1.5}];
const dmg=()=>1+save.lv.p*.75, spd=()=>8+save.lv.s*.5, rest=()=>Math.min(1.02,.86+.02*save.lv.b), cval=()=>1+save.lv.c*.5;
const cost=u=>Math.round(u.base*Math.pow(u.g,save.lv[u.k]));
const fmt=n=>n>=1e6?(n/1e6).toFixed(2)+'M':n>=1e4?(n/1e3).toFixed(1)+'K':Math.floor(n);
const upEls=UP.map(u=>{const b=document.createElement('button');b.className='up';b.innerHTML='<b>'+u.n+'</b><i></i><span class="cost"></span>';$('#ups').appendChild(b);
 b.onclick=()=>{const c=cost(u);if(u.max&&save.lv[u.k]>=u.max)return;if(save.coins<c){AU.deny();return}if(save.coins>=c){AU.play('buy',.9);save.coins-=c;save.lv[u.k]++;if(ball)ball.restitution=rest();persist();dirty=true;b.animate([{transform:'scale(1.12)'},{transform:'scale(1)'}],{duration:260,easing:'cubic-bezier(.34,1.56,.64,1)'})}};return b});

/* ---------- Physics world ---------- */
const eng=Engine.create({positionIterations:8,velocityIterations:6});
eng.gravity.x=0;eng.gravity.y=0;
const wo={isStatic:true,restitution:0,friction:0,frictionStatic:0};
const wL=Bodies.rectangle(-30,300,60,3000,wo),wR=Bodies.rectangle(390,300,60,3000,wo),wT=Bodies.rectangle(180,-30,1600,60,wo);
Composite.add(eng.world,[wL,wR,wT]);
/* barrier collider always follows the visual barrier (same W/H, updated together every expansion frame) */
function syncWalls(){Body.setPosition(wL,{x:-30,y:H/2});Body.setPosition(wR,{x:W+30,y:H/2});Body.setPosition(wT,{x:W/2,y:-30})}
let ball=null,blocks=[],dead=[],alive=0,wave=save.st.wave,combo=0,comboT=0,best=0,sq=0,aim={x:.25,y:-.97},dragging=false,auto=false,wait=0,dirty=true,idle=0,lk=-1,fa={x:0,y:-1},ang=-1.3,rec=0,flash=0,shk=0,runDirty=false,tick=0,st=0,lp={x:0,y:0},cvo=0;

/* ---------- Play area & waves ---------- */
const BASE_W=360,BASE_H=600,MAX_W=504,MAX_H=768,EXP_W=24,EXP_H=28; /* MAX_PLAY_AREA_SIZE */
const MAX_BLOCKS=56,FILL0=.46,FILL_STEP=.03,FILL_MAX=.7,COMBO_T=3,WAIT_MS=1500,EXPAND_MS=1300,PULSE_MS=450;
const baseHp=w=>Math.max(2,Math.round(2*Math.pow(1.08,w-1)));
/* targetSize = min(base + (wave-1) * expansionPerWave, MAX): wave 1 keeps the starting area */
const areaFor=w=>({w:Math.min(BASE_W+(w-1)*EXP_W,MAX_W),h:Math.min(BASE_H+(w-1)*EXP_H,MAX_H)});
function setArea(a,refresh=true){W=a.w;H=a.h;LX=W/2;LY=H-28;syncWalls();if(refresh){fit();drawBg()}}
/* state machine: play -> done(WAVE_COMPLETE) -> wait -> expand -> spawn -> play */
let phase='play',phT=0,expDur=EXPAND_MS,aFrom=null,aTo=null,hudWave=wave;
function spawnWave(){
 springing.length=0;blocks.forEach(b=>Composite.remove(eng.world,b));blocks=[];alive=0;runDirty=false;
 const base=baseHp(wave),fill=Math.min(FILL_MAX,FILL0+FILL_STEP*Math.floor((wave-1)/2));
 /* grid is derived from the CURRENT play area; block size is fixed (50x26) on every wave */
 const cols=Math.floor((W-24)/56),rows=Math.floor((H*.5-72)/34)+1,x0=(W-cols*56)/2+28;
 const cells=[];for(let r=0;r<rows;r++)for(let c=0;c<cols;c++)cells.push([r,c]);
 for(let i=cells.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[cells[i],cells[j]]=[cells[j],cells[i]]}
 let n=0,un=0;const maxU=Math.max(1,Math.floor(cells.length*.04));
 for(const [r,c] of cells){
  if(n>=MAX_BLOCKS)break;if(Math.random()>fill)continue;
  const q=Math.random();let t=q<.6?'n':q<.74?'h':q<.84?'c':q<.92?'b':'u';
  if(t=='u'&&un>=maxU)t='n';if(t=='u')un++;
  const b=Bodies.rectangle(x0+c*56,72+r*34,50,26,{isStatic:true,restitution:t=='b'?1.35:0,friction:0,frictionStatic:0,label:'block'});
  const hp=t=='h'?base*3:t=='u'?Infinity:base;
  b.bf={t,hp,max:hp,fl:0,dead:false,ap:0,ox:0,oy:0,vx:0,vy:0,th:0,vth:0,st:0,sn:0};if(t!='u')alive++;n++;
  blocks.push(b);Composite.add(eng.world,b);
 }
 if(!alive)spawnWave();
}
function waveClear(){
 const cleared=wave;wave++;save.st.wave=wave;persist();
 if(ball){const p=ball.position;fx(p.x,p.y,'#ffc233',8);ring(p.x,p.y,22);Composite.remove(eng.world,ball);ball=null}
 lk=-1;phase='wait';phT=0;$('#go').disabled=true;
 pop(W/2,H*.42,'WAVE '+cleared+' CLEAR','#3ec1d3',true);shk=Math.max(shk,.3);
}
function phaseStep(){
 phT+=STEP;
 if(phase==='wait'){
  if(phT>=WAIT_MS){
   for(const b of blocks){fx(b.position.x,b.position.y,COL[b.bf.t],3);Composite.remove(eng.world,b)}blocks=[];springing.length=0;
   aFrom={w:W,h:H};aTo=areaFor(wave);phase='expand';phT=0;
   expDur=(aTo.w!==aFrom.w||aTo.h!==aFrom.h)?EXPAND_MS:PULSE_MS;
  }
 }else if(phase==='expand'){
  const t=Math.min(1,phT/expDur),e=1-Math.pow(1-t,3);
  if(aTo.w!==aFrom.w||aTo.h!==aFrom.h)setArea({w:aFrom.w+(aTo.w-aFrom.w)*e,h:aFrom.h+(aTo.h-aFrom.h)*e});
  if(t>=1){setArea(aTo);phase='spawn';phT=0}
 }else if(phase==='spawn'){
  if(phT>=STEP){hudWave=wave;dirty=true;spawnWave();phase='play';$('#go').disabled=false;wait=700;pop(W/2,H*.42,'WAVE '+wave,'#ffc233',true)}
 }
}
setArea(areaFor(wave),false);
spawnWave();

Events.on(eng,'collisionStart',e=>{for(const p of e.pairs){const a=p.bodyA,b=p.bodyB;if(a!==ball&&b!==ball)continue;const o=a===ball?b:a;AU.play('hit',.85,.95+Math.random()*.1);ImpactManager.fromPair(p,o,ball);if(o.label=='block')hit(o,faceNormal(p,o))}});

/* ---------- Block impact feedback: temporary spring around the rest position (visual only; colliders stay static) ---------- */
/* state: 0 IDLE -> 1 IMPACTED (moving away) -> 2 RETURNING (moving back) -> 0 IDLE. Only hit blocks live in `springing`. */
const SP_K=.30,SP_C=.28,SPA_K=.30,SPA_C=.30,SP_MAX=6,SP_TH_MAX=.07,SP_EPS=.04,SP_MAX_STEPS=90;
function faceNormal(pair,o){
 const c=pair.collision;let nx=c.normal.x,ny=c.normal.y;const l=Math.hypot(nx,ny)||1;nx/=l;ny/=l;
 if(nx*(ball.position.x-o.position.x)+ny*(ball.position.y-o.position.y)<0){nx=-nx;ny=-ny}
 return{x:nx,y:ny};
}
function kickBlock(b,n){
 const f=b.bf,v=ball.velocity,sp=Math.hypot(v.x,v.y)||1,sr=Math.min(1,sp/(spd()*1.25));
 let dx=v.x/sp*.55-n.x*.45,dy=v.y/sp*.55-n.y*.45;const l=Math.hypot(dx,dy)||1;dx/=l;dy/=l;   /* pushed along ball travel, biased into the face */
 const face=Math.max(.35,-(v.x*n.x+v.y*n.y)/sp);                                              /* glancing hits push less */
 const imp=(2.4+3.0*sr)*(.5+.5*face);                                                         /* harder ball -> bigger displacement */
 f.vx=Math.max(-4,Math.min(4,f.vx+dx*imp));f.vy=Math.max(-4,Math.min(4,f.vy+dy*imp));
 const rx=ball.position.x-n.x*R-b.position.x,ry=ball.position.y-n.y*R-b.position.y;          /* off-centre hit -> slight tilt */
 f.vth=Math.max(-.04,Math.min(.04,f.vth+(rx*dy-ry*dx)*imp*.00044));
 f.sn=0;if(f.st===0)springing.push(b);f.st=1;
}
function settleBlock(f){f.ox=f.oy=f.vx=f.vy=f.th=f.vth=0;f.st=0}
function updateSprings(){
 for(let i=springing.length-1;i>=0;i--){
  const b=springing[i],f=b.bf;let done=false;
  if(f.dead){settleBlock(f);done=true}
  else{
   f.vx-=SP_K*f.ox+SP_C*f.vx;f.vy-=SP_K*f.oy+SP_C*f.vy;f.ox+=f.vx;f.oy+=f.vy;       /* force toward rest + velocity damping */
   f.vth-=SPA_K*f.th+SPA_C*f.vth;f.th+=f.vth;
   if(f.ox>SP_MAX)f.ox=SP_MAX;else if(f.ox<-SP_MAX)f.ox=-SP_MAX;if(f.oy>SP_MAX)f.oy=SP_MAX;else if(f.oy<-SP_MAX)f.oy=-SP_MAX;
   if(f.th>SP_TH_MAX)f.th=SP_TH_MAX;else if(f.th<-SP_TH_MAX)f.th=-SP_TH_MAX;
   f.st=(f.ox*f.vx+f.oy*f.vy>0)?1:2;
   if(++f.sn>SP_MAX_STEPS||(Math.abs(f.ox)+Math.abs(f.oy)<SP_EPS*2&&Math.abs(f.vx)+Math.abs(f.vy)<SP_EPS&&Math.abs(f.th)<.002&&Math.abs(f.vth)<.0006)){settleBlock(f);done=true}   /* snap home, stop simulating */
  }
  if(done){springing[i]=springing[springing.length-1];springing.pop()}
 }
}
function hit(b,n){
 const f=b.bf;if(f.dead)return;
 const v=ball.velocity,hard=Math.hypot(v.x,v.y)/(spd()*1.25)>.9,p=ball.position;
 sq=1;f.fl=1;ring(p.x,p.y,hard?15:8);kickBlock(b,n);
 if(f.t=='b'){Body.setVelocity(ball,{x:v.x*1.12,y:v.y*1.12});shk=Math.max(shk,.25);0}
 if(f.t=='u'){fx(p.x,p.y,'#6b7a8f',hard?6:3);return}
 idle=0;runDirty=true;
 const m=1+combo*.05,d=dmg(),g=Math.max(1,Math.floor(cval()*m*(f.t=='c'?3:1))),bx=b.position.x,by=b.position.y;
 f.hp-=d;gain(g);pop(bx,by-14,'-'+(+d.toFixed(1)),'#fff',false);
 if(f.t=='c')pop(bx+16,by+4,'+'+g,'#ffc233',false,g,'+');
 fx(p.x,p.y,COL[f.t],hard?8:3);if(hard)shk=Math.max(shk,.2);
 if(f.hp<=0){AU.play('brk',f.t=='h'?1:.8,.92+Math.random()*.16,45);f.dead=true;dead.push(b);save.st.broken++;addCombo();const k=Math.round(f.max*cval()*(1+combo*.05)*(f.t=='c'?4:1.5));gain(k);pop(bx,by,'+'+k,'#ffc233',true,k,'+');fx(bx,by,COL[f.t],20);ring(bx,by,28);shk=Math.max(shk,f.t=='h'?.5:.3)}
}
const gain=n=>{save.coins+=n;dirty=true};
const cEl=$('#combo');let cAnim=null,cHue=0;
function addCombo(){
 const was=combo;combo++;comboT=COMBO_T;best=Math.max(best,combo);setCombo();
 const t=combo>=10?3:combo>=7?2:combo>=4?1:0,x=combo-10;
 const sc=[1.12,1.22,1.34,1.42+Math.min(.18,x*.012)][t],d=[240,210,180,Math.max(130,170-x*3)][t],rot=t>=2?(combo%2?-4:4):0;
 if(cAnim)cAnim.cancel();
 cAnim=cEl.animate([{transform:'scale('+sc+') rotate('+rot+'deg)'},{transform:'scale(1) rotate(0deg)'}],{duration:d,easing:'cubic-bezier(.34,1.56,.64,1)'});
 if(was<10&&combo>=10)rainbowIntro();
 else if(combo>10&&combo%10==0){shk=Math.max(shk,.3);pop(W/2,H*.42,'x'+combo,'rb',true)}
}
function rainbowIntro(){
 /* one-time entry: fixed small burst (no combo-scaled particle counts) */
 if(cAnim)cAnim.cancel();
 cAnim=cEl.animate([{transform:'scale(.7) rotate(-8deg)'},{transform:'scale(1.8) rotate(4deg)',offset:.35},{transform:'scale(1) rotate(0deg)'}],{duration:520,easing:'cubic-bezier(.34,1.56,.64,1)'});
 pop(W/2,H*.42,'RAINBOW COMBO!','rb',true);shk=Math.max(shk,.45);
 for(let i=0;i<3;i++)ringC(W/2,H*.42,36+i*22,i*120);
}
function setCombo(){
 if(combo<1){cEl.classList.remove('on','p1','p2','rb');cEl.style.background=cEl.style.boxShadow='';return}
 cEl.textContent='COMBO x'+combo;cEl.classList.add('on');
 cEl.classList.toggle('p1',combo>=4&&combo<7);cEl.classList.toggle('p2',combo>=7&&combo<10);
 const rb=combo>=10;cEl.classList.toggle('rb',rb);if(!rb)cEl.style.background=cEl.style.boxShadow='';
}
/* smooth rainbow: hue advances continuously every frame (no stepped colours); speed and glow grow gently, capped */
function rainbowTick(dt){
 const x=Math.min(30,combo-10);cHue=(cHue+dt*(0.09+x*.004))%360;
 const col='hsl('+cHue.toFixed(0)+' 95% 58%)';
 cEl.style.background=col;cEl.style.boxShadow='0 0 '+(8+x*.5).toFixed(1)+'px hsl('+cHue.toFixed(0)+' 95% 58% / .75)';
}

function launch(){
 if(ball||lk>=0||paused||phase!=='play')return;
 fa={x:aim.x,y:aim.y};ang=Math.atan2(fa.y,fa.x);lk=0;idle=0;$('#go').disabled=true;$('#hint').style.opacity=0;
}
function spawnBall(){
 const mx=LX+fa.x*MZ,my=LY+fa.y*MZ;
 ball=Bodies.circle(mx,my,R,{restitution:rest(),friction:0,frictionStatic:0,frictionAir:0,inertia:Infinity,label:'ball',slop:.01});
 Composite.add(eng.world,ball);Body.setVelocity(ball,{x:fa.x*spd(),y:fa.y*spd()});
 for(let i=0;i<TN;i++){TR[i*2]=mx;TR[i*2+1]=my}tLen=6;
 AU.play('shot',.9,.97+Math.random()*.06);rec=1;flash=1;shk=Math.max(shk,.15);fx(mx,my,'#ffc233',5);
}
function drain(){
 Composite.remove(eng.world,ball);ball=null;combo=0;setCombo();
 save.st.runs++;save.st.combo=Math.max(save.st.combo,best);save.st.wave=wave;persist();
 $('#go').disabled=false;wait=700;
}
/* Anti-stagnation: tiny curve toward the nearest breakable block, applied only after 3s without damage */
function nudge(){
 const v=ball.velocity,k=Math.min(1,(idle-3)/6);let tx=0,ty=-1,bd=1e9;
 for(const b of blocks){if(b.bf.t=='u')continue;const dx=b.position.x-ball.position.x,dy=b.position.y-ball.position.y,d=dx*dx+dy*dy;if(d<bd){bd=d;tx=dx;ty=dy}}
 let da=Math.atan2(ty,tx)-Math.atan2(v.y,v.x);da=Math.atan2(Math.sin(da),Math.cos(da));
 const t=Math.max(-1,Math.min(1,da))*(.025+.05*k)+(Math.random()-.5)*.03,c=Math.cos(t),n=Math.sin(t);
 Body.setVelocity(ball,{x:v.x*c-v.y*n,y:v.x*n+v.y*c});
}
function restart(){
 if(ball){Composite.remove(eng.world,ball);ball=null}
 lk=-1;rec=0;flash=0;shk=0;dead.length=0;combo=0;comboT=0;best=0;idle=0;setCombo();
 PS.forEach(o=>o.l=0);TX.forEach(o=>o.l=0);RG.forEach(o=>o.l=0);
 ImpactManager.clear();phase='play';phT=0;setArea(areaFor(wave));hudWave=wave;dirty=true;
 spawnWave();persist();$('#go').disabled=false;wait=700;
}
/* Substep post-process: keeps speed consistent, prevents flat loops, flushes removals */
function post(){
 while(dead.length){const b=dead.pop();Composite.remove(eng.world,b);blocks.splice(blocks.indexOf(b),1);if(--alive<=0)waveClear()}
 if(!ball)return;
 const v=ball.velocity,t=spd();let s=Math.hypot(v.x,v.y),x=v.x,y=v.y;
 if(s<1e-3){x=0;y=-1;s=1}
 const lo=t*.8,hi=t*1.25,k=s<lo?lo/s:s>hi?hi/s:1;x*=k;y*=k;
 const m=Math.hypot(x,y),mn=m*.22;let ch=k!=1;
 if(Math.abs(y)<mn){y=(y<0?-1:1)*mn;ch=true}
 if(ch)Body.setVelocity(ball,{x,y});
 if(ball.position.y>H+R*3)drain();
}

/* ---------- Effects (pooled) ---------- */
const COL={n:'#3ec1d3',h:'#ff6b3d',c:'#ffc233',b:'#8f6cff',u:'#3b4452'};
const PS=Array.from({length:220},()=>({l:0,x:0,y:0,vx:0,vy:0,c:'',s:0,a:0}));
const TX=Array.from({length:24},()=>({l:0,x:0,y:0,t:'',c:'',big:false}));
function fx(x,y,c,n){for(const p of PS){if(n<=0)break;if(p.l>0)continue;n--;const a=Math.random()*6.283,v=1+Math.random()*4;p.l=1;p.x=x;p.y=y;p.vx=Math.cos(a)*v;p.vy=Math.sin(a)*v;p.c=c;p.s=2+Math.random()*4;p.a=Math.random()*6}}
const RG=Array.from({length:14},()=>({l:0,x:0,y:0,r:0,h:-1}));
function ring(x,y,r){for(const o of RG){if(o.l>0)continue;o.l=1;o.x=x;o.y=y;o.r=r;o.h=-1;return}}
function ringC(x,y,r,h){for(const o of RG){if(o.l>0)continue;o.l=1;o.x=x;o.y=y;o.r=r;o.h=h;return}}
function pop(x,y,t,c,big,num,pre){for(const o of TX){if(o.l>0)continue;o.l=1;o.x=x;o.y=y;o.t=t;o.c=c;o.big=big;o.num=num;o.pre=pre||'';return}}

/* ---------- Input ---------- */
function aimTo(e){const r=cv.getBoundingClientRect(),px=(e.clientX-r.left-ox)/sc-LX,py=(e.clientY-r.top-oy)/sc-LY,l=Math.hypot(px,py)||1;let x=px/l,y=py/l;if(y>-.2){y=-.2;x=(x<0?-1:1)*.9798}aim={x,y}}
cv.addEventListener('pointerdown',e=>{if(paused)return;dragging=true;cv.setPointerCapture(e.pointerId);aimTo(e)});
cv.addEventListener('pointermove',e=>{if(dragging)aimTo(e)});
cv.addEventListener('pointerup',()=>{if(dragging&&!ball&&!paused)launch();dragging=false});
$('#go').onclick=launch;
let rsT=0;const rsBtn=$('#rs'),prs=$('#prs'),rsOff=()=>{for(const b of [rsBtn,prs]){b.classList.remove('warn')}rsBtn.textContent='RESET';prs.textContent='RESTART RUN'};
function askRestart(b,label){
 if((runDirty||ball||lk>=0)&&!b.classList.contains('warn')){b.classList.add('warn');b.textContent='SURE?';clearTimeout(rsT);rsT=setTimeout(rsOff,2200);return}
 clearTimeout(rsT);rsOff();restart();setPause(false);
}
rsBtn.onclick=()=>{AU.play('click',.8);askRestart(rsBtn)};
prs.onclick=()=>{AU.play('click',.8);askRestart(prs)};
$('#auto').onclick=e=>{AU.play('click',.8);auto=!auto;e.currentTarget.classList.toggle('on',auto)};

/* ---------- Pause ---------- */
let paused=false;
function setPause(v){
 if(v===paused)return;paused=v;$('#ov').classList.toggle('on',v);AU.setPaused(v);dragging=false;
 if(!v){rsOff();last=performance.now();acc=0}
 for(const [id,k,l] of [['tm','m','MUSIC'],['ts','s','SOUND FX']]){const b=$('#'+id);b.classList.toggle('off',!save.set[k]);b.querySelector('b').textContent=save.set[k]?'ON':'OFF'}
}
$('#pz').onclick=()=>{AU.play('click',.8);setPause(true)};
$('#rsm').onclick=()=>{AU.play('click',.8);setPause(false)};
for(const [id,k] of [['tm','m'],['ts','s']])$('#'+id).onclick=()=>{AU.toggle(k);const b=$('#'+id);b.classList.toggle('off',!save.set[k]);b.querySelector('b').textContent=save.set[k]?'ON':'OFF';if(k=='s'&&save.set.s)AU.play('click',.8)};
addEventListener('keydown',e=>{if(BobChat.isOpen()){if(e.code=='Escape')BobChat.back();return}if(e.code=='Escape'||e.code=='KeyP')setPause(!paused);else if(e.code=='Space'&&!paused){e.preventDefault();launch()}});

/* ---------- Layout & static background ---------- */
const M=20,TN=32,MZ=36,TR=new Float32Array(TN*2),bgc=document.createElement('canvas');
let cw=1,ch=1,dpr=1,sc=1,ox=0,oy=0,tp=0,dprCap=2,tLen=8;
function resize(){const r=cv.getBoundingClientRect();dpr=Math.min(devicePixelRatio||1,dprCap);cw=r.width;ch=r.height;cv.width=cw*dpr;cv.height=ch*dpr;fit();drawBg()}
function fit(){sc=Math.min(cw/(W+2*M),ch/(H+2*M));ox=(cw-W*sc)/2;oy=(ch-H*sc)/2}
function drawBg(){
 if(bgc.width!==cv.width||bgc.height!==cv.height){bgc.width=cv.width;bgc.height=cv.height}const g=bgc.getContext('2d');g.setTransform(1,0,0,1,0,0);
 g.fillStyle='#0a0d12';g.fillRect(0,0,bgc.width,bgc.height);
 g.setTransform(dpr*sc,0,0,dpr*sc,dpr*ox,dpr*oy);
 g.fillStyle='#171d27';g.fillRect(-M,-M,W+2*M,H+2*M);
 g.fillStyle='#0d1117';g.fillRect(0,0,W,H);
 g.strokeStyle='#121921';g.lineWidth=1;g.beginPath();for(let y=100;y<H;y+=100){g.moveTo(0,y);g.lineTo(W,y)}g.stroke();
 g.fillStyle='#151c25';for(let x=60;x<W;x+=60)for(let y=100;y<H;y+=100){g.beginPath();g.arc(x,y,1.6,0,6.283);g.fill()}
 for(const x of [-M+4,W+4]){
  g.fillStyle='#232c39';g.fillRect(x,-M+10,12,H+2*M-20);g.fillStyle='#2f3a4a';g.fillRect(x+2,-M+10,3,H+2*M-20);
  for(let y=30;y<H-40;y+=170){g.fillStyle='#2f3a4a';g.fillRect(x-2,y,16,10);g.fillStyle='#4a5668';g.beginPath();g.arc(x+1,y+5,1.6,0,6.283);g.arc(x+11,y+5,1.6,0,6.283);g.fill()}
  g.strokeStyle='#4a5668';g.lineWidth=2;g.beginPath();g.arc(x+6,H/2,5,0,6.283);g.moveTo(x+1,H/2);g.lineTo(x+11,H/2);g.stroke();
 }
 g.fillStyle='#232c39';g.fillRect(24,-M+4,W-48,8);g.fillStyle='#2f3a4a';g.fillRect(24,-M+5,W-48,2);
 g.fillStyle='#10151c';for(let x=30;x<W-30;x+=44)g.fillRect(x,-M+14,26,2);
 g.fillStyle='#4a5668';for(const [x,y] of [[-M+6,-M+6],[W+M-6,-M+6],[-M+6,H+M-6],[W+M-6,H+M-6]]){g.beginPath();g.arc(x,y,2,0,6.283);g.fill()}
 g.fillStyle='#10151c';g.fillRect(0,H+3,W,14);
 g.strokeStyle='#2a3340';g.lineWidth=3;g.strokeRect(0,0,W,H);
 g.strokeStyle='#ffc233';g.lineWidth=3;g.beginPath();for(const [x,y,a,b] of [[0,0,1,1],[W,0,-1,1],[0,H,1,-1],[W,H,-1,-1]]){g.moveTo(x+a*14,y);g.lineTo(x,y);g.lineTo(x,y+b*14)}g.stroke();
}
new ResizeObserver(resize).observe(cv);resize();

/* ---------- Ball trail: position history -> speed-scaled length -> tapered ribbon with alpha falloff ---------- */
const TP=new Float32Array((TN+1)*2),TW=new Float32Array((TN+1)*2);
function drawTrail(){
 const v=ball.velocity,sr=Math.min(1,Math.hypot(v.x,v.y)/(spd()*1.25));
 const want=7+sr*(TN-9);tLen+=(want-tLen)*.12;                      /* length follows speed, smoothed */
 /* collect points head -> tail; head is the live ball position so the trail is glued to the ball */
 let n=0;TP[0]=ball.position.x;TP[1]=ball.position.y;n=1;
 const cnt=Math.min(TN,Math.round(tLen));
 for(let k=0;k<cnt;k++){
  const idx=(tp-1-k+TN*2)%TN,x=TR[idx*2],y=TR[idx*2+1],dx=x-TP[(n-1)*2],dy=y-TP[(n-1)*2+1];
  if(dx*dx+dy*dy<1.2)continue;                                    /* skip near-duplicates (no dotted look) */
  TP[n*2]=x;TP[n*2+1]=y;n++;
 }
 if(n<3)return;
 /* per-point normals from the central direction; widths taper to a point */
 let px=0,py=-1;
 for(let i=0;i<n;i++){
  const a=Math.max(0,i-1),b=Math.min(n-1,i+1);let dx=TP[a*2]-TP[b*2],dy=TP[a*2+1]-TP[b*2+1];const l=Math.hypot(dx,dy);
  if(l>1e-3){px=-dy/l;py=dx/l}
  const t=i/(n-1),w=R*.92*Math.pow(1-t,1.35)+.15;
  TW[i*2]=px*w;TW[i*2+1]=py*w;
 }
 const hx=TP[0],hy=TP[1],tx=TP[(n-1)*2],ty=TP[(n-1)*2+1];
 const pass=(scale,c0,c1)=>{
  const g=ctx.createLinearGradient(hx,hy,tx,ty);g.addColorStop(0,c0);g.addColorStop(1,c1);
  ctx.fillStyle=g;ctx.beginPath();
  ctx.moveTo(TP[0]+TW[0]*scale,TP[1]+TW[1]*scale);
  for(let i=1;i<n;i++)ctx.lineTo(TP[i*2]+TW[i*2]*scale,TP[i*2+1]+TW[i*2+1]*scale);
  for(let i=n-1;i>=0;i--)ctx.lineTo(TP[i*2]-TW[i*2]*scale,TP[i*2+1]-TW[i*2+1]*scale);
  ctx.closePath();ctx.fill();
 };
 ctx.globalAlpha=1;
 pass(1,'rgba(255,194,51,.85)','rgba(255,194,51,0)');           /* body: gold, fades head -> tail */
 pass(.42,'rgba(255,244,200,.9)','rgba(255,244,200,0)');       /* hot core: thinner and brighter */
}
/* ---------- Render ---------- */
const rr=(x,y,w,h,r)=>{ctx.beginPath();ctx.roundRect?ctx.roundRect(x,y,w,h,r):ctx.rect(x,y,w,h)};
function launcher(){
 const off=lk>=0&&lk<4?-lk:-rec*11,idleOk=!ball&&lk<0&&phase==='play';
 ctx.save();ctx.translate(LX,LY+rec*3);
 ctx.fillStyle='#2a3340';rr(-27,-2,54,24,6);ctx.fill();ctx.fillStyle='#1f2733';rr(-21,2,42,16,4);ctx.fill();
 ctx.fillStyle='#4a5668';for(const x of [-23,23]){ctx.beginPath();ctx.arc(x,3,1.8,0,6.283);ctx.fill()}
 const bars=1+Math.floor(save.lv.s/4);for(let i=0;i<4;i++){ctx.fillStyle=i<bars?'#3ec1d3':'#10151c';ctx.fillRect(-14+i*6,10,4,5)}
 ctx.fillStyle=idleOk?'#3ec1d3':'#ff6b3d';ctx.beginPath();ctx.arc(16,10,3.2,0,6.283);ctx.fill();
 ctx.rotate(ang+Math.PI/2);
 ctx.fillStyle='#10151c';ctx.beginPath();ctx.arc(0,0,12,0,6.283);ctx.fill();ctx.strokeStyle='#4a5668';ctx.lineWidth=3;ctx.stroke();
 if(idleOk){ctx.fillStyle='#ffc233';ctx.beginPath();ctx.arc(0,0,R-3,0,6.283);ctx.fill()}
 ctx.translate(0,off);
 ctx.fillStyle='#4a5668';rr(-6,-30,12,26,2);ctx.fill();ctx.fillStyle='#2f3a4a';ctx.fillRect(-6,-22,12,2);ctx.fillRect(-6,-14,12,2);
 ctx.fillStyle='#ffc233';rr(-8,-36,16,7,2);ctx.fill();
 if(flash>.05){ctx.globalAlpha=flash;ctx.fillStyle='#ffc233';ctx.beginPath();ctx.moveTo(-9,-34);ctx.lineTo(0,-34-26*flash);ctx.lineTo(9,-34);ctx.fill();ctx.fillStyle='#fff';ctx.beginPath();ctx.moveTo(-4,-34);ctx.lineTo(0,-34-14*flash);ctx.lineTo(4,-34);ctx.fill()}
 ctx.restore();
}
function render(){
 const sx=shk>.01?(Math.random()-.5)*shk*4:0,sy=shk>.01?(Math.random()-.5)*shk*4:0;shk*=.86;
 ctx.setTransform(1,0,0,1,0,0);ctx.globalAlpha=1;ctx.drawImage(bgc,sx*dpr*sc,sy*dpr*sc);
 ctx.setTransform(dpr*sc,0,0,dpr*sc,dpr*(ox+sx*sc),dpr*(oy+sy*sc));
 for(let i=0;i<5;i++){ctx.fillStyle=combo>=(i+1)*2?(combo>=10?'hsl('+((cHue+i*50)%360)+' 90% 58%)':i>2?'#ff6b3d':'#ffc233'):'#232c39';ctx.fillRect(W/2-44+i*18,-M+6,10,4)}
 ctx.strokeStyle='#ffc233';ctx.globalAlpha=.3;ctx.lineWidth=2;ctx.beginPath();for(let x=-cvo;x<W;x+=16){ctx.moveTo(x,H+6);ctx.lineTo(x+4,H+10);ctx.lineTo(x,H+14)}ctx.stroke();ctx.globalAlpha=1;
 ctx.textAlign='center';ctx.textBaseline='middle';
 for(const b of blocks){
  const f=b.bf;if(f.ap<1)f.ap=Math.min(1,f.ap+.07);const ea=1-Math.pow(1-f.ap,3),s=(1+f.fl*.18)*(.4+.6*ea),r=f.hp/f.max;f.fl*=.82;if(f.fl<.02)f.fl=0;
  ctx.save();ctx.translate(b.position.x+f.ox,b.position.y+f.oy);if(f.th)ctx.rotate(f.th);ctx.scale(s,s);
  ctx.fillStyle=COL[f.t];rr(-25,-13,50,26,f.t=='h'?3:6);ctx.fill();
  if(f.t=='h'){ctx.strokeStyle='rgba(0,0,0,.35)';ctx.lineWidth=4;ctx.stroke()}
  if(f.t=='b'){ctx.strokeStyle='#fff';ctx.lineWidth=2;rr(-21,-9,42,18,4);ctx.stroke()}
  if(f.t=='c'){ctx.fillStyle='#c98f00';ctx.beginPath();ctx.arc(0,0,10,0,6.283);ctx.fill()}
  if(f.t=='u'){ctx.strokeStyle='#ffc233';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(-14,-7);ctx.lineTo(14,7);ctx.moveTo(14,-7);ctx.lineTo(-14,7);ctx.stroke()}
  else{
   if(r<.7){ctx.strokeStyle='rgba(0,0,0,.4)';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(-9,-13);ctx.lineTo(-3,-2);ctx.lineTo(-11,13);if(r<.35){ctx.moveTo(11,-13);ctx.lineTo(5,3);ctx.lineTo(13,13)}ctx.stroke()}
   ctx.fillStyle=f.t=='n'||f.t=='c'?'#12161d':'#fff';ctx.font='700 13px "Chakra Petch",sans-serif';ctx.fillText(fmt(Math.ceil(f.hp)),0,1)}
  if(f.fl>.05){ctx.globalAlpha=f.fl*.7;ctx.fillStyle='#fff';rr(-25,-13,50,26,6);ctx.fill()}
  ctx.restore();
 }
 ImpactManager.render(ctx);
 if(phase==='expand'){const t=Math.min(1,phT/expDur),a=.55+.35*Math.sin(phT/55);ctx.strokeStyle='#3ec1d3';ctx.lineWidth=4;ctx.globalAlpha=(1-t*.7)*a;ctx.strokeRect(-2,-2,W+4,H+4);ctx.lineWidth=10;ctx.globalAlpha=.22*(1-t);ctx.strokeRect(-5,-5,W+10,H+10);ctx.globalAlpha=1}
 launcher();
 if(!ball&&lk<0){ctx.setLineDash([4,8]);ctx.strokeStyle='#ffc233';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(LX+aim.x*MZ,LY+aim.y*MZ);ctx.lineTo(LX+aim.x*190,LY+aim.y*190);ctx.stroke();ctx.setLineDash([])}
 for(const p of PS){if(p.l<=0)continue;ctx.globalAlpha=p.l;ctx.fillStyle=p.c;ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.a);ctx.fillRect(-p.s/2,-p.s/2,p.s,p.s);ctx.restore()}
 ctx.lineWidth=2;for(const o of RG){if(o.l<=0)continue;ctx.strokeStyle=o.h<0?'#fff':'hsl('+((o.h+cHue)%360)+' 95% 62%)';ctx.globalAlpha=o.l*.8;ctx.beginPath();ctx.arc(o.x,o.y,o.r*(1-o.l*o.l)+2,0,6.283);ctx.stroke()}
 if(ball){
  drawTrail();
  ctx.globalAlpha=1;
  const v=ball.velocity,sp=Math.hypot(v.x,v.y),stv=1+sp/(spd()*1.25)*.25-sq*.15,sw=1/stv+sq*.2;sq*=.84;
  ctx.save();ctx.translate(ball.position.x,ball.position.y);ctx.rotate(Math.atan2(v.y,v.x));ctx.scale(stv,sw);
  ctx.fillStyle='#ffc233';ctx.beginPath();ctx.arc(0,0,R,0,6.283);ctx.fill();
  ctx.strokeStyle='#fff';ctx.lineWidth=2;ctx.beginPath();ctx.arc(0,0,R-1,0,6.283);ctx.stroke();
  ctx.fillStyle='#ff8a1f';ctx.beginPath();ctx.arc(0,0,3.6,0,6.283);ctx.fill();
  ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(-3,-3,1.6,0,6.283);ctx.fill();ctx.restore();
 }
 for(const o of TX){if(o.l<=0)continue;const e=1-o.l,k=1+Math.sin(Math.min(e*4,1)*3.14)*.4;ctx.globalAlpha=Math.min(1,o.l*1.6);ctx.fillStyle=o.c=='rb'?'hsl('+((cHue+o.l*200)%360).toFixed(0)+' 95% 62%)':o.c;ctx.font='700 '+(o.big?22:12)*k+'px "Chakra Petch",sans-serif';ctx.fillText(o.num===undefined?o.t:o.pre+fmt(e>=.27?o.num:Math.round(o.num*(1-Math.pow(1-e/.27,3)))),o.x,o.y-(1-(1-e)*(1-e))*26)}
 ctx.globalAlpha=1;
}

/* ---------- Loop ---------- */
function stepSim(){
 if(springing.length)updateSprings();
 simT+=STEP;ImpactManager.update(STEP);
 if(phase!=='play')phaseStep();
 if(lk>=0){lk++;if(lk==4)spawnBall();if(lk>26)lk=-1}
 ang+=(Math.atan2(aim.y,aim.x)-ang)*.3*(lk>=0?0:1);
 if(ball){
  for(let i=0;i<N;i++){Engine.update(eng,STEP/N);post();if(!ball)break}
  if(ball){
   TR[tp*2]=ball.position.x;TR[tp*2+1]=ball.position.y;tp=(tp+1)%TN;idle+=STEP/1000;
   if(++st%90==0){if(Math.hypot(ball.position.x-lp.x,ball.position.y-lp.y)<30)idle=Math.max(idle,3.5);lp={x:ball.position.x,y:ball.position.y}}
   if(idle>3&&++tick%24==0)nudge();
  }
 }else{post();if(auto&&lk<0&&(wait-=STEP)<=0)launch()}
 cvo=(cvo+(ball?.5:.15))%16;rec*=.86;flash*=.8;
 if(comboT>0&&(comboT-=STEP/1000)<=0&&combo){combo=0;setCombo()}
 for(const p of PS){if(p.l<=0)continue;p.x+=p.vx;p.y+=p.vy;p.vx*=.95;p.vy*=.95;p.a+=.2;p.l-=.03}
 for(const o of TX)if(o.l>0)o.l-=.018;
 for(const o of RG)if(o.l>0)o.l-=.07;
}
let uiT=0,uiTxt='',uiWave=0,coinsTarget=save.coins,coinsShown=save.coins;const coinsEl=$('#coins'),waveEl=$('#wave'),coinsBox=$('.coins');
coinsEl.textContent=uiTxt=fmt(coinsShown);
/* smooth number: exponential approach (~80 ms time constant), snaps when close; does nothing while the value is steady */
function tweenCoins(dt){
 if(coinsShown===save.coins)return;
 const d=save.coins-coinsShown;
 if(Math.abs(d)<.5)coinsShown=save.coins;else coinsShown+=d*(1-Math.exp(-Math.min(dt,100)/80));
 const t=fmt(coinsShown);if(t!==uiTxt){uiTxt=t;coinsEl.textContent=t}
}
function ui(now){
 if(now-uiT<90)return;uiT=now;dirty=false;
 if(save.coins>coinsTarget)coinsBox.animate([{transform:'scale(1.08)'},{transform:'scale(1)'}],{duration:160,easing:'ease-out'});
 coinsTarget=save.coins;
 if(uiWave!==hudWave){uiWave=hudWave;waveEl.textContent='WAVE '+hudWave}
 UP.forEach((u,i)=>{const e=upEls[i],lv=save.lv[u.k],mx=u.max&&lv>=u.max;e.children[1].textContent='Lv '+lv;e.children[2].textContent=mx?'MAX':fmt(cost(u));e.classList.toggle('can',!mx&&save.coins>=cost(u))});
}
let last=performance.now(),acc=0,fSum=0,fN=0;
function frame(t){
 requestAnimationFrame(frame);const dt=t-last;last=t;
 if(!paused){
  acc=Math.min(acc+dt,50);while(acc>=STEP){acc-=STEP;stepSim()}
  /* adaptive resolution: drop render scale if the device cannot hold ~50fps */
  fSum+=Math.min(dt,100);if(++fN==90){if(fSum/fN>20&&dprCap>1){dprCap=Math.max(1,dprCap-.5);resize()}fSum=0;fN=0}
 }
 if(combo>=10&&!paused)rainbowTick(Math.min(dt,50));
 tweenCoins(dt);render();CoinIcon.tick(t);if(dirty)ui(t);
}
requestAnimationFrame(frame);
