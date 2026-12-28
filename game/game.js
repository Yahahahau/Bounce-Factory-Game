"use strict";
/* ---------- Upgrades ---------- */
const UP=[{k:'p',n:'POWER',base:10,g:1.45,c:'#ff6a3d'},{k:'s',n:'SPEED',base:15,g:1.5,max:12,c:'#35c7e0'},{k:'b',n:'BOUNCE',base:12,g:1.45,max:8,c:'#a578ff'},{k:'c',n:'COIN',base:20,g:1.5,c:'#ffc629'},{k:'n',n:'BALLS',base:150,g:5,max:4,c:'#6bdc62'},{k:'x',n:'CRIT',base:60,g:1.6,max:10,c:'#ff4470'}];
const dmg=()=>1+save.lv.p*.75, spd=()=>8+save.lv.s*.5, rest=()=>Math.min(1.02,.86+.02*save.lv.b), cval=()=>1+save.lv.c*.5, nBalls=()=>1+save.lv.n, critP=()=>save.lv.x*.04;
const cost=u=>Math.round(u.base*Math.pow(u.g,save.lv[u.k])),isMax=u=>!!u.max&&save.lv[u.k]>=u.max;
function buy(u){
 if(isMax(u))return false;const c=cost(u);if(save.coins<c){AU.deny();return false}
 AU.play('buy',.9,1+Math.min(.3,save.lv[u.k]*.02));save.coins-=c;save.lv[u.k]++;persist();dirty=true;return true;
}

/* ---------- World state (ball physics lives in physics.js) ---------- */
const MAX_BALLS=10,POKES=3,POKE_EVERY=6,FEVER_MS=8000;
let balls=[],births=[],blocks=[],dead=[],booms=[],boss=null,bossT=0,spitT=0,alive=0,wave=save.st.wave,combo=0,comboT=0,best=0,aim={x:.25,y:-.97},dragging=false,auto=false,wait=0,dirty=true,lk=-1,fa={x:0,y:-1},ang=-1.3,rec=0,shk=0,runDirty=false,started=false;
let pokes=POKES,pokeN=0,fever=0,feverT=0,slow=1,slowT=0,camZ=1,camX=0,camY=0,lid=1,lidT=1,card=null,comboPop=0;

/* ---------- Play area & waves ---------- */
const BASE_W=360,BASE_H=600,MAX_W=504,MAX_H=768,EXP_W=24,EXP_H=28;
const MAX_BLOCKS=56,FILL0=.46,FILL_STEP=.03,FILL_MAX=.7,COMBO_T=3,CLEAR_MS=900,CARD_MS=1100,BOSS_CARD_MS=1900,OPEN_MS=450,BOSS_SPIT=6;
const baseHp=w=>Math.max(2,Math.round(2*Math.pow(1.08,w-1)));
const bossHp=w=>baseHp(w)*(35+w*4);
const areaFor=w=>({w:Math.min(BASE_W+(w-1)*EXP_W,MAX_W),h:Math.min(BASE_H+(w-1)*EXP_H,MAX_H)});
function setArea(a,refresh=true){W=a.w;H=a.h;LX=W/2;LY=H-26;if(refresh){fit();drawBg()}}
/* title -> open -> play -> clear -> shut (eyelids close, new wave is built behind them) -> open -> play */
let phase='title',phT=0,hudWave=wave;
const grid=()=>{const cols=Math.floor((W-24)/56),rows=Math.floor((H*.5-72)/34)+1;return{cols,rows,x0:(W-cols*56)/2+28}};
function rollType(){
 const q=Math.random();let t=q<.56?'n':q<.70?'h':q<.80?'c':q<.88?'b':q<.93?'x':q<.96?'s':'u';
 if((t==='x'&&wave<3)||(t==='s'&&wave<2))t='n';return t;
}
let uid=0;
function addBlock(x,y,t){
 const base=baseHp(wave),b={id:++uid,label:'block',position:{x,y},hw:25,hh:13,cr:t==='b'?13:7};
 const hp=t=='h'?base*3:t=='u'?Infinity:base;
 b.bf={t,hp,max:hp,fl:0,dead:false,ap:0,ox:0,oy:0,vx:0,vy:0,th:0,vth:0,st:0,sn:0};if(t!='u')alive++;
 blocks.push(b);return b;
}
function spawnWave(){
 springing.length=0;booms.length=0;dead.length=0;blocks=[];boss=null;alive=0;runDirty=false;
 const bw=isBoss(wave),fill=bw?.3:Math.min(FILL_MAX,FILL0+FILL_STEP*Math.floor((wave-1)/2)),{cols,rows,x0}=grid();
 if(bw){
  const hp=bossHp(wave);boss={id:++uid,label:'block',position:{x:W/2,y:92},hw:BOSS_W/2,hh:BOSS_H/2,cr:30};
  boss.bf={t:'B',hp,max:hp,fl:0,dead:false,ap:0,ox:0,oy:0,vx:0,vy:0,th:0,vth:0,st:0,sn:0};bossT=0;spitT=BOSS_SPIT;alive++;blocks.push(boss);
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
  const t=['n','n','b','x','c'][Math.floor(Math.random()*5)];addBlock(x,y,t);{const c=MATS[t].c;ring(x,y,34,c,4);sparks(x,y,0,3.15,16,2,7,c);smoke(x,y,4,16,lift(c,.5));bolt(boss.position.x,boss.position.y+30,x,y,HOT,3)}boss.bf.vy=3;if(boss.bf.st===0){springing.push(boss);boss.bf.st=1}boss.bf.sn=0;return;
 }
}
function setSlow(f,ms,x,y,z){if(calm())return;slow=f;slowT=ms;camX=x;camY=y;camZ=z}
function clearBalls(){for(const b of balls){const {x,y}=b.position;ring(x,y,40,HOT,5);sparks(x,y,0,3.15,24,3,10,HOT);stars(x,y,6,16,HOT)}balls=[];births=[]}
function waveClear(){
 const wasBoss=isBoss(wave);save.st.combo=Math.max(save.st.combo,best);wave++;save.st.wave=wave;goal('wave',1);if(wasBoss)goal('boss',1);persist();
 clearBalls();lk=-1;phase='clear';phT=0;setGo(false);
 pop(W/2,H*.28,wasBoss?gt('bossDown',{name:gt('b'+worldIdx(wave-1))}):gt('clear',{n:wave-1}),34);clearFx();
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
}
setArea(areaFor(wave),false);

/* every contact of a ball: sound, impact art, light, then the game rules */
function contact(b,o,nx,ny,px,py,side){
 const v=b.velocity,l=Math.hypot(v.x,v.y),face=Math.max(0,-(v.x*nx+v.y*ny)/(l||1)),k=Math.min(1,l/(spd()*1.4))*(.35+.65*face);
 b.bx.sq=.5+.5*face;b.bx.sa=Math.atan2(ny,nx);
 AU.play('hit',.45+.35*k,(o===boss?.6:.92)+Math.random()*.14,balls.length>3?35:0);
 ImpactManager.spawn(px+nx*IMPACT_POSITION_OFFSET,py+ny*IMPACT_POSITION_OFFSET,Math.atan2(ny,nx)+IMPACT_SPRITE_ROTATION_OFFSET);
 if(!o){wallHit(side,side===1?px:py,Math.min(7,l*.6));hitFx(px,py,nx,ny,k*.55,WD.main);return}
 hit(o,{x:nx,y:ny},b,px,py,k);return balls.includes(b);
}

/* ---------- Block impact feedback: temporary spring around the rest position (visual only; colliders stay put) ---------- */
/* state: 0 IDLE -> 1 IMPACTED (moving away) -> 2 RETURNING (moving back) -> 0 IDLE. Only hit blocks live in `springing`. */
const SP_K=.30,SP_C=.28,SPA_K=.30,SPA_C=.30,SP_MAX=6,SP_TH_MAX=.07,SP_EPS=.04,SP_MAX_STEPS=90;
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

function hit(b,n,bl,px,py,k){
 const f=b.bf;if(f.dead)return;
 const col=MATS[f.t==='B'?'h':f.t].c;
 f.fl=1;kickBlock(b,n,bl);ring(px,py,10+16*k,glowing()?'#ffffff':col,3);
 if(f.t=='b'){ring(b.position.x,b.position.y,44,TILE.b,5);glow(b.position.x,b.position.y,40,TILE.b,.1)}
 if(f.t=='u'){hitFx(px,py,n.x,n.y,k,TILE.u);return}
 bl.bx.idle=0;runDirty=true;
 const crit=Math.random()<critP(),d=dmg()*(crit?3:1)*(feverT>0?2:1);
 hitFx(px,py,n.x,n.y,k,col,crit);if(crit){pop(b.position.x,b.position.y-22,gt('crit'),17);shk=Math.max(shk,.45);stop_(32)}
 if(feverT<=0){fever=Math.min(1,fever+.012);if(fever>=1)startFever()}
 hurt(b,d,px,py,k>.7);
}
/* ---------- Pay: every coin the game hands out goes through earn(), which grows with the wave and the skin you wear ---------- */
const waveK=w=>1+.12*((w||wave)-1);                            /* wave 1 x1, wave 11 x2.2, wave 26 x4 */
const bonusOf=(id,w)=>{const b=id==='custom'?Math.max(...SKINS.filter(s=>save.own.includes(s.id)).map(s=>s.bonus)):(SKINS.find(s=>s.id===id)||SKINS[0]).bonus;return b*Math.min(3,1+.1*((w||wave)-1))};   /* your own design uses the best bonus you own; up to x3 at wave 21 */
const rate=()=>waveK()*(1+bonusOf(save.skin)),earn=()=>cval()*rate();
const mult=()=>(1+combo*.05)*(feverT>0?2:1);
/* one place where damage happens: balls, bombs and the boss's fall all end up here */
function hurt(b,d,x,y,hard){
 const f=b.bf;if(f.dead||f.t=='u')return;const bx=b.position.x,by=b.position.y,boss_=f.t==='B';
 f.hp-=d;f.fl=1;gain(Math.max(1,Math.floor(earn()*mult()*(f.t=='c'?3:1))));if(hard)shk=Math.max(shk,.22);
 if(f.hp>0)return;
 f.dead=true;dead.push(b);save.st.broken++;goal('break',1);addCombo();
 if(feverT<=0){fever=Math.min(1,fever+.03);if(fever>=1)startFever()}
 if(++pokeN>=POKE_EVERY){pokeN=0;if(pokes<POKES)pokes++}
 const k=Math.round(f.max*earn()*mult()*(boss_?.7:f.t=='c'?4:1.5));gain(k);pop(bx,by,'+'+fmt(k),boss_?34:13+Math.min(7,combo*.35));
 AU.play('brk',f.t=='h'||boss_?1:.8,Math.min(1.7,.88+combo*.035)*(boss_?.5:1),45);
 coinsFly(bx,by,boss_?26:f.t=='c'?6:2);if(boss_){shatter(b);bossFx(bx,by)}else breakFx(b,MATS[f.t].c);shk=Math.max(shk,boss_?2.4:(f.t=='h'?.7:.4)+Math.min(.5,combo*.02));stop_(boss_?160:f.t=='h'?42:22);
 if(f.t=='x')booms.push({x:bx,y:by,t:4});
 if(f.t=='s'&&balls.length+births.length<MAX_BALLS){const a=Math.random()*6.283;births.push({x:bx,y:by,vx:Math.cos(a),vy:Math.sin(a)})}
 if(boss_){save.st.boss++;buzz([30,40,80]);setSlow(.18,900,bx,by,1.2);for(const o of blocks)if(o!==b&&o.bf.t!='u'&&!o.bf.dead)booms.push({x:o.position.x,y:o.position.y,t:6+Math.random()*24|0,only:o})}
 else if(alive-dead.length<=0&&!boss){buzz(25);setSlow(.25,420,bx,by,1.18)}
}
const BOOM_R=86;
function boomStep(){
 for(let i=booms.length-1;i>=0;i--){const o=booms[i];if(--o.t>0)continue;booms.splice(i,1);
  if(o.only){hurt(o.only,1e12,o.x,o.y,true);continue}
  bombFx(o.x,o.y,BOOM_R);AU.play('brk',1,.55,30);AU.play('shot',.5,.7,30);shk=Math.max(shk,1.3);buzz(18);stop_(55);
  for(const b of blocks.slice()){const dx=b.position.x-o.x,dy=b.position.y-o.y,l=Math.hypot(dx,dy);if(l>1&&l<BOOM_R+(b===boss?50:0)){const f=b.bf;f.vx=dx/l*4;f.vy=dy/l*4;f.sn=0;bolt(o.x,o.y,b.position.x,b.position.y,'#ffb02e',3.4);if(f.st===0){springing.push(b);f.st=1}hurt(b,dmg()*4,b.position.x,b.position.y,true)}}
 }
}
const gain=n=>{save.coins+=n;goal('coin',n);dirty=true};
function addCombo(){
 combo++;comboT=COMBO_T;best=Math.max(best,combo);comboPop=1;goal('combo',combo);
 if(combo===10){pop(W/2,H*.4,gt('rainbow'),32);shk=Math.max(shk,.9);for(let i=0;i<3;i++)ring(W/2,H*.4,90+i*60,HOT,8);rays(W/2,H*.4,190,18,HOT);sparks(W/2,H*.4,0,3.15,60,5,15,HOT);flash(HOT,.2)}
 else if(combo>10&&combo%10==0){shk=Math.max(shk,.9);pop(W/2,H*.4,'x'+combo,38);rays(W/2,H*.4,210,20,HOT);ring(W/2,H*.4,170,HOT,9);sparks(W/2,H*.4,0,3.15,70,5,17,HOT)}
}
function startFever(){
 fever=1;feverT=FEVER_MS;save.st.fever++;goal('fever',1);pop(W/2,H*.36,gt('fever'),44);shk=1.6;buzz([15,30,15,30,40]);feverFx();
 for(let i=0;i<5;i++)setTimeout(()=>AU.play('buy',.6,.8+i*.18),i*70);
}

/* ---------- Launch, pull, drain ---------- */
function launch(){
 if(balls.length||births.length||lk>=0||paused||phase!=='play')return;
 fa={x:aim.x,y:aim.y};ang=Math.atan2(fa.y,fa.x);lk=0;save.st.runs++;pokes=POKES;pokeN=0;setGo(false);buzz(8);if(save.tut<1){save.tut=1;hint()}
}
function makeBall(x,y,vx,vy,k){
 const s=spd()*(k||1.35);balls.push({id:++uid,label:'ball',position:{x,y},velocity:{x:vx*s,y:vy*s},bx:{idle:0,sq:0,sa:0,spin:0,pull:null,path:[],tr:[],st:0,lx:x,ly:y,roll:0}});
}
function spit(){                                             /* the whole salvo leaves as a small fan */
 const n=nBalls(),mx=LX+fa.x*MZ,my=LY+fa.y*MZ,a=Math.atan2(fa.y,fa.x);
 for(let i=0;i<n;i++){let q=a+(i-(n-1)/2)*.13;q=Math.max(-2.94,Math.min(-.2,q));makeBall(mx,my,Math.cos(q),Math.sin(q))}
 AU.play('shot',.9,.97+Math.random()*.06);rec=1;shk=Math.max(shk,.5);launchFx(mx,my,a);
}
/* tap during flight: every ball curves to the finger like a magnet. Three charges, refilled by breaking blocks */
function poke(x,y){
 if(!balls.length||phase!=='play')return;if(pokes<=0){AU.deny();return}
 pokes--;goal('poke',1);if(save.tut<4){save.tut++;hint()}
 for(const b of balls){b.bx.pull={x,y,n:26};b.bx.idle=0;b.bx.spin=0}
 pullFx(x,y);shk=Math.max(shk,.35);
 AU.play('click',1,.6);AU.play('shot',.35,1.6);buzz(10);PK.l=1;PK.x=x;PK.y=y;
}
const PK={l:0,x:0,y:0};
function drain(b){
 drainFx(b.position.x);balls.splice(balls.indexOf(b),1);if(balls.length||births.length)return;
 combo=0;save.st.combo=Math.max(save.st.combo,best);persist();setGo(true);wait=700;gulp=1;AU.play('click',.5,.45);
}
let gulp=0;
/* Anti-stagnation: tiny curve toward the nearest breakable block, applied only after 3s without damage */
function nudge(ball){
 const v=ball.velocity,k=Math.min(1,(ball.bx.idle-3)/6);let tx=0,ty=-1,bd=1e9;
 for(const b of blocks){if(b.bf.t=='u')continue;const dx=b.position.x-ball.position.x,dy=b.position.y-ball.position.y,d=dx*dx+dy*dy;if(d<bd){bd=d;tx=dx;ty=dy}}
 const da=wrapA(Math.atan2(ty,tx)-Math.atan2(v.y,v.x));turn(v,Math.max(-1,Math.min(1,da))*(.025+.05*k)+(Math.random()-.5)*.03);
}
function restart(){
 balls=[];births=[];
 lk=-1;rec=0;shk=0;combo=0;comboT=0;best=0;slowT=0;slow=camZ=1;
 fxClear();ImpactManager.clear();
 phase='play';phT=0;lidT=0;card=null;WD=WORLDS[worldIdx(wave)];theme();setArea(areaFor(wave));hudWave=wave;dirty=true;spawnWave();persist();setGo(true);wait=700;
}
/* after each step: remove what broke, add new balls, catch the lost ones */
function post(){
 while(dead.length){const b=dead.pop(),i=blocks.indexOf(b);if(i>=0)blocks.splice(i,1);if(b===boss)boss=null;if(--alive<=0&&phase==='play'){waveClear();return}}
 while(births.length){const q=births.pop();makeBall(q.x,q.y,q.vx,q.vy,1.2);ring(q.x,q.y,46,TILE.s,6);stars(q.x,q.y,8,22,TILE.s);sparks(q.x,q.y,0,3.15,22,3,9,TILE.s)}
 for(let i=balls.length-1;i>=0;i--)if(balls[i].position.y>H+R*4)drain(balls[i]);
}
/* hit-stop: a blink of stillness that makes heavy blows land */
let freezeT=0,freezeAt=0;function stop_(ms){const n=performance.now();if(calm()||n-freezeAt<(ms>50?90:200))return;freezeAt=n;freezeT=Math.max(freezeT,ms)}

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
function traceAim(){                                          /* same solver as the real ball, so the line is the truth */
 let x=LX+aim.x*MZ,y=LY+aim.y*MZ,dx=aim.x,dy=aim.y,n=0,left=460,carry=16;
 for(let b=0;b<5&&left>0&&n<58;b++){
  const h=Phys.sweep(x,y,dx*left,dy*left,R,W,blocks),go=h?h.t*left:left;
  for(let q=carry;q<=go&&n<58;q+=16){AP[n*2]=x+dx*q;AP[n*2+1]=y+dy*q;n++}
  carry=16-((go-carry)%16+16)%16;x+=dx*go;y+=dy*go;left-=go;if(!h)break;
  if(h.o){AP[n*2]=x;AP[n*2+1]=y;n++;break}
  const vn=dx*h.nx+dy*h.ny;dx-=2*vn*h.nx;dy-=2*vn*h.ny;x+=h.nx*.01;y+=h.ny*.01;
 }
 apN=n;
}

/* ---------- Layout ---------- */
const M=20,MZ=48;
let cw=1,ch=1,dpr=1,sc=1,ox=0,oy=0,dprCap=3;
function resize(){const r=cv.getBoundingClientRect();if(r.width<2||r.height<2)return;dpr=Math.min(devicePixelRatio||1,dprCap);cw=r.width;ch=r.height;cv.width=Math.round(cw*dpr);cv.height=Math.round(ch*dpr);fit();drawBg()}
function fit(){sc=Math.min(cw/(W+2*M),ch/(H+2*M+2));ox=(cw-W*sc)/2;oy=Math.max(M*sc,ch-(H+20)*sc)}          /* bottom-aligned: the launcher sits right above its button */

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
const bp={x:0,y:0};
function render(now,alpha){
 const calmed=calm(),hotT=floodK>.5,K=dpr*sc,ik=hotT?'#ffffff':WD.ink,sh=calmed?0:shk,sx=sh>.01?(Math.random()-.5)*sh*6*dpr:0,sy=sh>.01?(Math.random()-.5)*sh*6*dpr:0;shk*=.87;
 ctx.setTransform(1,0,0,1,0,0);ctx.globalAlpha=1;ctx.fillStyle=WD.frame;ctx.fillRect(0,0,cv.width,cv.height);
 const z=1+(camZ-1)*camK,fxp=(ox+camX*sc)*dpr,fyp=(oy+camY*sc)*dpr;ctx.setTransform(z,0,0,z,(1-z)*fxp+sx,(1-z)*fyp+sy);ctx.drawImage(bgc,0,0);
 ctx.transform(dpr*sc,0,0,dpr*sc,dpr*ox,dpr*oy);ctx.textAlign='center';ctx.textBaseline='middle';
 ctx.save();trayPath(ctx);ctx.clip();flood(now);
 if(combo>1){                                                 /* the combo is pressed into the tray; it empties with the timer */
  const s=190,t=String(combo),hot=combo>=10,cc=hotT?'#ffffff':hot?HOT:WD.main,q=Math.max(0,comboT/COMBO_T);ctx.save();ctx.translate(W/2,H*.69);ctx.font=(hot?700:500)+' '+s+'px '+FONT;const k=1+comboPop*.1,tw=ctx.measureText(t).width,fs=Math.min(1,(W-50)/tw)*k;ctx.scale(fs,fs);
  ctx.fillStyle=mix(cc,hotT?.22:.13);ctx.fillText(t,0,0);ctx.beginPath();ctx.rect(-500,s*.42-s*.84*q,1000,s*.84*q);ctx.clip();ctx.fillStyle=mix(cc,hot?.85:.38);ctx.fillText(t,0,0);ctx.restore()}
 drawWalls(ctx);fxUnder();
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
 if(!balls.length&&lk<0&&phase==='play'&&!paused){traceAim();const fl=calmed?0:(now/420)%1;for(let i=0;i<apN;i++){const k=1-i/apN;ctx.fillStyle=mix(hotT?'#ffffff':WD.main,Math.min(1,(.35+.55*k)*(1+.6*Math.max(0,1-Math.abs(i/apN-fl)*7))));dot(ctx,AP[i*2],AP[i*2+1],1.4+1.9*k);ctx.fill()}}
 if(PK.l>0){ctx.strokeStyle=mix(hotT?'#ffffff':HOT,PK.l*.8);ctx.lineWidth=2.6;for(const q of [1,.6]){dot(ctx,PK.x,PK.y,46*PK.l*q+3);ctx.stroke()}ctx.fillStyle=mix(hotT?'#ffffff':HOT,PK.l);dot(ctx,PK.x,PK.y,3);ctx.fill()}
 barrel(now);
 /* balls are drawn between two physics steps, on their true path: smooth on 90 and 120 Hz screens too */
 const time=simT-STEP+alpha*STEP;
 for(const b of balls){ballAt(b,alpha,bp);drawTrail(b,bp.x,bp.y,time)}
 for(const b of balls){
  const v=b.velocity,B=b.bx,sp=Math.hypot(v.x,v.y),st=1+Math.min(1,sp/(spd()*1.4))*.16,a=Math.atan2(v.y,v.x);ballAt(b,alpha,bp);
  ctx.save();ctx.translate(bp.x,bp.y);
  if(B.sq>.06){ctx.rotate(B.sa);ctx.scale(1-.34*B.sq,1+.24*B.sq);ctx.rotate(-B.sa)}else{ctx.rotate(a);ctx.scale(st,1/st);ctx.rotate(-a)}B.sq*=.8;   /* flattens against what it hits, stretches in flight */
  if((save.skin==='custom'?ROLLS.includes(save.custom.p):['melon','rice','moon','disco'].includes(save.skin)))ctx.rotate(B.roll);drawBall(ctx,R,{x:v.x/sp||0,y:v.y/sp||0},now);ctx.restore();
 }
 fxOver();
 for(const o of TX){if(o.l<=0)continue;const e=1-o.l,k=e<.12?.6+.4*e/.12:1;ctx.globalAlpha=Math.min(1,o.l*2.4);let q=o.z*k;ctx.font='700 '+q+'px '+FONT;const w=ctx.measureText(o.t).width;if(w>W-30)q*=(W-30)/w;softText(ctx,o.t,o.x,o.y-(1-(1-e)*(1-e))*22,q)}ctx.globalAlpha=1;
 ctx.restore();
 lip();meter(now);
 if(balls.length||lk>=0)for(let i=0;i<POKES;i++){const x=LX+(i-1)*13,y=H+LIP_DOT;ctx.fillStyle=i<pokes?HOT:mix(WD.ink,.22);dot(ctx,x,y,i<pokes?3.4:2.6);ctx.fill()}
 for(const o of CF){if(o.l<=0||o.d<0)continue;const t=o.d,u=1-t,ex=(26-ox)/sc,ey=(-14-oy)/sc,x=u*u*o.sx+2*u*t*o.mx+t*t*ex,y=u*u*o.sy+2*u*t*o.my+t*t*ey,w=Math.abs(Math.cos(t*12))*5+.8;ctx.beginPath();ctx.ellipse(x,y,w,5.6,0,0,6.2832);ctx.fillStyle='#ffca3a';ctx.fill();ctx.strokeStyle='#b87400';ctx.lineWidth=1.3;ctx.stroke()}
 ctx.setTransform(dpr,0,0,dpr,0,0);drawPlates(ctx,lid);
}
const LIP_DOT=14;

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
 if(boss){const A=W/2-BOSS_W/2-28;boss.position.x=W/2+Math.sin(bossT)*A;boss.position.y=92+Math.sin(bossT*2.3)*8}
 for(const b of balls.slice()){
  if(!balls.includes(b))break;                                /* the wave ended inside this step */
  moveBall(b,contact);const B=b.bx,p=b.position,q=B.path;
  for(let i=0;i<q.length;i+=3)B.tr.push(q[i+1],q[i+2],simT-STEP+q[i]*STEP);while(B.tr.length>3&&simT-B.tr[2]>640)B.tr.splice(0,3);
  B.idle+=STEP/1000;B.roll+=b.velocity.x*.02+B.spin*4;trailEmit(b);
  if(++B.st%90==0){if(Math.hypot(p.x-B.lx,p.y-B.ly)<30)B.idle=Math.max(B.idle,3.5);B.lx=p.x;B.ly=p.y}
  if(B.idle>3&&B.st%24==0)nudge(b);
 }
 post();
 if(!balls.length&&!births.length&&auto&&lk<0&&phase==='play'&&(wait-=STEP)<=0)launch();
 rec*=.84;gulp*=.88;if(PK.l>0)PK.l-=.05;comboPop*=.84;
 if(comboT>0&&phase==='play'&&(comboT-=STEP/1000)<=0)combo=0;
 if(feverT>0&&phase==='play'&&balls.length){feverT-=STEP;if(feverT<=0){feverT=0;fever=0}}
 fxStep();
}
let last=performance.now(),acc=0,fSum=0,fN=0;
function frame(t){
 requestAnimationFrame(frame);const dt=Math.min(100,t-last);last=t;
 if(!paused){
  if(freezeT>0)freezeT-=dt;
  if(slowT>0){slowT-=dt;if(slowT<=0)slow=1}camK+=((slowT>0?1:0)-camK)*Math.min(1,dt/90);
  if(freezeT<=0)acc=Math.min(acc+dt*(slowT>0?slow:1),50);while(acc>=STEP){acc-=STEP;stepSim()}
  /* full device sharpness (up to 3x); only a device that cannot hold ~40fps falls back to 2x, never lower */
  fSum+=dt;if(++fN==90){if(fSum/fN>24&&dprCap>2&&dpr>2){dprCap=2;resize()}else if(fSum/fN>20)fxQ=Math.max(.35,fxQ*.8);else if(fSum/fN<17.5)fxQ=Math.min(1,fxQ*1.05);fSum=0;fN=0}
 }
 {const f=feverT>0?1:0;floodK=Math.max(0,Math.min(1,floodK+(f?dt/460:-dt/380)))}                  /* runs on real time, so it also fills between shots */
 lid+=(lidT>lid?1:-1)*Math.min(Math.abs(lidT-lid),dt/(calm()?120:lidT?320:430));
 showCard(!started||(card&&lid>.9&&lidT===1));
 render(t,Math.min(1,acc/STEP));uiFrame(dt,t);
}
