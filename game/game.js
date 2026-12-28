"use strict";
/* ---------- Upgrades ---------- */
const UP=[{k:'p',n:'POWER',base:10,g:1.45,c:'#ff6a3d'},{k:'s',n:'SPEED',base:15,g:1.5,max:12,c:'#35c7e0'},{k:'b',n:'BOUNCE',base:12,g:1.45,max:8,c:'#a578ff'},{k:'c',n:'COIN',base:20,g:1.5,c:'#ffc629'},{k:'n',n:'BALLS',base:150,g:5,max:4,c:'#6bdc62'},{k:'x',n:'CRIT',base:60,g:1.6,max:10,c:'#ff4470'}];
const dmg=()=>1+save.lv.p*.75, spd=()=>8+save.lv.s*.5, rest=()=>Math.min(1.02,.86+.02*save.lv.b), cval=()=>1+save.lv.c*.5, nBalls=()=>1+save.lv.n, critP=()=>save.lv.x*.04;
const cost=u=>Math.round(u.base*Math.pow(u.g,save.lv[u.k])),isMax=u=>!!u.max&&save.lv[u.k]>=u.max;
function buy(u){
 if(isMax(u))return false;const c=cost(u);if(save.coins<c){AU.deny();return false}
 AU.play('buy',.9,1+Math.min(.3,save.lv[u.k]*.02));save.coins-=c;save.lv[u.k]++;for(const b of balls)b.restitution=rest();persist();dirty=true;return true;
}

/* ---------- Physics world ---------- */
const eng=Engine.create({positionIterations:8,velocityIterations:6});
eng.gravity.x=0;eng.gravity.y=0;
const wo={isStatic:true,restitution:0,friction:0,frictionStatic:0};
const wL=Bodies.rectangle(-30,300,60,3000,wo),wR=Bodies.rectangle(390,300,60,3000,wo),wT=Bodies.rectangle(180,-30,1600,60,wo);
Composite.add(eng.world,[wL,wR,wT]);
function syncWalls(){Body.setPosition(wL,{x:-30,y:H/2});Body.setPosition(wR,{x:W+30,y:H/2});Body.setPosition(wT,{x:W/2,y:-30})}
const MAX_BALLS=10,POKES=3,POKE_EVERY=6,FEVER_MS=8000;
let balls=[],births=[],blocks=[],dead=[],booms=[],boss=null,bossT=0,spitT=0,alive=0,wave=save.st.wave,combo=0,comboT=0,best=0,aim={x:.25,y:-.97},dragging=false,auto=false,wait=0,dirty=true,lk=-1,fa={x:0,y:-1},ang=-1.3,rec=0,shk=0,runDirty=false,started=false;
let pokes=POKES,pokeN=0,fever=0,feverT=0,slow=1,slowT=0,camZ=1,camX=0,camY=0,lid=1,lidT=1,card=null,comboPop=0;

/* ---------- Play area & waves ---------- */
const BASE_W=360,BASE_H=600,MAX_W=504,MAX_H=768,EXP_W=24,EXP_H=28;
const MAX_BLOCKS=56,FILL0=.46,FILL_STEP=.03,FILL_MAX=.7,COMBO_T=3,CLEAR_MS=900,CARD_MS=1100,BOSS_CARD_MS=1900,OPEN_MS=450,BOSS_SPIT=6;
const baseHp=w=>Math.max(2,Math.round(2*Math.pow(1.08,w-1)));
const bossHp=w=>baseHp(w)*(35+w*4);
const areaFor=w=>({w:Math.min(BASE_W+(w-1)*EXP_W,MAX_W),h:Math.min(BASE_H+(w-1)*EXP_H,MAX_H)});
function setArea(a,refresh=true){W=a.w;H=a.h;LX=W/2;LY=H-26;syncWalls();if(refresh){fit();drawBg()}}
/* title -> open -> play -> clear -> shut (eyelids close, new wave is built behind them) -> open -> play */
let phase='title',phT=0,hudWave=wave;
const grid=()=>{const cols=Math.floor((W-24)/56),rows=Math.floor((H*.5-72)/34)+1;return{cols,rows,x0:(W-cols*56)/2+28}};
function rollType(){
 const q=Math.random();let t=q<.56?'n':q<.70?'h':q<.80?'c':q<.88?'b':q<.93?'x':q<.96?'s':'u';
 if((t==='x'&&wave<3)||(t==='s'&&wave<2))t='n';return t;
}
function addBlock(x,y,t){
 const base=baseHp(wave),b=Bodies.rectangle(x,y,50,26,{isStatic:true,restitution:t=='b'?1.35:0,friction:0,frictionStatic:0,label:'block'});
 const hp=t=='h'?base*3:t=='u'?Infinity:base;
 b.bf={t,hp,max:hp,fl:0,dead:false,ap:0,ox:0,oy:0,vx:0,vy:0,th:0,vth:0,st:0,sn:0};if(t!='u')alive++;
 blocks.push(b);Composite.add(eng.world,b);return b;
}
function spawnWave(){
 springing.length=0;booms.length=0;dead.length=0;blocks.forEach(b=>Composite.remove(eng.world,b));blocks=[];boss=null;alive=0;runDirty=false;
 const bw=isBoss(wave),fill=bw?.3:Math.min(FILL_MAX,FILL0+FILL_STEP*Math.floor((wave-1)/2)),{cols,rows,x0}=grid();
 if(bw){
  const hp=bossHp(wave);boss=Bodies.rectangle(W/2,92,BOSS_W-6,BOSS_H-6,{isStatic:true,restitution:.2,friction:0,frictionStatic:0,label:'block',chamfer:{radius:26}});
  boss.bf={t:'B',hp,max:hp,fl:0,dead:false,ap:0,ox:0,oy:0,vx:0,vy:0,th:0,vth:0,st:0,sn:0};bossT=0;spitT=BOSS_SPIT;alive++;blocks.push(boss);Composite.add(eng.world,boss);
 }
 const cells=[];for(let r=bw?4:0;r<rows+(bw?1:0);r++)for(let c=0;c<cols;c++)cells.push([r,c]);
 for(let i=cells.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[cells[i],cells[j]]=[cells[j],cells[i]]}
 let n=0,un=0;const maxU=Math.max(1,Math.floor(cells.length*.04));
 for(const [r,c] of cells){
  if(n>=MAX_BLOCKS)break;if(Math.random()>fill)continue;
  let t=rollType();if(t=='u'&&(un>=maxU||bw))t='n';if(t=='u')un++;
  addBlock(x0+c*56,72+r*34,t);n++;
 }
 if(!alive)spawnWave();
}
/* the boss coughs up a helper into a free cell now and then */
function bossSpit(){
 const {cols,rows,x0}=grid();if(blocks.length>16)return;
 for(let k=0;k<12;k++){
  const x=x0+Math.floor(Math.random()*cols)*56,y=72+(4+Math.floor(Math.random()*(rows-3)))*34;
  if(blocks.some(b=>b!==boss&&Math.abs(b.position.x-x)<50&&Math.abs(b.position.y-y)<26)||balls.some(b=>Math.hypot(b.position.x-x,b.position.y-y)<48))continue;
  const t=['n','n','b','x','c'][Math.floor(Math.random()*5)];addBlock(x,y,t);fx(x,y,6);ring(x,y,26);boss.bf.vy=3;if(boss.bf.st===0){springing.push(boss);boss.bf.st=1}boss.bf.sn=0;return;
 }
}
function setSlow(f,ms,x,y,z){if(calm())return;slow=f;slowT=ms;camX=x;camY=y;camZ=z}
function clearBalls(){for(const b of balls){fx(b.position.x,b.position.y,8);ring(b.position.x,b.position.y,22);Composite.remove(eng.world,b)}balls=[];births=[]}
function waveClear(){
 const wasBoss=isBoss(wave);save.st.combo=Math.max(save.st.combo,best);wave++;save.st.wave=wave;goal('wave',1);if(wasBoss)goal('boss',1);persist();
 clearBalls();lk=-1;phase='clear';phT=0;setGo(false);
 say(wasBoss?gt('bossDown',{name:gt('b'+worldIdx(wave-1))}):gt('clear',{n:wave-1}),'happy');
}
function phaseStep(dt){
 phT+=dt;
 if(phase==='clear'){if(phT>=CLEAR_MS){phase='shut';phT=0;lidT=1;const w=worldIdx(wave),b=isBoss(wave);
   card={big:b?gt('b'+w):gt('wave',{n:wave}),small:b?gt('boss')+', '+gt('wave',{n:wave}):gt('w'+w)};fillCard();if(b){AU.play('hit',1,.35);AU.play('brk',.9,.4)}}}
 else if(phase==='shut'){
  if(lid>.995){if(!card.built){card.built=true;buildWave()}if(phT>=(isBoss(wave)?BOSS_CARD_MS:CARD_MS)){phase='open';phT=0;lidT=0;if(isBoss(wave)){AU.play('hit',1,.45);shk=.8}}}
 }else if(phase==='open'){if(phT>=OPEN_MS){phase='play';wait=700;setGo(true)}}
}
function buildWave(){WD=WORLDS[worldIdx(wave)];theme();setArea(areaFor(wave));hudWave=wave;dirty=true;spawnWave()}
function wake(){                                              /* first tap on the title: the eye opens */
 if(started)return;started=true;AU.unlock();setTimeout(()=>AU.play('shot',.7,.6),60);phase='open';phT=0;lidT=0;card=null;document.body.classList.add('awake');
 if(isBoss(wave))say(gt('bossUp',{name:gt('b'+worldIdx(wave))}),'sorry');
}
setArea(areaFor(wave),false);

Events.on(eng,'collisionStart',e=>{for(const p of e.pairs){
 const a=p.bodyA,b=p.bodyB,bl=a.label==='ball'?a:b.label==='ball'?b:null;if(!bl)continue;const o=bl===a?b:a;if(o.label==='ball')continue;
 AU.play('hit',.7,(o===boss?.6:.95)+Math.random()*.1,balls.length>3?35:0);ImpactManager.fromPair(p,o,bl);bl.bx.sq=1;
 if(o.label=='block')hit(o,faceNormal(p,o,bl),bl);
 else{const v=Math.hypot(bl.velocity.x,bl.velocity.y);wallHit(o===wL?0:o===wT?1:2,o===wT?bl.position.x:bl.position.y,Math.min(7,v*.5))}
}});

/* ---------- Block impact feedback: temporary spring around the rest position (visual only; colliders stay put) ---------- */
/* state: 0 IDLE -> 1 IMPACTED (moving away) -> 2 RETURNING (moving back) -> 0 IDLE. Only hit blocks live in `springing`. */
const SP_K=.30,SP_C=.28,SPA_K=.30,SPA_C=.30,SP_MAX=6,SP_TH_MAX=.07,SP_EPS=.04,SP_MAX_STEPS=90;
function faceNormal(pair,o,ball){
 const c=pair.collision;let nx=c.normal.x,ny=c.normal.y;const l=Math.hypot(nx,ny)||1;nx/=l;ny/=l;
 if(nx*(ball.position.x-o.position.x)+ny*(ball.position.y-o.position.y)<0){nx=-nx;ny=-ny}
 return{x:nx,y:ny};
}
function kickBlock(b,n,ball){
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

function hit(b,n,bl){
 const f=b.bf;if(f.dead)return;
 const v=bl.velocity,hard=Math.hypot(v.x,v.y)/(spd()*1.25)>.9,p=bl.position;
 f.fl=1;ring(p.x,p.y,hard?15:8);kickBlock(b,n,bl);
 if(f.t=='b')Body.setVelocity(bl,{x:v.x*1.12,y:v.y*1.12});
 if(f.t=='u'){fx(p.x,p.y,hard?5:2,TILE.u);return}
 bl.bx.idle=0;runDirty=true;
 const crit=Math.random()<critP(),d=dmg()*(crit?3:1)*(feverT>0?2:1);
 if(crit)pop(b.position.x,b.position.y-22,gt('crit'),15);
 if(feverT<=0){fever=Math.min(1,fever+.012);if(fever>=1)startFever()}
 hurt(b,d,p.x,p.y,hard);
}
const mult=()=>(1+combo*.05)*(feverT>0?2:1);
/* one place where damage happens: balls, bombs and the boss's fall all end up here */
function hurt(b,d,x,y,hard){
 const f=b.bf;if(f.dead||f.t=='u')return;const bx=b.position.x,by=b.position.y,boss_=f.t==='B';
 f.hp-=d;f.fl=1;gain(Math.max(1,Math.floor(cval()*mult()*(f.t=='c'?3:1))));fx(x,y,hard?6:3,MATS[boss_?'h':f.t].c);if(hard)shk=Math.max(shk,.18);
 if(f.hp>0)return;
 f.dead=true;dead.push(b);save.st.broken++;goal('break',1);addCombo();
 if(feverT<=0){fever=Math.min(1,fever+.03);if(fever>=1)startFever()}
 if(++pokeN>=POKE_EVERY){pokeN=0;if(pokes<POKES)pokes++}
 const k=Math.round(f.max*cval()*mult()*(boss_?.7:f.t=='c'?4:1.5));gain(k);pop(bx,by,'+'+fmt(k),boss_?34:13+Math.min(7,combo*.35));
 AU.play('brk',f.t=='h'||boss_?1:.8,Math.min(1.7,.88+combo*.035)*(boss_?.5:1),45);
 coinsFly(bx,by,boss_?26:f.t=='c'?6:2);shatter(b);fx(bx,by,boss_?60:9,MATS[boss_?'h':f.t].c);ring(bx,by,boss_?90:28);shk=Math.max(shk,boss_?1:f.t=='h'?.45:.25);
 if(f.t=='x')booms.push({x:bx,y:by,t:5});
 if(f.t=='s'&&balls.length+births.length<MAX_BALLS){const a=Math.random()*6.283;births.push({x:bx,y:by,vx:Math.cos(a),vy:Math.sin(a)})}
 if(boss_){save.st.boss++;buzz([30,40,80]);setSlow(.18,900,bx,by,1.2);for(const o of blocks)if(o!==b&&o.bf.t!='u'&&!o.bf.dead)booms.push({x:o.position.x,y:o.position.y,t:6+Math.random()*24|0,only:o})}
 else if(alive-dead.length<=0&&!boss){buzz(25);setSlow(.25,420,bx,by,1.18)}
}
const BOOM_R=86;
function boomStep(){
 for(let i=booms.length-1;i>=0;i--){const o=booms[i];if(--o.t>0)continue;booms.splice(i,1);
  if(o.only){hurt(o.only,1e12,o.x,o.y,true);continue}
  blast(o.x,o.y);AU.play('brk',1,.55,30);AU.play('shot',.5,.7,30);shk=Math.max(shk,.5);buzz(12);
  for(const b of blocks.slice()){const dx=b.position.x-o.x,dy=b.position.y-o.y,l=Math.hypot(dx,dy);if(l>1&&l<BOOM_R+(b===boss?50:0)){const f=b.bf;f.vx=dx/l*4;f.vy=dy/l*4;f.sn=0;if(f.st===0){springing.push(b);f.st=1}hurt(b,dmg()*4,b.position.x,b.position.y,true)}}
 }
}
const gain=n=>{save.coins+=n;goal('coin',n);dirty=true};
function addCombo(){
 combo++;comboT=COMBO_T;best=Math.max(best,combo);comboPop=1;goal('combo',combo);
 if(combo===10){pop(W/2,H*.4,gt('rainbow'),28);shk=Math.max(shk,.4);for(let i=0;i<3;i++)ring(W/2,H*.4,40+i*26)}
 else if(combo>10&&combo%10==0){shk=Math.max(shk,.3);pop(W/2,H*.4,'x'+combo,32)}
}
function startFever(){
 fever=1;feverT=FEVER_MS;save.st.fever++;goal('fever',1);pop(W/2,H*.36,gt('fever'),44);shk=.7;buzz([15,30,15,30,40]);
 for(let i=0;i<5;i++)setTimeout(()=>AU.play('buy',.6,.8+i*.18),i*70);for(let i=0;i<4;i++)ring(W/2,H*.36,40+i*34);
}

/* ---------- Launch, pull, drain ---------- */
function launch(){
 if(balls.length||births.length||lk>=0||paused||phase!=='play')return;
 fa={x:aim.x,y:aim.y};ang=Math.atan2(fa.y,fa.x);lk=0;save.st.runs++;pokes=POKES;pokeN=0;setGo(false);buzz(8);if(save.tut<1){save.tut=1;hint()}
}
function makeBall(x,y,vx,vy){
 const b=Bodies.circle(x,y,R,{restitution:rest(),friction:0,frictionStatic:0,frictionAir:0,inertia:Infinity,label:'ball',slop:.01,collisionFilter:{group:-1}});
 b.bx={idle:0,sq:0,tr:new Float32Array(TN*2),tp:0,tl:6,st:0,lx:x,ly:y,roll:0};for(let i=0;i<TN;i++){b.bx.tr[i*2]=x;b.bx.tr[i*2+1]=y}
 Composite.add(eng.world,b);Body.setVelocity(b,{x:vx*spd(),y:vy*spd()});balls.push(b);
}
function spit(){                                             /* the whole salvo leaves as a small fan */
 const n=nBalls(),mx=LX+fa.x*MZ,my=LY+fa.y*MZ,a=Math.atan2(fa.y,fa.x);
 for(let i=0;i<n;i++){let q=a+(i-(n-1)/2)*.13;q=Math.max(-2.94,Math.min(-.2,q));makeBall(mx,my,Math.cos(q),Math.sin(q))}
 AU.play('shot',.9,.97+Math.random()*.06);rec=1;shk=Math.max(shk,.15);fx(mx,my,6);
}
/* tap during flight: every ball swerves to the finger. Three charges, refilled by breaking blocks */
function poke(x,y){
 if(!balls.length||phase!=='play')return;if(pokes<=0){AU.deny();return}
 pokes--;goal('poke',1);if(save.tut<4){save.tut++;hint()}
 for(const b of balls){const dx=x-b.position.x,dy=y-b.position.y,l=Math.hypot(dx,dy)||1,s=spd()*1.2;Body.setVelocity(b,{x:dx/l*s,y:dy/l*s});b.bx.idle=0;b.bx.sq=1}
 AU.play('click',1,.6);AU.play('shot',.35,1.6);buzz(10);PK.l=1;PK.x=x;PK.y=y;ring(x,y,40);
}
const PK={l:0,x:0,y:0};
function drain(b){
 
 Composite.remove(eng.world,b);balls.splice(balls.indexOf(b),1);if(balls.length||births.length)return;
 combo=0;save.st.combo=Math.max(save.st.combo,best);persist();setGo(true);wait=700;gulp=1;AU.play('click',.5,.45);
}
let gulp=0;
/* Anti-stagnation: tiny curve toward the nearest breakable block, applied only after 3s without damage */
function nudge(ball){
 const v=ball.velocity,k=Math.min(1,(ball.bx.idle-3)/6);let tx=0,ty=-1,bd=1e9;
 for(const b of blocks){if(b.bf.t=='u')continue;const dx=b.position.x-ball.position.x,dy=b.position.y-ball.position.y,d=dx*dx+dy*dy;if(d<bd){bd=d;tx=dx;ty=dy}}
 let da=Math.atan2(ty,tx)-Math.atan2(v.y,v.x);da=Math.atan2(Math.sin(da),Math.cos(da));
 const t=Math.max(-1,Math.min(1,da))*(.025+.05*k)+(Math.random()-.5)*.03,c=Math.cos(t),n=Math.sin(t);
 Body.setVelocity(ball,{x:v.x*c-v.y*n,y:v.x*n+v.y*c});
}
function restart(){
 for(const b of balls)Composite.remove(eng.world,b);balls=[];births=[];
 lk=-1;rec=0;shk=0;combo=0;comboT=0;best=0;slowT=0;slow=camZ=1;
 for(const a of [PS,TX,RG,CF,EF])a.forEach(o=>o.l=0);BL.l=0;ImpactManager.clear();
 phase='play';phT=0;lidT=0;card=null;WD=WORLDS[worldIdx(wave)];theme();setArea(areaFor(wave));hudWave=wave;dirty=true;spawnWave();persist();setGo(true);wait=700;
}
/* Substep post-process: keeps speed consistent, prevents flat loops, flushes removals */
function post(){
 while(dead.length){const b=dead.pop();Composite.remove(eng.world,b);const i=blocks.indexOf(b);if(i>=0)blocks.splice(i,1);if(b===boss)boss=null;if(--alive<=0&&phase==='play'){waveClear();return}}
 while(births.length){const q=births.pop();makeBall(q.x,q.y,q.vx,q.vy);ring(q.x,q.y,24)}
 const t=spd();
 for(let i=balls.length-1;i>=0;i--){
  const ball=balls[i],v=ball.velocity;let s=Math.hypot(v.x,v.y),x=v.x,y=v.y;
  if(s<1e-3){x=0;y=-1;s=1}
  const lo=t*.8,hi=t*1.25,k=s<lo?lo/s:s>hi?hi/s:1;x*=k;y*=k;
  const m=Math.hypot(x,y),mn=m*.22;let ch=k!=1;
  if(Math.abs(y)<mn){y=(y<0?-1:1)*mn;ch=true}
  if(ch)Body.setVelocity(ball,{x,y});
  if(ball.position.y>H+R*4)drain(ball);
 }
}

/* ---------- Effects (pooled) ---------- */
const mk=(n,o)=>Array.from({length:n},()=>({l:0,x:0,y:0,...o}));
const PS=mk(200,{vx:0,vy:0,s:0,t:0,c:'#ffffff'}),TX=mk(24,{t:'',z:12}),RG=mk(20,{r:0}),CF=mk(48,{sx:0,sy:0,mx:0,my:0,d:0}),EF=mk(96,{vx:0,vy:0,t:'n',q:0,a:0,w:0}),BL={l:0,x:0,y:0};
const take=(pool,n,f)=>{for(const p of pool){if(n<=0)break;if(p.l>0)continue;n--;p.l=1;f(p)}};
function fx(x,y,n,c){c=c||HOT;take(PS,n,p=>{const a=Math.random()*6.283,v=.8+Math.random()*4;p.x=x;p.y=y;p.vx=Math.cos(a)*v;p.vy=Math.sin(a)*v;p.s=1.3+Math.random()*2.4;p.t=Math.random();p.c=c})}
function ring(x,y,r){take(RG,1,o=>{o.x=x;o.y=y;o.r=r})}
function pop(x,y,t,z){take(TX,1,o=>{o.x=Math.max(40,Math.min(W-40,x));o.y=y;o.t=t;o.z=z})}
/* a broken tile comes apart into its own four quarters */
function shatter(b){let q=0;const p=b.position,big=b===boss;take(EF,big?24:4,o=>{const i=q++;o.q=i%4;o.t=big?'h':b.bf.t;const sx=o.q%2?1:-1,sy=o.q>1?1:-1;o.x=p.x+(big?(Math.random()-.5)*110:sx*12.5);o.y=p.y+(big?(Math.random()-.5)*60:sy*6.5);o.vx=sx*(.6+Math.random()*2.2)+b.bf.vx*.3;o.vy=sy*(.6+Math.random())-1.4+b.bf.vy*.3;o.a=0;o.w=(Math.random()-.5)*.16})}
function coinsFly(x,y,n){let i=0;take(CF,n,o=>{o.sx=x;o.sy=y;o.mx=x+(Math.random()-.5)*120;o.my=y+30+Math.random()*50;o.d=-(i++)*.05})}
function blast(x,y){BL.l=1;BL.x=x;BL.y=y;fx(x,y,22,TILE.x)}

/* ---------- Input ---------- */
const toWorld=e=>{const r=cv.getBoundingClientRect();return{x:(e.clientX-r.left-ox)/sc,y:(e.clientY-r.top-oy)/sc}};
function aimTo(e){const q=toWorld(e),px=q.x-LX,py=q.y-LY,l=Math.hypot(px,py)||1;let x=px/l,y=py/l;if(y>-.2){y=-.2;x=(x<0?-1:1)*.9798}aim={x,y}}
cv.addEventListener('pointerdown',e=>{
 if(!started){wake();return}if(paused)return;
 if(balls.length){const q=toWorld(e);poke(Math.max(0,Math.min(W,q.x)),Math.max(0,Math.min(H,q.y)));return}
 dragging=true;cv.setPointerCapture(e.pointerId);aimTo(e)});
cv.addEventListener('pointermove',e=>{if(dragging)aimTo(e)});
cv.addEventListener('pointerup',()=>{if(dragging&&!paused)launch();dragging=false});
cv.addEventListener('pointercancel',()=>{dragging=false});
/* where the shot will go: follows wall bounces, stops at the first block */
const AP=new Float32Array(120);let apN=0;
function traceAim(){
 let x=LX+aim.x*MZ,y=LY+aim.y*MZ,dx=aim.x,dy=aim.y,n=0,run=0,left=430;
 while(left>0&&n<58){
  x+=dx*4;y+=dy*4;left-=4;run+=4;
  if(x<R&&dx<0||x>W-R&&dx>0)dx=-dx;if(y<R&&dy<0)dy=-dy;
  let h=false;for(const b of blocks){const q=b.position,hw=(b===boss?BOSS_W/2:25)+R-2,hh=(b===boss?BOSS_H/2:13)+R-2;if(Math.abs(x-q.x)<hw&&Math.abs(y-q.y)<hh){h=true;break}}
  if(run>=16||h){run=0;AP[n*2]=x;AP[n*2+1]=y;n++}if(h)break;
 }
 apN=n;
}

/* ---------- Layout ---------- */
const M=20,TN=32,MZ=48;
let cw=1,ch=1,dpr=1,sc=1,ox=0,oy=0,dprCap=3;
function resize(){const r=cv.getBoundingClientRect();if(r.width<2||r.height<2)return;dpr=Math.min(devicePixelRatio||1,dprCap);cw=r.width;ch=r.height;cv.width=Math.round(cw*dpr);cv.height=Math.round(ch*dpr);fit();drawBg()}
function fit(){sc=Math.min(cw/(W+2*M),ch/(H+2*M+2));ox=(cw-W*sc)/2;oy=Math.max(M*sc,ch-(H+20)*sc)}          /* bottom-aligned: the launcher sits right above its button */

/* ---------- Ball trail: position history -> speed-scaled length -> tapered ribbon with alpha falloff ---------- */
const TP=new Float32Array((TN+1)*2),TW=new Float32Array((TN+1)*2);
function drawTrail(ball){
 const B=ball.bx,TR=B.tr,v=ball.velocity,sr=Math.min(1,Math.hypot(v.x,v.y)/(spd()*1.25)),want=7+sr*(TN-9);B.tl+=(want-B.tl)*.12;
 let n=0;TP[0]=ball.position.x;TP[1]=ball.position.y;n=1;const cnt=Math.min(TN,Math.round(B.tl));
 for(let k=0;k<cnt;k++){const idx=(B.tp-1-k+TN*2)%TN,x=TR[idx*2],y=TR[idx*2+1],dx=x-TP[(n-1)*2],dy=y-TP[(n-1)*2+1];if(dx*dx+dy*dy<1.2)continue;TP[n*2]=x;TP[n*2+1]=y;n++}
 if(n<3)return;let px=0,py=-1;
 for(let i=0;i<n;i++){const a=Math.max(0,i-1),b=Math.min(n-1,i+1);let dx=TP[a*2]-TP[b*2],dy=TP[a*2+1]-TP[b*2+1];const l=Math.hypot(dx,dy);if(l>1e-3){px=-dy/l;py=dx/l}const t=i/(n-1),w=R*.92*Math.pow(1-t,1.35)+.15;TW[i*2]=px*w;TW[i*2+1]=py*w}
 const hx=TP[0],hy=TP[1],tx=TP[(n-1)*2],ty=TP[(n-1)*2+1];
 const pass=(s,c0,c1)=>{const g=ctx.createLinearGradient(hx,hy,tx,ty);g.addColorStop(0,c0);g.addColorStop(1,c1);ctx.fillStyle=g;ctx.beginPath();ctx.moveTo(TP[0]+TW[0]*s,TP[1]+TW[1]*s);for(let i=1;i<n;i++)ctx.lineTo(TP[i*2]+TW[i*2]*s,TP[i*2+1]+TW[i*2+1]*s);for(let i=n-1;i>=0;i--)ctx.lineTo(TP[i*2]-TW[i*2]*s,TP[i*2+1]-TW[i*2+1]*s);ctx.closePath();ctx.fill()};
 ctx.globalAlpha=1;const c=floodK>.5?'#ffffff':trailCol();pass(1,mix(c,.5),mix(c,0));pass(.5,mix(c,.6),mix(c,0));
}

/* ---------- Render ---------- */
/* launcher: a porcelain dome with a short barrel; the ball waits in its mouth */
function barrel(now){
 const m=glaze(WD.main),idle=!balls.length&&lk<0,suck=lk>=0&&lk<6?lk/6:0,L=40-rec*9-suck*6,K=dpr*sc;
 ctx.save();ctx.translate(LX,LY+16);ctx.rotate(ang+1.5708);
 ctx.fillStyle=m.e;rr(ctx,-15,-L-6,30,L+6,[8,8,2,2]);ctx.fill();ctx.fillStyle=m.b;rr(ctx,-13.2,-L-4.4,26.4,L+6,[6.5,6.5,1,1]);ctx.fill();ctx.fillStyle=m.a;rr(ctx,-10,-L+8,5,L-8,2.5);ctx.fill();
 ctx.fillStyle='#fff';ctx.fillRect(-13.2,-L+7,26.4,3);ctx.fillStyle=drop(WD.main,.62);rr(ctx,-10.5,-L-3.4,21,5.4+suck*4,2.7);ctx.fill();
 if(idle&&phase==='play'){ctx.translate(0,-L-6);ctx.rotate(-ang-1.5708);drawBall(ctx,R*.95,{x:aim.x,y:aim.y},now)}
 ctx.restore();
 ctx.save();ctx.translate(LX,LY+22);ctx.shadowColor=mix(WD.dark?'#04020f':WD.ink,.3);ctx.shadowBlur=5*K;ctx.shadowOffsetY=2*K;ctx.fillStyle=m.e;dot(ctx,0,0,26);ctx.fill();ctx.shadowColor='transparent';const g=ctx.createLinearGradient(0,-24,0,20);g.addColorStop(0,m.a);g.addColorStop(.6,m.b);ctx.fillStyle=g;dot(ctx,0,0,24);ctx.fill();ctx.fillStyle='rgba(255,255,255,.55)';ctx.beginPath();ctx.ellipse(-9,-13,6,3.2,-.6,0,6.2832);ctx.fill();ctx.restore();
}
/* front edge of the tray: balls that fall slip under it */
function lip(){
 const y=H+8;ctx.save();ctx.shadowColor=WD.dark?'rgba(4,2,20,.6)':mix(WD.ink,.24);ctx.shadowBlur=6*dpr*sc;ctx.shadowOffsetY=-2*dpr*sc;ctx.fillStyle=WD.frame;rr(ctx,-ox/sc-20,y,cw/sc+40,120,0);ctx.fill();ctx.restore();
 if(gulp>.02){const k=1-gulp;ctx.strokeStyle=mix(WD.ink,gulp*.5);ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(LX-W*.5*k,y);ctx.lineTo(LX+W*.5*k,y);ctx.stroke()}
}
/* fever meter: a bead that slides along a groove above the tray */
function meter(now){
 const x0=14,x1=W-14,y=-9.5,on=feverT>0,p=on?feverT/FEVER_MS:fever,x=x0+(x1-x0)*p;ctx.lineCap='round';
 ctx.strokeStyle=WD.deep;ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(x0,y);ctx.lineTo(x1,y);ctx.stroke();ctx.strokeStyle=HOT;ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(x0,y);ctx.lineTo(x,y);ctx.stroke();
 ctx.save();ctx.translate(x,y);const r=6+(on&&!calm()?Math.sin(now/90)*.8:0);ctx.fillStyle='#fff';dot(ctx,0,0,r+1.4);ctx.fill();orb(ctx,r,HOT);ctx.restore();
}
/* fever floods the tray with colour from the launcher up; it drains the same way */
function flood(now){
 if(floodK<=0)return;const e=calm()?1:1-Math.pow(1-floodK,3);
 const g=ctx.createLinearGradient(0,0,0,H);g.addColorStop(0,'#ff2f6d');g.addColorStop(1,'#ff9a2e');ctx.fillStyle=g;dot(ctx,LX,LY,Math.hypot(W/2,H)*1.03*e);ctx.fill();
 if(!calm()){ctx.save();dot(ctx,LX,LY,Math.hypot(W/2,H)*1.03*e);ctx.clip();ctx.strokeStyle='rgba(255,255,255,.16)';ctx.lineWidth=16;const o=(now/16)%70;for(let i=0;i<14;i++){dot(ctx,LX,LY,o+i*70);ctx.stroke()}ctx.restore()}
}
const ALL4=[[0,0],[1,0],[0,1],[1,1]];
function render(now){
 const calmed=calm(),hotT=floodK>.5,K=dpr*sc,ik=hotT?'#ffffff':WD.ink,sh=calmed?0:shk,sx=sh>.01?(Math.random()-.5)*sh*4*dpr:0,sy=sh>.01?(Math.random()-.5)*sh*4*dpr:0;shk*=.86;
 ctx.setTransform(1,0,0,1,0,0);ctx.globalAlpha=1;ctx.fillStyle=WD.frame;ctx.fillRect(0,0,cv.width,cv.height);
 const z=1+(camZ-1)*camK,fxp=(ox+camX*sc)*dpr,fyp=(oy+camY*sc)*dpr;ctx.setTransform(z,0,0,z,(1-z)*fxp+sx,(1-z)*fyp+sy);ctx.drawImage(bgc,0,0);
 ctx.transform(dpr*sc,0,0,dpr*sc,dpr*ox,dpr*oy);ctx.textAlign='center';ctx.textBaseline='middle';
 ctx.save();trayPath(ctx);ctx.clip();flood(now);
 if(combo>1){                                                 /* the combo is pressed into the tray; it empties with the timer */
  const s=190,t=String(combo),hot=combo>=10,cc=hotT?'#ffffff':hot?HOT:WD.main,q=Math.max(0,comboT/COMBO_T);ctx.save();ctx.translate(W/2,H*.69);ctx.font=(hot?700:500)+' '+s+'px '+FONT;const k=1+comboPop*.1,tw=ctx.measureText(t).width,fs=Math.min(1,(W-50)/tw)*k;ctx.scale(fs,fs);
  ctx.fillStyle=mix(cc,hotT?.22:.13);ctx.fillText(t,0,0);ctx.beginPath();ctx.rect(-500,s*.42-s*.84*q,1000,s*.84*q);ctx.clip();ctx.fillStyle=mix(cc,hot?.85:.38);ctx.fillText(t,0,0);ctx.restore()}
 drawWalls(ctx);
 for(const o of EF){if(o.l<=0)continue;const c=SPR[o.t],a=ALL4[o.q],w=c.width/2,h=c.height/2,dw=c.width/sprK/2,dh=c.height/sprK/2;ctx.save();ctx.globalAlpha=Math.min(1,o.l*1.8);ctx.translate(o.x,o.y);ctx.rotate(o.a);const k=.55+.45*o.l;ctx.scale(k,k);ctx.drawImage(c,a[0]*w,a[1]*h,w,h,a[0]?-12.5:12.5-dw,a[1]?-6.5:6.5-dh,dw,dh);ctx.restore()}ctx.globalAlpha=1;
 for(const b of blocks){
  const f=b.bf;if(f.ap<1)f.ap=Math.min(1,f.ap+.045);const e=f.ap,k=e>=1?1:1-Math.pow(1-e,3);f.fl*=.86;if(f.fl<.02)f.fl=0;
  ctx.save();ctx.globalAlpha=k;let X=b.position.x+f.ox,Y=b.position.y+f.oy-(1-k)*14;
  if(b!==boss){X=(Math.round(X*K+dpr*ox)-dpr*ox)/K;Y=(Math.round(Y*K+dpr*oy)-dpr*oy)/K}                /* land on whole device pixels */
  ctx.translate(X,Y);if(f.th)ctx.rotate(f.th);const s=(.9+.1*k)*(1-f.fl*.05);if(s<.999)ctx.scale(s,s);
  if(b===boss){drawBoss(ctx,b,f,now);ctx.restore();continue}
  const spr=SPR[f.t],sw=spr.width/sprK,shh=spr.height/sprK;ctx.drawImage(spr,-sw/2,-shh/2,sw,shh);
  const tx=MATS[f.t].t;
  if(f.t!='u'){
   const r=f.hp/f.max,t=fmt(Math.ceil(f.hp));ctx.fillStyle=tx;const side=NUM_X[f.t]?1:0;ctx.font='700 '+(t.length>3?(side?10:13):t.length>2?(side?12:15):side?15:17)+'px '+FONT;ctx.fillText(t,NUM_X[f.t],r<1?-1.2:.5);
   if(r<1){const w=34;ctx.globalAlpha=k*.3;rr(ctx,-w/2,7.6,w,2.6,1.3);ctx.fill();ctx.globalAlpha=k;rr(ctx,-w/2,7.6,Math.max(2.6,w*r),2.6,1.3);ctx.fill()}                 /* health left */
  }
  if(f.fl>.1){ctx.globalAlpha=f.fl*.55*k;ctx.fillStyle='#fff';rr(ctx,-25,-13,50,26,f.t==='b'?13:7);ctx.fill()}
  ctx.restore();
 }
 ctx.globalAlpha=1;ImpactManager.render(ctx);
 if(BL.l>0){const k=1-BL.l,r=BOOM_R*(1-Math.pow(1-k,3));ctx.fillStyle=mix(TILE.x,BL.l*.4);dot(ctx,BL.x,BL.y,r);ctx.fill();ctx.strokeStyle=mix(TILE.x,BL.l);ctx.lineWidth=1+BL.l*5;ctx.stroke()}
 if(!balls.length&&lk<0&&phase==='play'&&!paused){traceAim();const fl=calmed?0:(now/420)%1;for(let i=0;i<apN;i++){const k=1-i/apN;ctx.fillStyle=mix(hotT?'#ffffff':WD.main,Math.min(1,(.35+.55*k)*(1+.6*Math.max(0,1-Math.abs(i/apN-fl)*7))));dot(ctx,AP[i*2],AP[i*2+1],1.4+1.9*k);ctx.fill()}}
 if(PK.l>0){ctx.strokeStyle=mix(hotT?'#ffffff':HOT,PK.l*.8);ctx.lineWidth=2.6;for(const q of [1,.6]){dot(ctx,PK.x,PK.y,46*PK.l*q+3);ctx.stroke()}ctx.fillStyle=mix(hotT?'#ffffff':HOT,PK.l);dot(ctx,PK.x,PK.y,3);ctx.fill()}
 for(const p of PS){if(p.l<=0)continue;ctx.fillStyle=mix(p.t<.3?'#ffffff':p.c,Math.min(1,p.l*1.4));dot(ctx,p.x,p.y,p.s*(.4+.6*p.l));ctx.fill()}
 for(const o of RG){if(o.l<=0)continue;ctx.lineWidth=.8+2.2*o.l;ctx.strokeStyle=mix(ik,o.l*.6);dot(ctx,o.x,o.y,o.r*(1-o.l*o.l)+2);ctx.stroke()}
 barrel(now);
 for(const b of balls){
  drawTrail(b);const v=b.velocity,B=b.bx,sp=Math.hypot(v.x,v.y),st=1+sp/(spd()*1.25)*.14-B.sq*.26,a=Math.atan2(v.y,v.x);B.sq*=.84;
  ctx.save();ctx.translate(b.position.x,b.position.y);ctx.rotate(a);ctx.scale(st,1/st);ctx.rotate(-a+(['melon','rice','moon','disco'].includes(save.skin)?B.roll:0));drawBall(ctx,R,{x:v.x/sp||0,y:v.y/sp||0},now);ctx.restore();
 }
 for(const o of TX){if(o.l<=0)continue;const e=1-o.l,k=e<.12?.6+.4*e/.12:1;ctx.globalAlpha=Math.min(1,o.l*2.4);let q=o.z*k;ctx.font='700 '+q+'px '+FONT;const w=ctx.measureText(o.t).width;if(w>W-30)q*=(W-30)/w;softText(ctx,o.t,o.x,o.y-(1-(1-e)*(1-e))*22,q)}ctx.globalAlpha=1;
 ctx.restore();
 lip();meter(now);
 if(balls.length||lk>=0)for(let i=0;i<POKES;i++){const x=LX+(i-1)*13,y=H+LIP_DOT;ctx.fillStyle=i<pokes?HOT:mix(WD.ink,.22);dot(ctx,x,y,i<pokes?3.4:2.6);ctx.fill()}
 for(const o of CF){if(o.l<=0||o.d<0)continue;const t=o.d,u=1-t,ex=(26-ox)/sc,ey=(-14-oy)/sc,x=u*u*o.sx+2*u*t*o.mx+t*t*ex,y=u*u*o.sy+2*u*t*o.my+t*t*ey,w=Math.abs(Math.cos(t*12))*5+.8;ctx.beginPath();ctx.ellipse(x,y,w,5.6,0,0,6.2832);ctx.fillStyle='#ffca3a';ctx.fill();ctx.strokeStyle='#b87400';ctx.lineWidth=1.3;ctx.stroke()}
 ctx.setTransform(dpr,0,0,dpr,0,0);drawPlates(ctx,lid);if(SAY.l>0)hype();
}
const LIP_DOT=14;
/* BOBAI leans in from the side to call the big moments */
const SAY={l:0,t:'',e:'idle',p:0};
function say(t,e){SAY.l=1;SAY.t=t;SAY.e=e;SAY.p=0}
function hype(){
 const k=SAY.p<.24?SAY.p/.24:SAY.l<.3?SAY.l/.3:1,e=1-Math.pow(1-k,3),h=Math.min(160,ch*.28);
 ctx.save();ctx.translate(cw-30+(1-e)*100,ch*.62);ctx.rotate(-.26*e);BobChat.drawTo(ctx,SAY.e,0,h*.5,h,0);ctx.restore();
 ctx.save();ctx.globalAlpha=e;ctx.font='700 17px '+FONT;const w=Math.min(cw-140,ctx.measureText(SAY.t).width+34);ctx.translate(cw-122-w/2+(1-e)*24,ch*.545);
 ctx.shadowColor=mix(WD.dark?'#04020f':WD.ink,.3);ctx.shadowBlur=8*dpr;ctx.shadowOffsetY=3*dpr;ctx.fillStyle=WD.main;rr(ctx,-w/2,-21,w,42,21);ctx.fill();ctx.shadowColor='transparent';ctx.beginPath();ctx.moveTo(w/2-22,14);ctx.quadraticCurveTo(w/2-4,24,w/2+10,25);ctx.quadraticCurveTo(w/2-2,16,w/2-3,4);ctx.fill();
 ctx.fillStyle='#fff';ctx.fillText(SAY.t,0,1,w-24);ctx.restore();
}

/* ---------- Loop ---------- */
let camK=0,simN=0,floodK=0;
function stepSim(){
 if(springing.length)updateSprings();wallStep();
 simT+=STEP;simN++;ImpactManager.update(STEP);
 if(phase!=='play')phaseStep(STEP);
 if(lk>=0){lk++;if(lk==6)spit();if(lk>26)lk=-1}
 ang+=(Math.atan2(aim.y,aim.x)-ang)*.3*(lk>=0?0:1);
 if(boss&&phase==='play'){const rage=boss.bf.hp/boss.bf.max<.4;bossT+=STEP/1000*(rage?1.5:.8);if((spitT-=STEP/1000)<=0){spitT=BOSS_SPIT*(rage?.7:1);if(balls.length)bossSpit()}}
 if(booms.length)boomStep();
 if(balls.length||births.length){
  for(let i=0;i<N;i++){
   if(boss){const A=W/2-BOSS_W/2-28;Body.setPosition(boss,{x:W/2+Math.sin(bossT)*A,y:92+Math.sin(bossT*2.3)*8})}
   Engine.update(eng,STEP/N);post();if(!balls.length)break}
  for(const b of balls){
   const B=b.bx,p=b.position;B.tr[B.tp*2]=p.x;B.tr[B.tp*2+1]=p.y;B.tp=(B.tp+1)%TN;B.idle+=STEP/1000;B.roll+=b.velocity.x*.02;
   if(++B.st%90==0){if(Math.hypot(p.x-B.lx,p.y-B.ly)<30)B.idle=Math.max(B.idle,3.5);B.lx=p.x;B.ly=p.y}
   if(B.idle>3&&B.st%24==0)nudge(b);
  }
 }else{if(boss){const A=W/2-BOSS_W/2-28;Body.setPosition(boss,{x:W/2+Math.sin(bossT)*A,y:92+Math.sin(bossT*2.3)*8})}post();if(auto&&lk<0&&phase==='play'&&(wait-=STEP)<=0)launch()}
 rec*=.84;gulp*=.88;if(PK.l>0)PK.l-=.05;if(BL.l>0)BL.l-=.045;comboPop*=.84;
 if(comboT>0&&phase==='play'&&(comboT-=STEP/1000)<=0)combo=0;
 if(feverT>0&&phase==='play'&&balls.length){feverT-=STEP;if(feverT<=0){feverT=0;fever=0}}
 for(const p of PS){if(p.l<=0)continue;p.x+=p.vx;p.y+=p.vy;p.vx*=.94;p.vy=p.vy*.94+.04;p.l-=.03}
 for(const o of TX)if(o.l>0)o.l-=o.z>24?.013:.02;
 for(const o of RG)if(o.l>0)o.l-=.06;
 for(const o of EF){if(o.l<=0)continue;o.vy+=.16;o.vx*=.985;o.x+=o.vx;o.y+=o.vy;o.a+=o.w;o.l-=.024}
 for(const o of CF){if(o.l<=0)continue;o.d+=.026;if(o.d>=1){o.l=0;coinLand()}}
}
let last=performance.now(),acc=0,fSum=0,fN=0;
function frame(t){
 requestAnimationFrame(frame);const dt=Math.min(100,t-last);last=t;
 if(!paused){
  if(slowT>0){slowT-=dt;if(slowT<=0)slow=1}camK+=((slowT>0?1:0)-camK)*Math.min(1,dt/90);
  acc=Math.min(acc+dt*(slowT>0?slow:1),50);while(acc>=STEP){acc-=STEP;stepSim()}
  /* full device sharpness (up to 3x); only a device that cannot hold ~40fps falls back to 2x, never lower */
  fSum+=dt;if(++fN==90){if(fSum/fN>24&&dprCap>2&&dpr>2){dprCap=2;resize()}fSum=0;fN=0}
 }
 {const f=feverT>0?1:0;floodK=Math.max(0,Math.min(1,floodK+(f?dt/460:-dt/380)))}                  /* runs on real time, so it also fills between shots */
 lid+=(lidT>lid?1:-1)*Math.min(Math.abs(lidT-lid),dt/(calm()?120:lidT?320:430));
 showCard(!started||(card&&lid>.9&&lidT===1));
 if(SAY.l>0&&!paused){SAY.p+=dt/1000;SAY.l=Math.max(0,1-Math.max(0,SAY.p-1.5)*2)}
 render(t);uiFrame(dt,t);
}
