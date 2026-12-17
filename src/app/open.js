/* ---------- open a plan from a link: viewer.html?https://firma.sharepoint.com/.../plan.drproj ---------- */
// To open SharePoint/OneDrive files directly, register a single-page app in Microsoft Entra ID
// (redirect URI = the address of this page, delegated permission Files.Read.All) and fill in the id below.
/* SharePoint-lenker: registrer en Single-page application i Microsoft Entra ID med adressen til
   vieweren som redirect-URI og delegert Microsoft Graph-tillatelse Files.Read.All. Lim inn
   Application (client) ID under. msTenant kan byttes til organisasjonens tenant-id. */
const DV_CONFIG={msClientId:'',msTenant:'organizations'};
// the «Åpne fra lenke» button only makes sense once the app is registered in Entra ID (SharePoint/OneDrive); ?<url> links still work
$('#openlink').hidden=!DV_CONFIG.msClientId;
const isMs=u=>/(^|\.)sharepoint\.com$|(^|\.)onedrive\.live\.com$|^1drv\.ms$|(^|\.)sharepoint\.us$/i.test(u.hostname);
function linkFromQuery(){
  const q=location.search.slice(1);if(!q)return null;
  if(/^(file|url)=/i.test(q)){const v=new URLSearchParams(location.search).get('file')||new URLSearchParams(location.search).get('url');return v||null}
  if(/^https?(:|%3A)/i.test(q))return /^https?%3A/i.test(q)?decodeURIComponent(q):q;
  return null}
const b64url=s=>btoa(unescape(encodeURIComponent(s))).replace(/=+$/,'').replace(/\//g,'_').replace(/\+/g,'-');
const nameFromUrl=u=>{try{const p=new URL(u).pathname.split('/').filter(Boolean).pop()||'';return decodeURIComponent(p)}catch{return ''}};
function showLinkNote(html,btn){const n=$('#lnote');n.querySelector('.lt').innerHTML=html;const b=n.querySelector('button.act');b.hidden=!btn;if(btn){b.textContent=btn.label;b.onclick=btn.run}n.hidden=false}
$('#lnote .x').onclick=()=>$('#lnote').hidden=true;
// Browser zoom: the app has its own zoom, so Ctrl/Cmd+wheel, pinch and Ctrl/Cmd +/- never zoom the page. If the page is zoomed anyway
// (browser menu, or zoom remembered by the browser), a chip shows the level and how to reset it (pages cannot reset browser zoom themselves).
addEventListener('wheel',e=>{if(e.ctrlKey||e.metaKey)e.preventDefault()},{passive:false,capture:true});
addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&!e.altKey&&['+','=','-','_','Add','Subtract'].includes(e.key))e.preventDefault()},true);
{const mac=/Mac|iPhone|iPad/.test(navigator.platform||navigator.userAgent),key=mac?'<kbd>⌘</kbd> <kbd>0</kbd>':'<kbd>Ctrl</kbd> <kbd>0</kbd>';
 const top_=(()=>{try{return window.top===window}catch{return false}})();
 const est=()=>{if(top_&&outerWidth>200&&innerWidth>0){const r=outerWidth/innerWidth;if(r>1.08&&r<5)return r}const b=+sessionStorage.getItem('dv-dpr0')||0;return b?devicePixelRatio/b:1};
 try{if(!sessionStorage.getItem('dv-dpr0')){const r=top_&&outerWidth>200?outerWidth/innerWidth:1;sessionStorage.setItem('dv-dpr0',String(devicePixelRatio/(r>1.08&&r<5?r:1)))}}catch{}
 const chk=()=>{const z=est(),on=Math.abs(z-1)>.06,c=$('#zoomchip');c.hidden=!on;if(on)$('#zoomtxt').textContent='Zoom '+Math.round(z*100)+' %'};
 $('#zoomchip').onclick=()=>showLinkNote(`Siden er zoomet til <b>${Math.round(est()*100)} %</b> i nettleseren, og alt blir større. Trykk ${key} for å tilbakestille til 100 %. Appen stopper Ctrl+hjul og knipe-zoom, så det skjer ikke ved et uhell.`);
 addEventListener('resize',chk);chk()}
// Microsoft sign-in: authorization code with PKCE in a popup, no external library
async function msToken(){
  const c=sessionStorage.getItem('dv-ms');if(c){const t=JSON.parse(c);if(t.exp>Date.now()+60e3)return t.at}
  const redirect=location.origin+location.pathname;
  const ver=b64url(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).slice(0,64);
  const chal=btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(ver))))).replace(/=+$/,'').replace(/\//g,'_').replace(/\+/g,'-');
  const state=Math.random().toString(36).slice(2);const base=`https://login.microsoftonline.com/${DV_CONFIG.msTenant}/oauth2/v2.0/`;
  const scope='https://graph.microsoft.com/Files.Read.All openid offline_access';
  const w=open(base+'authorize?'+new URLSearchParams({client_id:DV_CONFIG.msClientId,response_type:'code',redirect_uri:redirect,scope,code_challenge:chal,code_challenge_method:'S256',state,prompt:'select_account'}),'dvlogin','width=480,height=640');
  if(!w)throw new Error('Nettleseren blokkerte innloggingsvinduet. Tillat popup-vinduer for denne siden.');
  const code=await new Promise((res,rej)=>{const on=e=>{if(e.origin!==location.origin||e.data?.dvAuth!==true)return;removeEventListener('message',on);clearInterval(iv);
      if(e.data.state!==state)rej(new Error('Innloggingen kunne ikke bekreftes.'));else if(e.data.error)rej(new Error(e.data.error));else res(e.data.code)};
    addEventListener('message',on);const iv=setInterval(()=>{if(w.closed){clearInterval(iv);removeEventListener('message',on);rej(new Error('Innloggingen ble avbrutt.'))}},500)});
  const r=await fetch(base+'token',{method:'POST',body:new URLSearchParams({client_id:DV_CONFIG.msClientId,grant_type:'authorization_code',code,redirect_uri:redirect,code_verifier:ver,scope})});
  const j=await r.json();if(!r.ok)throw new Error(j.error_description||'Innloggingen feilet.');
  sessionStorage.setItem('dv-ms',JSON.stringify({at:j.access_token,exp:Date.now()+j.expires_in*1000}));return j.access_token}
// in the login popup: hand the code back to the viewer and close
if(window.opener&&/[?&](code|error)=/.test(location.search)&&window.name==='dvlogin'){const p=new URLSearchParams(location.search);
  try{window.opener.postMessage({dvAuth:true,code:p.get('code'),state:p.get('state'),error:p.get('error_description')||p.get('error')},location.origin)}finally{window.close()}}
async function openFromMs(url){
  const tok=await msToken();const id='u!'+b64url(url);const h={Authorization:'Bearer '+tok};
  const meta=await fetch(`https://graph.microsoft.com/v1.0/shares/${id}/driveItem?$select=name`,{headers:h});
  if(meta.status===401||meta.status===403)throw new Error('Du har ikke tilgang til denne fila med kontoen du logget inn med.');
  if(meta.status===404)throw new Error('Fant ikke fila. Sjekk at lenken er riktig og at fila ikke er flyttet.');
  if(!meta.ok)throw new Error('SharePoint svarte med feil '+meta.status+'.');
  const name=(await meta.json()).name||nameFromUrl(url)||'plan';
  const r=await fetch(`https://graph.microsoft.com/v1.0/shares/${id}/driveItem/content`,{headers:h});if(!r.ok)throw new Error('Kunne ikke laste ned fila ('+r.status+').');
  return new File([await r.blob()],name)}
async function openLink(url){
  let u;try{u=new URL(url)}catch{showLinkNote('Lenken ser ikke ut som en gyldig adresse.');return}
  const name=nameFromUrl(url)||'plan';$('#msg').textContent='Henter '+name+' …';
  if(isMs(u)){
    if(!DV_CONFIG.msClientId){showLinkNote(`Fila ligger på SharePoint/OneDrive. For å åpne den direkte må vieweren registreres som app i Microsoft Entra ID (se README). Inntil da: last ned fila og dra den inn her.`,{label:'Åpne lenken',run:()=>open(url,'_blank','noopener')});$('#msg').textContent='';return}
    const go=async()=>{$('#lnote').hidden=true;try{await openFile(await openFromMs(url));history.replaceState(null,'',location.pathname+'?'+url)}catch(e){showLinkNote(esc(e.message),{label:'Prøv igjen',run:go})}};
    showLinkNote(`Logg inn med Microsoft-kontoen din for å åpne <b>${esc(name)}</b>.`,{label:'Logg inn og åpne',run:go});return}
  try{const r=await fetch(url,{credentials:'omit'});if(!r.ok)throw new Error(r.status===404?'Fant ikke fila (404).':'Serveren svarte med feil '+r.status+'.');
    await openFile(new File([await r.blob()],name));history.replaceState(null,'',location.pathname+'?'+url)}
  catch(e){showLinkNote(`Kunne ikke hente fila: ${esc(e.message==='Failed to fetch'?'nettleseren fikk ikke lov til å hente den (serveren tillater ikke deling til andre nettsider, eller siden kjører i en lukket visning).':e.message)}`,{label:'Åpne lenken',run:()=>open(url,'_blank','noopener')});$('#msg').textContent=''}}
// "Åpne fra lenke": paste a link, open it, and get a shareable address back
const ldlg=$('#ldlg');
$('#openlink').onclick=()=>{$('#lurl').value='';$('#lshare').hidden=true;ldlg.showModal()};
$('#lcancel').onclick=()=>ldlg.close();
$('#lform').addEventListener('submit',e=>{e.preventDefault();const v=$('#lurl').value.trim();if(!v)return;
  const share=location.origin+location.pathname+'?'+v;$('#lshare').hidden=false;$('#lsharev').value=share;openLink(v)});
$('#lcopy').onclick=async e=>{try{await navigator.clipboard.writeText($('#lsharev').value);e.target.textContent='Kopiert'}catch{$('#lsharev').select();e.target.textContent='Marker og kopier'}};

/* ---------- plan folder: pick a (OneDrive/SharePoint-synced) folder once, then open any plan in it ---------- */
const FS_OK='showDirectoryPicker' in window;
const idb=(mode,fn)=>new Promise((res,rej)=>{const r=indexedDB.open('dynaroadviewer',1);r.onupgradeneeded=()=>r.result.createObjectStore('kv');
  r.onerror=()=>rej(r.error);r.onsuccess=()=>{const tx=r.result.transaction('kv',mode),st=tx.objectStore('kv');const q=fn(st);tx.oncomplete=()=>res(q?.result);tx.onerror=()=>rej(tx.error)}});
const dirGet=()=>idb('readonly',st=>st.get('dir')).catch(()=>null);
const dirSet=h=>idb('readwrite',st=>st.put(h,'dir')).catch(()=>{});
const fdlg=$('#fdlg');let dirFiles=[],dirSetups=[],dirJsons=[];
async function scanDir(h,path='',depth=0,out=[]){
  for await(const e of h.values()){
    if(e.kind==='directory'){if(depth<4&&!e.name.startsWith('.'))await scanDir(e,path+e.name+'/',depth+1,out)}
    else if(/\.planoppsett\.json$/i.test(e.name)){try{const f=await e.getFile();(out.setups||(out.setups=[])).push({h:e,name:e.name,path,mod:f.lastModified})}catch{}}
    else if(/\.json$/i.test(e.name)){try{const f=await e.getFile();if(f.size<5e6)(out.jsons||(out.jsons=[])).push({h:e,name:e.name,path,mod:f.lastModified})}catch{}}
    else if(/\.(drproj|tpp|xml)$/i.test(e.name)){try{const f=await e.getFile();out.push({h:e,name:e.name,path,mod:f.lastModified,size:f.size})}catch{}}}
  return out}
function renderDir(){const q=$('#fq').value.trim().toLowerCase();const list=$('#flist');
  const rows=dirFiles.filter(f=>!q||(f.path+f.name).toLowerCase().includes(q));
  list.innerHTML=rows.length?rows.map((f,i)=>`<li><button type="button" data-i="${dirFiles.indexOf(f)}"><span class="fn">${esc(f.name)}</span><span class="fp">${esc(f.path||'')}</span><span class="fd">${fmtD(f.mod)} ${new Date(f.mod).toLocaleTimeString('nb-NO',{hour:'2-digit',minute:'2-digit'})}</span></button></li>`).join('')
    :`<li class="pe">${dirFiles.length?'Ingen planer passer søket.':'Fant ingen .drproj-, .tpp- eller .xml-filer i mappen.'}</li>`}
async function showDir(h){
  $('#fname').textContent=h.name;$('#flist').innerHTML='<li class="pe">Leser mappen …</li>';$('#fq').value='';if(!fdlg.open)fdlg.showModal();
  try{const r=await scanDir(h);dirSetups=r.setups||[];dirJsons=r.jsons||[];dirFiles=r.sort((a,b)=>b.mod-a.mod);renderDir()}catch(e){$('#flist').innerHTML=`<li class="pe">Kunne ikke lese mappen: ${esc(e.message)}</li>`}}
async function pickDir(){try{const h=await showDirectoryPicker({id:'dv-plans',mode:'read'});await dirSet(h);await showDir(h)}catch(e){if(e.name!=='AbortError')$('#msg').textContent='Kunne ikke åpne mappen: '+e.message}}
$('#opendir').hidden=!FS_OK;
$('#opendir').onclick=async()=>{const h=await dirGet();
  if(h){try{if((await h.queryPermission({mode:'read'}))==='granted'||(await h.requestPermission({mode:'read'}))==='granted'){await showDir(h);return}}catch{}}
  pickDir()};
$('#fother').onclick=()=>{fdlg.close();pickDir()};
$('#fclose').onclick=()=>fdlg.close();
$('#fq').addEventListener('input',renderDir);
$('#flist').addEventListener('click',async e=>{const b=e.target.closest('button[data-i]');if(!b)return;const f=dirFiles[+b.dataset.i];fdlg.close();
  try{await openFile(await f.h.getFile());await autoSetup(f.path);await autoReports(f.path);await rcAdd(f.h)}catch(err){$('#msg').textContent='Kunne ikke åpne '+f.name+': '+err.message}});
// report setups («Del oppsett» files, type planviewer-rapporter) in the plan folder: add the ones for this project that we don't have.
// Never replaces or changes one you have (same id or name → left alone), and one that was fetched once is not fetched again (so deleting it sticks)
async function autoReports(path){if(!TP||!dirJsons.length)return;const pn=rpProj();let done=[];try{done=JSON.parse(pget('repauto')||'[]')}catch{}
  const add=[],skip=new Set();
  for(const j of dirJsons.slice().sort((a,b)=>(b.path===path)-(a.path===path)||b.mod-a.mod)){let o;try{const t=await (await j.h.getFile()).text();if(!/"planviewer-rapporter"/.test(t.slice(0,300)))continue;o=JSON.parse(t)}catch{continue}
    (o.reports||[]).forEach(r=>{if(!r||typeof r.id!=='string'||!r.id.startsWith('r:'))return;if(!(r.proj?r.proj===pn:rpFits(r)))return;if(done.includes(r.id)||add.some(x=>x.id===r.id))return;
      const mine=RPP();if(mine.some(x=>x.id===r.id||rpKey(x.name)===rpKey(r.name||''))){skip.add(r.name);return}add.push(r)})}
  if(!add.length)return;repImport({type:'planviewer-rapporter',reports:add},'planmappa');pset('repauto',JSON.stringify([...done,...add.map(r=>r.id)].slice(-200)));
  $('#msg').textContent=`Hentet ${add.length} rapportoppsett fra planmappa${skip.size?` (${skip.size} fantes fra før og ble ikke endret)`:''}`}
// apply the newest matching .planoppsett.json from the plan folder, unless the setup was changed here after it was saved
async function autoSetup(path){if(!TP||!dirSetups.length)return;const pn=projName();let best=null;
  for(const s_ of dirSetups.slice().sort((a,b)=>(b.path===path)-(a.path===path)||b.mod-a.mod)){try{const o=JSON.parse(await (await s_.h.getFile()).text());if(!isSetup(o))continue;
    if(pn?o.project===pn:o.file===TP.file){best={o,s_};break}}catch{}}
  if(!best)return;const local=+(store.get(pkey('otime'))||0),saved=Date.parse(best.o.saved)||best.s_.mod;if(local>saved)return;setupApply(best.o,best.s_.name)}

window.__open=openFile;
window.__dv={get P(){return P},select};
async function openMany(fs){fs=[...fs].sort((a,b)=>/\.json$/i.test(a.name)-/\.json$/i.test(b.name));for(const f of fs)await openFile(f)}
$('#f').addEventListener('change',e=>{openMany(e.target.files);e.target.value=''});
/* ---------- «Sist åpnet»: file handles (File System Access API, Chrome/Edge) kept in IndexedDB. The browser asks for
   permission again when a plan is reopened; files opened through a plain file input have no handle and are not listed ---------- */
const RC_MAX=10,PLAN_RE=/\.(drproj|tpp|xml)$/i;
const rcGet=()=>idb('readonly',st=>st.get('recent')).then(a=>Array.isArray(a)?a:[]).catch(()=>[]);
const rcPut=a=>idb('readwrite',st=>st.put(a.slice(0,RC_MAX),'recent')).catch(()=>{});
async function rcAdd(h){if(!h||!PLAN_RE.test(h.name))return;try{const a=await rcGet(),keep=[];for(const x of a){let same=false;try{same=await x.h.isSameEntry(h)}catch{}if(!same)keep.push(x)}
    keep.unshift({h,name:h.name,proj:TP?(projName()||''):'',t:Date.now()});await rcPut(keep);rcSync()}catch{}}
async function rcSync(){const b=$('#recent');if(!FS_OK||window.top!==window){b.hidden=true;return}b.hidden=!(await rcGet()).length}
async function rcOpenH(h){try{if((await h.queryPermission({mode:'read'}))!=='granted'&&(await h.requestPermission({mode:'read'}))!=='granted')return;await openFile(await h.getFile());await rcAdd(h)}
  catch(e){$('#msg').textContent=(e?.name==='NotFoundError'?'Fant ikke fila lenger (flyttet eller slettet?): ':'Kunne ikke åpne ')+h.name}}
async function rcRender(){const m=$('#recentm'),a=await rcGet();
  m.innerHTML=`<div class="rh"><b>Sist åpnet</b><span>Nettleseren kan spørre om lov til å lese fila igjen.</span></div>`+(a.length?`<ul>${a.map((x,i)=>`<li><button type="button" class="ro" data-i="${i}"><span class="fn">${esc(x.name)}</span><span class="fp">${esc(x.proj&&x.proj!==x.name?x.proj+' · ':'')}${fmtD(x.t)} ${new Date(x.t).toLocaleTimeString('nb-NO',{hour:'2-digit',minute:'2-digit'})}</span></button><button type="button" class="rx" data-x="${i}" aria-label="Fjern ${esc(x.name)} fra lista" title="Fjern fra lista"><svg class="ic" viewBox="0 0 20 20" aria-hidden="true"><path d="m5 5 10 10M15 5 5 15"/></svg></button></li>`).join('')}</ul>`:'<p class="pe">Ingen planer ennå.</p>');
  m.onclick=async e=>{const o=e.target.closest('[data-i]'),x=e.target.closest('[data-x]');if(x){const a2=await rcGet();a2.splice(+x.dataset.x,1);await rcPut(a2);rcSync();if(a2.length)rcRender();else m.hidePopover();return}
    if(o){const it=(await rcGet())[+o.dataset.i];m.hidePopover();if(it)rcOpenH(it.h)}}}
$('#recent').onclick=async()=>{const m=$('#recentm'),b=$('#recent');if(m.matches(':popover-open')){m.hidePopover();return}await rcRender();m.showPopover();const r=b.getBoundingClientRect();m.style.top=(r.bottom+6)+'px';m.style.left=Math.max(8,Math.min(r.left,innerWidth-m.offsetWidth-8))+'px'};
rcSync();window.__rc={rcAdd,rcGet,dirTest:async h=>{const r=await scanDir(h);dirJsons=r.jsons||[];await autoReports("")}};
// Åpne fil: use the file picker that gives handles (so the plan can go into «Sist åpnet"); fall back to the normal file input
{let plain=false;$('#f').closest('label').addEventListener('click',async e=>{if(plain||!window.showOpenFilePicker||window.top!==window)return;e.preventDefault();
  let hs;try{hs=await showOpenFilePicker({id:'dv-plans',multiple:true,types:[{description:'Planer og oppsett',accept:{'application/octet-stream':['.drproj','.tpp','.xml','.json','.csv','.txt']}}]})}
  catch(err){if(err?.name==='AbortError')return;plain=true;$('#f').click();plain=false;return}
  const files=await Promise.all(hs.map(h=>h.getFile()));await openMany(files);for(const h of hs)if(PLAN_RE.test(h.name))await rcAdd(h)})}
let dc=0;const drop=$('#drop');
const isFileDrag=e=>[...(e.dataTransfer?.types||[])].includes('Files');
addEventListener('dragenter',e=>{if(!isFileDrag(e))return;e.preventDefault();dc++;drop.style.display='flex'});
addEventListener('dragleave',()=>{if(--dc<=0){dc=0;drop.style.display='none'}});
addEventListener('dragover',e=>{if(isFileDrag(e))e.preventDefault()});
addEventListener('drop',e=>{if(!isFileDrag(e))return;e.preventDefault();dc=0;drop.style.display='none';
  const hp=[...(e.dataTransfer.items||[])].filter(i=>i.kind==='file'&&i.getAsFileSystemHandle).map(i=>i.getAsFileSystemHandle().catch(()=>null));
  openMany(e.dataTransfer.files).then(()=>Promise.all(hp)).then(async hs=>{for(const h of hs)if(h?.kind==='file')await rcAdd(h)})});
const dlg=$('#dlg');$('#close').onclick=()=>dlg.close();
$('#copyCsv').onclick=async e=>{try{await navigator.clipboard.writeText(CSV_T);e.target.textContent='Kopiert'}catch{e.target.textContent='Kopiering ble blokkert'}};

