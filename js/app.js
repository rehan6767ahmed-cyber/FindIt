const categories = ['Electronics','Documents','Accessories','Books','Clothing','Other'];
const icons = ['🎧','🪪','👜','📚','👕','📦'];
const main = document.querySelector('main');
const page = document.body.dataset.page;
const params = new URLSearchParams(location.search);
const esc = (value = '') => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const title = s => s[0].toUpperCase() + s.slice(1);
const options = categories.map(c => `<option>${c}</option>`).join('');
const dateLabel = s => new Date(s+'T12:00:00').toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'});
const nav = [['index','Home'],['browse','Browse Items'],['report-lost','Report Lost'],['report-found','Report Found'],['dashboard','Dashboard'],['about','About'],['login','Log in']];
document.querySelector('header').innerHTML = `<div class="shell nav"><a class="brand" href="index.html"><span>⌖</span> FindIt<span class="dot">.</span></a><button class="menu" aria-expanded="false" aria-controls="links">Menu</button><nav id="links" aria-label="Main navigation">${nav.map(([url,label]) => `<a href="${url}.html" ${page===url?'aria-current="page"':''}>${label}</a>`).join('')}</nav></div>`;
document.querySelector('.menu').onclick = e => {const open = document.querySelector('nav').classList.toggle('open'); e.target.setAttribute('aria-expanded',open);};
document.querySelector('footer').innerHTML = '<div class="shell">FindIt <span>·</span> Lost &amp; Found Portal <span>·</span> Community network</div>';
function notify(text, error=false) {
  const box = document.querySelector('#notice');
  box.textContent = text; box.className = error ? 'error' : 'success';
}
function intro(tag,heading,sub) { return `<div class="intro"><p class="eyebrow">${tag}</p><h1>${heading}</h1><p>${sub}</p></div>`; }
function stats(rows, personal=false) {
  const entries = [['lost','Lost items'],['found','Found items'],['recovered','Successfully recovered']].map(([s,label]) => [rows.filter(r=>r.status===s).length,label]);
  if(personal) entries.unshift([rows.length,'Total reports']);
  return `<div class="stats">${entries.map(([n,label])=>`<div><strong>${n}</strong><span>${label}</span></div>`).join('')}</div>`;
}
function photo(r) {
  return `<div class="photo theme-${categories.indexOf(r.category)}">${r.image ? `<img src="${esc(r.image)}" alt="${esc(r.name)}">` : `<span aria-hidden="true">${icons[categories.indexOf(r.category)] || '📦'}</span>`}</div>`;
}
function badge(r) { return `<span class="badge ${esc(r.status)}">${title(esc(r.type)) + " · " + title(esc(r.stage||"open"))}</span>`; }
function cards(rows) {
  return rows.length ? `<div class="grid">${rows.map(r=>`<article class="card">${photo(r)}<div class="cardbody"><div class="meta">${badge(r)} <span>${esc(r.category)}</span></div><h3>${esc(r.name)}</h3><p class="excerpt">${esc(r.description)}</p><p class="location">⌖ ${esc(r.location)} <br> ${dateLabel(r.date)}</p><a class="textlink" href="details.html?id=${encodeURIComponent(r.id)}">View details <span aria-hidden="true">→</span></a></div></article>`).join('')}</div>` : '<p class="empty">No matching reports. Try a different search or filter.</p>';
}
function home(rows) {
  main.innerHTML = `<section class="hero"><div><p class="eyebrow">THE CAMPUS LOST &amp; FOUND</p><h1>Lost Something?<br><em>Let's Find It Together!</em></h1><p>Report what you lost, share what you found, and help belongings make their way back home.</p><div class="actions"><a class="button" href="report-lost.html">Report Lost Item</a><a class="button secondary" href="report-found.html">Report Found Item</a><a class="textlink" href="browse.html">Browse items →</a></div></div><div class="hero-art" aria-hidden="true">⌖</div></section><div id="platform-stats" class="stats" aria-live="polite"></div><form class="searchbar" action="browse.html"><input name="q" type="search" aria-label="Search reports" placeholder="Search by item name, keyword, or location"><button class="button">Search items</button></form><div class="sectionhead"><h2>Recent reports</h2><a class="textlink" href="browse.html">Browse all items →</a></div>${cards(rows.slice(0,6))}`;
}
function browse(rows) {
  main.innerHTML = `${intro('EXPLORE REPORTS','Browse items','Search by keyword or narrow your results by status and category.')}<div class="filters"><label>Search<input id="query" type="search" placeholder="e.g. headphones or library" value="${esc(params.get('q')||'')}"></label><label>Report type<select id="status"><option value="">All Items</option><option value="lost">Lost Items</option><option value="found">Found Items</option><option value="recovered">Recovered Items</option></select></label><label>Progress<select id="stage"><option value="">Any stage</option>${stages.map(x=>`<option value="${x}">${title(x)}</option>`).join('')}</select></label><label>Category<select id="category"><option value="">All Categories</option>${options}</select></label></div><p class="resultcount" id="count" aria-live="polite"></p><div id="results"></div>`;
  const [q,s,c,g] = ['query','status','category','stage'].map(id=>document.getElementById(id));
  function update(){const terms=q.value.toLowerCase().trim().split(/\s+/); const found=rows.filter(r=>(!s.value||(s.value==='recovered'?r.stage==='returned':r.type===s.value))&&(!g.value||r.stage===g.value)&&(!c.value||r.category===c.value)&&terms.every(t=>[r.name,r.description,r.location,r.category].join(' ').toLowerCase().includes(t))); document.querySelector('#count').textContent=`${found.length} ${found.length===1?'report':'reports'}`;document.querySelector('#results').innerHTML=cards(found);}
  q.oninput=s.onchange=c.onchange=g.onchange=update; update();
}
async function resize(file) {
  if (!file) return '';
  if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size>10*1024*1024) throw Error('Choose a JPG, PNG, or WebP image up to 10 MB.');
  const url=URL.createObjectURL(file);
  try {
    const image=new Image(); image.src=url;
    try { await image.decode(); } catch { throw Error('That image could not be opened. Try another file.'); }
    const scale=Math.min(1,960/Math.max(image.width,image.height));
    const canvas=document.createElement('canvas'); canvas.width=Math.max(1,Math.round(image.width*scale)); canvas.height=Math.max(1,Math.round(image.height*scale));
    const ctx=canvas.getContext('2d'); ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(image,0,0,canvas.width,canvas.height);
    return canvas.toDataURL('image/jpeg',0.78);
  } finally {URL.revokeObjectURL(url);}
}
