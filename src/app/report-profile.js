/* --- Masseprofil (lengdeprofil): terrain along the main line, per area (first step towards «Masseprofil»).
   Terrain heights come from Kartverket's open elevation API (ws.geonorge.no/hoydedata, no key). Points along each main-line
   centerline are converted from the plan's coordinate system (tpCrs) to UTM 32/33/35 (EPSG:2583x) and fetched 50 at a time.
   Heights are cached in localStorage per project + location, so they are fetched once. The Claude preview blocks external
   requests: this only works on GitHub Pages or a locally opened index.html. --- */
const TERR_API='https://ws.geonorge.no/hoydedata/v1/punkt';
let ppArea=store.get('dv-rparea')||'all',ppHover=null,ppBusy=null;
const ppKey=l=>'dv-terr:'+(projName()||TP?.file||'')+':'+l;
function ppStep(len){return len>20000?20:len>8000?10:5}
let ppTerrOn=store.get('dv-ppterr')!=='0';const ppTried=new Set();let ppFail='';
// terrain cached in the browser per project + location (a few tens of kB each); refreshed automatically when older than 30 days
function ppCached(name){return ppTerrOn?ppCachedRaw(name):null}
function ppCachedRaw(name){try{return JSON.parse(localStorage.getItem(ppKey(name))||'null')}catch{return null}}
// sample stations along a main-line location and return UTM33 points (or null if the plan has no known coordinate system)
function ppSamples(c){const proj=MAP?.proj;if(!proj||c.l.cl.length<2)return null;const st=ppStep(c.s1-c.s0),out=[];
  // UTM zone by longitude, as Kartverket accepts 25832 / 25833 / 25835 (keeps the projection accurate in the west and east)
  const lon0=proj.inv(c.l.cl[0][1],c.l.cl[0][2])[1],ks=lon0<12?25832:lon0<24?25833:25835,u=tpCrs(String(ks));
  for(let s=c.s0;s<c.s1+st/2;s+=st){const v=Math.min(s,c.s1),[x,y]=clAt(c.l.cl,v),[lat,lon]=proj.inv(x,y),[e,n]=u.fwd(lat,lon);out.push({st:v,e:Math.round(e*100)/100,n:Math.round(n*100)/100})}out.ks=ks;return out}
async function ppFetch(chain,onProg,force){const todo=chain.filter(c=>{const T=ppCachedRaw(c.name);return force||!T||Date.now()-T.t>30*DAY});let done=0,total=0;const jobs=[];
  for(const c of todo){const S=ppSamples(c);if(!S)throw new Error('Planen mangler et kjent koordinatsystem ('+(MAP?.crs||'ukjent')+')');total+=S.length;jobs.push({c,S,z:new Array(S.length).fill(null),src:new Set()})}
  const batches=[];jobs.forEach(j=>{for(let i=0;i<j.S.length;i+=50)batches.push({j,i,ks:j.S.ks,pts:j.S.slice(i,i+50)})});
  // gentle on Kartverket's free API: two requests at a time, a short pause between rounds, a 20 s timeout per request,
  // and up to 4 retries with growing waits (honouring Retry-After) when it answers 429/5xx or does not answer at all
  const wait=ms=>new Promise(r=>setTimeout(r,ms));onProg&&onProg(0,total);
  const run=async b=>{const q=encodeURIComponent(JSON.stringify(b.pts.map(p=>[p.e,p.n])));let res,last='';
    for(let k=0;k<5;k++){if(k){const ra=+res?.headers?.get?.('retry-after');onProg&&onProg(done,total,k);await wait(isFinite(ra)&&ra>0?Math.min(ra,60)*1e3:[0,1500,4000,10000,20000][k])}
      const ac=new AbortController(),to=setTimeout(()=>ac.abort(),20000);
      try{res=await fetch(`${TERR_API}?koordsys=${b.ks}&geojson=false&punkter=${q}`,{signal:ac.signal})}catch(e){res=null;last=e.name==='AbortError'?'svarte ikke innen 20 s':'';if(!last&&!k)throw new Error('Fikk ikke kontakt med Kartverkets høydedata. Forhåndsvisningen i Claude stenger for eksterne tjenester; åpne vieweren fra GitHub Pages eller som lokal fil.');continue}finally{clearTimeout(to)}
      if(res.ok)break;last='svarte '+res.status+(res.status===429?' (for mange forespørsler)':'');if(res.status!==429&&res.status<500)break}
    if(!res||!res.ok)throw new Error('Kartverket '+(last||'svarte ikke')+'. Prøv igjen om litt.');const js=await res.json(),P=js.punkter||js.points||[];
    P.forEach((p,k)=>{const z=p.z??p.hoyde??null,wt=/hav|sjø|vann|innsjø|elv/i.test(String(p.terreng||''));b.j.z[b.i+k]=z==null||!isFinite(+z)?(wt?0:null):+z;(b.j.w=b.j.w||[])[b.i+k]=wt;if(p.datakilde)b.j.src.add(p.datakilde)});done+=b.pts.length;onProg&&onProg(done,total)};
  for(let k=0;k<batches.length;k+=2){if(k)await wait(150);await Promise.all(batches.slice(k,k+2).map(run))}
  jobs.forEach(j=>{const pts=j.S.map((p,i)=>j.w?.[i]?[p.st,j.z[i],1]:[p.st,j.z[i]]).filter(p=>p[1]!=null);localStorage.setItem(ppKey(j.c.name),JSON.stringify({t:Date.now(),src:[...j.src],step:ppStep(j.c.s1-j.c.s0),pts}))});
  return jobs.length}
// the profile's own «X»: the main line (repLast.X), or one side road / other location on its own, along its own stations
// «Egne strekninger» (manual areas) has no split main line, but the profile still runs along the main line; each area is shown as the
// stretch its segments cover on the main line, or along its own location when it lies off the main line (Magnus: an area on just 12500)
function ppBase(){const L=repLast,X=L?.X;if(!X||X.chain?.length||!X.manual)return X;if(L._pp)return L._pp;const ch=repChain();if(!ch.length)return X;
  let base=0;ch.forEach(c=>{c.base=base;base+=c.s1-c.s0});const tot=base,pos=(name,st)=>{const c=ch.find(c=>c.name===name);if(!c||st===''||st==null||!isFinite(+st))return null;const s=Math.max(c.s0,Math.min(c.s1,+st));return c.base+(c.rev?c.s1-s:s-c.s0)};
  const rng=X.areas.map(a=>{const segs=a.segs||[];if(!segs.length)return null;const on=segs.filter(sg=>ch.some(c=>c.name===sg.loc));
    if(on.length){let lo=Infinity,hi=-Infinity;on.forEach(sg=>{const c=ch.find(c=>c.name===sg.loc),f=sg.from===''||sg.from==null?c.s0:+sg.from,t=sg.to===''||sg.to==null?c.s1:+sg.to;[pos(c.name,f),pos(c.name,t)].forEach(p=>{if(p!=null){lo=Math.min(lo,p);hi=Math.max(hi,p)}})});return hi-lo>1?{a:lo,b:hi}:null}
    const sg=segs.find(sg=>MAP?.locs?.some(l=>l.name===sg.loc&&l.cl.length>1));return sg?{loc:sg.loc,from:sg.from,to:sg.to}:null});
  return L._pp={areas:X.areas,skip:[],chain:ch,cuts:[],bounds:[0,tot],tot,pos,split:true,manual:true,rng}}
function ppSingle(l,skip,from,to){const ss=l.cl.map(p=>p[0]),s0=Math.min(...ss),s1=Math.max(...ss),c={id:l.id,name:l.name,l,s0,s1,base:0,rev:false},tot=s1-s0;
  const f=from===''||from==null||!isFinite(+from)?0:Math.max(0,Math.min(tot,+from-s0)),t=to===''||to==null||!isFinite(+to)?tot:Math.max(0,Math.min(tot,+to-s0));
  return {chain:[c],pos:(n,st)=>n===l.name&&st!==''&&st!=null&&isFinite(+st)?Math.max(0,Math.min(tot,+st-s0)):null,tot,bounds:[0,tot],cuts:[],areas:[{name:l.name}],skip,split:true,single:true,clip:t-f>1&&(f>0||t<tot)?{a:Math.min(f,t),b:Math.max(f,t)}:null}}
function ppX(){const X=ppBase();if(!X)return X;const A=String(ppArea);
  if(X.manual&&!A.startsWith('loc:')&&A!=='all'){const R=X.rng[+A];if(R?.loc){const l=MAP?.locs?.find(l=>l.name===R.loc&&l.cl.length>1);if(l)return ppSingle(l,X.skip,R.from,R.to)}return X}
  if(!A.startsWith('loc:'))return X;const nm=ppArea.slice(4),l=MAP?.locs?.find(l=>l.name===nm&&l.cl.length>1);if(!l)return X;const o=ppSingle(l,X.skip);o.main=X.chain.some(c=>c.name===nm);return o}
async function ppGetTerrain(again,auto){const X=ppX();ppBusy='Henter terreng … 0 %';ppBar();
  // «på nytt» keeps the old terrain until the new one has arrived, so a failed fetch loses nothing
  try{const n=await ppFetch(X.chain,(d,t,tr)=>{ppBusy=`Henter terreng … ${t?Math.round(d/t*100):0} %`+(tr?` · Kartverket svarer tregt, prøver igjen (${tr}/4)`:'');const sp=$('#rppbar .ppst');if(sp)sp.textContent=ppBusy},again);if(n&&!auto)repNote('Terrenghøyder hentet fra Kartverket')}
  catch(e){if(!auto)repNote(e.message);else ppFail=e.message}finally{ppBusy=null;ppBar();ppDraw()}}
function ppBar(){const X0=ppBase(),bar=$('#rppbar');if(!X0?.chain?.length){bar.innerHTML='';$('#rppareas').innerHTML='';return}
  const twN=[...(X0.chain.tw?.values()||[])].map(t=>t.name),mainN=new Set([...X0.chain.map(c=>c.name),...twN]),side=[...new Set((repLast?.B?.side||[]).flat())],others=(MAP?.locs||[]).filter(l=>l.cl.length>1&&l.name&&!mainN.has(l.name)&&!X0.skip.includes(l.name)).map(l=>l.name);
  const sideL=side.filter(n=>others.includes(n)).sort((a,b)=>a.localeCompare(b,'nb',{numeric:true})),restL=others.filter(n=>!side.includes(n)).sort((a,b)=>a.localeCompare(b,'nb',{numeric:true}));
  const mainL=[...X0.chain.map(c=>c.name),...twN],nA=X0.manual?X0.areas.length:X0.bounds.length-1;if(String(ppArea).startsWith('loc:')?!others.includes(ppArea.slice(4))&&!mainL.includes(ppArea.slice(4)):ppArea!=='all'&&!(+ppArea<nA&&(!X0.manual||X0.rng[+ppArea])))ppArea='all';
  const X=ppX(),have=X.chain.filter(c=>ppCached(c.name)).length,all=X.chain.length;
  // area chips like the legend of the area map: click to show that area; side roads and other locations in a select at the end
  const isLoc=String(ppArea).startsWith('loc:');
  $('#rppareas').innerHTML=`<div class="ppchips" role="group" aria-label="Område i masseprofilet"><button type="button" class="ppchip${ppArea==='all'?' on':''}" data-a="all" aria-pressed="${ppArea==='all'}"><i class="all"></i>Hele hovedlinja</button>${X0.areas.map((a,i)=>i<nA&&(!X0.manual||X0.rng[i])?`<button type="button" class="ppchip${String(ppArea)===String(i)?' on':''}" data-a="${i}" aria-pressed="${String(ppArea)===String(i)}"><i style="background:${rpCol(i)}"></i>${esc(a.name)}</button>`:'').join('')}</div>${mainL.length||sideL.length||restL.length?`<select id="ppsel" class="${isLoc?'on':''}" aria-label="Vis én location alene"><option value="">Én location …</option>${mainL.length?`<optgroup label="På hovedlinja">${mainL.map(n=>`<option value="loc:${esc(n)}">${esc(n)}</option>`).join('')}</optgroup>`:''}${sideL.length?`<optgroup label="Sideveger">${sideL.map(n=>`<option value="loc:${esc(n)}">${esc(n)}</option>`).join('')}</optgroup>`:''}${restL.length?`<optgroup label="Andre locations">${restL.map(n=>`<option value="loc:${esc(n)}">${esc(n)}</option>`).join('')}</optgroup>`:''}</select>`:''}`;
  $('#rppareas').querySelectorAll('[data-a]').forEach(b=>b.onclick=()=>{ppArea=b.dataset.a;ppSel=null;store.set('dv-rparea',ppArea);ppBar();ppDraw()});
  bar.innerHTML=`
    <div class="grp" role="group" aria-label="Tid i masseprofilet"><button type="button" class="btn${ppTm?'':' on'}" id="ppall" aria-pressed="${!ppTm}" title="Vis alt som er planlagt, som om det er ferdig utført">Komplett</button><button type="button" class="btn${ppTm?' on':''}" id="pptime" aria-pressed="${ppTm}" title="Gå gjennom planen periode for periode: hva er gravd og fylt, og hva skjer i perioden">I tid</button></div>
    <select id="pphaul" aria-label="Massetransport i profilet" title="Piler for massetransport, samlet per skjæring og fylling"><option value="off">Transport: av</option><option value="top">Transport: største strømmer</option><option value="sel">Transport: bare valgt kropp</option></select>
    <label class="ppchk" title="Terreng fra Kartverkets høydedata. Av: traubunn flat, terrenget utledes av massene."><input type="checkbox" id="ppterr" ${ppTerrOn?'checked':''}> Terreng</label><span class="ppst">${ppBusy?esc(ppBusy):!ppTerrOn?'':have===all?'Kartverket':ppTried.size&&!have?'Fikk ikke hentet terreng':have?`${have} av ${all} hentet`:''}</span>${ppBusy||have===all||!ppTerrOn?'':`<button type="button" class="btn" id="ppget" title="Prøv å hente terrenghøyder fra Kartverket igjen">Prøv igjen</button>`}<span class="grow"></span>
    <span class="ppr">    <button type="button" class="btn" id="ppfit" ${ppZoom?'':'hidden'} title="Vis hele området igjen (også dobbeltklikk i profilet)"><svg class="ic" viewBox="0 0 20 20" aria-hidden="true"><path d="M3 7.5V3h4.5M12.5 3H17v4.5M17 12.5V17h-4.5M7.5 17H3v-4.5"/></svg><span>Vis hele</span></button><button type="button" class="btn ib${ppFlipped(X)?' on':''}" id="ppflipb" aria-label="Speilvend profilet" aria-pressed="${ppFlipped(X)}" title="Speilvend: tegn fra høyt til lavt profilnummer (kartbladet følger med)"><svg class="ic" viewBox="0 0 20 20" aria-hidden="true"><path d="M3 7h13l-3-3M17 13H4l3 3"/></svg></button><button type="button" class="btn${ppMapOn?' on':''}" id="ppmapb" aria-pressed="${ppMapOn}" title="Vis et lite kart som viser hvor på linja profilet er">Kartblad</button><button type="button" class="btn${ppSide?' on':''}" id="ppsideb" aria-pressed="${ppSide}" title="Vis tabellen med aktiviteter og transport ved siden av profilet">Tabell</button>
    <button type="button" class="btn" id="ppvis" popovertarget="ppvmenu" title="Innstillinger for masseprofilet: sideveger, konstruksjoner, lag over traubunn, bredde, skråninger og fart"><svg class="ic" viewBox="0 0 20 20" aria-hidden="true"><path d="M3.5 6h8M15 6h1.5M3.5 14h2M9 14h7.5"/><circle cx="13" cy="6" r="1.8"/><circle cx="7" cy="14" r="1.8"/></svg><span>Innstillinger</span></button></span>`;
  $('#ppterr').onchange=e=>{ppTerrOn=e.target.checked;store.set('dv-ppterr',ppTerrOn?'1':'0');PPM=null;ppBar();ppDraw()};
  // fetch the terrain on its own the first time a line is shown (once per session and line, so a blocked network does not loop)
  if(ppTerrOn&&!ppBusy&&have<all&&MAP?.proj){const k=X.chain.map(c=>c.name).join('|');if(!ppTried.has(k)){ppTried.add(k);setTimeout(()=>ppGetTerrain(false,true),0)}}
  $('#ppall').onclick=()=>{if(!ppTm)return;ppTm=false;store.set('dv-pptm','0');if(ppPlay){clearInterval(ppPlay);ppPlay=null}ppBar();ppDraw()};$('#pptime').onclick=()=>{if(ppTm)return;ppTm=true;store.set('dv-pptm','1');ppBar();ppDraw()};
  $('#ppfit').onclick=()=>{ppZoom=null;ppDraw()};
  $('#ppflipb').onclick=()=>{const S=ppFlipSet(),k=ppFlipKey(ppX());S.has(k)?S.delete(k):S.add(k);pset('ppflip',JSON.stringify([...S]));ppBar();ppDraw()};
  const hs=$('#pphaul');hs.value=ppHaul;hs.onchange=()=>{ppHaul=hs.value;store.set('dv-pphaul2',ppHaul);ppDraw()};
  $('#ppmapb').onclick=()=>{ppMapOn=!ppMapOn;store.set('dv-ppmap',ppMapOn?'1':'0');ppBar();requestAnimationFrame(()=>ppDraw())};$('#ppsideb').onclick=()=>{ppSide=!ppSide;store.set('dv-ppside',ppSide?'1':'0');ppSideSig='';ppBar();requestAnimationFrame(()=>ppDraw())};
  $('#rppmapw').hidden=!ppMapOn;$('#rppmgrip').hidden=!ppMapOn;$('#rppside').hidden=!ppSide;$('#rppcol').hidden=!ppSide;ppTimeBar();
  const s=$('#ppsel');if(s){s.value=isLoc?String(ppArea):'';s.onchange=()=>{ppArea=s.value||'all';ppSel=null;store.set('dv-rparea',ppArea);ppBar();ppDraw()}}
  const g=$('#ppget');if(g)g.onclick=()=>ppGetTerrain(false);const st=$('#rppbar .ppst');if(st&&ppFail&&!have&&ppTerrOn)st.title=ppFail;
  ppCapSig=''}
{const m=$('#ppvmenu');m.addEventListener('beforetoggle',e=>{if(e.newState!=='open')return;const X=ppX();const b=$('#ppvis')?.getBoundingClientRect();if(b){m.style.top=(b.bottom+6)+'px';m.style.left=Math.max(8,Math.min(innerWidth-288,b.right-280))+'px'}
  m.innerHTML=`<div class="mlh"><b>Innstillinger for masseprofilet</b></div><div class="shl">${X?.single?'':`<label class="mi"><input type="checkbox" id="ppsv" ${ppSv?'checked':''}><span class="ml"><span>Sideveger</span><small>Prikk der de krysser, strek under traubunn der de går langs</small></span></label><label class="mi" ${ppSv?'':'hidden'}><input type="checkbox" id="ppsvn" ${ppSvN?'checked':''}><span class="ml"><span>Navn på sideveger</span></span></label>`}
    <label class="mi"><input type="checkbox" id="ppk" ${ppKon?'checked':''}><span class="ml"><span>Konstruksjoner</span><small>K-nummer, bru, viltovergang, kulvert, portal</small></span></label><label class="mi" ${ppKon?'':'hidden'}><span class="ml"><span>Kulvert</span><select id="ppkv" aria-label="Plassering av kulverter"><option value="bunn">Standard: i bunn av fyllingen</option><option value="topp">Standard: i flukt med traubunn</option></select></span></label><button type="button" class="mi" id="ppkonb"><span class="ml"><span>Konstruksjoner …</span><small>Se hva appen har funnet, endre type eller ta bort</small></span></button>
    <label class="mi"><input type="checkbox" id="ppov" ${ppOver?'checked':''}><span class="ml"><span>Lag over traubunn</span><small>Forsterkningslag, bærelag og dekke</small></span></label><button type="button" class="mi" id="ppmlb"><span class="ml"><span>Hovedlinje …</span><small>${X&&!X.single?esc(X.chain.map(c=>c.name).join(' → ')):'Velg locations som utgjør hovedlinja'}</small></span></button><button type="button" class="mi" id="ppgeob"><span class="ml"><span>Bredde og skråninger …</span><small>Per location, brukes til å regne volum om til høyde</small></span></button>${X&&X.chain.every(c=>ppCached(c.name))?`<button type="button" class="mi" id="ppget2"><span class="ml"><span>Hent terreng på nytt</span><small>Terrenget er lagret i nettleseren fra Kartverket</small></span></button>`:''}</div>`;
  const g2=$('#ppget2');if(g2)g2.onclick=()=>{m.hidePopover();ppGetTerrain(true)};
  $('#ppgeob').onclick=()=>{m.hidePopover();ppGeoOpen()};$('#ppkonb').onclick=()=>{m.hidePopover();ppKonOpen()};$('#ppmlb').onclick=()=>{m.hidePopover();mlOpen($('#ppvis'))};
  const sv=$('#ppsv');if(sv){sv.onchange=e=>{ppSv=e.target.checked;store.set('dv-ppsv',ppSv?'1':'0');$('#ppsvn').closest('label').hidden=!ppSv;ppBar();ppDraw()};$('#ppsvn').onchange=e=>{ppSvN=e.target.checked;store.set('dv-ppsvn',ppSvN?'1':'0');ppDraw()}}
  $('#ppk').onchange=e=>{ppKon=e.target.checked;store.set('dv-ppk',ppKon?'1':'0');$('#ppkv').closest('label').hidden=!ppKon;ppDraw()};const kv=$('#ppkv');kv.value=ppKulv;kv.onchange=()=>{ppKulv=kv.value;store.set('dv-ppkv',ppKulv);ppDraw()};
  $('#ppov').onchange=e=>{ppOver=e.target.checked;store.set('dv-ppov',ppOver?'1':'0');ppBar();ppDraw()}})}

// «Konstruksjoner»: everything the app took for a construction, with the type it guessed; change the type or set «Ikke en konstruksjon»
function ppKonOpen(){const m=$('#ppgeomenu'),X=ppX();if(!X)return;const Mo=ppModel(X),K=(Mo.konsAll||[]).slice().sort((a,b)=>a.p0-b.p0),b=$('#ppvis')?.getBoundingClientRect();
  m.innerHTML=`<div class="mlh"><b>Konstruksjoner</b><span>Funnet fra K-nummer eller navn (bru, kulvert, viltovergang, portal) på aktiviteter tegnet som rektangler. «(antatt)» er appens gjetning. Velg «Ikke en konstruksjon» for å ta den bort fra profilet.</span></div>
    ${K.length?`<table class="ppgeo ppkon"><thead><tr><th>Navn</th><th>Pel</th><th>Type</th></tr></thead><tbody>${K.map(k=>`<tr${k.type==='none'?' class="off"':''}><th scope="row" title="${esc(k.name)}">${esc((k.kno&&!k.name.includes(k.kno)?k.kno+' ':'')+k.name)}</th><td>${ppN(k.s0)}–${ppN(k.s1)}</td><td>${ppKtSel(k)}</td></tr>`).join('')}</tbody></table>`:'<p class="ppkon0">Ingen konstruksjoner funnet langs denne linja.</p>'}
    <div class="ppgeof"><button type="button" class="btn" id="ppgeor">Bruk appens forslag for alle</button><button type="button" class="btn primary" id="ppgeoc">Lukk</button></div>`;
  m.querySelectorAll('select[data-kk]').forEach(sl=>sl.onchange=()=>{const k=K.find(k=>k.key===sl.dataset.kk);ppKtSet(k.key,sl.value,k.auto);ppDraw();ppKonOpen();m.querySelector(`select[data-kk="${CSS.escape(k.key)}"]`)?.focus()});
  $('#ppgeor').onclick=()=>{pset('ppktype','');PPM=null;ppSideSig='';ppDraw();ppKonOpen()};$('#ppgeoc').onclick=()=>m.hidePopover();
  if(!m.matches(':popover-open')){if(b){m.style.top=(b.bottom+6)+'px';m.style.left=Math.max(8,Math.min(innerWidth-608,b.right-600))+'px'}m.showPopover()}}
// «Bredde og skråninger»: a small table, one row for the standard and one per location in the profile; empty cells use the standard
function ppGeoOpen(){const m=$('#ppgeomenu'),X=ppX();if(!X)return;const G=ppGeo(),b=$('#ppvis')?.getBoundingClientRect();
  const locs=[...new Map(X.chain.map(c=>[c.name,c.l])).values()],f=v=>v>0?String(+v).replace('.',','):'',rk=v=>v>0?String(Math.round(1/v*10)/10).replace('.',','):'';
  const row=(id,nm,o,ph)=>`<tr data-l="${esc(id)}"><th scope="row" title="${esc(nm)}">${esc(nm)}</th><td><input inputmode="decimal" data-k="w" value="${f(o.w)}" placeholder="${ph.w}" aria-label="Bredde ${esc(nm)}"></td><td><input inputmode="decimal" data-k="fill" value="${f(o.fill)}" placeholder="${ph.fill}" aria-label="Fylling ${esc(nm)}"></td><td><input inputmode="decimal" data-k="soil" value="${f(o.soil)}" placeholder="${ph.soil}" aria-label="Jordskjæring ${esc(nm)}"></td><td><input inputmode="decimal" data-k="rock" value="${rk(o.rock)}" placeholder="${ph.rock}" aria-label="Fjellskjæring ${esc(nm)}"></td><td><input inputmode="numeric" data-k="v" value="${f(o.v)}" placeholder="${ph.v}" aria-label="Fartsgrense ${esc(nm)}"></td></tr>`;
  const d=G.d||{},dph={w:'10',fill:'1,5',soil:'2',rock:'10',v:X.single&&!X.main?'60':'90'},lph=l=>({w:+l.width>0?f(+l.width):f(d.w)||'10',fill:f(d.fill)||'1,5',soil:f(d.soil)||'2',rock:rk(d.rock)||'10',v:X.single?'60':f(d.v)||'90'});
  m.innerHTML=`<div class="mlh"><b>Bredde og skråninger</b><span>Volum per meter regnes om til høyde med bredden som bunnbredde og skråningene på sidene. Tom bredde bruker bredden i fila (grått tall), ellers standard. Fartsgrensen styrer hvor jevn veglinja tegnes (radier og maks stigning etter N100). Sideveger vist alene har 60 km/t som standard.</span></div>
    <table class="ppgeo"><thead><tr><th>Location</th><th title="Bredde i meter">Bredde (m)</th><th title="Fylling, 1:x">Fylling 1:x</th><th title="Jordskjæring, 1:x">Jord 1:x</th><th title="Fjellskjæring, x:1">Fjell x:1</th><th title="Fartsgrense: styrer hvor bratt og hvor brå veglinja kan være (N100: radier i høy- og lavbrekk, maks stigning)">Fart km/t</th></tr></thead><tbody>${row('*','Standard',d,dph)}${locs.map(l=>row(l.name,l.name,G.l?.[l.name]||{},lph(l))).join('')}</tbody></table>
    <div class="ppgeof"><button type="button" class="btn" id="ppgeor">Nullstill</button><button type="button" class="btn primary" id="ppgeoc">Lukk</button></div>`;
  const save=()=>{const N={d:{},l:{...(G.l||{})}};m.querySelectorAll('tr[data-l]').forEach(tr=>{const o={};tr.querySelectorAll('input').forEach(i=>{const v=parseFloat(i.value.replace(',','.'));if(v>0)o[i.dataset.k]=i.dataset.k==='rock'?1/v:v});
      if(tr.dataset.l==='*')N.d=o;else if(Object.keys(o).length)N.l[tr.dataset.l]=o;else delete N.l[tr.dataset.l]});pset('ppgeo',JSON.stringify(N));Object.assign(G,N);ppDraw();const ae=document.activeElement?.closest?.('tr')?.dataset.l,ak=document.activeElement?.dataset?.k;ppGeoOpen();if(ae&&ak)m.querySelector(`tr[data-l="${CSS.escape(ae)}"] input[data-k=${ak}]`)?.focus()};
  m.querySelectorAll('input').forEach(i=>{i.onchange=save;i.onkeydown=e=>{if(e.key==='Enter')i.blur()}});
  $('#ppgeor').onclick=()=>{const N={d:{},l:{...(G.l||{})}};locs.forEach(l=>delete N.l[l.name]);pset('ppgeo',JSON.stringify(N));ppDraw();ppGeoOpen()};$('#ppgeoc').onclick=()=>m.hidePopover();
  if(b){m.style.top=(b.bottom+6)+'px';m.style.left=Math.max(8,Math.min(innerWidth-608,b.right-600))+'px'}if(!m.matches(':popover-open'))m.showPopover()}

// legend with only what is drawn in view; the method in a short «Om beregningen» note
let ppCapSig='';
function ppCap(X,F){const sig=JSON.stringify(F);if(sig===ppCapSig)return;ppCapSig=sig;const sw=(st,t)=>`<span><i style="${st}"></i>${t}</span>`;
  const info=`Volum per meter er delt på bredden til locationen, med skråning 1:1,5 i fylling, 1:2 i jord og 10:1 i fjell som standard (endres under Innstillinger ▸ Bredde og skråninger). Vegetasjon er et 20 cm topplag. Høyden er overdrevet.${F.est?' Uten høydedata ligger traubunn flatt på 0, og terrenget (stiplet) er utledet fra massene: skjæring over linja, fylling under.':''}${F.cl.includes('tun')?' Tunnelen er et hull med såle på traubunn og høyde lik tverrsnittet delt på bredden.':''} Rull for å zoome langs linja, dra for å flytte, dobbeltklikk for hele.`;
  $('#rppcap').innerHTML=`<span class="pplg">${F.cl.map(k=>{const [n,c]=PPC[k];return sw(`background:${c}${k==='tun'?';outline:1px solid var(--mute)':''}${k==='hs'?';background-image:repeating-linear-gradient(135deg,#fff8 0 1px,transparent 1px 4px),linear-gradient('+PPC.fj[1]+' 50%,'+PPC.fst[1]+' 50%);outline:1.5px solid '+c+';outline-offset:-1.5px':''}`,n)}).join('')}${F.tm?sw('background:'+PPACC,'Pågår i perioden')+sw('background:'+PPDONE,'Fylling ferdig')+sw('background:repeating-linear-gradient(135deg,'+PPDONE+' 0 1.2px,'+PPDONE+'38 1.2px 4px);outline:1px solid '+PPDONE+';outline-offset:-1px','Skjæring ferdig (gravd ut)')+sw('background:transparent;outline:1px dashed var(--mute);outline-offset:-1px','Fylling gjenstår'):''}${F.arr?sw('height:3px;background:'+PPHC,'Massetransport'):''}${F.wat?sw('background:linear-gradient(#3b8fd9a6,#3b8fd91a);border-top:1.5px solid #1f6fb8','Sjø / vann (overflate)'):''}<span><i class="tb"></i>Traubunn</span>${F.est?'<span><i class="tb est"></i>Anslått</span>':''}${F.sv?sw('width:7px;height:7px;border-radius:50%;background:#2f6fdf','Sideveg som krysser')+sw('height:3px;background:#2f6fdf','Sideveg langs linja'):''}</span><span class="ppinfo" tabindex="0" title="${esc(info)}">Om beregningen</span>`}
// water along the line (Magnus: sea and lakes, not brooks): the height model gives the water SURFACE, flattened to one height,
// so a run of ≥50 m at the very same height (±5 cm) is water, as is anything the API marks as water. Depth is unknown.
function ppWater(T){const W=[];T.forEach(sg=>{if(sg.est)return;const P=sg.pts;let i=0;while(i<P.length){let j=i;const wt=!!P[i][2];
    if(wt)while(j+1<P.length&&P[j+1][2])j++;else while(j+1<P.length&&Math.abs(P[j+1][1]-P[i][1])<=.05)j++;
    const L=P[j][0]-P[i][0];if(j>i&&L>=(wt?20:50))W.push({a:P[i][0],b:P[j][0],z:P.slice(i,j+1).reduce((s,q)=>s+q[1],0)/(j-i+1),sea:P[i][1]<=1.5});i=j+1}});return W}
// terrain as [[pos,z]] along the main line, between a and b (positions)
function ppTerrain(X,a,b,bins){const out=[];X.chain.forEach(c=>{const T=ppCached(c.name);if(!T){const pts=(bins||[]).filter(x=>x.c===c&&x.p>=a-1e-6&&x.p<=b+1e-6).map(x=>[x.p,x.z]);if(pts.length)out.push({c,pts,est:true});return}const seg=[];T.pts.forEach(([st,z,w])=>{const p=X.pos(c.name,st);if(p!=null&&p>=a-1e-6&&p<=b+1e-6)seg.push(w?[p,z,1]:[p,z])});seg.sort((u,v)=>u[0]-v[0]);if(seg.length)out.push({c,pts:seg})});return out}
/* --- the mass model: volumes per metre in short bins along the main line, stacked into layers, and a traubunn line ---
   Classes come from material names (Statens vegvesen process codes) and mass usage. Depth from area per metre with the
   location width as bottom width and fixed side slopes (horizontal per vertical): fill 1:1,5, soil 1:2, rock 10:1. */
const PPC={tun:['Tunnel','#fbfbfd'],hs:['Halvskjæring','#7f76ad'],veg:['Vegetasjon','#6f9a4c'],myr:['Myr','#4e3b26'],jo:['Jord / løsmasser','#b8834f'],fj:['Fjell','#5b616c'],fst:['Steinfylling','#5a96d8'],fjo:['Jordfylling','#e6c66e'],ov:['Lag over traubunn','#3d4250']};
const PPS={fill:1.5,soil:2,rock:.1,veg:.2};
/* width and slopes per location (Magnus): saved per project; empty = file width (else 10 m) and the standard slopes.
   g = {d:{w,fill,soil,rock}, l:{<location name>:{w,fill,soil,rock}}}; fill/soil as horizontal per vertical, rock as horizontal per vertical too (10:1 = .1) */
/* road-line design values by speed limit, after Statens vegvesen N100/V120: design speed = limit + 10 km/h;
   crest radius from stopping sight distance Rv = Ls²/(2(√1,1+√0,25)²), sag radius Rv = V²/(12,96·av), av 0,3 (0,5 below 60 km/h);
   max grade 8 % at low speed down to 5 % at motorway speed. Approximate, for drawing only. */
const PPDES=[[30,300,250,.08],[40,400,400,.08],[50,800,600,.08],[60,1200,1300,.07],[70,1900,1700,.06],[80,2800,2100,.06],[90,4100,2600,.05],[100,5700,3100,.05],[110,7900,3700,.05]];
function ppDes(v){const r=PPDES.reduce((m,x)=>Math.abs(x[0]-v)<Math.abs(m[0]-v)?x:m,PPDES[0]);return {rc:r[1],rs:r[2],g:r[3]}}
// Whittaker smoother (weighted least squares + λ·Σ curvature²) on the bins in pel order; λ grows until curvature and grade are within limits
function ppRoadFit(bins){const B=bins.map((b,i)=>i).sort((i,j)=>bins[i].p-bins[j].p).map(i=>bins[i]);const n=B.length;if(n<3)return;
  const y0=B.map(b=>b.tb),w=B.map(b=>(b.bru||b.zd?1e3:b.hs&&b.tbh!=null?.6:b.est&&!b.ramp?.05:1)*(b.len||1)),D=B.map(b=>ppDes(b.spd||90));
  // second-difference rows for uneven spacing: k_i = a·y[i-1] + b·y[i] + c·y[i+1]
  const rows=[];for(let i=1;i<n-1;i++){const h1=Math.max(.5,B[i].p-B[i-1].p),h2=Math.max(.5,B[i+1].p-B[i].p),s=2/(h1+h2);rows.push([s/h1,-s/h1-s/h2,s/h2])}
  const solve=lam=>{// banded symmetric matrix, bandwidth 2: M[i][i+k] in m[k][i]
    const m0=w.slice(),m1=new Array(n).fill(0),m2=new Array(n).fill(0),r=y0.map((v,i)=>v*w[i]);
    rows.forEach((q,k)=>{const i=k;const id=[i,i+1,i+2];for(let u=0;u<3;u++)for(let v=u;v<3;v++){const val=lam*q[u]*q[v],a=id[u],d=id[v]-id[u];if(d===0)m0[a]+=val;else if(d===1)m1[a]+=val;else m2[a]+=val}});
    // LDLᵀ for a pentadiagonal SPD matrix
    const d=new Array(n),l1=new Array(n).fill(0),l2=new Array(n).fill(0);for(let i=0;i<n;i++){let v=m0[i];if(i>0)v-=l1[i-1]*l1[i-1]*d[i-1];if(i>1)v-=l2[i-2]*l2[i-2]*d[i-2];d[i]=v||1e-12;
      if(i<n-1){let u=m1[i];if(i>0)u-=l1[i-1]*l2[i-1]*d[i-1];l1[i]=u/d[i]}if(i<n-2)l2[i]=m2[i]/d[i]}
    const z=new Array(n);for(let i=0;i<n;i++){z[i]=r[i]-(i>0?l1[i-1]*z[i-1]:0)-(i>1?l2[i-2]*z[i-2]:0)}const x=new Array(n);for(let i=n-1;i>=0;i--){x[i]=z[i]/d[i]-(i<n-1?l1[i]*x[i+1]:0)-(i<n-2?l2[i]*x[i+2]:0)}return x};
  const ok=y=>{for(let i=1;i<n-1;i++){if(B[i-1].bru||B[i].bru||B[i+1].bru)continue;const q=rows[i-1],k=q[0]*y[i-1]+q[1]*y[i]+q[2]*y[i+1];if(k<0&&-k>1.02/D[i].rc||k>0&&k>1.02/D[i].rs)return false}
    for(let i=1;i<n;i++){if(B[i].bru&&B[i-1].bru)continue;const h=B[i].p-B[i-1].p;if(h<=.5)continue;const gm=Math.max(D[i].g,D[i-1].g),ts=Math.abs(y0[i]-y0[i-1])/h,lim=ts<=gm?gm:Math.max(gm,.08);if(Math.abs(y[i]-y[i-1])/h>lim+.002&&ts<=lim)return false}return true};
  // the norm's max grade first; where the masses need it, single stretches may go up to 8 % (Magnus: done in practice to make the mass balance work)
  let y=solve(1e2);for(let e=2.5;e<=14&&!ok(y);e+=.5)y=solve(10**e);B.forEach((b,i)=>{b.tb=y[i];const j=i?i-1:1,h=Math.abs(B[i].p-B[j].p)||1;b.gr=(y[i]-y[j])/h*(i?1:-1);b.steep=Math.abs(b.gr)>D[i].g+.002})}
function ppGeo(){try{return JSON.parse(pget('ppgeo')||'null')||{d:{},l:{}}}catch{return {d:{},l:{}}}}
function ppGeoOf(G,l,side){const o=G.l?.[l.name]||{},d=G.d||{},v=(k,def)=>o[k]>0?+o[k]:d[k]>0?+d[k]:def;return {spd:o.v>0?+o.v:side?60:d.v>0?+d.v:90,w:o.w>0?+o.w:+l.width>0?+l.width:d.w>0?+d.w:10,S:{fill:v('fill',PPS.fill),soil:v('soil',PPS.soil),rock:v('rock',PPS.rock),veg:PPS.veg}}}
let ppSv=store.get('dv-ppsv')!=='0',ppSvN=store.get('dv-ppsvn')!=='0',ppKon=store.get('dv-ppk')!=='0',ppKulv=store.get('dv-ppkv')||'bunn',ppKons=[],ppOver=store.get('dv-ppov')==='1',ppHit=null,ppBodies=[],PPM=null;
function ppClass(name,usage){const n=String(name||'').toLowerCase().trim();if(usage!=='Cut'&&usage!=='Fill')return null;
  if(/tunnel|\bt-n\d|^32(\.|\s|$)/.test(n))return 'tun';
  if(usage==='Cut'){if(/vegetasjon|matjord|^21\./.test(n))return 'veg';if(/myr|masseutskift/.test(n))return 'myr';if(/fjell|berg|alunskifer|^22(\.|\s|$)/.test(n))return 'fj';return 'jo'}
  if(/forsterk|bærelag|bindlag|slitelag|asfalt|frostsikr|^[567]\d(\.|\s|$)/.test(n))return 'ov';if(/jord|løsmass|matjord/.test(n))return 'fjo';return 'fst'}
const ppH=(A,w,s)=>A<=0?0:s<1e-6?A/w:(-w+Math.sqrt(w*w+4*s*A))/(2*s);
function ppModel(X){const GEO=ppGeo(),key=[repLast?.r?.id,JSON.stringify(TP.fl?.rep||''),JSON.stringify(GEO),X.chain.map(c=>c.name+(ppCached(c.name)?.t||0)+':'+c.s0+'-'+c.s1).join('|'),[...(X.chain.tw?.keys()||[])].join('|'),pget('ppktype')||'',X.skip.join('|')].join('#');if(PPM?.key===key&&PPM.src===repLast)return PPM;
  const A=TP.A,get=k=>A.by.get(k),M=tpMatInfo(A),keep=repKeep(),ex=new Set(X.skip),bins=[],tun={v:0,u:''},used=new Set();
  X.chain.forEach(c=>{if(ex.has(c.name))return;const len=c.s1-c.s0,dx=Math.max(1,len/Math.max(50,Math.min(1200,len/2))),n=Math.max(1,Math.ceil(len/dx)),T=ppCached(c.name)?.pts||[];
    const zAt=st=>{if(!T.length)return null;if(st<=T[0][0])return T[0][1];for(let i=1;i<T.length;i++)if(st<=T[i][0]){const f=(st-T[i-1][0])/((T[i][0]-T[i-1][0])||1);return T[i-1][1]+(T[i][1]-T[i-1][1])*f}return T.at(-1)[1]};
    for(let k=0;k<n;k++){const s0=c.s0+k*len/n,s1=c.s0+(k+1)*len/n,m=(s0+s1)/2;bins.push({c,s0,s1,len:s1-s0,p:X.pos(c.name,m),z:zAt(m),...ppGeoOf(GEO,c.l,!!X.single&&!X.main),a:{},t:{}})}});
  const byLoc=new Map();bins.forEach((b,i)=>{if(!byLoc.has(b.c.id))byLoc.set(b.c.id,[]);byLoc.get(b.c.id).push(b)});
  tpLeaves(A).forEach(t=>{if(keep&&!keep(t))return;const on=chOn(X,t.location);if(!on||ex.has(on.name))return;const L=byLoc.get(on.c.id);if(!L)return;const m=get(t.material),info=m&&M.get(m.name),cl=info&&ppClass(m.name,info.usage);if(!cl)return;
    (t.intervals||[]).forEach(v=>{const w0=on.f(+v[0]),w1=on.f(+v[1]),lo=Math.min(w0,w1),hi=Math.max(w0,w1),q=(+v[2]||0)*(Math.abs(v[1]-v[0])/((hi-lo)||1));if(hi<=lo||!q)return;if(cl==='tun'){tun.v+=q*(hi-lo);tun.u=info.unit}
      L.forEach(b=>{const o=Math.min(hi,b.s1)-Math.max(lo,b.s0);if(o<=0)return;b.a[cl]=(b.a[cl]||0)+q*o/b.len;(b.t[cl]=b.t[cl]||new Set()).add(t._id);b.ta=b.ta||{};(b.ta[cl]=b.ta[cl]||{})[t._id]=((b.ta[cl]||{})[t._id]||0)+q*o/b.len;b.u=b.u||{};b.u[cl]=info.unit;used.add(t._id)})})});
  bins.sort((u,v)=>u.p-v.p);
  // layers and traubunn per bin
  // no terrain (no coordinates, or no height data): keep traubunn flat at 0 and put the ground where the masses say it is:
  // cuts rise above the line, fills hang below it. The ground line is then drawn dashed as «utledet».
  bins.forEach(b=>{if(b.z!=null)return;const a=b.a,w=b.w,PPS=b.S,sf=(a.myr||0)+(a.jo||0),F=(a.fst||0)+(a.fjo||0),v=a.veg?.2:0,dS=ppH(sf,w,PPS.soil),dR=ppH(a.fj||0,w+2*PPS.soil*dS,PPS.rock),hF=ppH(F,w,PPS.fill);
    b.zd=true;b.z=a.fj&&F?v+dS+(dR-hF)/2:F?v+dS-hF:(a.fj||sf||a.veg)?v+dS+dR:0});
  bins.forEach(b=>{const a=b.a,w=b.w,PPS=b.S,z=b.z??0,soft=(a.myr||0)+(a.jo||0),F=(a.fst||0)+(a.fjo||0),dv=a.veg?Math.min(.2,ppH(a.veg,w,PPS.soil)||.2):0;
    const dMyr=ppH(a.myr||0,w,PPS.soil),dSoft=ppH(soft,w,PPS.soil),dRock=ppH(a.fj||0,w+2*PPS.soil*dSoft,PPS.rock);b.L={};
    const top=z,veg0=top,veg1=top-(a.veg?.2:0);if(a.veg)b.L.veg=[veg0,veg1];
    if(a.myr)b.L.myr=[veg1,veg1-dMyr];if(a.jo)b.L.jo=[veg1-dMyr,veg1-dSoft];
    const rockTop=veg1-dSoft;if(a.fj)b.L.fj=[rockTop,rockTop-dRock];
    const hsMix=F&&a.fj?Math.min(F,a.fj)/(F+a.fj):0;// halvskjæring only when the smaller of cut and fill is at least 15 % (Magnus); else the bigger one rules
    if(hsMix>=.15){b.hs=true;b.tb=null;/* cut and fill in one section: the road sits about where the net area puts it (balanced = on the ground under the soil) */const net=F-a.fj;b.tbh=rockTop+(net>=0?ppH(net,w,PPS.fill):-ppH(-net,w,PPS.rock))}else if(F&&F>=(a.fj||0)){const base=veg1-dSoft;b.tb=base+ppH(F,w,PPS.fill)}else if(a.fj||soft||a.veg){b.tb=a.fj?rockTop-dRock:veg1-dSoft}else b.tb=null;
    b.F=F});
  // traubunn where unknown (no masses, or halvskjæring): straight line between the nearest known bins
  const known=bins.map((b,i)=>b.tb!=null?i:-1).filter(i=>i>=0);bins.forEach((b,i)=>{b.est=b.tb==null;if(!b.est)return;const L=known.filter(k=>k<i).at(-1),R=known.find(k=>k>i);
    if(L!=null&&R!=null){const f=(b.p-bins[L].p)/((bins[R].p-bins[L].p)||1);b.tb=bins[L].tb+(bins[R].tb-bins[L].tb)*f}else if(L!=null)b.tb=bins[L].tb;else if(R!=null)b.tb=bins[R].tb;else b.tb=b.z});
  bins.forEach(b=>{if(b.hs&&b.tbh!=null)b.tb=b.tbh;if(b.zd)b.tb=0});// without terrain the road is flat on 0 (Magnus): no humps guessed from the masses
  // the road line: fitted to the traubunn the masses suggest, but as smooth as a real road must be (Magnus): crest and sag radii and the
  // max grade for the location's speed limit (Innstillinger ▸ Bredde og skråninger). Bins whose traubunn the masses give weigh most.
  ppRoadFit(bins);
  bins.forEach(b=>{b.Lc={...b.L}}); // the plain cut layers, kept for bins that turn out to lie under a bridge
  // halvskjæring: rock down to traubunn, fill up to traubunn from below; plain fill: fill body from the dug bottom up to traubunn
  bins.forEach(b=>{const a=b.a;if(b.hs){const top=b.L.fj?b.L.fj[0]:(b.z??0);delete b.L.fj;b.L.hs=[Math.max(top,b.tb),Math.min(top,b.tb)];b.a.hs=1;b.t.hs=new Set([...(b.t.fj||[]),...(b.t.fst||[]),...(b.t.fjo||[])]);b.ta=b.ta||{};b.ta.hs={};['fj','fst','fjo'].forEach(k=>Object.entries(b.ta[k]||{}).forEach(([id,v])=>b.ta.hs[id]=(b.ta.hs[id]||0)+v))}
    else if(b.F&&b.F>=(a.fj||0)){const lo=(b.z??0)-(a.veg?.2:0)-ppH((a.myr||0)+(a.jo||0),b.w,b.S.soil),fc=(a.fst||0)>=(a.fjo||0)?'fst':'fjo';b.L[fc]=[b.tb,lo]}
    if(a.ov)b.L.ov=[b.tb+ppH(a.ov,b.w,b.S.fill),b.tb];
    // tunnel: a hole in the rock, floor on traubunn, height = cross-section / width
    if(a.tun)b.L.tun=[b.tb+a.tun/b.w,b.tb]});
  // constructions: blocks named with a K-number, or bridges, culverts, wildlife crossings and portals (by task or material name)
  const K=new Map(),kRe=/\bK\s?-?(\d{3})\b/i,tRe=t=>/vilt|fauna/.test(t)?'vilt':/kulvert|culvert|stikkrenne|rørgjennomf/.test(t)?'kulv':/\bbru\b|\bbro\b|bridge|\bbru(?!k)[a-zæøå]/.test(t)?'bru':/portal/.test(t)?'port':null;
  tpLeaves(A).forEach(t=>{if(keep&&!keep(t))return;const on=chOn(X,t.location),c=on?.c;if(!c||ex.has(c.name)||ex.has(on.name))return;const nm=tpTaskName(t,get)||'',mn=get(t.material)?.name||'',n=nm.toLowerCase();
    const st=(t.intervals||[]).flatMap(v=>[+v[0],+v[1]]).filter(isFinite).map(on.f);if(!st.length)return;const span=Math.max(...st)-Math.min(...st);
    // by material only for short blocks (a «Bru» material on a task over the whole tunnel is not a bridge)
    const kn=nm.match(kRe),tyN=tRe(n),ty=tyN||(!/montasje|arbeid|rigg|sikring|komplett|mobil|slakk/.test(n)&&span<=Math.min(500,(c.s1-c.s0)*.3)&&tRe(mn.toLowerCase()));if(!kn&&!ty)return;
    // constructions are drawn as rectangles (blocks) in the plan; a line task (a tunnel drive, an excavation) is not one, even with a K-number
    const blk=t.order===2||t.mustHaul===false;if(!blk||ppClass(mn,M.get(mn)?.usage)==='tun')return;const key=kn?'K'+kn[1]:c.name+'|'+nm;
    const k=K.get(key)||{key,name:nm,kno:kn?'K'+kn[1]:'',type:ty||'konstr',byName:!!tyN,c,s0:Infinity,s1:-Infinity,tasks:new Set()};if(tyN)k.byName=true;k.s0=Math.min(k.s0,...st);k.s1=Math.max(k.s1,...st);k.tasks.add(t._id);if(!k.type||k.type==='konstr')k.type=ty||'konstr';if(/dokumentasjon|brukstillatelse|behandlingstid|søknad|godkjenning|prosjektering|byggesak/.test(n))k.admin=true;K.set(key,k)});
  const kons=[...K.values()].map(k=>{const p0=X.pos(k.c.name,k.s0),p1=X.pos(k.c.name,k.s1);return p0==null||p1==null?null:{...k,p0:Math.min(p0,p1),p1:Math.max(p0,p1)}}).filter(Boolean);
  // a construction whose span lies mostly over ground with no masses in the plan goes over the ground: treat it as a bridge (Magnus).
  // A «bru» found only from the material name, over a span full of masses, is not trusted as a bridge.
  kons.forEach(k=>{const inS=bins.filter(x=>x.p>k.p0&&x.p<k.p1);if(!inS.length)return;const L=inS.reduce((s,x)=>s+x.len,0),E=inS.filter(x=>!Object.keys(x.a).some(c=>c!=='ov'&&x.a[c]>0)).reduce((s,x)=>s+x.len,0);k.gap=L?E/L:0;
    if(k.type==='konstr'&&k.p1-k.p0>=15&&k.gap>=.5){k.type='bru';k.byGap=true}else if(k.type==='bru'&&!k.byName&&k.gap<.3)k.type='konstr'});
  // paperwork with a K-number (documentation, permits) is no construction; the user can set the type of any of them (Magnus), «none» hides it
  const KT=ppKtMap();kons.forEach(k=>{if(k.admin||k.p1-k.p0>1000&&!(k.type==='bru'&&k.byName)){k.type='none';k.byGap=false}k.auto=k.type;const u=KT[k.key];if(u&&u!==k.auto){k.type=u;k.user=true;if(u!=='bru')k.byGap=false}});const konsAll=kons.slice();for(let i=kons.length-1;i>=0;i--)if(kons[i].type==='none')kons.splice(i,1);
  // bridges: the deck runs from the top of the fill at one end to the top of the fill at the other (it may rise or fall);
  // with no fill within 80 m of an end, the deck sits on traubunn there (e.g. a crossing inside a tunnel). The road line (traubunn) follows the deck over the whole bridge, also where the plan has fill under it (Magnus).
  // Deck ends: where the fitted road line is just outside each end (Magnus: the low end of a bridge can sit lower than the top of the
  // nearest fill or the top edge of a halvskjæring, which was used before and lifted the deck too high)
  kons.forEach(k=>{if(k.type!=='bru')return;const end=(p,dir)=>{let best=null;bins.forEach(x=>{const d=(x.p-p)*dir;if(d<0||d>80||x.bru)return;if(!best||Math.abs(x.p-p)<Math.abs(best.p-p))best=x});
      if(best)return best.tb;const n=bins.reduce((m,v)=>!m||Math.abs(v.p-p)<Math.abs(m.p-p)?v:m,null);return n?n.tb:0};
    k.d0=end(k.p0,-1);k.d1=end(k.p1,1);
    // bins only partly under the bridge carry the deck height too, so the road meets the deck at the bridge's first and last pel
    bins.forEach(x=>{if(x.p>k.p0&&x.p<k.p1)return;if(x.p+x.len/2>k.p0&&x.p-x.len/2<k.p1){const q=Math.max(k.p0,Math.min(k.p1,x.p));x.tb=k.d0+(k.d1-k.d0)*(q-k.p0)/((k.p1-k.p0)||1);x.est=false}});
    // the road has to climb (or drop) to the deck: going out from each bridge end, bins whose traubunn would need a grade steeper
    // than 8 % to reach the deck are re-drawn as an estimated ramp from the first bin that fits (Magnus). Their masses stay as they are.
    const ramp=(p,z,dir)=>{const out=bins.filter(x=>(x.p-p)*dir>0&&!(x.p+x.len/2>k.p0&&x.p-x.len/2<k.p1)&&Math.abs(x.p-p)<=300).sort((u,v)=>Math.abs(u.p-p)-Math.abs(v.p-p));
      const ok=out.findIndex(x=>!x.est&&!x.bru&&Math.abs(x.tb-z)<=.08*Math.abs(x.p-p)+.5);if(ok<=0)return;const A=out[ok];
      for(let i=0;i<ok;i++){const x=out[i];if(x.bru)break;x.tb=z+(A.tb-z)*Math.abs(x.p-p)/Math.abs(A.p-p);x.est=true;x.ramp=true}};
    ramp(k.p0,k.d0,-1);ramp(k.p1,k.d1,1);bins.forEach(x=>{if(!(x.p>k.p0&&x.p<k.p1))return;x.tb=k.d0+(k.d1-k.d0)*(x.p-k.p0)/((k.p1-k.p0)||1);x.bru=true;x.est=false;
      // under a bridge the masses are foundations and pier works, not road: cuts go down from the terrain, fills sit on the terrain, no halvskjæring
      const z=x.z??0;x.L={...x.Lc};x.hs=false;if(x.F){const fc=(x.a.fst||0)>=(x.a.fjo||0)?'fst':'fjo';x.L[fc]=[z+ppH(x.F,x.w,x.S.fill),z]}if(x.a.tun)x.L.tun=[x.tb+x.a.tun/x.w,x.tb]})});
  // with bridges the road was bent to the decks: fit it again with the decks held, so the road meets them with proper radii and no sharp
  // knees, then move the layers that sit on traubunn (fill tops, halvskjæring, layers above, tunnel) with it
  if(bins.some(x=>x.bru)){const old=bins.map(x=>x.tb);ppRoadFit(bins);bins.forEach((x,i)=>{if(x.bru)return;const o=old[i],t=x.tb,d=t-o;if(Math.abs(d)<1e-6)return;const L=x.L;
    ['fst','fjo'].forEach(c=>{if(L[c]&&Math.abs(L[c][0]-o)<1e-6)L[c]=[t,Math.min(t,L[c][1])]});if(L.hs){const [h,l]=L.hs;L.hs=Math.abs(h-o)<1e-6?[Math.max(t,l),Math.min(t,l)]:[Math.max(h,t),Math.min(h,t)]}
    if(L.ov)L.ov=[L.ov[0]+d,L.ov[1]+d];if(L.tun)L.tun=[L.tun[0]+d,L.tun[1]+d]})}
  // side roads joining the main line (Intersection in the file): crossing ones as a point at the junction, ones that run along the main line as a line under traubunn
  const sroads=[];if(!X.single){const near=(x,y)=>{let best=null;X.chain.forEach(c=>{const cl=c.l.cl;for(let i=1;i<cl.length;i++){const ax=cl[i-1][1],ay=cl[i-1][2],dx=cl[i][1]-ax,dy=cl[i][2]-ay,L2=dx*dx+dy*dy;let t=L2?((x-ax)*dx+(y-ay)*dy)/L2:0;t=Math.max(0,Math.min(1,t));
      const d=Math.hypot(x-ax-t*dx,y-ay-t*dy);if(!best||d<best.d)best={d,c,st:cl[i-1][0]+(cl[i][0]-cl[i-1][0])*t,dir:Math.atan2(dy,dx)}}});return best};
    [...A.by.values()].forEach(o=>{if(o._cls!=='domain__Intersection')return;const on=chOn(X,o.locationTo),c=on?.c;const sl=MAP?.locById?.get(o.parent);if(!c||!sl||ex.has(sl.name)||chOn(X,sl.id)||sroads.some(q=>q.id===sl.id))return;
      const p=X.pos(c.name,on.f(+o.stationTo));if(p==null)return;const w=Math.max(15,(+c.l.width||10)/2+10);let lo=Infinity,hi=-Infinity,along=0;
      if(sl.cl.length>1){const hits=sl.cl.map(q=>near(q[1],q[2])).filter(h=>h&&h.d<w);hits.forEach(h=>{const hp=X.pos(h.c.name,h.st);if(hp!=null){lo=Math.min(lo,hp);hi=Math.max(hi,hp)}});along=isFinite(lo)?hi-lo:0}
      sroads.push({name:sl.name,id:sl.id,p,lo:along>40?lo:p,hi:along>40?hi:p,along:along>40})})}
  // time span of the tasks in the profile (for the «I tid» slider)
  let tmin=Infinity,tmax=-Infinity;used.forEach(id=>{const t=get(id),t0=tpTime(t?.startTime),t1=tpTime(t?.finishTime);if(isFinite(t0))tmin=Math.min(tmin,t0);if(isFinite(t1))tmax=Math.max(tmax,t1)});
  // hauls (domain__Haul: parent = source task, destination = receiving task) with both ends placed on the line where possible
  const hauls=[],ep=(id,st)=>{const t=get(id);if(!t)return null;const on=chOn(X,t.location),c=on?.c,ln=on?.tw?on.name:c?c.name:get(t.location)?.name||'?';let p=null;
    if(c&&!ex.has(c.name)){const s=isFinite(+st)&&st!==null&&st!==''?+st:(()=>{const v=(t.intervals||[]).flatMap(v=>[+v[0],+v[1]]).filter(isFinite);return v.length?(Math.min(...v)+Math.max(...v))/2:null})();p=s==null?null:X.pos(c.name,on.f(s))}
    const sr=!c?sroads.find(r=>r.id===t.location):null;return {id,loc:ln,on:!!c,p,jp:sr?sr.p:null}};
  [...A.by.values()].forEach(o=>{if(o._cls!=='domain__Haul')return;const q=+o.quantity||0;if(q<=0)return;const st=get(o.parent),dt=get(o.destination);if(!st||!dt)return;if(keep&&!keep(st)&&!keep(dt))return;
    const s=ep(o.parent,o.sourceCenterStation),d=ep(o.destination,o.destinationCenterStation);if(!s||!d)return;if(!s.on&&!d.on)return;const sm=get(o.sourceMaterial??st.material);hauls.push({s,d,q,dist:+o.distance||0,u:sm?(M.get(sm.name)?.unit||''):''})});
  PPM={key,src:repLast,bins,tun,kons,konsAll,sroads,tmin,tmax,hauls};return PPM}
/* --- Masseprofil i tid: periods to step through, progress per bin from each task's own time-location line --- */
let ppTm=store.get('dv-pptm')==='1',ppPer=store.get('dv-ppper')||'m',ppPi=null,ppPlay=null,ppHaul=store.get('dv-pphaul2')||'sel',ppSide=store.get('dv-ppside')!=='0',ppSel=null,ppHl=null,ppArcs=[],PPACT=null,ppSideSig='';
const PPACC='#e8590c',PPDONE='#37b24d',PPHC='#c2185b',PPCUT=new Set(['veg','myr','jo','fj','tun','hs']),PPPER={w:'1 uke','2w':'2 uker',m:'1 måned',q:'1 kvartal'};
function ppPerStart(t,per){const d=new Date(t),y=d.getUTCFullYear(),m=d.getUTCMonth();if(per==='m')return Date.UTC(y,m,1);if(per==='q')return Date.UTC(y,m-m%3,1);return Date.UTC(y,m,d.getUTCDate())-((d.getUTCDay()+6)%7)*DAY}
function ppPerAdd(t,per,n){if(per==='w'||per==='2w')return t+(per==='w'?7:14)*n*DAY;const d=new Date(t);return Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+n*(per==='q'?3:1),1)}
const ppWeek=t=>{const d=new Date(t),th=t+(3-(d.getUTCDay()+6)%7)*DAY,y=new Date(th).getUTCFullYear();return [y,Math.floor((th-Date.UTC(y,0,1))/DAY/7)+1]};
function ppPeriods(Mo){if(!isFinite(Mo.tmin))return null;const P0=ppPerStart(Mo.tmin,ppPer);let n=1;while(ppPerAdd(P0,ppPer,n)<Mo.tmax&&n<3000)n++;return {P0,n,at:i=>[ppPerAdd(P0,ppPer,i),ppPerAdd(P0,ppPer,i+1)]}}
function ppPerLabel(D0,D1){if(ppPer==='m'){const s=new Date(D0).toLocaleString('nb-NO',{month:'long',year:'numeric',timeZone:'UTC'});return s[0].toUpperCase()+s.slice(1)}
  if(ppPer==='q'){const d=new Date(D0);return (Math.floor(d.getUTCMonth()/3)+1)+'. kvartal '+d.getUTCFullYear()}const [y,w]=ppWeek(D0);return ppPer==='w'?`Uke ${w} ${y}`:`Uke ${w}–${ppWeek(D0+7*DAY)[1]} ${y}`}
// the current window [D0,D1) or null when showing the complete profile
function ppWin(Mo){if(!ppTm)return null;const P=ppPeriods(Mo);if(!P)return null;if(ppPi==null){ppPi=0;const now=Date.now();for(let i=0;i<P.n;i++)if(P.at(i)[0]<=now&&P.at(i)[1]>now){ppPi=i;break}}
  ppPi=Math.max(0,Math.min(P.n-1,ppPi));const [D0,D1]=P.at(ppPi);return {D0,D1,P}}
function ppActs(){if(PPACT?.A===TP.A&&PPACT.lay===lsel.value)return PPACT.m;const m=new Map();try{tpBuild(TP.A,lsel.value,null,{all:true}).activities.forEach(a=>m.set(String(a.id),a))}catch(e){}PPACT={A:TP.A,lay:lsel.value,m};return m}
// progress of one task in [D0,D1): line tasks by their front (follows the work calendar), blocks evenly over their duration
function ppProg(id,D0,D1){const t=TP.A.by.get(id);if(!t)return {fd:0,fw:0,blk:true};const a=ppActs().get(String(id)),t0=a?.info?.t0??tpTime(t.startTime),t1=a?.info?.t1??tpTime(t.finishTime);
  if(!isFinite(t0)||!isFinite(t1))return {fd:0,fw:0,blk:true,nod:true};const f=x=>Math.max(0,Math.min(1,(x-t0)/((t1-t0)||1)));
  if(D1<=t0)return {fd:0,fw:0,blk:true,t0,t1};if(D0>=t1)return {fd:1,fw:0,blk:true,t0,t1};
  if(!a?.ptsS||a.kind==='block'||t.order===2||t.mustHaul===false)return {fd:f(D1),fw:f(D1)-f(Math.max(D0,t0)),blk:true,t0,t1};
  const st=a.ptsS[0][0],e=a.ptsS.at(-1)[0],f0=D0>t0?frontAt(a,D0):st,f1=D1<t1?frontAt(a,D1):e;return {done:[Math.min(st,f1),Math.max(st,f1)],win:[Math.min(f0,f1),Math.max(f0,f1)],t0,t1,fd:f(D1),fw:f(D1)-f(Math.max(D0,t0))}}
// per bin and class: share done before the window (pre), inside it (win), and what is left
function ppTimeState(Mo,W){const key=W.D0+'|'+W.D1;if(Mo.tsKey===key)return;const P=new Map(),pg=id=>{if(!P.has(id))P.set(id,ppProg(id,W.D0,W.D1));return P.get(id)};
  Mo.bins.forEach(b=>{b.fd={};b.fw={};Object.entries(b.ta||{}).forEach(([cl,m])=>{let tot=0,fd=0,fw=0;Object.entries(m).forEach(([id,v])=>{const g=pg(id);tot+=v;
    if(g.blk){fd+=v*g.fd;fw+=v*g.fw}else{const ov=r=>Math.max(0,Math.min(r[1],b.s1)-Math.max(r[0],b.s0))/b.len;fd+=v*ov(g.done);fw+=v*ov(g.win)}});if(tot>0){b.fd[cl]=Math.min(1,fd/tot);b.fw[cl]=Math.min(b.fd[cl],fw/tot)}})});
  Mo.prog=P;Mo.tsKey=key}
function ppTimeBar(){const el=$('#rpptime');const X=ppX();if(!el)return;if(!ppTm||!X?.chain?.length||!TP){el.hidden=true;return}const Mo=ppModel(X),W=ppWin(Mo);el.hidden=false;
  if(!W){el.innerHTML='<span>Aktivitetene i profilet har ingen datoer.</span>';return}
  if(!el.firstChild||!$('#pptr')){el.innerHTML=`<button type="button" class="btn ib" id="ppprev" aria-label="Forrige periode" title="Forrige periode"><svg class="ic" viewBox="0 0 20 20" aria-hidden="true"><path d="M12 5l-5 5 5 5"/></svg></button><button type="button" class="btn ib" id="ppplay" aria-label="Spill av" title="Spill av periode for periode">${PLAYI}</button><button type="button" class="btn ib" id="ppnext" aria-label="Neste periode" title="Neste periode"><svg class="ic" viewBox="0 0 20 20" aria-hidden="true"><path d="M8 5l5 5-5 5"/></svg></button><input type="range" id="pptr" min="0" step="1" aria-label="Periode i masseprofilet"><b id="pptl"></b><select id="ppper" aria-label="Lengde på perioden">${Object.entries(PPPER).map(([k,v])=>`<option value="${k}">Periode: ${v}</option>`).join('')}</select><span id="ppts" class="ppts"></span>`;
    const go=i=>{ppPi=i;ppTimeBar();ppDraw()};$('#ppprev').onclick=()=>go(ppPi-1);$('#ppnext').onclick=()=>go(ppPi+1);$('#pptr').oninput=e=>go(+e.target.value);
    $('#ppper').onchange=e=>{const W0=ppWin(ppModel(ppX()));ppPer=e.target.value;store.set('dv-ppper',ppPer);ppPi=null;if(W0){const P=ppPeriods(ppModel(ppX()));for(let i=0;i<P.n;i++)if(P.at(i)[1]>W0.D0){ppPi=i;break}}ppTimeBar();ppDraw()};
    $('#ppplay').onclick=()=>{const b=$('#ppplay');if(ppPlay){clearInterval(ppPlay);ppPlay=null;b.innerHTML=PLAYI;b.setAttribute('aria-label','Spill av');return}const P=ppWin(ppModel(ppX()))?.P;if(!P)return;if(ppPi>=P.n-1)ppPi=0;b.innerHTML=PAUSEI;b.setAttribute('aria-label','Pause');
      ppPlay=setInterval(()=>{const P=ppWin(ppModel(ppX()))?.P;if(!P||ppPi>=P.n-1||$('#rpprw').hidden||!ppTm){clearInterval(ppPlay);ppPlay=null;const bb=$('#ppplay');if(bb){bb.innerHTML=PLAYI;bb.setAttribute('aria-label','Spill av')}return}ppPi++;ppTimeBar();ppDraw()},900)}}
  const r=$('#pptr');r.max=W.P.n-1;r.value=ppPi;$('#ppper').value=ppPer;$('#ppprev').disabled=ppPi<=0;$('#ppnext').disabled=ppPi>=W.P.n-1;
  $('#pptl').textContent=ppPerLabel(W.D0,W.D1);$('#pptl').title=fmtD(W.D0)+' – '+fmtD(W.D1-DAY)}
/* --- Massetransport: hauls summed per pair of bodies (source body → receiving body, or a location off the line), few arrows --- */
const ppN=v=>Math.round(v).toLocaleString('nb-NO');
function ppStOf(x,p){return x.c.rev?x.c.s1-(p-x.c.base):x.c.s0+(p-x.c.base)}
function ppBodyLabel(B){const f=B.bins[0],e=B.bins.at(-1),s0=ppStOf(f,f.p-f.len/2),s1=ppStOf(e,e.p+e.len/2),locs=[...new Set(B.bins.map(x=>x.c.name))];return PPC[B.cl][0]+' pel '+ppN(Math.min(s0,s1))+'–'+ppN(Math.max(s0,s1))+(ppX()?.chain?.length>1?' ('+locs.join(', ')+')':'')}
function ppAreaAt(X,p){if(!X.bounds||X.single||X.manual)return '';let i=0;while(i<X.bounds.length-2&&p>X.bounds[i+1])i++;return X.areas[i]?.name||''}
// share of a haul that falls in the window: overlap of the window with the time both tasks run (or the source task's time)
function ppHaulF(h,W){if(!W)return 1;const s=ppProg(h.s.id,W.D0,W.D1),d=ppProg(h.d.id,W.D0,W.D1);if(s.nod||!isFinite(s.t0))return 0;let i0=Math.max(s.t0,isFinite(d.t0)?d.t0:s.t0),i1=Math.min(s.t1,isFinite(d.t1)?d.t1:s.t1);if(!(i1>i0)){i0=s.t0;i1=s.t1}
  if(i1<=i0)return i0>=W.D0&&i0<W.D1?1:0;return Math.max(0,Math.min(i1,W.D1)-Math.max(i0,W.D0))/(i1-i0)}
function ppPairs(Mo,X,a,b,W,bodies){const node=e=>{if(e.on){if(e.p==null)return {key:'l:'+e.loc,label:e.loc,p:null};if(e.p<a-1e-6||e.p>b+1e-6){const nm=ppAreaAt(X,e.p);return {key:'o:'+nm+(e.p<a?'L':'R'),label:nm||'utenfor utsnittet',edge:e.p<a?-1:1}}
      const inB=B=>e.p>=B.p0-1e-6&&e.p<=B.p1+1e-6,B=bodies.find(B=>B.tasks.has(e.id)&&inB(B))||bodies.find(B=>B.tasks.has(e.id)&&Math.min(Math.abs(e.p-B.p0),Math.abs(e.p-B.p1))<50);
      if(B)return {key:'b'+bodies.indexOf(B),B,label:ppBodyLabel(B)};const x=X.chain.find(c=>c.name===e.loc);return {key:'p:'+e.loc+':'+Math.round(e.p/50),p:e.p,label:e.loc+' pel '+ppN(x?(x.rev?x.s1-(e.p-x.base):x.s0+(e.p-x.base)):e.p)}}
    return {key:'l:'+e.loc,label:e.loc,p:e.jp!=null&&e.jp>=a&&e.jp<=b?e.jp:null,ext:true}};
  const M=new Map();(Mo.hauls||[]).forEach(h=>{const S=node(h.s),D=node(h.d);if(S.key===D.key)return;if(S.edge&&D.edge)return;const f=ppHaulF(h,W);if(f<=1e-6)return;const k=S.key+'>'+D.key;
    const r=M.get(k)||{k,S,D,q:0,qd:0,n:0,u:h.u,tasks:new Map(),list:[]};const q=h.q*f;r.q+=q;r.qd+=q*h.dist;r.n++;r.list.push(h);const tk=h.s.id+'>'+h.d.id;r.tasks.set(tk,(r.tasks.get(tk)||0)+q);M.set(k,r)});
  // amounts that round to 0 (DynaRoad lists 0,00 hauls too) are left out
  return [...M.values()].filter(r=>r.q>=.5).sort((u,v)=>v.q-u.q)}
function ppTaskName(id){const t=TP.A.by.get(id);return t?tpTaskName(t,k=>TP.A.by.get(k))||'Aktivitet':'?'}
// arrows: thickness by quantity, arc height by distance, label with the amount; returns hit shapes
function ppArrows(g,pairs,geo,o){const out=[];if(!pairs.length)return out;const qmax=Math.max(...pairs.map(p=>p.q)),acc=PPHC,ink=css('--ink'),labs=[];
  const ends=pairs.map(r=>{let A=geo(r.S,null);const B=geo(r.D,A);if(!A&&B)A=geo(r.S,B);return A&&B?{r,A,B}:null}).filter(Boolean);
  // several arrows on one body: spread their ends along the body, ordered by where the other end is, so they fan out instead of piling up
  const att=new Map();ends.forEach(e=>[['S','A','B'],['D','B','A']].forEach(([k,me,ot])=>{const N=e.r[k];if(!N.B)return;if(!att.has(N.key))att.set(N.key,[]);att.get(N.key).push({e,me,ox:e[ot][0],N})}));
  att.forEach(L=>{if(L.length<2||!o.rng)return;const [x0,x1]=o.rng(L[0].N.B);L.sort((u,v)=>u.ox-v.ox);L.forEach((q,i)=>{const x=x0+(x1-x0)*(i+1)/(L.length+1);q.e[q.me]=[x,o.yAt(L[0].N.B,x)]})});
  ends.forEach(({r,A,B})=>{
    const hl=ppHl===r.k,w=1.5+5*Math.sqrt(r.q/qmax),dx=B[0]-A[0],h=18+Math.min(70,Math.abs(dx)*.3);let cy=Math.min(A[1],B[1])-h;cy=Math.max(cy,(o.top+6-.25*(A[1]+B[1]))/.5);const cx=(A[0]+B[0])/2;
    g.save();g.globalAlpha=hl||!ppHl?.85:.25;g.strokeStyle=hl?ink:acc;g.fillStyle=g.strokeStyle;g.lineWidth=w;g.lineCap='round';
    // stop short of the end so the head sits on the target
    const tA=.97,ex=(1-tA)**2*A[0]+2*(1-tA)*tA*cx+tA*tA*B[0],ey=(1-tA)**2*A[1]+2*(1-tA)*tA*cy+tA*tA*B[1];g.beginPath();g.moveTo(A[0],A[1]);g.quadraticCurveTo(cx,cy,ex,ey);const sc=g.strokeStyle;g.strokeStyle='#ffffffd0';g.lineWidth=w+3;g.stroke();g.strokeStyle=sc;g.lineWidth=w;g.stroke();
    const ang=Math.atan2(B[1]-cy,B[0]-cx),hs=6+w*1.2;g.beginPath();g.moveTo(B[0],B[1]);g.lineTo(B[0]-hs*Math.cos(ang-.45),B[1]-hs*Math.sin(ang-.45));g.lineTo(B[0]-hs*Math.cos(ang+.45),B[1]-hs*Math.sin(ang+.45));g.closePath();g.fill();g.restore();
    const px=.25*A[0]+.5*cx+.25*B[0],py=.25*A[1]+.5*cy+.25*B[1],pts=[];for(let i=0;i<=16;i++){const t=i/16;pts.push([(1-t)**2*A[0]+2*(1-t)*t*cx+t*t*B[0],(1-t)**2*A[1]+2*(1-t)*t*cy+t*t*B[1]])}
    const lab=ppN(r.q)+' '+(r.u||'m³');g.font='600 10.5px Inter,sans-serif';const lw=g.measureText(lab).width+8,lr=[px-lw/2,py-15,px+lw/2,py-1];
    if(!labs.some(q=>lr[0]<q[2]&&lr[2]>q[0]&&lr[1]<q[3]&&lr[3]>q[1])){labs.push(lr);g.fillStyle='#ffffffe6';g.fillRect(lr[0],lr[1],lw,14);g.fillStyle=hl?ink:acc;g.textAlign='center';g.textBaseline='bottom';g.fillText(lab,px,py-2)}
    [['S',A],['D',B]].forEach(([k,P_])=>{const N=r[k];if(N.B)return;const t=N.edge?(N.edge<0?'← ':'')+N.label+(N.edge>0?' →':''):N.label;g.font='500 10.5px Inter,sans-serif';const tw=g.measureText(t).width;let x=Math.max(o.l+2,Math.min(o.r-tw-2,P_[0]-tw/2)),y=P_[1]-16;
      if(!labs.some(q=>x<q[2]&&x+tw>q[0]&&y<q[3]&&y+13>q[1])){labs.push([x,y,x+tw,y+13]);g.fillStyle='#ffffffd9';g.fillRect(x-2,y-1,tw+4,14);g.fillStyle=ink;g.textAlign='left';g.textBaseline='top';g.fillText(t,x,y)}});
    out.push({r,pts})});return out}
/* --- side panel: table data for the selected body, or the transports in view --- */
let ppSelK=null;
// culvert placement per culvert (saved per project), the setting in «Vis» is the default
const PPKT={bru:'Bru',kulv:'Kulvert',vilt:'Viltovergang',port:'Portal',konstr:'Annen konstruksjon',none:'Ikke en konstruksjon'};
function ppKtMap(){try{return JSON.parse(pget('ppktype')||'{}')}catch{return {}}}
function ppKtSet(key,v,auto){const m=ppKtMap();if(!v||v===auto)delete m[key];else m[key]=v;pset('ppktype',JSON.stringify(m));PPM=null;ppSideSig=''}
const ppKtSel=(k,id)=>`<select ${id?`id="${id}"`:''} data-kk="${esc(k.key)}" aria-label="Type for ${esc(k.name)}">${Object.entries(PPKT).map(([v,t])=>`<option value="${v}"${k.type===v?' selected':''}>${t}${k.auto===v?' (antatt)':''}</option>`).join('')}</select>`;
function ppKvMap(){try{return JSON.parse(pget('ppkv')||'{}')}catch{return {}}}
const ppKvOf=k=>ppKvMap()[k.key]||ppKulv;
let ppCtx=null,ppCtx_stats=null,ppZoom=null,ppView=null,ppDrag=null;
// mirror (Magnus): draw from high to low pel, per line (main line or a single location), saved per project; the kartblad follows
function ppFlipSet(){try{return new Set(JSON.parse(pget('ppflip')||'[]'))}catch{return new Set()}}
const ppFlipKey=X=>X?.chain?.map(c=>c.name).join('|')||'';
function ppFlipped(X){return ppFlipSet().has(ppFlipKey(X||ppX()))}
function ppSelBody(bodies){if(!ppSel)return null;let best=null,bo=0;bodies.forEach(B=>{if(B.cl!==ppSel.cl)return;const o=Math.min(B.p1,ppSel.p1)-Math.max(B.p0,ppSel.p0);if(o>bo){bo=o;best=B}});return best}
function ppBodyTasks(B,W){const ks=B.cl==='hs'?['fj','fst','fjo']:[B.cl],m=new Map();B.bins.forEach(x=>ks.forEach(k=>Object.entries(x.ta?.[k]||{}).forEach(([id,v])=>m.set(id,(m.get(id)||0)+v*x.len))));
  const get=k=>TP.A.by.get(k),M=tpMatInfo(TP.A);return [...m.entries()].map(([id,q])=>{const t=get(id),iv=(t?.intervals||[]).flatMap(v=>[+v[0],+v[1]]).filter(isFinite),mt=get(t?.material),g=W?ppProg(id,W.D0,W.D1):null;
    let done=null;if(g){if(g.blk)done=g.fd;else{let a=0,d=0;(t.intervals||[]).forEach(v=>{const lo=Math.min(v[0],v[1]),hi=Math.max(v[0],v[1]),L=hi-lo,qq=(+v[2]||0)*L;a+=qq;d+=qq*(L?Math.max(0,Math.min(hi,g.done[1])-Math.max(lo,g.done[0]))/L:0)});done=a?d/a:g.fd}}
    return {id,name:ppTaskName(id),q,u:mt?(M.get(mt.name)?.unit||''):'',s0:iv.length?Math.min(...iv):null,s1:iv.length?Math.max(...iv):null,t0:tpTime(t?.startTime),t1:tpTime(t?.finishTime),done}}).sort((u,v)=>(u.t0||0)-(v.t0||0))}
const ppD=t=>isFinite(t)?fmtD(t).replace(/\.(\d\d)(\d\d)$/,'.$2'):'–';
function ppSideRender(){const el=$('#rppside');if(!el)return;el.hidden=!ppSide;if(!ppSide||!ppCtx)return;const {X,W,bodies,pairs,stats}=ppCtx,selB=ppSelBody(bodies),selK=ppSelK&&(ppCtx.Mo?.kons||[]).find(k=>k.key===ppSelK);
  if(selK){const sig='K'+selK.key+ppKvOf(selK)+selK.type;if(sig===ppSideSig)return;ppSideSig=sig;const ty={bru:'Bru',vilt:'Viltovergang',kulv:'Kulvert',port:'Portal',konstr:'Konstruksjon'}[selK.type]+(selK.byGap?` (tolket som bru: ${Math.round(selK.gap*100)} % av spennet har ingen masser)`:''),ids=[...selK.tasks],nm=(selK.kno&&!selK.name.includes(selK.kno)?selK.kno+' ':'')+selK.name;
    el.innerHTML=`<div class="pph"><div><b>${esc(nm)}</b><small>${ty} · ${esc(selK.c.name)} · pel ${ppN(selK.s0)}–${ppN(selK.s1)}</small></div><button type="button" class="btn ib" id="ppsx" aria-label="Lukk valget" title="Lukk valget (Esc)"><svg class="ic" viewBox="0 0 20 20" aria-hidden="true"><path d="M5 5l10 10M15 5 5 15"/></svg></button></div><h5>Type</h5><div class="ppkt">${ppKtSel(selK,'ppktsel')}${selK.user?'<small>Endret av deg</small>':''}</div>${selK.type==='kulv'?`<h5>Tegnes</h5><div class="grp" role="group" aria-label="Plassering av denne kulverten"><button type="button" class="btn${ppKvOf(selK)==='bunn'?' on':''}" data-kv="bunn" aria-pressed="${ppKvOf(selK)==='bunn'}">I bunn av fyllingen</button><button type="button" class="btn${ppKvOf(selK)==='topp'?' on':''}" data-kv="topp" aria-pressed="${ppKvOf(selK)==='topp'}">I flukt med traubunn</button></div>`:''}<div class="ppact" style="margin-top:8px"><button type="button" class="btn" id="ppselall">Velg aktivitetene i Time-location</button></div><h5>Aktiviteter</h5><table class="ppt"><tbody>${ids.map(id=>`<tr data-id="${esc(id)}"><td>${esc(ppTaskName(id))}</td></tr>`).join('')}</tbody></table>`;
    $('#ppsx').onclick=()=>{ppSelK=null;ppSideSig='';ppDraw()};$('#ppselall').onclick=()=>ppSelectTasks(ids,nm);el.querySelectorAll('tr[data-id]').forEach(tr=>tr.onclick=()=>ppSelectTasks([tr.dataset.id],ppTaskName(tr.dataset.id)));
    el.querySelectorAll('[data-kv]').forEach(b=>b.onclick=()=>{const m=ppKvMap();m[selK.key]=b.dataset.kv;pset('ppkv',JSON.stringify(m));ppSideSig='';ppDraw()});
    $('#ppktsel').onchange=e=>{ppKtSet(selK.key,e.target.value,selK.auto);if(e.target.value==='none'){ppSelK=null;repNote('«'+selK.name+'» vises ikke lenger som konstruksjon. Angre under Innstillinger → Konstruksjoner')}ppDraw()};return}
  const sig=JSON.stringify([selB?ppBodyLabel(selB):null,W?.D0,ppArea,bodies.length,bodies[0]?.p0,ppOver,pairs.length,pairs.slice(0,40).map(p=>Math.round(p.q)),ppHl,ppTm]);if(sig===ppSideSig)return;ppSideSig=sig;
  const tr=(rows,cols)=>rows.length?`<table class="ppt"><colgroup>${cols.map(c=>`<col${c[2]?` class="${c[2]}"`:''}>`).join('')}</colgroup><thead><tr>${cols.map(c=>`<th${c[1]?' class="n"':''}>${c[0]}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table>`:'';
  const per=W?ppPerLabel(W.D0,W.D1):'';
  const pairRow=(r,cols)=>`<tr data-k="${esc(r.k)}"${ppHl===r.k?' class="on"':''}>${cols.map(c=>c).join('')}</tr>`;
  if(selB){const T=ppBodyTasks(selB,W),vols=Object.entries(selB.vols).map(([k,v])=>`${ppN(v)} ${k.split('|')[1]}${selB.cl==='hs'?' '+k.split('|')[0].toLowerCase():''}`).join(' · ');
    const outs=pairs.filter(r=>r.S.B===selB),ins=pairs.filter(r=>r.D.B===selB),hr=(r,N)=>pairRow(r,[`<td>${esc(N.label)}<small>${[...r.tasks.keys()].slice(0,3).map(k=>esc(ppTaskName(k.split('>')[N===r.D?1:0]))).filter((v,i,a)=>a.indexOf(v)===i).join(', ')}</small></td>`,`<td class="n">${ppN(r.q)}</td>`,`<td class="n">${r.q?ppN(r.qd/r.q):'–'}</td>`]);
    const tdone=W?T.reduce((s,x)=>s+x.q*(x.done||0),0)/(T.reduce((s,x)=>s+x.q,0)||1):null;
    el.innerHTML=`<div class="pph"><div><b>${esc(ppBodyLabel(selB))}</b><small>${T.length} aktivitet${T.length===1?'':'er'} · ${vols}${W?` · ${Math.round(tdone*100)} % utført ved slutten av perioden`:''}</small></div><button type="button" class="btn ib" id="ppsx" aria-label="Lukk valget" title="Lukk valget (Esc)"><svg class="ic" viewBox="0 0 20 20" aria-hidden="true"><path d="M5 5l10 10M15 5 5 15"/></svg></button></div>
      ${selB.cl==='hs'?(()=>{let c=0,f=0;selB.bins.forEach(x=>{c+=(x.a.fj||0)*x.len;f+=(x.F||0)*x.len});const t=c+f||1,pc=Math.round(c/t*100);return `<div class="pphs" title="Fordeling av volumet i halvskjæringen (pfm3 og pam3 lagt sammen, omtrentlig)"><div class="pphsb"><i style="width:${pc}%;background:${PPC.fj[1]}"></i><i style="width:${100-pc}%;background:${PPC.fst[1]}"></i></div><small><span>Skjæring ${pc} %</span><span>Fylling ${100-pc} %</span></small></div>`})():''}
      <div class="ppact"><button type="button" class="btn" id="ppselall">Velg aktivitetene i Time-location</button></div>
      <h5>Aktiviteter</h5>${tr(T.map(x=>`<tr data-id="${esc(x.id)}" title="Klikk for å velge aktiviteten"><td>${esc(x.name)}</td><td class="n">${x.s0==null?'–':ppN(x.s0)+'–'+ppN(x.s1)}</td><td class="n">${ppN(x.q)}</td><td class="n t">${ppD(x.t0)}–<wbr>${ppD(x.t1)}</td>${W?`<td class="n">${Math.round((x.done||0)*100)} %</td>`:''}</tr>`),[['Aktivitet'],['Pel',1,'n2'],['Mengde',1,'n1'],['Tid',1,'n2'],...(W?[['Utført',1,'n1']]:[])])}
      <h5>Transport ut${W?' i perioden':''}</h5>${outs.length?tr(outs.map(r=>hr(r,r.D)),[['Til'],['Mengde',1,'n1'],['Avst. [m]',1,'n1']]):'<p class="pphint">Ingen.</p>'}
      <h5>Transport inn${W?' i perioden':''}</h5>${ins.length?tr(ins.map(r=>hr(r,r.S)),[['Fra'],['Mengde',1,'n1'],['Avst. [m]',1,'n1']]):'<p class="pphint">Ingen.</p>'}`;
    $('#ppsx').onclick=()=>{ppSel=null;ppDraw()};$('#ppselall').onclick=()=>ppSelectTasks(T.map(x=>x.id),ppBodyLabel(selB))}
  else{const st='';
    const tv=B=>Object.values(B.vols).reduce((s,v)=>s+v,0),vmax=Math.max(0,...bodies.map(tv)),BL=bodies.filter(B=>(B.cl!=='ov'||ppOver)&&tv(B)>=Math.max(1,vmax*.005)).slice().sort((u,v)=>u.p0-v.p0),vol=B=>Object.entries(B.vols).map(([k,v])=>ppN(v)+' '+k.split('|')[1]).join(' + ');
    el.innerHTML=`<div class="pph"><div><b>Skjæringer og fyllinger i utsnittet</b><small>${BL.length} kropp${BL.length===1?'':'er'}${W?' · '+per:' · komplett utført'} · klikk en rad eller i profilet for detaljer</small></div></div>
      ${tr(BL.map((B,i)=>`<tr data-b="${i}"><td><i class="ppsw" style="background:${PPC[B.cl][1]}"></i>${esc(ppBodyLabel(B))}</td><td class="n t">${vol(B)}</td>${W?`<td class="n">${Math.round(ppBodyDone(B)*100)} %</td>`:''}</tr>`),[['Kropp'],['Volum',1,'n2'],...(W?[['Utført',1,'n1']]:[])])||'<p class="pphint">Ingen masser i utsnittet.</p>'}
      <h5>Massetransport${W?' i perioden':''}</h5>${pairs.length?tr(pairs.map(r=>pairRow(r,[`<td>${esc(r.S.label)}</td>`,`<td>${esc(r.D.label)}</td>`,`<td class="n">${ppN(r.q)}</td>`,`<td class="n">${r.q?ppN(r.qd/r.q):'–'}</td>`])),[['Fra'],['Til'],['Mengde',1,'n1'],['Avst. [m]',1,'n1']]):'<p class="pphint">Ingen transport i utsnittet.</p>'}`;
    el.querySelectorAll('tr[data-b]').forEach(tr=>tr.onclick=()=>{const B=BL[+tr.dataset.b];ppSel={cl:B.cl,p0:B.p0,p1:B.p1};ppDraw()})}
  el.querySelectorAll('tr[data-k]').forEach(tr=>{tr.onmouseenter=()=>{ppHl=tr.dataset.k;ppDraw()};tr.onmouseleave=()=>{ppHl=null;ppDraw()};tr.onclick=()=>{const r=pairs.find(p=>p.k===tr.dataset.k);const B=r?.S.B||r?.D.B;if(B){ppSel={cl:B.cl,p0:B.p0,p1:B.p1};ppHl=null;ppDraw()}}});
  el.querySelectorAll('tr[data-id]').forEach(tr=>tr.onclick=()=>ppSelectTasks([tr.dataset.id],ppTaskName(tr.dataset.id)))}
function ppSelectTasks(ids,what){const am=new Map((P?.activities||[]).map(a=>[String(a.id),a])),s=ids.map(id=>am.get(String(id))).filter(Boolean);if(s.length){select(s[0],false);s.slice(1).forEach(x=>select(x,true))}
  if(!s.length){repNote(`${what}: aktivitetene er ikke med i Time-location-layouten som vises nå.`);return}
  // go to Time-location and zoom to the selected activities (Magnus: nothing seemed to happen)
  setMode('tl');let x0=1/0,x1=-1/0,t0=1/0,t1=-1/0;s.forEach(a=>{const P_=a.kind==='block'?[[a.ch[0],a.t[0]],[a.ch[1],a.t[1]]]:a.pts||[];P_.forEach(([c,t])=>{x0=Math.min(x0,c);x1=Math.max(x1,c);t0=Math.min(t0,t);t1=Math.max(t1,t)})});
  if(isFinite(x0)&&isFinite(t0)&&ext){const dx=Math.max(x1-x0,(ext.x1-ext.x0)*.05),dt=Math.max(t1-t0,30*864e5),cx=(x0+x1)/2,ct=(t0+t1)/2;view={...view,x0:cx-dx*.8,x1:cx+dx*.8,t0:ct-dt*.8,t1:ct+dt*.8}}draw()}
/* --- kartblad: a small map turned so the line runs left to right like the profile; shows the part in view, the pointer, the selection --- */
let ppMapOn=store.get('dv-ppmap')==='1';
function ppMapDraw(o){let c,d,W_,H_;if(o){if(!ppCtx||!MAP)return;({c,w:W_,h:H_,sc:d}=o)}else{const w=$('#rppmapw');if(!w)return;w.hidden=!ppMapOn;$('#rppmgrip').hidden=!ppMapOn;if(!ppMapOn||!ppCtx||!MAP)return;c=$('#rppmap');const r=c.getBoundingClientRect();if(r.width<40)return;d=devicePixelRatio||1;W_=r.width;H_=r.height;
  if(c.width!==Math.round(W_*d)||c.height!==Math.round(H_*d)){c.width=Math.round(W_*d);c.height=Math.round(H_*d)}}const g=c.getContext('2d');g.setTransform(d,0,0,d,0,0);g.fillStyle=css('--bg');g.fillRect(0,0,W_,H_);
  const {X,a,b,W,bodies,bins}=ppCtx,ink=css('--ink'),mute=css('--mute'),acc=css('--acc');const at=(x,p)=>clAt(x.c.l.cl,ppStOf(x,p));
  const inV=bins.filter(x=>x.c.l.cl.length>1).map(x=>at(x,x.p));if(inV.length<2){g.fillStyle=mute;g.font='12px Inter,sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText('Ingen koordinater',W_/2,H_/2);return}
  // like the map panel in Time-location: the background map and the plan, turned so the line runs left to right as in the profile
  const FLm=ppFlipped(X),th=Math.atan2(inV.at(-1)[1]-inV[0][1],inV.at(-1)[0]-inV[0][0])+(FLm?Math.PI:0),co=Math.cos(th),si=Math.sin(th);let u0=1e18,u1=-1e18,v0=1e18,v1=-1e18;inV.forEach(([x,y])=>{const u=x*co+y*si,v=-x*si+y*co;u0=Math.min(u0,u);u1=Math.max(u1,u);v0=Math.min(v0,v);v1=Math.max(v1,v)});
  const pad=22,s=Math.min((W_-2*pad)/((u1-u0)||1),(H_-2*pad)/((v1-v0)||1)),uc=(u0+u1)/2,vc=(v0+v1)/2;
  const kLab=[];const sv=[MW,MH,mv];try{MW=W_;MH=H_;mv={cx:uc*co-vc*si,cy:uc*si+vc*co,s,r:th};
    g.save();g.translate(W_/2,H_/2);g.rotate(th);g.translate(-W_/2,-H_/2);
    try{drawTiles(g)}catch(e){}
    const line=(pts,col,lw,dash)=>{if(pts.length<2)return;g.beginPath();pts.forEach((p,i)=>i?g.lineTo(MX(p[0]),MY(p[1])):g.moveTo(MX(p[0]),MY(p[1])));g.setLineDash(dash||[]);g.strokeStyle=col;g.lineWidth=lw;g.stroke();g.setLineDash([])};
    g.lineCap='round';g.lineJoin='round';MAP.locs.forEach(l=>{if(l.poly.length>2){g.beginPath();l.poly.forEach((p,i)=>i?g.lineTo(MX(p[0]),MY(p[1])):g.moveTo(MX(p[0]),MY(p[1])));g.closePath();g.fillStyle='#8890a022';g.fill()}});
    const chainIds=new Set([...X.chain.map(c=>c.id),...(X.chain.tw?.keys()||[])]);MAP.locs.forEach(l=>{if(l.cl.length>1&&!chainIds.has(l.id)){line(l.cl.map(p=>[p[1],p[2]]),'#ffffffcc',3.5);line(l.cl.map(p=>[p[1],p[2]]),'#7d8494',1.6)}});
    [...X.chain.map(c=>c.l),...[...(X.chain.tw?.values()||[])].map(t=>t.l)].forEach(l=>{line(l.cl.map(p=>[p[1],p[2]]),'#ffffffcc',5);line(l.cl.map(p=>[p[1],p[2]]),'#9aa0ab',3)});line(inV,'#ffffff',6.5);line(inV,'#14110f',3.5);
    if(W)bins.forEach(x=>{const f=Object.values(x.fw||{}).some(v=>v>.01);if(f&&x.c.l.cl.length>1)line([at(x,x.p-x.len/2),at(x,x.p+x.len/2)],PPACC,6)});
    const selB=ppSelBody(bodies);if(selB)line(selB.bins.map(x=>at(x,x.p)),acc,7);
    // constructions (bridges, culverts, …) as short blocks on the line, so the kartblad shows where they are (Magnus)
    if(ppKon){const T=g.getTransform(),KC={bru:'#3b4a63',vilt:'#4f7a4a',kulv:'#6a5a8c'};(ppCtx.Mo?.kons||[]).forEach(k=>{const kb=bins.filter(x=>x.c.l.cl.length>1&&x.p+x.len/2>=k.p0&&x.p-x.len/2<=k.p1);if(!kb.length)return;
      let pts=kb.map(x=>at(x,Math.min(k.p1,Math.max(k.p0,x.p))));if(pts.length<2){const x=kb[0];pts=[at(x,k.p0),at(x,Math.max(k.p1,k.p0+.5))]}
      const on=k.key===ppSelK,col=on?acc:KC[k.type]||'#5c6270';g.lineCap='butt';line(pts,'#ffffff',on?13:11);line(pts,col,on?9:7);g.lineCap='round';
      const m=pts[Math.floor(pts.length/2)],q=T.transformPoint({x:MX(m[0]),y:MY(m[1])});kLab.push({t:k.kno||k.name,x:q.x/d,y:q.y/d,col,on})})}
    if(!o&&ppHover&&ppCtx.pos!=null){const x=bins.reduce((m,v)=>!m||Math.abs(v.p-ppCtx.pos)<Math.abs(m.p-ppCtx.pos)?v:m,null);if(x&&x.c.l.cl.length>1){const q=at(x,ppCtx.pos);g.beginPath();g.arc(MX(q[0]),MY(q[1]),5.5,0,7);g.fillStyle=acc;g.fill();g.strokeStyle='#fff';g.lineWidth=2;g.stroke()}}
    g.restore()}finally{[MW,MH,mv]=sv}
  // construction names above their block, skipped when they would overlap
  {g.font='600 10.5px Inter,sans-serif';g.textAlign='center';g.textBaseline='bottom';const pl=[];kLab.sort((p,q)=>q.on-p.on).forEach(L=>{const t=L.t.length>22?L.t.slice(0,21)+'…':L.t,w=g.measureText(t).width+8,bx={x:L.x-w/2,y:L.y-26,w,h:15};
    if(bx.x<2||bx.x+w>W_-2||bx.y<2||pl.some(p=>p.x<bx.x+bx.w&&bx.x<p.x+p.w&&p.y<bx.y+bx.h&&bx.y<p.y+p.h))return;pl.push(bx);g.fillStyle='#ffffffe6';g.fillRect(bx.x,bx.y,w,15);g.fillStyle=L.col;g.fillText(t,L.x,L.y-12.5)})}
  // north arrow and the pel at each end
  {const nx=Math.sin(th),ny=-Math.cos(th),cx=W_-18,cy=19;g.beginPath();g.arc(cx,cy,13,0,7);g.fillStyle='#ffffffe0';g.fill();g.strokeStyle='#14110f';g.fillStyle='#14110f';g.lineWidth=1.5;g.beginPath();g.moveTo(cx-nx*7,cy-ny*7);g.lineTo(cx+nx*7,cy+ny*7);g.stroke();
    g.beginPath();g.moveTo(cx+nx*9,cy+ny*9);g.lineTo(cx+nx*3-ny*4,cy+ny*3+nx*4);g.lineTo(cx+nx*3+ny*4,cy+ny*3-nx*4);g.closePath();g.fill()}
  g.font='500 10.5px Inter,sans-serif';g.textBaseline='bottom';const f0=bins[0],f1=bins.at(-1),lab=(t,x,al)=>{g.textAlign=al;const w=g.measureText(t).width;g.fillStyle='#ffffffd9';g.fillRect(al==='left'?x-3:x-w-3,H_-19,w+6,15);g.fillStyle='#14110f';g.fillText(t,x,H_-5)};const L0='pel '+ppN(ppStOf(f0,f0.p)),L1='pel '+ppN(ppStOf(f1,f1.p));lab(FLm?L1:L0,8,'left');lab(FLm?L0:L1,W_-8,'right')}
// redraw the kartblad when background tiles arrive
function ppTileLoaded(){if(ppMapOn&&!$('#rpprw').hidden)requestAnimationFrame(ppMapDraw)}
{const gr=$('#rppmgrip'),w=$('#rppmapw');const set=h=>{w.style.setProperty('--ppmh',h+'px')};const h0=+store.get('dv-ppmaph')||0;if(h0)set(h0);let dr=null;
  gr.addEventListener('pointerdown',e=>{dr={y:e.clientY,h:w.getBoundingClientRect().height};gr.setPointerCapture(e.pointerId)});
  gr.addEventListener('pointermove',e=>{if(!dr)return;const h=Math.max(80,Math.min(700,dr.h+e.clientY-dr.y));set(h);ppDraw()});
  gr.addEventListener('pointerup',()=>{if(!dr)return;dr=null;store.set('dv-ppmaph',String(Math.round(w.getBoundingClientRect().height)))});
  gr.addEventListener('dblclick',()=>{w.style.removeProperty('--ppmh');store.set('dv-ppmaph','');ppDraw()});
  gr.addEventListener('keydown',e=>{if(e.key!=='ArrowUp'&&e.key!=='ArrowDown')return;e.preventDefault();const h=Math.max(80,Math.min(700,w.getBoundingClientRect().height+(e.key==='ArrowDown'?20:-20)));set(h);store.set('dv-ppmaph',String(h));ppDraw()});
  new ResizeObserver(()=>ppMapDraw()).observe(w)}
// bodies: runs of neighbouring bins that hold the same class (one rock knoll, one whole fill), regardless of how the plan splits the tasks
function ppBodiesOf(bins){const out=[];Object.keys(PPC).forEach(cl=>{let cur=null;bins.forEach((b,i)=>{const L=b.L[cl];const prev=bins[i-1];const cont=cur&&prev&&prev.L[cl]&&Math.abs(b.p-prev.p)<(b.len+prev.len)*1.01;
    if(L&&L[0]-L[1]>1e-3){if(!cont){cur={cl,bins:[],tasks:new Set(),vols:{},p0:b.p-b.len/2,p1:b.p+b.len/2};out.push(cur)}cur.bins.push(b);cur.p0=Math.min(cur.p0,b.p-b.len/2);cur.p1=Math.max(cur.p1,b.p+b.len/2);(cl==='hs'?['fj','fst','fjo']:[cl]).forEach(k=>{if(b.a[k]){const key=PPC[k][0]+'|'+(b.u?.[k]||'m3');cur.vols[key]=(cur.vols[key]||0)+b.a[k]*b.len}});(b.t[cl]||[]).forEach(id=>cur.tasks.add(id))}else cur=null})});return out}
function ppDraw(o){const X=ppX();const c=o?.c||$('#rpprof');if(!c||!X?.chain?.length||(!o&&$('#rpprw').hidden))return;
  let W,H,d;if(o){W=o.w;H=o.h;d=o.sc}else{const r=c.getBoundingClientRect();if(r.width<60)return;W=r.width;H=r.height;d=devicePixelRatio||1;if(c.width!==Math.round(W*d)||c.height!==Math.round(H*d)){c.width=Math.round(W*d);c.height=Math.round(H*d)}}
  const g=c.getContext('2d');g.setTransform(d,0,0,d,0,0);g.fillStyle=css('--bg');g.fillRect(0,0,W,H);const ink=css('--ink'),mute=css('--mute'),line=css('--line');
  const ai=ppArea==='all'||X.single?-1:+ppArea,R0=X.clip||(X.manual&&ai>=0?X.rng[ai]:null),A0=R0?R0.a:ai<0?0:X.bounds[ai],B0=R0?R0.b:ai<0?X.tot:X.bounds[ai+1],zk=ppArea+'|'+A0+'|'+B0,zm=ppZoom&&ppZoom.k===zk,a=zm?Math.max(A0,ppZoom.a):A0,b=zm?Math.min(B0,ppZoom.b):B0,Mo=ppModel(X),bins=Mo.bins.filter(x=>x.p>=a-1e-6&&x.p<=b+1e-6),T=ppTerrain(X,a,b,Mo.bins);
  const hasT=T.some(s=>!s.est),TW=ppWin(Mo);if(TW)ppTimeState(Mo,TW);const showH=ppHaul!=='off'&&(Mo.hauls||[]).length>0;
  let z0=Infinity,z1=-Infinity;const ext=v=>{if(v!=null&&isFinite(v)){z0=Math.min(z0,v);z1=Math.max(z1,v)}};T.forEach(s=>s.pts.forEach(p=>ext(p[1])));
  bins.forEach(x=>{ext(x.tb);Object.entries(x.L).forEach(([k,L])=>{if(k==='ov'&&!ppOver)return;ext(L[0]);ext(L[1])})});
  if(!isFinite(z0)){g.fillStyle=mute;g.font='12px Inter,sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText('Ingen masser på hovedlinja i dette området.',W/2,H/2);ppBodies=[];return}
  const pad=Math.max(2,(z1-z0)*.1);z0-=pad;z1+=pad+(showH?(z1-z0)*.3:0);
  const l=56,rr=12,t=14,bm=34,pw=W-l-rr,ph=H-t-bm;const FL=ppFlipped(X);if(!o){ppView={A0,B0,a,b,l,pw,zk,f:FL};const fb=$('#ppfit');if(fb)fb.hidden=!zm}const sx=p=>l+(FL?b-p:p-a)/((b-a)||1)*pw,ix=x=>FL?b-(x-l)/pw*(b-a):a+(x-l)/pw*(b-a),sy=z=>t+(z1-z)/((z1-z0)||1)*ph;
  const step=(()=>{const raw=(z1-z0)/4,p=10**Math.floor(Math.log10(raw)),m=raw/p;return (m<1.5?1:m<3.5?2:m<7.5?5:10)*p})();g.textAlign='right';g.textBaseline='middle';g.font='11px Inter,sans-serif';
  for(let v=Math.ceil(z0/step)*step;v<=z1;v+=step){const y=Math.round(sy(v))+.5;g.fillStyle=line;g.fillRect(l,y,pw,.6);g.fillStyle=mute;g.fillText(v.toLocaleString('nb-NO'),l-6,y)}
  g.save();g.translate(12,t+ph/2);g.rotate(-Math.PI/2);g.textAlign='center';g.fillText(hasT?'kote (moh.)':'høyde over traubunn (m)',0,0);g.restore();
  g.save();g.beginPath();g.rect(l,t,pw,ph);g.clip();
  // terrain ground
  T.forEach(s=>{g.beginPath();g.moveTo(sx(s.pts[0][0]),t+ph);s.pts.forEach(p=>g.lineTo(sx(p[0]),sy(p[1])));g.lineTo(sx(s.pts.at(-1)[0]),t+ph);g.closePath();g.fillStyle=css('--panel');g.fill()});
  // water: a blue body under the surface, fading out downwards (the depth is not in the data); tunnels and bridges draw over it
  const WAT=ppWater(T);WAT.forEach(w=>{const x0=sx(w.a),x1=sx(w.b),y=sy(w.z),yb=Math.min(t+ph,y+Math.max(24,Math.min(90,sy(w.z-12)-y)));const L=Math.min(x0,x1),R=Math.max(x0,x1);
    const gr=g.createLinearGradient(0,y,0,yb);gr.addColorStop(0,'#3b8fd9a6');gr.addColorStop(1,'#3b8fd900');g.fillStyle=gr;g.fillRect(L,y,R-L,yb-y);
    g.strokeStyle='#1f6fb8';g.lineWidth=1.5;g.beginPath();g.moveTo(L,y);g.lineTo(R,y);g.stroke();
    if(R-L>46){g.font='11px Inter,sans-serif';g.fillStyle='#1f6fb8';g.textAlign='center';g.textBaseline='bottom';g.fillText((w.sea?'Sjø':'Vann')+' '+String(Math.round(w.z*10)/10).replace('.',','),(L+R)/2,y-3)}});
  // bodies
  // fills first, soil cuts on top: where vegetation, bog and soil are dug out before a fill is built, the soil layers lie over the fill
  // half see-through with a sharp edge, so both show (Magnus)
  const ZO={tun:0,fst:1,fjo:2,ov:3,hs:4,fj:5,jo:6,myr:7,veg:8},SOIL=new Set(['veg','myr','jo']);
  ppBodies=ppBodiesOf(bins).filter(B=>B.cl!=='ov'||ppOver).sort((u,v)=>ZO[u.cl]-ZO[v.cl]);
  const poly=B=>{const pts=[];B.bins.forEach(x=>{pts.push([sx(x.p-x.len/2),sy(x.L[B.cl][0])],[sx(x.p+x.len/2),sy(x.L[B.cl][0])])});for(let i=B.bins.length-1;i>=0;i--){const x=B.bins[i];pts.push([sx(x.p+x.len/2),sy(x.L[B.cl][1])],[sx(x.p-x.len/2),sy(x.L[B.cl][1])])}return pts};
  const selB=o?null:ppSelBody(ppBodies);
  ppBodies.forEach(B=>{B.poly=poly(B);const path=new Path2D();B.poly.forEach((p,i)=>i?path.lineTo(p[0],p[1]):path.moveTo(p[0],p[1]));path.closePath();const col=PPC[B.cl][1];
    if(TW){// in time, three clear states (Magnus): not touched = cut in its own colour / fill as a faint dashed outline; in the period = orange;
      // finished = green (fill placed: solid green; cut dug out: light green with green hatching, the ground is gone)
      const hsF=B.cl==='hs'?B.bins.reduce((s,x)=>s+(x.F||0),0)/(B.bins.reduce((s,x)=>s+(x.F||0)+(x.a.fj||0),0)||1):0,cut=PPCUT.has(B.cl)&&!(B.cl==='hs'&&hsF>.5),rem=new Path2D(),done=new Path2D(),win=new Path2D();g.fillStyle=B.cl==='tun'?'#ffffff':col;g.globalAlpha=B.cl==='tun'?1:.14;g.fill(path);g.globalAlpha=1;g.setLineDash([3,2]);g.strokeStyle=mute;g.lineWidth=1;g.stroke(path);g.setLineDash([]);
      B.bins.forEach(x=>{const L=x.L[B.cl],x0=sx(x.p-x.len/2),x1=sx(x.p+x.len/2),w=x1-x0,y0=sy(L[0]),y1=sy(L[1]),fd=x.fd?.[B.cl]??0,fw=x.fw?.[B.cl]??0,pre=Math.max(0,fd-fw);
        // split by height, as the work goes: a cut is dug from the top down (done on top, the period below, what is left at the bottom),
        // a fill is built from the bottom up (placed at the bottom, the period above). Avoids thin stripes where several tasks share a bin.
        const H=y1-y0;if(cut){if(pre>1e-3)done.rect(x0,y0,w,pre*H);if(fw>1e-3)win.rect(x0,y0+pre*H,w,fw*H);if(1-fd>1e-3)rem.rect(x0,y0+fd*H,w,(1-fd)*H)}
        else{if(pre>1e-3)done.rect(x0,y1-pre*H,w,pre*H);if(fw>1e-3)win.rect(x0,y1-fd*H,w,fw*H)}});
      if(B.cl==='tun'){g.fillStyle=PPC.fj[1];g.fill(rem);g.fillStyle='#ffffff';g.fill(done)}// tunnel: rock still there in grey, driven part an empty hole
      else if(cut){g.fillStyle=col;g.fill(rem);g.fillStyle=PPDONE;g.globalAlpha=.22;g.fill(done);g.globalAlpha=1;g.save();g.clip(done);g.strokeStyle=PPDONE;g.lineWidth=1.2;const bb=B.poly.reduce((m,p)=>[Math.min(m[0],p[0]),Math.min(m[1],p[1]),Math.max(m[2],p[0]),Math.max(m[3],p[1])],[1e9,1e9,-1e9,-1e9]);for(let x=bb[0]-(bb[3]-bb[1]);x<bb[2];x+=5){g.beginPath();g.moveTo(x,bb[3]);g.lineTo(x+(bb[3]-bb[1]),bb[1]);g.stroke()}g.restore()}
      else{g.fillStyle=PPDONE;g.fill(done)}
      g.fillStyle=PPACC;g.fill(win)}
    else{const over=SOIL.has(B.cl)&&B.bins.some(x=>x.F>0);g.fillStyle=B.cl==='tun'?col:col+(ppHit===B||selB===B?'':over?'a6':'cc');g.fill(path);if(over&&ppHit!==B&&selB!==B){g.strokeStyle=col;g.lineWidth=1.2;g.stroke(path)}if(B.cl==='hs'){// show how the volume splits: rock share on top, fill share below, per bin (Magnus)
      B.bins.forEach(x=>{const L=x.L.hs,c=x.a.fj||0,f=x.F||0,t=c+f;if(!L||!t)return;const x0=sx(x.p-x.len/2),x1=sx(x.p+x.len/2),y0=sy(L[0]),y1=sy(L[1]),yc=y0+(y1-y0)*c/t;g.fillStyle=PPC.fj[1]+'d9';g.fillRect(x0,y0,x1-x0,yc-y0);g.fillStyle=PPC[(x.a.fst||0)>=(x.a.fjo||0)?'fst':'fjo'][1]+'d9';g.fillRect(x0,yc,x1-x0,y1-yc)});
      g.strokeStyle=col;g.lineWidth=1.5;g.stroke(path);g.save();g.clip(path);g.strokeStyle='#ffffff8c';g.lineWidth=1;const bb=B.poly.reduce((m,p)=>[Math.min(m[0],p[0]),Math.min(m[1],p[1]),Math.max(m[2],p[0]),Math.max(m[3],p[1])],[1e9,1e9,-1e9,-1e9]);for(let x=bb[0]-(bb[3]-bb[1]);x<bb[2];x+=6){g.beginPath();g.moveTo(x,bb[3]);g.lineTo(x+(bb[3]-bb[1]),bb[1]);g.stroke()}g.restore()}}
    if(ppHit===B||selB===B||(!TW&&B.cl==='tun')){g.strokeStyle=B.cl==='tun'&&ppHit!==B&&selB!==B?mute:ink;g.lineWidth=selB===B?2.2:ppHit===B?1.5:1;g.stroke(path)}});
  // terrain line on top
  T.forEach(s=>{g.beginPath();s.pts.forEach((p,i)=>i?g.lineTo(sx(p[0]),sy(p[1])):g.moveTo(sx(p[0]),sy(p[1])));g.setLineDash(s.est?[3,3]:[]);g.strokeStyle=mute;g.lineWidth=1.2;g.stroke();g.setLineDash([])});
  // traubunn: solid where computed from the masses, dashed where estimated (no masses / halvskjæring)
  {let run=null;const flush=()=>{if(run&&run.pts.length>1){g.beginPath();run.pts.forEach((q,i)=>i?g.lineTo(q[0],q[1]):g.moveTo(q[0],q[1]));g.setLineDash(run.est?[6,4]:[]);g.strokeStyle=ink;g.lineWidth=2.4;g.stroke()}};
    bins.forEach((v,i)=>{const u=bins[i-1],gap=u&&Math.abs(v.p-u.p)>(u.len+v.len),q=[sx(v.p),sy(v.tb)];if(!run||gap||run.est!==v.est){const last=run&&!gap?run.pts.at(-1):null;flush();run={est:v.est,pts:last?[last]:[]}}run.pts.push(q)});flush();g.setLineDash([])}
  // constructions: bridge deck on traubunn, wildlife crossing on top of the fill, culvert at the bottom of the fill or flush under traubunn
  ppKons=[];if(ppKon)(Mo.kons||[]).forEach(k=>{if(k.p1<a||k.p0>b)return;const inK=bins.filter(x=>x.p>=k.p0-x.len&&x.p<=k.p1+x.len);if(!inK.length)return;
    const tb=inK.reduce((s,x)=>s+x.tb,0)/inK.length,zs=inK.map(x=>x.z).filter(v=>v!=null),zmin=zs.length?Math.min(...zs):tb;let lo,hi,col;
    if(k.type==='bru'){lo=tb;hi=tb+2;col='#3b4a63'}else if(k.type==='vilt'){lo=tb;hi=tb+6;col='#4f7a4a'}else if(k.type==='kulv'){if(ppKvOf(k)==='topp'){hi=tb;lo=tb-3}else{lo=zmin;hi=zmin+3}col='#6a5a8c'}else{lo=tb;hi=tb+3;col='#5b6270'}
    const x0=sx(Math.max(a,k.p0)),x1=Math.max(x0+3,sx(Math.min(b,k.p1)));let y0=sy(hi),y1=sy(lo);
    if(k.type==='bru'&&k.d0!=null){// sloping deck on the fill tops, piers down to the terrain
      const dAt=p=>k.d0+(k.d1-k.d0)*(p-k.p0)/((k.p1-k.p0)||1),pa=Math.max(a,k.p0),pb=Math.min(b,k.p1),ya=sy(dAt(pa)),yb=sy(dAt(pb)),th=Math.max(3,sy(0)-sy(1.6));
      const zAt=p=>{const n=bins.reduce((m,v)=>!m||Math.abs(v.p-p)<Math.abs(m.p-p)?v:m,null);return n?.z??dAt(p)};g.strokeStyle=col;g.lineWidth=1.5;g.setLineDash([3,3]);
      const span=pb-pa,np=Math.max(1,Math.round(span/40));for(let i=0;i<=np;i++){const p=pa+span*i/np,zt=zAt(p);if(zt>=dAt(p)-.2)continue;const x=sx(p);g.beginPath();g.moveTo(x,sy(dAt(p)));g.lineTo(x,sy(zt));g.stroke()}g.setLineDash([]);
      g.beginPath();g.moveTo(x0,ya-th);g.lineTo(x1,yb-th);g.lineTo(x1,yb);g.lineTo(x0,ya);g.closePath();g.fillStyle=col+(k===ppHit||k.key===ppSelK?'':'d9');g.fill();g.strokeStyle=k===ppHit||k.key===ppSelK?ink:col;g.lineWidth=k===ppHit?1.5:1;g.stroke();
      y0=Math.min(ya,yb)-th;y1=Math.max(ya,yb)}
    else{if(k.type==='bru'){g.strokeStyle=col;g.lineWidth=1.5;g.setLineDash([3,3]);[x0,x1].forEach(x=>{g.beginPath();g.moveTo(x,y1);g.lineTo(x,sy(Math.min(zmin,lo)));g.stroke()});g.setLineDash([])}
    g.fillStyle=col+(k===ppHit||k.key===ppSelK?'':'d9');g.fillRect(x0,y0,x1-x0,y1-y0);g.strokeStyle=k===ppHit||k.key===ppSelK?ink:col;g.lineWidth=k===ppHit||k.key===ppSelK?1.8:1;g.strokeRect(x0+.5,y0+.5,x1-x0-1,y1-y0-1)}
    if(k.type==='vilt'){g.fillStyle='#ffffffcc';g.beginPath();g.ellipse((x0+x1)/2,y1,Math.max(2,(x1-x0)*.35),(y1-y0)*.6,0,Math.PI,0);g.fill()}
    const lab=(k.kno&&!k.name.includes(k.kno)?k.kno+' ':'')+k.name;g.font='600 10.5px Inter,sans-serif';g.textAlign='center';g.textBaseline='bottom';const lw=g.measureText(lab).width+8,lx=(x0+x1)/2;
    const lr=[lx-lw/2,y0-17,lx+lw/2,y0-3];if(!ppKons.some(q=>q.lab&&lr[0]<q.lab[2]&&lr[2]>q.lab[0]&&lr[1]<q.lab[3]&&lr[3]>q.lab[1])){g.fillStyle='#ffffffe6';g.fillRect(lr[0],lr[1],lw,14);g.fillStyle=col;g.fillText(lab,lx,y0-4)}else lr.length=0;ppKons.push({lab:lr.length?lr:null,k,box:[Math.min(x0,lx-lw/2),y0-17,Math.max(x1,lx+lw/2),y1]})});
  // side roads
  if(ppSv&&!X.single){const tbAt=p=>{const x=bins.reduce((m,v)=>!m||Math.abs(v.p-p)<Math.abs(m.p-p)?v:m,null);return x?x.tb:0};const labs=[];
    (Mo.sroads||[]).forEach(r=>{if(r.hi<a||r.lo>b)return;g.fillStyle=g.strokeStyle='#2f6fdf';let lx,ly;
      if(r.along){const N=24,pts=[];for(let i=0;i<=N;i++){const p=r.lo+(r.hi-r.lo)*i/N;if(p<a||p>b)continue;pts.push([sx(p),sy(tbAt(p))+9])}if(pts.length<2)return;g.lineWidth=3;g.lineCap='round';g.beginPath();pts.forEach((q,i)=>i?g.lineTo(q[0],q[1]):g.moveTo(q[0],q[1]));g.stroke();g.lineCap='butt';lx=pts[0][0];ly=pts[0][1]+6}
      else{const x=sx(r.p),y=sy(tbAt(r.p));g.beginPath();g.arc(x,y,4,0,7);g.fill();g.strokeStyle='#fff';g.lineWidth=1.5;g.stroke();lx=x;ly=y+8}
      if(ppSvN){g.font='500 10.5px Inter,sans-serif';g.textAlign=r.along?'left':'center';g.textBaseline='top';const w=g.measureText(r.name).width,x0=r.along?lx:lx-w/2;let yy=ly;while(labs.some(q=>x0-6<q[2]&&x0+w+6>q[0]&&yy<q[3]&&yy+13>q[1]))yy+=13;labs.push([x0,yy,x0+w,yy+13]);
        g.fillStyle='#ffffffd9';g.fillRect(x0-2,yy-1,w+4,14);g.fillStyle='#2f6fdf';g.fillText(r.name,r.along?lx:lx,yy)}})}
  // mass transport: hauls summed per pair of bodies; only the largest flows, or those of the selected body
  const pairs=showH||ppSide?ppPairs(Mo,X,a,b,TW,ppBodies):[];ppArcs=[];
  if(showH){const shown=selB?pairs.filter(r=>r.S.B===selB||r.D.B===selB).slice(0,12):ppHaul==='top'?pairs.slice(0,6):[];let fl=0;
    const tbAt=p=>{const x=bins.reduce((m,v)=>!m||Math.abs(v.p-p)<Math.abs(m.p-p)?v:m,null);return x?x.tb:0};
    const geo=(N,other)=>{if(N.B){const B=N.B,p=(Math.max(a,B.p0)+Math.min(b,B.p1))/2,top=Math.max(...B.bins.map(x=>x.L[B.cl][0]));return [sx(p),sy(top)-3]}
      if(N.edge)return [N.edge<0?l+4:l+pw-4,t+ph*.32];if(N.p!=null)return [sx(N.p),sy(tbAt(N.p))];if(!other)return null;fl++;return [Math.max(l+8,Math.min(l+pw-8,other[0]+(fl%2?1:-1)*(50+14*fl))),Math.max(t+16,other[1]-46-8*fl)]};
    const rng=B=>{const x0=sx(Math.max(a,B.p0)),x1=sx(Math.min(b,B.p1)),m=(x1-x0)*.12;return [x0+m,x1-m]},yAt=(B,x)=>{const p=ix(x),q=B.bins.reduce((m,v)=>!m||Math.abs(v.p-p)<Math.abs(m.p-p)?v:m,null);return sy(q.L[B.cl][0])-3};
    ppArcs=ppArrows(g,shown,geo,{top:t,l,r:l+pw,rng,yAt})}
  g.restore();
  if(TW){const cutV=[],fillV=[];let cv=0,fv=0;bins.forEach(x=>Object.entries(x.fw||{}).forEach(([k,f])=>{if(k==='hs'||k==='ov'&&!ppOver)return;const v=(x.a[k]||0)*x.len*f;if(PPCUT.has(k))cv+=v;else fv+=v}));ppCtx_stats={cut:cv,fill:fv};
    if(!o){const e=$('#ppts');if(e)e.textContent=`Graves ${ppN(cv)} · fylles ${ppN(fv)} m³ i perioden`}}else ppCtx_stats=null;
  if(!o)ppCtx={Mo,X,a,b,W:TW,bodies:ppBodies,pairs,bins,stats:ppCtx_stats,pos:ppHover&&ppHover[0]>=l&&ppHover[0]<=l+pw?ix(ppHover[0]):null};
  // locations, pel ticks, splits
  g.textBaseline='top';X.chain.forEach(cc=>{const p0=cc.base,p1=cc.base+cc.s1-cc.s0;if(p1<a||p0>b)return;const xa=sx(Math.max(a,p0)),xb=sx(Math.min(b,p1)),x0=Math.min(xa,xb),x1=Math.max(xa,xb);if(p0>a){g.fillStyle=line;g.fillRect(Math.round(xa),t,1,ph)}
    g.fillStyle=mute;g.textAlign='left';let nm=cc.name;g.font='600 11px Inter,sans-serif';while(nm.length>3&&g.measureText(nm).width>x1-x0-6)nm=nm.slice(0,-2);if(x1-x0>30)g.fillText(nm===cc.name?nm:nm+'…',x0+3,t+ph+18);
    g.font='10.5px Inter,sans-serif';const span=Math.min(b,p1)-Math.max(a,p0),k=(()=>{const raw=span/Math.max(1,(x1-x0)/90),p=10**Math.floor(Math.log10(raw||1)),m=raw/p;return (m<1.5?1:m<3.5?2:m<7.5?5:10)*p})();
    for(let s=Math.ceil(cc.s0/k)*k;s<=cc.s1;s+=k){const p=X.pos(cc.name,s);if(p==null||p<a||p>b)continue;const x=sx(p);g.fillStyle=line;g.fillRect(Math.round(x),t+ph,1,4);g.fillStyle=mute;g.textAlign='center';g.fillText(Math.round(s).toLocaleString('nb-NO'),x,t+ph+5)}});
  g.setLineDash([4,3]);g.strokeStyle=ink;g.lineWidth=1;X.cuts.forEach(p=>{if(p<=a||p>=b)return;g.beginPath();g.moveTo(Math.round(sx(p))+.5,t);g.lineTo(Math.round(sx(p))+.5,t+ph);g.stroke()});g.setLineDash([]);
  if(o)return;
  // hover: body under the pointer, or pel/kote readout
  const hb=ppBodies.find(B=>B===ppHit),hk=ppKons.find(q=>q.k===ppHit)?.k,ha=ppHit?.arc;let lines=null,hx=ppHover?.[0];
  if(ha)lines=[ha.S.label+' → '+ha.D.label,ppN(ha.q)+' '+(ha.u||'m³')+(TW?' i perioden':'')+' · snittavstand '+(ha.q?ppN(ha.qd/ha.q):'–')+' m · '+ha.n+' haul'+(ha.n===1?'':'s'),[...ha.tasks.keys()].slice(0,2).map(k=>k.split('>').map(ppTaskName).join(' → ')).join(' · ')+(ha.tasks.size>2?` (+${ha.tasks.size-2})`:''),'Klikk for å velge kilden'];else
  if(hk)lines=[(hk.kno&&!hk.name.includes(hk.kno)?hk.kno+' ':'')+hk.name,({bru:'Bru',vilt:'Viltovergang',kulv:'Kulvert',port:'Portal',konstr:'Konstruksjon'}[hk.type])+(hk.byGap?' (spenn uten masser under)':'')+' · '+hk.c.name+' · pel '+Math.round(hk.s0).toLocaleString('nb-NO')+'–'+Math.round(hk.s1).toLocaleString('nb-NO'),hk.tasks.size+' aktivitet'+(hk.tasks.size===1?'':'er')+(hk.type==='kulv'?' · klikk for å velge plassering':' · klikk for detaljer')];else
  if(hb){const f=hb.bins[0],e=hb.bins.at(-1),st=x=>x.c.rev?x.c.s1-(x.p-x.c.base):x.c.s0+(x.p-x.c.base);const locs=[...new Set(hb.bins.map(x=>x.c.name))];
    lines=[PPC[hb.cl][0]+(hb.cl==='hs'?': skjæring og fylling i samme profil':''),locs.join(', ')+' · pel '+Math.round(Math.min(st(f),st(e))).toLocaleString('nb-NO')+'–'+Math.round(Math.max(st(f),st(e))).toLocaleString('nb-NO'),Object.entries(hb.vols).map(([k,v])=>(hb.cl==='hs'?k.split('|')[0]+' ':'')+Math.round(v).toLocaleString('nb-NO')+' '+k.split('|')[1]).join(' · ')+' · '+hb.tasks.size+' aktivitet'+(hb.tasks.size===1?'':'er'),(TW?Math.round(ppBodyDone(hb)*100)+' % utført ved slutten av perioden':'Klikk for aktivitetene og transporten i tabellen')]}
  else if(hx!=null&&hx>=l&&hx<=l+pw){const p=ix(hx),x=bins.reduce((m,v)=>!m||Math.abs(v.p-p)<Math.abs(m.p-p)?v:m,null);if(x){const st=x.c.rev?x.c.s1-(p-x.c.base):x.c.s0+(p-x.c.base);
    g.fillStyle=ink;g.fillRect(Math.round(hx),t,1,ph);lines=[x.c.name+' · pel '+Math.round(st).toLocaleString('nb-NO'),(x.z!=null?(x.zd?'Terreng (utledet) ':'Terreng ')+x.z.toFixed(1).replace('.',',')+' · ':'')+'Traubunn '+x.tb.toFixed(1).replace('.',',')+(x.est?' (anslått)':'')+(x.gr!=null?' · stigning '+(x.gr*100).toFixed(1).replace('.',',')+' %'+(x.steep?' (over '+Math.round(ppDes(x.spd||90).g*100)+' % i normalen)':''):'')]}}
  if(lines){g.font='500 11.5px Inter,sans-serif';const w=Math.max(...lines.map(s=>g.measureText(s).width))+16,h=lines.length*16+8;let bx=hx+12;if(bx+w>W-4)bx=hx-12-w;const by=t+6;
    g.fillStyle=css('--bg');g.strokeStyle=line;g.lineWidth=1;g.beginPath();g.roundRect(bx,by,w,h,6);g.fill();g.stroke();g.textAlign='left';g.textBaseline='top';lines.forEach((s,i)=>{g.fillStyle=i===lines.length-1&&(hb||hk||ha)?mute:ink;g.font=(i?'':'600 ')+'11.5px Inter,sans-serif';g.fillText(s,bx+8,by+5+i*16)})}
  ppCap(X,{wat:WAT.length>0,cl:Object.keys(PPC).filter(k=>ppBodies.some(B=>B.cl===k)),tm:!!ppCtx?.W,arr:ppArcs.length>0,est:bins.some(x=>x.est)||T.some(s=>s.est),sv:ppSv&&!X.single&&(Mo.sroads||[]).some(r=>r.hi>=a&&r.lo<=b)});ppSideRender();ppMapDraw()}
function ppBodyDone(B){let v=0,d=0;B.bins.forEach(x=>{const k=B.cl,a=(x.a[k]||0)*x.len||x.len;v+=a;d+=a*(x.fd?.[k]||0)});return v?d/v:0}
function ppPick(x,y){const inP=(P,x,y)=>{let c=false;for(let i=0,j=P.length-1;i<P.length;j=i++){const [xi,yi]=P[i],[xj,yj]=P[j];if((yi>y)!==(yj>y)&&x<(xj-xi)*(y-yi)/((yj-yi)||1e-9)+xi)c=!c}return c};
  for(const A_ of ppArcs)if(A_.pts.some((p,i)=>i&&(()=>{const q=A_.pts[i-1],dx=p[0]-q[0],dy=p[1]-q[1],L2=dx*dx+dy*dy,t=Math.max(0,Math.min(1,L2?((x-q[0])*dx+(y-q[1])*dy)/L2:0));return Math.hypot(x-q[0]-t*dx,y-q[1]-t*dy)<6})()))return {arc:A_.r};
  const k=ppKons.find(q=>x>=q.box[0]&&x<=q.box[2]&&y>=q.box[1]&&y<=q.box[3]);if(k)return k.k;
  for(let i=ppBodies.length-1;i>=0;i--)if(ppBodies[i].poly&&inP(ppBodies[i].poly,x,y))return ppBodies[i];return null}
{const c=$('#rpprof');c.addEventListener('pointermove',e=>{const r=c.getBoundingClientRect();ppHover=[e.clientX-r.left,e.clientY-r.top];ppHit=ppPick(...ppHover);ppHl=ppHit?.arc?.k||null;c.style.cursor=ppHit?'pointer':'crosshair';ppDraw()});
  c.addEventListener('pointerleave',()=>{ppHover=null;ppHit=null;ppHl=null;ppDraw()});
  // zoom along the line: wheel zooms round the pointer, drag pans, double-click shows the whole area again; the pel numbers follow
  c.addEventListener('wheel',e=>{const V=ppView;if(!V)return;e.preventDefault();const r=c.getBoundingClientRect(),x=e.clientX-r.left,f=e.deltaY>0?1.25:.8,p=V.f?V.b-(x-V.l)/V.pw*(V.b-V.a):V.a+(x-V.l)/V.pw*(V.b-V.a),full=V.B0-V.A0;
    let span=Math.max(Math.min(20,full),Math.min(full,(V.b-V.a)*f)),a=p-(p-V.a)*span/(V.b-V.a);a=Math.max(V.A0,Math.min(V.B0-span,a));ppZoom=span>=full-1e-6?null:{k:V.zk,a,b:a+span};ppDraw()},{passive:false});
  c.addEventListener('pointerdown',e=>{if(e.button!==0||!ppView)return;ppDrag={x:e.clientX,a:ppView.a,b:ppView.b,moved:false}});
  addEventListener('pointermove',e=>{const D=ppDrag,V=ppView;if(!D||!V)return;const dx=e.clientX-D.x;if(!D.moved&&Math.abs(dx)<5)return;D.moved=true;if(D.b-D.a>=V.B0-V.A0-1e-6)return;const dp=(V.f?dx:-dx)/V.pw*(D.b-D.a),span=D.b-D.a,a=Math.max(V.A0,Math.min(V.B0-span,D.a+dp));ppZoom={k:V.zk,a,b:a+span};c.style.cursor='grabbing';ppDraw()});
  addEventListener('pointerup',()=>{if(ppDrag?.moved)setTimeout(()=>ppDrag=null,0);else ppDrag=null});
  c.addEventListener('dblclick',()=>{if(ppZoom){ppZoom=null;ppDraw()}});
  c.addEventListener('click',e=>{if(ppDrag?.moved)return;const r=c.getBoundingClientRect(),B=ppPick(e.clientX-r.left,e.clientY-r.top);
    if(B?.arc){const N=B.arc.S.B?B.arc.S:B.arc.D;if(N.B){ppSel={cl:N.B.cl,p0:N.B.p0,p1:N.B.p1};ppSide=true;store.set('dv-ppside','1');ppBar()}ppDraw();return}
    if(B&&B.cl){ppSelK=null;ppSel=ppSel&&ppSelBody([B])===B&&ppSel.cl===B.cl&&Math.abs(ppSel.p0-B.p0)<1e-6?null:{cl:B.cl,p0:B.p0,p1:B.p1};if(ppSel&&!ppSide){ppSide=true;store.set('dv-ppside','1');ppBar()}ppDraw();return}
    if(B){ppSelK=ppSelK===B.key?null:B.key;ppSel=null;if(ppSelK&&!ppSide){ppSide=true;store.set('dv-ppside','1');ppBar()}ppSideSig='';ppDraw();return}
    if(ppSel||ppSelK){ppSel=null;ppSelK=null;ppSideSig='';ppDraw()}});
  c.addEventListener('keydown',e=>{if(e.key==='Escape'&&(ppSel||ppSelK)){ppSel=null;ppSelK=null;ppSideSig='';ppDraw()}});c.tabIndex=0;
  new ResizeObserver(()=>ppDraw()).observe(c)}
