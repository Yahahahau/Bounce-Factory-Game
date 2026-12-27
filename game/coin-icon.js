"use strict";
/* ---------- HUD coin icon: PNG sprite sheet + XML atlas, time-based spin with idle holds (HUD only) ---------- */
const CoinIcon=(()=>{
 const ICON_CSS=20;                         /* matches the old CSS coin so the money slot keeps its size */
 let img=null,frames=[],ratio=1,ready=false,cv=null,cx=null,box=null,scale=1,st='hold',tStart=0,tDur=0,turns=1,last=-1;
 function parse(xml,image){
  const doc=new DOMParser().parseFromString(xml,'text/xml'),ta=doc.querySelector('TextureAtlas');if(!ta)return false;
  ratio=image.naturalWidth/(+ta.getAttribute('width')||image.naturalWidth);
  frames=[...doc.querySelectorAll('SubTexture')].map(e=>{const g=n=>+e.getAttribute(n)||0;return{name:e.getAttribute('name')||'',x:g('x'),y:g('y'),w:g('width'),h:g('height'),fx:g('frameX'),fy:g('frameY')}})
   .sort((a,b)=>a.name.localeCompare(b.name,undefined,{numeric:true}));
  if(!frames.length)return false;
  /* union of all trimmed frames, in frame space, so the coin face fills the icon box without hard-coded sizes */
  let l=1e9,t=1e9,r=-1e9,bt=-1e9;
  for(const f of frames){l=Math.min(l,-f.fx);t=Math.min(t,-f.fy);r=Math.max(r,-f.fx+f.w);bt=Math.max(bt,-f.fy+f.h)}
  box={l,t,w:r-l,h:bt-t};return true;
 }
 function size(){
  const d=Math.min(window.devicePixelRatio||1,3),px=Math.round(ICON_CSS*d);
  if(cv.width!==px){cv.width=px;cv.height=px}
  scale=px/Math.max(box.w,box.h);last=-1;
 }
 function draw(i){
  const f=frames[i];cx.clearRect(0,0,cv.width,cv.height);
  const ox=(cv.width-box.w*scale)/2,oy=(cv.height-box.h*scale)/2;
  cx.drawImage(img,f.x*ratio,f.y*ratio,f.w*ratio,f.h*ratio,ox+(-f.fx-box.l)*scale,oy+(-f.fy-box.t)*scale,f.w*scale,f.h*scale);
 }
 const hold=now=>{st='hold';tStart=now;tDur=1200+Math.random()*1400};            /* rest on the front-facing frame */
 function spin(now){
  st='spin';tStart=now;const r=Math.random();
  if(r<.12){turns=2;tDur=1250+Math.random()*250}                                /* occasional double turn */
  else if(r<.37){turns=1;tDur=620+Math.random()*130}                            /* occasional quick turn */
  else{turns=1;tDur=1000+Math.random()*200}                                     /* normal turn */
 }
 const ease=p=>(1-Math.cos(Math.PI*p))/2;                                         /* ease in-out: soft start and landing */
 function tick(now){
  if(!ready)return;const n=frames.length,el=now-tStart;let idx=0;
  if(st==='hold'){if(el>=tDur)spin(now)}
  else{const p=Math.min(1,el/tDur),e=ease(p)*turns;idx=p>=1?n-1:Math.round((e%1)*(n-1));if(p>=1)hold(now)}
  if(idx!==last){draw(idx);last=idx}
 }
 function init(){
  try{
    cv=document.getElementById('coinIcon');cx=cv.getContext('2d');cx.imageSmoothingQuality='high';
   const P=ASSET_PATHS.sprites.coin;
   Assets.sheet(P).then(([xml,im])=>{if(parse(xml,im)){img=im;size();ready=true;document.getElementById('coinBox').classList.add('sprite');hold(performance.now());draw(0);last=0}}).catch(()=>{});
   addEventListener('resize',()=>{if(ready)size()});
  }catch(e){}
 }
 return{init,tick};
})();
CoinIcon.init();
