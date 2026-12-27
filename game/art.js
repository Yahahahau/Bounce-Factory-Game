"use strict";
/* ---------- Art: everything is inked by hand and alive. Outlines "boil" between three drawings, like BOBAI's line work ---------- */
const INK='#1c1233',FONT='"Mali",system-ui,sans-serif';
/* a world lasts five waves; the fifth is its boss. `deep` = frame shade for pattern and eyelids */
const WORLDS=[
 {field:'#ffc4dc',pat:'#ffb0cf',frame:'#f2508f',deep:'#d63a78',boss:'#7be3c6',iris:'#23b8a0'},
 {field:'#c2f0d6',pat:'#a9e6c5',frame:'#22a881',deep:'#188a69',boss:'#ff9ac0',iris:'#ff7a3d'},
 {field:'#3a2e78',pat:'#46398a',frame:'#8263ff',deep:'#6a4be6',boss:'#ffd84d',iris:'#ff4f9a'},
 {field:'#c5e4ff',pat:'#aed7fb',frame:'#3385f2',deep:'#2269cf',boss:'#f4f0ff',iris:'#8a5cff'},
 {field:'#ffd9b0',pat:'#ffca94',frame:'#f0652f',deep:'#cc4b1a',boss:'#8f7bff',iris:'#2f8cff'}];
const worldIdx=w=>Math.floor((w-1)/5)%WORLDS.length,isBoss=w=>w%5===0;
let WD=WORLDS[worldIdx(save.st.wave)];
/* n normal, h heavy, c coin, b bouncy, x bomb, s split, u unbreakable, B boss */
const COL={n:'#35c7e0',h:'#ff6a3d',c:'#ffc629',b:'#a578ff',x:'#ff4470',s:'#6bdc62',u:'#938ca8',B:'#7be3c6'};

const seeded=a=>()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
/* wobbly super-ellipse */
function blob(g,w,h,seed,amp=.8,pow=5,n=26){
 const r=seeded(seed),p=[];
 for(let i=0;i<n;i++){const a=i/n*6.2832,c=Math.cos(a),s=Math.sin(a),e=2/pow,k=1+(r()-.5)*2*amp/Math.min(w,h)*1.6;
  p.push([Math.sign(c)*Math.pow(Math.abs(c),e)*w/2*k,Math.sign(s)*Math.pow(Math.abs(s),e)*h/2*k])}
 g.beginPath();for(let i=0;i<=n;i++){const a=p[i%n],b=p[(i+1)%n],mx=(a[0]+b[0])/2,my=(a[1]+b[1])/2;i?g.quadraticCurveTo(a[0],a[1],mx,my):g.moveTo(mx,my)}g.closePath();
}
const dot=(g,x,y,r)=>{g.beginPath();g.arc(x,y,r,0,6.2832)};

/* ---------- block bodies, cached at screen resolution ---------- */
const BW=66,BH=46;let sprK=0;const SPR={};
function blockBody(g,t,v){
 const c=COL[t];g.lineJoin=g.lineCap='round';
 if(t==='x'){g.strokeStyle=INK;g.lineWidth=2.6;g.beginPath();g.moveTo(17,-11);g.quadraticCurveTo(19,-19,25+v,-17);g.stroke();g.fillStyle='#ffd84d';dot(g,26+v,-17,3.2);g.fill();g.lineWidth=1.6;g.stroke()}
 if(t==='b'){g.strokeStyle=INK;g.lineWidth=2.4;for(const x of [-16,16]){g.beginPath();g.moveTo(x-5,14);g.lineTo(x+5,16+v*.4);g.lineTo(x-5,18);g.stroke()}}
 blob(g,51,27,t.charCodeAt(0)*31+v*7,.75,t==='h'?9:t==='u'?6:4.2);g.fillStyle=c;g.fill();
 g.save();g.clip();
 g.fillStyle='rgba(255,255,255,.38)';blob(g,46,9,v+3,.6,3);g.translate(-2,-10);blob(g,42,6,v+3,.5,3);g.fill();g.translate(2,10);
 g.fillStyle='rgba(28,18,51,.16)';g.fillRect(-30,8,60,10);
 if(t==='h'){g.fillStyle='rgba(28,18,51,.28)';for(const x of [-21.5,21.5])for(const y of [-8.5,8.5]){dot(g,x,y,1.7);g.fill()}}
 if(t==='s'){g.strokeStyle=INK;g.lineWidth=1.8;g.setLineDash([3,3]);g.beginPath();g.moveTo(3.5,-14);g.lineTo(3.5,14);g.stroke();g.setLineDash([])}
 if(t==='u'){g.strokeStyle='rgba(28,18,51,.32)';g.lineWidth=1.8;g.beginPath();g.moveTo(-22,4);g.lineTo(-14,1);g.moveTo(15,-9);g.lineTo(20,-3);g.lineTo(17,3);g.moveTo(9,12);g.lineTo(12,7);g.stroke()}
 g.restore();
 blob(g,51,27,t.charCodeAt(0)*31+v*7,.75,t==='h'?9:t==='u'?6:4.2);g.strokeStyle=INK;g.lineWidth=2.8;g.stroke();
}
function buildSprites(k){
 k=Math.max(1,Math.min(4,k));if(Math.abs(k-sprK)<.02)return;sprK=k;
 for(const t of ['n','h','c','b','x','s','u'])SPR[t]=[0,1,2].map(v=>{const c=document.createElement('canvas');c.width=Math.ceil(BW*k);c.height=Math.ceil(BH*k);const g=c.getContext('2d');g.scale(k,k);g.translate(BW/2,BH/2);blockBody(g,t,v);return c});
}

/* ---------- eyes ---------- */
/* lx,ly = look direction (unit-ish), open 0..1, hue = fever pupils */
function eye(g,x,y,r,lx,ly,open,hue,pr=.5){
 if(open<.15){g.strokeStyle=INK;g.lineWidth=Math.max(1.6,r*.34);g.lineCap='round';g.beginPath();g.moveTo(x-r*.85,y);g.quadraticCurveTo(x,y+r*.6,x+r*.85,y);g.stroke();return}
 g.beginPath();g.ellipse(x,y,r,r*open,0,0,6.2832);g.fillStyle='#fff';g.fill();g.strokeStyle=INK;g.lineWidth=Math.max(1.4,r*.26);g.stroke();
 const m=r*(1-pr)*.72;g.fillStyle=hue===undefined?INK:'hsl('+hue+' 90% 52%)';dot(g,x+lx*m,y+ly*m*open,r*pr*Math.min(1,open+.2));g.fill();
 if(r>5){g.fillStyle='#fff';dot(g,x+lx*m-r*pr*.3,y+ly*m*open-r*pr*.35,r*pr*.28);g.fill()}
}
/* closest ball to a point: every eye in the factory asks this */
function lookAt(x,y){
 let bx=LX+aim.x*150,by=LY+aim.y*150,bd=1e9;
 for(const b of balls){const dx=b.position.x-x,dy=b.position.y-y,d=dx*dx+dy*dy;if(d<bd){bd=d;bx=b.position.x;by=b.position.y}}
 const dx=bx-x,dy=by-y,l=Math.hypot(dx,dy)||1;return{x:dx/l,y:dy/l,d:balls.length?l:1e9};
}
function blockFace(g,b,f,now){
 const t=f.t,L=lookAt(b.position.x,b.position.y),fear=Math.max(0,1-L.d/95),hue=feverT>0?(cHue+b.id*40)%360:undefined;
 g.lineCap='round';g.strokeStyle=INK;
 if(t==='u'){eye(g,-9,0,5.2,0,0,0);eye(g,9,0,5.2,0,0,0);g.lineWidth=1.8;g.beginPath();g.moveTo(-3,7);g.lineTo(3,7);g.stroke();return}
 const ex=t==='s'?-17:-15,gap=11,ey=-2;
 if(f.fl>.25){                                                             /* ouch: > < */
  g.lineWidth=2.4;g.beginPath();g.moveTo(ex-4,ey-4);g.lineTo(ex+2,ey);g.lineTo(ex-4,ey+4);g.moveTo(ex+gap+4,ey-4);g.lineTo(ex+gap-2,ey);g.lineTo(ex+gap+4,ey+4);g.stroke();
 }else{
  const bl=((now+b.id*977)%4300)<130?0:1,r=5+fear*1.5,pr=.54-fear*.2;
  eye(g,ex,ey,r,L.x,L.y,bl,hue,pr);eye(g,ex+gap,ey,r,L.x,L.y,bl,hue,pr);
  if(t==='h'){g.lineWidth=2.6;g.beginPath();g.moveTo(ex-6,ey-7.5);g.lineTo(ex+3,ey-4.5);g.moveTo(ex+gap+6,ey-7.5);g.lineTo(ex+gap-3,ey-4.5);g.stroke()}
 }
 const mx=ex+gap/2,my=7.6;
 if(fear>.25||f.fl>.25){g.fillStyle=INK;g.beginPath();g.ellipse(mx,my,2.2+fear*1.6,1.8+fear*2,0,0,6.2832);g.fill()}
 else{g.lineWidth=1.9;g.beginPath();
  if(t==='h'){g.moveTo(mx-4,my+1);g.quadraticCurveTo(mx,my-2,mx+4,my+1)}else if(t==='c'||t==='b'){g.moveTo(mx-5,my-1);g.quadraticCurveTo(mx,my+4,mx+5,my-1)}else if(t==='x'){g.moveTo(mx-5,my);g.lineTo(mx-2.5,my+1.6);g.lineTo(mx,my);g.lineTo(mx+2.5,my+1.6);g.lineTo(mx+5,my)}else{g.moveTo(mx-3,my);g.quadraticCurveTo(mx,my+2,mx+3,my)}
  g.stroke()}
}

/* ---------- ball skins ---------- */
const SKINS=[
 {id:'gold',cost:0,trail:'#ffc629',d(g,r){g.fillStyle='#ffc629';dot(g,0,0,r);g.fill();g.fillStyle='rgba(255,255,255,.6)';dot(g,-r*.35,-r*.45,r*.24);g.fill();ballInk(g,r);miniFace(g,r)}},
 {id:'eye',cost:400,trail:'#ff5c72',d(g,r,l){g.fillStyle='#fff';dot(g,0,0,r);g.fill();g.strokeStyle='#ff5c72';g.lineWidth=r*.1;g.beginPath();for(const a of [2.4,3.2,.2,5.6]){g.moveTo(Math.cos(a)*r*.95,Math.sin(a)*r*.95);g.lineTo(Math.cos(a+.2)*r*.6,Math.sin(a+.2)*r*.6)}g.stroke();const m=r*.3;g.fillStyle='#23b8a0';dot(g,l.x*m,l.y*m,r*.5);g.fill();g.fillStyle=INK;dot(g,l.x*m*1.2,l.y*m*1.2,r*.26);g.fill();ballInk(g,r)}},
 {id:'egg',cost:1000,trail:'#ffffff',d(g,r){g.fillStyle='#fff';blob(g,r*2.25,r*2.1,5,r*.12,2.2,14);g.fill();g.strokeStyle=INK;g.lineWidth=r*.22;g.stroke();g.fillStyle='#ffb21f';dot(g,0,0,r*.52);g.fill();g.lineWidth=r*.12;g.stroke();g.fillStyle='#fff';dot(g,-r*.16,-r*.18,r*.12);g.fill()}},
 {id:'donut',cost:2500,trail:'#ff8fc0',d(g,r){g.fillStyle='#d98e4a';dot(g,0,0,r);g.fill();g.fillStyle='#ff8fc0';blob(g,r*1.72,r*1.72,9,r*.12,2,14);g.fill();for(let i=0;i<7;i++){const a=i*.9;g.strokeStyle=['#fff','#35c7e0','#ffd84d'][i%3];g.lineWidth=r*.16;g.lineCap='round';g.beginPath();g.moveTo(Math.cos(a)*r*.62,Math.sin(a)*r*.62);g.lineTo(Math.cos(a+.3)*r*.62,Math.sin(a+.3)*r*.62);g.stroke()}g.fillStyle=INK;dot(g,0,0,r*.26);g.fill();ballInk(g,r)}},
 {id:'melon',cost:6000,trail:'#6bdc62',d(g,r){g.fillStyle='#4cc25a';dot(g,0,0,r);g.fill();g.save();dot(g,0,0,r);g.clip();g.strokeStyle='#1f7d3a';g.lineWidth=r*.24;for(const x of [-.75,-.25,.25,.75]){g.beginPath();g.ellipse(0,0,Math.abs(x)*r,r*1.05,0,x<0?1.57:-1.57,x<0?4.71:1.57);g.stroke()}g.restore();ballInk(g,r);miniFace(g,r)}},
 {id:'moon',cost:15000,trail:'#cfc8ff',d(g,r){g.fillStyle='#e9e4ff';dot(g,0,0,r);g.fill();g.fillStyle='#bdb3ec';for(const [x,y,s] of [[-.4,.4,.2],[.45,-.35,.24],[.4,.45,.14],[-.45,-.4,.13]]){dot(g,x*r,y*r,s*r);g.fill()}ballInk(g,r);g.strokeStyle=INK;g.lineWidth=r*.16;g.lineCap='round';g.beginPath();g.moveTo(-r*.45,-r*.02);g.quadraticCurveTo(-r*.28,r*.14,-r*.1,-r*.02);g.moveTo(r*.1,-r*.02);g.quadraticCurveTo(r*.28,r*.14,r*.45,-r*.02);g.stroke()}},
 {id:'disco',cost:40000,trail:'rb',d(g,r,l,t){g.save();dot(g,0,0,r);g.clip();const s=r*.42;for(let y=-3;y<3;y++)for(let x=-3;x<3;x++){g.fillStyle='hsl('+((t*.12+x*47+y*83)%360)+' 85% '+(60+((x*7+y*13)&3)*8)+'%)';g.fillRect(x*s,y*s,s-r*.05,s-r*.05)}g.restore();ballInk(g,r)}},
 {id:'rice',cost:100000,trail:'#ffffff',d(g,r){g.lineJoin='round';g.fillStyle=g.strokeStyle=INK;g.lineWidth=r*.9;g.beginPath();g.moveTo(0,-r*.62);g.lineTo(r*.66,r*.5);g.lineTo(-r*.66,r*.5);g.closePath();g.stroke();g.fillStyle=g.strokeStyle='#fff';g.lineWidth=r*.5;g.stroke();g.fill();g.fillStyle='#1f4a3a';g.fillRect(-r*.36,r*.18,r*.72,r*.54);g.fillStyle=INK;dot(g,-r*.26,-r*.08,r*.11);g.fill();dot(g,r*.26,-r*.08,r*.11);g.fill()}}];
const skin=()=>SKINS.find(s=>s.id===save.skin)||SKINS[0];
function ballInk(g,r){g.strokeStyle=INK;g.lineWidth=r*.24;dot(g,0,0,r*.98);g.stroke()}
function miniFace(g,r){g.fillStyle='#fff';dot(g,-r*.3,-r*.08,r*.27);g.fill();dot(g,r*.34,-r*.08,r*.27);g.fill();g.fillStyle=INK;dot(g,-r*.24,-r*.06,r*.14);g.fill();dot(g,r*.4,-r*.06,r*.14);g.fill();g.beginPath();g.arc(r*.05,r*.3,r*.24,0,3.1416);g.fill()}

/* ---------- boss: one eye, eight teeth. Teeth left = health left ---------- */
const BOSS_W=132,BOSS_H=84;
function drawBoss(g,b,f,now,v){
 const wi=worldIdx(wave),r=f.hp/f.max,rage=r<.4,L=lookAt(b.position.x,b.position.y-12),br=Math.sin(now/260)*2;
 g.lineJoin=g.lineCap='round';g.strokeStyle=INK;
 for(const s of [-1,1]){                                                    /* noodle arms */
  const wv=Math.sin(now/(rage?110:240)+s)*9;g.lineWidth=11;g.beginPath();g.moveTo(s*58,8);g.quadraticCurveTo(s*82,16+wv,s*78,36+wv);g.stroke();g.strokeStyle=WD.boss;g.lineWidth=6;g.stroke();g.strokeStyle=INK;
  g.fillStyle=WD.boss;g.lineWidth=3;dot(g,s*78,40+wv,8);g.fill();g.stroke()}
 g.lineWidth=3.6;g.fillStyle=WD.boss;                                        /* headgear differs per world */
 g.beginPath();
 if(wi===0){for(const s of [-1,1]){g.moveTo(s*50,-30);g.quadraticCurveTo(s*60,-58,s*38,-62);g.quadraticCurveTo(s*42,-46,s*24,-38)}}
 else if(wi===1){for(const x of [-34,0,34]){g.moveTo(x-10,-34);g.quadraticCurveTo(x,-66-Math.sin(now/200+x)*5,x+10,-34)}}
 else if(wi===2){g.moveTo(-30,-36);g.lineTo(-24,-62);g.lineTo(-10,-46);g.lineTo(0,-68);g.lineTo(10,-46);g.lineTo(24,-62);g.lineTo(30,-36)}
 else if(wi===3){for(const x of [-40,-14,14,40]){g.moveTo(x-9,-34);g.lineTo(x,-58);g.lineTo(x+9,-34)}}
 else{for(const x of [-36,-12,12,36]){const h=20+Math.sin(now/90+x)*7;g.moveTo(x-12,-34);g.quadraticCurveTo(x-10,-46-h*.4,x+2,-46-h);g.quadraticCurveTo(x+4,-46,x+12,-34)}}
 g.fill();g.stroke();
 blob(g,BOSS_W,BOSS_H+br,900+v*13,1.6,3.6,34);g.fillStyle=f.fl>.3?'#fff':WD.boss;g.fill();
 g.save();g.clip();g.fillStyle='rgba(28,18,51,.14)';g.fillRect(-80,24,160,30);g.fillStyle='rgba(255,255,255,.4)';g.beginPath();g.ellipse(-24,-34,34,6,-.12,0,6.2832);g.fill();g.restore();
 blob(g,BOSS_W,BOSS_H+br,900+v*13,1.6,3.6,34);g.lineWidth=4;g.stroke();
 const bl=(now%3700)<140?.05:rage?.72:.95;
 eye(g,0,-12,23,L.x,L.y,f.fl>.3?.35:bl,feverT>0?cHue%360:undefined,.46);
 g.lineWidth=6;g.beginPath();const bw=rage?9:3;g.moveTo(-26,-37-bw*.3);g.quadraticCurveTo(-8,-34+bw,0,-32+bw);g.quadraticCurveTo(8,-34+bw,26,-37-bw*.3);g.stroke();
 const n=Math.ceil(r*8),op=6+Math.abs(Math.sin(now/(rage?90:300)))*5;        /* mouth */
 g.fillStyle=INK;g.beginPath();g.moveTo(-42,17);g.quadraticCurveTo(0,13,42,17);g.quadraticCurveTo(40,28+op,0,30+op);g.quadraticCurveTo(-40,28+op,-42,17);g.fill();
 g.fillStyle='#fff';for(let i=0;i<8;i++){if(i>=n)break;const x=-34+i*9.7;g.beginPath();g.moveTo(x-4,16.4);g.lineTo(x+4,16.4);g.lineTo(x+(i%2?1.6:-1),24.5);g.closePath();g.fill()}
}

/* ---------- static background: frame, field and tone-on-tone doodles ---------- */
const bgc=document.createElement('canvas');
function doodle(g,k,s,r){
 g.beginPath();
 if(k===0){for(let i=0;i<=16;i++){const a=i/16*6.2832,q=s*(i%2?.78:1);i?g.lineTo(Math.cos(a)*q,Math.sin(a)*q):g.moveTo(q,0)}g.closePath();g.moveTo(s*.32,0);g.arc(0,0,s*.32,0,6.2832)}
 else if(k===1){for(let i=0;i<7;i++){const x=(i%2?1:-1)*s*.5,y=-s+i*s*.33;i?g.lineTo(x,y):g.moveTo(x,y)}}
 else if(k===2){g.ellipse(0,0,s,s*.62,0,0,6.2832);g.moveTo(s*.34,0);g.arc(0,0,s*.34,0,6.2832)}
 else if(k===3){g.moveTo(0,-s);g.quadraticCurveTo(s*.9,s*.2,0,s*.7);g.quadraticCurveTo(-s*.9,s*.2,0,-s)}
 else{g.moveTo(-s,0);g.bezierCurveTo(-s*.5,-s,0,s,s*.3,0);g.bezierCurveTo(s*.5,-s*.6,s*.8,-s*.3,s,0)}
 g.stroke();
}
function drawBg(){
 if(bgc.width!==cv.width||bgc.height!==cv.height){bgc.width=cv.width;bgc.height=cv.height}
 const g=bgc.getContext('2d'),r=seeded(worldIdx(wave)*97+11);g.setTransform(1,0,0,1,0,0);g.lineJoin=g.lineCap='round';
 g.fillStyle=WD.frame;g.fillRect(0,0,bgc.width,bgc.height);
 g.setTransform(dpr,0,0,dpr,0,0);g.strokeStyle=WD.deep;g.lineWidth=4;
 for(let i=0;i<26;i++){g.save();g.translate(r()*cw,r()*ch);g.rotate(r()*6);doodle(g,i%5,9+r()*9,r);g.restore()}
 g.setTransform(dpr*sc,0,0,dpr*sc,dpr*ox,dpr*oy);
 g.fillStyle=WD.field;g.fillRect(0,0,W,H+M+30);
 g.save();g.beginPath();g.rect(0,0,W,H+M+30);g.clip();g.strokeStyle=WD.pat;g.lineWidth=7;
 for(let y=0;y<6;y++)for(let x=0;x<4;x++){g.save();g.translate((x+.5+(y%2?.3:-.1))*W/3.6+(r()-.5)*24,(y+.5)*H/5.6+(r()-.5)*24);g.rotate((r()-.5)*1.4);doodle(g,(x+y*2)%5,24+r()*13,r);g.restore()}
 g.restore();buildSprites(dpr*sc);
}
/* jelly walls: a hit makes the wall bulge outwards and wobble back */
const WB=Array.from({length:8},()=>({s:0,p:0,a:0,v:0}));
function wallHit(s,p,a){let o=WB[0];for(const q of WB)if(Math.abs(q.a)+Math.abs(q.v)<Math.abs(o.a)+Math.abs(o.v))o=q;o.s=s;o.p=p;o.a=0;o.v=a}
function wallStep(){for(const o of WB){if(!o.a&&!o.v)continue;o.v+=-.22*o.a-.16*o.v;o.a+=o.v;if(Math.abs(o.a)<.05&&Math.abs(o.v)<.05)o.a=o.v=0}}
const bulge=(s,p)=>{let d=0;for(const o of WB)if(o.a&&o.s===s){const q=(p-o.p)/34;d+=o.a*Math.exp(-q*q)}return d};
function drawWalls(g,v){
 const n=calm()?0:.7,j=i=>Math.sin(i*2.3+v*2.1)*n,B=H+12;
 g.beginPath();g.moveTo(j(1)-bulge(0,B),B);
 for(let y=B-16,i=0;y>8;y-=16,i++)g.lineTo(j(i)-bulge(0,y),y);
 g.quadraticCurveTo(-bulge(0,0),-bulge(1,0),10,j(3)-bulge(1,10));
 for(let x=24,i=5;x<W-12;x+=16,i++)g.lineTo(x,j(i)-bulge(1,x));
 g.quadraticCurveTo(W+bulge(2,0),-bulge(1,W),W+j(2)+bulge(2,10),10);
 for(let y=24,i=9;y<=B;y+=16,i++)g.lineTo(W+j(i)+bulge(2,y),y);
 g.strokeStyle=INK;g.lineWidth=5;g.lineJoin='round';g.stroke();
}
/* fill for the part of a bulge that sits outside the field rectangle */
function fillBulges(g){
 g.fillStyle=WD.field;for(const o of WB){if(o.a<=.3)continue;g.beginPath();
  for(let q=-80;q<=80;q+=10){const d=bulge(o.s,o.p+q),x=o.s===0?-d:o.s===2?W+d:o.p+q,y=o.s===1?-d:o.p+q;q===-80?g.moveTo(x,y):g.lineTo(x,y)}g.closePath();g.fill()}
}
/* eyelids: 0 open, 1 shut. Drawn over the whole canvas in CSS pixels */
function drawLids(g,t,now){
 if(t<=.002)return;
 const e=t*t*(3-2*t),yT=-50+(ch*.54+50)*e,yB=ch+50-(ch*.46+68)*e,bow=70*(1-e)+14;
 g.fillStyle=WD.deep;g.strokeStyle=INK;g.lineWidth=5;g.lineCap='round';
 g.beginPath();g.moveTo(-10,ch+20);g.lineTo(-10,yB+bow*.3);g.quadraticCurveTo(cw/2,yB-bow*.2+20*e,cw+10,yB+bow*.3);g.lineTo(cw+10,ch+20);g.closePath();g.fill();g.stroke();
 g.fillStyle=WD.frame;g.beginPath();g.moveTo(-10,-20);g.lineTo(-10,yT-bow*.5);g.quadraticCurveTo(cw/2,yT+bow,cw+10,yT-bow*.5);g.lineTo(cw+10,-20);g.closePath();g.fill();g.stroke();
 g.lineWidth=5;g.beginPath();for(let i=0;i<9;i++){const u=(i+.5)/9,x=u*cw,y=yT-bow*.5+1.5*bow*2*u*(1-u),a=1.57+(u-.5)*-1.5;g.moveTo(x,y);g.quadraticCurveTo(x+Math.cos(a)*12,y+Math.sin(a)*16,x+Math.cos(a+.3*(u-.5))*26,y+Math.sin(a)*26)}g.stroke();
}
function inkText(g,t,x,y,size,fill,lw=size*.26){g.font='700 '+size+'px '+FONT;g.lineJoin='round';g.strokeStyle=INK;g.lineWidth=lw;g.strokeText(t,x,y);g.fillStyle=fill;g.fillText(t,x,y)}
