"use strict";
/* ---------- Upgrades ---------- */
/* cap = highest level before the first rebirth, per = how much every rebirth adds to it (game/rebirth.js) */
const UP=[{k:'p',n:'POWER',base:10,g:1.62,cap:16,per:7,c:'#ff6a3d'},{k:'s',n:'SPEED',base:20,g:1.8,cap:10,per:3,c:'#35c7e0'},{k:'b',n:'BOUNCE',base:16,g:1.8,cap:8,per:3,c:'#a578ff'},{k:'c',n:'COIN',base:20,g:1.66,cap:14,per:6,c:'#ffc629'},{k:'n',n:'BALLS',base:300,g:9,cap:3,per:1,c:'#6bdc62'},{k:'x',n:'CRIT',base:60,g:1.9,cap:8,per:3,c:'#ff4470'}];
/* what a level is worth; there is no last level, only smaller steps */
const dmgAt=l=>1+l*.75,spdAt=l=>8+.5*Math.min(l,12)+.2*Math.max(0,l-12),restAt=l=>.86+.3*(1-Math.exp(-l/12)),cvalAt=l=>1+l*.5,critAt=l=>Math.min(.5,l*.04),critXAt=l=>3+Math.max(0,l-12)*.25,reloadAt=l=>Math.max(550,1900*Math.pow(.955,l));
const dmg=()=>dmgAt(save.lv.p),spd=()=>spdAt(save.lv.s),rest=()=>restAt(save.lv.b),cval=()=>cvalAt(save.lv.c),nBalls=()=>1+save.lv.n,critP=()=>critAt(save.lv.x);
const cost=u=>Math.round(u.base*Math.pow(u.g,save.lv[u.k])),isMax=u=>save.lv[u.k]>=capOf(u);
function buy(u){
 if(isMax(u))return false;const c=cost(u);if(save.coins<c){AU.deny();return false}
 AU.play('buy',.9,1+Math.min(.3,save.lv[u.k]*.02));save.coins-=c;save.lv[u.k]++;persist();dirty=true;return true;
}

/* ---------- World state (ball physics lives in physics.js) ---------- */
const MAX_BALLS=36,POKES=3,POKE_EVERY=6,FEVER_MS=8000;
let balls=[],births=[],blocks=[],dead=[],booms=[],boss=null,bossT=0,spitT=0,alive=0,wave=save.st.wave,combo=0,comboT=0,best=0,aim={x:.25,y:-.97},dragging=false,auto=false,dirty=true,lk=-1,fa={x:0,y:-1},ang=-1.3,rec=0,shk=0,runDirty=false,started=false;
let pokes=POKES,pokeN=0,fever=0,feverT=0,lid=1,lidT=1,card=null,reload=0,queued=false,cols_=6;

/* ---------- Play area & waves ---------- */
const MAX_BLOCKS=260,FILL0=.46,FILL_STEP=.02,FILL_MAX=.6,ROW=34,COMBO_T=3,CLEAR_MS=900,CARD_MS=1100,BOSS_CARD_MS=1900,OPEN_MS=450,BOSS_SPIT=6;
const baseHp=w=>Math.max(2,Math.round(2*Math.pow(1.2,Math.min(w,15)-1)*Math.pow(1.12,Math.max(0,w-15))));
const bossHp=w=>baseHp(w)*(35+w*4);
/* the tower grows by almost a row every wave: 8 rows on wave 1, 17 on wave 11, 34 on wave 30, 60 at most */
const rowsFor=w=>isBoss(w)?Math.min(40,9+Math.floor(w*.45)):Math.min(60,8+Math.floor((w-1)*.9));
const areaFor=w=>{cols_=colsFit();return{w:24+cols_*56,h:72+(rowsFor(w)-1)*ROW+262}};
function setArea(a,refresh=true){W=a.w;H=a.h;if(refresh)fit();H=Math.max(H,VH-14);LX=W/2;LY=H-26;floorN=0;floorGoal=H;if(refresh)drawBg()}
/* title -> open -> play -> clear -> shut (eyelids close, new wave is built behind them) -> open -> play */
let phase='title',phT=0,hudWave=wave;
const grid=()=>{const cols=Math.floor((W-24)/56);return{cols,rows:rowsFor(wave),x0:(W-cols*56)/2+28}};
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
 const bw=isBoss(wave),fill=bw?.3:Math.min(FILL_MAX,FILL0+FILL_STEP*Math.floor((wave-1)/3)),{cols,rows,x0}=grid();
 if(bw){
  const hp=bossHp(wave);boss={id:++uid,label:'block',position:{x:W/2,y:92},hw:BOSS_W/2,hh:BOSS_H/2,cr:30};
  boss.bf={t:'B',hp,max:hp,fl:0,dead:false,ap:0,ox:0,oy:0,vx:0,vy:0,th:0,vth:0,st:0,sn:0};bossT=0;spitT=BOSS_SPIT;alive++;blocks.push(boss);
 }
 const cells=[];for(let r=bw?4:0;r<rows;r++){if(r%9===8&&rows>12)continue;for(let c=0;c<cols;c++)cells.push([r,c])}   /* every ninth row is a gap where balls can rattle around */
 for(let i=cells.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[cells[i],cells[j]]=[cells[j],cells[i]]}
 let n=0,un=0;const maxU=Math.max(1,Math.floor(cells.length*.04));
 for(const [r,c] of cells){
  if(n>=MAX_BLOCKS)break;if(Math.random()>fill)continue;
  let t=rollType();if(t=='u'&&(un>=maxU||bw))t='n';if(t=='u')un++;
  addBlock(x0+c*56,72+r*ROW,t);n++;
 }
 if(!alive)spawnWave();
}
/* the boss coughs up a helper into a free cell now and then */
function bossSpit(){
 const {cols,x0}=grid();if(blocks.length>150)return;
 for(let k=0;k<12;k++){
  const x=x0+Math.floor(Math.random()*cols)*56,y=72+(4+Math.floor(Math.random()*5))*ROW;if(y>H-250)continue;
  if(blocks.some(b=>b!==boss&&Math.abs(b.position.x-x)<50&&Math.abs(b.position.y-y)<26)||balls.some(b=>Math.hypot(b.position.x-x,b.position.y-y)<48))continue;
  const t=['n','n','b','x','c'][Math.floor(Math.random()*5)];addBlock(x,y,t);{const c=MATS[t].c;ring(x,y,34,c,4);sparks(x,y,0,3.15,16,2,7,c);smoke(x,y,4,16,lift(c,.5));bolt(boss.position.x,boss.position.y+30,x,y,HOT,3)}boss.bf.vy=3;if(boss.bf.st===0){springing.push(boss);boss.bf.st=1}boss.bf.sn=0;return;
 }
}
function clearBalls(){for(const b of balls){const {x,y}=b.position;ring(x,y,40,HOT,5);sparks(x,y,0,3.15,24,3,10,HOT);stars(x,y,6,16,HOT)}balls=[];births=[]}
function waveClear(){
 const wasBoss=isBoss(wave);save.st.combo=Math.max(save.st.combo,best);wave++;save.st.wave=wave;goal('wave',1);if(wasBoss)goal('boss',1);persist();
 clearBalls();lk=-1;queued=false;phase='clear';phT=0;
 pop(W/2,VY(.28),wasBoss?gt('bossDown',{name:gt('b'+worldIdx(wave-1))}):gt('clear',{n:wave-1}),40,wasBoss?HOT:'');clearFx();
}
function phaseStep(dt){
 phT+=dt;
 if(phase==='clear'){if(phT>=CLEAR_MS){phase='shut';phT=0;lidT=1;const w=worldIdx(wave),b=isBoss(wave);
   card=rbCard?{big:gt('rb_card',{n:save.rb}),small:gt('rb_small',{n:rbMul()})}:{big:b?gt('b'+w):gt('wave',{n:wave}),small:b?gt('boss')+', '+gt('wave',{n:wave}):gt('w'+w)};fillCard();if(b){AU.play('hit',1,.35);AU.play('brk',.9,.4)}}}
 else if(phase==='shut'){
  if(lid>.995){if(!card.built){card.built=true;buildWave()}if(phT>=(isBoss(wave)||rbCard?BOSS_CARD_MS:CARD_MS)){phase='open';rbCard=false;phT=0;lidT=0;if(isBoss(wave)){AU.play('hit',1,.45);shk=.8}}}
 }else if(phase==='open'){if(phT>=OPEN_MS){phase='play';reload=350}}
}
function buildWave(){WD=WORLDS[worldIdx(wave)];theme();setArea(areaFor(wave));hudWave=wave;dirty=true;spawnWave();startPan()}
function wake(){                                              /* first tap on the title: the eye opens */
 if(started)return;started=true;AU.unlock();setTimeout(()=>AU.play('shot',.7,.6),60);phase='open';phT=0;lidT=0;card=null;document.body.classList.add('awake');startPan();
}

/* every contact of a ball: sound, impact art, light, then the game rules */
function contact(b,o,nx,ny,px,py,side){
 const v=b.velocity,l=Math.hypot(v.x,v.y),face=Math.max(0,-(v.x*nx+v.y*ny)/(l||1)),k=Math.min(1,l/(spd()*1.4))*(.35+.65*face);
 b.bx.sq=.5+.5*face;b.bx.sa=Math.atan2(ny,nx);
 const near_=sees(py);AU.play('hit',(.45+.35*k)*(near_?1:.4),(o===boss?.6:.92)+Math.random()*.14,balls.length>3?35:0);
 if(near_)ImpactManager.spawn(px+nx*IMPACT_POSITION_OFFSET,py+ny*IMPACT_POSITION_OFFSET,Math.atan2(ny,nx)+IMPACT_SPRITE_ROTATION_OFFSET);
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
function settleBlock(f){f.pox=f.poy=f.pth=0;f.ox=f.oy=f.vx=f.vy=f.th=f.vth=0;f.st=0}
function updateSprings(){
 for(let i=springing.length-1;i>=0;i--){
  const b=springing[i],f=b.bf;let done=false;
  if(f.dead){settleBlock(f);done=true}
  else{
   f.pox=f.ox;f.poy=f.oy;f.pth=f.th;f.vx-=SP_K*f.ox+SP_C*f.vx;f.vy-=SP_K*f.oy+SP_C*f.vy;f.ox+=f.vx;f.oy+=f.vy;       /* force toward rest + velocity damping */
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
 const crit=Math.random()<critP(),d=dmg()*(crit?critXAt(save.lv.x):1)*(feverT>0?2:1);
 hitFx(px,py,n.x,n.y,k,col,crit);if(crit){pop(b.position.x,b.position.y-22,gt('crit'),21,HOT);shk=Math.max(shk,.45);stop_(32)}
 if(feverT<=0){fever=Math.min(1,fever+.012);if(fever>=1)startFever()}
 hurt(b,d,px,py,k>.7);
}
/* ---------- Pay: every coin the game hands out goes through earn(), which grows with the wave and the skin you wear ---------- */
const waveK=w=>1+.12*((w||wave)-1);                            /* wave 1 x1, wave 11 x2.2, wave 26 x4 */
const bonusOf=(id,w)=>{const b=id==='custom'?Math.max(...SKINS.filter(s=>save.own.includes(s.id)).map(s=>s.bonus)):(SKINS.find(s=>s.id===id)||SKINS[0]).bonus;return b*Math.min(3,1+.1*((w||wave)-1))};   /* your own design uses the best bonus you own; up to x3 at wave 21 */
const rate=()=>waveK()*(1+bonusOf(save.skin))*rbMul(),earn=()=>cval()*rate();
const COMBO_CAP=40,comboLen=()=>Math.max(1.2,COMBO_T-combo*.02);     /* the pay bonus stops at +200%, and long combos have to be fed faster */
const mult=()=>(1+Math.min(COMBO_CAP,combo)*.05)*(feverT>0?2:1);
/* one place where damage happens: balls, bombs and the boss's fall all end up here */
function hurt(b,d,x,y,hard){
 const f=b.bf;if(f.dead||f.t=='u')return;const bx=b.position.x,by=b.position.y,boss_=f.t==='B',vis=sees(by);
 f.hp-=d;f.fl=1;gain(Math.max(1,Math.floor(earn()*mult()*(f.t=='c'?3:1))));if(hard)shk=Math.max(shk,.22);
 if(f.hp>0)return;
 f.dead=true;dead.push(b);save.st.broken++;goal('break',1);addCombo();
 if(feverT<=0){fever=Math.min(1,fever+.03);if(fever>=1)startFever()}
 if(++pokeN>=POKE_EVERY){pokeN=0;if(pokes<POKES)pokes++}
 const k=Math.round(Math.pow(f.max,.85)*earn()*mult()*(boss_?.7:f.t=='c'?4:1.5));gain(k);pop(bx,by,'+'+fmt(k),boss_?50:15+Math.min(9,combo*.45),boss_?HOT:'');
 AU.play('brk',(f.t=='h'||boss_?1:.8)*(vis?1:.4),Math.min(1.7,.88+combo*.035)*(boss_?.5:1),45);
 coinsFly(bx,by,boss_?26:f.t=='c'?6:2);if(boss_){shatter(b);bossFx(bx,by)}else breakFx(b,MATS[f.t].c);if(vis){shk=Math.max(shk,boss_?2.4:(f.t=='h'?.7:.4)+Math.min(.5,combo*.02));stop_(boss_?160:f.t=='h'?42:22)}
 if(f.t=='x')booms.push({x:bx,y:by,t:4});
 if(f.t=='s'&&balls.length+births.length<MAX_BALLS){const a=Math.random()*6.283;births.push({x:bx,y:by,vx:Math.cos(a),vy:Math.sin(a)})}
 if(boss_){save.st.boss++;buzz([30,40,80]);setSlow(.09,60,620,1000,bx,by,1.22);for(const o of blocks)if(o!==b&&o.bf.t!='u'&&!o.bf.dead)booms.push({x:o.position.x,y:o.position.y,t:6+Math.random()*24|0,only:o})}
 else if(alive-dead.length<=0&&!boss){buzz(25);setSlow(.13,50,240,620,bx,by,1.17)}
}
const BOOM_R=86;
function boomStep(){
 for(let i=booms.length-1;i>=0;i--){const o=booms[i];if(--o.t>0)continue;booms.splice(i,1);
  if(o.only){hurt(o.only,1e12,o.x,o.y,true);continue}
  bombFx(o.x,o.y,BOOM_R);AU.play('brk',1,.55,30);AU.play('shot',.5,.7,30);if(sees(o.y)){shk=Math.max(shk,1.3);buzz(18);stop_(55)}
  for(const b of blocks.slice()){const dx=b.position.x-o.x,dy=b.position.y-o.y,l=Math.hypot(dx,dy);if(l>1&&l<BOOM_R+(b===boss?50:0)){const f=b.bf;f.vx=dx/l*4;f.vy=dy/l*4;f.sn=0;bolt(o.x,o.y,b.position.x,b.position.y,'#ffb02e',3.4);if(f.st===0){springing.push(b);f.st=1}hurt(b,dmg()*4,b.position.x,b.position.y,true)}}
 }
}
const gain=n=>{save.coins+=n;goal('coin',n);dirty=true};
function addCombo(){
 combo++;comboT=comboLen();best=Math.max(best,combo);numHit(combo);goal('combo',combo);
}
function startFever(){
 fever=1;feverT=FEVER_MS;save.st.fever++;goal('fever',1);pop(W/2,VY(.34),gt('fever'),62,'#ffffff');setSlow(.28,50,130,520,W/2,VY(.4),1.08);shk=1.6;buzz([15,30,15,30,40]);feverFx();
 for(let i=0;i<5;i++)setTimeout(()=>AU.play('buy',.6,.8+i*.18),i*70);
}

/* ---------- Launch, pull, drain ---------- */
/* the launcher reloads on its own clock: fire again as soon as it is ready, however many balls are still out there */
const reloadMs=()=>reloadAt(save.lv.s);
const ready=()=>phase==='play'&&lk<0&&reload<=0&&!paused&&balls.length+births.length+nBalls()<=MAX_BALLS;
function launch(byAuto){
 if(!ready()){if(phase==='play'&&!byAuto&&!paused)queued=true;return false}
 queued=false;skipPan();fa={x:aim.x,y:aim.y};
 if(byAuto){const a=Math.max(-2.9,Math.min(-.24,Math.atan2(aim.y,aim.x)+Math.sin(save.st.runs*1.7)*.26));fa={x:Math.cos(a),y:Math.sin(a)}}      /* Auto sweeps around your aim */
 ang=Math.atan2(fa.y,fa.x);lk=0;reload=reloadMs();shotAuto=!!byAuto;save.st.runs++;pokes=Math.min(POKES,pokes+1);buzz(8);if(save.tut<1){save.tut=1;hint()}goPulse();return true;
}
let shotAuto=false;
function makeBall(x,y,vx,vy,k){
 const s=spd()*(k||1.35);balls.push({id:++uid,label:'ball',position:{x,y},velocity:{x:vx*s,y:vy*s},bx:{idle:0,sq:0,sa:0,spin:0,pull:null,path:[],tr:[],st:0,lx:x,ly:y,roll:0}});
}
function spit(){                                             /* the whole salvo leaves as a small fan */
 const n=nBalls(),mx=LX+fa.x*MZ,my=LY+fa.y*MZ,a=Math.atan2(fa.y,fa.x);
 for(let i=0;i<n;i++){let q=a+(i-(n-1)/2)*.13;q=Math.max(-2.94,Math.min(-.2,q));makeBall(mx,my,Math.cos(q),Math.sin(q))}
 if(!shotAuto||balls.length===n){focus=balls[balls.length-1];focusLock=simT+1100}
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
 save.st.combo=Math.max(save.st.combo,best);persist();gulp=1;AU.play('click',.5,.45);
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
 lk=-1;rec=0;shk=0;combo=0;comboT=0;best=0;slowOff();numReset();
 fxClear();ImpactManager.clear();reload=0;queued=false;pokes=POKES;
 phase='play';phT=0;lidT=0;card=null;WD=WORLDS[worldIdx(wave)];theme();setArea(areaFor(wave));hudWave=wave;dirty=true;spawnWave();startPan();persist();
}
/* after each step: remove what broke, add new balls, catch the lost ones */
function post(){
 while(dead.length){const b=dead.pop(),i=blocks.indexOf(b);if(i>=0)blocks.splice(i,1);if(b===boss)boss=null;if(--alive<=0&&phase==='play'){waveClear();return}}
 while(births.length){const q=births.pop();makeBall(q.x,q.y,q.vx,q.vy,1.2);ring(q.x,q.y,46,TILE.s,6);stars(q.x,q.y,8,22,TILE.s);sparks(q.x,q.y,0,3.15,22,3,9,TILE.s)}
 for(let i=balls.length-1;i>=0;i--)if(balls[i].position.y>H+R*4)drain(balls[i]);
}
/* hit-stop: a blink of stillness that makes heavy blows land */
let freezeT=0,freezeAt=0;function stop_(ms){const n=performance.now();if(calm()||SM.t>=0||n-freezeAt<(ms>50?90:200))return;freezeAt=n;freezeT=Math.max(freezeT,ms)}

/* ---------- Input ---------- */
const toWorld=e=>{const r=cv.getBoundingClientRect();return{x:(e.clientX-r.left-ox)/sc,y:(e.clientY-r.top-oy)/sc}};
function aimTo(e){const q=toWorld(e),px=q.x-LX,py=q.y-LY,l=Math.hypot(px,py)||1;let x=px/l,y=py/l;if(y>-.2){y=-.2;x=(x<0?-1:1)*.9798}aim={x,y}}
/* drag anywhere to aim and let go to fire, even while balls are flying; a quick tap during flight pulls the balls */
const press={id:-1,x:0,y:0,t:0,e:null};
const startAim=()=>{if(dragging)return;dragging=true;queued=false;skipPan()};
cv.addEventListener('pointerdown',e=>{
 if(!started){wake();return}if(paused||press.id!==-1)return;
 press.id=e.pointerId;press.x=e.clientX;press.y=e.clientY;press.t=performance.now();press.e={clientX:e.clientX,clientY:e.clientY};cv.setPointerCapture(e.pointerId);
 if(!balls.length){startAim();aimTo(press.e)}});
cv.addEventListener('pointermove',e=>{
 if(e.pointerId!==press.id)return;press.e={clientX:e.clientX,clientY:e.clientY};if(!dragging&&Math.hypot(e.clientX-press.x,e.clientY-press.y)>10)startAim();if(dragging)aimTo(press.e)});
cv.addEventListener('pointerup',e=>{
 if(e.pointerId!==press.id)return;press.id=-1;if(paused){dragging=false;return}
 if(dragging){aimTo(e);dragging=false;launch()}else if(balls.length){const q=toWorld(e);poke(Math.max(0,Math.min(W,q.x)),Math.max(0,Math.min(H,q.y)))}});
cv.addEventListener('pointercancel',e=>{if(e.pointerId===press.id){press.id=-1;dragging=false}});
/* the camera moves while you aim, so the aim is taken again every frame; holding still also starts aiming */
function aimFrame(){if(press.id===-1)return;if(!dragging&&performance.now()-press.t>240)startAim();if(dragging&&press.e)aimTo(press.e)}
/* where the shot will go: follows wall bounces, stops at the first block */
const AP=new Float32Array(120);let apN=0;
function traceAim(){                                          /* same solver as the real ball, so the line is the truth */
 let x=LX+aim.x*MZ,y=LY+aim.y*MZ,dx=aim.x,dy=aim.y,n=0,left=540,carry=16;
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
const MZ=48;
let fieldR={left:0,top:0};
function resize(){
 const r=cv.getBoundingClientRect();if(r.width<2||r.height<2)return;fieldR=r;dpr=Math.min(devicePixelRatio||1,dprCap);cw=r.width;ch=r.height;cv.width=Math.round(cw*dpr);cv.height=Math.round(ch*dpr);
 /* a turned or resized screen gets a field that fits it, but never in the middle of a fight */
 if(colsFit()!==cols_&&!runDirty&&!balls.length&&(phase==='play'||phase==='title')){setArea(areaFor(wave));spawnWave();camHome();return}
 const low=cam>=camLow()-2;fit();if(H<VH-14){H=VH-14;LY=H-26;floorGoal=H}cam=low?camLow():clampCam(cam);drawBg()}
function fit(){sc=Math.min(cw/(W+12),(ch-PAD)/430);ox=(cw-W*sc)/2;VH=(ch-PAD)/sc}

/* ---------- Render ---------- */
/* launcher: a porcelain dome with a short barrel; the ball waits in its mouth */
function barrel(now){
 if(!sees(LY,90))return;const m=glaze(WD.main),idle=lk<0&&reload<240,suck=lk>=0&&lk<6?lk/6:0,L=40-rec*9-suck*6,K=dpr*sc;
 ctx.save();ctx.translate(LX,LY+16);ctx.rotate(ang+1.5708);
 ctx.fillStyle=m.e;rr(ctx,-15,-L-6,30,L+6,[8,8,2,2]);ctx.fill();ctx.fillStyle=m.b;rr(ctx,-13.2,-L-4.4,26.4,L+6,[6.5,6.5,1,1]);ctx.fill();ctx.fillStyle=m.a;rr(ctx,-10,-L+8,5,L-8,2.5);ctx.fill();
 ctx.fillStyle='#fff';ctx.fillRect(-13.2,-L+7,26.4,3);ctx.fillStyle=drop(WD.main,.62);rr(ctx,-10.5,-L-3.4,21,5.4+suck*4,2.7);ctx.fill();
 if(idle&&phase==='play'){ctx.translate(0,-L-6);ctx.rotate(-ang-1.5708);drawBall(ctx,R*.95*Math.min(1,1-reload/240),{x:aim.x,y:aim.y},now)}
 ctx.restore();
 ctx.save();ctx.translate(LX,LY+22);ctx.shadowColor=mix(WD.dark?'#04020f':WD.ink,.3);ctx.shadowBlur=5*K;ctx.shadowOffsetY=2*K;ctx.fillStyle=m.e;dot(ctx,0,0,26);ctx.fill();ctx.shadowColor='transparent';const g=ctx.createLinearGradient(0,-24,0,20);g.addColorStop(0,m.a);g.addColorStop(.6,m.b);ctx.fillStyle=g;dot(ctx,0,0,24);ctx.fill();ctx.fillStyle='rgba(255,255,255,.55)';ctx.beginPath();ctx.ellipse(-9,-13,6,3.2,-.6,0,6.2832);ctx.fill();ctx.restore();
}
/* front edge of the tray: balls that fall slip under it */
function lip(){
 const y=H+8;if(!sees(y,20))return;ctx.save();ctx.shadowColor=WD.dark?'rgba(4,2,20,.6)':mix(WD.ink,.24);ctx.shadowBlur=6*dpr*sc;ctx.shadowOffsetY=-2*dpr*sc;ctx.fillStyle=WD.frame;rr(ctx,-ox/sc-20,y,cw/sc+40,120,0);ctx.fill();ctx.restore();
 if(gulp>.02){const k=1-gulp;ctx.strokeStyle=mix(WD.ink,gulp*.5);ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(LX-W*.5*k,y);ctx.lineTo(LX+W*.5*k,y);ctx.stroke()}
}
/* the frame above the tray stays put while the tower slides under it */
function topLip(){
 const y=cam-3/sc,deep=Math.min(1,Math.max(0,(cam+5)/40));ctx.save();ctx.shadowColor=WD.dark?'rgba(4,2,20,.6)':mix(WD.ink,.26);ctx.shadowBlur=7*dpr*sc*deep;ctx.shadowOffsetY=2*dpr*sc*deep;if(!deep)ctx.shadowColor='transparent';ctx.fillStyle=WD.frame;ctx.fillRect(-ox/sc-20,y-90,cw/sc+40,90);ctx.restore();
}
/* fever meter: a bead that slides along a groove above the tray */
function meter(now){
 const x0=14,x1=W-14,y=cam-11/sc,on=feverT>0,p=on?feverT/FEVER_MS:fever,x=x0+(x1-x0)*p;ctx.lineCap='round';
 ctx.strokeStyle=WD.deep;ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(x0,y);ctx.lineTo(x1,y);ctx.stroke();ctx.strokeStyle=HOT;ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(x0,y);ctx.lineTo(x,y);ctx.stroke();
 ctx.save();ctx.translate(x,y);const r=6+(on&&!calm()?Math.sin(now/90)*.8:0);ctx.fillStyle='#fff';dot(ctx,0,0,r+1.4);ctx.fill();orb(ctx,r,HOT);ctx.restore();
}
/* fever floods the tray with colour from the launcher up; it drains the same way */
function flood(now){
 if(floodK<=0)return;const e=calm()?1:1-Math.pow(1-floodK,3);
 const g=ctx.createLinearGradient(0,cam,0,cam+VH);g.addColorStop(0,'#ff2f6d');g.addColorStop(1,'#ff9a2e');ctx.fillStyle=g;dot(ctx,W/2,VY(1),Math.hypot(W/2,VH)*1.03*e);ctx.fill();
 if(!calm()){ctx.save();dot(ctx,W/2,VY(1),Math.hypot(W/2,VH)*1.03*e);ctx.clip();ctx.strokeStyle='rgba(255,255,255,.16)';ctx.lineWidth=16;const o=(now/16)%70;for(let i=0;i<14;i++){dot(ctx,W/2,VY(1),o+i*70);ctx.stroke()}ctx.restore()}
}
const ALL4=[[0,0],[1,0],[0,1],[1,1]];
const bp={x:0,y:0};
let realK=1;
function render(now,alpha){
 FU=1-alpha;
 const calmed=calm(),hotT=floodK>.5,K=dpr*sc,ik=hotT?'#ffffff':WD.ink,sh=calmed?0:shk,sx=sh>.01?(Math.random()-.5)*sh*6*dpr:0,sy=sh>.01?(Math.random()-.5)*sh*6*dpr:0;shk*=Math.pow(.87,realK);
 const camS=Math.round(cam*K)/K;oy=PAD-camS*sc;                 /* whole device pixels: tiles stay crisp while the view scrolls */
 ctx.setTransform(1,0,0,1,0,0);ctx.globalAlpha=1;ctx.fillStyle=WD.frame;ctx.fillRect(0,0,cv.width,cv.height);
 const z=1+(SM.z-1)*camK,fxp=(ox+SM.x*sc)*dpr,fyp=(oy+SM.y*sc)*dpr;ctx.setTransform(z,0,0,z,(1-z)*fxp+sx,(1-z)*fyp+sy);paintBg(ctx,camS);
 ctx.transform(dpr*sc,0,0,dpr*sc,dpr*ox,dpr*oy);ctx.textAlign='center';ctx.textBaseline='middle';
 ctx.save();trayPath(ctx);ctx.clip();flood(now);
 fxShift(-FU);drawNumber(ctx,hotT);
 drawWalls(ctx);fxUnder();
 for(const o of EF){if(o.l<=0)continue;const c=SPR[o.t],a=ALL4[o.q],w=c.width/2,h=c.height/2,dw=c.width/sprK/2,dh=c.height/sprK/2;ctx.save();ctx.globalAlpha=Math.min(1,o.l*1.8);ctx.translate(o.x,o.y);ctx.rotate(o.a);const k=.55+.45*o.l;ctx.scale(k,k);ctx.drawImage(c,a[0]*w,a[1]*h,w,h,a[0]?-12.5:12.5-dw,a[1]?-6.5:6.5-dh,dw,dh);ctx.restore()}ctx.globalAlpha=1;
 for(const b of blocks){
  if(!sees(b.position.y,b===boss?90:40)){b.bf.fl=0;b.bf.ap=1;continue}
  const f=b.bf;if(f.ap<1)f.ap=Math.min(1,f.ap+.045*realK);const e=f.ap,k=e>=1?1:1-Math.pow(1-e,3);f.fl*=Math.pow(.86,rk);if(f.fl<.02)f.fl=0;
  ctx.save();ctx.globalAlpha=k;const oxx=f.ox+((f.pox||0)-f.ox)*FU,oyy=f.oy+((f.poy||0)-f.oy)*FU,tth=f.th+((f.pth||0)-f.th)*FU;let X=b.position.x+oxx,Y=b.position.y+oyy-(1-k)*14;if(b===boss&&b.lx!==undefined){X-=(b.position.x-b.lx)*FU;Y-=(b.position.y-b.ly)*FU}
  if(b!==boss){if(!f.st){X=(Math.round(X*K+dpr*ox)-dpr*ox)/K;Y=(Math.round(Y*K+dpr*oy)-dpr*oy)/K}}                /* land on whole device pixels */
  ctx.translate(X,Y);if(tth)ctx.rotate(tth);const s=(.9+.1*k)*(1-f.fl*.05);if(s<.999)ctx.scale(s,s);
  if(b===boss){drawBoss(ctx,b,f,now);ctx.restore();continue}
  const spr=SPR[f.t],sw=spr.width/sprK,shh=spr.height/sprK;ctx.drawImage(spr,-sw/2,-shh/2,sw,shh);
  const tx=MATS[f.t].t;
  if(f.t!='u'){
   const r=f.hp/f.max,t=fmt(Math.ceil(f.hp));ctx.fillStyle=tx;const side=NUM_X[f.t]?1:0;ctx.font='700 '+(t.length>3?(side?10:13):t.length>2?(side?12:15):side?15:17)+'px '+FONT;const nx=NUM_X[f.t],ny=r<1?-1.2:.5;if(f.fl>.05&&!calmed){ctx.save();ctx.translate(nx,ny);ctx.scale(1+.95*f.fl,1+.7*f.fl);ctx.fillText(t,0,0);ctx.restore()}else ctx.fillText(t,nx,ny);   /* the hit punches the number out of the tile */
   if(r<1){const w=34;ctx.globalAlpha=k*.3;rr(ctx,-w/2,7.6,w,2.6,1.3);ctx.fill();ctx.globalAlpha=k;rr(ctx,-w/2,7.6,Math.max(2.6,w*r),2.6,1.3);ctx.fill()}                 /* health left */
  }
  if(f.fl>.1){ctx.globalAlpha=f.fl*.55*k;ctx.fillStyle='#fff';rr(ctx,-25,-13,50,26,f.t==='b'?13:7);ctx.fill()}
  ctx.restore();
 }
 ctx.globalAlpha=1;ImpactManager.render(ctx);
 if((!balls.length||dragging)&&lk<0&&phase==='play'&&!paused){traceAim();const fl=calmed?0:(now/420)%1;for(let i=0;i<apN;i++){const k=1-i/apN;ctx.fillStyle=mix(hotT?'#ffffff':WD.main,Math.min(1,(.35+.55*k)*(1+.6*Math.max(0,1-Math.abs(i/apN-fl)*7))));dot(ctx,AP[i*2],AP[i*2+1],1.4+1.9*k);ctx.fill()}}
 if(PK.l>0){ctx.strokeStyle=mix(hotT?'#ffffff':HOT,PK.l*.8);ctx.lineWidth=2.6;for(const q of [1,.6]){dot(ctx,PK.x,PK.y,46*PK.l*q+3);ctx.stroke()}ctx.fillStyle=mix(hotT?'#ffffff':HOT,PK.l);dot(ctx,PK.x,PK.y,3);ctx.fill()}
 barrel(now);
 /* balls are drawn between two physics steps, on their true path: smooth on 90 and 120 Hz screens too */
 const time=simT-STEP+alpha*STEP;
 for(const b of balls){ballAt(b,alpha,bp);drawTrail(b,bp.x,bp.y,time)}
 for(const b of balls){
  const v=b.velocity,B=b.bx,sp=Math.hypot(v.x,v.y),st=1+Math.min(1,sp/(spd()*1.4))*.16,a=Math.atan2(v.y,v.x);ballAt(b,alpha,bp);
  ctx.save();ctx.translate(bp.x,bp.y);
  if(B.sq>.06){ctx.rotate(B.sa);ctx.scale(1-.34*B.sq,1+.24*B.sq);ctx.rotate(-B.sa)}else{ctx.rotate(a);ctx.scale(st,1/st);ctx.rotate(-a)}B.sq*=Math.pow(.8,rk);   /* flattens against what it hits, stretches in flight */
  if((save.skin==='custom'?ROLLS.includes(save.custom.p):['melon','rice','moon','disco'].includes(save.skin)))ctx.rotate(B.roll);drawBall(ctx,R,{x:v.x/sp||0,y:v.y/sp||0},now);ctx.restore();
 }
 fxOver();
 drawVignette(ctx);drawPops(ctx);
 ctx.restore();
 lip();topLip();meter(now);drawMap(ctx);
 if(balls.length||lk>=0)for(let i=0;i<POKES;i++){const x=LX+(i-1)*13,y=H+LIP_DOT;ctx.fillStyle=i<pokes?HOT:mix(WD.ink,.22);dot(ctx,x,y,i<pokes?3.4:2.6);ctx.fill()}
 fxShift(FU);ctx.setTransform(dpr,0,0,dpr,0,0);drawPlates(ctx,lid);
}
const LIP_DOT=14;

/* ---------- Loop ---------- */
let simN=0,floodK=0;
function stepSim(){
 if(springing.length)updateSprings();if(LATER.length)laterStep();
 simT+=STEP;simN++;ImpactManager.update(STEP);
 if(phase!=='play')phaseStep(STEP);
 if(reload>0)reload-=STEP;floorStep(1);
 if(lk>=0){lk++;if(lk==6)spit();if(lk>26)lk=-1}
 if(lk<0)ang+=(Math.atan2(aim.y,aim.x)-ang)*.3;
 if(boss&&phase==='play'){const rage=boss.bf.hp/boss.bf.max<.4;bossT+=STEP/1000*(rage?1.5:.8);if((spitT-=STEP/1000)<=0){spitT=BOSS_SPIT*(rage?.7:1);if(balls.length)bossSpit()}}
 if(booms.length)boomStep();
 if(boss){const A=W/2-BOSS_W/2-28;boss.lx=boss.position.x;boss.ly=boss.position.y;boss.position.x=W/2+Math.sin(bossT)*A;boss.position.y=92+Math.sin(bossT*2.3)*8}
 for(const b of balls.slice()){
  if(!balls.includes(b))break;                                /* the wave ended inside this step */
  moveBall(b,contact);const B=b.bx,p=b.position,q=B.path;
  for(let i=0;i<q.length;i+=3)B.tr.push(q[i+1],q[i+2],simT-STEP+q[i]*STEP);while(B.tr.length>3&&simT-B.tr[2]>640)B.tr.splice(0,3);
  B.idle+=STEP/1000;B.roll+=b.velocity.x*.02+B.spin*4;trailEmit(b);
  if(++B.st%90==0){if(Math.hypot(p.x-B.lx,p.y-B.ly)<30)B.idle=Math.max(B.idle,3.5);B.lx=p.x;B.ly=p.y}
  if(B.idle>3&&B.st%24==0)nudge(b);
 }
 post();sense();
 if(phase==='play'&&!dragging&&!pan&&(queued||auto)&&ready())launch(!queued);
 if(comboT>0&&phase==='play'&&(comboT-=STEP/1000)<=0)combo=0;
 if(feverT>0&&phase==='play'&&balls.length){feverT-=STEP;if(feverT<=0){feverT=0;fever=0}}
 fxStep();
}
let last=performance.now(),acc=0,fSum=0,fN=0;
function frame(t){
 requestAnimationFrame(frame);const dt=Math.min(100,t-last);last=t;
 if(!paused){
  if(freezeT>0)freezeT-=dt;clockStep(dt);
  const go_=freezeT<=0?dt*tScale:0;rk=go_/STEP;realK=dt/STEP;acc=Math.min(acc+go_,50);while(acc>=STEP){acc-=STEP;stepSim()}
  aimFrame();camStep(dt);numStep(Math.max(go_,dt*.34));rec*=Math.pow(.84,rk);gulp*=Math.pow(.88,realK);if(PK.l>0)PK.l-=.05*realK;wallStep(rk);
  /* full device sharpness (up to 3x); only a device that cannot hold ~40fps falls back to 2x, never lower */
  fSum+=dt;if(++fN==90){if(fSum/fN>24&&dprCap>2&&dpr>2){dprCap=2;resize()}else if(fSum/fN>20)fxQ=Math.max(.35,fxQ*.8);else if(fSum/fN<17.5)fxQ=Math.min(1,fxQ*1.05);fSum=0;fN=0}
 }else rk=realK=0;
 {const f=feverT>0?1:0;floodK=Math.max(0,Math.min(1,floodK+(f?dt/460:-dt/380)))}                  /* runs on real time, so it also fills between shots */
 lid+=(lidT>lid?1:-1)*Math.min(Math.abs(lidT-lid),dt/(calm()?120:lidT?320:430));
 showCard(!started||(card&&lid>.9&&lidT===1));
 render(t,Math.min(1,acc/STEP));drawCoins(t,dt);uiFrame(dt,t);
}

/* coins leap out of a tile, tumble in 3D and speed up into the counter (game/coin3d.js draws them) */
let hudA=0;
function drawCoins(now,dt){
 hudA+=((started?1:0)-hudA)*Math.min(1,dt/200);const B=Coin3D.box,fx_=fieldR.left+ox,fy_=fieldR.top+oy;
 Coin3D.frame(now,dt,hudA,coin=>{for(const o of CF){if(o.l<=0)continue;const q=o.d-.024*FU;if(q<0)continue;const t=Math.min(1,q),e=t*(.35+.65*t),u=1-e;
  const x=u*u*(fx_+o.sx*sc)+2*u*e*(fx_+o.mx*sc)+e*e*B.x,y=u*u*(fy_+o.sy*sc)+2*u*e*(fy_+o.my*sc)+e*e*B.y,r=(9.5*sc*u+B.r*e)*(.55+.45*Math.min(1,t*6)+.4*Math.sin(t*3.1416));
  coin(x,y,r,o.a+t*o.s,(.5+o.b)*Math.sin(t*3.1416)+.14,o.c*u,Math.min(1,(1-t)*12))}});
}

/* swap in another save (cloud, transfer code, signing out) without reloading the page */
function applySave(d){
 const keep={...save.set};save=readSave(d);if(!d)save.set=keep;save.goals=save.goals.filter(g=>GOALS[g.id]);while(save.goals.length<3)save.goals.push(newGoal());if(!SKINS.some(k=>k.id===save.skin))save.skin='gold';
 wave=save.st.wave;combo=comboT=best=fever=feverT=0;balls=[];births=[];booms.length=0;dead.length=0;lk=-1;reload=0;queued=false;pokes=POKES;boss=null;slowOff();numReset();fxClear();
 if(started)buildWave();else{WD=WORLDS[worldIdx(wave)];theme();setArea(areaFor(wave));hudWave=wave;spawnWave();camHome()}
 lidT=started?0:lidT;dirty=true;badge();toggles();AU.syncMusic&&AU.syncMusic();hint();Account.row();
}
