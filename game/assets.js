"use strict";
/* Every file the game loads, in one place. Paths are relative to index.html, so the game works at a domain root or in a sub-folder. */
const ASSET_PATHS={
 audio:{bgm:'audio/bgm.mp3',shot:'audio/shot.mp3',brk:'audio/break.mp3',buy:'audio/buy.mp3',click:'audio/click.mp3',hit:'audio/hit.mp3',voice:'audio/voice.mp3'},
 sprites:{
  impact:{png:'sprites/impact.png',xml:'sprites/impact.xml'},
  coinFace:'sprites/coin-face.png',                             /* cut from the front frame of the original coin sheet */
  bobai:{png:'sprites/bobai.png',xml:'sprites/bobai.xml'}}
};
const Assets=(()=>{
 /* Browsers block fetch() on file://, so double-clicking index.html reads the same files from assets/local-preview.js instead.
    On a web server that file is never requested. Rebuild it with tools/build-local-preview.py after changing audio or XML. */
 const local=location.protocol==='file:'?new Promise((ok,no)=>{
  const s=document.createElement('script');s.src='assets/local-preview.js';s.onload=()=>ok(window.LOCAL_PREVIEW);s.onerror=no;document.head.appendChild(s)}):null;
 async function bytes(path){
  if(local){const b=atob((await local)[path]),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return u.buffer}
  const r=await fetch(path);if(!r.ok)throw new Error(path+' '+r.status);return r.arrayBuffer();
 }
 const text=async path=>new TextDecoder().decode(await bytes(path));
 const image=async src=>{if(local){try{src=URL.createObjectURL(new Blob([await bytes(src)]))}catch(e){}}return img(src)};      /* a data copy, so WebGL may read it on file:// */
 const img=src=>new Promise((ok,no)=>{const im=new Image();im.onload=()=>ok(im);im.onerror=no;im.src=src});
 const sheet=p=>Promise.all([text(p.xml),img(p.png)]);          /* sprite sheet: atlas XML + PNG, downloaded together */
 return{bytes,text,sheet,image};
})();
