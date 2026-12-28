"use strict";
/* ---------- Art: glazed ceramics. Each world has one main colour; special tiles keep the same colour everywhere ---------- */
const FONT='"Anuphan",system-ui,sans-serif';
/* a world lasts five waves; the fifth is its boss. `main` colours the plain tiles, the buttons and the launcher */
const WORLDS=[
 {field:'#edf4ff',frame:'#d6e5ff',deep:'#b3cdfa',ink:'#13245a',main:'#2f74ff',heavy:'#27379a'},
 {field:'#ebf9ee',frame:'#cdeed6',deep:'#a3dab2',ink:'#0c3b2a',main:'#12a15c',heavy:'#0d5c50'},
 {field:'#1f2060',frame:'#16174a',deep:'#0e0f35',ink:'#eef1ff',main:'#23b5f5',heavy:'#cbd4ff',dark:1},
 {field:'#fff2e9',frame:'#ffdfcb',deep:'#f6c0a0',ink:'#50210f',main:'#0b9d9a',heavy:'#9a4124'},
 {field:'#40205c',frame:'#301645',deep:'#200d30',ink:'#fbeeff',main:'#5f8dff',heavy:'#f3cfff',dark:1}];
const HOT='#ff2f6d',TILE={c:'#ffbd1f',b:'#9a5cff',x:'#ff6a21',s:'#ff7dbd',u:'#93a0bb'};      /* coin, bouncy, bomb, split, unbreakable */
const worldIdx=w=>Math.floor((w-1)/5)%WORLDS.length,isBoss=w=>w%5===0;
let WD=WORLDS[worldIdx(save.st.wave)];
const dot=(g,x,y,r)=>{g.beginPath();g.arc(x,y,r,0,6.2832)};
const rr=(g,x,y,w,h,r)=>{g.beginPath();if(g.roundRect)g.roundRect(x,y,w,h,r);else{r=Math.min(r,w/2,h/2);g.moveTo(x+r,y);g.arcTo(x+w,y,x+w,y+h,r);g.arcTo(x+w,y+h,x,y+h,r);g.arcTo(x,y+h,x,y,r);g.arcTo(x,y,x+w,y,r);g.closePath()}};
const mix=(hex,a)=>'rgba('+parseInt(hex.slice(1,3),16)+','+parseInt(hex.slice(3,5),16)+','+parseInt(hex.slice(5,7),16)+','+a+')';

/* ---------- glazes ---------- */
const hex=(c,f)=>{const v=[1,3,5].map(i=>Math.max(0,Math.min(255,Math.round(f(parseInt(c.slice(i,i+2),16))))));return'#'+v.map(n=>n.toString(16).padStart(2,'0')).join('')};
const lift=(c,k)=>hex(c,v=>v+(255-v)*k),drop=(c,k)=>hex(c,v=>v*(1-k));
const glaze=(c,text)=>({a:lift(c,.16),b:c,e:drop(c,.3),t:text||'#ffffff',c});
let MATS={};
/* n plain (world colour), h heavy (deep glaze, pale in dark worlds), c coin, b bouncy capsule, x bomb target, s split in two, u ribbed */
function mixGlazes(){
 MATS={n:glaze(WD.main),h:glaze(WD.heavy,WD.dark?WD.field:'#ffffff'),c:glaze(TILE.c,'#5a3500'),b:glaze(TILE.b),x:glaze(TILE.x),s:glaze(TILE.s,'#5d1238'),u:glaze(TILE.u)};
}
const BW=84,BH=60;let sprK=0,sprW=null;const SPR={};
function slab(g,x,y,w,h,r,m,k){                               /* crisp edge, thin side, one clean highlight, short shadow */
 g.save();g.shadowColor=WD.dark?'rgba(4,2,20,.55)':mix(WD.ink,.28);g.shadowBlur=3.5*k;g.shadowOffsetY=2.5*k;g.fillStyle=m.e;rr(g,x,y+2.6,w,h,r);g.fill();g.restore();
 const q=g.createLinearGradient(0,y,0,y+h);q.addColorStop(0,m.a);q.addColorStop(.5,m.b);q.addColorStop(1,m.b);g.fillStyle=q;rr(g,x,y,w,h,r);g.fill();
 g.save();rr(g,x,y,w,h,r);g.clip();g.strokeStyle='rgba(255,255,255,.5)';g.lineWidth=1.8;rr(g,x,y+.2,w,h+8,r);g.stroke();g.restore();
}
function tile(g,t,k){
 const m=MATS[t],ln=m.t;
 if(t==='s'){slab(g,-25,-13,24,26,[7,3,3,7],m,k);slab(g,1,-13,24,26,[3,7,7,3],m,k);return}
 slab(g,-25,-13,50,26,t==='b'?13:7,m,k);g.strokeStyle=g.fillStyle=ln;
 if(t==='c'){g.fillStyle='rgba(255,255,255,.45)';dot(g,-12,0,7.4);g.fill();g.lineWidth=1.8;dot(g,-12,0,7.2);g.stroke();dot(g,-12,0,3.2);g.stroke()}
 if(t==='x'){g.lineWidth=1.9;dot(g,-12,0,6.2);g.stroke();dot(g,-12,0,2.5);g.fill();g.beginPath();for(let i=0;i<4;i++){const a=i*1.5708;g.moveTo(-12+Math.cos(a)*6.2,Math.sin(a)*6.2);g.lineTo(-12+Math.cos(a)*9.2,Math.sin(a)*9.2)}g.stroke()}
 if(t==='b'){g.lineWidth=2;g.lineCap='round';for(const s of [-1,1])for(const q of [0,4.5]){g.beginPath();g.arc(s*(11.5-q),0,8,s>0?-.75:2.39,s>0?.75:3.89);g.stroke()}}
 if(t==='u'){g.save();rr(g,-25,-13,50,26,7);g.clip();g.strokeStyle='rgba(255,255,255,.42)';g.lineWidth=3;g.beginPath();for(let x=-44;x<40;x+=9){g.moveTo(x,14);g.lineTo(x+20,-14)}g.stroke();g.restore()}
}
/* tiles are baked at the exact device scale and later drawn pixel for pixel, so they never go soft */
function buildSprites(k){
 if(k===sprK&&sprW===WD)return;sprK=k;sprW=WD;mixGlazes();
 for(const t of ['n','h','c','b','x','s','u']){const c=document.createElement('canvas');c.width=Math.ceil(BW*k/2)*2;c.height=Math.ceil(BH*k/2)*2;const g=c.getContext('2d');g.translate(c.width/2,c.height/2);g.scale(k,k);tile(g,t,k);SPR[t]=c}
}
/* where the number sits on each tile */
const NUM_X={n:0,h:0,c:7.5,b:0,x:8,s:13,u:0};

/* the point every lens watches: the closest ball, or where you aim */
function lookAt(x,y){
 let bx=LX+aim.x*150,by=LY+aim.y*150,bd=1e9;
 for(const b of balls){const dx=b.position.x-x,dy=b.position.y-y,d=dx*dx+dy*dy;if(d<bd){bd=d;bx=b.position.x;by=b.position.y}}
 const dx=bx-x,dy=by-y,l=Math.hypot(dx,dy)||1;return{x:dx/l,y:dy/l};
}

/* ---------- balls: eight glazes ---------- */
const inBall=(g,r,f)=>{g.save();dot(g,0,0,r);g.clip();f();g.restore()};
function orb(g,r,c,edge){const q=g.createRadialGradient(-r*.3,-r*.4,r*.1,0,0,r);q.addColorStop(0,lift(c,.35));q.addColorStop(.5,c);q.addColorStop(1,drop(c,.16));g.fillStyle=q;dot(g,0,0,r);g.fill();g.strokeStyle=edge||drop(c,.34);g.lineWidth=r*.13;dot(g,0,0,r*.935);g.stroke()}
const shine=(g,r)=>{g.fillStyle='rgba(255,255,255,.92)';g.beginPath();g.ellipse(-r*.36,-r*.42,r*.24,r*.15,-.7,0,6.2832);g.fill()};
const pearl=(g,r)=>orb(g,r,'#f7f8ff','#a9b3d6');
const SKINS=[
 {id:'gold',bonus:0,cost:0,tr:HOT,d(g,r){orb(g,r,HOT);shine(g,r)}},
 {id:'egg',bonus:0.05,cost:400,tr:'#9db2ff',d(g,r){pearl(g,r);shine(g,r)}},
 {id:'eye',bonus:0.1,cost:1000,tr:'#12b8a6',d(g,r,l){pearl(g,r);g.fillStyle='#12b8a6';dot(g,l.x*r*.3,l.y*r*.3,r*.52);g.fill();g.fillStyle='#0d2b45';dot(g,l.x*r*.36,l.y*r*.36,r*.28);g.fill();g.fillStyle='#fff';dot(g,l.x*r*.36-r*.16,l.y*r*.36-r*.18,r*.13);g.fill()}},
 {id:'rice',bonus:0.15,cost:2500,tr:'#2f74ff',d(g,r){pearl(g,r);inBall(g,r,()=>{g.fillStyle='#2f74ff';g.fillRect(-r,0,r*2,r)});g.strokeStyle='#1b3f9c';g.lineWidth=r*.13;dot(g,0,0,r*.935);g.stroke()}},
 {id:'donut',bonus:0.2,cost:6000,tr:'#ff8a1f',d(g,r){orb(g,r,'#ff8a1f');g.strokeStyle='#fff';g.lineWidth=r*.24;dot(g,0,0,r*.48);g.stroke()}},
 {id:'melon',bonus:0.3,cost:15000,tr:'#1fb765',d(g,r){orb(g,r,'#baf0a8','#0f7a40');inBall(g,r*.88,()=>{g.fillStyle='#1fb765';for(let i=-1;i<2;i++)g.fillRect(-r,i*r*.6-r*.15,r*2,r*.3)})}},
 {id:'moon',bonus:0.4,cost:40000,tr:'#ffd873',d(g,r){orb(g,r,'#ffe08a','#c98d1d');g.fillStyle='#eebb4a';for(const [x,y,s] of [[-.3,.32,.2],[.4,-.28,.23],[.36,.45,.13],[-.45,-.25,.12]]){dot(g,x*r,y*r,s*r);g.fill()}}},
 {id:'disco',bonus:0.5,cost:100000,tr:'rb',d(g,r,l,t){inBall(g,r,()=>{const s=r*.42;for(let y=-3;y<3;y++)for(let x=-3;x<3;x++){g.fillStyle='hsl('+((t*.06+x*34+y*52)%360+360)%360+',85%,'+(66+6*Math.sin(t/260+x*1.7+y*2.3)).toFixed(0)+'%)';g.fillRect(x*s,y*s,s-r*.05,s-r*.05)}});g.strokeStyle='#4b2f8f';g.lineWidth=r*.13;dot(g,0,0,r*.935);g.stroke()}},
 {id:'custom',bonus:0,cost:0,d(g,r,l){drawCustom(g,r,l)}}];
/* the player's own ball (game/maker.js): any pattern in any two colours */
const PATTERNS=['plain','ring','half','stripe','star','lens'],ROLLS=['half','stripe','star'];
function drawCustom(g,r,l,p){
 const {a,b}=save.custom;p=p||save.custom.p;orb(g,r,a);g.fillStyle=g.strokeStyle=b;
 if(p==='ring'){g.lineWidth=r*.24;dot(g,0,0,r*.48);g.stroke()}
 else if(p==='half'||p==='stripe')inBall(g,r*.88,()=>{if(p==='half')g.fillRect(-r,0,r*2,r);else for(let i=-1;i<2;i++)g.fillRect(-r,i*r*.6-r*.15,r*2,r*.3)});
 else if(p==='star'){g.beginPath();for(let i=0;i<10;i++){const q=r*(i%2?.29:.66),t=i*.6283-1.5708;g.lineTo(Math.cos(t)*q,Math.sin(t)*q)}g.closePath();g.fill()}
 else if(p==='lens'){dot(g,l.x*r*.3,l.y*r*.3,r*.5);g.fill();g.fillStyle='#0d1638';dot(g,l.x*r*.36,l.y*r*.36,r*.27);g.fill();g.fillStyle='#fff';dot(g,l.x*r*.36-r*.15,l.y*r*.36-r*.17,r*.12);g.fill();return}
 shine(g,r);
}
const skin=()=>SKINS.find(s=>s.id===save.skin)||SKINS[0];
function drawBall(g,r,l,t){g.fillStyle='#fff';dot(g,0,0,r*1.17);g.fill();skin().d(g,r,l,t)}     /* white rim keeps it readable on every tile */

/* ---------- boss: a slab with one lens. The ring around the lens is its health ---------- */
const BOSS_W=132,BOSS_H=84;
function drawBoss(g,b,f,now){
 const m=MATS.h,ln=m.t,r=f.hp/f.max,rage=r<.4,L=lookAt(b.position.x,b.position.y);
 if(rage&&!calm())g.translate(Math.sin(now/28)*.8,0);
 slab(g,-BOSS_W/2,-BOSS_H/2,BOSS_W,BOSS_H,30,m,dpr*sc);
 g.lineCap='round';g.strokeStyle=mix(ln,.2);g.lineWidth=5;dot(g,0,-2,32);g.stroke();
 g.strokeStyle=rage?'#ff6a21':HOT;g.beginPath();g.arc(0,-2,32,-1.5708,-1.5708+6.2832*Math.max(0,r));g.stroke();
 g.save();g.translate(0,-2);pearl(g,24.5);const bl=(now%3900)<130?.12:1,pr=rage?6:9;g.fillStyle=WD.main;g.beginPath();g.ellipse(L.x*7,L.y*7,15,15*bl,0,0,6.2832);g.fill();g.fillStyle='#0d1638';g.beginPath();g.ellipse(L.x*9,L.y*9,pr,pr*bl,0,0,6.2832);g.fill();if(bl===1){g.fillStyle='#fff';dot(g,L.x*9-4,L.y*9-5,3);g.fill()}g.restore();
 g.fillStyle=mix(ln,.7);for(const s of [-1,1])for(let i=0;i<2;i++){dot(g,s*(47+i*8),-2,2);g.fill()}
 g.fillStyle=ln;g.font='700 14px '+FONT;g.textAlign='right';g.fillText(fmt(Math.ceil(f.hp)),57,28);g.textAlign='center';
 if(f.fl>.1){g.globalAlpha=f.fl*.4;g.fillStyle='#fff';rr(g,-BOSS_W/2,-BOSS_H/2,BOSS_W,BOSS_H,30);g.fill();g.globalAlpha=1}
}

/* ---------- static background: the frame and a sunken tray with a faint dot grid ---------- */
const bgA=document.createElement('canvas'),bgB=document.createElement('canvas');   /* a repeating stretch of tray, and its rounded top end */
function trayPath(g){rr(g,0,0,W,H+80,[20,20,0,0])}
function drawBg(){
 const K=dpr*sc,D=WD.dark,w=cv.width,dots=(g,a,b)=>{g.fillStyle=mix(WD.ink,D?.13:.12);for(let y=a;y<b;y+=24)for(let x=(W%24)/2+12;x<W;x+=24)g.fillRect(x-.8,y-.8,1.6,1.6)};
 const body=(c,h,y0)=>{c.width=w;c.height=Math.ceil(h*K);const g=c.getContext('2d');g.fillStyle=WD.frame;g.fillRect(0,0,c.width,c.height);g.setTransform(K,0,0,K,dpr*ox,-y0*K);return g};
 const shade=(g,y,hh,r)=>{g.shadowColor=D?'rgba(4,2,20,.6)':mix(WD.ink,.26);g.shadowBlur=7*K;g.shadowOffsetY=3*K;g.strokeStyle=WD.frame;g.lineWidth=14;rr(g,-7,y,W+14,hh,r);g.stroke()};
 let g=body(bgA,VH+PAD/sc+50,0);g.save();g.fillStyle=WD.field;g.fillRect(0,-10,W,VH+200);g.beginPath();g.rect(0,-10,W,VH+300);g.clip();dots(g,0,VH+120);shade(g,-200,VH+700,[0,0,0,0]);g.restore();
 g=body(bgB,70,-30);g.save();g.shadowColor=D?'rgba(255,255,255,.12)':'rgba(255,255,255,.95)';g.shadowOffsetY=1.5*K;g.fillStyle=WD.field;trayPath(g);g.fill();g.restore();
 g.save();trayPath(g);g.clip();dots(g,24,60);shade(g,-7,H+100,[27,27,0,0]);g.restore();
 buildSprites(K);
}
function paintBg(g,c){
 const K=dpr*sc,Y=y=>Math.round((PAD-c*sc+y*sc)*dpr),m=Math.floor((c-PAD/sc)/24);g.drawImage(bgA,0,Y(m*24));
 if(c<44){g.fillStyle=WD.frame;g.fillRect(-20,-40,cv.width+40,Math.max(0,Y(-30)+40));g.drawImage(bgB,0,Y(-30))}
}
/* a wall answers a hit with a short dark press that fades */
const WB=Array.from({length:8},()=>({s:0,p:0,a:0}));
function wallHit(s,p,a){let o=WB[0];for(const q of WB)if(q.a<o.a)o=q;o.s=s;o.p=p;o.a=a/7}
function wallStep(k){for(const o of WB)if(o.a>0)o.a=o.a<.03?0:o.a*Math.pow(.9,k)}
function drawWalls(g){
 for(const o of WB){if(!o.a)continue;const l=22+26*(1-o.a),v=o.s!==1,x=o.s===0?0:o.s===2?W:o.p,y=v?o.p:0,q=v?g.createLinearGradient(0,y-l,0,y+l):g.createLinearGradient(x-l,0,x+l,0);
  q.addColorStop(0,mix(WD.main,0));q.addColorStop(.5,mix(WD.main,Math.min(1,o.a*1.2)));q.addColorStop(1,mix(WD.main,0));g.fillStyle=q;if(v)g.fillRect(x-3,y-l,6,l*2);else g.fillRect(x-l,y-3,l*2,6)}
}
/* wave change: two plates close over the tray. 0 open, 1 shut. CSS pixels */
function drawPlates(g,t){
 if(t<=.002)return;const e=t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2,h=ch*.5*e+.5;
 g.save();g.shadowColor='rgba(0,0,0,'+(WD.dark?.55:.2)*Math.min(1,(1-e)*4)+')';g.shadowBlur=24*dpr;g.fillStyle=WD.frame;g.fillRect(-20,-20,cw+40,h+20);g.fillRect(-20,ch-h,cw+40,h+20);g.restore();
}
