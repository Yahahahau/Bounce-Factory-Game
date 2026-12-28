"use strict";
/* ---------- Particles, lightning, shockwaves and ball trails. Everything is pooled; `fxQ` thins it out on slow devices ---------- */
let fxQ=1,flashA=0,flashC='#ffffff';
const lite=()=>calm()?.3:fxQ;
const glowing=()=>WD.dark||floodK>.5;                          /* additive light only shows on deep backgrounds */
const mk=(n,o)=>Array.from({length:n},()=>({l:0,x:0,y:0,...o}));
/* k: 0 spark, 1 shard, 2 ember, 3 smoke, 4 star, 5 bubble */
const PS=mk(900,{k:0,vx:0,vy:0,s:0,a:0,w:0,d:.03,g:0,c:'#fff'}),TX=mk(24,{t:'',z:12}),RG=mk(36,{r:0,d:.05,w:3,c:'',f:0}),CF=mk(64,{sx:0,sy:0,mx:0,my:0,d:0,a:0,b:0,c:0,s:0}),EF=mk(120,{vx:0,vy:0,t:'n',q:0,a:0,w:0}),GL=mk(40,{r:0,d:.1,c:'#fff'}),RY=mk(14,{r:0,n:12,a:0,c:'#fff'}),LT=mk(26,{p:null,c:'#fff',w:3});
let psAt=0;
function take(pool,n,f){for(const p of pool){if(n<=0)break;if(p.l>0)continue;n--;p.l=1;f(p)}}
/* round-robin: under pressure the oldest particles make room, so new hits always show */
function emit(n,f){n=Math.max(1,Math.round(n*lite()));while(n--){const p=PS[psAt=(psAt+1)%PS.length];p.l=1;p.a=0;p.w=0;p.g=0;f(p)}}
const rnd=(a,b)=>a+Math.random()*(b-a);

function sparks(x,y,dir,spread,n,v0,v1,c){emit(n,p=>{const a=dir+(Math.random()+Math.random()-1)*spread,v=rnd(v0,v1);p.k=0;p.x=x;p.y=y;p.vx=Math.cos(a)*v;p.vy=Math.sin(a)*v;p.s=rnd(1.4,3);p.d=rnd(.022,.05);p.g=.16;p.c=Math.random()<.3?(glowing()?'#ffffff':lift(c,.45)):c})}
function shards(x,y,n,v,c){emit(n,p=>{const a=Math.random()*6.283,q=rnd(.3,1)*v;p.k=1;p.x=x+rnd(-18,18);p.y=y+rnd(-8,8);p.vx=Math.cos(a)*q;p.vy=Math.sin(a)*q-1.4;p.s=rnd(3,7.5);p.a=Math.random()*6.283;p.w=rnd(-.3,.3);p.d=rnd(.014,.028);p.g=.24;p.c=Math.random()<.5?c:Math.random()<.5?lift(c,.35):drop(c,.22)})}
function embers(x,y,n,r,c){emit(n,p=>{p.k=2;p.x=x+rnd(-r,r);p.y=y+rnd(-r,r)*.6;p.vx=rnd(-.7,.7);p.vy=rnd(-2.2,-.4);p.s=rnd(1.2,3.2);p.d=rnd(.012,.026);p.g=-.02;p.w=Math.random()*6;p.c=c})}
function smoke(x,y,n,r,c){emit(n,p=>{const a=Math.random()*6.283;p.k=3;p.x=x+Math.cos(a)*r*.4;p.y=y+Math.sin(a)*r*.4;p.vx=Math.cos(a)*rnd(.4,1.8);p.vy=Math.sin(a)*rnd(.4,1.8)-.4;p.s=rnd(.5,1)*r;p.d=rnd(.018,.03);p.c=c})}
function stars(x,y,n,r,c){emit(n,p=>{p.k=4;p.x=x+rnd(-r,r);p.y=y+rnd(-r,r);p.vx=rnd(-.4,.4);p.vy=rnd(-.4,.4);p.s=rnd(4,9);p.a=Math.random()*3;p.w=rnd(-.06,.06);p.d=rnd(.025,.05);p.c=c})}
function ring(x,y,r,c,w,f){take(RG,1,o=>{o.x=x;o.y=y;o.r=r;o.c=c||'';o.w=w||3;o.f=f||0;o.d=r>70?.032:.055})}
function glow(x,y,r,c,d){take(GL,1,o=>{o.x=x;o.y=y;o.r=r;o.c=c;o.d=d||.1})}
function rays(x,y,r,n,c){if(calm())return;take(RY,1,o=>{o.x=x;o.y=y;o.r=r;o.n=n;o.a=Math.random()*6;o.c=c})}
function pop(x,y,t,z,c){take(TX,1,o=>{o.x=Math.max(40,Math.min(W-40,x));o.y=y;o.t=t;o.z=z;o.c=c||'';o.big=z>=28;o.hit=0;o.r=o.big?rnd(-.035,.035):rnd(-.11,.11);o.d=o.big?1/84:1/50})}
function flash(c,a){if(!calm()){flashC=c;flashA=Math.max(flashA,a)}}
/* jagged bolt between two points */
function bolt(x0,y0,x1,y1,c,w){
 if(calm())return;let p=[[x0,y0],[x1,y1]],amp=Math.hypot(x1-x0,y1-y0)*.2;
 for(let k=0;k<4;k++){const q=[p[0]];for(let i=1;i<p.length;i++){const a=p[i-1],b=p[i],dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy)||1,o=(Math.random()-.5)*amp;q.push([(a[0]+b[0])/2-dy/l*o,(a[1]+b[1])/2+dx/l*o],b)}p=q;amp*=.52}
 take(LT,1,o=>{o.p=p;o.c=c;o.w=w||3});
}
/* a broken tile comes apart into its own four quarters */
function shatter(b){let q=0;const p=b.position,big=b===boss;take(EF,big?28:4,o=>{const i=q++;o.q=i%4;o.t=big?'h':b.bf.t;const sx=o.q%2?1:-1,sy=o.q>1?1:-1;o.x=p.x+(big?(Math.random()-.5)*110:sx*12.5);o.y=p.y+(big?(Math.random()-.5)*60:sy*6.5);o.vx=sx*rnd(1,4)+b.bf.vx*.5;o.vy=sy*rnd(.6,2)-2.2+b.bf.vy*.5;o.a=0;o.w=(Math.random()-.5)*.34})}
function coinsFly(x,y,n){let i=0;y=Math.max(cam-30,Math.min(cam+VH+30,y));take(CF,n,o=>{o.sx=x;o.sy=y;o.mx=x+(Math.random()-.5)*190;o.my=y+(Math.random()<.5?-1:1)*(40+Math.random()*90);o.d=-(i++)*.04;o.a=Math.random()*6.3;o.b=Math.random()*.9;o.c=(Math.random()-.5)*2.4;o.s=(Math.random()<.5?-1:1)*(9+Math.random()*9)})}

/* ---------- recipes ---------- */
function hitFx(x,y,nx,ny,k,c,crit){if(!sees(y))return;                            /* sparks leave along the mirrored direction; k = impact strength 0..1 */
 const a=Math.atan2(ny,nx);sparks(x,y,a,1.25,5+13*k,2,5+8*k,c);glow(x,y,16+22*k,c,.13);
 if(crit){rays(x,y,58,10,HOT);sparks(x,y,a,3.1,20,4,13,HOT);ring(x,y,46,HOT,5);flash(HOT,.12)}
}
function breakFx(b,c){
 const {x,y}=b.position,m=1+Math.min(1.6,combo*.07);if(!sees(y))return;
 shatter(b);shards(x,y,12*m,6.5,c);sparks(x,y,0,3.15,14*m,3,8+3*m,c);embers(x,y,6*m,20,glowing()?'#ffd27a':c);smoke(x,y,3,15,glowing()?c:lift(c,.55));
 ring(x,y,34+10*m,c,4);glow(x,y,44*m,c,.08);if(combo>=4)rays(x,y,38+12*m,8,c);
 if(combo>=10){let n=0;for(const o of blocks){if(o===b||o.bf.dead||n>=2)continue;if(Math.hypot(o.position.x-x,o.position.y-y)<130){n++;bolt(x,y,o.position.x,o.position.y,HOT,2.6);glow(o.position.x,o.position.y,22,HOT,.14)}}}
}
function bombFx(x,y,r){if(!sees(y,r))return;
 glow(x,y,r*1.9,'#ffb02e',.045);glow(x,y,r*.95,'#ffffff',.09);rays(x,y,r*1.5,16,'#ff8a1f');ring(x,y,r*1.15,'#ff6a21',9,1);ring(x,y,r*1.7,'#ffb02e',4);
 sparks(x,y,0,3.15,56,5,17,'#ff8a1f');sparks(x,y,0,3.15,22,3,9,'#ffd23e');shards(x,y,20,10,'#ff6a21');embers(x,y,26,r*.6,'#ff9a2e');smoke(x,y,12,r*.42,WD.dark?'#5c4a8f':'#ffd3b0');flash('#ffd9a0',.34);
}
function launchFx(x,y,a){sparks(x,y,a,.5,26,4,14,HOT);sparks(x,y,a,1.1,12,2,7,WD.main);smoke(x,y,6,13,lift(WD.main,.5));glow(x,y,48,HOT,.09);ring(x,y,32,WD.main,4)}
function pullFx(x,y){
 ring(x,y,64,HOT,5);ring(x,y,34,HOT,3);glow(x,y,56,HOT,.07);stars(x,y,6,26,HOT);
 emit(24,p=>{const a=Math.random()*6.283,r=rnd(46,92);p.k=0;p.x=x+Math.cos(a)*r;p.y=y+Math.sin(a)*r;p.vx=-Math.cos(a)*r*.085;p.vy=-Math.sin(a)*r*.085;p.s=2;p.d=.06;p.c=HOT});   /* sucked in towards the finger */
 for(const b of balls)bolt(x,y,b.position.x,b.position.y,HOT,2.6);
}
function bossFx(x,y){
 for(let i=0;i<4;i++)ring(x,y,90+i*70,i%2?HOT:'#ffb02e',10-i*2,i?0:1);glow(x,y,230,'#ffb02e',.022);glow(x,y,130,'#ffffff',.05);rays(x,y,320,22,HOT);
 sparks(x,y,0,3.15,130,5,22,HOT);sparks(x,y,0,3.15,60,4,15,'#ffd23e');shards(x,y,70,13,MATS.h.c);embers(x,y,50,70,'#ff9a2e');smoke(x,y,18,44,WD.dark?'#6a57a8':lift(WD.heavy,.6));flash('#ffffff',.75);
 for(const o of blocks)if(!o.bf.dead&&o!==boss&&sees(o.position.y))bolt(x,y,o.position.x,o.position.y,HOT,4);
}
function feverFx(){
 for(let i=0;i<4;i++)ring(W/2,VY(1),120+i*130,i%2?'#ffd23e':'#ffffff',9);rays(W/2,VY(1),VH,20,'#ffffff');flash('#ffffff',.5);
 sparks(W/2,VY(1),-1.57,1.2,90,8,24,'#ffd23e');stars(W/2,VY(.36),18,120,'#ffffff');for(let i=0;i<5;i++)bolt(W/2,VY(1),rnd(20,W-20),VY(rnd(.02,.5)),'#ffffff',4);
}
function clearFx(){for(let i=0;i<5;i++)later(i*130,()=>{if(phase!=='clear')return;const x=rnd(50,W-50),y=VY(rnd(.1,.55)),c=[HOT,WD.main,TILE.c,TILE.b,TILE.s][i];ring(x,y,70,c,5);glow(x,y,70,c,.06);sparks(x,y,0,3.15,38,3,12,c);stars(x,y,6,40,c)})}
function drainFx(x){sparks(x,H+4,-1.57,.7,26,3,11,HOT);ring(x,H+6,42,HOT,4);smoke(x,H+2,5,14,lift(HOT,.5))}

/* ---------- simulation, 60 Hz ---------- */
function fxStep(){
 if(feverT>0&&phase==='play'&&!calm()){embers(rnd(0,W),VY(1),2.4,8,Math.random()<.5?'#ffe27a':'#ffffff');if(simN%46===0)bolt(Math.random()<.5?0:W,VY(rnd(.08,.8)),rnd(W*.25,W*.75),VY(rnd(.08,.8)),'#ffffff',2.6)}
 for(const p of PS){if(p.l<=0)continue;
  p.x+=p.vx;p.y+=p.vy;p.vy+=p.g;p.l-=p.d;p.a+=p.w;
  if(p.k===0||p.k===1){p.vx*=.965;p.vy*=.965;if(p.x<1||p.x>W-1){p.vx*=-.6;p.x=p.x<1?1:W-1}if(p.y>H-2&&p.vy>0&&p.k===1){p.vy*=-.45;p.vx*=.7;p.y=H-2;p.w*=.6}}
  else if(p.k===2){p.vx+=Math.sin(simN*.2+p.w)*.05;p.a=0}else{p.vx*=.93;p.vy*=.93}}
 popStep();for(const o of TX)if(o.l>0)o.l-=o.d;
 for(const o of RG)if(o.l>0)o.l-=o.d;for(const o of GL)if(o.l>0)o.l-=o.d;for(const o of RY)if(o.l>0)o.l-=.06;for(const o of LT)if(o.l>0)o.l-=.1;
 for(const o of EF){if(o.l<=0)continue;o.vy+=.26;o.vx*=.985;o.x+=o.vx;o.y+=o.vy;o.a+=o.w;if(o.y>H-6&&o.vy>0){o.vy*=-.42;o.y=H-6;o.w*=.6}o.l-=.02}
 for(const o of CF){if(o.l<=0)continue;o.d+=.024;if(o.d>=1){o.l=0;coinLand()}}
 flashA*=.8;if(flashA<.01)flashA=0;
}
/* move every effect by s steps. Drawing shifts them back between the last two steps and then returns them */
function fxShift(s){
 if(!s)return;
 for(const p of PS)if(p.l>0){p.x+=p.vx*s;p.y+=p.vy*s;p.l-=p.d*s;if(p.k!==2)p.a+=p.w*s}
 for(const o of EF)if(o.l>0){o.x+=o.vx*s;o.y+=o.vy*s;o.a+=o.w*s;o.l-=.02*s}
 for(const o of TX)if(o.l>0)o.l-=o.d*s;for(const o of RG)if(o.l>0)o.l-=o.d*s;for(const o of GL)if(o.l>0)o.l-=o.d*s;for(const o of RY)if(o.l>0)o.l-=.06*s;for(const o of LT)if(o.l>0)o.l-=.1*s;
 for(const o of CF)if(o.l>0)o.d+=.024*s;
}
function fxClear(){for(const a of [PS,TX,RG,CF,EF,GL,RY,LT])a.forEach(o=>o.l=0);flashA=0}

/* ---------- drawing ---------- */
let GS={},gsN=0;function glowSprite(c){                           /* soft light, one small cached picture per colour */
 if(GS[c])return GS[c];if(++gsN>60){GS={};gsN=1}const s=document.createElement('canvas');s.width=s.height=96;const g=s.getContext('2d'),q=g.createRadialGradient(48,48,0,48,48,48);q.addColorStop(0,mix(c,1));q.addColorStop(.28,mix(c,.62));q.addColorStop(.6,mix(c,.2));q.addColorStop(1,mix(c,0));g.fillStyle=q;g.fillRect(0,0,96,96);return GS[c]=s;
}
function fxUnder(){                                           /* light and smoke, below the tiles */
 const add=glowing();
 for(const p of PS){if(p.l<=0||p.k!==3)continue;const r=p.s*(1.9-p.l*.9);ctx.globalAlpha=Math.min(1,p.l)*.5;ctx.drawImage(glowSprite(p.c),p.x-r,p.y-r,r*2,r*2)}
 ctx.globalCompositeOperation=add?'lighter':'source-over';
 for(const o of GL){if(o.l<=0)continue;const r=o.r*(1.25-.25*o.l);ctx.globalAlpha=o.l*(add?.95:.8);ctx.drawImage(glowSprite(o.c),o.x-r,o.y-r,r*2,r*2)}
 for(const o of RY){if(o.l<=0)continue;const e=Math.max(0,1-o.l*o.l),r0=o.r*e*.35,r1=o.r*(.35+.75*e);ctx.globalAlpha=o.l*(add?.75:.6);ctx.fillStyle=o.c;ctx.beginPath();for(let i=0;i<o.n;i++){const a=o.a+i/o.n*6.2832,q=r1*(i%2?.62:1),w=.05*o.l+.012;ctx.moveTo(o.x+Math.cos(a)*r0,o.y+Math.sin(a)*r0);ctx.lineTo(o.x+Math.cos(a-w)*q,o.y+Math.sin(a-w)*q);ctx.lineTo(o.x+Math.cos(a+w)*q,o.y+Math.sin(a+w)*q)}ctx.fill()}
 ctx.globalCompositeOperation='source-over';ctx.globalAlpha=1;
}
function fxOver(){
 const add=glowing(),ik=floodK>.5?'#ffffff':WD.ink;ctx.lineCap='round';
 for(const o of RG){if(o.l<=0)continue;const r=o.r*Math.max(0,1-o.l*o.l*o.l)+2;ctx.globalAlpha=Math.min(1,o.l*1.3);if(o.f){ctx.fillStyle=mix(o.c||ik,.3*o.l);dot(ctx,o.x,o.y,r);ctx.fill()}ctx.lineWidth=.6+o.w*o.l;ctx.strokeStyle=o.c||ik;dot(ctx,o.x,o.y,r);ctx.stroke()}
 if(add)ctx.globalCompositeOperation='lighter';
 for(const p of PS){if(p.l<=0||p.k===3)continue;const l=Math.min(1,p.l*1.7);ctx.globalAlpha=l;
  if(p.k===0){ctx.strokeStyle=p.c;ctx.lineWidth=p.s*(.35+.65*p.l);ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(p.x-p.vx*2.4,p.y-p.vy*2.4);ctx.stroke()}
  else if(p.k===1){const c=Math.cos(p.a)*p.s,s=Math.sin(p.a)*p.s;ctx.fillStyle=p.c;ctx.beginPath();ctx.moveTo(p.x+c,p.y+s);ctx.lineTo(p.x-s*.7-c*.5,p.y+c*.7-s*.5);ctx.lineTo(p.x+s*.5-c*.6,p.y-c*.5-s*.6);ctx.fill()}
  else if(p.k===2){const r=p.s*2.6;ctx.drawImage(glowSprite(p.c),p.x-r,p.y-r,r*2,r*2);ctx.fillStyle=add?'#ffffff':p.c;dot(ctx,p.x,p.y,p.s*.55);ctx.fill()}
  else if(p.k===4){const r=p.s*Math.sin(Math.min(1,p.l)*3.14159),c=Math.cos(p.a),s=Math.sin(p.a),q=.17;ctx.fillStyle=p.c;ctx.beginPath();for(let i=0;i<4;i++){const cx=[c,-s,-c,s][i],cy=[s,c,-s,-c][i],nx=[c,-s,-c,s][(i+1)%4],ny=[s,c,-s,-c][(i+1)%4];ctx[i?'lineTo':'moveTo'](p.x+cx*r,p.y+cy*r);ctx.lineTo(p.x+(cx+nx)*r*q,p.y+(cy+ny)*r*q)}ctx.fill()}
  else{ctx.strokeStyle=p.c;ctx.lineWidth=1.4;dot(ctx,p.x,p.y,p.s*(1.5-p.l*.6));ctx.stroke()}
 }
 ctx.lineJoin='round';
 for(const o of LT){if(o.l<=0)continue;const j=o.l>.5?1.6:.8;ctx.beginPath();o.p.forEach((q,i)=>{const x=q[0]+(i&&i<o.p.length-1?rnd(-j,j):0),y=q[1]+(i&&i<o.p.length-1?rnd(-j,j):0);i?ctx.lineTo(x,y):ctx.moveTo(x,y)});
  ctx.globalAlpha=o.l*.4;ctx.strokeStyle=o.c;ctx.lineWidth=o.w*3.4;ctx.stroke();ctx.globalAlpha=Math.min(1,o.l*1.6);ctx.lineWidth=o.w;ctx.stroke();ctx.strokeStyle='#ffffff';ctx.lineWidth=o.w*.45;ctx.stroke()}
 ctx.globalCompositeOperation='source-over';ctx.globalAlpha=1;
 if(flashA>0){ctx.globalAlpha=flashA;ctx.fillStyle=flashC;ctx.fillRect(-20,cam-40,W+40,VH+80);ctx.globalAlpha=1}
}

/* ---------- ball trails: built from the ball's true path, bounce corners included. Each skin leaves its own ---------- */
const TRAILS={
 gold:{bands:[[0,1,'#ff2f6d']],core:'#ffd0dd',em:2,ec:['#ff2f6d','#ff8a1f']},
 egg:{bands:[[0,1,'#a9b9ff']],core:'#ffffff',em:5,ec:['#8fa4ff']},
 eye:{bands:[[0,.45,'#12b8a6']],core:'#d5fff8',helix:'#12b8a6',em:4,ec:['#12b8a6']},
 rice:{bands:[[-.5,.5,'#2f74ff'],[.5,.5,'#a8c8ff']],em:0,ec:['#2f74ff']},
 donut:{bands:[[0,1,'#ff8a1f']],core:'#ffe3bd',em:5,ec:['#ff8a1f']},
 melon:{bands:[[-.66,.34,'#1fb765'],[0,.34,'#a9ec9a'],[.66,.34,'#1fb765']],em:1,ec:['#1fb765','#7bdc7a']},
 moon:{bands:[[0,1,'#f2b632']],core:'#fff3c9',em:4,ec:['#f2b632','#ffd873']},
 disco:{bands:[[-.8,.2,'#ff4d6d'],[-.4,.2,'#ff9f1c'],[0,.2,'#f7d716'],[.4,.2,'#22c55e'],[.8,.2,'#3b82f6']],em:4,ec:['#ff4d6d','#ff9f1c','#22c55e','#3b82f6','#a855f7']}};
const customTrail=()=>{const {p,b,t}=save.custom,two=p==='half'?[[-.5,.5,t],[.5,.5,b]]:p==='stripe'?[[-.66,.34,b],[0,.34,t],[.66,.34,b]]:null;return{bands:two||[[0,1,t]],core:two?null:lift(t,.72),em:p==='star'?4:p==='ring'?5:2,ec:[t,p==='plain'?lift(t,.3):b]}};
const trailOf=()=>save.skin==='custom'?customTrail():TRAILS[save.skin]||TRAILS.gold;
const TPX=new Float32Array(160),TNX=new Float32Array(160),TF=new Float32Array(80);
const CUTS=[1,.7,.45,.24];                                    /* nested comets: overlap builds a smooth fade without seams */
function drawTrail(b,hx,hy,time){
 const B=b.bx,q=B.tr,S=trailOf(),hot=floodK>.5,life=(210+Math.min(150,combo*7)+(feverT>0?120:0))*(calm()?.6:1);
 let n=1;TPX[0]=hx;TPX[1]=hy;TF[0]=0;
 for(let i=q.length-3;i>=0&&n<79;i-=3){const age=time-q[i+2];if(age<0)continue;const x=q[i],y=q[i+1],dx=x-TPX[n*2-2],dy=y-TPX[n*2-1];if(age>=life)break;if(dx*dx+dy*dy<2)continue;TPX[n*2]=x;TPX[n*2+1]=y;TF[n]=age/life;n++}
 if(n<3)return;
 let px=0,py=-1;for(let i=0;i<n;i++){const a=Math.max(0,i-1),c=Math.min(n-1,i+1),dx=TPX[a*2]-TPX[c*2],dy=TPX[a*2+1]-TPX[c*2+1],l=Math.hypot(dx,dy);if(l>.01){px=-dy/l;py=dx/l}TNX[i*2]=px;TNX[i*2+1]=py}
 const poly=(off,wd,cut)=>{                                    /* off, wd are fractions of the ball radius */
  let m=1;while(m<n&&TF[m]<cut)m++;if(m<2)return false;const w=i=>R*.98*Math.pow(Math.max(0,1-TF[i]/cut),.85);ctx.beginPath();
  for(let i=0;i<m;i++){const k=w(i)*(off+wd);i?ctx.lineTo(TPX[i*2]+TNX[i*2]*k,TPX[i*2+1]+TNX[i*2+1]*k):ctx.moveTo(TPX[0]+TNX[0]*k,TPX[1]+TNX[1]*k)}
  for(let i=m-1;i>=0;i--){const k=w(i)*(off-wd);ctx.lineTo(TPX[i*2]+TNX[i*2]*k,TPX[i*2+1]+TNX[i*2+1]*k)}ctx.closePath();return true};
 const add=glowing();if(add)ctx.globalCompositeOperation='lighter';
 {const r=R*2.7;ctx.globalAlpha=add?.6:.42;ctx.drawImage(glowSprite(hot?'#ffffff':S.bands[S.bands.length>>1][2]),hx-r,hy-r,r*2,r*2)}   /* halo */
 for(const [o,w,c] of S.bands){ctx.fillStyle=hot&&S.bands.length===1?'#ffffff':c;ctx.globalAlpha=add?.3:.34;for(const k of CUTS)if(poly(o,w,k))ctx.fill()}
 if(S.core){ctx.fillStyle=S.core;ctx.globalAlpha=.55;for(const k of [.62,.34])if(poly(0,.46,k))ctx.fill()}
 if(S.helix){ctx.strokeStyle=hot?'#ffffff':S.helix;ctx.lineWidth=2.4;ctx.lineJoin='round';for(const s of [-1,1]){ctx.beginPath();for(let i=0;i<n;i++){const k=Math.sin(TF[i]*11+time*.018)*s*R*1.05*(1-TF[i]*.5);ctx.globalAlpha=.8;i?ctx.lineTo(TPX[i*2]+TNX[i*2]*k,TPX[i*2+1]+TNX[i*2+1]*k):ctx.moveTo(hx+TNX[0]*k,hy+TNX[1]*k)}ctx.stroke()}}
 ctx.globalCompositeOperation='source-over';ctx.globalAlpha=1;
}
/* bits shed along the way */
function trailEmit(b){
 const S=trailOf(),v=b.velocity,every=(balls.length>4?3:2)+(calm()?6:0);if((simN+b.id)%every)return;
 emit(feverT>0?2:1,p=>{const c=feverT>0?(Math.random()<.5?'#ffe27a':'#ffffff'):S.ec[Math.floor(Math.random()*S.ec.length)];p.k=S.em;p.x=b.position.x+rnd(-R,R)*.7;p.y=b.position.y+rnd(-R,R)*.7;p.vx=-v.x*rnd(.02,.18)+rnd(-.5,.5);p.vy=-v.y*rnd(.02,.18)+rnd(-.5,.5);p.s=S.em===4?rnd(3.5,7):S.em===5?rnd(2,4):S.em===1?rnd(2.4,4.2):rnd(1.2,2.6);p.a=Math.random()*3;p.w=rnd(-.1,.1);p.d=rnd(.03,.055);p.g=S.em===2?-.02:.02;p.c=c});
}
