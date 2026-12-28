"use strict";
/* ---------- Impact effects: PNG sprite sheet + XML atlas, 24 FPS, oriented by collision normal ---------- */
const IMPACT_FPS=24;                       /* playback rate of the artwork */
const IMPACT_SPRITE_ROTATION_OFFSET=Math.PI/2; /* artwork points UP (-y); rotation = atan2(normal) + offset */
const IMPACT_POSITION_OFFSET=2;            /* world px pushed out along the normal, keeps the sprite off the surface */
const IMPACT_SCALE=0.024;                  /* world px per artwork px (fixed: not tied to wave / block / area size) */
const IMPACT_ANCHOR={x:.5,y:.77};          /* contact point inside the artwork's virtual frame (fraction of frameWidth/Height) */
const MAX_ACTIVE_IMPACTS=24, IMPACT_COOLDOWN_MS=60;
let simT=0;const springing=[];   /* blocks currently simulating an impact spring */
const ImpactManager=(()=>{
 const pool=Array.from({length:MAX_ACTIVE_IMPACTS},()=>({on:false,x:0,y:0,rot:0,age:0}));
 let img=null,frames=[],ratio=1,ready=false;
 /* parsed once at start: name/x/y/width/height (+ frameX/Y/Width/Height) come straight from the XML, no hard-coded sizes */
 function parseAtlas(xmlText,image){
  const doc=new DOMParser().parseFromString(xmlText,'text/xml'),ta=doc.querySelector('TextureAtlas');if(!ta)return false;
  const aw=+ta.getAttribute('width')||image.naturalWidth;ratio=image.naturalWidth/aw;  /* PNG may be stored at reduced resolution */
  const list=[...doc.querySelectorAll('SubTexture')].map(e=>{const g=n=>+e.getAttribute(n)||0,w=g('width'),h=g('height');
   return{name:e.getAttribute('name')||'',x:g('x'),y:g('y'),w,h,fx:g('frameX'),fy:g('frameY'),fw:g('frameWidth')||w,fh:g('frameHeight')||h}});
  list.sort((a,b)=>a.name.localeCompare(b.name,undefined,{numeric:true}));
  frames=list;return frames.length>0;
 }
 /* greyscale copy made with blending only, so it also works from file:// where pixels cannot be read */
 function mono(im){const c=document.createElement('canvas');c.width=im.naturalWidth;c.height=im.naturalHeight;const g=c.getContext('2d');g.drawImage(im,0,0);g.globalCompositeOperation='saturation';g.fillStyle='#808080';g.fillRect(0,0,c.width,c.height);g.globalCompositeOperation='destination-in';g.drawImage(im,0,0);return c}
 function load(){
  try{
   const P=ASSET_PATHS.sprites.impact;
   Assets.sheet(P).then(([xml,im])=>{if(parseAtlas(xml,im)){img=mono(im);ready=true}}).catch(()=>{});
  }catch(e){}
 }
 /* surface normal always points from the obstacle towards the ball */
 function fromPair(pair,other,ball){
  if(!ready)return;
  const t=simT;if(other._imT!==undefined&&t-other._imT<IMPACT_COOLDOWN_MS)return;other._imT=t;   /* per-collider cooldown (de-dupes one contact) */
  const c=pair.collision;if(!c||!c.normal)return;
  let nx=c.normal.x,ny=c.normal.y;const l=Math.hypot(nx,ny)||1;nx/=l;ny/=l;
  if(nx*(ball.position.x-other.position.x)+ny*(ball.position.y-other.position.y)<0){nx=-nx;ny=-ny}
  /* contact point: engine support point if sane, otherwise ball centre - normal * radius */
  let px=ball.position.x-nx*R,py=ball.position.y-ny*R;const sp=c.supports;
  if(sp&&sp.length){let sx=0,sy=0,n=0;for(const v of sp){if(v){sx+=v.x;sy+=v.y;n++}}
   if(n){sx/=n;sy/=n;if(Math.hypot(sx-px,sy-py)<R*1.5){px=sx;py=sy}}}
  spawn(px+nx*IMPACT_POSITION_OFFSET,py+ny*IMPACT_POSITION_OFFSET,Math.atan2(ny,nx)+IMPACT_SPRITE_ROTATION_OFFSET);
 }
 function spawn(x,y,rot){
  if(!ready)return;
  for(const o of pool){if(o.on)continue;o.on=true;o.x=x;o.y=y;o.rot=rot;o.age=0;return o}
  return null;                                 /* at MAX_ACTIVE_IMPACTS: skip rather than allocate */
 }
 /* animation clock is real elapsed time: frame = floor(age * 24 / 1000), independent of render FPS */
 function update(dt){
  for(const o of pool){if(!o.on)continue;o.age+=dt;if(Math.floor(o.age*IMPACT_FPS/1000)>=frames.length)o.on=false}   /* removeFinishedImpacts */
 }
 function getFrame(age){return frames[Math.floor(age*IMPACT_FPS/1000)]}
 function render(ctx){
  if(!ready)return;
  for(const o of pool){
   if(!o.on)continue;const f=getFrame(o.age);if(!f||f.w<=1||f.h<=1)continue;
   const S=IMPACT_SCALE;
   ctx.save();ctx.translate(o.x,o.y);ctx.rotate(o.rot);
   ctx.drawImage(img,f.x*ratio,f.y*ratio,f.w*ratio,f.h*ratio,(-f.fx-IMPACT_ANCHOR.x*f.fw)*S,(-f.fy-IMPACT_ANCHOR.y*f.fh)*S,f.w*S,f.h*S);
   ctx.restore();
  }
 }
 function clear(){for(const o of pool)o.on=false}
 return{load,parseAtlas,fromPair,spawn,update,render,clear,getFrame,get ready(){return ready},get frameCount(){return frames.length},active(){return pool.filter(o=>o.on).length}};
})();
ImpactManager.load();
