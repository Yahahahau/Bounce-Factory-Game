"use strict";
/* ---------- Goals: three at a time, each tier asks for more ---------- */
const GOALS={break:t=>25+t*25,combo:t=>Math.min(40,5+t*3),poke:t=>8+t*6,wave:t=>2+Math.min(6,t),boss:t=>1,fever:t=>1+Math.floor(t/2),coin:t=>Math.round(120*Math.pow(2.1,t))};
const G_PAY={break:15,combo:15,poke:10,wave:20,boss:45,fever:18,coin:12};
function newGoal(){
 const pool=Object.keys(GOALS).filter(k=>!save.goals.some(g=>g.id===k)),id=pool[Math.floor(Math.random()*pool.length)],t=save.tier[id]||0;
 return{id,n:GOALS[id](t),p:0,r:Math.round(G_PAY[id]*baseHp(wave)*cval()*(1+t*.25))};
}
save.goals=save.goals.filter(g=>g&&GOALS[g.id]);while(save.goals.length<3)save.goals.push(newGoal());
const goalReady=()=>save.goals.filter(g=>g.p>=g.n).length;
function goal(id,n){
 for(const g of save.goals){if(g.id!==id||g.p>=g.n)continue;g.p=id==='combo'?Math.max(g.p,n):g.p+n;
  if(g.p>=g.n){g.p=g.n;badge();AU.play('buy',.6,1.5);toast(gt('goalDone')+': '+gt('g_'+id,{n:fmt(g.n)}))}}
}
function badge(){const n=goalReady(),e=$('#goalN');e.textContent=n;e.classList.toggle('on',n>0)}
let toastT=0;function toast(t){const e=$('#toast');e.textContent=t;e.classList.add('on');clearTimeout(toastT);toastT=setTimeout(()=>e.classList.remove('on'),2200)}

/* ---------- Upgrade jars: the liquid shows how close you are to the next level; a jar wakes up when you can afford it ---------- */
const jars=UP.map(u=>{
 const b=document.createElement('button');b.className='jar';b.type='button';b.style.setProperty('--c',u.c);
 b.innerHTML='<span class="glass"><span class="liq"></span><span class="eyes"><i></i><i></i></span><span class="cost"></span></span><span class="nm"></span><span class="lv"></span>';
 $('#ups').appendChild(b);const E={b,liq:b.querySelector('.liq'),cost:b.querySelector('.cost'),nm:b.querySelector('.nm'),lv:b.querySelector('.lv')};
 const go=()=>{if(!buy(u))return false;if(!calm())b.firstChild.animate([{transform:'scale(1.16,.86)'},{transform:'scale(.92,1.12)',offset:.4},{transform:'scale(1)'}],{duration:320,easing:'ease-out'});buzz(6);drawJars(true);return true};
 /* tap buys one level; holding keeps buying while you can pay */
 let t=0,rep=false;const stop=()=>{clearTimeout(t);clearInterval(t);t=0};
 b.addEventListener('pointerdown',()=>{rep=false;stop();t=setTimeout(()=>{rep=true;t=setInterval(()=>{if(!go())stop()},120)},420)});
 for(const e of ['pointerup','pointerleave','pointercancel'])b.addEventListener(e,stop);
 b.addEventListener('contextmenu',e=>e.preventDefault());b.onclick=()=>{if(!rep)go();rep=false};return E});
function drawJars(){
 UP.forEach((u,i)=>{const e=jars[i],mx=isMax(u),c=cost(u),k=mx?1:Math.min(1,save.coins/c),txt=mx?gt('max'):fmt(c);
  e.liq.style.transform='translateY('+(100-k*86).toFixed(1)+'%)';if(e.cost.textContent!==txt)e.cost.textContent=txt;
  const lv=gt('lv',{n:save.lv[u.k]});if(e.lv.textContent!==lv){e.lv.textContent=lv;e.b.setAttribute('aria-label',gt('costs',{name:gt('up_'+u.k),n:save.lv[u.k],c:txt}))}
  e.b.classList.toggle('can',!mx&&k>=1);e.b.classList.toggle('max',mx)});
}

/* ---------- The launch eye ---------- */
const go=$('#go'),iris=$('#iris');let ix=0,iy=0;
function setGo(v){go.disabled=!v;go.classList.toggle('busy',!v)}
function wink(){go.classList.remove('wink');void go.offsetWidth;go.classList.add('wink')}
go.onclick=()=>{if(!started){wake();return}if(balls.length||paused)return;wink();launch()};
function eyeTrack(){
 let x=aim.x,y=aim.y;if(balls.length){const L=lookAt(LX,H+70);x=L.x;y=L.y}
 ix+=(x-ix)*.25;iy+=(y-iy)*.25;iris.style.transform='translate('+(ix*13).toFixed(1)+'px,'+(iy*13).toFixed(1)+'px)';
}
$('#auto').onclick=()=>{AU.play('click',.8);auto=!auto;$('#auto').classList.toggle('on',auto);$('#auto').setAttribute('aria-pressed',auto)};

/* ---------- Pause ---------- */
let paused=false,rsT=0;
const prs=$('#prs'),rsOff=()=>{prs.classList.remove('warn');prs.textContent=gt('restart')};
function setPause(v){
 if(v===paused)return;paused=v;$('#ov').classList.toggle('on',v);AU.setPaused(v);dragging=false;
 if(!v){rsOff();last=performance.now();acc=0}toggles();
}
function toggles(){
 for(const [id,k,l] of [['tm','m','music'],['ts','s','sound'],['th','h','haptic']]){const b=$('#'+id);b.setAttribute('aria-checked',!!save.set[k]);b.firstChild.textContent=gt(l)}
 for(const b of $('#lang').querySelectorAll('button'))b.classList.toggle('on',b.dataset.l===BobChat.lang);
}
$('#pz').onclick=()=>{AU.play('click',.8);if(started)setPause(true)};
$('#rsm').onclick=()=>{AU.play('click',.8);setPause(false)};
prs.onclick=()=>{AU.play('click',.8);if(runDirty&&!prs.classList.contains('warn')){prs.classList.add('warn');prs.textContent=gt('sure');clearTimeout(rsT);rsT=setTimeout(rsOff,2400);return}clearTimeout(rsT);rsOff();setPause(false);restart()};
$('#tm').onclick=()=>{AU.toggle('m');toggles()};$('#ts').onclick=()=>{AU.toggle('s');toggles();AU.play('click',.8)};
$('#th').onclick=()=>{save.set.h=save.set.h?0:1;persist();toggles();buzz(20)};
for(const b of $('#lang').querySelectorAll('button'))b.onclick=()=>{AU.play('click',.8);BobChat.setLang(b.dataset.l);toggles()};
addEventListener('keydown',e=>{
 if(BobChat.isOpen()){if(e.code=='Escape')BobChat.back();return}
 if(sheetTab){if(e.code=='Escape')closeSheet();return}
 if(e.code=='Space'&&!paused&&e.target.tagName!=='BUTTON'){e.preventDefault();started?launch():wake()}
 else if((e.code=='Escape'||e.code=='KeyP')&&started)setPause(!paused);
});

/* ---------- Goals and skins sheet ---------- */
let sheetTab=null,sheetPaused=false;
function openSheet(tab){
 if(!started)return;AU.play('click',.8);if(!paused){setPause(true);sheetPaused=true}sheetTab=tab;document.body.classList.add('sheeting');$('#sheet').classList.add('on');$('#sheet').setAttribute('aria-hidden','false');fillSheet();
}
function closeSheet(){
 if(!sheetTab)return;AU.play('click',.8);sheetTab=null;$('#sheet').classList.remove('on');$('#sheet').setAttribute('aria-hidden','true');document.body.classList.remove('sheeting');if(sheetPaused){sheetPaused=false;setPause(false)}
}
const el=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!==undefined)e.textContent=x;return e};
function fillSheet(){
 const body=$('#shBody');body.textContent='';body.className=sheetTab;$('#shTitle').textContent=gt(sheetTab);
 if(sheetTab==='goals')save.goals.forEach((g,i)=>{
  const c=el('div','goal'),done=g.p>=g.n;c.classList.toggle('done',done);
  const t=el('div','gt');t.append(el('b','',gt('g_'+g.id,{n:fmt(g.n)})),el('span','',done?'':fmt(g.p)+' / '+fmt(g.n)));
  const bar=el('div','gb'),f=el('i');f.style.width=Math.max(5,g.p/g.n*100)+'%';bar.append(f);
  const l=el('div','gl');l.append(t,bar);const b=el('button','pay',done?gt('claim',{n:fmt(g.r)}):gt('reward',{n:fmt(g.r)}));b.disabled=!done;
  b.onclick=()=>{AU.play('buy',.9,1.2);buzz(20);save.tier[g.id]=(save.tier[g.id]||0)+1;save.coins+=g.r;dirty=true;save.goals.splice(i,1);save.goals.splice(i,0,newGoal());persist();badge();fillSheet()};c.append(l,b);body.append(c)});
 else SKINS.forEach(s=>{
  const own=save.own.includes(s.id),on=save.skin===s.id,b=el('button','skin'+(on?' on':'')),cvs=el('canvas'),d=Math.min(devicePixelRatio||1,3);cvs.width=cvs.height=64*d;
  const g=cvs.getContext('2d');g.scale(d,d);g.translate(32,33);s.d(g,22,{x:.7,y:-.5},1200);
  b.append(cvs,el('b','',gt('sk_'+s.id)),el('span','',on?gt('wearing'):own?gt('wear'):gt('buy',{n:fmt(s.cost)})));if(!own&&save.coins<s.cost)b.classList.add('poor');
  b.onclick=()=>{if(!own){if(save.coins<s.cost){AU.deny();return}save.coins-=s.cost;save.own.push(s.id);dirty=true;AU.play('buy',.9)}else AU.play('click',.8);save.skin=s.id;persist();fillSheet()};body.append(b)});
}
$('#goalBtn').onclick=()=>openSheet('goals');$('#skinBtn').onclick=()=>openSheet('skins');$('#shClose').onclick=closeSheet;$('#shBack').addEventListener('pointerdown',closeSheet);

/* ---------- Theme and text ---------- */
function theme(){
 const r=document.documentElement.style;for(const [k,v] of [['frame',WD.frame],['deep',WD.deep],['field',WD.field],['iris',WD.iris]])r.setProperty('--'+k,v);
 document.querySelector('meta[name=theme-color]').content=WD.frame;
}
function hint(){const e=$('#hint'),k=save.tut<1?'hintAim':save.tut<4&&balls.length+(lk>=0?1:0)?'hintPoke':'';e.textContent=k?gt(k):'';e.classList.toggle('on',!!k&&started&&phase==='play'&&lid<.1)}
function gameTexts(){                                         /* called whenever the language changes */
 for(const e of document.querySelectorAll('[data-g]'))e.textContent=gt(e.dataset.g);
 for(const e of document.querySelectorAll('[data-ga]')){e.setAttribute('aria-label',gt(e.dataset.ga));e.title=gt(e.dataset.ga)}
 UP.forEach((u,i)=>{jars[i].nm.textContent=gt('up_'+u.k);jars[i].lv.textContent=''});rsOff();toggles();hint();uiWave=0;dirty=true;if(sheetTab)fillSheet();
}

/* ---------- HUD ---------- */
let uiT=0,uiTxt='',uiWave=0,coinsShown=save.coins,hintT=0;const coinsEl=$('#coins'),waveEl=$('#wave'),coinsBox=$('.coins'),track=$('#track');
let landT=0;function coinLand(){const n=performance.now();if(n-landT<70||calm())return;landT=n;coinsBox.animate([{transform:'scale(1.12) rotate(-2deg)'},{transform:'scale(1)'}],{duration:180,easing:'ease-out'})}
function uiFrame(dt,now){
 if(coinsShown!==save.coins){const d=save.coins-coinsShown;coinsShown=Math.abs(d)<.5?save.coins:coinsShown+d*(1-Math.exp(-Math.min(dt,100)/110))}
 const t=fmt(coinsShown);if(t!==uiTxt){uiTxt=t;coinsEl.textContent=t}
 CoinIcon.tick(now);if(!paused)eyeTrack();
 if((hintT+=dt)>400){hintT=0;hint()}
 if(!dirty||now-uiT<90)return;uiT=now;dirty=false;drawJars();
 if(uiWave!==hudWave){uiWave=hudWave;waveEl.textContent=gt('wave',{n:hudWave});const s=(hudWave-1)%5;[...track.children].forEach((e,i)=>{e.classList.toggle('done',i<s);e.classList.toggle('now',i===s)})}
}

/* ---------- Start ---------- */
theme();spawnWave();new ResizeObserver(resize).observe(cv);resize();gameTexts();badge();BobChat.headIcon($('#bobIcon'));requestAnimationFrame(frame);
/* canvas text needs the font before the first big letters are drawn */
if(document.fonts)Promise.all(['700 20px "Mali"','600 14px "Mali"'].map(f=>document.fonts.load(f,'Aก'))).catch(()=>{});
