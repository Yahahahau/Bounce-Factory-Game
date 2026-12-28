"use strict";
/* ---------- Audio (files in /audio) ---------- */
/* sound files are fetched once at start, decoded once on the first user gesture; music streams from its own file */
const AU=(()=>{
 let ac=null,sfxG=null,bgm=null,audioUnlocked=false,gamePaused=false;const buf={},last={};
 const raw={};for(const k of ['shot','brk','buy','click','hit','voice'])raw[k]=Assets.bytes(ASSET_PATHS.audio[k]).catch(()=>null);
 function makeBgm(){bgm=new Audio();bgm.loop=true;bgm.preload='auto';bgm.volume=.3;bgm.src=ASSET_PATHS.audio.bgm}
 function prepare(){
  try{
   for(const k in raw)raw[k].then(bytes=>{
    if(!bytes)return;
    /* decodeAudioData has a callback form for older Safari; both paths are guarded */
    try{const p=ac.decodeAudioData(bytes,b=>{buf[k]=b},()=>{});if(p&&p.then)p.then(b=>{buf[k]=b}).catch(()=>{})}catch(e){}
   });
   makeBgm();
  }catch(e){}
 }
 /* called from every first user gesture; heavy work happens once (audioUnlocked) */
 function unlock(){
  try{
   if(!audioUnlocked){
    const AC=window.AudioContext||window.webkitAudioContext;if(!AC){audioUnlocked=true;prepareNoCtx();return}
    ac=new AC();sfxG=ac.createGain();sfxG.gain.value=.9;
    const lim=ac.createDynamicsCompressor();lim.threshold.value=-10;lim.ratio.value=6;sfxG.connect(lim);lim.connect(ac.destination);
    audioUnlocked=true;
    const r=ac.resume();if(r&&r.catch)r.catch(()=>{});
    prepare();syncMusic();
   }else{
    if(ac&&ac.state==='suspended'){const r=ac.resume();if(r&&r.catch)r.catch(()=>{})}
    if(bgm&&bgm.paused&&save.set.m&&!gamePaused)syncMusic();   /* retry after a blocked autoplay */
   }
  }catch(e){}
 }
 function prepareNoCtx(){try{makeBgm();syncMusic()}catch(e){}}
 function play(k,vol=1,rate=1,gap=0){
  try{
   if(!ac||!save.set.s||!buf[k])return;
   const t=performance.now();if(gap&&t-(last[k]||0)<gap)return;last[k]=t;
   const s=ac.createBufferSource(),g=ac.createGain();s.buffer=buf[k];s.playbackRate.value=rate*(.6+.4*tScale);g.gain.value=vol;s.connect(g);g.connect(sfxG);s.start();
  }catch(e){}
 }
 function deny(){
  try{
   if(!ac||!save.set.s)return;const o=ac.createOscillator(),g=ac.createGain(),n=ac.currentTime;
   o.type='square';o.frequency.setValueAtTime(150,n);o.frequency.setValueAtTime(110,n+.07);g.gain.setValueAtTime(.05,n);g.gain.exponentialRampToValueAtTime(.001,n+.16);o.connect(g);g.connect(sfxG);o.start(n);o.stop(n+.17);
  }catch(e){}
 }
 function syncMusic(){
  try{
   if(!bgm)return;
   if(save.set.m&&!gamePaused){const p=bgm.play();if(p&&p.catch)p.catch(()=>{})}else bgm.pause();
  }catch(e){}
 }
 /* talking voice: short slices cut from the supplied file (never regenerated); each slice has a soft attack/release */
 let vS=null,vG=null;
 function voice(start,len){
  try{
   if(!ac||!save.set.s||!buf.voice)return;voiceStop(.02);
   const s=ac.createBufferSource(),g=ac.createGain(),n=ac.currentTime,d=Math.min(len,.15);
   g.gain.setValueAtTime(0,n);g.gain.linearRampToValueAtTime(.85,n+.01);g.gain.setValueAtTime(.85,n+Math.max(.012,d-.035));g.gain.linearRampToValueAtTime(0,n+d);
   s.buffer=buf.voice;s.connect(g);g.connect(sfxG);s.start(n,start,d+.02);vS=s;vG=g;s.onended=()=>{if(vS===s){vS=null;vG=null}};
  }catch(e){}
 }
 function voiceStop(f){
  try{if(vS&&vG){const n=ac.currentTime,t=f||.04;vG.gain.cancelScheduledValues(n);vG.gain.setValueAtTime(vG.gain.value,n);vG.gain.linearRampToValueAtTime(0,n+t);vS.stop(n+t+.01);vS=null;vG=null}}catch(e){vS=null;vG=null}
 }
 return{unlock,play,voice,voiceStop,tick(){},deny,syncMusic,
  setPaused(v){gamePaused=v;try{if(bgm)bgm.volume=v?.12:.3}catch(e){}},
  toggle(k){save.set[k]=save.set[k]?0:1;persist();syncMusic()},
  hide(h){try{if(!bgm)return;if(h)bgm.pause();else syncMusic()}catch(e){}},
  loaded(){return{ctx:!!ac,unlocked:audioUnlocked,sfx:Object.keys(buf),bgm:!!bgm}}};
})();
for(const ev of ['pointerdown','touchstart','keydown'])addEventListener(ev,()=>AU.unlock(),{capture:true,passive:true});
