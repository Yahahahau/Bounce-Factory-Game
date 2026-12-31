"use strict";
/* ---------- Goals: three at a time, each tier asks for more ---------- */
const GOALS={break:t=>25+t*25,combo:t=>Math.min(40,5+t*3),poke:t=>8+t*6,wave:t=>2+Math.min(6,t),boss:t=>1,fever:t=>1+Math.floor(t/2),coin:t=>Math.round(120*Math.pow(2.1,t))};
const G_PAY={break:15,combo:15,poke:10,wave:20,boss:45,fever:18,coin:12};
function newGoal(){
 const pool=Object.keys(GOALS).filter(k=>!save.goals.some(g=>g.id===k)),id=pool[Math.floor(Math.random()*pool.length)],t=save.tier[id]||0;
 return{id,n:GOALS[id](t),p:0,r:0};
}
/* a goal always pays at today's rate, never less than an older save promised */
const goalPay=g=>Math.max(g.r||0,Math.round(G_PAY[g.id]*baseHp(wave)*earn()*(1+(save.tier[g.id]||0)*.25)));
const x1=n=>String(+n.toFixed(n<10?2:1)),pct=n=>String(Math.round(n*100));
save.goals=save.goals.filter(g=>g&&GOALS[g.id]);while(save.goals.length<3)save.goals.push(newGoal());
const goalReady=()=>save.goals.filter(g=>g.p>=g.n).length;
function goal(id,n){
 for(const g of save.goals){if(g.id!==id||g.p>=g.n)continue;g.p=id==='combo'?Math.max(g.p,n):g.p+n;
  if(g.p>=g.n){g.p=g.n;badge();AU.play('buy',.6,1.5);toast(gt('goalDone')+': '+gt('g_'+id,{n:fmt(g.n)}))}}
}
function badge(){const n=goalReady(),e=$('#goalN');e.textContent=n;e.classList.toggle('on',n>0)}
let toastT=0;function toast(t){const e=$('#toast');e.textContent=t;e.classList.add('on');clearTimeout(toastT);toastT=setTimeout(()=>e.classList.remove('on'),2200)}

/* ---------- Upgrade keys: the line along the bottom fills as you save up; a key you can afford turns to the opposite material ---------- */
const UP_ICON={p:'M13 3 5 13.5h6L10 21l8-10.5h-6z',s:'M5 6l6 6-6 6M12.5 6l6 6-6 6',b:'M4 18c0-8 5-8 5 0 0-13 6-13 6 0 0-5 5-5 5 0',c:'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7z',n:'M8 7.5a3 3 0 1 0 0 .01M16 7.5a3 3 0 1 0 0 .01M12 15.5a3 3 0 1 0 0 .01',x:'M12 3v4M12 17v4M3 12h4M17 12h4M12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z'};
const keys=UP.map(u=>{
 const b=document.createElement('button');b.className='up';b.type='button';
 b.innerHTML='<span class="gx-key"><svg viewBox="0 0 24 24"><path d="'+UP_ICON[u.k]+'"/></svg><span class="cost"></span><i class="fillbar"></i></span><span class="nm"></span><span class="lv"></span>';
 $('#ups').appendChild(b);const E={b,key:b.firstChild,bar:b.querySelector('.fillbar'),cost:b.querySelector('.cost'),nm:b.querySelector('.nm'),lv:b.querySelector('.lv')};
 const go=()=>{if(!buy(u))return false;if(!calm())E.cost.animate([{transform:'translateY(9px)',opacity:0},{transform:'none',opacity:1}],{duration:260,easing:'cubic-bezier(.34,1.56,.64,1)'});buzz(6);drawKeys();return true};
 /* tap buys one level; holding keeps buying while you can pay */
 let t=0,rep=false;const stop=()=>{clearTimeout(t);clearInterval(t);t=0};
 b.addEventListener('pointerdown',()=>{rep=false;stop();t=setTimeout(()=>{rep=true;t=setInterval(()=>{if(!go())stop()},120)},420)});
 for(const e of ['pointerup','pointerleave','pointercancel'])b.addEventListener(e,stop);
 b.addEventListener('contextmenu',e=>e.preventDefault());b.onclick=()=>{if(!rep)go();rep=false};return E});
function drawKeys(){
 UP.forEach((u,i)=>{const e=keys[i],mx=isMax(u),c=cost(u),k=mx?1:Math.min(1,save.coins/c),txt=mx?gt('max'):fmt(c);
  e.bar.style.transform='scaleX('+k.toFixed(3)+')';if(e.cost.textContent!==txt)e.cost.textContent=txt;
  const lv=gt('lv',{n:save.lv[u.k]});if(e.lv.textContent!==lv){e.lv.textContent=lv;e.b.setAttribute('aria-label',gt('costs',{name:gt('up_'+u.k),n:save.lv[u.k],c:txt}))}
  e.key.classList.toggle('can',!mx&&k>=1);e.key.classList.toggle('max',mx)});
}

/* ---------- Launch button: letters fall away and the plane takes over while balls are in play ---------- */
const go=$('#go');
/* the plane flies off with the shot, then the bar along the button fills until the next one is ready */
let goT=0;function goPulse(){go.classList.add('busy');clearTimeout(goT);goT=setTimeout(()=>go.classList.remove('busy'),420)}
let goP=-1;function goFrame(){const p=phase==='play'?Math.max(0,Math.min(1,1-reload/reloadMs())):0,q=Math.round(p*200);if(q!==goP){goP=q;go.style.setProperty('--r',p.toFixed(3));go.classList.toggle('wait',p<1)}}
go.onclick=()=>{if(started&&!paused)launch()};
/* split into letters; Thai marks stay on their base letter */
function letters(e,t){
 e.textContent='';e.setAttribute('aria-label',t);const a=[];for(const c of t){if(a.length&&/[\u0E31\u0E33-\u0E3A\u0E47-\u0E4E]/.test(c))a[a.length-1]+=c;else a.push(c)}
 a.forEach((c,i)=>{const s=document.createElement('span');s.textContent=c;s.style.setProperty('--i',i);s.setAttribute('aria-hidden','true');e.appendChild(s)});
}

/* ---------- Title and wave cards ---------- */
const cardEl=$('#card'),ringEl=cardEl.querySelector('.pl'),Z=[5,4,3,2,1,1,2,3,4,5,6,6];
for(let i=0;i<12;i++){const d=document.createElement('div');d.className='pl__dot';d.style.cssText='--a:'+(-30*i)+'deg;--z:'+Z[i]+';--d:'+(-i/6).toFixed(4)+'s';ringEl.appendChild(d)}
function fillCard(){
 const t=started&&card?card:{big:'Bounce Factory',small:gt('tap')},big=cardEl.querySelector('.big');letters(big,t.big);cardEl.querySelector('.small').textContent=t.small;
}
let cardOn=true;function showCard(v){if(v===cardOn)return;cardOn=v;cardEl.classList.toggle('on',v)}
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
$('#acBtn').onclick=()=>openSheet('account');
/* the on-screen keyboard must not cover the sheet's text boxes */
if(window.visualViewport){const vv=visualViewport,f=()=>document.documentElement.style.setProperty('--kb',Math.max(0,Math.round(innerHeight-vv.height-vv.offsetTop))+'px');vv.addEventListener('resize',f);vv.addEventListener('scroll',f)}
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
function claimGoal(i){const g=save.goals[i],r=goalPay(g);AU.play('buy',.9,1.2);buzz(20);save.tier[g.id]=(save.tier[g.id]||0)+1;save.coins+=r;dirty=true;save.goals.splice(i,1);save.goals.splice(i,0,newGoal());persist();badge();return r}
let sheetTab=null,sheetPaused=false;
function openSheet(tab){
 if(!started)return;AU.play('click',.8);if(!paused){setPause(true);sheetPaused=true}sheetTab=tab;if(tab==='account')Account.opened();document.body.classList.add('sheeting');$('#sheet').classList.add('on');$('#sheet').setAttribute('aria-hidden','false');fillSheet();
}
function closeSheet(){
 if(!sheetTab)return;AU.play('click',.8);sheetTab=null;if(Maker.open)Maker.show(false);$('#sheet').classList.remove('on');$('#sheet').setAttribute('aria-hidden','true');document.body.classList.remove('sheeting');if(sheetPaused){sheetPaused=false;setPause(false)}
}
const el=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!==undefined)e.textContent=x;return e};
/* the player's own ball sits on top, full width: tap to wear and edit it */
function makeRow(){
 const on=save.skin==='custom',b=el('button','own'+(on?' on':'')),c=el('canvas'),d=Math.min(devicePixelRatio||1,3);b.type='button';c.width=c.height=60*d;const g=c.getContext('2d');g.scale(d,d);g.translate(30,30);g.fillStyle='#fff';dot(g,0,0,24.5);g.fill();drawCustom(g,21,{x:.7,y:-.5});
 const t=el('span','ot');t.append(el('b','',gt('make')),el('span','',gt('makeSub',{n:pct(bonusOf('custom'))})));const e=el('span','oe',gt('edit'));b.append(c,t,e);b.onclick=()=>{AU.play('click',.8);Maker.show(true)};return b;
}
function fillSheet(){
 const body=$('#shBody');body.textContent='';body.className=sheetTab;$('#shTitle').textContent=gt(Maker.open?'make':sheetTab);
 if(Maker.open){Maker.fill(body);return}
 if(sheetTab==='rebirth'){fillRebirth(body);return}
 if(sheetTab==='account'){Account.fill(body);return}
 body.append(el('p','note',sheetTab==='goals'?gt('payNote',{n:x1(rate())}):gt('skinNote')));
 if(sheetTab==='skins')body.append(makeRow());
 if(sheetTab==='goals')save.goals.forEach((g,i)=>{
  const c=el('div','goal'),done=g.p>=g.n;c.classList.toggle('done',done);
  const t=el('div','gt');t.append(el('b','',gt('g_'+g.id,{n:fmt(g.n)})),el('span','',done?'':fmt(g.p)+' / '+fmt(g.n)));
  const bar=el('div','gb'),f=el('i');f.style.width=Math.max(5,g.p/g.n*100)+'%';bar.append(f);
  bar.classList.add('gx-neu');const l=el('div','gl');l.append(t,bar);const b=el('button','pay gx-send','');const px=el('span','tx');px.append(el('span','',gt(done?'claim':'reward',{n:fmt(goalPay(g))})));b.append(px);b.disabled=!done;
  b.onclick=()=>{claimGoal(i);fillSheet()};c.append(l,b);body.append(c)});
 else SKINS.filter(s=>s.id!=='custom').forEach(s=>{
  const own=save.own.includes(s.id),on=save.skin===s.id,b=el('button','skin'+(on?' on':'')),cvs=el('canvas'),d=Math.min(devicePixelRatio||1,3);cvs.width=cvs.height=64*d;
  const g=cvs.getContext('2d');g.scale(d,d);g.translate(32,33);s.d(g,21,{x:.7,y:-.5},1200);
  b.append(cvs,el('b','',gt('sk_'+s.id)),el('span','',on?gt('wearing'):own?gt('wear'):gt('buy',{n:fmt(s.cost)})),el('em','',s.bonus?'+'+pct(bonusOf(s.id))+'%':'—'));b.lastChild.setAttribute('aria-label',s.bonus?gt('bonus',{n:pct(bonusOf(s.id))}):gt('noBonus'));if(!own&&save.coins<s.cost)b.classList.add('poor');
  b.onclick=()=>{if(!own){if(save.coins<s.cost){AU.deny();return}save.coins-=s.cost;save.own.push(s.id);dirty=true;AU.play('buy',.9)}else AU.play('click',.8);save.skin=s.id;persist();fillSheet()};body.append(b)});
}
$('#goalBtn').onclick=()=>openSheet('goals');$('#skinBtn').onclick=()=>openSheet('skins');$('#rbBtn').onclick=()=>{rbSure=false;openSheet('rebirth')};$('#shClose').onclick=closeSheet;$('#shBack').addEventListener('pointerdown',closeSheet);

/* ---------- Theme and text ---------- */
function theme(){
 const r=document.documentElement.style;for(const [k,v] of [['frame',WD.frame],['deep',WD.deep],['field',WD.field],['tx',WD.ink],['main',WD.main],['mainUp',lift(WD.main,.16)],['mainDn',drop(WD.main,.3)]])r.setProperty('--'+k,v);
 document.body.classList.toggle('dark',!!WD.dark);document.querySelector('meta[name=theme-color]').content=WD.frame;
}
function hint(){const e=$('#hint'),k=save.tut<1?'hintAim':save.tut<4&&balls.length+(lk>=0?1:0)?'hintPoke':'';e.textContent=k?gt(k):'';e.classList.toggle('on',!!k&&started&&phase==='play'&&lid<.1)}
function gameTexts(){                                         /* called whenever the language changes */
 for(const e of document.querySelectorAll('[data-g]'))e.textContent=gt(e.dataset.g);
 for(const e of document.querySelectorAll('[data-gl]'))letters(e,gt(e.dataset.gl));if(!started||card)fillCard();
 for(const e of document.querySelectorAll('[data-ga]')){e.setAttribute('aria-label',gt(e.dataset.ga));e.title=gt(e.dataset.ga)}
 UP.forEach((u,i)=>{keys[i].nm.textContent=gt('up_'+u.k);keys[i].lv.textContent=''});rsOff();toggles();hint();Account.row();uiWave=0;dirty=true;if(sheetTab)fillSheet();
}

/* ---------- HUD ---------- */
let uiT=0,uiTxt='',uiWave=0,coinsShown=save.coins,hintT=0;const coinsEl=$('#coins'),waveEl=$('#wave'),coinsBox=$('.coins'),rateEl=$('#rate'),track=$('#track');
let landT=0;function coinLand(){Coin3D.kick();const n=performance.now();if(n-landT<70||calm())return;landT=n;coinsBox.animate([{transform:'scale(1.05)'},{transform:'scale(1)'}],{duration:180,easing:'ease-out'})}
function uiFrame(dt,now){
 if(coinsShown!==save.coins){const d=save.coins-coinsShown;coinsShown=Math.abs(d)<.5?save.coins:coinsShown+d*(1-Math.exp(-Math.min(dt,100)/110))}
 const t=fmt(coinsShown);if(t!==uiTxt){uiTxt=t;coinsEl.textContent=t}
 goFrame();
 if((hintT+=dt)>400){hintT=0;hint();if(Account.waiting()&&started&&phase==='play'&&!paused&&!sheetTab&&!BobChat.isOpen())openSheet('account')}
 if(!dirty||now-uiT<90)return;uiT=now;dirty=false;drawKeys();rbBadge();const rt=gt('rate',{n:x1(rate())});if(rateEl.textContent!==rt)rateEl.textContent=rt;
 if(uiWave!==hudWave){uiWave=hudWave;if(!calm()&&rateEl.textContent)rateEl.animate([{transform:'scale(1.35)'},{transform:'none'}],{duration:520,easing:'cubic-bezier(.34,1.56,.64,1)'});waveEl.textContent=gt('wave',{n:hudWave});const s=(hudWave-1)%5;[...track.children].forEach((e,i)=>{e.classList.toggle('done',i<s);e.classList.toggle('now',i===s)})}
}

/* ---------- Start ---------- */
theme();setArea(areaFor(wave),false);spawnWave();new ResizeObserver(resize).observe(cv);resize();BobChat.setTexts();badge();BobChat.headIcon($('#bobIcon'));requestAnimationFrame(frame);Account.boot();
/* canvas text needs the font before the first big letters are drawn */
if(document.fonts)Promise.all(['500 20px "Anuphan"','700 14px "Anuphan"'].map(f=>document.fonts.load(f,'Aก'))).catch(()=>{});
