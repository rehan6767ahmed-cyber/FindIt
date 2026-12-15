const stages=['open','matched','claimed','returned','closed'];
const cfg=window.FINDIT_CONFIG;
const api=cfg?.url && cfg?.key && window.supabase ? window.supabase.createClient(cfg.url,cfg.key) : null;
let user, recovery=false;
if(api) api.auth.onAuthStateChange(event=>{if(event==='PASSWORD_RECOVERY') recovery=true;});
const here=file=>new URL(file,location.href).href;
const checked=async operation=>{const {data,error}=await operation;if(error) throw error;return data;};
function submit(form,fn){form.onsubmit=async e=>{e.preventDefault();const b=form.querySelector('button');b.disabled=true;try{await fn(new FormData(form));}catch(err){notify(err.message||'Request failed.',true);}finally{b.disabled=false;}};}
const signIn=()=>{main.innerHTML=intro('MEMBERS ONLY','Log in to continue','You need a FindIt account to report items, track your reports, or send messages.')+`<a class="button" href="login.html?next=${encodeURIComponent(location.pathname.split('/').pop()+location.search)}">Log in</a>`;};
function authPage(){
 const labels={login:'Log in',signup:'Create an account',forgot:'Reset your password',reset:'Choose a new password'};
 if(page==='reset'&&!recovery){main.innerHTML=intro('ACCOUNT',labels.reset,'Open a valid recovery link from your email to set a new password.')+'<a href="forgot.html">Request another link</a>';return;}
 main.innerHTML=intro('ACCOUNT',labels[page],'Use your email to access your FindIt account.')+`<form class="panel report">${page==='signup'?'<label>Full name<input name="name" autocomplete="name" required maxlength="100"></label>':''}${page!=='reset'?'<label>Email<input type="email" name="email" autocomplete="email" required></label>':''}${page!=='forgot'?`<label>Password<input type="password" name="password" ${page==='login'?'':'minlength="8"'} autocomplete="${page==='login'?'current-password':'new-password'}" required></label>`:''}<p><button class="button">${page==='forgot'?'Send recovery link':labels[page]}</button></p><p><a href="login.html">Log in</a> · <a href="signup.html">Register</a> · <a href="forgot.html">Forgot password?</a></p></form>`;
 submit(main.querySelector('form'),async f=>{
  const email=f.get('email'),password=f.get('password');
  if(page==='login'){
   await checked(api.auth.signInWithPassword({email,password}));const next=params.get('next')||'';
   location.href=/^(dashboard|chat|report-lost|report-found|details)\.html(?:\?[^#]*)?$/.test(next)?next:'dashboard.html';
  }else if(page==='signup'){
   const data=await checked(api.auth.signUp({email,password,options:{data:{full_name:f.get('name').trim()},emailRedirectTo:here('login.html')}}));
   if(data.session) location.href='dashboard.html';else notify('Check your inbox to confirm your account.');
  }else if(page==='forgot'){
   await checked(api.auth.resetPasswordForEmail(email,{redirectTo:here('reset.html')}));notify('If an account matches that email, you’ll receive a recovery link.');
  }else{await checked(api.auth.updateUser({password}));location.href='dashboard.html';}
 });
}
function report(){
 const type=page==='report-lost'?'lost':'found';
 main.innerHTML=intro('CREATE A REPORT',`Report a ${type} item`,'Your report is public. Keep contact details and identifying proof out of the description.')+`<form class="panel report"><div class="formgrid"><label>Item name<input name="name" maxlength="80" required></label><label>Category<select name="category">${options}</select></label><label class="wide">Description<textarea name="description" required maxlength="1200" rows="4"></textarea></label><label>Location<input name="location" required maxlength="120"></label><label>Date ${type}<input type="date" name="date" required></label><label>Photo (optional)<input type="file" name="image" accept="image/jpeg,image/png,image/webp"></label></div><p><button class="button">Publish report</button></p></form>`;
 submit(main.querySelector('form'),async f=>{const data=Object.fromEntries(f);data.type=type;data.image=await resize(data.image.size?data.image:null);const r=await checked(api.from('reports').insert(data).select('id').single());location.href='details.html?id='+r.id;});
}
function progress(stage){return stage==='closed'?'<p><strong>Closed</strong></p>':`<ol class="progress">${stages.slice(0,4).map((s,i)=>`<li ${stage===s?'aria-current="step"':''} class="${i<=stages.indexOf(stage)?'reached':''}">${title(s)}</li>`).join('')}</ol>`;}
async function details(){
 const key=params.get('id');if(!key||!/^[\da-f-]{36}$/i.test(key)){main.textContent='Report not found.';return;}
 const r=await checked(api.from('reports').select().eq('id',key).maybeSingle());if(!r){main.textContent='Report not found.';return;}
 const own=r.owner===user?.id;
 main.innerHTML=`<a href="browse.html">← Browse items</a><article class="detail card">${photo(r)}<div class="cardbody">${badge(r)}<h1>${esc(r.name)}</h1><p class="preserve">${esc(r.description)}</p><p>${esc(r.category)} · ${esc(r.location)} · ${dateLabel(r.date)}</p><h2>Report progress</h2><div id="progress">${progress(r.stage)}</div>${own?`<form><label>Update status<select name="stage">${stages.map(s=>`<option ${s===r.stage?'selected':''}>${s}</option>`).join('')}</select></label><p><button class="button">Save status</button></p></form><a href="chat.html">Open inbox</a>`:user?`<form><button class="button">Message the ${r.type==='lost'?'reporter':'finder'}</button></form>`:`<a class="button" href="login.html?next=${encodeURIComponent('details.html?id='+r.id)}">Log in to message</a>`}</div></article>`;
 const form=main.querySelector('form');if(form) submit(form,async f=>{
  if(own){const stage=f.get('stage');await checked(api.from('reports').update({stage}).eq('id',r.id).select('id').single());document.querySelector('#progress').innerHTML=progress(stage);main.querySelector('.badge').outerHTML=badge({...r,stage});notify('Status updated.');return;}
  let t=await checked(api.from('threads').select('id').eq('report_id',r.id).eq('starter',user.id).maybeSingle());
  if(!t){const result=await api.from('threads').insert({report_id:r.id}).select('id').single();if(result.error?.code==='23505')t=await checked(api.from('threads').select('id').eq('report_id',r.id).eq('starter',user.id).single());else if(result.error)throw result.error;else t=result.data;}
  location.href='chat.html?id='+t.id;
 });
}
async function chat(){
 const threads=await checked(api.from('threads').select('id, reports(name,owner)'));
 const t=threads.find(x=>x.id===params.get('id'));
 main.innerHTML=intro('PRIVATE MESSAGING','Your inbox','Only the report author and the person who started a conversation can read it.')+`<div class="panel"><h2>Conversations</h2>${threads.length?`<ul>${threads.map((x,i)=>`<li><a href="chat.html?id=${x.id}">${esc(x.reports.name)} · Conversation ${i+1}</a></li>`).join('')}</ul>`:'<p>No conversations yet. Open a report to message its author.</p>'}</div>`;
 if(!t)return;
 main.insertAdjacentHTML('beforeend',`<section class="panel"><h2>${esc(t.reports.name)}</h2><p class="hint">Avoid sharing passwords, verification codes, or financial information.</p><div id="messages" class="messages" role="log"></div><form><label>Message<textarea name="body" maxlength="2000" required rows="3"></textarea></label><p><button class="button">Send message</button></p></form></section>`);
 const log=document.querySelector('#messages'), form=main.querySelector('form');let last='';
 async function load(){const ms=await checked(api.from('messages').select().eq('thread_id',t.id).order('id',{ascending:false}).limit(100));const content=ms.reverse().map(m=>`<p class="preserve"><strong>${m.sender===user.id?'You':'Other participant'}</strong> <small>${esc(new Date(m.created_at).toLocaleString())}</small><br>${esc(m.body)}</p>`).join('')||'<p>No messages yet.</p>';if(content!==last){log.innerHTML=content;log.scrollTop=log.scrollHeight;last=content;}}
 submit(form,async f=>{await checked(api.from('messages').insert({thread_id:t.id,body:f.get('body').trim()}));form.reset();await load();});
 const poll=()=>load().catch(e=>notify(e.message,true));await poll();const timer=setInterval(()=>{if(!document.hidden)poll();},5000);window.addEventListener('pagehide',()=>clearInterval(timer),{once:true});
}
function walkthrough(){main.insertAdjacentHTML('beforeend',`<section class="panel"><h2>How FindIt works</h2><ol><li>Browse recent lost and found reports.</li><li>Post what you lost or found.</li><li>Use private chat to verify details and arrange a return.</li><li>Update the report when the item is returned.</li></ol><h2>Frequently asked questions</h2><details><summary>Can I browse without an account?</summary><p>Yes. You only need an account to post, track, or message.</p></details><details><summary>Are chats public?</summary><p>No. Each conversation is visible only to its two participants.</p></details></section>`);}
async function start(){
 if(page==='about'){main.innerHTML=intro('OUR PURPOSE','About FindIt','A community lost and found that keeps conversations off public reports.');walkthrough();return;}
 if(!api){if(page==='index'){home([]);document.querySelector('#platform-stats').textContent='Live statistics unavailable until Supabase is configured.';walkthrough();}else main.innerHTML=intro('SETUP REQUIRED','FindIt is not connected','Configure the project URL and publishable key to enable this page.');notify('Backend not configured.',true);return;}
 user=(await checked(api.auth.getSession())).session?.user;
 if(user){const nav=document.querySelector('#links');nav.querySelector('[href="login.html"]').outerHTML='<a href="chat.html">Inbox</a><button type="button" class="button" id="logout">Log out</button>';document.querySelector('#logout').onclick=async()=>{try{await checked(api.auth.signOut());location.href='index.html';}catch(e){notify(e.message,true);}};}
 if(['login','signup','forgot','reset'].includes(page)){authPage();return;}
 if(['dashboard','chat','report-lost','report-found'].includes(page)&&!user){signIn();return;}
 if(page==='details'){await details();return;}
 if(page==='chat'){await chat();return;}
 if(page.startsWith('report-')){report();return;}
 const columns='id,type,stage,name,category,description,location,date,image';
 const query=()=>api.from('reports').select(columns).order('created_at',{ascending:false}).order('id',{ascending:false});
 if(page==='dashboard'){const rows=[];for(let i=0;;i+=25){const batch=await checked(query().eq('owner',user.id).range(i,i+24));rows.push(...batch);if(batch.length<25)break;}main.innerHTML=intro('MY ACCOUNT','My reports','Open a report to track progress or update its status.')+'<p><a class="button" href="chat.html">Open inbox</a></p>'+cards(rows);return;}
 if(page==='browse'){const rows=[];for(let i=0;;i+=25){const batch=await checked(query().range(i,i+24));rows.push(...batch);if(batch.length<25)break;}browse(rows);return;}
 const rows=await checked(query().limit(6));home(rows);walkthrough();
 try{const s=await checked(api.rpc('platform_stats'));document.querySelector('#platform-stats').innerHTML=[['total','Total reports'],['active','Active reports'],['returned','Returned items'],['members','Community members']].map(([k,label])=>`<div><strong>${esc(s[k])}</strong><span>${label}</span></div>`).join('');notify('Connected · Community reports and statistics are live.');}catch(e){document.querySelector('#platform-stats').textContent='Live statistics are currently unavailable.';notify(e.message,true);}
}
start().catch(e=>{main.innerHTML=intro('CONNECTION ERROR','Could not load this page','Check the backend setup or try again.');notify(e.message||'Request failed.',true);});
