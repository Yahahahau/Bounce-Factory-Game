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
let pokes=POKES,pokeN=0,fever=0,feverT=0,cHue=0,slow=1,slowT=0,camZ=1,camX=0,camY=0,lid=1,lidT=1,card=null,cardA=0,comboPop=0;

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
  const t=['n','n','b','x','c'][Math.floor(Math.random()*5)];addBlock(x,y,t);fx(x,y,COL[t],6);ring(x,y,26);boss.bf.vy=3;if(boss.bf.st===0){springing.push(boss);boss.bf.st=1}boss.bf.sn=0;return;
 }
}
function setSlow(f,ms,x,y,z){if(calm())return;slow=f;slowT=ms;camX=x;camY=y;camZ=z}
function clearBalls(){for(const b of balls){fx(b.position.x,b.position.y,trailCol(),8);ring(b.position.x,b.position.y,22);Composite.remove(eng.world,b)}balls=[];births=[]}
function waveClear(){
 const wasBoss=isBoss(wave);save.st.combo=Math.max(save.st.combo,best);wave++;save.st.wave=wave;goal('wave',1);if(wasBoss)goal('boss',1);persist();
 clearBalls();lk=-1;phase='clear';phT=0;setGo(false);
 say(wasBoss?gt('bossDown',{name:gt('b'+worldIdx(wave-1))}):gt('clear',{n:wave-1}),'happy');
}
function phaseStep(dt){
 phT+=dt;
 if(phase==='clear'){if(phT>=CLEAR_MS){phase='shut';phT=0;lidT=1;const w=worldIdx(wave),b=isBoss(wave);
   card={big:b?gt('bossUp',{name:gt('b'+w)}):gt('wave',{n:wave}),small:gt('w'+w),emo:b?'sorry':(wave%5===1?'happy':'idle')};if(b){AU.play('hit',1,.35);AU.play('brk',.9,.4)}}}
 else if(phase==='shut'){
  if(lid>.995){if(!card.built){card.built=true;buildWave()}if(phT>=(isBoss(wave)?BOSS_CARD_MS:CARD_MS)){phase='open';phT=0;lidT=0;if(isBoss(wave)){AU.play('hit',1,.45);shk=.8}}}
 }else if(phase==='open'){if(phT>=OPEN_MS){phase='play';wait=700;setGo(true)}}
}
function buildWave(){WD=WORLDS[worldIdx(wave)];COL.B=WD.boss;theme();setArea(areaFor(wave));hudWave=wave;dirty=true;spawnWave()}
function wake(){                                              /* first tap on the title: the eye opens */
 if(started)return;started=true;AU.unlock();setTimeout(()=>AU.play('shot',.7,.6),60);phase='open';phT=0;lidT=0;card=null;document.body.classList.add('awake');
 if(isBoss(wave))say(gt('bossUp',{name:gt('b'+worldIdx(wave))}),'sorry');
}
COL.B=WD.boss;setArea(areaFor(wave),false);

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
 if(f.t=='u'){fx(p.x,p.y,COL.u,hard?6:3);return}
 bl.bx.idle=0;runDirty=true;
 const crit=Math.random()<critP(),d=dmg()*(crit?3:1)*(feverT>0?2:1);
 if(crit)pop(b.position.x,b.position.y-22,gt('crit'),'#ff4470',16);
 if(feverT<=0){fever=Math.min(1,fever+.012);if(fever>=1)startFever()}
 hurt(b,d,p.x,p.y,hard);
}
const mult=()=>(1+combo*.05)*(feverT>0?2:1);
/* one place where damage happens: balls, bombs and the boss's fall all end up here */
function hurt(b,d,x,y,hard){
 const f=b.bf;if(f.dead||f.t=='u')return;const bx=b.position.x,by=b.position.y,boss_=f.t==='B';
 f.hp-=d;f.fl=1;gain(Math.max(1,Math.floor(cval()*mult()*(f.t=='c'?3:1))));fx(x,y,COL[f.t],hard?7:3);if(hard)shk=Math.max(shk,.18);
 if(f.hp>0)return;
 f.dead=true;dead.push(b);save.st.broken++;goal('break',1);addCombo();
 if(feverT<=0){fever=Math.min(1,fever+.03);if(fever>=1)startFever()}
 if(++pokeN>=POKE_EVERY){pokeN=0;if(pokes<POKES)pokes++}
 const k=Math.round(f.max*cval()*mult()*(boss_?.7:f.t=='c'?4:1.5));gain(k);pop(bx,by,'+'+fmt(k),'#ffd84d',boss_?34:14+Math.min(8,combo*.4));
 AU.play('brk',f.t=='h'||boss_?1:.8,Math.min(1.7,.88+combo*.035)*(boss_?.5:1),45);
 coinsFly(bx,by,boss_?26:f.t=='c'?6:2);eyesFall(bx,by,boss_?1:2,boss_?15:5);fx(bx,by,COL[f.t],boss_?60:16);ring(bx,by,boss_?90:28);shk=Math.max(shk,boss_?1:f.t=='h'?.45:.25);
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
 if(combo===10){pop(W/2,H*.4,gt('rainbow'),'rb',26);shk=Math.max(shk,.4);for(let i=0;i<3;i++)ringC(W/2,H*.4,36+i*22,i*120)}
 else if(combo>10&&combo%10==0){shk=Math.max(shk,.3);pop(W/2,H*.4,'x'+combo,'rb',30)}
}
function startFever(){
 fever=1;feverT=FEVER_MS;save.st.fever++;goal('fever',1);pop(W/2,H*.36,gt('fever'),'rb',40);shk=.7;buzz([15,30,15,30,40]);
 for(let i=0;i<5;i++)setTimeout(()=>AU.play('buy',.6,.8+i*.18),i*70);for(let i=0;i<4;i++)ringC(W/2,H*.36,40+i*34,i*90);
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
 AU.play('shot',.9,.97+Math.random()*.06);rec=1;shk=Math.max(shk,.15);fx(mx,my,WD.frame,9);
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
 fx(b.position.x,H+10,WD.frame,5);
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
 phase='play';phT=0;lidT=0;card=null;WD=WORLDS[worldIdx(wave)];COL.B=WD.boss;theme();setArea(areaFor(wave));hudWave=wave;dirty=true;spawnWave();persist();setGo(true);wait=700;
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
const PS=mk(240,{vx:0,vy:0,c:'',s:0,a:0}),TX=mk(24,{t:'',c:'',z:12}),RG=mk(16,{r:0,h:-1}),CF=mk(48,{sx:0,sy:0,mx:0,my:0,d:0}),EF=mk(24,{vx:0,vy:0,r:0,a:0}),BL={l:0,x:0,y:0};
const take=(pool,n,f)=>{for(const p of pool){if(n<=0)break;if(p.l>0)continue;n--;p.l=1;f(p)}};
function fx(x,y,c,n){take(PS,n,p=>{const a=Math.random()*6.283,v=1+Math.random()*5;p.x=x;p.y=y;p.vx=Math.cos(a)*v;p.vy=Math.sin(a)*v;p.c=c;p.s=2.5+Math.random()*4.5;p.a=Math.random()*6})}
function ring(x,y,r){take(RG,1,o=>{o.x=x;o.y=y;o.r=r;o.h=-1})}
function ringC(x,y,r,h){take(RG,1,o=>{o.x=x;o.y=y;o.r=r;o.h=h})}
function pop(x,y,t,c,z){take(TX,1,o=>{o.x=Math.max(40,Math.min(W-40,x));o.y=y;o.t=t;o.c=c;o.z=z})}
function eyesFall(x,y,n,r){take(EF,n,o=>{o.x=x+(Math.random()-.5)*20;o.y=y;o.vx=(Math.random()-.5)*5;o.vy=-2-Math.random()*3;o.r=r;o.a=Math.random()*6})}
function coinsFly(x,y,n){let i=0;take(CF,n,o=>{o.sx=x;o.sy=y;o.mx=x+(Math.random()-.5)*120;o.my=y+30+Math.random()*50;o.d=-(i++)*.05})}
function blast(x,y){BL.l=1;BL.x=x;BL.y=y;fx(x,y,'#ffd84d',14);fx(x,y,'#ff6a3d',14)}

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
let cw=1,ch=1,dpr=1,sc=1,ox=0,oy=0,dprCap=2;
function resize(){const r=cv.getBoundingClientRect();if(r.width<2||r.height<2)return;dpr=Math.min(devicePixelRatio||1,dprCap);cw=r.width;ch=r.height;cv.width=cw*dpr;cv.height=ch*dpr;fit();drawBg()}
function fit(){sc=Math.min(cw/(W+2*M),ch/(H+2*M+14));ox=(cw-W*sc)/2;oy=Math.max(M*sc,ch-(H+18)*sc)}          /* bottom-aligned: the trunk always touches the eye */

/* ---------- Ball trail: position history -> speed-scaled length -> tapered ribbon with alpha falloff ---------- */
const TP=new Float32Array((TN+1)*2),TW=new Float32Array((TN+1)*2);
const trailCol=()=>feverT>0||skin().trail==='rb'?'hsl('+((cHue*2)%360|0)+',90%,60%)':skin().trail;
const rgba=(c,a)=>c[0]==='#'?'rgba('+parseInt(c.slice(1,3),16)+','+parseInt(c.slice(3,5),16)+','+parseInt(c.slice(5,7),16)+','+a+')':c.replace('hsl','hsla').replace(')',','+a+')');
function drawTrail(ball){
 const B=ball.bx,TR=B.tr,v=ball.velocity,sr=Math.min(1,Math.hypot(v.x,v.y)/(spd()*1.25)),want=7+sr*(TN-9);B.tl+=(want-B.tl)*.12;
 let n=0;TP[0]=ball.position.x;TP[1]=ball.position.y;n=1;const cnt=Math.min(TN,Math.round(B.tl));
 for(let k=0;k<cnt;k++){const idx=(B.tp-1-k+TN*2)%TN,x=TR[idx*2],y=TR[idx*2+1],dx=x-TP[(n-1)*2],dy=y-TP[(n-1)*2+1];if(dx*dx+dy*dy<1.2)continue;TP[n*2]=x;TP[n*2+1]=y;n++}
 if(n<3)return;let px=0,py=-1;
 for(let i=0;i<n;i++){const a=Math.max(0,i-1),b=Math.min(n-1,i+1);let dx=TP[a*2]-TP[b*2],dy=TP[a*2+1]-TP[b*2+1];const l=Math.hypot(dx,dy);if(l>1e-3){px=-dy/l;py=dx/l}const t=i/(n-1),w=R*.92*Math.pow(1-t,1.35)+.15;TW[i*2]=px*w;TW[i*2+1]=py*w}
 const hx=TP[0],hy=TP[1],tx=TP[(n-1)*2],ty=TP[(n-1)*2+1];
 const pass=(s,c0,c1)=>{const g=ctx.createLinearGradient(hx,hy,tx,ty);g.addColorStop(0,c0);g.addColorStop(1,c1);ctx.fillStyle=g;ctx.beginPath();ctx.moveTo(TP[0]+TW[0]*s,TP[1]+TW[1]*s);for(let i=1;i<n;i++)ctx.lineTo(TP[i*2]+TW[i*2]*s,TP[i*2+1]+TW[i*2+1]*s);for(let i=n-1;i>=0;i--)ctx.lineTo(TP[i*2]-TW[i*2]*s,TP[i*2+1]-TW[i*2+1]*s);ctx.closePath();ctx.fill()};
 const c=trailCol();ctx.globalAlpha=1;pass(1.3,'rgba(28,18,51,.55)','rgba(28,18,51,0)');pass(1,rgba(c,1),rgba(c,.1));pass(.4,'rgba(255,255,255,.9)','rgba(255,255,255,0)');
}

/* ---------- Render ---------- */
/* the launcher is the creature's trunk: it grows out of the control deck and bends to the aim */
function trunk(now){
 const idle=!balls.length&&lk<0,suck=lk>=0&&lk<5?lk/5:0,L=46*(1+rec*.28-suck*.3)+(calm()?0:Math.sin(now/420)*1.2),a=ang,tx=LX+Math.cos(a)*L,ty=LY+Math.sin(a)*L,bx=LX,by=LY+34,mx=LX+Math.cos(a)*4,my=LY-6;
 const w0=30+suck*10,w1=15+suck*5+rec*4;ctx.lineJoin=ctx.lineCap='round';
 const pts=[];for(let i=0;i<=10;i++){const t=i/10,u=1-t,x=u*u*bx+2*u*t*mx+t*t*tx,y=u*u*by+2*u*t*my+t*t*ty,dx=2*u*(mx-bx)+2*t*(tx-mx),dy=2*u*(my-by)+2*t*(ty-my),l=Math.hypot(dx,dy)||1,w=w0+(w1-w0)*Math.pow(t,.7);pts.push([x,y,-dy/l,dx/l,w])}
 ctx.beginPath();for(let i=0;i<=10;i++){const p=pts[i];i?ctx.lineTo(p[0]+p[2]*p[4],p[1]+p[3]*p[4]):ctx.moveTo(p[0]+p[2]*p[4],p[1]+p[3]*p[4])}for(let i=10;i>=0;i--){const p=pts[i];ctx.lineTo(p[0]-p[2]*p[4],p[1]-p[3]*p[4])}ctx.closePath();
 ctx.fillStyle=WD.frame;ctx.fill();ctx.strokeStyle=INK;ctx.lineWidth=4;ctx.stroke();
 ctx.strokeStyle=WD.deep;ctx.lineWidth=3;for(const i of [4,6,8]){const p=pts[i],k=p[4]*.72;ctx.beginPath();ctx.moveTo(p[0]+p[2]*k,p[1]+p[3]*k);ctx.quadraticCurveTo(p[0]-p[3]*-5,p[1]+p[2]*-5,p[0]-p[2]*k,p[1]-p[3]*k);ctx.stroke()}
 ctx.save();ctx.translate(tx,ty);ctx.rotate(a+1.5708);ctx.fillStyle=WD.frame;ctx.strokeStyle=INK;ctx.lineWidth=4;ctx.beginPath();ctx.ellipse(0,0,w1+4,8,0,0,6.2832);ctx.fill();ctx.stroke();ctx.fillStyle=INK;ctx.beginPath();ctx.ellipse(0,-.5,w1-2,4.4,0,0,6.2832);ctx.fill();ctx.restore();
 if(idle&&phase==='play'){ctx.save();ctx.translate(tx+Math.cos(a)*4,ty+Math.sin(a)*4);skin().d(ctx,R*.92,{x:Math.cos(a),y:Math.sin(a)},now);ctx.restore()}
}
function tongue(now){                                         /* wavy lip along the open bottom: lost balls sink behind it */
 const y=H+13+gulp*-9,x0=lid>.01?-ox/sc-6:-6,wd=W-2*x0,n=lid>.01?13:9,s=wd/n;ctx.beginPath();ctx.moveTo(x0,H+M+60);ctx.lineTo(x0,y);for(let i=0;i<n;i++)ctx.quadraticCurveTo(x0+(i+.5)*s,y-11-(calm()?0:Math.sin(now/500+i)*2),x0+(i+1)*s,y);ctx.strokeStyle=INK;ctx.lineWidth=5;ctx.lineTo(x0+wd,H+M+60);ctx.closePath();ctx.fillStyle=WD.frame;ctx.fill();
 ctx.beginPath();ctx.moveTo(x0,y);for(let i=0;i<n;i++)ctx.quadraticCurveTo(x0+(i+.5)*s,y-11-(calm()?0:Math.sin(now/500+i)*2),x0+(i+1)*s,y);ctx.lineCap='round';ctx.stroke();
}
/* fever meter: a worm crawling along the top wall towards its flower */
function worm(now){
 const y=-10,x1=W-16,on=feverT>0,p=on?feverT/FEVER_MS:fever,len=16+(x1-34)*p,n=Math.max(2,Math.round(len/10));
 ctx.lineCap='round';ctx.strokeStyle=WD.deep;ctx.lineWidth=3;ctx.setLineDash([1,8]);ctx.beginPath();ctx.moveTo(16,y);ctx.lineTo(x1-14,y);ctx.stroke();ctx.setLineDash([]);
 ctx.save();ctx.translate(x1,y);ctx.rotate(calm()?0:now/900);ctx.fillStyle=on?'hsl('+(cHue*3%360|0)+' 95% 62%)':'#fff';ctx.strokeStyle=INK;ctx.lineWidth=2.4;for(let i=0;i<5;i++){dot(ctx,Math.cos(i*1.2566)*5,Math.sin(i*1.2566)*5,4);ctx.stroke()}for(let i=0;i<5;i++){dot(ctx,Math.cos(i*1.2566)*5,Math.sin(i*1.2566)*5,4);ctx.fill()}ctx.fillStyle='#ffc629';dot(ctx,0,0,3.2);ctx.fill();ctx.restore();
 const at=i=>[12+i*(len/n),y+(calm()?0:Math.sin(now/(on?70:200)-i*.8)*2.2)];
 ctx.fillStyle=INK;for(let i=0;i<=n;i++){const q=at(i);dot(ctx,q[0],q[1],i===n?9.4:7.6);ctx.fill()}
 for(let i=0;i<=n;i++){const q=at(i);ctx.fillStyle=on?'hsl('+((cHue*3+i*22)%360|0)+' 92% 62%)':i%2?'#c9f266':'#a7dd3f';dot(ctx,q[0],q[1],i===n?7.2:5.4);ctx.fill()}
 const h=at(n);eye(ctx,h[0]-1,h[1]-2,3,1,0,1);eye(ctx,h[0]+4.6,h[1]-2,3,1,0,1);
}
function wallEyes(now){                                       /* CSS-pixel space: spectators in the side frame */
 const m=ox;if(m<17)return;const r=Math.min(m*.3,13);
 for(let s=0;s<2;s++)for(let i=0;i<4;i++){const x=s?cw-m*.46:m*.46,y=ch*(.16+i*.2+(s?.09:0)),L=lookAt((x-ox)/sc,(y-oy)/sc);eye(ctx,x,y,r*(i%2?.8:1),L.x,L.y,((now+i*1700+s*900)%5200)<140?0:1,feverT>0?(cHue*2+i*60)%360:undefined,.48)}
}
function render(now){
 const calmed=calm(),bv=calmed?0:Math.floor(now/150)%3,sh=calmed?0:shk,sx=sh>.01?(Math.random()-.5)*sh*7*dpr:0,sy=sh>.01?(Math.random()-.5)*sh*7*dpr:0;shk*=.88;
 ctx.setTransform(1,0,0,1,0,0);ctx.globalAlpha=1;ctx.fillStyle=WD.frame;ctx.fillRect(0,0,cv.width,cv.height);
 const z=1+(camZ-1)*camK,fxp=(ox+camX*sc)*dpr,fyp=(oy+camY*sc)*dpr;ctx.setTransform(z,0,0,z,(1-z)*fxp+sx,(1-z)*fyp+sy);ctx.drawImage(bgc,0,0);
 ctx.save();ctx.scale(dpr,dpr);wallEyes(now);ctx.restore();
 ctx.transform(dpr*sc,0,0,dpr*sc,dpr*ox,dpr*oy);ctx.textAlign='center';ctx.textBaseline='middle';
 fillBulges(ctx);
 ctx.save();ctx.beginPath();ctx.rect(0,0,W,H+M+30);ctx.clip();
 if(feverT>0){                                                /* fever: sunburst behind everything */
  const k=Math.min(1,feverT/500,(FEVER_MS-feverT)/250),rot=calmed?0:now/1400;ctx.globalAlpha=.55*k;for(let i=0;i<12;i++){ctx.fillStyle='hsl('+((cHue*2+i*30)%360|0)+' 95% 66%)';ctx.beginPath();ctx.moveTo(W/2,H*.36);const a=rot+i*.5236;ctx.lineTo(W/2+Math.cos(a)*900,H*.36+Math.sin(a)*900);ctx.lineTo(W/2+Math.cos(a+.28)*900,H*.36+Math.sin(a+.28)*900);ctx.fill()}ctx.globalAlpha=1}
 if(combo>1){                                                 /* the combo is a giant number in the room; its fill drains with the timer */
  const s=Math.min(190,120+combo*4)*(1+comboPop*.22),cy=H*.68,t='x'+combo,hot=combo>=10;ctx.save();ctx.translate(W/2,cy);ctx.rotate((combo%2?-1:1)*.05*(1+comboPop));
  ctx.font='700 '+s+'px '+FONT;const tw=ctx.measureText(t).width,fs=tw>W-40?(W-40)/tw:1;ctx.scale(fs,fs);ctx.lineJoin='round';ctx.lineWidth=7;ctx.strokeStyle=hot?INK:WD.deep;ctx.globalAlpha=hot?.9:.55;ctx.strokeText(t,0,0);
  ctx.beginPath();const q=Math.max(0,comboT/COMBO_T);ctx.rect(-400,s*.55-s*1.1*q,800,s*1.1*q);ctx.clip();ctx.globalAlpha=hot?.95:.5;ctx.fillStyle=hot?'hsl('+(cHue*2%360|0)+' 95% 62%)':WD.frame;ctx.fillText(t,0,0);ctx.restore();ctx.globalAlpha=1}
 for(const b of blocks){
  const f=b.bf;if(f.ap<1)f.ap=Math.min(1,f.ap+.05);const e=f.ap,k=e>=1?1:1+2.2*Math.pow(e-1,3)+1.2*Math.pow(e-1,2),s=(1+f.fl*.14)*Math.max(.01,k);f.fl*=.84;if(f.fl<.02)f.fl=0;
  ctx.save();ctx.translate(b.position.x+f.ox,b.position.y+f.oy);if(f.th)ctx.rotate(f.th);ctx.scale(s*(1+f.fl*.08),s*(1-f.fl*.1));
  if(b===boss){drawBoss(ctx,b,f,now,bv);ctx.restore();continue}
  if(f.t==='x'&&!calmed&&f.hp<f.max)ctx.rotate(Math.sin(now/40)*.03);
  ctx.drawImage(SPR[f.t][(bv+b.id)%3],-BW/2,-BH/2,BW,BH);
  if(f.fl>.45){ctx.globalAlpha=(f.fl-.45)*1.4;ctx.fillStyle='#fff';blob(ctx,50,26,3,.5,5);ctx.fill();ctx.globalAlpha=1}
  const r=f.hp/f.max;
  if(f.t!='u'&&r<.6){ctx.strokeStyle=INK;ctx.globalAlpha=.7;ctx.lineWidth=1.8;ctx.beginPath();ctx.moveTo(4,-13);ctx.lineTo(7,-6);ctx.lineTo(3,-2);if(r<.34){ctx.moveTo(22,13);ctx.lineTo(18,8);ctx.lineTo(21,4)}ctx.stroke();ctx.globalAlpha=1}
  blockFace(ctx,b,f,now);
  if(f.t!='u'){const t=fmt(Math.ceil(f.hp));ctx.font='700 '+(t.length>3?10:t.length>2?12:15)+'px '+FONT;ctx.fillStyle=INK;ctx.fillText(t,13.5,1.5)}
  ctx.restore();
 }
 ImpactManager.render(ctx);
 if(BL.l>0){const k=1-BL.l,r=BOOM_R*(1-Math.pow(1-k,3));ctx.globalAlpha=BL.l;ctx.fillStyle='#ffd84d';blob(ctx,1,1,1,0,2,3);ctx.save();ctx.translate(BL.x,BL.y);ctx.beginPath();for(let i=0;i<20;i++){const a=i*.31416,q=r*(i%2?.72:1.05);i?ctx.lineTo(Math.cos(a)*q,Math.sin(a)*q):ctx.moveTo(q,0)}ctx.closePath();ctx.fill();ctx.strokeStyle=INK;ctx.lineWidth=4;ctx.stroke();ctx.restore();ctx.globalAlpha=1}
 if(!balls.length&&lk<0&&phase==='play'&&!paused){traceAim();for(let i=0;i<apN;i++){const k=1-i/apN,ph=calmed?0:(now/60)%16/16;ctx.globalAlpha=.35+.65*k;ctx.fillStyle=INK;dot(ctx,AP[i*2]+0,AP[i*2+1],3.6*k+1.6);ctx.fill();ctx.fillStyle=(i+Math.floor(ph*3))%3?'#fff':skin().trail==='rb'?'#ff8fc0':skin().trail;dot(ctx,AP[i*2],AP[i*2+1],2.4*k+.7);ctx.fill()}ctx.globalAlpha=1}
 if(PK.l>0){ctx.globalAlpha=PK.l;ctx.strokeStyle=INK;ctx.lineWidth=3;for(let i=0;i<8;i++){const a=i*.7854+PK.l*2,r0=14+PK.l*34,r1=r0+14*PK.l;ctx.beginPath();ctx.moveTo(PK.x+Math.cos(a)*r0,PK.y+Math.sin(a)*r0);ctx.lineTo(PK.x+Math.cos(a)*r1,PK.y+Math.sin(a)*r1);ctx.stroke()}ctx.fillStyle=trailCol();dot(ctx,PK.x,PK.y,5+PK.l*5);ctx.fill();ctx.stroke();ctx.globalAlpha=1}
 for(const p of PS){if(p.l<=0)continue;ctx.globalAlpha=Math.min(1,p.l*1.5);ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.a);ctx.fillStyle=INK;const q=p.s*(.4+.6*p.l);ctx.fillRect(-q/2-1.2,-q/2-1.2,q+2.4,q+2.4);ctx.fillStyle=p.c;ctx.fillRect(-q/2,-q/2,q,q);ctx.restore()}
 for(const o of RG){if(o.l<=0)continue;ctx.lineWidth=3;ctx.strokeStyle=o.h<0?'#fff':'hsl('+((o.h+cHue)%360|0)+' 95% 62%)';ctx.globalAlpha=o.l*.9;dot(ctx,o.x,o.y,o.r*(1-o.l*o.l)+2);ctx.stroke()}ctx.globalAlpha=1;
 for(const o of EF)if(o.l>0){ctx.globalAlpha=Math.min(1,o.l*3);eye(ctx,o.x,o.y,o.r,Math.cos(o.a),Math.sin(o.a),1)}ctx.globalAlpha=1;
 for(const b of balls){
  drawTrail(b);const v=b.velocity,B=b.bx,sp=Math.hypot(v.x,v.y),st=1+sp/(spd()*1.25)*.24-B.sq*.34,a=Math.atan2(v.y,v.x);B.sq*=.84;
  ctx.save();ctx.translate(b.position.x,b.position.y);ctx.rotate(a);ctx.scale(st,1/st);ctx.rotate(-a+(['donut','egg','disco'].includes(save.skin)?B.roll:0));skin().d(ctx,R,{x:v.x/sp||0,y:v.y/sp||0},now);ctx.restore();
 }
 ctx.restore();
 drawWalls(ctx,bv);trunk(now);tongue(now);worm(now);
 if(balls.length||lk>=0){for(let i=0;i<POKES;i++){const on=i<pokes,x=LX+(i-1)*19,y=H+7;ctx.strokeStyle=INK;ctx.lineWidth=2.6;ctx.fillStyle=on?'#fff':WD.deep;dot(ctx,x,y,on?6.4:4.6);ctx.fill();ctx.stroke();if(on){ctx.fillStyle=INK;dot(ctx,x,y,2.2);ctx.fill()}}}
 for(const o of CF){if(o.l<=0||o.d<0)continue;const t=o.d,u=1-t,ex=(24-ox)/sc,ey=(-14-oy)/sc,x=u*u*o.sx+2*u*t*o.mx+t*t*ex,y=u*u*o.sy+2*u*t*o.my+t*t*ey,w=Math.abs(Math.cos(t*14))*6+1;ctx.beginPath();ctx.ellipse(x,y,w,7,0,0,6.2832);ctx.fillStyle='#ffc629';ctx.fill();ctx.strokeStyle=INK;ctx.lineWidth=2.4;ctx.stroke()}
 for(const o of TX){if(o.l<=0)continue;const e=1-o.l,k=e<.14?e/.14*1.25:1+.25*Math.max(0,1-(e-.14)/.12);ctx.globalAlpha=Math.min(1,o.l*2.4);let z=o.z*k;ctx.font='700 '+z+'px '+FONT;const w=ctx.measureText(o.t).width;if(w>W-30)z*=(W-30)/w;inkText(ctx,o.t,o.x,o.y-(1-(1-e)*(1-e))*24,z,o.c=='rb'?'hsl('+((cHue*2+o.l*200)%360|0)+' 95% 64%)':o.c)}ctx.globalAlpha=1;
 /* lids, wave card and title live in CSS pixels, unaffected by camera or shake */
 ctx.setTransform(dpr,0,0,dpr,0,0);drawLids(ctx,lid,now);
 if(!started)title(now);else if(card&&cardA>.01)waveCard(now);
 if(SAY.l>0)hype(now);
 if(started&&lid>.01){ctx.setTransform(dpr*sc,0,0,dpr*sc,dpr*ox,dpr*oy);tongue(now)}      /* the lower lid tucks in behind the lip */
}
function title(now){
 const s=Math.min(cw/7.2,ch/9.5,64),y=ch*.2;
 [['BOUNCE',-1],['FACTORY',1]].forEach(([w,d],r)=>{const n=w.length,step=s*.86;for(let i=0;i<n;i++){const q=calm()?0:Math.sin(now/330+i*.8+r*2);ctx.save();ctx.translate(cw/2+(i-(n-1)/2)*step,y+r*s*1.12+q*s*.07);ctx.rotate((i%2?1:-1)*.07+q*.04);inkText(ctx,w[i],0,0,s*1.22,['#ffd84d','#7be3f4','#ff9d7a','#c4a6ff','#9beb8f','#fff','#ffb0cf'][(i+r*3)%7],s*.3);ctx.restore()}});
 BobChat.drawTo(ctx,'happy',cw/2,ch*.94,Math.min(ch*.36,230),calm()?0:Math.sin(now/600)*3);
 const k=calm()?1:1+Math.sin(now/260)*.03;ctx.save();ctx.translate(cw/2,Math.min(ch*.47,y+s*2.5));ctx.scale(k,k);inkText(ctx,gt('tap'),0,0,Math.min(21,cw/17),'#fff',6);ctx.restore();
}
function waveCard(now){
 ctx.globalAlpha=cardA;const k=.7+.3*cardA,big=isBoss(wave);ctx.save();ctx.translate(cw/2,ch*.33);ctx.scale(k,k);let z=big?38:54;ctx.font='700 '+z+'px '+FONT;const w=ctx.measureText(card.big).width;if(w>cw-36)z*=(cw-36)/w;
 inkText(ctx,card.big,0,0,z,big?'#ffd84d':'#fff');inkText(ctx,card.small,0,z*.95+4,20,'#fff',5);ctx.restore();
 BobChat.drawTo(ctx,card.emo,cw/2,ch+10+(1-cardA)*60,Math.min(ch*.42,240),calm()?0:big?Math.sin(now/30)*1.5:0);ctx.globalAlpha=1;
}
/* BOBAI leans in from the side to call the big moments */
const SAY={l:0,t:'',e:'idle',p:0};
function say(t,e){SAY.l=1;SAY.t=t;SAY.e=e;SAY.p=0}
function hype(now){
 const k=SAY.p<.18?SAY.p/.18:SAY.l<.2?SAY.l/.2:1,e=k*k*(3-2*k),h=Math.min(170,ch*.3),x=cw-34+(1-e)*110;
 ctx.save();ctx.translate(x,ch*.62);ctx.rotate(-.32*e);BobChat.drawTo(ctx,SAY.e,0,h*.5,h,0);ctx.restore();
 ctx.globalAlpha=e;ctx.font='700 19px '+FONT;const w=Math.min(cw-142,ctx.measureText(SAY.t).width+30),bx=cw-130-w/2,by=ch*.53;ctx.save();ctx.translate(bx,by);ctx.scale(.8+.2*e,.8+.2*e);
 ctx.fillStyle='#fff';ctx.strokeStyle=INK;ctx.lineWidth=4;ctx.lineJoin='round';ctx.beginPath();ctx.moveTo(w/2-12,0);ctx.lineTo(w/2+17,25);ctx.lineTo(w/2-30,18);ctx.closePath();ctx.stroke();blob(ctx,w,46,4,1,4.5);ctx.stroke();ctx.fill();ctx.beginPath();ctx.moveTo(w/2-12,0);ctx.lineTo(w/2+17,25);ctx.lineTo(w/2-30,18);ctx.fill();
 ctx.fillStyle=INK;ctx.fillText(SAY.t,0,1,w-20);ctx.restore();ctx.globalAlpha=1;
}

/* ---------- Loop ---------- */
let camK=0,simN=0;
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
 for(const p of PS){if(p.l<=0)continue;p.x+=p.vx;p.y+=p.vy;p.vx*=.94;p.vy=p.vy*.94+.09;p.a+=.2;p.l-=.028}
 for(const o of TX)if(o.l>0)o.l-=o.z>24?.013:.02;
 for(const o of RG)if(o.l>0)o.l-=.06;
 for(const o of EF){if(o.l<=0)continue;o.vy+=.32;o.x+=o.vx;o.y+=o.vy;o.a+=o.vx*.06;if(o.x<o.r||o.x>W-o.r)o.vx*=-.8;if(o.y>H-o.r&&o.vy>0&&o.l>.45){o.vy*=-.6;o.y=H-o.r}o.l-=.011}
 for(const o of CF){if(o.l<=0)continue;o.d+=.026;if(o.d>=1){o.l=0;coinLand()}}
}
let last=performance.now(),acc=0,fSum=0,fN=0;
function frame(t){
 requestAnimationFrame(frame);const dt=Math.min(100,t-last);last=t;
 if(!paused){
  if(slowT>0){slowT-=dt;if(slowT<=0)slow=1}camK+=((slowT>0?1:0)-camK)*Math.min(1,dt/90);
  acc=Math.min(acc+dt*(slowT>0?slow:1),50);while(acc>=STEP){acc-=STEP;stepSim()}
  cHue=(cHue+dt*.12)%36000;
  /* adaptive resolution: drop render scale if the device cannot hold ~50fps */
  fSum+=dt;if(++fN==90){if(fSum/fN>20&&dprCap>1){dprCap=Math.max(1,dprCap-.5);resize()}fSum=0;fN=0}
 }
 lid+=(lidT>lid?1:-1)*Math.min(Math.abs(lidT-lid),dt/(calm()?120:lidT?320:430));
 const cw_=card&&lid>.9&&lidT===1?1:0;cardA+=(cw_-cardA)*Math.min(1,dt/110);
 if(SAY.l>0&&!paused){SAY.p+=dt/1000;SAY.l=Math.max(0,1-Math.max(0,SAY.p-1.5)*2)}
 render(t);uiFrame(dt,t);
}
