"use strict";
const {Engine,Bodies,Body,Composite,Events}=Matter;
let W=360,H=600,LX=180,LY=572;const R=9,N=7,STEP=1000/60;
const $=s=>document.querySelector(s);
const cv=$('#cv'),ctx=cv.getContext('2d');

/* ---------- Save (older saves load as they are; new fields get defaults) ---------- */
let save={coins:0,lv:{p:0,s:0,b:0,c:0,n:0,x:0},st:{runs:0,broken:0,combo:0,wave:1,boss:0,fever:0},set:{m:1,s:1,h:1},skin:'gold',own:['gold'],goals:[],tier:{},tut:0};
try{const d=JSON.parse(localStorage.getItem('bf1'));if(d){
 save.coins=d.coins||0;for(const k of ['lv','st','set','tier'])Object.assign(save[k],d[k]);
 for(const k of ['skin','own','goals','tut'])if(d[k]!==undefined)save[k]=d[k]}}catch(e){}
const persist=()=>{try{localStorage.setItem('bf1',JSON.stringify(save))}catch(e){}};
addEventListener('visibilitychange',()=>{if(document.hidden){persist();if(started&&!paused)setPause(true);AU.hide(true)}else AU.hide(false)});

/* ---------- Game text. Shares the language chosen in BOBAI's settings or the pause menu (English by default) ---------- */
const TXT={
 en:{launch:'Launch',auto:'Auto',goals:'Goals',skins:'Skins',pause:'Pause',paused:'Paused',resume:'Resume',restart:'Restart wave',sure:'Tap again to restart',music:'Music',sound:'Sound',haptic:'Vibration',language:'Language',on:'On',off:'Off',close:'Close',
  tap:'Tap to start',hintAim:'Drag to aim, let go to shoot',hintPoke:'Tap anywhere to pull the ball',
  wave:'Wave {n}',clear:'Wave {n} clear',boss:'Boss',bossUp:'{name} is here',bossDown:'{name} is down',fever:'Fever',rainbow:'Combo 10',max:'Max',lv:'Lv {n}',crit:'Crit',costs:'{name}, level {n}, costs {c}',
  up_p:'Power',up_s:'Speed',up_b:'Bounce',up_c:'Coins',up_n:'Balls',up_x:'Crit',
  g_break:'Break {n} blocks',g_combo:'Reach combo x{n}',g_poke:'Pull the ball {n} times',g_wave:'Clear {n} waves',g_boss:'Knock out a boss',g_fever:'Set off fever x{n}',g_coin:'Earn {n} coins',
  claim:'Claim {n}',reward:'Pays {n}',goalDone:'Goal done',wear:'Wear',wearing:'Wearing',buy:'Buy {n}',
  sk_gold:'Onyx',sk_egg:'Pearl',sk_eye:'Lens',sk_rice:'Half',sk_donut:'Ring',sk_melon:'Stripe',sk_moon:'Moon',sk_disco:'Facet',
  w0:'Porcelain',w1:'Fog',w2:'Graphite',w3:'Snow',w4:'Slate',b0:'Monolith',b1:'Overcast',b2:'Eclipse',b3:'Glacier',b4:'Bedrock'},
 th:{launch:'ยิง',auto:'ออโต้',goals:'ภารกิจ',skins:'สกิน',pause:'หยุด',paused:'พักก่อน',resume:'เล่นต่อ',restart:'เริ่ม Wave ใหม่',sure:'กดอีกครั้งเพื่อเริ่มใหม่',music:'เพลง',sound:'เสียง',haptic:'สั่น',language:'ภาษา',on:'เปิด',off:'ปิด',close:'ปิด',
  tap:'แตะเพื่อเริ่ม',hintAim:'ลากเพื่อเล็ง ปล่อยเพื่อยิง',hintPoke:'แตะตรงไหนก็ได้เพื่อดึงลูกบอล',
  wave:'Wave {n}',clear:'ผ่าน Wave {n}',boss:'บอส',bossUp:'{name} มาแล้ว',bossDown:'ล้ม{name}ได้แล้ว',fever:'Fever',rainbow:'คอมโบ 10',max:'เต็ม',lv:'Lv {n}',crit:'คริต',costs:'{name} เลเวล {n} ราคา {c}',
  up_p:'พลัง',up_s:'เร็ว',up_b:'เด้ง',up_c:'เหรียญ',up_n:'จำนวน',up_x:'คริต',
  g_break:'ทำลายบล็อก {n} ก้อน',g_combo:'ทำคอมโบ x{n}',g_poke:'ดึงลูกบอล {n} ครั้ง',g_wave:'ผ่าน {n} Wave',g_boss:'น็อกบอส {n} ตัว',g_fever:'เปิด Fever {n} ครั้ง',g_coin:'หาเหรียญ {n} เหรียญ',
  claim:'รับ {n}',reward:'ได้ {n}',goalDone:'ภารกิจสำเร็จ',wear:'ใส่',wearing:'ใส่อยู่',buy:'ซื้อ {n}',
  sk_gold:'นิล',sk_egg:'ไข่มุก',sk_eye:'เลนส์',sk_rice:'ครึ่ง',sk_donut:'วงแหวน',sk_melon:'ลายทาง',sk_moon:'จันทร์',sk_disco:'เหลี่ยม',
  w0:'พอร์ซเลน',w1:'หมอก',w2:'กราไฟต์',w3:'หิมะ',w4:'หินชนวน',b0:'โมโนลิธ',b1:'โอเวอร์แคสต์',b2:'อีคลิปส์',b3:'เกลเชียร์',b4:'เบดร็อก'}
};
const gt=(k,p)=>String((TXT[BobChat.lang]||TXT.en)[k]??TXT.en[k]??k).replace(/\{(\w+)\}/g,(m,x)=>p&&x in p?p[x]:m);
const calm=()=>BobChat.settings.motion;                 /* "Reduce motion": no shake, slow motion or sweeps */
const buzz=ms=>{if(save.set.h&&navigator.vibrate)try{navigator.vibrate(ms)}catch(e){}};
const fmt=n=>n>=1e9?(n/1e9).toFixed(2)+'B':n>=1e6?(n/1e6).toFixed(2)+'M':n>=1e4?(n/1e3).toFixed(1)+'K':String(Math.floor(n));
