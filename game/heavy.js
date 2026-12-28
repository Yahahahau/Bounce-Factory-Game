"use strict";
/* ---------- Slow motion. One smooth curve drives the clock: time bends down with an ease-in, holds, then eases back in to full speed.
   Everything on screen is drawn between simulation steps, so it stays fluid at any speed and any refresh rate ---------- */
const SM={t:-1,s0:1,f:1,i:1,h:0,o:1,x:0,y:0,z:1};
let tScale=1,camK=0,FU=0,rk=1;                                 /* clock speed, camera zoom 0..1, distance back to the previous step 0..1, elapsed steps this frame */
/* f slowest speed, i ms to get there, h ms to stay, o ms to come back, x y z camera */
function setSlow(f,i,h,o,x,y,z){
 if(calm())return;const on=SM.t>=0;if(on&&f>tScale+.02&&SM.t<SM.i+SM.h)return;      /* a weaker moment never cuts a stronger one short */
 if(!on&&camK<.03){SM.x=x;SM.y=y}SM.tx=x;SM.ty=y;SM.tz=z;if(!on)SM.z=z;
 SM.s0=tScale;SM.f=f;SM.i=Math.max(1,i*Math.min(1,Math.max(.25,(tScale-f)/(1-f))));SM.h=h;SM.o=o;SM.t=0;freezeT=0;
}
function slowOff(){SM.t=-1;tScale=1;camK=0}
function clockStep(dt){
 if(SM.t>=0){
  SM.t+=dt;let t=SM.t;
  if(t<SM.i){t/=SM.i;tScale=SM.s0+(SM.f-SM.s0)*t*t}                                  /* ease-in: gentle at first, then it bites */
  else if((t-=SM.i)<SM.h)tScale=SM.f;
  else if((t-=SM.h)<SM.o){t=Math.pow(t/SM.o,1.7);tScale=SM.f+(1-SM.f)*t*t*(3-2*t)}    /* leaves the hold just as gently */
  else{SM.t=-1;tScale=1}
 }
 const goal=1-tScale,k=1-Math.exp(-dt/(goal>camK?110:190));camK+=(goal-camK)*k;if(SM.t<0&&camK<.002)camK=0;
 if(SM.tx!==undefined){const c=1-Math.exp(-dt/140);SM.x+=(SM.tx-SM.x)*c;SM.y+=(SM.ty-SM.y)*c;SM.z+=(SM.tz-SM.z)*c}
}
/* the last tile is about to go: slow down before the hit, so the hit itself lands at the slowest point */
let senseAt=-1e9;
function sense(){
 if(phase!=='play'||calm()||SM.t>=0||simT-senseAt<2200||!balls.length)return;
 const p1=dmg()*(feverT>0?2:1);let o=null;
 if(boss&&!boss.bf.dead)o=boss.bf.hp<=p1?boss:null;else if(alive===1)o=blocks.find(b=>!b.bf.dead&&b.bf.t!=='u'&&b.bf.hp<=p1);
 if(!o)return;
 for(const b of balls){if(b.bx.pull)continue;const h=Phys.sweep(b.position.x,b.position.y,b.velocity.x*15,b.velocity.y*15,R,W,blocks);
  if(h&&h.o===o&&h.t*15>4){senseAt=simT;setSlow(.16,h.t*15*STEP/.72,130,520,o.position.x,o.position.y,1.16);return}}
}
/* effects that follow each other in game time, so they stretch with slow motion */
const LATER=[];const later=(ms,f)=>LATER.push({t:ms,f});
function laterStep(){for(let i=LATER.length-1;i>=0;i--)if((LATER[i].t-=STEP)<=0){const f=LATER[i].f;LATER.splice(i,1);f()}}
function drawVignette(g){                                      /* edges sink while time is slow */
 if(camK<.02)return;const k=Math.min(1,camK),q=g.createRadialGradient(SM.x,SM.y,W*.28,SM.x,SM.y,VH*.95);q.addColorStop(0,'rgba(8,6,30,0)');q.addColorStop(1,'rgba(8,6,30,'+(.42*k).toFixed(3)+')');g.fillStyle=q;g.fillRect(0,cam-40,W,VH+80);
}

/* ---------- The combo number: a slab of metal. It falls, slams, squashes, cracks the tray, and topples when the combo dies ---------- */
const NUM={side:document.createElement('canvas'),fill:document.createElement('canvas'),key:'',w:0,h:0,k:1,v:0,t:1e9,air:false,amp:0,at:-1e9,cr:[],cl:0,gone:null,dep:0};
const FALL=150,NS=190;                                         /* ms in the air, type size */
function numBuild(v,hot,fl){
 const K=Math.min(2.4,dpr*sc),tier=v>=30?3:v>=20?2:v>=10?1:0,key=[v>=10,v,hot,fl,WD.main,K.toFixed(2)].join();if(NUM.key===key)return;NUM.key=key;
 const f=(v>=10?700:600)+' '+NS+'px '+FONT,c=NUM.fill.getContext('2d');c.font=f;const tw=c.measureText(String(v)).width,dep=7+Math.min(13,v*.45),w=tw+30,h=NS+dep+10,face=hot?HOT:Color.blend(WD.field,WD.main,.5);
 NUM.w=w;NUM.h=h;NUM.dep=dep;
 for(const [cv_,on] of [[NUM.side,false],[NUM.fill,true]]){
  cv_.width=Math.ceil(w*K);cv_.height=Math.ceil(h*K);const g=cv_.getContext('2d');g.setTransform(K,0,0,K,0,0);g.font=f;g.textAlign='center';g.textBaseline='middle';
  const cx=w/2,cy=NS/2+4,F=fl?'#ffffff':face,edge=fl?'#b3123f':drop(face,hot?.42:.3),dim=fl?'#ffb59c':Color.blend(WD.field,face,WD.dark?.42:.34);
  if(!on){g.fillStyle=edge;for(let i=dep;i>0;i-=Math.max(.5,1/K))g.fillText(v,cx,cy+i)}                 /* the thick side */
  g.fillStyle=on?F:dim;g.fillText(v,cx,cy);
  /* bevel: light from above, and forged scratches from combo 10 up */
  g.globalCompositeOperation='source-atop';
  if(on){const q=g.createLinearGradient(0,cy-NS*.36,0,cy+NS*.36);q.addColorStop(0,'rgba(255,255,255,.42)');q.addColorStop(.32,'rgba(255,255,255,0)');q.addColorStop(.7,'rgba(0,0,0,0)');q.addColorStop(1,'rgba(0,0,0,.2)');g.fillStyle=q;g.fillRect(0,0,w,h);
   if(tier&&!fl){g.strokeStyle='rgba(255,255,255,.3)';g.lineWidth=1.6;let s=v*97;const r=()=>(s=(s*9301+49297)%233280)/233280;for(let i=0;i<tier*7;i++){const x=r()*w,y=cy-NS*.36+r()*NS*.7,l=14+r()*34;g.beginPath();g.moveTo(x,y);g.lineTo(x+l,y-l*.35);g.stroke()}}}
  g.globalCompositeOperation='source-over';
 }
}
function numHit(v){                                            /* the combo went up */
 const since=NUM.t;NUM.v=v;if(v<2)return;NUM.gone=null;
 if(calm()){NUM.t=1e9;NUM.air=false;return}
 const ten=v%10===0;
 if(NUM.air)return;                                            /* already falling: it lands with the new value */
 if(since<240&&!ten){NUM.t=FALL;NUM.amp=.5;shk=Math.max(shk,.3);return}                 /* rapid hits hammer it in place */
 NUM.t=0;NUM.air=true;NUM.amp=ten?1.5:1;
}
function numLand(){
 const v=NUM.v,y=VY(.66)+NS*.36,ten=v%10===0,m=Math.min(1,v/25),hw=Math.min(NUM.w,W-50)/2,c=v>=10?HOT:WD.main,dust=WD.dark?'#8a78d8':lift(c,.55);NUM.air=false;
 shk=Math.max(shk,(ten?1.9:.45+m*.8));buzz(ten?[24,18,34]:7+m*9|0);AU.play('brk',.35+.4*m,.42,60);if(ten)AU.play('hit',1,.3);
 for(const s of [-1,1]){sparks(W/2+s*hw*.8,y,s>0?-.25:-2.9,.5,(ten?22:7)+8*m,3,7+7*m,c);smoke(W/2+s*hw*.6,y,(ten?7:3),16+10*m,dust)}
 shards(W/2,y,(ten?20:4)+8*m,5+4*m,c);ring(W/2,y-30,ten?230:90+50*m,c,ten?12:5);
 if(v>=5||ten){NUM.cl=1;NUM.cr=[];const n=ten?15:6+m*6|0;for(let i=0;i<n;i++){let a=i/n*6.283+rnd(-.2,.2),x=Math.cos(a)*hw*.75,yy=Math.sin(a)*52,L=rnd(26,60)*(ten?1.9:.8+m*.6);const p=[[x,yy]];for(let q=0;q<4;q++){a+=rnd(-.5,.5);x+=Math.cos(a)*L/4;yy+=Math.sin(a)*L/4;p.push([x,yy])}NUM.cr.push(p)}}
 if(ten&&v>=10){flash(c,.22);rays(W/2,VY(.66),260,18,c);if(v>=20&&v<=60)setSlow(.3,40,70,420,W/2,VY(.6),1.07)}
}
function numStep(dt){                                          /* dt already bent by slow motion, but never slower than a third */
 if(NUM.t<1e8)NUM.t+=dt;if(NUM.air&&NUM.t>=FALL)numLand();if(NUM.cl>0)NUM.cl-=dt/900;
 if(!combo&&NUM.v>1&&!NUM.gone&&NUM.key&&!calm()){NUM.gone={t:0,d:Math.random()<.5?-1:1};NUM.v=0;NUM.air=false;NUM.t=1e9}
 if(NUM.gone&&(NUM.gone.t+=dt)>900)NUM.gone=null;
}
function numReset(){NUM.v=0;NUM.gone=null;NUM.cl=0;NUM.t=1e9;NUM.air=false;LATER.length=0}
function drawNumber(g,hotT){
 const x=W/2,y=VY(.66);
 if(NUM.cl>0&&NUM.cr.length){g.save();g.translate(x,y);g.strokeStyle=hotT?'rgba(255,255,255,.75)':mix(WD.ink,.5);g.lineCap=g.lineJoin='round';g.globalAlpha=Math.min(1,NUM.cl*1.6);for(const p of NUM.cr){for(let i=1;i<p.length;i++){g.lineWidth=3.4*(1-i/p.length)+.5;g.beginPath();g.moveTo(p[i-1][0],p[i-1][1]);g.lineTo(p[i][0],p[i][1]);g.stroke()}}g.restore()}
 const G=NUM.gone;if(combo<2&&!G)return;if(!G)numBuild(combo,combo>=10,hotT);
 const w=NUM.w,h=NUM.h,fit=Math.min(1,(W-44)/w),foot=NS*.5+4+NS*.36+NUM.dep;                /* foot: where it stands */
 let s=1,qx=1,qy=1,dy=0,al=1,rot=0;
 if(G){const p=G.t/900,a=Math.min(1,G.t/420);rot=G.d*.42*a*a*a;const q=Math.max(0,G.t-330)/570;dy=q*q*380;al=p>.6?1-(p-.6)/.4:1}   /* loses its balance, then drops */
 else if(NUM.air){const p=NUM.t/FALL,e=p*p*p;s=1+1.25*NUM.amp*(1-e);dy=-46*(1-e);al=Math.min(1,.25+p*1.5);rot=(1-e)*.09*(combo%2?1:-1)}
 else if(NUM.t<700){const u=NUM.t-FALL,q=NUM.amp*Math.exp(-u/95)*Math.cos(u/34);qy=1-.3*q;qx=1+.17*q}
 g.save();g.globalAlpha=al;g.translate(x,y-NS*.5-4+foot*1+dy);if(G)g.translate(G.d*w*fit*.42,0);g.rotate(rot);if(G)g.translate(-G.d*w*fit*.42,0);g.scale(s*fit*qx,s*fit*qy);
 if(NUM.air&&!G){g.globalAlpha=al*.5;g.fillStyle=mix(WD.ink,.22);g.beginPath();g.ellipse(0,-dy/(s*fit),w*.46,10,0,0,6.2832);g.fill();g.globalAlpha=al}
 g.drawImage(NUM.side,-w/2,-foot,w,h);
 const q=G?0:Math.max(0,Math.min(1,comboT/comboLen())),top=NS*.5+4-NS*.38,bot=NS*.5+4+NS*.38,cy=bot-(bot-top)*q;   /* the colour drains with the timer */
 if(q>0){g.beginPath();g.rect(-w/2,-foot+cy,w,h);g.clip();g.drawImage(NUM.fill,-w/2,-foot,w,h)}
 g.restore();
}

/* ---------- Numbers that burst out of tiles: stamped on with an ease-in, a dead stop, then gravity takes them ---------- */
function popStep(){for(const o of TX){if(o.l<=0)continue;const e=(1-o.l)/o.d;if(o.big&&!o.hit&&e>=7){o.hit=1;shk=Math.max(shk,1.1);ring(o.x,o.y,o.z*3.4,o.c||HOT,8);sparks(o.x,o.y,0,3.15,26,4,12,o.c||HOT);for(const s of [-1,1])smoke(o.x+s*o.z*1.4,o.y+o.z*.4,3,16,lift(o.c||HOT,.5));buzz(14)}}}
function drawPops(g){
 for(const o of TX){
  if(o.l<=0)continue;const e=Math.max(0,(1-o.l)/o.d),n=1/o.d,T=o.big?7:4.5;let s=1,qx=1,qy=1,dy=0,al=1,rot=o.r;
  if(e<T){const p=e/T,k=p*p*p;s=1+(o.big?2.1:1.15)*(1-k);al=Math.min(1,p*2.4);rot=o.r*(1+4*(1-k))}
  else if(e<T+16){const u=e-T,q=Math.exp(-u/4.2)*Math.cos(u/1.7);qy=1-.34*q;qx=1+.2*q}
  const f=n-e;if(f<13){const q=1-f/13;dy=q*q*(o.big?70:34);al=Math.min(al,1-q*q);rot+=o.r*q*3}
  let z=o.z;g.save();g.font='700 '+z+'px '+FONT;let w=g.measureText(o.t).width;if(w>W-30){z*=(W-30)/w;w=W-30;g.font='700 '+z+'px '+FONT}
  g.globalAlpha=Math.max(0,al);g.translate(Math.max(w/2+12,Math.min(W-w/2-12,o.x)),o.y+dy);g.rotate(calm()?0:rot);if(!calm())g.scale(s*qx,s*qy);
  const face=o.c||WD.ink,rim=WD.dark?drop(WD.field,.35):'#ffffff',dep=Math.max(1.6,z*.11),white=face.toLowerCase()==='#ffffff';
  g.lineJoin='round';g.strokeStyle=rim;g.lineWidth=z*.3;g.strokeText(o.t,0,dep*.6);
  g.fillStyle=white?'#5b52a0':drop(face,.45);for(let i=dep;i>.4;i-=.8)g.fillText(o.t,0,i);g.fillStyle=face;g.fillText(o.t,0,0);g.restore();
 }
}
