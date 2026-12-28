"use strict";
/* ---------- Make your own ball: a hand-built colour picker (no browser colour input), six patterns and a live preview ----------
   Colours live in save.custom: p pattern, a ball, b pattern colour, t trail */
const Color={
 toHex:(h,s,v)=>{const f=n=>{const k=(n+h/60)%6;return Math.round((v-v*s*Math.max(0,Math.min(k,4-k,1)))*255).toString(16).padStart(2,'0')};return'#'+f(5)+f(3)+f(1)},
 toHsv:x=>{const [r,g,b]=[1,3,5].map(i=>parseInt(x.slice(i,i+2),16)/255),M=Math.max(r,g,b),d=M-Math.min(r,g,b);let h=0;if(d)h=M===r?((g-b)/d+6)%6:M===g?(b-r)/d+2:(r-g)/d+4;return[h*60,M?d/M:0,M]},
 /* "#f0a", "ff00aa", "#FF00AA" -> "#ff00aa", otherwise null */
 parse:t=>{let s=String(t).trim().replace(/^#/,'').toLowerCase();if(/^[0-9a-f]{3}$/.test(s))s=s.replace(/./g,'$&$&');return/^[0-9a-f]{6}$/.test(s)?'#'+s:null},
 blend:(a,b,k)=>'#'+[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*(1-k)+parseInt(b.slice(i,i+2),16)*k).toString(16).padStart(2,'0')).join('')
};
const Maker=(()=>{
 const SW=['#ff2f6d','#ff7a1a','#ffc928','#35c46a','#12b8a6','#2f9bff','#5b5bf0','#b04dff','#ff8fc4','#ffffff','#8b93a7','#1b1f3b'];
 let open=false,slot='a',hsv=[0,0,0],E={},raf=0,ball=null,saveT=0;
 const C=()=>save.custom;
 const store=()=>{clearTimeout(saveT);saveT=setTimeout(persist,250)};
 function paint(from){                                         /* one place that pushes the colour everywhere */
  const c=C()[slot],[h,s,v]=hsv;
  E.sv.style.setProperty('--h',Color.toHex(h,1,1));E.sv.style.setProperty('--c',c);E.hue.style.setProperty('--c',Color.toHex(h,1,1));
  E.svk.style.left=s*100+'%';E.svk.style.top=(1-v)*100+'%';E.huk.style.left=h/360*100+'%';
  E.sv.setAttribute('aria-valuetext',c);E.sv.setAttribute('aria-valuenow',Math.round(s*100));E.hue.setAttribute('aria-valuenow',Math.round(h));
  if(from!=='hex')E.hex.value=c;E.hex.classList.remove('bad');
  for(const k in E.tabs){E.tabs[k].firstChild.style.background=C()[k];E.tabs[k].setAttribute('aria-selected',k===slot)}
  for(const b of E.sw.children)if(b.dataset.c)b.classList.toggle('on',b.dataset.c===c);
  pats();if(!raf)drawPrev(performance.now());
 }
 function set(h,s,v,from){hsv=[h,s,v];C()[slot]=Color.toHex(h,s,v);paint(from);store()}
 function setHex(x,from){const n=Color.toHsv(x);if(!n[1])n[0]=hsv[0];hsv=n;C()[slot]=x;paint(from);store()}
 function pick(k){slot=k;hsv=Color.toHsv(C()[k]);paint()}
 function pats(){for(const b of E.pat.children){const p=b.dataset.p,g=b.firstChild.getContext('2d'),d=b.firstChild.width/44;g.setTransform(d,0,0,d,0,0);g.clearRect(0,0,44,44);g.translate(22,22);drawCustom(g,15,{x:.6,y:-.6},p);b.setAttribute('aria-pressed',p===C().p)}}
 /* drag anywhere on a pad; the finger hides the spot, so a drop of the colour floats above it */
 function pad(e,fn){
  const mv=ev=>{const r=e.getBoundingClientRect();fn(Math.max(0,Math.min(1,(ev.clientX-r.left)/r.width)),Math.max(0,Math.min(1,(ev.clientY-r.top)/r.height)))};
  e.addEventListener('pointerdown',ev=>{ev.preventDefault();e.setPointerCapture(ev.pointerId);e.classList.add('drag');e.focus({preventScroll:true});mv(ev)});
  e.addEventListener('pointermove',ev=>{if(e.classList.contains('drag'))mv(ev)});
  for(const n of ['pointerup','pointercancel','lostpointercapture'])e.addEventListener(n,()=>e.classList.remove('drag'));
 }
 /* the preview: one ball bouncing in a tray of the current world */
 function drawPrev(now){
  const c=E.prev,d=Math.min(devicePixelRatio||1,3),w=c.clientWidth,h=c.clientHeight;if(!w)return;if(c.width!==Math.round(w*d)){c.width=Math.round(w*d);c.height=Math.round(h*d)}
  const g=c.getContext('2d'),r=19;g.setTransform(d,0,0,d,0,0);g.fillStyle=WD.field;g.fillRect(0,0,w,h);
  if(!ball)ball={x:w*.62,y:h*.55,vx:3.1,vy:-2.3,l:now,q:[],a:0};
  const st=calm()?0:Math.min(3,(now-ball.l)/16.7);ball.l=now;let left=st;
  while(left>0){const k=Math.min(.5,left);left-=k;ball.x+=ball.vx*k;ball.y+=ball.vy*k;if(ball.x<r+4||ball.x>w-r-4){ball.vx=ball.x<w/2?Math.abs(ball.vx):-Math.abs(ball.vx);ball.x=Math.max(r+4,Math.min(w-r-4,ball.x))}if(ball.y<r+4||ball.y>h-r-4){ball.vy=ball.y<h/2?Math.abs(ball.vy):-Math.abs(ball.vy);ball.y=Math.max(r+4,Math.min(h-r-4,ball.y))}ball.q.push(ball.x,ball.y);ball.a+=ball.vx*k*.02}
  if(calm()){ball.q.length=0;for(let i=0;i<70;i++)ball.q.push(ball.x-(69-i)*2.4,ball.y+(69-i)*.5)}
  while(ball.q.length>140)ball.q.splice(0,2);
  const n=ball.q.length/2,S=customTrail();g.lineCap='round';
  for(let i=1;i<n;i++){const k=i/n;g.strokeStyle=Color.blend(WD.field,S.bands[S.bands.length>>1][2],k*k*.95);g.lineWidth=r*1.9*Math.pow(k,.9);g.beginPath();g.moveTo(ball.q[i*2-2],ball.q[i*2-1]);g.lineTo(ball.q[i*2],ball.q[i*2+1]);g.stroke()}
  g.save();g.translate(ball.x,ball.y);if(ROLLS.includes(C().p))g.rotate(ball.a);g.fillStyle='#fff';dot(g,0,0,r*1.17);g.fill();drawCustom(g,r,{x:Math.sign(ball.vx)*.7,y:Math.sign(ball.vy)*.7});g.restore();
 }
 function loop(now){raf=0;if(!open||!E.prev.isConnected)return;drawPrev(now);if(!calm())raf=requestAnimationFrame(loop)}
 function fill(body){
  body.className='maker';E={tabs:{}};const d=Math.min(devicePixelRatio||1,3);
  E.prev=el('canvas','mk-prev');E.prev.setAttribute('aria-hidden','true');
  E.pat=el('div','mk-pat');for(const p of PATTERNS){const b=el('button');b.type='button';b.dataset.p=p;b.setAttribute('aria-label',gt('pt_'+p));const c=el('canvas');c.width=c.height=44*d;b.append(c);b.onclick=()=>{AU.play('click',.8);C().p=p;if(p==='plain'&&slot==='b')pick('a');else paint();store()};E.pat.append(b)}
  const tabs=el('div','mk-tabs');tabs.setAttribute('role','tablist');for(const k of ['a','b','t']){const b=el('button');b.type='button';b.setAttribute('role','tab');b.append(el('i'),el('span','',gt('mk_'+k)));b.onclick=()=>{AU.play('click',.8);if(k==='b'&&C().p==='plain')C().p='ring';pick(k)};E.tabs[k]=b;tabs.append(b)}
  E.sv=el('div','mk-sv');E.svk=el('i','mk-knob');E.sv.append(E.svk);E.hue=el('div','mk-hue');E.huk=el('i','mk-knob');E.hue.append(E.huk);
  for(const [e,l,m] of [[E.sv,'mk_sv',100],[E.hue,'mk_hue',360]]){e.tabIndex=0;e.setAttribute('role','slider');e.setAttribute('aria-label',gt(l));e.setAttribute('aria-valuemin',0);e.setAttribute('aria-valuemax',m)}
  pad(E.sv,(x,y)=>set(hsv[0],x,1-y));pad(E.hue,x=>set(Math.min(359.9,x*360),hsv[1],hsv[2]));
  E.sv.onkeydown=e=>{const m={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,1],ArrowDown:[0,-1]}[e.key];if(!m)return;e.preventDefault();const f=v=>Math.max(0,Math.min(1,v));set(hsv[0],f(hsv[1]+m[0]*.02),f(hsv[2]+m[1]*.02))};
  E.hue.onkeydown=e=>{const m={ArrowLeft:-3,ArrowDown:-3,ArrowRight:3,ArrowUp:3}[e.key];if(!m)return;e.preventDefault();set((hsv[0]+m+360)%360,hsv[1],hsv[2])};
  E.sw=el('div','mk-sw');for(const c of SW){const b=el('button');b.type='button';b.dataset.c=c;b.style.setProperty('--c',c);b.setAttribute('aria-label',c);b.onclick=()=>{AU.play('click',.6);setHex(c)};E.sw.append(b)}
  E.hex=el('input','mk-hex gx-neu');E.hex.type='text';E.hex.maxLength=7;E.hex.spellcheck=false;E.hex.autocomplete='off';E.hex.setAttribute('aria-label',gt('mk_hex'));
  E.hex.oninput=()=>{const x=Color.parse(E.hex.value);if(x&&E.hex.value.replace('#','').length===6)setHex(x,'hex')};E.hex.onchange=()=>{const x=Color.parse(E.hex.value);if(x)setHex(x);else{E.hex.classList.add('bad');AU.deny()}};E.hex.onkeydown=e=>{if(e.key==='Enter')E.hex.blur()};
  const rnd_=el('button','mk-rnd');rnd_.type='button';rnd_.textContent=gt('mk_rnd');rnd_.onclick=()=>{AU.play('click',.9,1.2);const h=Math.random()*360,o=C();o.a=Color.toHex(h,.55+Math.random()*.4,.8+Math.random()*.2);o.b=Color.toHex((h+[150,180,210,40][Math.random()*4|0])%360,Math.random()*.9,1);o.t=Color.toHex((h+Math.random()*60-30+360)%360,.7+Math.random()*.3,1);o.p=PATTERNS[1+(Math.random()*(PATTERNS.length-1)|0)];pick(slot);store()};
  const done=el('button','pay gx-send mk-done'),tx=el('span','tx');tx.append(el('span','',gt('mk_done')));done.type='button';done.append(tx);done.onclick=()=>{AU.play('buy',.7,1.3);show(false)};
  const row=el('div','mk-row');row.append(E.hex,rnd_,done);
  body.append(E.prev,E.pat,tabs,E.sv,E.hue,E.sw,row);ball=null;pick(slot);if(!raf)raf=requestAnimationFrame(loop);
 }
 function show(v){open=v;if(!v){cancelAnimationFrame(raf);raf=0;persist()}else{slot='a';save.skin='custom';persist()}$('#sheet').classList.toggle('making',v);if(sheetTab)fillSheet()}
 return{fill,show,get open(){return open}};
})();
