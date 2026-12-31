"use strict";
/* ---------- BOBAI's offline brain. Runs entirely in the browser: understands typos, does things in the game when asked,
   coaches from the live game state, keeps track of the topic, plays small games. Every number comes from the real code.
   Nothing here pretends to know things it doesn't. ---------- */
const BobBrain=(()=>{
 const MEM_KEY='bf_bob';
 let mem={name:''};try{Object.assign(mem,JSON.parse(localStorage.getItem(MEM_KEY)))}catch(e){}
 const keep=()=>{try{localStorage.setItem(MEM_KEY,JSON.stringify(mem))}catch(e){}};
 let topic='',depth=0,ask=null,game=null,lastPick={},L='en';
 const t=(k,p)=>BobChat.tr(k,p,L),U=k=>UP.find(u=>u.k===k),nm=k=>gt2('up_'+k);
 const gt2=(k,p)=>String((TXT[L]||TXT.en)[k]??TXT.en[k]).replace(/\{(\w+)\}/g,(m,x)=>p&&x in p?p[x]:m);
 const say=o=>o[L]||o.en;                                      /* {en:..,th:..}: add a language by adding a key */
 const pick=(id,a)=>{let i;do i=Math.floor(Math.random()*a.length);while(a.length>1&&i===lastPick[id]);lastPick[id]=i;return a[i]};
 const R_=(text,emo,chips,after)=>({text,emo:emo||'happy',chips,after});

 /* ---------- cleaning up what was typed ---------- */
 const VOC=['upgrade','combo','fever','boss','block','blocks','goals','skins','wave','power','speed','bounce','music','sound','stats','coins','restart','vibration','joke','quiz','strategy','launch','language','thanks','hello'];
 function lev(a,b){if(Math.abs(a.length-b.length)>2)return 9;let p=[...Array(b.length+1).keys()];for(let i=1;i<=a.length;i++){const q=[i];for(let j=1;j<=b.length;j++)q[j]=Math.min(p[j]+1,q[j-1]+1,p[j-1]+(a[i-1]!==b[j-1]));p=q}return p[b.length]}
 function clean(s){
  s=s.toLowerCase().normalize('NFC').replace(/([^\d\s.])\1{2,}/g,'$1').replace(/อัพเกรด|อัปเกด|อัพเกด|อัปเกรท/g,'อัปเกรด').replace(/บล๊อก|บล็อค|บล้อก|บล็อก|บล๊อค|บล็อคก/g,'บล็อก').replace(/ฟีเว่อร์|ฟีเวอ(?!ร์)|ฟิเวอร์/g,'ฟีเวอร์').replace(/คอมโบ้|คอมโบว์/g,'คอมโบ').replace(/เวฟ|เวป|เวบ/g,'เวฟ').replace(/มั้ย|มัย|ไม๊|มะ(?=\s|$)|ป่ะ|ปะ(?=\s|$)|ป่าว|หรือเปล่า|รึเปล่า/g,'ไหม').replace(/ยังงัย|ยังไง|ไงดี|อย่างไร|ไงอ่ะ/g,'ยังไง').replace(/เหรียน|เหรีญ|เหรียณ/g,'เหรียญ').replace(/ขอบคุน|ขอบใจ|แต้งกิ้ว|แต๊ง|แท้งกิ้ว/g,'ขอบคุณ').replace(/สวัดดี|(?<!ส)หวัดดี|(?<!สวัส)(?:ดีจ้า|ดีครับ|ดีค่ะ|ดีคับ)/g,'สวัสดี');
  return s.replace(/[a-z]{5,}/g,w=>{if(VOC.includes(w))return w;for(const v of VOC)if(v.length>4&&lev(w,v)<=(w.length>6?2:1))return v;return w}).trim();
 }

 /* ---------- doing things in the game (also offered to Claude as tools) ---------- */
 const uiAuto=v=>{if(auto!==v)$('#auto').click()};
 const ACT={
  toggle(k,v){
   if(k==='auto')uiAuto(v);else if(k==='h'){if(!!save.set.h!==v){save.set.h=v?1:0;persist()}}else if(k==='motion'||k==='sfx'){if(BobChat.settings[k]!==v)$(k==='sfx'?'#swSfx':'#swMot').click()}
   else if(!!save.set[k]!==v)AU.toggle(k);toggles();return{ok:true}},
  buy(k,n){let c=0,spent=0;const u=U(k);while(c<n&&!isMax(u)&&save.coins>=cost(u)){spent+=cost(u);buy(u);c++}drawKeys();return{bought:c,spent,level:save.lv[k],next:isMax(u)?null:cost(u)}},
  /* spends evenly: always the affordable upgrade that is furthest behind, damage first */
  buyBest(){const got={};let spent=0,n=0;for(;n<400;n++){const u=best_();if(!u)break;spent+=cost(u);buy(u);got[u.k]=(got[u.k]||0)+1}drawKeys();return{got,spent,n}},
  claim(){let sum=0,n=0;for(let i=0;i<save.goals.length;i++)if(save.goals[i].p>=save.goals[i].n){sum+=claimGoal(i);n++}return{claimed:n,coins:sum}},
  skin(id,pay){const s=SKINS.find(x=>x.id===id);if(!s)return{ok:false};if(!save.own.includes(id)){if(!pay)return{ok:false,cost:s.cost,can:save.coins>=s.cost};if(save.coins<s.cost)return{ok:false,cost:s.cost,can:false};save.coins-=s.cost;save.own.push(id);dirty=true;AU.play('buy',.9)}save.skin=id;persist();return{ok:true,cost:s.cost}},
  /* the player's own ball: part = ball | pattern | trail */
  color(part,hex){const x=Color.parse(hex);if(!x)return{ok:false};const k={ball:'a',pattern:'b',trail:'t'}[part]||'a';save.custom[k]=x;if(k==='a')save.custom.t=x;if(k==='b'&&save.custom.p==='plain')save.custom.p='ring';save.skin='custom';dirty=true;persist();return{ok:true,skin:'custom',colors:save.custom}},
  restart(){restart();return{ok:true}},
  lang(l){BobChat.setLang(l);return{ok:true}},
  play(){setTimeout(()=>{if(BobChat.isOpen())BobChat.close()},1300);return{ok:true}},
  sheet(tab,make){setTimeout(()=>{if(BobChat.isOpen())BobChat.close();setTimeout(()=>{openSheet(tab);if(make)Maker.show(true)},180)},900);return{ok:true}}
 };
 const WEIGHT={p:1,n:.6,c:.95,x:1.25,b:1.7,s:1.5};
 const best_=()=>UP.filter(u=>!isMax(u)&&cost(u)<=save.coins).sort((a,b)=>(save.lv[a.k]+1)*WEIGHT[a.k]-(save.lv[b.k]+1)*WEIGHT[b.k])[0];
 const affordable=()=>UP.filter(u=>!isMax(u)&&cost(u)<=save.coins).length;
 const list=g=>Object.entries(g).map(([k,n])=>nm(k)+' +'+n).join(', ');

 /* ---------- quick replies under the chat follow the situation ---------- */
 const C={account:{en:['Account and saves','Open the account page'],th:['บัญชีและเซฟ','เปิดหน้าบัญชี']},rebirth:{en:['Open Rebirth','Open the rebirth page'],th:['เปิดหน้ารีเบิร์ธ','เปิดหน้ารีเบิร์ธ']},design:{en:['Design my ball','Open the ball designer, custom'],th:['ออกแบบลูกบอล','ออกแบบลูกบอลเอง']},claim:{en:['Claim my goals','Claim my goals'],th:['รับรางวัลให้หน่อย','รับรางวัลภารกิจให้หน่อย']},best:{en:['Upgrade for me','Upgrade everything for me'],th:['อัปเกรดให้หน่อย','อัปเกรดให้หน่อยแบบคุ้มสุด']},coach:{en:['Coach me','Give me a strategy tip'],th:['โค้ชให้หน่อย','วิเคราะห์การเล่นให้หน่อย']},auto1:{en:['Turn Auto on','Turn auto on'],th:['เปิดออโต้','เปิดออโต้ให้หน่อย']},auto0:{en:['Turn Auto off','Turn auto off'],th:['ปิดออโต้','ปิดออโต้ให้หน่อย']},boss:{en:['Next boss','Tell me about the boss'],th:['บอสตัวต่อไป','เล่าเรื่องบอสหน่อย']},stats:{en:['My stats','Show my stats'],th:['สถิติของฉัน','ขอดูสถิติหน่อย']},rps:{en:['Rock paper scissors',"Let's play rock paper scissors"],th:['เป่ายิ้งฉุบ','มาเป่ายิ้งฉุบกัน']},num:{en:['Guess my number',"Let's play guess the number"],th:['เกมทายเลข','มาเล่นทายเลขกัน']},quiz:{en:['Quiz me','Give me a quiz'],th:['ควิซเกมนี้','ขอควิซหน่อย']},joke:{en:['Tell a joke','Tell me a joke'],th:['เล่ามุกหน่อย','เล่ามุกหน่อย']},how:{en:['How to play','How do I play?'],th:['เล่นยังไง','เล่นยังไง']},blocks:{en:['Block types','What do the blocks do?'],th:['ชนิดบล็อก','บล็อกแต่ละแบบต่างกันยังไง']},fever:{en:['Fever','What is fever?'],th:['Fever คืออะไร','fever คืออะไร']},combo:{en:['Combo','How does combo work?'],th:['Combo คืออะไร','combo ทำงานยังไง']},more:{en:['Tell me more','Tell me more'],th:['ขยายความอีก','บอกละเอียดกว่านี้']},play:{en:['Back to the game','Back to the game'],th:['กลับไปเล่น','กลับไปเล่นต่อ']},yes:{en:['Yes','yes'],th:['เอาเลย','เอาเลย']},no:{en:['No','no'],th:['ไม่เอา','ไม่เอา']},can:{en:['What can you do?','What can you do?'],th:['ทำอะไรได้บ้าง','ทำอะไรได้บ้าง']}};
 const ch=(...k)=>k.map(x=>say(C[x]));
 function suggest(l){L=l||L;const a=[];if(rbReady())a.push('rebirth');if(goalReady())a.push('claim');if(affordable()>=2)a.push('best');a.push('coach',save.st.wave>2&&!auto?'auto1':auto?'auto0':'how','can','boss','stats','fever','combo','blocks','quiz','rps','num','design','joke');return ch(...new Set(a))}
 function greet(l){
  L=l;const n=mem.name?(L==='th'?' '+mem.name:', '+mem.name):'',g=goalReady(),a=affordable();
  if(rbReady())return R_(say({en:`Big news${n}: you can rebirth! Everything pays x${rbMul(save.rb+1)} after that. Want to see?`,th:`ข่าวใหญ่${n}! รีเบิร์ธได้แล้ว หลังจากนั้นทุกอย่างจ่าย ×${rbMul(save.rb+1)} อยากดูไหม`}),'happy',ch('rebirth','coach','can'));
  if(g)return R_(say({en:`Hi${n}! ${g===1?'A goal is':g+' goals are'} finished and waiting. Want me to collect the coins?`,th:`ว่าไง${n}! มีภารกิจสำเร็จแล้ว ${g} อัน ให้ฉันกดรับเหรียญให้เลยไหม`}),'happy',ch('claim','coach','can'));
  if(a>=3)return R_(say({en:`Hey${n}! You can afford ${a} upgrades right now. Say the word and I'll buy a balanced set.`,th:`หวัดดี${n}! ตอนนี้เงินพอซื้ออัปเกรดได้ ${a} อย่างเลยนะ บอกมาคำเดียว เดี๋ยวฉันจัดชุดคุ้ม ๆ ให้`}),'happy',ch('best','coach','can'));
  if(wave%5===0&&boss)return R_(say({en:`Boss time${n}! It has ${fmt(Math.ceil(boss.bf.hp))} HP left. Need a plan?`,th:`เจอบอสอยู่นะ${n}! เลือดมันเหลือ ${fmt(Math.ceil(boss.bf.hp))} เอาแผนตีไหม`}),'thinking',ch('coach','boss','can'));
  return R_(pick('greet',say({en:[`Hi${n}! I can explain things, buy upgrades, change settings or just hang out. What do you need?`,`Hey${n}! Wave ${hudWave}, nice. Ask me anything about the game, or tell me what to do.`,`Welcome back${n}! Want a tip, a quiz, or an upgrade run?`],th:[`หวัดดี${n}! ให้อธิบายเกม ซื้ออัปเกรด เปลี่ยนการตั้งค่า หรือแค่คุยเล่นก็ได้ เอาอะไรดี`,`ว่าไง${n}! ถึง Wave ${hudWave} แล้วนี่ ถามเรื่องเกมหรือสั่งฉันได้เลย`,`มาแล้วเหรอ${n}! จะเอาทริค ควิซ หรือให้ช่วยอัปเกรดดี`]})),'happy',suggest(l));
 }

 /* ---------- coaching from the live numbers ---------- */
 function coach(b){
  const hp=baseHp(wave),d=dmg(),hits=Math.ceil(hp/d),hv=Math.ceil(hp*3/d),toBoss=(5-wave%5)%5,tips=[];
  if(hits>=4||(b&&bossHp(lifeB())/d>120))tips.push(say({en:`Normal blocks here have ${fmt(hp)} HP and you deal ${+d.toFixed(2)}, so each takes ${hits} hits (${hv} for heavy ones). Put coins into ${nm('p')} first.`,th:`บล็อกธรรมดาที่นี่มี HP ${fmt(hp)} แต่ดาเมจเธอ ${+d.toFixed(2)} ต้องชน ${hits} ทีต่อก้อน (ตัวหนัก ${hv} ที) เทเงินเข้า${nm('p')}ก่อนเลย`}));
  else if(!isMax(U('n'))&&save.lv.n<2)tips.push(say({en:`Your damage is fine: ${hits} hit${hits>1?'s':''} per normal block. The next big jump is another ball per shot, ${fmt(cost(U('n')))} coins.`,th:`ดาเมจโอเคแล้ว บล็อกธรรมดา ${hits} ทีแตก ก้าวกระโดดต่อไปคือเพิ่มจำนวนลูกบอล ราคา ${fmt(cost(U('n')))} เหรียญ เก็บเงินรอได้เลย`}));
  else tips.push(say({en:`You break a normal block in ${hits} hit${hits>1?'s':''}, so you're strong for this wave. ${nm('c')} pays back the most over time now.`,th:`บล็อกธรรมดา ${hits} ทีแตก ถือว่าแรงเกินด่านแล้ว ช่วงนี้อัป${nm('c')}คุ้มสุดในระยะยาว`}));
  if(toBoss===0)tips.push(say({en:`This is a boss wave. Save your pulls to keep the ball bouncing between the boss and the ceiling, and start Fever during the fight for double damage.`,th:`Wave นี้มีบอส เก็บการดึงไว้พาลูกบอลไปเด้งระหว่างบอสกับเพดาน แล้วเปิด Fever ตอนสู้จะได้ดาเมจ ×2`}));
  else if(toBoss<=2||b)tips.push(say({en:`A boss comes in ${toBoss} wave${toBoss>1?'s':''} with ${fmt(bossHp(wave+toBoss))} HP, about ${fmt(Math.ceil(bossHp(wave+toBoss)/d))} hits at your level.`,th:`อีก ${toBoss} Wave เจอบอส HP ${fmt(bossHp(wave+toBoss))} ดาเมจตอนนี้ต้องชนราว ${fmt(Math.ceil(bossHp(wave+toBoss)/d))} ที เตรียมตัวไว้`}));
  else tips.push(pick('tip',say({en:['Aim for the gap beside the blocks so the ball gets above them. It bounces between the ceiling and the top row and breaks a lot.','Keep firing: a new ball every reload keeps the Combo alive.','Orange target blocks chain. Hit one in the middle of a cluster first.','A wall bounce gives a flatter angle and reaches the side columns.'],th:['เล็งช่องว่างข้างบล็อกให้ลูกบอลทะลุขึ้นไปข้างบน มันจะเด้งระหว่างเพดานกับแถวบนรัว ๆ','ยิงรัว ๆ ทุกครั้งที่คูลดาวน์เสร็จ Combo จะไม่หลุด','บล็อกส้มลายเป้าระเบิดต่อกันได้ เล็งก้อนที่อยู่กลางกลุ่มก่อน','ยิงชิ่งผนังจะได้มุมแบนกว่า เก็บบล็อกริมสนามง่ายขึ้น']})));
  return R_(tips.join(' '),'thinking',ch(affordable()?'best':'stats','more','play'));
 }

 /* ---------- topics: r = how people ask, a = answer, m = more detail for follow-ups ---------- */
 const lifeB=()=>Math.ceil(wave/5)*5;
 const TOPICS=[
  {id:'fever',r:/fever|meter|\bbead\b|ฟีเวอร์|เม็ดกลม|เกจ/,a:()=>t('fever',{F:FEVER_MS/1000}),m:()=>say({en:`Each hit adds 1.2% to the meter and each broken block 3%. You're at ${Math.round(fever*100)}% now. The ${FEVER_MS/1000} seconds only count down while a ball is flying.`,th:`ชน 1 ที +1.2% บล็อกแตก +3% ตอนนี้เกจเธออยู่ที่ ${Math.round(fever*100)}% และเวลา ${FEVER_MS/1000} วินาทีจะเดินเฉพาะตอนมีลูกบอลลอยอยู่`})},
  {id:'rebirth',r:/rebirth|prestige|start over|รีเบิร์ธ|รีเบิธ|รีเบิด|รีเบิร์ท|เกิดใหม่|จุติ/,a:()=>say({en:`Clear wave ${rbNeed()} and you can rebirth: coins, upgrades, goals and waves start over, but all coins become x${rbMul(save.rb+1)} for good and every upgrade can go higher. ${rbReady()?"You're ready right now!":`You've cleared ${save.st.wave-1} so far.`}`,th:`ผ่าน Wave ${rbNeed()} แล้วรีเบิร์ธได้ เหรียญ อัปเกรด ภารกิจ และ Wave จะเริ่มใหม่ แต่เหรียญทุกทางกลายเป็น ×${rbMul(save.rb+1)} ถาวร และอัปเกรดทุกอย่างไปได้สูงกว่าเดิม ${rbReady()?'ตอนนี้พร้อมแล้วนะ!':`ตอนนี้ผ่านมา ${save.st.wave-1} Wave แล้ว`}`}),c:()=>ch('rebirth','more','coach'),m:()=>say({en:'New limits after the next one: ',th:'เลเวลสูงสุดหลังรีเบิร์ธครั้งหน้า: '})+UP.map(u=>nm(u.k)+' '+capOf(u)+' > '+capOf(u,save.rb+1)).join(', ')},
  {id:'reload',r:/reload|cooldown|cool down|fire again|คูลดาวน์|รอยิง|ยิงซ้ำ|ยิงต่อ/,a:()=>say({en:`The launcher reloads in ${(reloadMs()/1000).toFixed(1)} seconds and you can fire again right away, even with balls still flying. Speed upgrades shorten it. Let go early and the shot goes off the moment it's ready.`,th:`ฐานยิงคูลดาวน์ ${(reloadMs()/1000).toFixed(1)} วินาทีแล้วยิงต่อได้เลย ไม่ต้องรอลูกบอลกลับมา อัปความเร็วแล้วคูลดาวน์จะสั้นลง ถ้าปล่อยก่อนเวลา เดี๋ยวมันยิงให้เองทันทีที่พร้อม`})},
  {id:'boss',r:/boss|monolith|overcast|eclipse|glacier|bedrock|บอส|โมโนลิธ|อีคลิปส์|เกลเชียร์|เบดร็อก/,e:'sorry',a:()=>t('boss',{nb:lifeB(),bh:fmt(bossHp(lifeB()))}),m:()=>say({en:`At ${+dmg().toFixed(2)} damage per hit you need about ${fmt(Math.ceil(bossHp(lifeB())/dmg()))} hits. It drops helper blocks every ${BOSS_SPIT} seconds. When it falls, every remaining block breaks with it.`,th:`ดาเมจเธอ ${+dmg().toFixed(2)} ต้องชนราว ${fmt(Math.ceil(bossHp(lifeB())/dmg()))} ที มันปล่อยบล็อกช่วยทุก ${BOSS_SPIT} วินาที พอมันล้ม บล็อกที่เหลือจะแตกตามหมดเลย`})},
  {id:'pull',r:/\bpull|swerve|steer|magnet|ดึง|แม่เหล็ก/,a:()=>t('pull',{pe:POKE_EVERY}),m:()=>say({en:`The ball curves toward your finger like a magnet and speeds up a little. The dots under the launcher show how many you have: ${pokes} now.`,th:`ลูกบอลจะโค้งเข้าหานิ้วเหมือนแม่เหล็กและเร่งขึ้นนิดหน่อย จุดใต้ฐานยิงบอกว่าเหลือกี่ครั้ง ตอนนี้เหลือ ${pokes}`})},
  {id:'goals',r:/goal|mission|quest|ภารกิจ|เควส|มิชชั่น/,a:()=>t('goals')+' '+say({en:'Right now: ',th:'ตอนนี้: '})+save.goals.map(g=>gt2('g_'+g.id,{n:fmt(g.n)})+' ('+fmt(Math.min(g.p,g.n))+'/'+fmt(g.n)+')').join(', '),c:()=>ch(...(goalReady()?['claim']:[]),'more','coach'),m:()=>say({en:`Rewards on the table: ${save.goals.map(g=>fmt(goalPay(g))).join(', ')} coins. Each goal type gets harder and pays more every time you finish it.`,th:`รางวัลที่รออยู่: ${save.goals.map(g=>fmt(goalPay(g))).join(', ')} เหรียญ ภารกิจแบบเดิมจะยากขึ้นและจ่ายมากขึ้นทุกครั้งที่ทำสำเร็จ`})},
  {id:'skins',r:/skin|costume|สกิน|แต่งตัว/,a:()=>t('skins')+' '+say({en:`You own ${save.own.length} of ${SKINS.length}, and your skin gives +${pct(bonusOf(save.skin))}% coins now.`,th:`เธอมี ${save.own.length} จาก ${SKINS.length} แบบ ตัวที่ใส่อยู่ให้เหรียญ +${pct(bonusOf(save.skin))}%`}),m:()=>SKINS.map(s=>gt2('sk_'+s.id)+' '+(save.own.includes(s.id)?say({en:'(owned)',th:'(มีแล้ว)'}):fmt(s.cost))+(s.id==='custom'?'':' +'+pct(bonusOf(s.id))+'%')).join(', ')+say({en:'. Every skin leaves its own kind of trail. Tell me "wear" and a name to change.',th:' แต่ละแบบมีหางไม่เหมือนกันด้วย พิมพ์ว่า ใส่สกิน แล้วตามด้วยชื่อ ฉันเปลี่ยนให้'})},
  {id:'combo',r:/combo|rainbow|คอมโบ|สายรุ้ง/,a:()=>t('combo',{T:COMBO_T}),m:()=>say({en:`Your record is x${save.st.combo}. The coin bonus tops out at +300% on x60. From x10 up, broken blocks throw lightning at their neighbours. It looks fierce but does no damage.`,th:`สถิติเธอคือ x${save.st.combo} โบนัสเหรียญสูงสุด +300% ที่ x60 ตั้งแต่ x10 ขึ้นไปบล็อกที่แตกจะมีสายฟ้าแลบใส่ก้อนข้าง ๆ เท่เฉย ๆ ไม่ได้ทำดาเมจนะ`})},
  {id:'blocks',r:/block|brick|tile|บล็อก|แผ่น/,a:()=>t('blocks'),m:()=>say({en:`On this wave a normal block has ${fmt(baseHp(wave))} HP and a heavy one ${fmt(baseHp(wave)*3)}. An exploding one deals 4 times your damage in a ${BOOM_R}px radius and can set off others.`,th:`Wave นี้บล็อกธรรมดา HP ${fmt(baseHp(wave))} ตัวหนัก ${fmt(baseHp(wave)*3)} ตัวระเบิดทำดาเมจ 4 เท่าของเธอในรัศมี ${BOOM_R}px และระเบิดต่อกันได้`})},
  {id:'wave',r:/wave|stage|arena|world|level \d|เวฟ|ด่าน|สนาม|โลก/,a:()=>t('wave',{wave:hudWave,left:alive,rows:rowsFor(wave)}),m:()=>say({en:`You're in ${gt2('w'+worldIdx(wave))}. Next world: ${gt2('w'+worldIdx(lifeB()+1))} at wave ${lifeB()+1}. The five worlds repeat, but HP keeps climbing.`,th:`ตอนนี้อยู่โลก${gt2('w'+worldIdx(wave))} โลกต่อไปคือ${gt2('w'+worldIdx(lifeB()+1))}ที่ Wave ${lifeB()+1} มี 5 โลกวนไป แต่ HP เพิ่มขึ้นเรื่อย ๆ`})},
  {id:'stats',r:/\bstats?\b|score|progress|how am i doing|record|สถิติ|คะแนน|ผลงาน/,a:()=>t('stats',{coins:fmt(save.coins),wave:hudWave,combo:save.st.combo,broken:fmt(save.st.broken),boss:save.st.boss,runs:save.st.runs}),m:()=>say({en:`Per hit you deal ${+dmg().toFixed(2)} damage with a ${Math.round(critP()*100)}% crit chance, firing ${nBalls()} ball${nBalls()>1?'s':''} per shot. That's ${(save.st.broken/Math.max(1,save.st.runs)).toFixed(1)} blocks per lost ball round.`,th:`ชนทีละ ${+dmg().toFixed(2)} ดาเมจ โอกาสคริต ${Math.round(critP()*100)}% ยิงครั้งละ ${nBalls()} ลูก เฉลี่ยรอบละ ${(save.st.broken/Math.max(1,save.st.runs)).toFixed(1)} บล็อก`})},
  {id:'coins',r:/coin|money|earn|\bcash|เหรียญ|เงิน|ตัง/,a:()=>t('coins'),m:()=>say({en:`Everything pays ×${x1(rate())} right now: ×${x1(waveK())} from wave ${wave}${bonusOf(save.skin)?' and +'+pct(bonusOf(save.skin))+'% from your skin':''}. Next wave it's ×${x1(waveK(wave+1)*(1+bonusOf(save.skin,wave+1)))}. At Combo x20 that doubles, and Fever doubles it again.`,th:`ตอนนี้ทุกอย่างจ่าย ×${x1(rate())} มาจาก Wave ${wave} ×${x1(waveK())}${bonusOf(save.skin)?' กับสกิน +'+pct(bonusOf(save.skin))+'%':''} Wave หน้าจะเป็น ×${x1(waveK(wave+1)*(1+bonusOf(save.skin,wave+1)))} Combo x20 ได้เพิ่มเป็นสองเท่า แล้ว Fever คูณสองซ้ำอีก`})},
  {id:'stuck',r:/stuck|loop|frozen|won'?t move|ลูกบอลค้าง|บอลค้าง|บอลวน|ลูกบอลวน|ติดอยู่|ค้าง/,a:()=>t('stuck')},
  {id:'sound',r:/sound|music|audio|mute|volume|เสียง|เพลง/,a:()=>t('sound')+' '+say({en:'Or just tell me, for example "music off".',th:'หรือบอกฉันก็ได้ เช่น ปิดเพลง'})},
  {id:'trail',r:/trail|particle|หางลูก|หางบอล|หางมัน|เอฟเฟกต์|เอฟเฟค/,a:()=>say({en:'The trail follows the exact path of the ball, corners included. Each skin has its own: silk, bubbles, a twisting double line, melon stripes, rainbow and more. It grows with Combo and Fever. Trails and sparks are only for looks.',th:'หางลูกบอลวาดตามทางที่มันวิ่งจริงเป๊ะ รวมมุมตอนเด้งด้วย แต่ละสกินไม่เหมือนกันเลย มีผ้าไหม ฟองอากาศ เกลียวคู่ ลายแตงโม สายรุ้ง ยิ่ง Combo กับ Fever แรงยิ่งยาว สวยอย่างเดียวไม่มีผลกับพลังนะ'})},
  {id:'physics',r:/physic|ฟิสิกส์|สะท้อน|สปิน/,a:()=>say({en:'Balls bounce like light off a mirror, so the dotted aim line is exactly where the ball goes. Hitting a block at an angle adds a little spin that bends the path. Upgrading Bounce keeps more speed after each hit.',th:'ลูกบอลสะท้อนแบบกระจกเป๊ะ ๆ เส้นประตอนเล็งเลยตรงกับทางจริง ถ้าชนบล็อกแบบเฉียงจะติดสปินนิดหน่อยทำให้วิถีโค้ง ส่วนอัปเกรดเด้งช่วยให้เสียความเร็วน้อยลงหลังชน'})},
  {id:'save',r:/\bsave|cloud|account|log ?in|sign ?(in|up|out)|password|transfer|lose my|progress (gone|lost)|เซฟ|บันทึก|ข้อมูลหาย|คลาวด์|บัญชี|แอคเคาท์|แอคเคาน์|ล็อกอิน|เข้าสู่ระบบ|สมัคร|รหัสผ่าน|ย้ายเครื่อง/,a:()=>(Account.user?say({en:`You're signed in as ${Account.user.name||'your account'}. ${Account.status()}. Sign in on another device and you carry on from the same place.`,th:`เธอเข้าสู่ระบบเป็น ${Account.user.name||'บัญชีของเธอ'} อยู่ ${Account.status()} ไปเข้าสู่ระบบอีกเครื่องก็เล่นต่อจากเดิมได้เลย`}):Account.on?say({en:'The game saves by itself on this device. Make a free account and the save follows you to every device. Never type your password here in the chat, only on the account page.',th:'เกมเซฟเองในเครื่องนี้อยู่แล้ว ถ้าสมัครบัญชีฟรี เซฟจะตามไปทุกเครื่อง แต่อย่าพิมพ์รหัสผ่านในแชทนี้นะ ใส่ในหน้าบัญชีเท่านั้น'}):say({en:'The game saves by itself in this browser, so clearing the browser data erases it. To move to another device, copy the transfer code on the saves page.',th:'เกมเซฟเองในเบราว์เซอร์นี้ ถ้าล้างข้อมูลเบราว์เซอร์ เซฟจะหาย อยากย้ายเครื่องให้คัดลอกโค้ดย้ายเซฟในหน้าเซฟ'})),c:()=>ch('account','can','play')},
  {id:'tech',r:/who (made|built|created|developed|wrote)|creator|developer|\btech|engine|made with|written in|ผู้สร้าง|ใครสร้าง|ใครทำ|สร้างโดย|เทคโนโลยี|เขียนด้วย|เอนจิน/,e:'thinking',a:()=>t('tech')},
  {id:'how',r:/how (do|to) (i |you )?(play|aim|shoot|start)|how to|controls?|tutorial|\baim\b|เล่นยังไง|วิธีเล่น|สอนเล่น|เล็ง|ยิงยังไง|ปุ่ม/,a:()=>t('how'),m:()=>say({en:'Holding an upgrade key buys again and again. Auto keeps shooting along your last aim. The pause button at the top right has sound, language and Restart wave.',th:'กดปุ่มอัปเกรดค้างไว้จะซื้อรัว ๆ ออโต้จะยิงซ้ำตามทิศที่เล็งล่าสุด ส่วนปุ่มหยุดขวาบนมีเสียง ภาษา และเริ่ม Wave ใหม่'})}
 ];
 const UPR={p:/power|damage|พลัง|ดาเมจ/,s:/\bspeed|ความเร็ว|อัปเกรดเร็ว|สปีด|เร็ว/,b:/bounce|เด้ง/,n:/\bballs?\b|จำนวน|บอล/,x:/crit|คริ/,c:/coins?|เหรียญ/};
 const EFF={p:n=>say({en:`${+dmgAt(n).toFixed(2)} damage per hit`,th:`ดาเมจ ${+dmgAt(n).toFixed(2)} ต่อการชน`}),s:n=>say({en:`speed ${+spdAt(n).toFixed(1)}, reload ${(reloadAt(n)/1000).toFixed(2)}s`,th:`ความเร็ว ${+spdAt(n).toFixed(1)} คูลดาวน์ ${(reloadAt(n)/1000).toFixed(2)} วิ`}),b:n=>say({en:`${Math.round(restAt(n)*100)}% speed kept after a hit`,th:`เก็บความเร็วหลังชน ${Math.round(restAt(n)*100)}%`}),c:n=>say({en:`coins worth ${cvalAt(n)}`,th:`ค่าเหรียญ ${cvalAt(n)}`}),n:n=>say({en:`${1+n} ball${n?'s':''} per shot`,th:`ยิงครั้งละ ${1+n} ลูก`}),x:n=>say({en:`${Math.round(critAt(n)*100)}% chance of x${+critXAt(n).toFixed(2)} damage`,th:`โอกาสดาเมจ ×${+critXAt(n).toFixed(2)} ${Math.round(critAt(n)*100)}%`})};
 function upInfo(k){
  const u=U(k),lv=save.lv[k],c=cost(u);
  if(isMax(u))return R_(say({en:`${nm(k)} is maxed at Lv ${lv}: ${EFF[k](lv)}. A rebirth raises the limit to ${capOf(u,save.rb+1)}.`,th:`${nm(k)}เต็มแล้วที่ Lv ${lv}: ${EFF[k](lv)} รีเบิร์ธแล้วจะไปได้ถึง Lv ${capOf(u,save.rb+1)}`}),'happy');
  const ok=save.coins>=c;ask=ok?{do:()=>bought(k,ACT.buy(k,1))}:null;
  return R_(say({en:`${nm(k)} is Lv ${lv}: ${EFF[k](lv)}. The next level gives ${EFF[k](lv+1)} for ${fmt(c)} coins. `,th:`${nm(k)} Lv ${lv}: ${EFF[k](lv)} เลเวลถัดไปได้${EFF[k](lv+1)} ราคา ${fmt(c)} เหรียญ `})+(ok?say({en:'You can afford it. Shall I buy it?',th:'เงินพอนะ ให้ซื้อเลยไหม'}):say({en:`You need ${fmt(c-save.coins)} more.`,th:`ขาดอีก ${fmt(c-save.coins)}`})),'thinking',ok?ch('yes','no'):undefined);
 }
 const bought=(k,r)=>r.bought?R_(say({en:`Done! ${nm(k)} +${r.bought}, now Lv ${r.level}: ${EFF[k](r.level)}. Spent ${fmt(r.spent)} coins, ${fmt(save.coins)} left.`,th:`จัดให้แล้ว! ${nm(k)} +${r.bought} ตอนนี้ Lv ${r.level}: ${EFF[k](r.level)} ใช้ไป ${fmt(r.spent)} เหลือ ${fmt(save.coins)} เหรียญ`}),'happy'):
  isMax(U(k))?R_(say({en:`${nm(k)} is already maxed out. Rebirth to raise the limit.`,th:`${nm(k)}เต็มแล้วนะ รีเบิร์ธแล้วจะอัปต่อได้`}),'happy'):R_(say({en:`Not enough coins. ${nm(k)} costs ${fmt(cost(U(k)))} and you have ${fmt(save.coins)}.`,th:`เงินไม่พออ่ะ ${nm(k)}ราคา ${fmt(cost(U(k)))} แต่มีอยู่ ${fmt(save.coins)}`}),'sorry');

 /* ---------- small games ---------- */
 const RPS=[['rock','ค้อน','✊'],['paper','กระดาษ','✋'],['scissors','กรรไกร','✌️']];
 const rpsChips=()=>RPS.map(r=>[r[2]+' '+(L==='th'?r[1]:r[0]),L==='th'?r[1]:r[0]]);
 /* [question, right answer, two wrong ones] */
 const quizBank=()=>[[{en:'How many seconds does Fever last?',th:'Fever นานกี่วินาที'},FEVER_MS/1000,5,12],[{en:'A boss shows up every how many waves?',th:'บอสโผล่มาทุกกี่ Wave'},5,3,10],[{en:'How many pulls can you hold at most?',th:'เก็บการดึงลูกบอลไว้ได้สูงสุดกี่ครั้ง'},POKES,1,5],[{en:'How many seconds do you have to keep a Combo alive?',th:'Combo อยู่ได้กี่วินาทีถ้าไม่มีบล็อกแตกเพิ่ม'},COMBO_T,1,6],[{en:'A crit multiplies damage by how much?',th:'คริตคูณดาเมจกี่เท่า'},3,2,5],[{en:'How many times tougher is a heavy block?',th:'บล็อกตัวหนัก HP เป็นกี่เท่าของธรรมดา'},3,2,4],[{en:'How many ball skins are there?',th:'เกมนี้มีสกินลูกบอลกี่แบบ'},SKINS.length,5,12],[{en:'What percent coin bonus does each Combo add?',th:'Combo แต่ละขั้นเพิ่มเหรียญกี่ %'},5,2,10]];
 function quizNext(){
  const Q=quizBank();let i;do i=Math.floor(Math.random()*Q.length);while(game.used.includes(i));game.used.push(i);game.a=Q[i][1];
  return{q:say(Q[i][0]),c:Q[i].slice(1).sort((a,b)=>a-b).map(x=>[String(x),String(x)])};
 }
 function playGame(s){
  if(/\b(stop|quit|exit|enough)\b|เลิก|พอแล้ว|หยุดเล่น|ไม่เล่น/.test(s)){const g=game;game=null;return R_(g.t==='num'?say({en:`Okay! It was ${g.n}, by the way.`,th:`โอเค! เฉลยให้ว่าเลขคือ ${g.n}`}):say({en:'Okay, good game!',th:'โอเค สนุกดีนะ!'}),'happy')}
  if(game.t==='rps'){
   const i=RPS.findIndex(r=>s.includes(r[0])||s.includes(r[1])||s.includes(r[2]));if(i<0)return null;const b=Math.floor(Math.random()*3),d=(i-b+3)%3;if(d===1)game.w++;if(d===2)game.l++;const N=L==='th'?1:0,sc=game.w+'-'+game.l;
   return R_(d===0?say({en:`I picked ${RPS[b][0]} too. A draw! Score ${sc}.`,th:`ฉันก็ออก${RPS[b][N]} เสมอ! สกอร์ ${sc}`}):d===1?say({en:`I picked ${RPS[b][0]}. You win! Score ${sc}. Again?`,th:`ฉันออก${RPS[b][N]} เธอชนะ! สกอร์ ${sc} เอาอีกตาดิ`}):say({en:`I picked ${RPS[b][0]}. My point! Score ${sc}. Again?`,th:`ฉันออก${RPS[b][N]} ฉันชนะ! สกอร์ ${sc} แก้มือไหม`}),d===1?'sorry':'happy',[...rpsChips(),say({en:['Stop','stop'],th:['พอแล้ว','พอแล้ว']})]);
  }
  const m=/\d+/.exec(s);if(!m)return null;const v=+m[0];
  if(game.t==='num'){
   game.k++;if(v===game.n){const k=game.k;game=null;return R_(say({en:`Yes! ${v}, in ${k} guess${k>1?'es':''}. ${k<=5?'Sharp!':'Got there!'}`,th:`ถูกเผง! ${v} ทายไป ${k} ครั้ง ${k<=5?'โคตรแม่น':'ในที่สุด!'}`}),'happy',ch('num','rps','play'))}
   const near=Math.abs(v-game.n)<=3;return R_(v<game.n?say({en:near?'Higher, but so close!':'Higher!',th:near?'มากกว่านี้ แต่ใกล้มากกก':'มากกว่านี้!'}):say({en:near?'Lower, but so close!':'Lower!',th:near?'น้อยกว่านี้ แต่ใกล้มากกก':'น้อยกว่านี้!'}),'thinking',[say({en:['Give up','stop'],th:['ยอมแล้ว','พอแล้ว']})]);
  }
  const ok=v===game.a,was=game.a;if(ok)game.w++;const h=ok?say({en:'Correct! ',th:'ถูกต้อง! '}):say({en:`Not quite, it's ${was}. `,th:`ยังไม่ใช่ เฉลยคือ ${was} `});
  if(++game.i>=4){const w=game.w;game=null;return R_(h+say({en:`That's ${w} out of 4. `,th:`จบแล้ว ได้ ${w} เต็ม 4 `})+(w===4?say({en:'Perfect!',th:'เทพเกิน!'}):say({en:'Want another round?',th:'เอาอีกรอบไหม'})),w>1?'happy':'sorry',ch('quiz','coach','play'))}
  const n=quizNext();return R_(h+n.q,ok?'happy':'thinking',n.c);
 }

 /* ---------- arithmetic, by hand: no eval ---------- */
 function calc(s){
  s=s.replace(/(\d+(?:\.\d+)?)\s*(?:%|เปอร์เซ็นต์|percent)\s*(?:of|ของ)\s*(\d+(?:\.\d+)?)/g,'($1/100*$2)').replace(/บวก|plus/g,'+').replace(/ลบ|minus/g,'-').replace(/คูณ|times|×/g,'*').replace(/หาร(?:ด้วย)?|divided by|÷/g,'/').replace(/(\d)\s*x\s*(?=[\d(])/g,'$1*').replace(/(\d),(?=\d{3})/g,'$1');
  const m=/[\d(.\-][\d\s+\-*/().^]*[\d)]/.exec(s);if(!m||!/\d\s*[+\-*/^)]\s*[\d(\-]/.test(m[0]))return null;const e=m[0].replace(/\s+/g,'');let i=0;
  const at=()=>{if(e[i]==='-'){i++;return-at()}if(e[i]==='('){i++;const v=add();if(e[i]!==')')throw 0;i++;return v}const q=/^\d*\.?\d+/.exec(e.slice(i));if(!q)throw 0;i+=q[0].length;return+q[0]},pw=()=>{const a=at();if(e[i]==='^'){i++;return Math.pow(a,pw())}return a},mul=()=>{let a=pw();while(e[i]==='*'||e[i]==='/'){const o=e[i++],b=pw();a=o==='*'?a*b:a/b}return a},add=()=>{let a=mul();while(e[i]==='+'||e[i]==='-'){const o=e[i++],b=mul();a=o==='+'?a+b:a-b}return a};
  try{const v=add();return i===e.length?{e,v}:null}catch(x){return null}
 }

 /* ---------- small talk ---------- */
 const TALK=[
  {r:/^(hi|hello|hey|yo|sup|สวัสดี|ดี|โย่|ไง|ว่าไง|ฮัลโหล)\b|^(สวัสดี|ฮัลโหล|ว่าไง|โย่)/,g:1},
  {r:/thank|\bthx\b|\bty\b|ขอบคุณ/,a:{en:['Anytime!','You got it!','Happy to help.'],th:['ด้วยความยินดี!','จัดไป!','เรื่องเล็ก เรียกได้ตลอด']}},
  {r:/how are you|how'?s it going|สบายดีไหม|เป็นยังไงบ้าง|เป็นไงบ้าง/,a:{en:['Great! I get to watch blocks explode all day. You?','All good in here. How are you doing?'],th:['ดีสุด ๆ ได้ดูบล็อกระเบิดทั้งวัน แล้วเธอล่ะ','สบายดี เธอเป็นไงบ้างวันนี้']}},
  {r:/are you (an? )?(ai|bot|robot|human|real|chatgpt|claude)|เป็น\s*(บอท|คน|ai|เอไอ|หุ่นยนต์)|คนจริงไหม|ใช่คนไหม/,a:{en:["I'm a program, not a person. On this page I run fully inside your browser with rules and the game's real numbers, no big AI model behind me."],th:['ฉันเป็นโปรแกรม ไม่ใช่คนนะ บนหน้าเว็บนี้ฉันทำงานในเบราว์เซอร์ล้วน ๆ ใช้กฎกับตัวเลขจริงของเกม ไม่ได้มีโมเดล AI ใหญ่อยู่ข้างหลัง']},e:'thinking'},
  {r:/who are you|your name|\bbobai\b|เธอคือใคร|เธอชื่อ|แกชื่อ|นายชื่อ|คุณชื่อ|คุณคือใคร|นายเป็นใคร|แกเป็นใคร/,a:{en:["I'm BOBAI, the assistant of Bounce Factory. I explain, I buy upgrades, I lose at rock paper scissors."],th:['ฉันชื่อ BOBAI ผู้ช่วยประจำ Bounce Factory อธิบายเกมได้ ซื้ออัปเกรดให้ได้ เป่ายิ้งฉุบแพ้ก็ได้']}},
  {r:/what can you do|\bhelp\b|menu|ทำอะไรได้|ช่วยอะไรได้|เมนู|ช่วยด้วย|^ช่วย/,a:{en:['Explain anything in this game, coach you from your real numbers, buy upgrades, claim goals, change skins, flip Auto, music, sound and vibration, restart the wave, do sums, tell the time, and play quiz, guess the number or rock paper scissors. Just type it.'],th:['อธิบายทุกอย่างในเกม โค้ชจากตัวเลขจริงของเธอ ซื้ออัปเกรด รับภารกิจ เปลี่ยนสกิน เปิดปิดออโต้ เพลง เสียง สั่น เริ่ม Wave ใหม่ คิดเลข บอกเวลา แล้วก็เล่นควิซ ทายเลข เป่ายิ้งฉุบ พิมพ์สั่งมาได้เลย']}},
  {r:/\b(joke|funny)\b|มุก|ตลก|ขำ ๆ|เล่าเรื่อง/,a:{en:['Why did the ball go to therapy? It kept hitting a wall.','My favourite music? Anything with a good bounce.','I asked a heavy block to lighten up. It took three hits.','Why are bomb blocks bad at secrets? They always blow it.','The boss has one eye. I told him to look on the bright side. He only has the one.'],th:['ทำไมลูกบอลต้องไปหาหมอ เพราะชีวิตมันเจอแต่กำแพง','บล็อกอะไรเก็บความลับไม่เคยอยู่ บล็อกระเบิด แตกทุกเรื่อง','บอสมีตาเดียว เลยมองเธอไม่ค่อยขาด','ลูกบอลอกหักทำไง ก็เด้งออกมาสิ','บล็อกตัวหนักไปฟิตเนส เทรนเนอร์บอกเบา ๆ หน่อย มันบอก ก็บอกว่าหนักไง']}},
  {r:/ฮ่า|555|\b(lol|lmao|haha+|hehe)\b/,a:{en:['Heh. Got more where that came from.','Glad that landed!'],th:['5555 ขำด้วย','ขำอะไรอ่ะ เล่าบ้าง']}},
  {r:/love you|like you|cute|รักนะ|ชอบเธอ|น่ารัก|ชอบแก/,a:{en:["Aw, thank you! I'm a little cartoon in a game, but that's sweet."],th:['เขินเลย ขอบคุณนะ! ฉันเป็นแค่ตัวการ์ตูนในเกม แต่ดีใจอยู่ดี']}},
  {r:/\b(good|great|nice|awesome|cool|smart|amazing)\b|เก่ง|เจ๋ง|เท่(?!า)|สุดยอด|ดีมาก|โคตรดี|เยี่ยม/,a:{en:['Thanks! You too.','Look at us, a good team.'],th:['ขอบใจ! เธอก็เก่ง','ทีมเรานี่มันดีจริง']}},
  {r:/stupid|dumb|useless|\bbad\b|suck|โง่|กาก|ห่วย|ไร้ประโยชน์|ควาย|ปัญญาอ่อน/,a:{en:["Fair, I'm a small brain in a game. Tell me what went wrong and I'll try again."],th:['ยอมรับ สมองฉันเล็กจริง บอกหน่อยว่าตอบตรงไหนไม่โอเค เดี๋ยวลองใหม่']},e:'sorry'},
  {r:/\bsad\b|tired|give up|too hard|frustrat|lonely|เศร้า|เหนื่อย|ท้อ|เครียด|เหงา|ยากไป|ยากเกิน|หัวร้อน/,a:{en:["That sounds rough. Take a breather, nothing here runs away. Want an easier plan for this wave, or just to chat?"],th:['ฟังดูหนักนะ พักก่อนก็ได้ เกมไม่หนีไปไหน อยากได้แผนง่าย ๆ สำหรับ Wave นี้ หรือแค่อยากคุยเล่น']},e:'verysad',c:['coach','joke','play']},
  {r:/bored|เบื่อ|ว่าง/,a:{en:['Boredom fix: quiz, guess the number, or rock paper scissors. Pick one!'],th:['แก้เบื่อกัน ควิซ ทายเลข หรือเป่ายิ้งฉุบ เลือกมา!']},c:['quiz','num','rps']},
  {r:/weather|news|อากาศ|ฝนตก|ข่าว|หุ้น|ราคาทอง|หวย/,a:{en:["I can't look things up from here, so I don't know. I'm only connected to this game."],th:['ฉันออกไปเช็กข้อมูลข้างนอกไม่ได้ เลยตอบไม่ได้นะ ฉันต่ออยู่กับเกมนี้อย่างเดียว']},e:'sorry'},
  {r:/favou?rite|ชอบอะไร|ชอบสี|ชอบสกิน/,a:{en:['The Stripe skin. It leaves a watermelon trail.','Bomb blocks. No contest.'],th:['ชอบสกินลายทาง หางมันเป็นสีแตงโม','บล็อกระเบิดสิ ไม่ต้องคิด']}},
  {r:/กินข้าว|หิว|hungry|eat/,a:{en:["I don't eat, but coins look delicious. Go grab something if you're hungry!"],th:['ฉันไม่ต้องกิน แต่เหรียญดูน่าอร่อยอยู่ ถ้าหิวไปหาอะไรกินก่อนนะ']}},
  {r:/\b(bye|goodbye|see ya|see you|cya|good ?night)\b|บาย|ลาก่อน|ไปก่อน|ไปแล้ว|ฝันดี|ไปนอน/,a:{en:['See you! May your Combo never end.'],th:['ไว้เจอกัน! ขอให้ Combo ไม่มีวันจบ']},e:'bye'},
  {r:/^(ok|okay|yes|yeah|yep|no|nope|sure|k|โอเค|ใช่|ได้|ไม่|เอาเลย|จัดไป|อืม|อือ|เค|ครับ|ค่ะ|คับ|จ้า)[\s.!]*$/,a:{en:['Okay! Anything else?','Got it. What next?'],th:['โอเค มีอะไรอีกไหม','รับทราบ เอาไงต่อดี']}}
 ];

 const YES=/^(yes|yeah|yep|sure|ok|okay|do it|go|please|y)\b|^(เอา|ใช่|ได้|โอเค|ตกลง|จัด|ซื้อ|รับ|อือ|อืม|เค)/,NO=/^(no|nope|nah|cancel|n)\b|^(ไม่|ยกเลิก|อย่า)/;
 const TOG=[['auto',/\bauto|ออโต้|อัตโนมัติ|ยิงเอง/],['sfx',/talking|voice|เสียงพูด|เสียงเธอ|เสียงแก|เสียงบ็อบ/],['m',/music|song|เพลง|ดนตรี/],['s',/sound|sfx|เสียง/],['h',/vibrat|haptic|สั่น/],['motion',/reduce motion|ลดการเคลื่อนไหว|ลดเอฟเฟกต์|ลดแสง/]];
 const TN={auto:{en:'Auto',th:'ออโต้'},sfx:{en:'my talking sound',th:'เสียงพูดของฉัน'},m:{en:'music',th:'เพลง'},s:{en:'sound effects',th:'เสียงเอฟเฟกต์'},h:{en:'vibration',th:'สั่น'},motion:{en:'Reduce motion',th:'ลดการเคลื่อนไหว'}};

 const COLS=[[/navy|น้ำเงิน|กรม/,'#2342c9','navy','น้ำเงิน'],[/\bblue|ฟ้า/,'#2f9bff','blue','ฟ้า'],[/\bred\b|แดง/,'#ff3040','red','แดง'],[/orange|ส้ม/,'#ff7a1a','orange','ส้ม'],[/yellow|เหลือง/,'#ffd028','yellow','เหลือง'],[/\bgold|ทอง/,'#e8b023','gold','ทอง'],[/green|เขียว/,'#35c46a','green','เขียว'],[/\bteal|cyan|มิ้นต์|มิ้น/,'#12c8b4','teal','มิ้นต์'],[/purple|violet|ม่วง/,'#9a4dff','purple','ม่วง'],[/\bpink|ชมพู/,'#ff6fb5','pink','ชมพู'],[/brown|น้ำตาล/,'#9a6238','brown','น้ำตาล'],[/white|ขาว/,'#ffffff','white','ขาว'],[/black|(?<!น้)ดำ/,'#1b1f2b','black','ดำ'],[/\bgr[ae]y|เทา/,'#8b93a7','grey','เทา']];
 const NICK={gold:/เชอรี่|เชอร์รี่/,egg:/ไข่/,eye:/ลูกตา/,donut:/โดนัท/,melon:/แตงโม/,moon:/พระจันทร์/,disco:/ดิสโก้/};
 function command(s,raw){
  const polite=/(can|could|would) you|please|for me|ให้หน่อย|ได้ไหม|ช่วย|หน่อย/.test(s),q=!polite&&/\?|how |what|which|should|why|when|ยังไง|อะไร|ไหม|ทำไม|เท่าไ|เมื่อไ|คือ/.test(s);
  if(/(คุย|พูด|เปลี่ยน|ใช้).*(อังกฤษ|english)|(speak|switch|change|talk).*(english|อังกฤษ)/.test(s)){L='en';return R_('Okay, English it is!','happy',suggest('en'),()=>ACT.lang('en'))}
  if(/(คุย|พูด|เปลี่ยน|ใช้).*(ไทย|thai)|(speak|switch|change|talk).*(thai|ไทย)/.test(s)){L='th';return R_('ได้เลย คุยไทยกัน!','happy',suggest('th'),()=>ACT.lang('th'))}
  if(!q||/เปิด|ปิด/.test(s)&&!/ยังไง|คือ/.test(s)){
   const off=/\boff\b|disable|\bmute|\bstop\b|turn down|(?<!เ)ปิด|หยุด|ไม่เอา/.test(s)&&!/unmute/.test(s),on=!off&&/\bon\b|enable|unmute|\bstart\b|เปิด/.test(s);
   if(on||off){const hit=TOG.filter(([k,r])=>r.test(s)&&!(k==='s'&&/เสียงพูด|เสียงเธอ|talking/.test(s)));
    if(hit.length){for(const [k] of hit)ACT.toggle(k,on);const n=hit.map(([k])=>say(TN[k])).join(say({en:' and ',th:'กับ'}));return R_(say({en:`Done, ${n} ${on?'on':'off'}.`,th:`${on?'เปิด':'ปิด'}${n}ให้แล้ว`})+(hit[0][0]==='auto'&&on?say({en:' It will keep shooting along your last aim.',th:' มันจะยิงซ้ำตามทิศที่เล็งล่าสุดนะ'}):''),'happy',hit[0][0]==='auto'?ch('play','coach'):undefined)}}
  }
  if(/restart|เริ่ม.{0,8}ใหม่|รีสตาร์ท|รีเซ็ต|reset/.test(s)&&!q){
   if(/all|everything|game|save|data|ทั้งหมด|ทั้งเกม|เซฟ|ข้อมูล|ตั้งแต่ต้น/.test(s))return R_(say({en:"I can't wipe your whole save from here, only restart this wave. To erase everything, clear this site's data in your browser. That can't be undone.",th:'ล้างเซฟทั้งหมดฉันทำให้ไม่ได้นะ ทำได้แค่เริ่ม Wave นี้ใหม่ ถ้าอยากล้างจริง ๆ ต้องลบข้อมูลเว็บนี้ในเบราว์เซอร์ และกู้คืนไม่ได้'}),'thinking');
   ask={do:()=>R_(say({en:'Fresh blocks are up. Good luck!',th:'จัดบล็อกชุดใหม่ให้แล้ว ลุย!'}),'happy',ch('play'),()=>{ACT.restart();ACT.play()})};return R_(say({en:`Restart wave ${hudWave}? Coins and upgrades stay.`,th:`เริ่ม Wave ${hudWave} ใหม่เลยไหม เหรียญกับอัปเกรดไม่หายนะ`}),'thinking',ch('yes','no'))}
  if(/claim|collect|เคลม|รับ.{0,6}(รางวัล|ภารกิจ|เหรียญ)|รับให้/.test(s)&&!q){const r=ACT.claim();return r.claimed?R_(say({en:`Claimed ${r.claimed}: +${fmt(r.coins)} coins! New goals are in.`,th:`รับให้แล้ว ${r.claimed} อัน ได้ +${fmt(r.coins)} เหรียญ! ภารกิจใหม่มาแทนแล้ว`}),'happy',ch(...(affordable()?['best']:[]),'play')):R_(say({en:'No goal is finished yet. ',th:'ยังไม่มีอันไหนเสร็จเลย '})+save.goals.map(g=>gt2('g_'+g.id,{n:fmt(g.n)})+' '+fmt(g.p)+'/'+fmt(g.n)).join(', '),'sorry')}
  /* ball colours: "make the ball purple", "เปลี่ยนหางเป็นสีฟ้า", "ball #ff00aa" */
  const hx=/#([0-9a-f]{6}|[0-9a-f]{3})\b/i.exec(raw),part=/trail|หาง/.test(s)?'trail':/pattern|ลาย(?!ทาง)/.test(s)?'pattern':/\bball|ลูกบอล|บอล|ลูก/.test(s)?'ball':'';
  if((part||/colou?r|สี/.test(s)&&/เปลี่ยน|change|make/.test(s))&&!q&&!/block|บล็อก|skin|สกิน/.test(s)){const cl=COLS.find(x=>x[0].test(s));if(hx||cl){ACT.color(part||'ball',hx?hx[0]:cl[1]);const n=hx?hx[0]:L==='th'?'สี'+cl[3]:cl[2],w=say({ball:{en:'ball',th:'ลูกบอล'},pattern:{en:'pattern',th:'ลาย'},trail:{en:'trail',th:'หาง'}}[part||'ball']);return R_(say({en:`Your ${w} is ${n} now, on your own design. Want to fine-tune it?`,th:`เปลี่ยน${w}เป็น${n}ให้แล้ว อยู่ในลูกที่ออกแบบเองนะ อยากปรับละเอียดไหม`}),'happy',ch('design','play'))}}
  if(/colou?r picker|design|my own (ball|skin)|custom|ออกแบบ|สกินเอง|เลือกสี|ปรับสี|เปลี่ยนสี|แก้สี/.test(s)&&!q)return R_(say({en:'Opening the ball designer.',th:'พาไปหน้าออกแบบลูกบอลเลย'}),'happy',undefined,()=>ACT.sheet('skins',true));
  /* skins by name */
  const sk=SKINS.find(k=>s.includes(k.id)||(NICK[k.id]&&NICK[k.id].test(s))||Object.values(TXT).some(T=>{const n=(T['sk_'+k.id]||'').toLowerCase();return n&&s.includes(n)}));
  if(sk&&(/skin|สกิน/.test(s)||/wear|put on|change|switch|equip|ใส่|เปลี่ยน/.test(s))){const n=gt2('sk_'+sk.id),r=ACT.skin(sk.id,/buy|ซื้อ/.test(s));
   if(r.ok)return R_(say({en:`${n} is on. Watch its trail!`,th:`ใส่${n}ให้แล้ว ไปดูหางมันสิ`}),'happy',ch('play'));
   if(r.can){ask={do:()=>{ACT.skin(sk.id,true);return R_(say({en:`Bought and wearing ${n}!`,th:`ซื้อแล้วใส่${n}ให้เลย!`}),'happy',ch('play'))}};return R_(say({en:`You don't own ${n} yet. It costs ${fmt(r.cost)}. Buy it?`,th:`ยังไม่มี${n}นะ ราคา ${fmt(r.cost)} เหรียญ ซื้อเลยไหม`}),'thinking',ch('yes','no'))}
   return R_(say({en:`${n} costs ${fmt(r.cost)} and you have ${fmt(save.coins)}. Not yet!`,th:`${n}ราคา ${fmt(r.cost)} แต่มีอยู่ ${fmt(save.coins)} ยังไม่ถึงนะ`}),'sorry')}
  /* upgrades */
  const verb=/\b(buy|upgrade|level up|get me|max out|max)\b|ซื้อ|อัป|อัพ|ปั๊ม/.test(s),keys_=Object.keys(UPR).filter(k=>UPR[k].test(s));
  if(verb&&!q){
   if(keys_.length){const m=/\d+/.exec(s),n=/\bmax|เต็ม|หมด|รัว/.test(s)?999:m?Math.min(999,+m[0]):1;if(keys_.length===1)return bought(keys_[0],ACT.buy(keys_[0],n));const out=keys_.map(k=>[k,ACT.buy(k,n)]).filter(x=>x[1].bought);return out.length?R_(say({en:'Bought ',th:'ซื้อให้แล้ว '})+out.map(x=>nm(x[0])+' +'+x[1].bought).join(', ')+say({en:`. ${fmt(save.coins)} coins left.`,th:` เหลือ ${fmt(save.coins)} เหรียญ`}),'happy'):bought(keys_[0],{bought:0})}
   if(polite||/every|all|best|auto|spend|ทั้งหมด|หมด|เลย|คุ้ม/.test(s)){const r=ACT.buyBest();return r.n?R_(say({en:`Done: ${list(r.got)}. Spent ${fmt(r.spent)}, ${fmt(save.coins)} left. I spread it so nothing lags behind.`,th:`จัดให้แล้ว: ${list(r.got)} ใช้ไป ${fmt(r.spent)} เหลือ ${fmt(save.coins)} กระจายให้โตไปพร้อมกันนะ`}),'happy',ch('play','coach')):R_(BobChat.nextUp(L).text,'sorry')}
  }
  if(/\b(open|show)\b|เปิด|พาไป|ขอดูหน้า/.test(s)&&!q){const tab=/account|บัญชี|เซฟ/.test(s)?'account':/rebirth|รีเบิร์ธ/.test(s)?'rebirth':/goal|ภารกิจ/.test(s)?'goals':/skin|สกิน/.test(s)?'skins':'';if(tab)return R_(say({en:'Opening it now.',th:'กำลังพาไปเลย'}),'happy',undefined,()=>ACT.sheet(tab))}
  if(/back to (the )?game|let'?s play$|close (the )?chat|กลับไปเล่น|ไปเล่นต่อ|เล่นต่อ|ปิดแชท|ไปเล่นกัน/.test(s))return R_(say({en:"Let's go!",th:'ลุยกันเลย!'}),'bye',undefined,ACT.play);
  if(/(shoot|fire|launch) for me|ยิงให้/.test(s)){ACT.toggle('auto',true);return R_(say({en:'I turned Auto on. It shoots by itself from now on.',th:'เปิดออโต้ให้แล้ว จากนี้มันยิงเองเลย'}),'happy',ch('play'))}
  return null;
 }

 function think(raw,l){
  L=l;const s=clean(raw);
  if(/suicid|kill myself|want to die|end my life|self.?harm|ฆ่าตัวตาย|อยากตาย|ไม่อยากอยู่แล้ว|ไม่อยากมีชีวิต|ทำร้ายตัวเอง/.test(s))return R_(say({en:"I'm really glad you said that, and I'm taking it seriously. I'm only a small game character, so please talk to a real person now: someone you trust, a crisis line, or your local emergency number if you might be in danger. You matter more than any game.",th:'ขอบคุณที่บอกนะ ฉันจริงจังกับเรื่องนี้ ฉันเป็นแค่ตัวละครในเกม เลยอยากให้คุยกับคนจริง ๆ ตอนนี้เลย จะเป็นคนที่ไว้ใจ หรือสายด่วนสุขภาพจิต 1323 ก็ได้ ถ้าอยู่ในอันตรายโทร 1669 เธอสำคัญกว่าเกมไหน ๆ'}),'verysad',[]);
  if(ask){const a=ask;ask=null;if(YES.test(s)&&s.length<24)return a.do();if(NO.test(s)&&s.length<24)return R_(say({en:'Okay, leaving it.',th:'โอเค ไม่ทำนะ'}),'happy')}
  if(game){const r=playGame(s);if(r)return r}
  if(/rock.{0,3}paper|\brps\b|เป่ายิ้งฉุบ|เป่ายิงฉุบ/.test(s)){game={t:'rps',w:0,l:0};return R_(say({en:"You're on. Rock, paper or scissors?",th:'มา! ค้อน กรรไกร หรือกระดาษ'}),'happy',rpsChips())}
  if(/guess (the|my|a) number|number game|ทายเลข|ทายตัวเลข/.test(s)){game={t:'num',n:1+Math.floor(Math.random()*50),k:0};return R_(say({en:"I'm thinking of a number from 1 to 50. Go!",th:'ฉันคิดเลขไว้ในใจ 1 ถึง 50 ทายมาเลย!'}),'thinking',[['10','10'],['25','25'],['40','40']])}
  if(/quiz|trivia|ควิซ|ถามคำถามฉัน|ทดสอบฉัน/.test(s)){game={t:'quiz',i:0,w:0,used:[],a:0};const n=quizNext();return R_(say({en:'Four questions! ',th:'4 ข้อ พร้อมนะ! '})+n.q,'thinking',n.c)}
  /* names */
  let m=/(?:my name is|call me|name'?s)\s+([a-zก-๙][\wก-๙'-]{0,19})/i.exec(raw)||/(?:เรียก(?:ผม|ฉัน|เรา|หนู|กู)?ว่า|(?:ผม|ฉัน|เรา|หนู|กู)ชื่อ)\s*([^\s]{1,20})/.exec(raw);
  if(m&&!/อะไร|ไร$|what/i.test(m[1])){mem.name=m[1].replace(/(ครับ|ค่ะ|คับ|นะ|จ้า|เอง|อะ)+$/,'')||m[1];keep();return R_(say({en:`Nice to meet you, ${mem.name}! I'll remember that on this device.`,th:`ยินดีที่ได้รู้จัก ${mem.name}! จะจำไว้ในเครื่องนี้เลย`}),'happy')}
  if(/what'?s my name|who am i|(ผม|ฉัน|เรา|หนู)ชื่อ(อะไร|ไร)|จำชื่อ/.test(s))return mem.name?R_(say({en:`You're ${mem.name}.`,th:`ชื่อ ${mem.name} ไง จำได้`}),'happy'):R_(say({en:"You haven't told me yet. What should I call you?",th:'ยังไม่เคยบอกเลย ให้เรียกว่าอะไรดี'}),'thinking');
  if(/forget my name|ลืมชื่อ/.test(s)){mem.name='';keep();return R_(say({en:'Forgotten.',th:'ลืมให้แล้ว'}),'happy')}
  const c=command(s,raw);if(c)return c;
  const k=calc(s);if(k&&isFinite(k.v))return R_(k.e.replace(/^\(([^()]*)\)$/,'$1').replace(/\*/g,' × ').replace(/\//g,' ÷ ').replace(/\+/g,' + ')+' = '+(+k.v.toFixed(6)).toLocaleString('en-US',{maximumFractionDigits:6}),'happy');if(k)return R_(say({en:"Dividing by zero? Even I won't do that.",th:'หารด้วยศูนย์เหรอ อันนี้ฉันก็ไม่ไหวนะ'}),'thinking');
  if(/what time|current time|กี่โมง|เวลาเท่าไ/.test(s))return R_(say({en:'It is ',th:'ตอนนี้ '})+new Date().toLocaleTimeString(L==='th'?'th-TH':'en-US',{hour:'2-digit',minute:'2-digit'})+say({en:' on your device.',th:' ตามเวลาเครื่องเธอ'}),'happy');
  if(/what day|today'?s date|what.*date|วันนี้วัน|วันที่เท่าไ|วันอะไร/.test(s))return R_(new Date().toLocaleDateString(L==='th'?'th-TH':'en-US',{weekday:'long',day:'numeric',month:'long',year:'numeric'}),'happy');
  if(/flip a coin|coin flip|โยนเหรียญ|หัวก้อย|หัวหรือก้อย/.test(s))return R_(Math.random()<.5?say({en:'Heads!',th:'ออกหัว!'}):say({en:'Tails!',th:'ออกก้อย!'}),'happy');
  if(/roll (a )?di[ce]e?|ทอยเต๋า|ทอยลูกเต๋า/.test(s))return R_(say({en:'You rolled a ',th:'ทอยได้ '})+(1+Math.floor(Math.random()*6))+'!','happy');
  /* coaching, upgrades, topics */
  const tips=/\btips?\b|advice|strateg|coach|can'?t (beat|pass|win|clear)|(beat|win|pass) (this|the|a)|get better|เทคนิค|ทริค|ผ่านไม่ได้|ไม่ผ่าน|เอาชนะ|เก่งขึ้น|โค้ช|วิเคราะห์|ทำยังไงดี|แผน/;
  if(tips.test(s)){topic='coach';return coach(/boss|บอส/.test(s))}
  const info=/price|cost|how much|what (does|is)|level|\blv\b|do(es)?\b|worth|ราคา|เท่าไ|ทำอะไร|คืออะไร|คือ|ช่วยอะไร|เลเวล|ดีไหม|คุ้มไหม|อัป|upgrade/.test(s),ks=Object.keys(UPR).filter(k=>UPR[k].test(s)&&(k!=='c'||/upgrade|อัป|level|เลเวล/.test(s))&&(k!=='n'||/upgrade|อัป|more|price|cost|เพิ่ม|จำนวน|ราคา/.test(s))&&(k!=='s'||!/fever|boss|บอส/.test(s)));
  if(ks.length===1&&info){topic='up:'+ks[0];return upInfo(ks[0])}
  if(/upgrade|should i (buy|get)|what.*buy|recommend|อัป|อัพ|ซื้ออะไร|ควรซื้อ|แนะนำ/.test(s)){topic='upgrade';const r=BobChat.nextUp(L);return R_(r.text,r.emo,ch(...(affordable()?['best']:[]),'coach'))}
  if(topic&&s.length<34&&/^(more|why|and|then|go on|really|tell me more|what else|explain|detail|แล้ว|ทำไม|ต่อ|ขยาย|อีก|บอก|ละเอียด|ยังไง|จริงเหรอ|จริงดิ|เพิ่มเติม)/.test(s)){
   if(topic==='coach'||topic==='upgrade')return coach();const T=TOPICS.find(x=>x.id===topic);if(T&&T.m&&depth<1){depth++;return R_(T.m(),'thinking',ch('coach','can'))}
   if(T)return R_(say({en:"That's everything I know about that one. Want something else?",th:'เรื่องนี้ฉันรู้แค่นี้แหละ ถามเรื่องอื่นต่อได้เลย'}),'happy')}
  const small=TALK.find(x=>x.r.test(s)),tp=TOPICS.filter(x=>x.r.test(s));
  if(tp.length&&!(small&&!small.g&&/joke|มุก|favou?rite|ชอบ/.test(s))){
   const a=tp[0],two=tp[1]&&/\band\b|&|และ|กับ|แล้วก็|,/.test(s)?tp[1]:null;topic=a.id;depth=0;
   return R_(a.a()+(two?' '+two.a():''),a.e||'happy',a.c?a.c():a.m?ch('more',a.id==='boss'?'coach':'can','play'):undefined)}
  if(small){topic='';if(small.g){const g=greet(L);return g}return R_(pick('t'+TALK.indexOf(small),say(small.a)),small.e||'happy',small.c?ch(...small.c):undefined)}
  return R_(pick('unk',say({en:["I don't know that one. On this page I only know the game, plus sums, the time and a few small games.","That's outside my little brain, sorry. Ask me about the game, or give me something to do in it.","I'm not sure what you mean. Could you put it another way? Here's what I'm good at:"],th:['เรื่องนี้ฉันไม่รู้อ่ะ บนหน้าเว็บนี้ฉันรู้แค่เรื่องเกม คิดเลข บอกเวลา กับมินิเกมนิดหน่อย','เกินสมองน้อย ๆ ของฉันไป ขอโทษนะ ถามเรื่องเกมหรือสั่งงานในเกมได้เลย','ไม่แน่ใจว่าหมายถึงอะไร ลองพิมพ์อีกแบบได้ไหม หรือเลือกจากข้างล่างนี้']})),'sorry',ch('can','coach','quiz','joke'));
 }

 /* the same actions, handed to Claude when the page runs inside claude.ai */
 const tools=()=>[
  {name:'set_option',description:'Turn a game option on or off when the player asks for it.',inputSchema:{type:'object',properties:{option:{type:'string',enum:['auto','music','sound','vibration','reduce_motion','talking_sound']},on:{type:'boolean'}},required:['option','on']},execute:i=>ACT.toggle({auto:'auto',music:'m',sound:'s',vibration:'h',reduce_motion:'motion',talking_sound:'sfx'}[i.option],!!i.on)},
  {name:'buy_upgrades',description:'Spend the player\'s coins on upgrades. Only when the player asks. "balanced" spreads all affordable coins sensibly.',inputSchema:{type:'object',properties:{upgrade:{type:'string',enum:['power','speed','bounce','coins','balls','crit','balanced']},levels:{type:'integer',minimum:1,maximum:999}},required:['upgrade']},execute:i=>i.upgrade==='balanced'?ACT.buyBest():ACT.buy({power:'p',speed:'s',bounce:'b',coins:'c',balls:'n',crit:'x'}[i.upgrade],Math.max(1,Math.min(999,i.levels|0||1)))},
  {name:'claim_goals',description:'Collect the coins of every finished goal.',inputSchema:{type:'object',properties:{}},execute:()=>ACT.claim()},
  {name:'wear_skin',description:'Change the ball skin. Set buy to true only if the player clearly agreed to pay.',inputSchema:{type:'object',properties:{skin:{type:'string',enum:SKINS.map(s=>s.id),description:SKINS.map(s=>s.id+' = '+TXT.en['sk_'+s.id]+'/'+TXT.th['sk_'+s.id]).join(', ')},buy:{type:'boolean'}},required:['skin']},execute:i=>ACT.skin(i.skin,!!i.buy)},
  {name:'set_ball_color',description:'Recolour the player\'s own custom ball and wear it. Free.',inputSchema:{type:'object',properties:{part:{type:'string',enum:['ball','pattern','trail']},hex:{type:'string',description:'Colour as #rrggbb'}},required:['part','hex']},execute:i=>ACT.color(i.part,i.hex)},
  {name:'restart_wave',description:'Restart the current wave with new blocks. Only after the player confirmed.',inputSchema:{type:'object',properties:{}},execute:()=>ACT.restart()},
  {name:'back_to_game',description:'Close the chat and return to the game when the player wants to play.',inputSchema:{type:'object',properties:{}},execute:()=>{setTimeout(ACT.play,1200);return{ok:true}}}
 ];
 return{think,greet,suggest,tools,reset(){topic='';ask=game=null;mem.name='';keep()},get name(){return mem.name}};
})();
