"use strict";
/* ---------- Art: porcelain and lacquer. No colour at all; shape, tone and shadow tell things apart. Light comes from above ---------- */
const FONT='"Anuphan",system-ui,sans-serif';
/* a world lasts five waves; the fifth is its boss. Dark worlds flip every material, on the canvas and in the UI */
const WORLDS=[
 {field:'#f3f4f6',frame:'#e7e9ec',deep:'#d5d8dc',ink:'#17181a'},
 {field:'#dde0e4',frame:'#ced2d7',deep:'#b9bec5',ink:'#17181a'},
 {field:'#25272b',frame:'#1b1d20',deep:'#111214',ink:'#f3f4f6',dark:1},
 {field:'#fcfcfd',frame:'#f1f2f4',deep:'#dfe2e5',ink:'#17181a'},
 {field:'#3b3e44',frame:'#303338',deep:'#212327',ink:'#f3f4f6',dark:1}];
const worldIdx=w=>Math.floor((w-1)/5)%WORLDS.length,isBoss=w=>w%5===0;
let WD=WORLDS[worldIdx(save.st.wave)];
const dot=(g,x,y,r)=>{g.beginPath();g.arc(x,y,r,0,6.2832)};
const rr=(g,x,y,w,h,r)=>{g.beginPath();if(g.roundRect)g.roundRect(x,y,w,h,r);else{r=Math.min(r,w/2,h/2);g.moveTo(x+r,y);g.arcTo(x+w,y,x+w,y+h,r);g.arcTo(x+w,y+h,x,y+h,r);g.arcTo(x,y+h,x,y,r);g.arcTo(x,y,x+w,y,r);g.closePath()}};
const mix=(hex,a)=>'rgba('+parseInt(hex.slice(1,3),16)+','+parseInt(hex.slice(3,5),16)+','+parseInt(hex.slice(5,7),16)+','+a+')';

/* ---------- materials: [top, bottom, edge, text] ---------- */
const MAT={white:['#ffffff','#eceef1','#c3c7cd','#17181a'],black:['#3a3c41','#141517','#000000','#ffffff'],grey:['#a9aeb5','#8b9098','#676c74','#ffffff'],smoke:['#575b62','#43464c','#1d1f22','#ffffff']};
/* n plain, h heavy (the opposite material), c coin, b bouncy (pill), x bomb (target), s split (two halves), u unbreakable (ribbed) */
const matOf=(t,d)=>MAT[t==='h'?(d?'white':'black'):t==='b'||t==='u'?'grey':t==='x'?(d?'grey':'smoke'):d?'smoke':'white'];
const BW=84,BH=60;let sprK=0;const SPR=[{},{}];
function slab(g,x,y,w,h,r,m,d,k){                             /* a tile: soft shadow, thickness, body, top light */
 g.save();g.shadowColor='rgba(0,0,0,'+(d?.5:.2)+')';g.shadowBlur=9*k;g.shadowOffsetY=5*k;g.fillStyle=m[2];rr(g,x,y+2.4,w,h,r);g.fill();g.restore();
 const q=g.createLinearGradient(0,y,0,y+h);q.addColorStop(0,m[0]);q.addColorStop(1,m[1]);g.fillStyle=q;rr(g,x,y,w,h,r);g.fill();
 g.save();rr(g,x,y,w,h,r);g.clip();g.strokeStyle='rgba(255,255,255,'+(m===MAT.white?.95:.28)+')';g.lineWidth=2;rr(g,x,y+.4,w,h+6,r);g.stroke();g.restore();
}
function tile(g,t,d,k){
 const m=matOf(t,d),line=m===MAT.white?'rgba(23,24,26,':'rgba(255,255,255,';
 if(t==='s'){slab(g,-25,-13,24,26,[7,3,3,7],m,d,k);slab(g,1,-13,24,26,[3,7,7,3],m,d,k);return}
 slab(g,-25,-13,50,26,t==='b'?13:7,m,d,k);
 if(t==='c'){g.fillStyle=line+'.1)';dot(g,-12,0,7.5);g.fill();g.strokeStyle=line+'.75)';g.lineWidth=1.5;dot(g,-12,0,7);g.stroke();g.lineWidth=1.3;dot(g,-12,0,3.6);g.stroke()}
 if(t==='x'){g.strokeStyle=line+'.85)';g.lineWidth=1.5;dot(g,-12,0,6.5);g.stroke();g.fillStyle=line+'.95)';dot(g,-12,0,2.6);g.fill();g.beginPath();for(let i=0;i<4;i++){const a=i*1.5708;g.moveTo(-12+Math.cos(a)*6.5,Math.sin(a)*6.5);g.lineTo(-12+Math.cos(a)*9,Math.sin(a)*9)}g.stroke()}
 if(t==='b'){g.strokeStyle=line+'.8)';g.lineWidth=1.6;g.lineCap='round';for(const s of [-1,1])for(const q of [0,4]){g.beginPath();g.arc(s*(11-q),0,8,s>0?-.75:2.39,s>0?.75:3.89);g.stroke()}}
 if(t==='u'){g.save();rr(g,-25,-13,50,26,7);g.clip();g.strokeStyle='rgba(0,0,0,.2)';g.lineWidth=2.4;g.beginPath();for(let x=-44;x<40;x+=7){g.moveTo(x,14);g.lineTo(x+20,-14)}g.stroke();g.restore()}
}
function buildSprites(k){
 k=Math.max(1,Math.min(4,k));if(Math.abs(k-sprK)<.02)return;sprK=k;
 for(const d of [0,1])for(const t of ['n','h','c','b','x','s','u']){const c=document.createElement('canvas');c.width=Math.ceil(BW*k);c.height=Math.ceil(BH*k);const g=c.getContext('2d');g.scale(k,k);g.translate(BW/2,BH/2);tile(g,t,d,k);SPR[d][t]=c}
}
/* where the number sits on each tile */
const NUM_X={n:0,h:0,c:7,b:0,x:7,s:13,u:0};

/* the point every lens watches: the closest ball, or where you aim */
function lookAt(x,y){
 let bx=LX+aim.x*150,by=LY+aim.y*150,bd=1e9;
 for(const b of balls){const dx=b.position.x-x,dy=b.position.y-y,d=dx*dx+dy*dy;if(d<bd){bd=d;bx=b.position.x;by=b.position.y}}
 const dx=bx-x,dy=by-y,l=Math.hypot(dx,dy)||1;return{x:dx/l,y:dy/l};
}

/* ---------- balls: eight finishes ---------- */
function sphere(g,r,hi,mid,lo){const q=g.createRadialGradient(-r*.35,-r*.42,r*.08,0,0,r);q.addColorStop(0,hi);q.addColorStop(.45,mid);q.addColorStop(1,lo);g.fillStyle=q;dot(g,0,0,r);g.fill()}
const onyx=(g,r)=>sphere(g,r,'#8d9197','#26282b','#08090a'),pearl=(g,r)=>{sphere(g,r,'#ffffff','#f1f2f4','#b9bdc4');g.strokeStyle='rgba(0,0,0,.22)';g.lineWidth=r*.07;dot(g,0,0,r*.97);g.stroke()};
const inBall=(g,r,f)=>{g.save();dot(g,0,0,r);g.clip();f();g.restore()},gloss=(g,r)=>{const q=g.createRadialGradient(-r*.4,-r*.5,0,-r*.4,-r*.5,r*.6);q.addColorStop(0,'rgba(255,255,255,.75)');q.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=q;dot(g,0,0,r);g.fill()};
const SKINS=[
 {id:'gold',cost:0,d:onyx},
 {id:'egg',cost:400,d:pearl},
 {id:'eye',cost:1000,d(g,r,l){pearl(g,r);g.fillStyle='#111214';dot(g,l.x*r*.34,l.y*r*.34,r*.46);g.fill();g.fillStyle='#fff';dot(g,l.x*r*.34-r*.14,l.y*r*.34-r*.16,r*.13);g.fill()}},
 {id:'rice',cost:2500,d(g,r){pearl(g,r);inBall(g,r,()=>{g.fillStyle='#17181a';g.fillRect(-r,0,r*2,r)});gloss(g,r)}},
 {id:'donut',cost:6000,d(g,r){onyx(g,r);g.strokeStyle='#fff';g.lineWidth=r*.2;dot(g,0,0,r*.52);g.stroke()}},
 {id:'melon',cost:15000,d(g,r){pearl(g,r);inBall(g,r,()=>{g.fillStyle='#17181a';for(let i=-2;i<3;i++)g.fillRect(-r,i*r*.42-r*.1,r*2,r*.2)});gloss(g,r)}},
 {id:'moon',cost:40000,d(g,r){sphere(g,r,'#f4f5f6','#c9ccd1','#7f848b');g.fillStyle='rgba(60,63,68,.35)';for(const [x,y,s] of [[-.35,.35,.22],[.42,-.3,.26],[.38,.5,.14],[-.5,-.3,.13]]){dot(g,x*r,y*r,s*r);g.fill()}}},
 {id:'disco',cost:100000,d(g,r,l,t){inBall(g,r,()=>{const s=r*.42;for(let y=-3;y<3;y++)for(let x=-3;x<3;x++){const v=60+45*Math.sin(t/260+x*1.7+y*2.3);g.fillStyle='hsl(220,3%,'+v.toFixed(0)+'%)';g.fillRect(x*s,y*s,s-r*.05,s-r*.05)}});g.strokeStyle='rgba(0,0,0,.5)';g.lineWidth=r*.1;dot(g,0,0,r*.95);g.stroke()}}];
const skin=()=>SKINS.find(s=>s.id===save.skin)||SKINS[0];
function drawBall(g,r,l,t){
 g.save();g.fillStyle='rgba(0,0,0,'+(WD.dark?.4:.16)+')';dot(g,0,r*.42,r*.98);g.fill();g.restore();
 if(WD.dark){g.fillStyle='rgba(255,255,255,.55)';dot(g,0,0,r*1.12);g.fill()}
 skin().d(g,r,l,t);
}

/* ---------- boss: a slab with one lens. The ring around the lens is its health ---------- */
const BOSS_W=132,BOSS_H=84;
function drawBoss(g,b,f,now){
 const d=WD.dark?1:0,m=MAT[d?'white':'black'],ln=d?'#17181a':'#ffffff',r=f.hp/f.max,rage=r<.4,L=lookAt(b.position.x,b.position.y);
 if(rage&&!calm())g.translate(Math.sin(now/28)*.8,0);
 slab(g,-BOSS_W/2,-BOSS_H/2,BOSS_W,BOSS_H,30,m,d,dpr*sc);
 g.lineCap='round';g.strokeStyle=mix(ln,.16);g.lineWidth=4;dot(g,0,-3,31);g.stroke();
 g.strokeStyle=ln;g.beginPath();g.arc(0,-3,31,-1.5708,-1.5708+6.2832*Math.max(0,r));g.stroke();
 g.save();g.translate(0,-3);pearl(g,23);const bl=(now%3900)<130?.12:1,pr=rage?7:11;g.fillStyle='#0d0e10';g.beginPath();g.ellipse(L.x*9,L.y*9,pr,pr*bl,0,0,6.2832);g.fill();if(bl===1){g.fillStyle='#fff';dot(g,L.x*9-pr*.35,L.y*9-pr*.4,pr*.24);g.fill()}g.restore();
 g.fillStyle=mix(ln,.75);for(const s of [-1,1])for(let i=0;i<3;i++){dot(g,s*(46+i*6.5),-3,1.5);g.fill()}
 g.font='600 12px '+FONT;g.textAlign='right';g.fillText(fmt(Math.ceil(f.hp)),56,28);g.textAlign='center';
 if(f.fl>.1){g.globalAlpha=f.fl*.35;g.fillStyle=ln;rr(g,-BOSS_W/2,-BOSS_H/2,BOSS_W,BOSS_H,30);g.fill();g.globalAlpha=1}
}

/* ---------- static background: the frame and a sunken tray with a faint dot grid ---------- */
const bgc=document.createElement('canvas');
function trayPath(g){rr(g,0,0,W,H+80,[20,20,0,0])}
function drawBg(){
 if(bgc.width!==cv.width||bgc.height!==cv.height){bgc.width=cv.width;bgc.height=cv.height}
 const g=bgc.getContext('2d'),K=dpr*sc,D=WD.dark;g.setTransform(1,0,0,1,0,0);g.fillStyle=WD.frame;g.fillRect(0,0,bgc.width,bgc.height);
 g.setTransform(K,0,0,K,dpr*ox,dpr*oy);
 g.save();g.shadowColor=D?'rgba(255,255,255,.07)':'rgba(255,255,255,.95)';g.shadowBlur=2*K;g.shadowOffsetY=1.5*K;g.fillStyle=WD.field;trayPath(g);g.fill();g.restore();
 g.save();trayPath(g);g.clip();g.fillStyle=mix(WD.ink,D?.09:.08);for(let y=24;y<H;y+=24)for(let x=(W%24)/2+12;x<W;x+=24)g.fillRect(x-.8,y-.8,1.6,1.6);
 /* inner shadow: stroke outside the clip, its shadow falls inside */
 g.shadowColor='rgba(0,0,0,'+(D?.6:.22)+')';g.shadowBlur=16*K;g.shadowOffsetY=5*K;g.strokeStyle=WD.frame;g.lineWidth=14;rr(g,-7,-7,W+14,H+100,[27,27,0,0]);g.stroke();g.restore();
 buildSprites(K);
}
/* a wall answers a hit with a short dark press that fades */
const WB=Array.from({length:8},()=>({s:0,p:0,a:0}));
function wallHit(s,p,a){let o=WB[0];for(const q of WB)if(q.a<o.a)o=q;o.s=s;o.p=p;o.a=a/7}
function wallStep(){for(const o of WB)if(o.a>0)o.a=o.a<.03?0:o.a*.9}
function drawWalls(g){
 for(const o of WB){if(!o.a)continue;const l=22+26*(1-o.a),v=o.s!==1,x=o.s===0?0:o.s===2?W:o.p,y=v?o.p:0,q=v?g.createLinearGradient(0,y-l,0,y+l):g.createLinearGradient(x-l,0,x+l,0);
  q.addColorStop(0,mix(WD.ink,0));q.addColorStop(.5,mix(WD.ink,o.a*.8));q.addColorStop(1,mix(WD.ink,0));g.fillStyle=q;if(v)g.fillRect(x-1.5,y-l,3,l*2);else g.fillRect(x-l,y-1.5,l*2,3)}
}
/* wave change: two plates close over the tray. 0 open, 1 shut. CSS pixels */
function drawPlates(g,t){
 if(t<=.002)return;const e=t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2,h=ch*.5*e+.5;
 g.save();g.shadowColor='rgba(0,0,0,'+(WD.dark?.55:.2)*Math.min(1,(1-e)*4)+')';g.shadowBlur=24*dpr;g.fillStyle=WD.frame;g.fillRect(-20,-20,cw+40,h+20);g.fillRect(-20,ch-h,cw+40,h+20);g.restore();
}
/* text with a halo of the surface behind it, so it reads over anything */
function softText(g,t,x,y,size,w=600){g.font=w+' '+size+'px '+FONT;g.lineJoin='round';g.strokeStyle=mix(WD.field,.92);g.lineWidth=size*.3;g.strokeText(t,x,y);g.fillStyle=WD.ink;g.fillText(t,x,y)}
