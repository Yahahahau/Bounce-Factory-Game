"use strict";
const {Engine,Bodies,Body,Composite,Events}=Matter;
let W=360,H=600,LX=180,LY=572;const R=9,N=7,STEP=1000/60;
const $=s=>document.querySelector(s);
const cv=$('#cv'),ctx=cv.getContext('2d');

/* ---------- Save ---------- */
let save={coins:0,lv:{p:0,s:0,b:0,c:0},st:{runs:0,broken:0,combo:0,wave:1},set:{m:1,s:1}};
try{const d=JSON.parse(localStorage.getItem('bf1'));if(d){save.coins=d.coins||0;Object.assign(save.lv,d.lv);Object.assign(save.st,d.st);Object.assign(save.set,d.set)}}catch(e){}
const persist=()=>{try{localStorage.setItem('bf1',JSON.stringify(save))}catch(e){}};
addEventListener('visibilitychange',()=>{if(document.hidden){persist();setPause(true);AU.hide(true)}else AU.hide(false)});
