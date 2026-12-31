"use strict";
/* ---------- Saves and accounts ----------
   The game always saves on the device first. Signed in, that save is mirrored to the cloud with a revision number: a device may only
   write on top of the newest revision, so two devices can never quietly overwrite each other; the player picks when they differ.
   Guests and every account have their own slot on the device. Passwords are sent to Supabase over HTTPS and never stored here. */
const Account=(()=>{
 const AUTH='bf_auth',SYNC='bf_sync',get=k=>{try{return JSON.parse(localStorage.getItem(k))}catch(e){return null}},put=(k,v)=>{try{v==null?localStorage.removeItem(k):localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
 /* a secret key must never be used in a web page: treat it as not configured */
 const secret=k=>{if(/^sb_secret_/.test(k))return true;try{return JSON.parse(atob(k.split('.')[1].replace(/-/g,'+').replace(/_/g,'/'))).role==='service_role'}catch(e){return false}};
 const on=/^https?:\/\/[^/]+$/.test(CLOUD.url)&&!!CLOUD.key&&!secret(CLOUD.key);if(CLOUD.key&&secret(CLOUD.key))console.error('config.js holds a secret key. Remove it and revoke it in Supabase.');
 let au=on?get(AUTH):null,meta=Object.assign({rev:0,dirty:false,at:0},get(SYNC)),state='idle',clash=null,recover=false,pushing=null,timer=0,refreshing=null,mode='in',busy=false,err='',note='',sure='';
 const saveMeta=()=>put(SYNC,meta),draw=()=>{if(sheetTab==='account')fillSheet();row()};
 class Err extends Error{constructor(code,status){super(code);this.code=code;this.status=status||0}}

 /* ---------- talking to Supabase ---------- */
 async function http(path,o={}){
  let r;const h={apikey:CLOUD.key,'Content-Type':'application/json'};if(o.token)h.Authorization='Bearer '+o.token;
  try{r=await fetch(CLOUD.url+path,{method:o.method||'POST',headers:h,body:o.body===undefined?undefined:JSON.stringify(o.body),keepalive:!!o.keepalive,signal:!o.keepalive&&AbortSignal.timeout?AbortSignal.timeout(15000):undefined})}catch(e){throw new Err('offline')}
  let d=null;try{d=await r.json()}catch(e){}
  if(!r.ok)throw new Err(String(d&&(d.error_code||d.code||d.error)||r.status),r.status);return d;
 }
 const take=d=>{au={at:d.access_token,rt:d.refresh_token,exp:Date.now()+(d.expires_in||3600)*1000,id:d.user.id,email:d.user.email||'',name:String((d.user.user_metadata||{}).name||'').slice(0,20)};put(AUTH,au)};
 async function token(){
  if(!au)throw new Err('expired');const saved=get(AUTH);if(saved&&saved.id===au.id&&saved.exp>au.exp)au=saved;   /* another tab already renewed it */
  if(au.exp-Date.now()>60000)return au.at;
  return refreshing||(refreshing=(async()=>{try{take(await http('/auth/v1/token?grant_type=refresh_token',{body:{refresh_token:au.rt}}));return au.at}catch(e){if(e.status>=400&&e.status<500&&e.status!==429){au=null;put(AUTH,null);state='expired';draw();throw new Err('expired')}throw e}finally{refreshing=null}})());
 }
 const pull=async()=>{const d=await http('/rest/v1/saves?select=data,rev,updated_at',{method:'GET',token:await token()});return d&&d[0]||null};

 /* ---------- sync ---------- */
 function touch(){                                            /* called after every local save */
  if(!au||slot!==au.id)return;if(!meta.dirty){meta.dirty=true;saveMeta()}if(!timer&&!clash)timer=setTimeout(()=>{timer=0;push()},12000);
 }
 async function push(keepalive){
  if(!au||slot!==au.id||clash||!meta.dirty)return !meta.dirty;if(pushing)return pushing;clearTimeout(timer);timer=0;
  return pushing=(async()=>{
   const id=au.id;state='sync';row();
   try{const t=await token();meta.dirty=false;const r=await http('/rest/v1/rpc/push_save',{token:t,keepalive,body:{p_data:save,p_rev:meta.rev}});
    if(slot!==id)return false;
    if(r.ok){meta.rev=r.rev;meta.at=Date.now();state='ok';saveMeta();return true}
    meta.dirty=true;saveMeta();const c=await pull();if(c)ask(c);else{meta.rev=0;saveMeta()}return false}
   catch(e){meta.dirty=true;saveMeta();if(state!=='expired')state=e.code==='offline'?'off':'err';if(!timer)timer=setTimeout(()=>{timer=0;push()},45000);return false}
   finally{pushing=null;draw()}
  })();
 }
 const played=s=>s.st.runs>0||s.coins>0||s.rb>0||s.st.wave>1;
 function useSlot(id){slot=id;put('bf_slot',id||null)}
 function takeCloud(c){useSlot(au.id);meta={rev:c.rev,dirty:false,at:Date.now()};saveMeta();state='ok';applySave(c.data);persistLocal()}
 function ask(c){clash=c;state='clash';clearTimeout(timer);timer=0;if(started&&!sheetTab&&!BobChat.isOpen())openSheet('account');draw()}
 function choose(cloud){
  const c=clash;clash=null;sure='';
  if(cloud)takeCloud(c);else{if(slot==='')put(slotKey(''),null);useSlot(au.id);meta={rev:c.rev,dirty:true,at:0};saveMeta();persistLocal();push()}
  AU.play('buy',.7,1.2);draw();
 }
 /* right after signing in, and once whenever the game opens */
 async function meet(){
  const same=slot===au.id,guest=slot==='';state='sync';draw();
  const c=await pull();
  if(same){
   if(!c){meta={rev:0,dirty:true,at:0};saveMeta();await push()}
   else if(c.rev!==meta.rev){if(meta.dirty)ask(c);else takeCloud(c)}
   else if(meta.dirty)await push();else state='ok';
  }else if(c){if(guest&&played(save))ask(c);else takeCloud(c)}
  else{                                                       /* first time: a guest's progress moves into the new account */
   if(guest)put(slotKey(''),null);useSlot(au.id);meta={rev:0,dirty:true,at:0};saveMeta();if(!guest)applySave(null);persistLocal();await push()}
  draw();
 }
 async function boot(){
  if(!on)return;const h=new URLSearchParams(location.hash.slice(1));
  if(h.get('access_token')||h.get('error_code')){             /* back from an e-mail link */
   history.replaceState(null,'',location.pathname+location.search);
   if(h.get('access_token'))try{const at=h.get('access_token'),u=await http('/auth/v1/user',{method:'GET',token:at});take({access_token:at,refresh_token:h.get('refresh_token'),expires_in:+h.get('expires_in')||3600,user:u});recover=h.get('type')==='recovery'}catch(e){}
   else note='ac_badlink';
  }
  if(!au){if(slot)state='expired';row();return}
  try{await meet()}catch(e){if(state!=='expired')state=e.code==='offline'?'off':'err';if(meta.dirty)touch();draw()}
 }

 /* ---------- what the buttons do ---------- */
 const MSG={offline:'e_offline',invalid_credentials:'e_login',invalid_grant:'e_login',user_already_exists:'e_exists',email_exists:'e_exists',weak_password:'e_weak',email_not_confirmed:'e_confirm',over_email_send_rate_limit:'e_rate',over_request_rate_limit:'e_rate',validation_failed:'e_email',email_address_invalid:'e_email',same_password:'e_same',signup_disabled:'e_closed',email_provider_disabled:'e_closed',expired:'e_expired'};
 async function run(f){if(busy)return;busy=true;err=note='';draw();try{await f()}catch(e){console.warn('account:',e.code||e.message);err=MSG[e.code]||(e.status===429?'e_rate':'e_other');AU.deny()}finally{busy=false;draw()}}
 const back=()=>encodeURIComponent(location.origin+location.pathname);
 const signIn=(email,pw)=>run(async()=>{take(await http('/auth/v1/token?grant_type=password',{body:{email,password:pw}}));await meet();AU.play('buy',.8,1.2)});
 const signUp=(name,email,pw)=>run(async()=>{
  const d=await http('/auth/v1/signup?redirect_to='+back(),{body:{email,password:pw,data:{name}}});
  if(d.access_token){take(d);await meet();AU.play('buy',.9,1.3)}else if(d.identities&&!d.identities.length)throw new Err('email_exists');else{mode='in';note='ac_check'}});
 const forgot=email=>run(async()=>{await http('/auth/v1/recover?redirect_to='+back(),{body:{email}});note='ac_sent'});
 const newPass=pw=>run(async()=>{await http('/auth/v1/user',{method:'PUT',token:await token(),body:{password:pw}});recover=false;note='ac_changed'});
 const signOut=()=>run(async()=>{
  if(meta.dirty&&!await push()&&sure!=='out'){sure='out';err='e_unsynced';return}
  const id=au.id,clean=!meta.dirty,t=au.at;http('/auth/v1/logout?scope=local',{token:t}).catch(()=>{});
  au=null;clash=null;sure='';put(AUTH,null);if(clean)put(slotKey(id),null);leave()});
 function leave(){clearTimeout(timer);timer=0;useSlot('');meta={rev:0,dirty:false,at:0};put(SYNC,null);state='idle';applySave(get(slotKey('')))}
 const remove=()=>run(async()=>{
  if(sure!=='del'){sure='del';return}
  await http('/rest/v1/rpc/delete_account',{token:await token(),body:{}});const id=au.id,mine=JSON.parse(JSON.stringify(save));au=null;sure='';put(AUTH,null);put(slotKey(id),null);put(slotKey(''),mine);leave();note='ac_deleted'});

 /* ---------- transfer code: the whole save as text, works without an account ---------- */
 const sum=s=>{let h=5381;for(let i=0;i<s.length;i++)h=(h*33^s.charCodeAt(i))>>>0;return h.toString(36)};
 const code=()=>{const b=btoa(unescape(encodeURIComponent(JSON.stringify(save)))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');return'BF1.'+b+'.'+sum(b)};
 function decode(t){const m=/BF1\.([\w-]+)\.(\w+)/.exec(String(t).replace(/\s+/g,''));if(!m||sum(m[1])!==m[2])return null;try{return readSave(JSON.parse(decodeURIComponent(escape(atob(m[1].replace(/-/g,'+').replace(/_/g,'/'))))))}catch(e){return null}}

 /* ---------- the sheet ---------- */
 const btn=(k,f,c)=>{const b=el('button',c||'ac-b',gt(k));b.type='button';b.disabled=busy;b.onclick=()=>{AU.play('click',.8);f()};return b};
 const big=(k,type)=>{const b=el('button','pay gx-send ac-go'),t=el('span','tx');t.append(el('span','',gt(busy?'ac_wait':k)));b.append(t);b.type=type||'button';b.disabled=busy;return b};
 const field=(k,type,auto,max,v)=>{const l=el('label','ac-f'),i=el('input','gx-neu');l.append(el('span','',gt(k)),i);i.type=type;i.autocomplete=auto;i.maxLength=max;i.required=true;i.value=v||'';if(type==='email'){i.inputMode='email';i.autocapitalize='none';i.spellcheck=false}return[l,i]};
 function face(s,size){const c=el('canvas','ac-face'),d=Math.min(devicePixelRatio||1,3);c.width=c.height=size*d;c.style.width=c.style.height=size+'px';const g=c.getContext('2d'),k=SKINS.find(x=>x.id===s.skin)||SKINS[0],own=save.custom;g.scale(d,d);g.translate(size/2,size/2);g.fillStyle='#fff';dot(g,0,0,size*.44);g.fill();save.custom=s.custom;try{k.d(g,size*.38,{x:.7,y:-.5},1200)}finally{save.custom=own}return c}
 const facts=s=>gt('ac_facts',{w:s.st.wave,c:fmt(s.coins),r:s.rb});
 const when=t=>new Date(t).toLocaleString(BobChat.lang==='th'?'th-TH':'en-US',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
 const status=()=>!au&&state!=='expired'?gt('st_guest'):state==='ok'&&!meta.dirty?gt('st_ok'):gt({sync:'st_sync',off:'st_off',err:'st_err',clash:'st_clash',expired:'st_expired'}[state]||'st_wait');
 let typed={email:'',name:''},formEl=null,formKey='';
 function form(key,fields,action,submit){                      /* kept between redraws, so nothing typed is lost */
  const k=key+BobChat.lang;if(formKey!==k||!formEl){formKey=k;formEl=el('form','ac-form');formEl.noValidate=true;const m={};for(const f of fields){const [l,i]=field(...f.slice(1));m[f[0]]=i;formEl.append(l);if(f[0] in typed)i.oninput=()=>typed[f[0]]=i.value}
   formEl.append(el('div'));formEl.onsubmit=e=>{e.preventDefault();const v={};for(const n in m)v[n]=n==='pw'?m[n].value:m[n].value.trim();
    if('name' in v&&!v.name){err='e_name';draw();return}if('email' in v&&!/^\S+@\S+\.\S+$/.test(v.email)){err='e_email';draw();return}if('pw' in v&&v.pw.length<(key==='in'?1:8)){err=key==='in'?'e_login':'e_weak';draw();return}document.activeElement&&document.activeElement.blur();submit(v)}}
  formEl.lastChild.replaceWith(big(action,'submit'));return formEl;
 }
 const say_=body=>{if(err)body.append(el('p','ac-msg bad',gt(err)));else if(note)body.append(el('p','ac-msg',gt(note)));if(err)body.lastChild.setAttribute('role','alert')};
 function fill(body){
  if(clash){                                                  /* two different saves: the player decides */
   body.append(el('p','ac-lead',gt('cl_lead')));const g=el('div','ac-two');
   for(const [k,s,t,c] of [['cl_cloud',readSave(clash.data),Date.parse(clash.updated_at),true],['cl_here',save,0,false]]){const d=el('div','ac-pick');d.append(el('h3','',gt(k)),face(s,64),el('b','',gt('wave',{n:s.st.wave})),el('span','',gt('ac_coins',{c:fmt(s.coins)})),el('span','',gt('ac_rb',{r:s.rb})),el('span','ac-t',t?when(t):gt('cl_now')));
    const id=c?'cloud':'here';d.append(btn(sure===id?'cl_sure':'cl_use',()=>{if(sure===id)choose(c);else{sure=id;draw()}},'ac-b'+(sure===id?' warn':'')));g.append(d)}
   body.append(g,el('p','note',gt('cl_note')));return}
  const me=el('div','ac-me'),tx=el('div','ac-tx');tx.append(el('b','',au?au.name||au.email:gt('ac_guest')));if(au)tx.append(el('span','',au.email));tx.append(el('span','ac-st '+(au?state:''),status()+(au&&state==='ok'&&meta.at?' '+when(meta.at):'')),el('span','',facts(save)));me.append(face(save,68),tx);body.append(me);
  if(recover){body.append(el('p','ac-lead',gt('ac_newpw')),form('new',[['pw','f_new','password','new-password',72]],'ac_savepw',v=>newPass(v.pw)));say_(body);return}
  if(au){
   say_(body);const g=el('div','ac-acts');g.append(btn('ac_sync',()=>run(async()=>{meta.dirty=true;if(!await push()&&!clash)throw new Err(state==='expired'?'expired':state==='off'?'offline':'server')})),btn(sure==='out'?'ac_outsure':'ac_out',signOut,'ac-b'+(sure==='out'?' warn':'')));body.append(g)}
  else if(on){
   const s=el('div','gx-seg ac-seg');for(const [m,k] of [['in','ac_in'],['up','ac_up']]){const b=el('button',mode===m?'on':'',gt(k));b.type='button';b.setAttribute('aria-pressed',mode===m);b.onclick=()=>{if(busy)return;AU.play('click',.8);mode=m;err=note='';draw()};s.append(b)}
   body.append(s);say_(body);const E=['email','f_email','email','email',120,typed.email];
   if(mode==='in')body.append(form('in',[E,['pw','f_pw','password','current-password',72]],'ac_in',v=>signIn(v.email,v.pw)),btn('ac_forgot',()=>{if(!/^\S+@\S+\.\S+$/.test(typed.email.trim())){err='e_email';note='';draw();return}forgot(typed.email.trim())},'ac-link'));
   else body.append(form('up',[['name','f_name','text','nickname',20,typed.name],E,['pw','f_pw8','password','new-password',72]],'ac_up',v=>signUp(v.name,v.email,v.pw)),el('p','note',gt('ac_why')))}
  else say_(body);
  /* transfer code */
  const box=el('details','ac-code');box.append(el('summary','',gt('tc_title')),el('p','note',gt('tc_note')));const r=el('div','ac-acts');
  r.append(btn('tc_copy',async()=>{const t=code();try{await navigator.clipboard.writeText(t);toast(gt('tc_copied'))}catch(e){ta.value=t;ta.focus();ta.select();toast(gt('tc_select'))}}),btn('tc_load',()=>{const d=decode(ta.value);if(!d){sure='';toast(gt('tc_bad'));AU.deny();return}if(sure!=='load'){sure='load';load_.textContent=gt('tc_sure',{w:d.st.wave,c:fmt(d.coins)});load_.classList.add('warn');return}sure='';applySave(d);persist();toast(gt('tc_done'));AU.play('buy',.9,1.2);draw()}));
  const load_=r.lastChild,ta=el('textarea','gx-neu');ta.rows=3;ta.spellcheck=false;ta.placeholder=gt('tc_paste');ta.setAttribute('aria-label',gt('tc_paste'));ta.oninput=()=>{if(sure==='load'){sure='';load_.textContent=gt('tc_load');load_.classList.remove('warn')}};box.append(ta,r);box.open=codeOpen||!on;box.ontoggle=()=>codeOpen=box.open;body.append(box);
  if(au){const d=btn(sure==='del'?'ac_delsure':'ac_del',remove,'ac-link'+(sure==='del'?' warn':''));body.append(d)}
 }
 let codeOpen=false;
 /* the row in the pause menu */
 function row(){const b=$('#acBtn');if(!b)return;b.textContent='';const t=el('span','ac-tx');t.append(el('b','',au?au.name||au.email:gt('account')),el('span','ac-st '+(au||state==='expired'?state:''),status()));b.append(face(save,40),t)}
 function opened(){err=note==='ac_badlink'?'':err;sure='';formEl=null;codeOpen=false}
 addEventListener('online',()=>{if(au&&slot===au.id)push()});
 document.addEventListener('visibilitychange',()=>{if(document.hidden)push(true);else if(au&&!clash&&!pushing&&Date.now()-meta.at>60000)meet().catch(()=>{})});
 /* one gentle nudge: a choice or a new password is waiting */
 const waiting=()=>!!clash||recover;
 return{boot,touch,fill,row,opened,waiting,status,get on(){return on},get user(){return au},code,decode};
})();
