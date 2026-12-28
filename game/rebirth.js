"use strict";
/* ---------- Rebirth: clear the target wave, start again from nothing, earn more forever and push every upgrade past its old limit ---------- */
const rbNeed=(r=save.rb)=>15+5*r;                              /* clear wave 15 first, then 20, 25, ... */
const rbMul=(r=save.rb)=>1+r;                                  /* all coins x2, x3, x4, ... */
const rbReady=()=>save.st.wave>rbNeed();
const capOf=(u,r=save.rb)=>u.cap+u.per*r;
function rebirth(){
 if(!rbReady())return false;
 save.rb++;save.st.top=Math.max(save.st.top||1,save.st.wave);save.coins=0;for(const k in save.lv)save.lv[k]=0;save.st.wave=1;save.tier={};save.goals=[];while(save.goals.length<3)save.goals.push(newGoal());
 wave=1;combo=comboT=best=fever=feverT=0;balls=[];births=[];booms.length=0;dead.length=0;lk=-1;reload=0;queued=false;slowOff();numReset();persist();badge();dirty=true;
 /* the tray goes up in light, the plates shut, and wave 1 is waiting behind them */
 for(let i=0;i<6;i++)ring(W/2,VY(.5),120+i*90,i%2?'#ffd23e':'#ffffff',14);rays(W/2,VY(.5),VH,26,'#ffd23e');sparks(W/2,VY(.5),0,3.15,150,6,24,'#ffc21a');sparks(W/2,VY(.5),0,3.15,70,4,16,'#ffffff');stars(W/2,VY(.5),30,150,'#ffffff');flash('#ffffff',.95);shk=2.6;buzz([40,40,40,40,160]);
 for(const b of blocks){if(sees(b.position.y)){shatter(b);bolt(W/2,VY(.5),b.position.x,b.position.y,'#ffc21a',3)}}blocks=[];boss=null;alive=0;
 for(let i=0;i<7;i++)setTimeout(()=>AU.play('buy',.7,.6+i*.16),i*80);AU.play('brk',1,.4);AU.play('shot',1,.5);
 phase='clear';phT=0;setSlow(.12,30,260,700,W/2,VY(.5),1.2);rbCard=true;return true;
}
let rbCard=false,rbSure=false;
/* the sheet: what is needed, what you get, what you lose */
function fillRebirth(body){
 const need=rbNeed(),at=Math.min(need,save.st.wave-1),ok=rbReady(),r=save.rb;
 const top=el('div','rb-top'),dial=el('div','rb-dial');dial.style.setProperty('--p',Math.max(.02,at/need));dial.append(el('b','',at+' / '+need),el('span','',gt('rb_cleared')));
 const tx=el('div','rb-tx');tx.append(el('b','',ok?gt('rb_ready'):gt('rb_goal',{n:need})),el('span','',gt('rb_count',{n:r})));top.append(dial,tx);
 const pay=el('div','rb-pay');pay.append(el('span','',gt('rb_coins')),el('i','','×'+rbMul()),el('b','','×'+rbMul(r+1)));
 const caps=el('div','rb-caps');caps.append(el('h3','',gt('rb_caps')));for(const u of UP){const d=el('div');d.append(el('span','',gt('up_'+u.k)),el('i','',String(capOf(u))),el('b','',String(capOf(u,r+1))));caps.append(d)}
 const b=el('button','pay gx-send rb-go'),px=el('span','tx');px.append(el('span','',ok?gt(rbSure?'rb_sure':'rb_do'):gt('rb_locked',{n:need})));b.type='button';b.append(px);b.disabled=!ok;
 b.onclick=()=>{if(!rbSure){AU.play('click',.8);rbSure=true;fillSheet();return}rbSure=false;closeSheet();rebirth()};
 body.append(top,pay,caps,el('p','note rb-note',gt('rb_note')),b);
}
/* header button: a ring that fills with every wave */
function rbBadge(){const e=$('#rbBtn'),ok=rbReady();e.style.setProperty('--p',Math.min(1,(save.st.wave-1)/rbNeed()).toFixed(3));e.classList.toggle('ready',ok);$('#rbN').textContent=save.rb||'';}
