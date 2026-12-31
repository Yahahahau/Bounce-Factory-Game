"use strict";
let W=360,H=600,LX=180,LY=572;const R=9,STEP=1000/60;
let cw=1,ch=1,dpr=1,sc=1,ox=0,oy=0,dprCap=3;             /* canvas size in CSS pixels, device scale, world scale and offset */
const $=s=>document.querySelector(s);
const cv=$('#cv'),ctx=cv.getContext('2d');

/* ---------- Save (older saves load as they are; new fields get defaults) ---------- */
const FRESH=()=>({coins:0,lv:{p:0,s:0,b:0,c:0,n:0,x:0},st:{runs:0,broken:0,combo:0,wave:1,boss:0,fever:0},set:{m:1,s:1,h:1},skin:'gold',own:['gold'],goals:[],tier:{},tut:0,rb:0,custom:{p:'star',a:'#7a5cff',b:'#ffd84a',t:'#b04dff'}});
/* turns anything (an old save, a cloud copy, a pasted code) into a complete, sane save */
function readSave(d){
 const s=FRESH(),num=(v,lo,f)=>Number.isFinite(v)&&v>=lo?v:f;if(!d||typeof d!=='object')return Object.assign(s,{own:['gold','custom']});
 s.coins=num(d.coins,0,0);for(const k in s.lv)s.lv[k]=Math.floor(num(d.lv&&d.lv[k],0,0));for(const k of [...Object.keys(s.st),'top'])if(d.st&&d.st[k]!==undefined)s.st[k]=num(d.st[k],0,s.st[k]||0);s.st.wave=Math.max(1,Math.floor(s.st.wave));
 for(const k in s.set)if(d.set&&d.set[k]!==undefined)s.set[k]=d.set[k]?1:0;for(const k in d.tier||{})if(/^[a-z]{2,8}$/.test(k))s.tier[k]=Math.floor(num(d.tier[k],0,0));
 s.tut=num(d.tut,0,0);s.rb=Math.floor(num(d.rb,0,0));if(Array.isArray(d.own))s.own=[...new Set(['gold',...d.own.filter(x=>typeof x==='string'&&x.length<12)])];if(!s.own.includes('custom'))s.own.push('custom');if(s.own.includes(d.skin))s.skin=d.skin;
 if(Array.isArray(d.goals))s.goals=d.goals.filter(g=>g&&typeof g.id==='string'&&g.n>0).slice(0,3).map(g=>({id:g.id,n:+g.n,p:num(g.p,0,0),r:num(g.r,0,0)}));
 if(d.custom){for(const k of ['a','b','t'])if(/^#[0-9a-f]{6}$/.test(d.custom[k]))s.custom[k]=d.custom[k];if(['plain','ring','half','stripe','star','lens'].includes(d.custom.p))s.custom.p=d.custom.p}
 return s;
}
/* '' = guest, otherwise the account id: each has its own save on this device (game/account.js) */
let slot='';try{slot=JSON.parse(localStorage.getItem('bf_slot'))||''}catch(e){}
const slotKey=id=>id?'bf1_'+id:'bf1';
let save;try{save=readSave(JSON.parse(localStorage.getItem(slotKey(slot))))}catch(e){save=readSave(null)}
const persistLocal=()=>{try{localStorage.setItem(slotKey(slot),JSON.stringify(save))}catch(e){}};
const persist=()=>{persistLocal();Account.touch()};
addEventListener('visibilitychange',()=>{if(document.hidden){persist();if(started&&!paused)setPause(true);AU.hide(true)}else AU.hide(false)});

/* ---------- Game text. Shares the language chosen in BOBAI's settings or the pause menu (English by default) ---------- */
const TXT={
 en:{launch:'Launch',auto:'Auto',goals:'Goals',skins:'Skins',pause:'Pause',paused:'Paused',resume:'Resume',restart:'Restart wave',sure:'Tap again to restart',music:'Music',sound:'Sound',haptic:'Vibration',language:'Language',on:'On',off:'Off',close:'Close',
  tap:'Tap to start',hintAim:'Drag to aim, let go to shoot',hintPoke:'Tap anywhere to pull the ball',
  wave:'Wave {n}',clear:'Wave {n} clear',boss:'Boss',bossUp:'{name} is here',bossDown:'{name} is down',fever:'Fever',rainbow:'Combo 10',max:'Max',lv:'Lv {n}',crit:'Crit',costs:'{name}, level {n}, costs {c}',
  up_p:'Power',up_s:'Speed',up_b:'Bounce',up_c:'Coins',up_n:'Balls',up_x:'Crit',
  g_break:'Break {n} blocks',g_combo:'Reach combo x{n}',g_poke:'Pull the ball {n} times',g_wave:'Clear {n} waves',g_boss:'Knock out a boss',g_fever:'Set off fever x{n}',g_coin:'Earn {n} coins',
  claim:'Claim {n}',reward:'Pays {n}',goalDone:'Goal done',wear:'Wear',wearing:'Wearing',buy:'Buy {n}',
  sk_gold:'Cherry',sk_egg:'Pearl',sk_eye:'Lens',sk_rice:'Half',sk_donut:'Ring',sk_melon:'Stripe',sk_moon:'Moon',sk_disco:'Facet',sk_custom:'Custom',rate:'Coins ×{n}',bonus:'+{n}% coins',noBonus:'No bonus',payNote:'Rewards grow with every wave. Now ×{n}',skinNote:'Skin bonuses grow with every wave',make:'Design your own',makeSub:'Free. Uses the best bonus you own: +{n}%',edit:'Edit',mk_a:'Ball',mk_b:'Pattern',mk_t:'Trail',mk_sv:'Colour strength and brightness',mk_hue:'Hue',mk_hex:'Colour code',mk_rnd:'Shuffle',mk_done:'Done',pt_plain:'Plain',pt_ring:'Ring',pt_half:'Half',pt_stripe:'Stripes',pt_star:'Star',pt_lens:'Lens',
  rebirth:'Rebirth',rb_goal:'Clear wave {n} to rebirth',rb_ready:'You are ready to rebirth',rb_count:'Rebirths so far: {n}',rb_cleared:'waves',rb_coins:'All coins',rb_caps:'Highest upgrade level',rb_do:'Rebirth now',rb_sure:'Tap again to start over',rb_locked:'Clear wave {n} first',rb_note:'Coins, upgrades, goals and waves start over. Skins, your own ball and records stay.',rb_card:'Rebirth {n}',rb_small:'All coins ×{n}, higher upgrade limits',rb_hint:'Rebirth for more levels',
  account:'Account and saves',ac_guest:'Guest',ac_in:'Sign in',ac_up:'Create account',ac_wait:'One moment',ac_forgot:'Forgot password',ac_out:'Sign out',ac_outsure:'Sign out anyway',ac_sync:'Sync now',ac_del:'Delete my account',ac_delsure:'Tap again: the account and its cloud save are deleted for good',ac_newpw:'Choose a new password',ac_savepw:'Save password',ac_facts:'Wave {w}, {c} coins, rebirth {r}',ac_coins:'{c} coins',ac_rb:'Rebirth {r}',
  ac_why:'Your current progress moves into the new account. Your e-mail is only used for signing in.',ac_check:'Almost there: open the link we sent to your e-mail, then sign in.',ac_sent:'If that e-mail has an account, a link to set a new password is on its way.',ac_changed:'New password saved.',ac_deleted:'Account deleted. Your progress stays on this device.',ac_badlink:'That link has expired. Please ask for a new one.',
  f_name:'Player name',f_email:'E-mail',f_pw:'Password',f_pw8:'Password, at least 8 characters',f_new:'New password, at least 8 characters',
  st_guest:'Saved on this device',st_ok:'Saved to your account',st_sync:'Saving to your account',st_wait:'Saved here, account follows shortly',st_off:'Offline: saved here, syncs when you are back',st_err:'Cloud did not answer: saved here, will retry',st_clash:'Choose which save to keep',st_expired:'Signed out: sign in again to sync',
  cl_lead:'These two saves are different. Which one do you want to keep playing?',cl_cloud:'In your account',cl_here:'On this device',cl_now:'Right now',cl_use:'Use this one',cl_sure:'Tap again to use it',cl_note:'The one you pick replaces the other in your account.',
  tc_title:'Transfer code',tc_note:'Your whole save as text. Copy it, paste it here on another device. Anyone with the code can load a copy.',tc_copy:'Copy my code',tc_load:'Load code',tc_paste:'Paste a code here',tc_copied:'Code copied',tc_select:'Select and copy the code',tc_bad:'That code is not complete',tc_sure:'Replace with wave {w}, {c} coins?',tc_done:'Save loaded',
  e_offline:'No connection. Check your internet and try again.',e_login:'Wrong e-mail or password.',e_exists:'That e-mail already has an account. Sign in instead.',e_weak:'Use at least 8 characters, and nothing too easy to guess.',e_confirm:'Open the link in your e-mail first, then sign in.',e_rate:'Too many tries. Wait a few minutes and try again.',e_email:'Enter a full e-mail address.',e_name:'Enter a player name.',e_same:'That is your current password. Choose a new one.',e_closed:'New accounts are closed right now.',e_expired:'You were signed out. Sign in again.',e_unsynced:'Your newest progress is not in your account yet. It stays on this device if you sign out.',e_other:'Something went wrong on the server. Try again in a moment.',
  w0:'Sky',w1:'Garden',w2:'Dusk',w3:'Peach',w4:'Plum',b0:'Monolith',b1:'Overcast',b2:'Eclipse',b3:'Glacier',b4:'Bedrock'},
 th:{launch:'ยิง',auto:'ออโต้',goals:'ภารกิจ',skins:'สกิน',pause:'หยุด',paused:'พักก่อน',resume:'เล่นต่อ',restart:'เริ่ม Wave ใหม่',sure:'กดอีกครั้งเพื่อเริ่มใหม่',music:'เพลง',sound:'เสียง',haptic:'สั่น',language:'ภาษา',on:'เปิด',off:'ปิด',close:'ปิด',
  tap:'แตะเพื่อเริ่ม',hintAim:'ลากเพื่อเล็ง ปล่อยเพื่อยิง',hintPoke:'แตะตรงไหนก็ได้เพื่อดึงลูกบอล',
  wave:'Wave {n}',clear:'ผ่าน Wave {n}',boss:'บอส',bossUp:'{name} มาแล้ว',bossDown:'ล้ม{name}ได้แล้ว',fever:'Fever',rainbow:'คอมโบ 10',max:'เต็ม',lv:'Lv {n}',crit:'คริต',costs:'{name} เลเวล {n} ราคา {c}',
  up_p:'พลัง',up_s:'เร็ว',up_b:'เด้ง',up_c:'เหรียญ',up_n:'จำนวน',up_x:'คริต',
  g_break:'ทำลายบล็อก {n} ก้อน',g_combo:'ทำคอมโบ x{n}',g_poke:'ดึงลูกบอล {n} ครั้ง',g_wave:'ผ่าน {n} Wave',g_boss:'น็อกบอส {n} ตัว',g_fever:'เปิด Fever {n} ครั้ง',g_coin:'หาเหรียญ {n} เหรียญ',
  claim:'รับ {n}',reward:'ได้ {n}',goalDone:'ภารกิจสำเร็จ',wear:'ใส่',wearing:'ใส่อยู่',buy:'ซื้อ {n}',
  sk_gold:'เชอร์รี',sk_egg:'ไข่มุก',sk_eye:'เลนส์',sk_rice:'ครึ่ง',sk_donut:'วงแหวน',sk_melon:'ลายทาง',sk_moon:'จันทร์',sk_disco:'เหลี่ยม',sk_custom:'ทำเอง',rate:'เหรียญ ×{n}',bonus:'เหรียญ +{n}%',noBonus:'ไม่มีโบนัส',payNote:'รางวัลเพิ่มขึ้นทุก Wave ตอนนี้ ×{n}',skinNote:'โบนัสสกินเพิ่มขึ้นทุก Wave',make:'ออกแบบเอง',makeSub:'ฟรี ใช้โบนัสสูงสุดที่มี: +{n}%',edit:'แก้สี',mk_a:'ลูกบอล',mk_b:'ลาย',mk_t:'หาง',mk_sv:'ความสดและความสว่าง',mk_hue:'เฉดสี',mk_hex:'รหัสสี',mk_rnd:'สุ่มสี',mk_done:'เสร็จแล้ว',pt_plain:'เรียบ',pt_ring:'วงแหวน',pt_half:'ครึ่ง',pt_stripe:'ลายทาง',pt_star:'ดาว',pt_lens:'เลนส์',
  rebirth:'รีเบิร์ธ',rb_goal:'ผ่าน Wave {n} เพื่อรีเบิร์ธ',rb_ready:'พร้อมรีเบิร์ธแล้ว',rb_count:'รีเบิร์ธไปแล้ว {n} ครั้ง',rb_cleared:'Wave',rb_coins:'เหรียญทุกทาง',rb_caps:'เลเวลอัปเกรดสูงสุด',rb_do:'รีเบิร์ธเลย',rb_sure:'กดอีกครั้งเพื่อเริ่มใหม่หมด',rb_locked:'ต้องผ่าน Wave {n} ก่อน',rb_note:'เหรียญ อัปเกรด ภารกิจ และ Wave เริ่มใหม่หมด ส่วนสกิน ลูกที่ออกแบบเอง และสถิติยังอยู่ครบ',rb_card:'รีเบิร์ธ {n}',rb_small:'เหรียญทุกทาง ×{n} อัปเกรดได้สูงขึ้น',rb_hint:'รีเบิร์ธเพื่อเพิ่มเลเวลสูงสุด',
  account:'บัญชีและเซฟ',ac_guest:'ผู้เล่นทั่วไป',ac_in:'เข้าสู่ระบบ',ac_up:'สมัครบัญชี',ac_wait:'แป๊บนึง',ac_forgot:'ลืมรหัสผ่าน',ac_out:'ออกจากระบบ',ac_outsure:'ออกเลย ไม่ต้องรอ',ac_sync:'ซิงก์ตอนนี้',ac_del:'ลบบัญชีของฉัน',ac_delsure:'กดอีกครั้ง: บัญชีและเซฟบนคลาวด์จะหายถาวร',ac_newpw:'ตั้งรหัสผ่านใหม่',ac_savepw:'บันทึกรหัสผ่าน',ac_facts:'Wave {w}, {c} เหรียญ, รีเบิร์ธ {r}',ac_coins:'{c} เหรียญ',ac_rb:'รีเบิร์ธ {r}',
  ac_why:'ความคืบหน้าตอนนี้จะย้ายเข้าบัญชีใหม่ให้เลย อีเมลใช้เข้าสู่ระบบเท่านั้น',ac_check:'อีกนิดเดียว เปิดลิงก์ที่ส่งไปในอีเมล แล้วกลับมาเข้าสู่ระบบ',ac_sent:'ถ้าอีเมลนี้มีบัญชี ลิงก์ตั้งรหัสผ่านใหม่กำลังไปหา',ac_changed:'บันทึกรหัสผ่านใหม่แล้ว',ac_deleted:'ลบบัญชีแล้ว ความคืบหน้ายังอยู่ในเครื่องนี้',ac_badlink:'ลิงก์หมดอายุแล้ว ขอลิงก์ใหม่อีกครั้งนะ',
  f_name:'ชื่อผู้เล่น',f_email:'อีเมล',f_pw:'รหัสผ่าน',f_pw8:'รหัสผ่าน อย่างน้อย 8 ตัว',f_new:'รหัสผ่านใหม่ อย่างน้อย 8 ตัว',
  st_guest:'เซฟไว้ในเครื่องนี้',st_ok:'เซฟเข้าบัญชีแล้ว',st_sync:'กำลังเซฟเข้าบัญชี',st_wait:'เซฟในเครื่องแล้ว เดี๋ยวตามเข้าบัญชี',st_off:'ออฟไลน์อยู่ เซฟในเครื่องไว้ก่อน มีเน็ตแล้วซิงก์ให้',st_err:'คลาวด์ไม่ตอบ เซฟในเครื่องไว้ก่อน เดี๋ยวลองใหม่',st_clash:'เลือกว่าจะใช้เซฟไหน',st_expired:'หลุดจากบัญชี เข้าสู่ระบบอีกครั้งเพื่อซิงก์',
  cl_lead:'เซฟสองอันนี้ไม่เหมือนกัน อยากเล่นต่อจากอันไหน',cl_cloud:'ในบัญชี',cl_here:'ในเครื่องนี้',cl_now:'ตอนนี้',cl_use:'ใช้อันนี้',cl_sure:'กดอีกครั้งเพื่อยืนยัน',cl_note:'อันที่เลือกจะแทนที่อีกอันในบัญชี',
  tc_title:'โค้ดย้ายเซฟ',tc_note:'เซฟทั้งหมดในรูปข้อความ คัดลอกแล้วไปวางในอีกเครื่องได้เลย ใครมีโค้ดก็โหลดเซฟนี้ได้นะ',tc_copy:'คัดลอกโค้ดของฉัน',tc_load:'โหลดจากโค้ด',tc_paste:'วางโค้ดตรงนี้',tc_copied:'คัดลอกโค้ดแล้ว',tc_select:'เลือกแล้วคัดลอกโค้ดได้เลย',tc_bad:'โค้ดไม่ครบหรือไม่ถูกต้อง',tc_sure:'แทนที่ด้วย Wave {w}, {c} เหรียญ?',tc_done:'โหลดเซฟแล้ว',
  e_offline:'ต่อเน็ตไม่ได้ เช็กเน็ตแล้วลองใหม่นะ',e_login:'อีเมลหรือรหัสผ่านไม่ถูก',e_exists:'อีเมลนี้มีบัญชีแล้ว ไปที่เข้าสู่ระบบได้เลย',e_weak:'ใช้อย่างน้อย 8 ตัว และอย่าให้เดาง่าย',e_confirm:'เปิดลิงก์ในอีเมลก่อน แล้วค่อยเข้าสู่ระบบ',e_rate:'ลองบ่อยไป รอสักสองสามนาทีแล้วลองใหม่',e_email:'ใส่อีเมลให้ครบ',e_name:'ใส่ชื่อผู้เล่นก่อน',e_same:'รหัสนี้ใช้อยู่แล้ว ตั้งอันใหม่นะ',e_closed:'ตอนนี้ปิดรับบัญชีใหม่อยู่',e_expired:'หลุดจากบัญชีแล้ว เข้าสู่ระบบอีกครั้ง',e_unsynced:'ความคืบหน้าล่าสุดยังไม่เข้าบัญชี ถ้าออกตอนนี้จะยังอยู่ในเครื่องนี้',e_other:'เซิร์ฟเวอร์มีปัญหา รอแป๊บแล้วลองใหม่',
  w0:'ท้องฟ้า',w1:'สวน',w2:'ยามค่ำ',w3:'พีช',w4:'ลูกพลัม',b0:'โมโนลิธ',b1:'โอเวอร์แคสต์',b2:'อีคลิปส์',b3:'เกลเชียร์',b4:'เบดร็อก'}
};
const gt=(k,p)=>String((TXT[BobChat.lang]||TXT.en)[k]??TXT.en[k]??k).replace(/\{(\w+)\}/g,(m,x)=>p&&x in p?p[x]:m);
const calm=()=>BobChat.settings.motion;                 /* "Reduce motion": no shake, slow motion or sweeps */
const buzz=ms=>{if(save.set.h&&navigator.vibrate)try{navigator.vibrate(ms)}catch(e){}};
const fmt=n=>n>=1e15?n.toExponential(2).replace('e+','e'):n>=1e12?(n/1e12).toFixed(2)+'T':n>=1e9?(n/1e9).toFixed(2)+'B':n>=1e6?(n/1e6).toFixed(2)+'M':n>=1e4?(n/1e3).toFixed(1)+'K':String(Math.floor(n));
