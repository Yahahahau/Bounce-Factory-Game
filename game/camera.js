"use strict";
/* ---------- Camera. Later waves are towers taller than the screen: the view follows the ball, glides back to the launcher when you aim,
   and the launcher rides up as the bottom rows are cleared, so there is never a long empty stretch to cross ---------- */
const PAD=24;                                                  /* CSS pixels above the tray, home of the fever meter */
let cam=0,camV=0,VH=560,focus=null,focusLock=0,pan=null;
const camLow=()=>H+20-VH,camTop=()=>Math.min(-5,camLow());      /* launcher in view / ceiling in view */
const VY=f=>cam+VH*f,sees=(y,m=50)=>y>cam-m&&y<cam+VH+m;
const clampCam=c=>Math.max(camTop(),Math.min(camLow(),c));
/* the field is always this wide; phones get 6 columns, tablets up to 10, so tiles stay big and nothing is ever tiny */
const colsFit=()=>cw>=600&&ch>2?Math.max(6,Math.min(10,Math.floor((cw/ch*560-24)/56))):6;
function camHome(){cam=camLow();camV=0;focus=null}
/* a new tower is shown from the top down before the first shot */
function startPan(){const d=camLow()-camTop();if(d<90||calm()){camHome();pan=null;return}cam=camTop();camV=0;focus=null;pan={t:0,d:Math.min(2300,650+d*.85)}}
function skipPan(){if(pan)pan=null}
function pickFocus(){
 if(!balls.length){focus=null;return}
 let top=balls[0];for(const b of balls)if(b.position.y<top.position.y)top=b;
 if(!focus||!balls.includes(focus))focus=top;else if(simT>focusLock&&top.position.y<focus.position.y-230)focus=top;
}
function camStep(dt){
 if(pan){if(phase==='open'||phase==='play'){pan.t+=dt;const p=Math.min(1,pan.t/pan.d),e=p<.5?4*p*p*p:1-Math.pow(-2*p+2,3)/2;cam=camTop()+(camLow()-camTop())*e;camV=0;if(p>=1)pan=null}return}
 let goal=camLow(),T=.2;
 if(phase==='play'&&!dragging&&balls.length){pickFocus();
  /* the ball may roam the middle of the view; the camera only moves when it leaves that band */
  const y=focus.position.y+focus.velocity.y*5,a=cam+VH*.36,b=cam+VH*.62;goal=y<a?y-VH*.36:y>b?y-VH*.62:cam;T=.17}
 else if(dragging)T=.1;
 else if(phase==='clear')goal=cam;
 goal=clampCam(goal);
 /* critically damped spring: starts soft, never overshoots */
 const s=Math.min(.05,dt/1000)*Math.max(.35,tScale),w=2/T,x=w*s,k=1/(1+x+.48*x*x+.235*x*x*x),d=cam-goal,t=(camV+w*d)*s;camV=(camV-w*t)*k;cam=goal+(d+t)*k;
 const c=clampCam(cam);if(c!==cam){cam=c;camV=0}
}
/* the launcher climbs towards the lowest tile that still has to go */
let floorN=0,floorGoal=0;
function floorStep(k){
 if(phase!=='play')return;
 if(--floorN<=0){floorN=6;let low=-1e9;for(const b of blocks)if(b.bf.t!=='u'&&!b.bf.dead&&b.position.y>low)low=b.position.y;floorGoal=Math.max(VH-14,low+262);
  for(let i=blocks.length-1;i>=0;i--){const b=blocks[i];if(b.bf.t==='u'&&b.position.y>floorGoal-170){blocks.splice(i,1);if(sees(b.position.y)){shatter(b);smoke(b.position.x,b.position.y,4,14,TILE.u)}}}}
 if(H>floorGoal+.5){H=Math.max(floorGoal,H-3.4*k);LY=H-26}
}
/* strip on the right edge: the whole tower, what you can see of it, and where the balls are */
function drawMap(g){
 if(H<VH+70)return;const w=7,x=W-9,y0=cam+16/sc,h=Math.min(VH*.62,420),k=h/H,ink=floodK>.5?'#ffffff':WD.ink;
 g.fillStyle=mix(ink,.12);rr(g,x,y0,w,h,3.5);g.fill();
 for(const b of blocks){const f=b.bf;g.fillStyle=f.t==='B'?HOT:floodK>.5?'#ffffff':MATS[f.t].c;const bw=f.t==='B'?w:w/Math.max(6,cols_);g.fillRect(f.t==='B'?x:x+(b.position.x-12)/(W-24)*(w-1.2),y0+b.position.y*k-1,bw,Math.max(1.3,24*k))}
 g.strokeStyle=ink;g.lineWidth=1.5;rr(g,x-2,y0+Math.max(0,cam)*k,w+4,Math.min(h,VH*k),4);g.stroke();
 for(const b of balls){g.fillStyle='#fff';dot(g,x+w/2,y0+Math.max(0,Math.min(H,b.position.y))*k,3.6);g.fill();g.fillStyle=HOT;dot(g,x+w/2,y0+Math.max(0,Math.min(H,b.position.y))*k,2.5);g.fill()}
}
