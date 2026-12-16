/* ---------- Rapport tab: own mass balance per area (dv-reports, planoppsett.reports) + the file's own reports with a column chooser (dv-rcfg:<name>) ---------- */
let RP=(()=>{try{const a=JSON.parse(store.get('dv-reports')||'[]');return Array.isArray(a)?a:[]}catch{return []}})();
const saveRP=()=>store.set('dv-reports',JSON.stringify(RP));
let repCur='',repEditOn=false,repOpen=new Set(),repShut=new Set(),repT=0,repLast=null;
const rpId=p=>p+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
// setups belong to a project (the project name in the file, so new versions of the plan find them; Magnus Dec 16: opening another
// project must never show or change the first one's split). Older setups without a project are offered where their locations exist.
const rpProj=()=>{const n=projName();return n&&!/^unnamed project$/i.test(n)?n:(TP?.file||'')};
function rpFits(r){if(!TP)return false;const L=new Set([...TP.A.by.values()].filter(o=>o._cls==='domain__Location').map(o=>o.name)),P=r.parts||{},N=[...(P.splits||[]).map(x=>x.loc),...(P.extra||[]).map(x=>x.loc),...(r.areas||[]).flatMap(a=>(a.segs||[]).map(x=>x.loc))].filter(Boolean);return N.length>0&&N.every(n=>L.has(n))}
// no project name in the file: the key is the file name, so a renamed version of the plan is matched on its locations instead
const rpByFile=k=>/\.(tpp|drproj|xml)$/i.test(k||'');
const rpMine=r=>r.proj?r.proj===rpProj()||rpByFile(r.proj)&&rpByFile(rpProj())&&rpFits(r):rpFits(r);
const RPP=()=>RP.filter(rpMine);
const rpGet=()=>{const r=RP.find(r=>r.id===repCur);return r&&rpMine(r)?r:null};
const rpFile=()=>repCur.startsWith('f:')&&TP?(TP.RF||(TP.RF=tpFileReports(TP.A))).find(r=>r.name===repCur.slice(2)):null;
const rpNum=v=>{const x=String(v??'').replace(/\s/g,'').replace(',','.');return x===''||!isFinite(+x)?'':+x};
const rpN0=v=>Math.round(v).toLocaleString('nb-NO');
const rpF2=v=>(+v).toLocaleString('nb-NO',{minimumFractionDigits:2,maximumFractionDigits:3});
const IC_X='<svg class="ic" viewBox="0 0 20 20" aria-hidden="true"><path d="m5 5 10 10M15 5 5 15"/></svg>',IC_P='<svg class="ic" viewBox="0 0 20 20" aria-hidden="true"><path d="M10 4.5v11M4.5 10h11"/></svg>',IC_T='<svg class="ic" viewBox="0 0 20 20" aria-hidden="true"><path d="M4.5 6h11M8 6V4.5h4V6M6 6l.7 9.5h6.6L14 6"/></svg>',IC_TW='<svg viewBox="0 0 20 20" aria-hidden="true"><path d="m7.5 5 5 5-5 5" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>';
const rpKey=n=>String(n||'').trim().toLocaleLowerCase('nb');
// a name not used by another setup of this project: «Navn», «Navn (2)», «Navn (3)» …
function rpUniq(name,exceptId){const used=new Set(RPP().filter(x=>x.id!==exceptId).map(x=>rpKey(x.name)));let nm=String(name||'').trim()||'Massebalanse';if(!used.has(rpKey(nm)))return nm;const stem=nm.replace(/\s*\(\d+\)$/,'');for(let i=2;;i++){const c=`${stem} (${i})`;if(!used.has(rpKey(c)))return c}}
// setups saved before names had to be unique: rename the later ones once, so lists and choices stay clear
function rpDedupe(){const seen=new Set();let n=0;RPP().forEach(x=>{const k=rpKey(x.name||'Uten navn');if(seen.has(k)){x.name=rpUniq(x.name||'Uten navn',x.id);n++}seen.add(rpKey(x.name))});if(n){saveRP();repNote(`${n} oppsett hadde samme navn som et annet og har fått nytt navn`)}}
function rpNew(base){const r0=base?{...JSON.parse(JSON.stringify(base)),id:rpId('r:')}:{id:rpId('r:'),name:'Massebalanse',areas:[],parts:{v:2,splits:[],order:[],ids:[1],free:[],nm:{},nid:2,exclude:[],extra:[]},groups:TP?tpBalSuggest(TP.A):[]},r=r0;r.proj=rpProj();
  r.name=rpUniq(base?(base.name||'Massebalanse')+' (kopi)':r.name);RP.push(r);saveRP();return r}
function repKeep(){const f=TP?.fl?.rep;if(!f)return null;try{return tpFilterFn(TP.A,f).fn}catch{return null}}
function repList(){const L=$('#rplist'),r=rpGet()||(repCur.startsWith('f:')?null:RPP()[0]),isB=!!rpGet();
  // one mass balance setup, three app reports: its area split, the balance and the profile (Magnus); more setups are a niche, chosen above the list
  const sp=r?.parts?(r.parts.splits||[]).length:0,nA=r?r.parts?sp+1:(r.areas||[]).length:0;
  const it=[['split','Oppdeling',!r?'Ikke laget ennå':r.parts?(sp?nA+' områder':'Ikke oppdelt ennå'):(nA?nA+' strekninger':'Hele planen')],['bal','Massebalanse',r?((r.groups||[]).map(g=>g.name).join(', ')||'ingen grupper'):'Overskudd og underskudd per område'],['prof','Masseprofil','Lengdeprofil langs hovedlinja'],['sch','Skjematisk','Aktiviteter per område over tid']];
  L.innerHTML=it.map(([w,n,sm])=>`<li><button type="button" data-w="${w}" aria-current="${isB&&rpView===w}"><span>${n}</span><small>${esc(sm)}</small></button></li>`).join('');
  rpDedupe();const S=$('#rpset'),RL=RPP();$('#rpsetrow').hidden=RL.length<2;if(RL.length>1){S.innerHTML=RL.map(x=>`<option value="${esc(x.id)}">${esc(x.name||'Uten navn')}</option>`).join('');S.value=r?.id||''}
  const F=TP?(TP.RF||(TP.RF=tpFileReports(TP.A))):[];const K={task:'aktiviteter',haul:'hauls',actual:'faktiske data'};
  $('#rpflist').innerHTML=F.map(f=>`<li><button type="button" data-id="f:${esc(f.name)}" aria-current="${'f:'+f.name===repCur}"><span>${esc(f.name)}</span><small>${K[f.kind]||''}${f.filterName?' · filter: '+esc(f.filterName):''}</small></button></li>`).join('')||'<li><small style="padding:0 9px;color:var(--mute)">Ingen rapporter i fila</small></li>';$('#rpfn').textContent=F.length?String(F.length):'';rpFold()}
function repSelect(id){repCur=id;store.set('dv-rcur:'+rpProj(),id);const fr=rpFile();
  // each report keeps its own filter for the session: file reports start with the filter saved in the file, mass balances with none
  if(TP){TP.repF=TP.repF||new Map();let f=TP.repF.has(id)?TP.repF.get(id):fr?.filter||'';if(f&&![...fsel.options].some(o=>o.value===f))f='';TP.fl.rep=f;fsel.value=f}
  if(!rpGet())repEditOn=false;rmv=null;repOpen.clear();repShut.clear();repDraw(true)}
function repDraw(ed){rpUndoInit(rpGet());if(!TP){$('#rptitle').textContent='Rapport';$('#rpsub').textContent='';$('#rpout').innerHTML='<div class="rpempty"><p>Åpne en .drproj-, .tpp- eller .xml-fil for å se rapporter.</p></div>';return}
  if(!rpGet()&&!rpFile()){const sv=store.get('dv-rcur:'+rpProj())||'',x=RP.find(r=>r.id===sv);repCur=x&&rpMine(x)||sv.startsWith('f:')?sv:RPP()[0]?.id||''}repList();const r=rpGet(),fr=rpFile();
  $('#rpedit').hidden=!r;$('#rpcsv').hidden=!r;$('#rpshare').hidden=!r&&!RPP().length;$('#rpunit').hidden=!r;if(r)$('#rpunit').querySelectorAll('[data-u]').forEach(b=>{const on=b.dataset.u===rpU(r);b.classList.toggle('on',on);b.setAttribute('aria-pressed',on)});if(!r){$('#rpviews').hidden=true;$('#rpmapw').hidden=true;$('#rpchw').hidden=true;$('#rpprw').hidden=true;$('#rpvsel').hidden=true;$('#rpout').hidden=false;$('.rpright').classList.remove('vsplit','vprof');$('.rphead').classList.remove('vsplit','vprof')}pdfOff(!r,'Lag eller velg en massebalanse først');$('#rpcols').hidden=!fr;$('#rpcopy').hidden=!r&&!fr;$('#rpedit').setAttribute('aria-pressed',!!(r&&repEditOn));$('#rped').hidden=!(r&&repEditOn);
  if(r){if(ed||!$('#rped').children.length)repEditor();repBalance(r)}
  else if(fr){$('#rptitle').textContent=fr.name;repFileOut(fr)}
  else{$('#rptitle').textContent='Rapport';$('#rpsub').textContent='';
    $('#rpout').innerHTML='<div class="rpempty"><h3>Massebalanse per område</h3><p>Se overskudd og underskudd av stein og jord innenfor områder du avgrenser selv, med utvidelsesfaktorene (Coefficient) fra fila. Sideveger som er koblet til et område, regnes med.</p><button class="btn primary" type="button" id="rpstart">'+IC_P+'<span>Lag massebalanse</span></button><p>Rapportene som ligger i fila, finner du til venstre under «Fra fila».</p></div>';
    $('#rpstart').onclick=()=>{const n=rpNew();repEditOn=true;repSelect(n.id);$('#rpname')?.focus();$('#rpname')?.select()}}}
/* --- balance result --- */
// pfm3 / pam3 view: the pfm3 figures (cut, fill need, balance) × the group's display factor (most common fill factor in the group, editable as g.ref); fill itself stays as it is in pam3
const rpU=r=>r.view==='pam3'?'pam3':'pfm3';
function rpRef(r,gi){const G=(r.groups||[])[gi];if(G&&+G.ref>0)return +G.ref;const c={};(G?.mats||[]).filter(m=>m.role==='fill'&&+m.f>1).forEach(m=>c[m.f]=(c[m.f]||0)+1);const b=Object.entries(c).sort((a,b)=>b[1]-a[1]||a[0]-b[0])[0];return b?+b[0]:1}
const rpConv=(x,k)=>x&&{...x,cut:x.cut*k,need:x.need*k,bal:x.bal*k,mats:x.mats.map(m=>({...m,ref:m.ref*k}))};
function rpViewB(B,r){if(!B||r.view!=='pam3')return B;return {...B,groups:B.groups.map((g,gi)=>{const k=rpRef(r,gi);return {...g,k,rows:g.rows.map(x=>rpConv(x,k)),other:rpConv(g.other,k),total:rpConv(g.total,k)}})}}
function repBalance(r){const keep=repKeep(),X=repResolve(r),ra=X.areas,B=tpBalance(TP.A,{...r,areas:ra,skip:X.skip},keep);const exS=new Set(X.skip),EB=exS.size?tpBalance(TP.A,{...r,areas:[]},t=>(!keep||keep(t))&&exS.has(TP.A.by.get(t.location)?.name)):null;const V=rpViewB(B,r),EV=rpViewB(EB,r),U=rpU(r),P3=U==='pam3';repLast={kind:'bal',B,V,EV,r,X};const fn=fsel.selectedOptions[0];
  $('#rpsub').textContent=(RPP().length>1?(r.name||'Uten navn')+' · ':'')+(ra.length?(ra.length+' område'+(ra.length===1?'':'r')):'Hele planen, ingen områder ennå')+(TP.fl.rep?' · filter: '+(fn?.textContent||''):'')+(P3?' · Vist i pam3':' · Volumer regnet om til pfm3');
  const out=$('#rpout');const sc=out.scrollTop;let h='';
  if(keep){const names=new Set((r.groups||[]).flatMap(g=>(g.mats||[]).map(m=>m.name))),get=k=>TP.A.by.get(k),hid=tpLeaves(TP.A).filter(t=>names.has(get(t.material)?.name)&&tpQtyIn(t)&&!keep(t)).length;
    if(hid)h+=`<div class="rpwarn" role="status"><span>Filteret «${esc(fn?.textContent||'')}» er på og holder ${hid} aktivitet${hid===1?'':'er'} med materialer fra gruppene utenfor beregningen.</span><button class="btn" type="button" id="rpnof">Fjern filteret</button></div>`}
  if(!(r.groups||[]).length)h+='<div class="rpempty"><h3>Ingen massegrupper</h3><p>Legg til en gruppe, for eksempel «Stein», og velg hvilke skjærings- og fyllingsmaterialer som hører til.</p></div>';
  V.groups.forEach((g,gi)=>{const fu=[...new Set(g.total.mats.filter(m=>m.role==='fill').map(m=>m.unit))],cu=[...new Set(g.total.mats.filter(m=>m.role==='cut').map(m=>m.unit))];
    const fU=fu.length===1?fu[0]:fu.length?'blandet':'pam3';
    const verdict=b=>Math.abs(b)<.5?'<span class="rpverdict">I balanse</span>':`<span class="rpverdict ${b>0?'pos':'neg'}">${b>0?'Overskudd':'Underskudd'} ${rpN0(Math.abs(b))} ${U}</span>`;
    const rows=[...g.rows,...(ra.length?[g.other]:[])],mx=Math.max(1,...rows.map(x=>Math.abs(x.bal)));
    const bar=b=>{const w=Math.min(50,Math.abs(b)/mx*50);return `<div class="dbar" aria-hidden="true">${w>.2?`<i class="${b>0?'pos':'neg'}" style="${b>0?'left:50%':'right:50%'};width:${w}%"></i>`:''}</div>`};
    const bal=b=>Math.abs(b)<.5?'<td class="n bal">0</td>':`<td class="n bal ${b>0?'pos':'neg'}">${b>0?'+':'−'}${rpN0(Math.abs(b))}<small>${b>0?'overskudd':'underskudd'}</small></td>`;
    const line=(x,i,cls)=>{const k=gi+':'+i,open=repOpen.has(k),side=i>=0&&i<B.side.length?B.side[i]:[];const ex=x.mats.length>0;const addN=X.split&&i>=0&&ra[i]?new Set(ra[i].segs.filter(sg=>!sg.twin&&!(X.chain||[]).some(c=>c.name===sg.loc)).map(sg=>sg.loc)).size:0;
      let s=`<tr class="ar ${cls||''}" data-k="${k}" aria-expanded="${open}" ${ex?'tabindex="0"':''}><td class="nm"><span class="nmi">${ex?`<button class="tw" type="button" tabindex="-1" aria-hidden="true">${IC_TW}</button>`:'<span class="tw"></span>'}<span>${esc(x.name)}</span><small>${x.n} akt.${side.length?' · '+side.length+' sideveg'+(side.length===1?'':'er'):''}${addN?' · '+addN+' lagt til':''}</small></span></td><td class="n">${rpN0(x.cut)}</td><td class="n">${rpN0(x.fill)}</td><td class="n">${rpN0(x.need)}</td>${bal(x.bal)}<td>${bar(x.bal)}</td></tr>`;
      if(open){x.mats.forEach(m=>{s+=`<tr class="md"><td>${esc(m.name)}<span class="role">${m.role==='cut'?'skjæring':'fylling'} · faktor ${rpF2(m.f)}${m.unit&&m.unit!==(m.role==='cut'?'pfm3':fU)?' · '+esc(m.unit):''}</span></td><td class="n">${m.role==='cut'?rpN0(m.ref):''}</td><td class="n">${m.role==='fill'?rpN0(m.qty):''}</td><td class="n">${m.role==='fill'?rpN0(m.ref):''}</td><td class="n"></td><td></td></tr>`});
        {const ar=i>=0?ra[i]:null,cn=new Set([...(X.chain||[]).map(c=>c.name),...[...(X.tw?.values()||[])].map(t=>t.name)]),segTxt=sg=>esc(sg.loc)+(sg.from===''&&sg.to===''?'':' '+(sg.from===''?'start':nb(+sg.from,0))+'–'+(sg.to===''?'slutt':nb(+sg.to,0)));
        const main=ar?ar.segs.filter(sg=>X.split&&cn.has(sg.loc)):[],added=ar?ar.segs.filter(sg=>!(X.split&&cn.has(sg.loc))):[];const ln=(t,v)=>`<tr class="md side"><td colspan="6"><b>${t}:</b> ${v}</td></tr>`;
        if(main.length)s+=ln('Hovedlinje',main.map(segTxt).join(', '));if(side.length)s+=ln('Sideveger',side.map(esc).join(', '));if(added.length)s+=ln(X.split?'Lagt til i området':'Strekninger',added.map(segTxt).join(', '))}if((i===-1||i===-3)&&x.locs?.length)s+=`<tr class="md side"><td colspan="6">Locations: ${x.locs.map(esc).join(', ')}</td></tr>`}
      return s};
    h+=`<section class="rpg"><div class="rpgh"><h3>${esc(g.name)}</h3><span class="rpk">${P3?`Skjæring <b>${rpN0(g.total.cut)}</b> pam3 · Fylling <b>${rpN0(g.total.fill)}</b> ${esc(fU)} · Fyllbehov <b>${rpN0(g.total.need)}</b> pam3 (faktor ${rpF2(g.k)})`:`Skjæring <b>${rpN0(g.total.cut)}</b> pfm3 · Fylling <b>${rpN0(g.total.fill)}</b> ${esc(fU)} = <b>${rpN0(g.total.need)}</b> pfm3`}</span>${verdict(g.total.bal)}</div>
      <table class="rpt"><thead><tr><th>Område</th><th class="n">Skjæring<br><small>${U}</small></th><th class="n">Fylling<br><small>${esc(fU)}</small></th><th class="n">Fyllbehov<br><small>${U}</small></th><th class="n">Balanse<br><small>${U}</small></th><th><small>underskudd · overskudd</small></th></tr></thead><tbody>
      ${ra.length?g.rows.map((x,i)=>line(x,i)).join('')+(g.other.n||g.other.cut||g.other.fill?line(g.other,-1,'out'):'')+(EV&&EV.groups[gi]?.total.n?line({...EV.groups[gi].total,name:'Utelatt (ikke med i totalt)'},-3,'out ex'):''):''}</tbody>
      <tfoot>${line({...g.total,name:ra.length?'Totalt':'Hele planen'},-2,'tot')}</tfoot></table>
      ${g.missing.length?`<div class="rpnotes"><p>Finnes ikke i denne planen: ${g.missing.map(esc).join(', ')}.</p></div>`:''}</section>`});
  if((r.groups||[]).length)h+=`<div class="rpnotes">${P3?`<p><b>Vist i pam³:</b> Skjæring, fyllbehov og balanse er regnet i pfm³ og ganget med gruppens faktor for pam³-visning (${V.groups.map(g=>esc(g.name)+' '+rpF2(g.k)).join(', ')}). Fylling står som den er i pam³. Når fyllingene har ulike faktorer (1,40 på land, 1,65 i sjø), kan fyllbehovet derfor avvike fra fyllingen. Balansen er den samme som i pfm³, bare omregnet.</p>`:''}<p><b>Slik regnes det:</b> Alt regnes i pfm³ (fast masse). Skjæring er allerede i pfm³. Fylling er i pam³ og regnes om til fyllbehov i pfm³ ved å dele på faktoren fra Coefficient i fila: 1 pfm³ fjell gir 1,40 pam³ fylling på land og 1,65 pam³ i sjø. Balanse = skjæring − fyllbehov. Positiv balanse er overskudd. En aktivitet som ligger delvis i et område, telles med den delen av profilen som ligger innenfor. Sideveger koblet til et område (Intersection i fila) telles i sin helhet.</p>${B.unused.length?`<p>Volummaterialer som ikke er med i noen gruppe: ${B.unused.slice(0,12).map(u=>esc(u.name)+' ('+rpN0(u.qty)+' '+esc(u.unit)+')').join(', ')}${B.unused.length>12?' …':''}.</p>`:''}${B.miss.length?`<p>Locations som ikke finnes i denne planen: ${B.miss.map(esc).join(', ')}.</p>`:''}</div>`;
  out.innerHTML=h;out.scrollTop=sc;repSideChips(B);RC=null;rpViews();if(X.split){rmBar();requestAnimationFrame(()=>{rmDraw();rcDraw();ppDraw()})}else if(X.manual)requestAnimationFrame(()=>ppDraw());if(X.split&&repEditOn){const pb=$('#rpparts');if(pb&&!pb.contains(document.activeElement)&&!$('#rpsplits')?.contains(document.activeElement))repSplitEditor(r,$('#rpsplitbox'))}const nf=$('#rpnof');if(nf)nf.onclick=()=>{fsel.value='';fsel.dispatchEvent(new Event('change'))}}
$('#rpout').addEventListener('click',e=>{const tr=e.target.closest('tr.ar[data-k]');if(tr&&repLast?.kind==='bal'){const k=tr.dataset.k;repOpen.has(k)?repOpen.delete(k):repOpen.add(k);repBalance(repLast.r);$(`#rpout tr[data-k="${k}"]`)?.focus();return}
  const g=e.target.closest('tr.k-grp[data-k]');if(g&&repLast?.kind==='file'){const k=g.dataset.k;repShut.has(k)?repShut.delete(k):repShut.add(k);repFileOut(repLast.fr)}});
$('#rpout').addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.matches('tr[data-k]')){e.preventDefault();e.target.click()}});
/* --- balance editor --- */
// «Angre» for the split (Magnus: a user clicked the map and made splits by accident): snapshots of parts/areas after each structural
// change, at most 30 back and 30 forward, per setup, gone when another plan is opened
const RPU={id:null,last:null,back:[],fwd:[]};const RPU_MAX=30;
const rpSnap=r=>JSON.stringify({parts:r.parts||null,areas:r.areas||[]});
function rpUndoInit(r){if(!r){RPU.id=null;return}if(RPU.id!==r.id){RPU.id=r.id;RPU.back=[];RPU.fwd=[];RPU.last=rpSnap(r)}}
function rpUndoRec(r){if(!r)return;rpUndoInit(r);const now=rpSnap(r);if(now===RPU.last)return;RPU.back.push(RPU.last);if(RPU.back.length>RPU_MAX)RPU.back.shift();RPU.fwd=[];RPU.last=now}
function rpUndoGo(redo){const r=rpGet();if(!r||RPU.id!==r.id)return;const from=redo?RPU.fwd:RPU.back,to=redo?RPU.back:RPU.fwd;if(!from.length)return;to.push(RPU.last);if(to.length>RPU_MAX)to.shift();
  const st=JSON.parse(from.pop());if(st.parts)r.parts=st.parts;else delete r.parts;r.areas=st.areas;RPU.last=rpSnap(r);repChanged(true,true);repNote(redo?'Gjort om':'Angret')}
const rpUndoBtns=()=>`<span class="grp rpundo" role="group" aria-label="Angre"><button type="button" class="btn ib" data-u="u" aria-label="Angre" title="Angre siste endring i oppdelingen (Ctrl+Z)" ${RPU.back.length?'':'disabled'}><svg class="ic" viewBox="0 0 20 20" aria-hidden="true"><path d="M7 5 3 9l4 4M3.5 9H12a4.5 4.5 0 0 1 0 9H9"/></svg></button><button type="button" class="btn ib" data-u="r" aria-label="Gjør om" title="Gjør om (Ctrl+Shift+Z)" ${RPU.fwd.length?'':'disabled'}><svg class="ic" viewBox="0 0 20 20" aria-hidden="true"><path d="m13 5 4 4-4 4M16.5 9H8a4.5 4.5 0 0 0 0 9h3"/></svg></button></span>`;
document.addEventListener('keydown',e=>{if(mode!=='rep'||!(e.ctrlKey||e.metaKey)||e.key.toLowerCase()!=='z'||e.target.closest?.('input,textarea,select,[contenteditable]'))return;const r=rpGet();if(!r||RPU.id!==r.id)return;e.preventDefault();rpUndoGo(e.shiftKey)});
function repChanged(struct,undoing){const rc=rpGet();if(rc&&!rc.proj)rc.proj=rpProj();if(struct&&!undoing)rpUndoRec(rc);saveRP();clearTimeout(repT);if(struct)repEditor();repT=setTimeout(()=>{const r=rpGet();if(r&&mode==='rep'){repList();$('#rptitle').textContent=r.name||'Uten navn';repBalance(r)}},struct?0:160)}
function repEditor(){const r=rpGet(),E=$('#rped');if(!r){E.innerHTML='';return}const cat=tpUFCatalog(TP.A),M=tpMatInfo(TP.A);
  const vol=[...M.values()].filter(m=>TP_VOL(m.unit)&&m.qty>0).sort((a,b)=>a.name.localeCompare(b.name,'nb',{numeric:true}));
  E.innerHTML=`<div class="rpsec"><label class="ufname"><span>Navn</span><input id="rpname" autocomplete="off" spellcheck="false"></label></div>
  <div class="rpsec" id="rpasec"><h4>Områder</h4><div class="grp rpmode" role="group" aria-label="Hvordan områdene lages"><button type="button" class="btn" data-pm="split">Del hovedlinja</button><button type="button" class="btn" data-pm="manual">Egne strekninger</button></div><span id="rpundo2"></span><button type="button" class="btn rpreset" id="rpareset" title="Gå tilbake til oppdelingen appen foreslo: hele hovedlinja som ett område">Tilbakestill oppdeling</button><div id="rpsplitbox" class="rpsec"></div><p class="rpman">Et område er én eller flere strekninger: location og profil fra–til. Tom profil betyr hele locationen. Uten områder vises hele planen.</p><div id="rpareas" class="rpsec rpman"></div><div class="rpacts rpman"><button class="btn" type="button" id="rpaddA">${IC_P}<span>Nytt område</span></button></div></div>
  <div class="rpsec"><h4>Massegrupper</h4><p>Rapporten regner i pfm³ (fast masse). Faktoren er utvidelsen fra pfm³ til pam³ (Coefficient i fila): 1 pfm³ fjell blir 1,40 pam³ fylling. Fylling i pam³ deles derfor på faktoren. Skjæring er alt i pfm³ og har faktor 1, med mindre den er målt i en annen enhet.</p><div id="rpgroups" class="rpsec"></div><div class="rpacts"><button class="btn" type="button" id="rpaddG">${IC_P}<span>Ny gruppe</span></button><button class="btn" type="button" id="rpfac" title="Sett faktoren for hver fylling til Coefficient fra fila, mot den største skjæringen som kan levere til den">Hent faktorer fra fila</button><button class="btn" type="button" id="rpsugg" title="Bytt ut gruppene med et nytt forslag laget fra materialnavn og Coefficient i fila">Foreslå grupper på nytt</button></div></div>
  <div class="rpfoot"><button class="btn" type="button" id="rpdup">Dupliser</button><button class="btn" type="button" id="rpdel">Slett</button><span class="grow"></span><button class="btn" type="button" id="rpexp" title="Lagre alle massebalanser som en .json-fil som kan deles">Eksporter</button><button class="btn" type="button" id="rpimp" title="Hent massebalanser fra en .json-fil">Importer</button><input type="file" id="rpfile" accept=".json,application/json" hidden><span id="rpnote" role="status"></span></div>
  <datalist id="rpdl-loc">${cat.location.map(n=>`<option value="${esc(n)}">`).join('')}</datalist>`;
  const nm=$('#rpname');nm.value=r.name||'';nm.oninput=()=>{r.name=nm.value;repChanged()};nm.onchange=()=>{const u=rpUniq(nm.value,r.id);if(u!==nm.value.trim()){repNote(`«${nm.value.trim()}» er allerede brukt, så oppsettet heter «${u}»`)}r.name=u;nm.value=u;repChanged()};
  // areas
  document.querySelectorAll('#rped [data-pm]').forEach(b=>{const on=(b.dataset.pm==='split')===!!r.parts;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on);
    b.onclick=()=>{if(on)return;if(b.dataset.pm==='manual'){const X=repResolve(r);r._parts=r.parts;r.areas=X.areas.map(a=>({id:rpId('a'),name:a.name,segs:a.segs.map(x=>({...x,from:x.from===''?'':Math.round(x.from*10)/10,to:x.to===''?'':Math.round(x.to*10)/10})),side:true,exclude:a.exclude}));delete r.parts}
      else{r._areas=r.areas;r.parts=r._parts||{v:2,splits:[],order:[],ids:[1],free:[],nm:{},nid:2,exclude:[],extra:[]};delete r._parts}repChanged(true)}});
  $('#rpareset').onclick=()=>rpResetAsk(r);{const u=$('#rpundo2');u.innerHTML=rpUndoBtns();u.querySelectorAll('[data-u]').forEach(b=>b.onclick=()=>rpUndoGo(b.dataset.u==='r'))}
  document.querySelectorAll('#rped .rpman').forEach(e=>e.hidden=!!r.parts);if(r.parts)repSplitEditor(r,$('#rpsplitbox'));
  const AB=$('#rpareas');(r.parts?[]:r.areas||[]).forEach((a,ai)=>{const c=document.createElement('div');c.className='rpcard';
    c.innerHTML=`<div class="rpch"><input aria-label="Områdenavn" value="${esc(a.name||'')}" placeholder="Områdenavn"><button class="btn ib" type="button" aria-label="Slett området" title="Slett området">${IC_T}</button></div>`;
    const [ni,del]=c.querySelectorAll('.rpch>*');ni.oninput=()=>{a.name=ni.value;repChanged()};del.onclick=()=>{r.areas.splice(ai,1);repChanged(true)};
    (a.segs||[]).forEach((s,si)=>{const row=document.createElement('div');row.className='rpseg';
      row.innerHTML=`<input list="rpdl-loc" aria-label="Location" placeholder="Location" value="${esc(s.loc||'')}"><input class="num" inputmode="decimal" aria-label="Profil fra" placeholder="fra" value="${s.from??''}"><span class="to">–</span><input class="num" inputmode="decimal" aria-label="Profil til" placeholder="til" value="${s.to??''}"><button class="btn ib" type="button" aria-label="Fjern strekningen" title="Fjern strekningen">${IC_X}</button>`;
      const [li,fi,,ti,rm]=row.children;const known=v=>cat.location.includes(v);li.classList.toggle('miss',!!s.loc&&!known(s.loc));
      li.oninput=()=>{s.loc=li.value.trim();li.setCustomValidity(s.loc&&!known(s.loc)?'Finnes ikke i denne planen':'');repChanged()};li.onchange=()=>li.reportValidity();
      fi.oninput=()=>{s.from=rpNum(fi.value);repChanged()};ti.oninput=()=>{s.to=rpNum(ti.value);repChanged()};rm.onclick=()=>{a.segs.splice(si,1);repChanged(true)};c.append(row)});
    const acts=document.createElement('div');acts.className='rpacts';acts.innerHTML=`<button class="btn" type="button">${IC_P}<span>Strekning</span></button><button class="btn" type="button" title="Lag strekninger fra aktivitetene du har valgt i Time-location, Gantt eller kartet (Ctrl/Cmd+klikk for flere)">Fra valgte aktiviteter</button>`;
    const [addS,fromSel]=acts.children;addS.onclick=()=>{(a.segs=a.segs||[]).push({loc:'',from:'',to:''});repChanged(true);AB.children[ai]?.querySelectorAll('.rpseg input[list]')[a.segs.length-1]?.focus()};
    fromSel.disabled=!selSet.size;fromSel.onclick=()=>{const by=new Map();selSet.forEach((x,id)=>{const t=TP.A.by.get(id);if(!t||t._cls!=='domain__Task')return;const l=TP.A.by.get(t.location)?.name;if(!l)return;
        const iv=(t.intervals||[]).flatMap(v=>[v[0],v[1]]);if(!iv.length)return;const o=by.get(l)||[Infinity,-Infinity];by.set(l,[Math.min(o[0],...iv),Math.max(o[1],...iv)])});
      if(!by.size){repNote('Ingen av de valgte aktivitetene har location og profil');return}
      a.segs=(a.segs||[]).filter(s=>s.loc);by.forEach((v,l)=>a.segs.push({loc:l,from:Math.round(v[0]*1000)/1000,to:Math.round(v[1]*1000)/1000}));repChanged(true)};
    const sd=document.createElement('label');sd.className='rpck';sd.innerHTML=`<input type="checkbox" ${a.side===false?'':'checked'}> Ta med tilkoblede sideveger`;sd.firstChild.onchange=e=>{a.side=e.target.checked;repChanged()};
    const chips=document.createElement('div');chips.className='rpside';chips.dataset.ai=ai;c.append(acts,sd,chips);AB.append(c)});
  $('#rpaddA').onclick=()=>{(r.areas=r.areas||[]).push({id:rpId('a'),name:'Område '+(r.areas.length+1),segs:[{loc:'',from:'',to:''}],side:true,exclude:[]});repChanged(true);const L=[...AB.children].at(-1);L?.querySelector('.rpseg input')?.focus();L?.scrollIntoView({block:'nearest'})};
  // groups
  const GB=$('#rpgroups');(r.groups||[]).forEach((g,gi)=>{const c=document.createElement('div');c.className='rpcard';
    c.innerHTML=`<div class="rpch"><input aria-label="Gruppenavn" value="${esc(g.name||'')}" placeholder="Gruppenavn"><button class="btn ib" type="button" aria-label="Slett gruppen" title="Slett gruppen">${IC_T}</button></div><label class="rpref" title="Brukes bare når balansen vises i pam³: skjæringen ganges med denne faktoren">Faktor for pam³-visning <input class="num" inputmode="decimal" aria-label="Faktor for pam³-visning" placeholder="${rpF2(rpRef({groups:[{...g,ref:0}]},0))}" value="${+g.ref>0?rpF2(g.ref):''}"></label>${(g.mats||[]).length?'<div class="rpmh"><span>Materiale</span><span>Rolle</span><span title="pam³ per pfm³">Faktor</span><span></span></div>':''}`;
    {const ri=c.querySelector('.rpref input');ri.oninput=()=>{const v=rpNum(ri.value);g.ref=v===''||v<=0?undefined:v;repChanged()}}const [ni,del]=c.querySelectorAll('.rpch>*');ni.oninput=()=>{g.name=ni.value;repChanged()};del.onclick=()=>{r.groups.splice(gi,1);repChanged(true)};
    (g.mats||[]).forEach((m,mi)=>{const info=M.get(m.name),row=document.createElement('div');row.className='rpm';
      row.innerHTML=`<span class="mn${info?'':' miss'}" title="${esc(m.name)}${info?(info.coefs?.length&&m.role==='fill'?'\nCoefficient i fila: '+esc(info.coefs.join(', ')):''):' – finnes ikke i denne planen'}">${esc(m.name)}<small>${info?rpN0(info.qty)+' '+esc(info.unit)+(m.role==='fill'&&info.coefFrom?(Math.abs((+m.f||1)-info.coef)>1e-9?' · <b class="fdiff">fila: '+rpF2(info.coef)+'</b>':' · fila: '+rpF2(info.coef))+' fra '+esc(info.coefFrom):''):'finnes ikke i planen'}</small></span><select aria-label="Rolle"><option value="cut">Skjæring</option><option value="fill">Fylling</option></select><input class="num" inputmode="decimal" aria-label="Faktor" value="${rpF2(m.f??1)}"><button class="btn ib" type="button" aria-label="Fjern ${esc(m.name)}" title="Fjern">${IC_X}</button>`;
      const [,rs,fi,rm]=row.children;rs.value=m.role;rs.onchange=()=>{m.role=rs.value;if(m.role==='fill'&&info&&(+m.f||1)===1)m.f=info.coef;if(m.role==='cut')m.f=1;repChanged(true)};
      fi.oninput=()=>{const v=rpNum(fi.value);if(v!==''&&v>0){m.f=v;fi.setCustomValidity('');repChanged()}else fi.setCustomValidity('Skriv et tall større enn 0')};rm.onclick=()=>{g.mats.splice(mi,1);repChanged(true)};c.append(row)});
    const left=vol.filter(v=>!(g.mats||[]).some(m=>m.name===v.name)),dl='rpdl-g'+gi,inp=document.createElement('input');
    const list=document.createElement('datalist');list.id=dl;list.innerHTML=left.map(v=>`<option value="${esc(v.name)}">${esc(v.usage==='Fill'?'fylling':v.usage==='Cut'?'skjæring':v.usage)} · ${rpN0(v.qty)} ${esc(v.unit)}</option>`).join('');
    inp.setAttribute('list',dl);inp.placeholder=left.length?'Legg til materiale …':'Alle volummaterialer er med';inp.setAttribute('aria-label','Legg til materiale i '+(g.name||'gruppen'));
    const add=()=>{const v=vol.find(x=>x.name===inp.value)||vol.find(x=>x.name.toLowerCase()===inp.value.trim().toLowerCase());if(!v){inp.setCustomValidity('Velg et materiale fra lista');inp.reportValidity();return}
      (g.mats=g.mats||[]).push({name:v.name,role:v.usage==='Fill'?'fill':'cut',f:v.usage==='Fill'?v.coef:1});repChanged(true);GB.children[gi]?.querySelector('input[list]')?.focus()};
    inp.addEventListener('input',()=>{inp.setCustomValidity('');if(vol.some(x=>x.name===inp.value))add()});inp.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();add()}});
    c.append(list,inp);GB.append(c)});
  $('#rpaddG').onclick=()=>{(r.groups=r.groups||[]).push({id:rpId('g'),name:'Ny gruppe',mats:[]});repChanged(true);const L=[...GB.children].at(-1);L?.querySelector('.rpch input')?.select();L?.scrollIntoView({block:'nearest'})};
  $('#rpfac').onclick=()=>{let n=0;(r.groups||[]).forEach(g=>(g.mats||[]).forEach(m=>{const i=M.get(m.name);if(!i)return;const f=m.role==='fill'?i.coef:1;if(Math.abs((+m.f||1)-f)>1e-9){m.f=f;n++}}));repChanged(true);repNote(n?`${n} faktor${n===1?'':'er'} oppdatert fra fila`:'Faktorene stemmer alt med fila')};
  $('#rpsugg').onclick=()=>{r.groups=tpBalSuggest(TP.A);repChanged(true);repNote('Gruppene er laget på nytt fra materialnavn og Coefficient i fila')};
  $('#rpdup').onclick=()=>{const n=rpNew(r);repSelect(n.id);$('#rpname')?.select()};
  const del=$('#rpdel');del.onclick=()=>{if(!del.classList.contains('armed')){del.classList.add('armed');del.textContent=`Slett «${r.name||'Uten navn'}»?`;setTimeout(()=>{del.classList.remove('armed');del.textContent='Slett'},4000);return}
    RP.splice(RP.indexOf(r),1);saveRP();const RL=RPP();repEditOn=!!RL.length&&repEditOn;repSelect(RL[0]?.id||'')};
  $('#rpexp').onclick=repExport;$('#rpimp').onclick=()=>$('#rpfile').click();
  $('#rpfile').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;try{repImport(JSON.parse(await f.text()),f.name)}catch(err){repNote('Kunne ikke lese fila: '+err.message)}}}
function repSideChips(B){const r=rpGet();if(!r||!repEditOn)return;document.querySelectorAll('#rped .rpside').forEach(box=>{const ai=+box.dataset.ai,a=r.areas[ai];if(!a)return;const ex=a.exclude||[];
  if(a.side===false){box.innerHTML='';return}
  box.innerHTML=[...B.side[ai].map(n=>`<span class="chip${B.geo.has(n)?' geo':''}" title="${B.geo.has(n)?'Koblet etter avstand: fila har ingen Intersection for denne, så den er gjettet fra senterlinjene':'Sideveg som telles med i dette området'}"><span>${esc(n)}</span><button type="button" data-x="${esc(n)}" aria-label="Ikke ta med ${esc(n)}">${IC_X}</button></span>`),...ex.map(n=>`<span class="chip off" title="Tatt ut av området"><span>${esc(n)}</span><button type="button" data-in="${esc(n)}" aria-label="Ta med ${esc(n)} igjen">${IC_P}</button></span>`)].join('');
  box.onclick=e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.x)a.exclude=[...ex,b.dataset.x];else a.exclude=ex.filter(x=>x!==b.dataset.in);repChanged()}})}
const repNote=t=>{const n=$('#rpnote');if(n){n.textContent=t;clearTimeout(n._t);n._t=setTimeout(()=>n.textContent='',6000)}$('#msg').textContent=t};
// import: setups that already exist here (same id or same name) → ask once: replace mine, keep both (the imported get a free name), or cancel
function repImport(o,src,done){const arr=(Array.isArray(o?.reports)?o.reports:null)?.filter(r=>r&&typeof r.id==='string'&&r.id.startsWith('r:'));if(!arr)throw new Error('Fila inneholder ingen massebalanser');
  const mine=RPP(),hit=r=>mine.find(x=>x.id===r.id)||mine.find(x=>rpKey(x.name)===rpKey(r.name)),cf=arr.filter(hit);
  const run=how=>{let n=0,first=null;const seen=new Set();arr.forEach(r0=>{const r=JSON.parse(JSON.stringify(r0));r.proj=rpProj();const h=hit(r0);
      if(h&&how==='replace'){RP.splice(RP.indexOf(h),1)}
      else if(h&&how==='keep'){r.id=rpId('r:')}
      if(RP.some(x=>x.id===r.id))r.id=rpId('r:');r.name=rpUniq(r.name||'Massebalanse',r.id);if(seen.has(rpKey(r.name)))r.name=rpUniq(r.name+' (2)',r.id);seen.add(rpKey(r.name));RP.push(r);n++;first=first||r.id});
    saveRP();if(mode==='rep')repDraw(true);repNote(`${n} oppsett hentet${src?' fra '+src:''}${cf.length?how==='replace'?`, ${cf.length} erstattet`:`, ${cf.length} lagt til ved siden av dine`:''}`);done?.(n,first);return n};
  if(!cf.length)return run('');
  let d=$('#rpimpdlg');if(!d){d=document.createElement('dialog');d.id='rpimpdlg';d.setAttribute('aria-labelledby','rpimph');document.body.append(d)}
  d.innerHTML=`<h2 id="rpimph">${cf.length===1?'Et oppsett finnes fra før':cf.length+' oppsett finnes fra før'}</h2><p>Fila${src?' «'+esc(src)+'»':''} har ${arr.length} oppsett. Disse har samme navn eller er samme oppsett som et du allerede har i dette prosjektet:</p>
    <ul id="rpimpl">${cf.map(r=>{const h=hit(r);return `<li>«${esc(r.name||'Uten navn')}»${h.name!==r.name?` <small>(ditt heter «${esc(h.name)}»)</small>`:''}</li>`}).join('')}</ul>
    <p><b>Erstatt mine</b>: dine blir byttet ut med dem fra fila. <b>Behold begge</b>: de fra fila legges til med et nytt navn, for eksempel «${esc(rpUniq(cf[0].name||'Massebalanse'))}». ${arr.length-cf.length===1?'Det siste oppsettet i fila er nytt og hentes uansett.':arr.length>cf.length?`De ${arr.length-cf.length} andre er nye og hentes uansett.`:''}</p>
    <div class="rpresb"><button type="button" class="btn" data-h="cancel">Avbryt</button><span class="grow"></span><button type="button" class="btn" data-h="keep">Behold begge</button><button type="button" class="btn primary" data-h="replace">Erstatt mine</button></div>`;
  d.onclick=e=>{const b=e.target.closest('[data-h]');if(!b)return;d.close();if(b.dataset.h!=='cancel')run(b.dataset.h);else repNote('Importen er avbrutt')};
  d.showModal();d.querySelector('[data-h=keep]').focus();return 0}
// delete a setup (asks by arming the button first)
function rpDelArm(btn,label,after){const r=rpGet();if(!r)return;if(!btn.classList.contains('armed')){btn.classList.add('armed');const t0=label.textContent;label.textContent=`Klikk igjen for å slette «${r.name||'Uten navn'}»`;btn.setAttribute('aria-label',label.textContent);clearTimeout(btn._t);btn._t=setTimeout(()=>{btn.classList.remove('armed');label.textContent=t0;btn.setAttribute('aria-label',t0)},4000);return false}
  btn.classList.remove('armed');RP.splice(RP.indexOf(r),1);saveRP();repNote(`«${r.name||'Uten navn'}» er slettet`);const RL=RPP();repEditOn=!!RL.length&&repEditOn;repSelect(RL[0]?.id||'');after?.();return true}
async function repExport(one){if(!RPP().length)return;const sel=one?[one]:RPP(),pn=projName(),name=((pn&&!/^unnamed project$/i.test(pn)?pn+' - ':'')+(one?(one.name||'Massebalanse')+' - oppsett':'massebalanser')).replace(/[\\/:*?"<>|]+/g,'_').normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[æÆ]/g,'ae').replace(/[øØ]/g,'o').replace(/[åÅ]/g,'a')+'.json';
  const blob=new Blob([JSON.stringify({type:'planviewer-rapporter',version:1,saved:new Date().toISOString(),reports:sel},null,1)],{type:'application/json'});
  try{if(window.showSaveFilePicker&&!window.claude){const h=await showSaveFilePicker({suggestedName:name,id:'dv-plans',types:[{description:'Massebalanser',accept:{'application/json':['.json']}}]});const w=await h.createWritable();await w.write(blob);await w.close()}
    else{const dl=await getDownloads();await dl.save({filename:name,data:blob})}repNote('Lagret '+name)}
  catch(e){if(e?.name!=='AbortError')repNote(e?.code==='declined'?'Lagring avbrutt.':'Kunne ikke lagre: '+(e?.message||e))}}
/* --- file reports --- */
const repCfgKey=fr=>'dv-rcfg:'+fr.name;
const repCfg=fr=>{try{return JSON.parse(store.get(repCfgKey(fr))||'{}')||{}}catch{return {}}};
function repFileOut(fr){const cfg=repCfg(fr),R=tpReportRun(TP.A,fr,cfg,repKeep());repLast={kind:'file',fr,R};const fn=fsel.selectedOptions[0];const out=$('#rpout'),sc=out.scrollTop;
  $('#rpsub').textContent=(fr.kind==='task'?'Aktiviteter':fr.kind==='haul'?'Hauls':'Faktiske data')+(TP.fl.rep?' · filter: '+(fn?.textContent||''):'')+(R.n!=null?' · '+R.n.toLocaleString('nb-NO')+' rader'+(fr.kind==='task'&&!cfg.zero?' med mengde':''):'')+(R.cols?.some(c=>/hauled/i.test(c.id))?' · Hauled/Unhauled beregnet fra hauls i fila':'');
  if(R.err){out.innerHTML=`<div class="rpempty"><p>${esc(R.err)}</p></div>`;return}
  const cell=(c,col)=>{if(c&&typeof c==='object'&&c.mixed)return '<td class="n mx" title="Ulike enheter, summeres ikke">–</td>';const num=c&&typeof c==='object'&&'n' in c;return `<td class="${num||col?.num?'n':''}">${esc(cellTxt(c))}</td>`};
  const uCol=(c,i)=>c.num&&R.unit&&!R.cross&&/Quantity|Hauled|Unhauled|Amount/.test(String(c.label))?` <small>${esc(R.unit)}</small>`:c.num&&/Distance|station|start$|end$/i.test(String(c.label))?' <small>m</small>':'';
  let h=`<table class="rpt fr"><thead><tr>${R.cols.map((c,i)=>`<th class="${c.num?'n':''}">${esc(typeof c.label==='object'?cellTxt(c.label):c.label)}${uCol(c,i)}</th>`).join('')}</tr></thead><tbody>`;
  let hide=-1;R.rows.forEach((x,i)=>{if(hide>=0&&x.lvl>hide)return;hide=-1;const k=String(i);const shut=x.kind==='grp'&&!x.leaf&&repShut.has(k);if(shut)hide=x.lvl;
    const unit=!R.unit&&x.unit&&R.cols.some(c=>c.num)?` <small class="mx">${esc(x.unit)}</small>`:'';
    h+=`<tr class="k-${x.kind} g${x.lvl}" ${x.kind==='grp'&&!x.leaf?`data-k="${k}" tabindex="0" aria-expanded="${!shut}"`:''}>${x.cells.map((c,ci)=>{if(ci===0&&x.kind==='grp'||ci===0&&x.kind==='row'){const pad=12*x.lvl+(x.kind==='row'&&R.groups?0:0);return `<td class="c0" style="padding-left:${10+pad}px"><span class="c0i">${x.kind==='grp'&&!x.leaf?`<span class="tw" aria-hidden="true">${IC_TW}</span>`:''}${esc(cellTxt(c))}</span></td>`}const qc=unit&&/Quantity|Hauled|Unhauled|Amount/.test(String(R.cols[ci]?.label))&&cellTxt(c)!=='';return cell(c,R.cols[ci]).replace(/<\/td>$/,qc?unit+'</td>':'</td>')}).join('')}</tr>`});
  h+='</tbody>'+(R.foot?`<tfoot><tr>${R.foot.cells.map((c,ci)=>cell(c,R.cols[ci])).join('')}</tr></tfoot>`:'')+'</table>';
  if(!R.rows.length)h+='<div class="rpempty"><p>Ingen rader. Prøv uten filter.</p></div>';
  out.innerHTML=h;out.scrollTop=sc}
function repColsMenu(){const fr=rpFile();if(!fr)return;const C=TP_RCOL[fr.kind]||{},cfg=repCfg(fr),cur=(cfg.cols||fr.r.columns||[]).filter(c=>C[c]),rest=Object.keys(C).filter(c=>!cur.includes(c));
  const L=$('#rpclist'),mv=(d,dis)=>`<button class="mv" type="button" data-d="${d}" ${dis?'disabled':''} aria-label="${d<0?'Flytt opp':'Flytt ned'}"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="${d<0?'m5 12 5-5 5 5':'m5 8 5 5 5-5'}" fill="none" stroke="currentColor" stroke-width="1.8"/></svg></button>`;
  const lab=c=>C[c][0]+(/_u$/.test(c)&&/q/.test(C[c][1])?'':'');
  L.innerHTML=cur.map((c,i)=>`<label data-c="${esc(c)}"><input type="checkbox" checked><span>${esc(lab(c))}</span>${mv(-1,i===0)}${mv(1,i===cur.length-1)}</label>`).join('')+(rest.length?'<div class="sep"></div>'+rest.map(c=>`<label data-c="${esc(c)}"><input type="checkbox"><span>${esc(lab(c))}</span></label>`).join(''):'')+
    `<div class="sep"></div><label><input type="checkbox" id="rpcsum" ${(cfg.sums?cfg.sums==='only':fr.r.onlySummaries)?'checked':''}><span>Bare summer (skjul enkeltrader)</span></label><label><input type="checkbox" id="rpcx" ${(cfg.cross??fr.r.crosstab)?'checked':''}><span>Krysstabell (siste gruppering som kolonner)</span></label>${fr.kind==='task'?`<label><input type="checkbox" id="rpczero" ${cfg.zero?'checked':''}><span>Ta med aktiviteter uten mengde</span></label>`:''}`;
  const save=o=>{store.set(repCfgKey(fr),JSON.stringify({...repCfg(fr),...o}));repFileOut(fr);repColsMenu()};
  L.onchange=e=>{const t=e.target;if(t.id==='rpcsum')return save({sums:t.checked?'only':'rows'});if(t.id==='rpcx')return save({cross:t.checked});if(t.id==='rpczero')return save({zero:t.checked});
    const c=t.closest('label')?.dataset.c;if(!c)return;const now=(repCfg(fr).cols||fr.r.columns||[]).filter(x=>C[x]);save({cols:t.checked?[...now,c]:now.filter(x=>x!==c)});L.querySelector(`[data-c="${CSS.escape(c)}"] input`)?.focus()};
  L.onclick=e=>{const b=e.target.closest('.mv');if(!b)return;e.preventDefault();const c=b.closest('label').dataset.c,now=[...cur],i=now.indexOf(c),j=i+ +b.dataset.d;if(j<0||j>=now.length)return;[now[i],now[j]]=[now[j],now[i]];save({cols:now});L.querySelector(`[data-c="${CSS.escape(c)}"] .mv[data-d="${b.dataset.d}"]`)?.focus()}}
$('#rpcmenu').addEventListener('toggle',e=>{if(e.newState==='open'){repColsMenu();const b=$('#rpcols').getBoundingClientRect(),m=$('#rpcmenu');m.style.top=(b.bottom+6)+'px';m.style.left=Math.max(8,Math.min(innerWidth-m.offsetWidth-8,b.right-m.offsetWidth))+'px'}});
$('#rpcreset').onclick=()=>{const fr=rpFile();if(!fr)return;try{localStorage.removeItem(repCfgKey(fr))}catch{}repFileOut(fr);repColsMenu()};
/* --- copy as TSV for Excel --- */
function repTSV(){const n=v=>(Math.round(v)).toLocaleString('nb-NO',{useGrouping:false}).replace(/\u2212/g,'-'),L=[];
  if(repLast?.kind==='bal'){const {V:B,X,r}=repLast,ra=X.areas,U=rpU(r);B.groups.forEach((g,gi)=>{L.push(g.name);L.push(['Område','Skjæring ['+U+']','Fylling [pam3]','Fyllbehov ['+U+']','Balanse ['+U+']'].join('\t'));
      const row=(x,i)=>{L.push([x.name,n(x.cut),n(x.fill),n(x.need),n(x.bal)].join('\t'));if(repOpen.has(gi+':'+i))x.mats.forEach(m=>L.push(['    '+m.name+' ('+(m.role==='cut'?'skjæring':'fylling')+', faktor '+String(m.f).replace('.',',')+')',m.role==='cut'?n(m.ref):'',m.role==='fill'?n(m.qty):'',m.role==='fill'?n(m.ref):'',''].join('\t')))};
      if(ra.length){g.rows.forEach(row);if(g.other.n)row(g.other,-1)}row({...g.total,name:ra.length?'Totalt':'Hele planen'},-2);L.push('')});return L.join('\r\n')}
  if(repLast?.kind==='file'){const R=repLast.R;if(!R.cols)return '';const t=c=>c&&typeof c==='object'&&'n' in c?(isFinite(c.n)?(Math.round(c.n*1e3)/1e3).toLocaleString('nb-NO',{useGrouping:false,maximumFractionDigits:3}).replace(/\u2212/g,'-'):''):cellTxt(c).replace(/[\t\n]+/g,' ');
    const uc=c=>c.num&&R.unit&&!R.cross&&/Quantity|Hauled|Unhauled|Amount/.test(String(c.label))?' ['+R.unit+']':c.num&&/Distance|station|start$|end$/i.test(String(c.label))?' [m]':'';
    L.push(R.cols.map(c=>(typeof c.label==='object'?cellTxt(c.label):c.label)+uc(c)).join('\t')+(R.unit?'':'\tEnhet'));let hide=-1;
    R.rows.forEach((x,i)=>{if(hide>=0&&x.lvl>hide)return;hide=-1;if(x.kind==='grp'&&!x.leaf&&repShut.has(String(i)))hide=x.lvl;L.push(x.cells.map((c,ci)=>(ci===0?'    '.repeat(x.lvl):'')+t(c)).join('\t')+(R.unit?'':'\t'+(x.unit||'')))});
    if(R.foot)L.push(R.foot.cells.map(t).join('\t'));return L.join('\r\n')}return ''}
$('#rpcsv').onclick=repSaveCSV;
{const m=$('#rpshmenu');m.addEventListener('beforetoggle',e=>{if(e.newState!=='open')return;const r=rpGet(),b=$('#rpshare').getBoundingClientRect();$('#rpx1').disabled=!r;$('#rpxd').disabled=!r;$('#rpxd').classList.remove('armed');$('#rpxdt').textContent='Slett dette oppsettet';$('#rpxdn').textContent=r?`«${r.name||'Uten navn'}» fjernes fra denne nettleseren`:'Velg en massebalanse først';$('#rpx1n').textContent=r?`«${r.name||'Uten navn'}» som .json`:'Velg en massebalanse først';$('#rpxa').disabled=!RPP().length;$('#rpxan').textContent=`${RPP().length} massebalanse${RPP().length===1?'':'r'} i én .json-fil`;m.style.top=(b.bottom+6)+'px';m.style.left=Math.max(8,Math.min(innerWidth-328,b.right-320))+'px'});
  const go=f=>()=>{m.hidePopover();f()};$('#rpx1').onclick=go(()=>repExport(rpGet()));$('#rpxa').onclick=go(()=>repExport());$('#rpxi').onclick=go(()=>$('#rpfile2').click());
  const fi=document.createElement('input');fi.type='file';fi.id='rpfile2';fi.accept='.json,application/json';fi.hidden=true;m.append(fi);
  fi.onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;try{const o=JSON.parse(await f.text());repImport(o,f.name,(n,id)=>{if(n===1&&id)repSelect(id)})}catch(err){repNote('Kunne ikke lese fila: '+err.message)}}
  $('#rpxd').onclick=()=>{if(rpDelArm($('#rpxd'),$('#rpxdt')))m.hidePopover()}}
/* resize grips for map / massekurve */
{const K={map:['#rpmapw','dv-rmaph'],chart:['#rpchw','dv-rchh'],prof:['#rpprw','dv-rprh']};
  const set=(k,h)=>{const el=$(K[k][0]);if(h==null){el.style.height='';localStorage.removeItem(K[k][1])}else{h=Math.round(Math.max(140,Math.min(innerHeight-220,h)));el.style.height=h+'px';localStorage.setItem(K[k][1],h)}};
  Object.keys(K).forEach(k=>{const v=+localStorage.getItem(K[k][1]);if(v)$(K[k][0]).style.height=v+'px'});
  document.querySelectorAll('.rpgrip').forEach(g=>{const k=g.dataset.k,el=$(K[k][0]);
    g.addEventListener('pointerdown',e=>{if(e.button)return;e.preventDefault();g.setPointerCapture(e.pointerId);g.classList.add('on');const y0=e.clientY,h0=el.getBoundingClientRect().height;
      const mv=ev=>set(k,h0+ev.clientY-y0),up=()=>{g.classList.remove('on');g.removeEventListener('pointermove',mv);g.removeEventListener('pointerup',up);g.removeEventListener('pointercancel',up)};
      g.addEventListener('pointermove',mv);g.addEventListener('pointerup',up);g.addEventListener('pointercancel',up)});
    g.addEventListener('dblclick',()=>set(k,null));
    g.addEventListener('keydown',e=>{const d=e.key==='ArrowUp'?-20:e.key==='ArrowDown'?20:0;if(!d)return;e.preventDefault();set(k,el.getBoundingClientRect().height+d*(e.shiftKey?3:1))})})}
$('#rpunit').addEventListener('click',e=>{const b=e.target.closest('[data-u]'),r=rpGet();if(!b||!r)return;r.view=b.dataset.u==='pam3'?'pam3':undefined;saveRP();repDraw()});
$('#rpcopy').onclick=async()=>{const s=repTSV();if(!s)return;let ok=false;try{await navigator.clipboard.writeText(s);ok=true}catch{const ta=document.createElement('textarea');ta.value=s;ta.style.cssText='position:fixed;opacity:0';document.body.append(ta);ta.select();try{ok=document.execCommand('copy')}catch{}ta.remove()}
  const sp=$('#rpcopy span');sp.textContent=ok?'Kopiert':'Kunne ikke kopiere';setTimeout(()=>sp.textContent='Kopier tabell',2200)};
$('#rplist').addEventListener('click',e=>{const b=e.target.closest('[data-id]');if(b){repSelect(b.dataset.id);$(`#rplist [data-id="${CSS.escape(b.dataset.id)}"]`)?.focus()}});
$('#rpflist').addEventListener('click',e=>{const b=e.target.closest('[data-id]');if(b){repSelect(b.dataset.id);$(`#rpflist [data-id="${CSS.escape(b.dataset.id)}"]`)?.focus()}});
$('#rpnew').onclick=()=>{if(!TP)return;const n=rpNew();repEditOn=true;rpView='split';store.set('dv-rpview',rpView);repSelect(n.id);$('#rpname')?.focus();$('#rpname')?.select()};
// app reports in the list: the first click makes the project's setup if there is none
$('#rplist').addEventListener('click',e=>{const b=e.target.closest('[data-w]');if(!b||!TP)return;let r=rpGet()||RPP()[0];rpView=b.dataset.w;if(!r){r=rpNew();repEditOn=rpView==='split'}store.set('dv-rpview',rpView);if(rpView==='split')repEditOn=true;else if(rpView==='sch'||rpView==='prof')repEditOn=false;repSelect(r.id);$(`#rplist [data-w="${rpView}"]`)?.focus();requestAnimationFrame(()=>{rmDraw();rcDraw();ppDraw()})});
$('#rpset').onchange=e=>repSelect(e.target.value);
{const b=$('#rpsetdel'),lab={get textContent(){return b.title},set textContent(v){b.title=v}};b.onclick=()=>rpDelArm(b,lab)}
// «Fra fila» folds away, and the whole list can be hidden for more room (remembered)
let rpFOff=store.get('dv-rpfold')==='1',rpNavOff=store.get('dv-rpnav')==='0';
function rpFold(){$('#rpffold').setAttribute('aria-expanded',!rpFOff);$('#rpflist').hidden=rpFOff;$('#rep').classList.toggle('navoff',rpNavOff);$('#rpnavo').hidden=!rpNavOff}
$('#rpffold').onclick=()=>{rpFOff=!rpFOff;store.set('dv-rpfold',rpFOff?'1':'0');rpFold()};
const rpNavSet=v=>{rpNavOff=v;store.set('dv-rpnav',v?'0':'1');rpFold();requestAnimationFrame(()=>{rmDraw();rcDraw();ppDraw()})};$('#rpnavx').onclick=()=>{rpNavSet(true);$('#rpnavo').focus()};$('#rpnavo').onclick=()=>{rpNavSet(false);$('#rpnavx').focus()};
$('#rpedit').onclick=()=>{repEditOn=!repEditOn;repDraw(true);if(repEditOn)$('#rpname')?.focus()};
/* --- «Del hovedlinja»: everything is included; split points on the main line make the areas, side roads follow where they join; map to split/assign/exclude --- */
const RPC=['#2f6fdf','#e07b24','#2a9d6f','#c2408a','#7a5cd6','#b08a00','#1b9bb0','#d64545'];
const rpCol=i=>i<0?'#9aa0ab':RPC[i%RPC.length];
function repChain(){if(!TP)return [];if(!MAP||MAP.src!==TP)mapBuild();const m=MAP;if(!m)return [];const ml=m.main||mainLine(m);
  const ch=(ml.ids||[]).map(id=>{const l=m.locById.get(id);if(!l||l.cl.length<2)return null;const g=ml.rng?.get(id);return {id,name:l.name,l,rev:!!ml.rev?.get(id),s0:g?g[0]:Math.min(l.s0,l.s1),s1:g?g[1]:Math.max(l.s0,l.s1)}}).filter(Boolean);
  // twins (parallel lanes) ride on their main-line location: tw = id → {c, l, name, f: twin station → main station, b: back}
  ch.tw=new Map();(ml.tw||new Map()).forEach((t,id)=>{const c=ch.find(c=>c.id===t.ref),l=m.locById.get(id);if(c&&l)ch.tw.set(id,{c,l,id,name:l.name,f:s=>twMap(t.map,s),b:s=>twMap(t.map,s,true)})});return ch}
// main-line location (or twin) of a location id: {c, f} with f mapping its stations onto c; null when not on the main line
function chOn(X,id){const c=X.chain.find(c=>c.id===id);if(c)return {c,f:s=>s,tw:false};const t=X.tw?.get(id)||X.chain.tw?.get(id);return t?{c:t.c,f:t.f,tw:true,name:t.name}:null}
function repResolve(r){if(!r.parts)return {areas:r.areas||[],skip:[],manual:true};const P=r.parts,ex=new Set(P.exclude||[]),ch=repChain();
  let base=0;ch.forEach(c=>{c.base=base;base+=c.s1-c.s0});const tot=base;
  const pos=(name,st)=>{const c=ch.find(c=>c.name===name);if(!c||st===''||st==null||!isFinite(+st))return null;const s=Math.max(c.s0,Math.min(c.s1,+st));return c.base+(c.rev?c.s1-s:s-c.s0)};
  const val=[];(P.splits||[]).forEach(s=>{if(!s.id)s.id=rpId('s');const p=pos(s.loc,s.st);if(p==null||p<=1e-6||p>=tot-1e-6||val.some(v=>Math.abs(v.p-p)<1e-6))return;val.push({id:s.id,p})});val.sort((a,b)=>a.p-b.p);
  rpSyncIds(P,val,tot);
  const cuts=val.map(v=>v.p),bounds=[0,...cuts,tot],areas=[],AID=[...P.ids,...P.free],nA=AID.length,aidx=id=>{const i=AID.indexOf(id);return i<0?0:i};
  for(let i=0;i<nA;i++){const a=i<bounds.length-1?bounds[i]:NaN,b=i<bounds.length-1?bounds[i+1]:NaN,segs=[];
    if(isFinite(a))ch.forEach(c=>{if(ex.has(c.name))return;const lo=Math.max(a,c.base),hi=Math.min(b,c.base+c.s1-c.s0);if(hi-lo<=1e-6)return;
      const st=p=>c.rev?c.s1-(p-c.base):c.s0+(p-c.base),x=st(lo),y=st(hi),atS=lo<=c.base+1e-6,atE=hi>=c.base+c.s1-c.s0-1e-6,lowO=c.rev?atE:atS,highO=c.rev?atS:atE;
      segs.push({loc:c.name,from:lowO?'':Math.min(x,y),to:highO?'':Math.max(x,y)})});
    ch.tw.forEach(t=>{if(ex.has(t.name)||ex.has(t.c.name))return;segs.filter(sg=>sg.loc===t.c.name).forEach(sg=>{const a=sg.from===''?-Infinity:t.b(+sg.from),b=sg.to===''?Infinity:t.b(+sg.to),s0=Math.min(t.l.s0,t.l.s1),s1=Math.max(t.l.s0,t.l.s1),lo=Math.max(s0,Math.min(a,b)),hi=Math.min(s1,Math.max(a,b));if(hi-lo<=1e-6)return;segs.push({loc:t.name,from:lo<=s0+1e-6?'':Math.round(lo*10)/10,to:hi>=s1-1e-6?'':Math.round(hi*10)/10,twin:t.c.name})})});
    (P.extra||[]).filter(e=>aidx(e.area)===i&&!ex.has(e.loc)).forEach(e=>segs.push({loc:e.loc,from:'',to:''}));
    areas.push({name:P.nm[AID[i]]||('Område '+AID[i]),aid:AID[i],segs,side:true,exclude:[...ex]})}
  const li=aidx(Math.min(...AID));
  // everything else that has tasks (no coordinates, or not connected to the main line) goes to Område 1 until the user moves it
  const get=k=>TP.A.by.get(k),G=tpBalAreas(TP.A,areas),chainN=new Set(ch.map(c=>c.name)),xN=new Set((P.extra||[]).map(e=>e.loc)),loose=[];
  const reached=new Set([...G.segs.keys(),...G.whole.keys()].map(id=>get(id)?.name));
  [...new Set(tpLeaves(TP.A).map(t=>get(t.location)?.name).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'nb',{numeric:true})).forEach(n=>{if(ex.has(n)||chainN.has(n)||xN.has(n)||reached.has(n))return;loose.push(n);areas[li].segs.push({loc:n,from:'',to:''})});
  return {areas,skip:[...ex],chain:ch,tw:ch.tw,cuts,bounds,tot,pos,split:true,loose,looseIdx:li,aidx}}
/* Stable area ids for «Del hovedlinja», so adding a split never renames or moves the areas you already have.
   P.ids = area id per main-line piece (line order), P.free = areas without main line, P.nm = {id:name}, P.order = split ids (line order) at last sync.
   A new split cuts one piece in two: the old area keeps the part next to its existing split, the new area gets the open end of the line
   (so building high→low and low→high both work). Between two splits the smaller part becomes the new area. Removing a split merges into the older area. */
function rpSyncIds(P,val,tot){const cur=val.map(v=>v.id),P2=new Map(val.map(v=>[v.id,v.p]));
  if(P.v!==2){const nI=val.length+1,nA=Math.max(nI,P.count||1);P.ids=[...Array(nI)].map((_,i)=>i+1);P.free=[];for(let i=nI;i<nA;i++)P.free.push(i+1);
    P.nm={};(P.names||[]).forEach((n,i)=>{if(n&&i<nA)P.nm[i+1]=n});P.extra=(P.extra||[]).map(e=>({...e,area:Math.min(+e.area||0,nA-1)+1}));P.nid=nA+1;P.order=cur;P.v=2;delete P.names;delete P.count;return}
  P.nm=P.nm||{};P.free=P.free||[];P.extra=P.extra||[];let W=[...(P.order||[])],A=[...(P.ids||[])];
  if(A.length!==W.length+1){A=[...Array(W.length+1)].map(()=>P.nid++)}
  if(W.join('|')===cur.join('|')){P.ids=A;return}
  const del=id=>{const j=W.indexOf(id);if(j<0)return;const keep=Math.min(A[j],A[j+1]),drop=Math.max(A[j],A[j+1]);A.splice(j,2,keep);W.splice(j,1);P.extra.forEach(e=>{if(e.area===drop)e.area=keep});delete P.nm[drop]};
  W.filter(id=>!P2.has(id)).forEach(del);
  // splits that moved past others: longest common subsequence keeps the rest in place
  const a=W,b=cur.filter(id=>W.includes(id)),L=[...Array(a.length+1)].map(()=>new Array(b.length+1).fill(0));
  for(let i=a.length-1;i>=0;i--)for(let j=b.length-1;j>=0;j--)L[i][j]=a[i]===b[j]?L[i+1][j+1]+1:Math.max(L[i+1][j],L[i][j+1]);
  const keepS=new Set();for(let i=0,j=0;i<a.length&&j<b.length;){if(a[i]===b[j]){keepS.add(a[i]);i++;j++}else if(L[i+1][j]>=L[i][j+1])i++;else j++}
  [...W].filter(id=>!keepS.has(id)).forEach(del);
  cur.filter(id=>!W.includes(id)).forEach(id=>{const p=P2.get(id),k=W.filter(x=>P2.get(x)<p).length,lo=k?P2.get(W[k-1]):0,hi=k<W.length?P2.get(W[k]):tot,loO=k===0,hiO=k===W.length;
    const side=loO&&hiO?'hi':loO?'lo':hiO?'hi':(p-lo<hi-p?'lo':'hi'),nid=P.nid++;A.splice(side==='lo'?k:k+1,0,nid);W.splice(k,0,id)});
  P.order=W;P.ids=A}
// map in the result pane
let rmv=null,rmTool='',rmArea=0,rmHov=null,rmDrag=null,rmW=0,rmH=0;
const rmc=()=>$('#rpmap');
function rmFit(){const m=MAP;if(!m||!rmW)return;let [x0,y0,x1,y1]=m.bbox;const ch=repLast?.X?.chain||[];if(ch.length){let a=Infinity,b=Infinity,c=-Infinity,d=-Infinity;ch.forEach(k=>k.l.cl.forEach(p=>{a=Math.min(a,p[1]);b=Math.min(b,p[2]);c=Math.max(c,p[1]);d=Math.max(d,p[2])}));const w=Math.max(c-a,d-b,200)*.35;[x0,y0,x1,y1]=[a-w,b-w,c+w,d+w]}const pad=24;rmv={cx:(x0+x1)/2,cy:(y0+y1)/2,s:Math.min((rmW-2*pad)/((x1-x0)||1),(rmH-2*pad)/((y1-y0)||1))}}
const rmS=(x,y)=>[(x-rmv.cx)*rmv.s+rmW/2,-(y-rmv.cy)*rmv.s+rmH/2],rmWld=(sx,sy)=>[(sx-rmW/2)/rmv.s+rmv.cx,-(sy-rmH/2)/rmv.s+rmv.cy];
// which area each location (or main-line piece) falls in, for colouring
function rmAreaOf(){const L=repLast,out=new Map();if(!L||L.kind!=='bal'||!L.B.G)return out;const G=L.B.G;
  G.whole.forEach((ai,id)=>out.set(id,ai));G.segs.forEach((ss,id)=>{if(!out.has(id))out.set(id,ss[0].ai)});return out}
function rmDraw(o){const L=repLast;if(!MAP||!L?.X?.split)return;
  if(o){const sv=[rmW,rmH,rmv,rmHov,rmDrag];try{if(o.fit||!rmv||!rmW){rmW=o.w;rmH=o.h;rmv=null;rmFit()}else{const k=Math.min(o.w/rmW,o.h/rmH);rmv={...rmv,s:rmv.s*k};rmW=o.w;rmH=o.h}rmHov=null;rmDrag=null;rmPaint(o.c,o.sc,L)}finally{[rmW,rmH,rmv,rmHov,rmDrag]=sv}return}
  const c=rmc();if(!c||c.closest('[hidden]'))return;const r=c.getBoundingClientRect();if(r.width<40)return;
  const d=devicePixelRatio||1;if(c.width!==Math.round(r.width*d)||c.height!==Math.round(r.height*d)){c.width=Math.round(r.width*d);c.height=Math.round(r.height*d)}
  const fresh=!rmv;rmW=r.width;rmH=r.height;if(fresh)rmFit();rmPaint(c,d,L)}
function rmPaint(c,d,L){const g=c.getContext('2d');g.setTransform(d,0,0,d,0,0);g.fillStyle=css('--bg');g.fillRect(0,0,rmW,rmH);
  const X=L.X,P=L.r.parts||{},ex=new Set(P.exclude||[]),A=rmAreaOf(),chainIds=new Set(X.chain.map(c=>c.id)),rpCol=rmColFn();
  const path=pts=>{g.beginPath();pts.forEach((p,i)=>{const q=rmS(p[0],p[1]);i?g.lineTo(q[0],q[1]):g.moveTo(q[0],q[1])})};
  // main-line polygons stay neutral: the line itself carries the area colours piece by piece (Magnus: blue outline around a piece in område 3)
  MAP.locs.forEach(l=>{if(l.poly.length<3)return;const ml=chainIds.has(l.id)||!!X.tw?.has(l.id),ai=ml||ex.has(l.name)?-1:A.has(l.id)?A.get(l.id):-1;path(l.poly);g.closePath();g.fillStyle=ml?'#9aa0ab18':rpCol(ai)+(ai<0?'22':'33');g.fill();g.strokeStyle=ml?'#9aa0ab55':rpCol(ai)+'88';g.lineWidth=1;g.stroke()});
  g.lineCap='round';g.lineJoin='round';
  const twI=X.tw||new Map();
  MAP.locs.forEach(l=>{if(l.cl.length<2||chainIds.has(l.id)||twI.has(l.id))return;const e=ex.has(l.name),ai=e?-1:A.has(l.id)?A.get(l.id):-1;
    path(l.cl.map(p=>[p[1],p[2]]));g.setLineDash(e?[4,4]:[]);g.strokeStyle=ai<0?(e?'#9aa0ab':'#b9bec8'):rpCol(ai);g.lineWidth=ai<0?2:3;g.stroke();g.setLineDash([])});
  // parallel lanes: piece by piece too, through their station mapping onto the main line
  twI.forEach(t=>{const e=ex.has(t.name)||ex.has(t.c.name),cl=t.l.cl;for(let i=1;i<cl.length;i++){const p=X.pos(t.c.name,t.f((cl[i-1][0]+cl[i][0])/2));let ai=0;while(p!=null&&ai<X.bounds.length-2&&p>X.bounds[ai+1])ai++;
      const a=rmS(cl[i-1][1],cl[i-1][2]),b=rmS(cl[i][1],cl[i][2]);g.beginPath();g.moveTo(a[0],a[1]);g.lineTo(b[0],b[1]);g.setLineDash(e?[5,5]:[]);g.strokeStyle=e?'#9aa0ab':rpCol(ai);g.lineWidth=4;g.stroke()}});g.setLineDash([]);
  // main line: piece by piece in its area's colour
  X.chain.forEach(c=>{const e=ex.has(c.name),cl=c.l.cl;for(let i=1;i<cl.length;i++){const mid=(cl[i-1][0]+cl[i][0])/2,p=X.pos(c.name,mid);let ai=0;while(ai<X.bounds.length-2&&p>X.bounds[ai+1])ai++;
      const a=rmS(cl[i-1][1],cl[i-1][2]),b=rmS(cl[i][1],cl[i][2]);g.beginPath();g.moveTo(a[0],a[1]);g.lineTo(b[0],b[1]);g.setLineDash(e?[5,5]:[]);g.strokeStyle=e?'#9aa0ab':rpCol(ai);g.lineWidth=5;g.stroke()}});g.setLineDash([]);
  // split markers
  const sp=rmSplits();sp.forEach((s,i)=>{const [x,y]=rmS(s.x,s.y);g.beginPath();g.arc(x,y,8,0,7);g.fillStyle=css('--bg');g.fill();g.strokeStyle=css('--ink');g.lineWidth=2;g.stroke();g.fillStyle=css('--ink');g.font='600 10px Inter,sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(String(i+1),x,y+.5)});
  if(rmHov){const h=rmHov;if(h.kind==='split'){const [x,y]=rmS(h.x,h.y);g.beginPath();g.arc(x,y,h.snap?7:5,0,7);g.fillStyle=h.del?'#d64545':'#2f6fdf';g.fill();rmLabel(g,x,y,h.label)}
    else if(h.kind==='loc'){const l=MAP.locById.get(h.id);if(l){g.strokeStyle=css('--ink');g.lineWidth=1.5;if(l.cl.length>1){path(l.cl.map(p=>[p[1],p[2]]));g.lineWidth=7;g.strokeStyle='#2f6fdf55';g.stroke()}else if(l.poly.length>2){path(l.poly);g.closePath();g.stroke()}
      const p=l.cl.length?rmS(l.cl[Math.floor(l.cl.length/2)][1],l.cl[Math.floor(l.cl.length/2)][2]):rmS(l.poly[0][0],l.poly[0][1]);rmLabel(g,p[0],p[1],h.label)}}}
  if(rmDrag?.box){const b=rmDrag;g.fillStyle='#2f6fdf18';g.strokeStyle='#2f6fdf';g.lineWidth=1;g.setLineDash([4,3]);g.fillRect(Math.min(b.x0,b.x1),Math.min(b.y0,b.y1),Math.abs(b.x1-b.x0),Math.abs(b.y1-b.y0));g.strokeRect(Math.min(b.x0,b.x1)+.5,Math.min(b.y0,b.y1)+.5,Math.abs(b.x1-b.x0),Math.abs(b.y1-b.y0));g.setLineDash([])}
  if(!X.chain.length){g.fillStyle=css('--mute');g.font='13px Inter,sans-serif';g.textAlign='center';g.fillText('Fant ingen hovedlinje med senterlinje i planen. Bruk «Egne strekninger».',rmW/2,rmH/2)}}
function rmLabel(g,x,y,t){if(!t)return;g.font='500 12px Inter,sans-serif';const w=g.measureText(t).width+14;let bx=Math.min(rmW-w-6,Math.max(6,x-w/2)),by=y-34;if(by<6)by=y+14;
  g.fillStyle=css('--bg');g.strokeStyle=css('--line');g.lineWidth=1;g.beginPath();g.roundRect(bx,by,w,22,5);g.fill();g.stroke();g.fillStyle=css('--ink');g.textAlign='left';g.textBaseline='middle';g.fillText(t,bx+7,by+11.5)}
function rmSplits(){const L=repLast,P=L?.r?.parts;if(!P||!L.X?.chain)return [];return (P.splits||[]).map((s,i)=>{const c=L.X.chain.find(c=>c.name===s.loc);if(!c)return null;const [x,y]=clAt(c.l.cl,+s.st);return {i,x,y,p:L.X.pos(s.loc,s.st)}}).filter(Boolean).sort((a,b)=>a.p-b.p)}
// suggested split points: where side roads join the main line, and where one main-line location meets the next
function rmSugg(){const X=repLast?.X;if(!X?.chain)return [];const out=[],by=TP.A.by,ids=new Map(X.chain.map(c=>[c.id,c]));
  [...by.values()].forEach(o=>{if(o._cls!=='domain__Intersection')return;const c=ids.get(o.locationTo);if(!c)return;const s=+o.stationTo;if(!isFinite(s))return;out.push({loc:c.name,st:s,label:'Knutepunkt: '+(by.get(o.parent)?.name||'sideveg')})});
  (repLast.B?.G?null:null);X.chain.forEach((c,i)=>{if(i)out.push({loc:c.name,st:c.rev?c.s1:c.s0,label:'Overgang '+X.chain[i-1].name+' / '+c.name})});
  return out.map(s=>{const c=X.chain.find(c=>c.name===s.loc),[x,y]=clAt(c.l.cl,s.st);return {...s,x,y}})}
function rmNearChain(sx,sy){const X=repLast?.X;let best=null;for(const c of X.chain){const cl=c.l.cl;for(let i=1;i<cl.length;i++){const a=rmS(cl[i-1][1],cl[i-1][2]),b=rmS(cl[i][1],cl[i][2]),dx=b[0]-a[0],dy=b[1]-a[1],L2=dx*dx+dy*dy;let t=L2?((sx-a[0])*dx+(sy-a[1])*dy)/L2:0;t=Math.max(0,Math.min(1,t));
    const d=Math.hypot(sx-a[0]-t*dx,sy-a[1]-t*dy);if(d<14&&(!best||d<best.d)){const st=cl[i-1][0]+t*(cl[i][0]-cl[i-1][0]);best={d,c,st,x:cl[i-1][1]+t*(cl[i][1]-cl[i-1][1]),y:cl[i-1][2]+t*(cl[i][2]-cl[i-1][2])}}}}return best}
// every location under the pointer: centre lines within 9 px first (nearest first); polygons only when no line is that close
function rmNearAll(sx,sy){const [wx,wy]=rmWld(sx,sy),ln=[],pg=[];for(const l of MAP.locs){let d=Infinity;const cl=l.cl;
    for(let i=1;i<cl.length;i++){const a=rmS(cl[i-1][1],cl[i-1][2]),b=rmS(cl[i][1],cl[i][2]),dx=b[0]-a[0],dy=b[1]-a[1],L2=dx*dx+dy*dy;let t=L2?((sx-a[0])*dx+(sy-a[1])*dy)/L2:0;t=Math.max(0,Math.min(1,t));d=Math.min(d,Math.hypot(sx-a[0]-t*dx,sy-a[1]-t*dy))}
    if(d<=9)ln.push({d,l});else if(l.poly.length>2&&inPoly(wx,wy,l.poly))pg.push({d:9,l})}
  return (ln.length?ln:pg).sort((a,b)=>a.d-b.d).map(x=>x.l)}
// several lines on top of each other: let the user pick the one they mean (also lines hidden under wider ones)
function rmPick(list,cx,cy,done){let m=$('#rmpick');if(!m){m=document.createElement('div');m.id='rmpick';m.className='rmpick';m.setAttribute('popover','');m.setAttribute('role','menu');document.body.append(m)}
  const P=rpGet()?.parts||{},X=repLast.X,A=rmAreaOf(),chain=new Set(X.chain.map(c=>c.id));
  m.innerHTML=`<div class="rch"><b>${list.length} linjer her</b><span>Velg den du mener</span></div>`+list.map((l,i)=>{const ex=(P.exclude||[]).includes(l.name),ml=chain.has(l.id),ai=ml||ex?-1:A.get(l.id)??-1;
      return `<button type="button" role="menuitem" data-i="${i}"><i style="background:${ex?'#9aa0ab':ml?'var(--ink)':rpCol(ai)}"></i><span>${esc(l.name)}</span><small>${ex?'utelatt':ml?'hovedlinje':ai>=0?esc(X.areas[ai]?.name||''):'ikke i område'}</small></button>`}).join('');
  const hov=i=>{const l=list[i];rmHov=l?{kind:'loc',id:l.id,label:l.name}:null;rmDraw()};
  m.onpointerover=e=>{const b=e.target.closest('button');if(b)hov(+b.dataset.i)};m.onfocusin=e=>{const b=e.target.closest('button');if(b)hov(+b.dataset.i)};
  m.ontoggle=e=>{if(e.newState==='closed'){rmHov=null;rmDraw()}};
  m.onclick=e=>{const b=e.target.closest('button');if(!b)return;m.hidePopover();done(list[+b.dataset.i])};
  m.showPopover();const w=m.offsetWidth,h=m.offsetHeight;m.style.left=Math.max(8,Math.min(innerWidth-w-8,cx+2))+'px';m.style.top=Math.max(8,Math.min(innerHeight-h-8,cy+2))+'px';m.querySelector('button')?.focus()}
function rmNearLoc(sx,sy){let best=null;const [wx,wy]=rmWld(sx,sy);for(const l of MAP.locs){let d=Infinity;const cl=l.cl;
    for(let i=1;i<cl.length;i++){const a=rmS(cl[i-1][1],cl[i-1][2]),b=rmS(cl[i][1],cl[i][2]),dx=b[0]-a[0],dy=b[1]-a[1],L2=dx*dx+dy*dy;let t=L2?((sx-a[0])*dx+(sy-a[1])*dy)/L2:0;t=Math.max(0,Math.min(1,t));d=Math.min(d,Math.hypot(sx-a[0]-t*dx,sy-a[1]-t*dy))}
    if(d>9&&l.poly.length>2&&inPoly(wx,wy,l.poly))d=9;if(d<=9&&(!best||d<best.d))best={d,l}}return best?.l||null}
// locations touched by a screen rectangle (any centerline segment or polygon edge crossing it, or a point inside)
function rmInBox(x0,y0,x1,y1){const [ax,bx]=[Math.min(x0,x1),Math.max(x0,x1)],[ay,by]=[Math.min(y0,y1),Math.max(y0,y1)];
  const inR=p=>p[0]>=ax&&p[0]<=bx&&p[1]>=ay&&p[1]<=by;
  const segHit=(p,q)=>{if(inR(p)||inR(q))return true;let t0=0,t1=1;const dx=q[0]-p[0],dy=q[1]-p[1];for(const [pp,qq] of [[-dx,p[0]-ax],[dx,bx-p[0]],[-dy,p[1]-ay],[dy,by-p[1]]]){if(pp===0){if(qq<0)return false;continue}const t=qq/pp;if(pp<0){if(t>t1)return false;if(t>t0)t0=t}else{if(t<t0)return false;if(t<t1)t1=t}}return true};
  return MAP.locs.filter(l=>{const pts=l.cl.length>1?l.cl.map(p=>rmS(p[1],p[2])):l.poly.map(p=>rmS(p[0],p[1]));if(l.poly.length>2&&l.cl.length<2)pts.push(pts[0]);for(let i=1;i<pts.length;i++)if(segHit(pts[i-1],pts[i]))return true;return pts.length===1&&inR(pts[0])})}
function rmApply(locs){const r=rpGet();if(!r?.parts||!locs.length)return;const P=r.parts,X=repLast.X,chain=new Set(X.chain.map(c=>c.name));P.exclude=P.exclude||[];P.extra=P.extra||[];
  const names=[...new Set(locs.map(l=>l.name).filter(Boolean))];
  if(rmTool==='ex'){const all=names.every(n=>P.exclude.includes(n));P.exclude=all?P.exclude.filter(n=>!names.includes(n)):[...new Set([...P.exclude,...names])];repNote(all?`${names.length} location${names.length===1?'':'s'} tatt med igjen`:`${names.length} location${names.length===1?'':'s'} utelatt`)}
  else{const add=names.filter(n=>!chain.has(n));P.extra=P.extra.filter(e=>!add.includes(e.loc)).concat(add.map(n=>({loc:n,area:X.areas[rmArea]?.aid??1})));P.exclude=P.exclude.filter(n=>!add.includes(n));
    repNote(add.length?`${add.length} location${add.length===1?'':'s'} lagt i ${X.areas[rmArea]?.name||'området'}`:'Hovedlinja deles med splitter, ikke ved å velge den')}
  repChanged(true)}
let rmAreaAid=null;
function rmBar(){const L=repLast,P=L?.r?.parts;const bar=$('#rpmbar');if(!P){bar.innerHTML='';return}const n=L.X.areas.length;if(rmAreaAid!=null){const k=L.X.areas.findIndex(a=>a.aid===rmAreaAid);if(k>=0)rmArea=k;rmAreaAid=null}if(rmArea>=n)rmArea=n-1;
  bar.innerHTML=`<div class="grp" role="group" aria-label="Verktøy i kartet"><button type="button" class="btn${rmTool==='split'?' on':''}" data-t="split" aria-pressed="${rmTool==='split'}" title="Pek langs hovedlinja og klikk for å dele. Klikk på en splitt for å fjerne den.">Splitt</button><button type="button" class="btn${rmTool==='add'?' on':''}" data-t="add" aria-pressed="${rmTool==='add'}" title="Klikk eller dra en boks rundt locations som skal høre til området du velger. Det holder at boksen berører dem.">Legg i område</button><button type="button" class="btn${rmTool==='ex'?' on':''}" data-t="ex" aria-pressed="${rmTool==='ex'}" title="Klikk eller dra en boks rundt locations som ikke skal være med. Gjør det samme igjen for å ta dem med.">Utelat</button></div>
    <select id="rmarea" aria-label="Område" ${rmTool==='add'?'':'hidden'}>${L.X.areas.map((a,i)=>`<option value="${i}" ${i===rmArea?'selected':''}>${esc(a.name)}</option>`).join('')}</select>
    ${rpUndoBtns()}<span class="rmhint">${!rmTool?'Velg et verktøy for å endre oppdelingen (klikk det igjen for å slå det av). Dra, Shift+dra eller hold inne rullehjulet for å flytte kartet.':rmTool==='split'?'Pek på den tykke linja og klikk for å dele. Høyreklikk en location for å velge område.':(rmTool==='add'?'Klikk eller dra en boks for å legge i området. Høyreklikk en location for å velge område.':'Klikk eller dra en boks. Høyreklikk en location for å velge område.')+' Shift+dra eller hold inne rullehjulet for å flytte kartet.'}</span>
    <select id="rmcol" aria-label="Farge i kartet"><option value="area">Farge: område</option>${(L.B.groups||[]).map((g,i)=>`<option value="g${i}" ${rmCol==='g'+i?'selected':''}>Farge: balanse ${esc(g.name)}</option>`).join('')}</select>`;
  $('#rmleg').innerHTML=`${rmCol==='area'?L.X.areas.map((a,i)=>`<span><i style="background:${rpCol(i)}"></i>${esc(a.name)}</span>`).join(''):'<span><i style="background:#2f5bdf"></i>Overskudd</span><span><i style="background:#d9781e"></i>Underskudd</span>'}<span><i style="background:#b9bec8"></i>Utenfor</span>${(L.r.parts?.exclude||[]).length?'<span><i style="background:none;border:1.5px dashed #9aa0ab"></i>Utelatt</span>':''}`;
  bar.querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>{rmTool=rmTool===b.dataset.t?'':b.dataset.t;rmBar();rmHov=null;rmDraw()});bar.querySelectorAll('[data-u]').forEach(b=>b.onclick=()=>rpUndoGo(b.dataset.u==='r'));const s=$('#rmarea');if(s)s.onchange=()=>{rmArea=+s.value};const cs=$('#rmcol');if(!L.B.groups[+String(rmCol).slice(1)]&&rmCol!=='area')rmCol='area';cs.value=rmCol;cs.onchange=()=>{rmCol=cs.value;store.set('dv-rmcol',rmCol);rmBar();rmDraw()};}
$('#rmfit').onclick=()=>{rmFit();rmDraw()};
{const c=$('#rpmap');
  const pt=e=>{const r=c.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top]};
  c.addEventListener('wheel',e=>{if(!rmv)return;e.preventDefault();const [sx,sy]=pt(e),[wx,wy]=rmWld(sx,sy),k=Math.exp(-e.deltaY*.0015);rmv.s*=k;const [nx,ny]=rmWld(sx,sy);rmv.cx+=wx-nx;rmv.cy+=wy-ny;rmDraw()},{passive:false});
  // middle button (hold the wheel) or Shift pans whatever tool is active (Magnus)
  c.addEventListener('mousedown',e=>{if(e.button===1)e.preventDefault()});
  c.addEventListener('pointerdown',e=>{if(!rmv||(e.button!==0&&e.button!==1))return;const mid=e.button===1;if(mid)e.preventDefault();const [x,y]=pt(e);c.setPointerCapture(e.pointerId);rmDrag={x0:x,y0:y,x1:x,y1:y,box:false,mid,pan:mid||!rmTool||rmTool==='split'||e.shiftKey,moved:false,v:{...rmv}};if(mid)c.style.cursor='grabbing'});
  c.addEventListener('pointermove',e=>{const [x,y]=pt(e);if(rmDrag){rmDrag.x1=x;rmDrag.y1=y;if(Math.hypot(x-rmDrag.x0,y-rmDrag.y0)>4)rmDrag.moved=true;
      if(rmDrag.moved&&rmDrag.pan){rmv.cx=rmDrag.v.cx-(x-rmDrag.x0)/rmv.s;rmv.cy=rmDrag.v.cy+(y-rmDrag.y0)/rmv.s}else if(rmDrag.moved)rmDrag.box=true;rmDraw();return}
    rmHov=null;if(!repLast?.X?.chain)return;
    if(rmTool==='split'){const near=rmSplits().find(s=>{const q=rmS(s.x,s.y);return Math.hypot(q[0]-x,q[1]-y)<10});const P=repLast.r.parts;
      if(near){const s=P.splits[near.i];rmHov={kind:'split',x:near.x,y:near.y,del:true,label:'Klikk for å fjerne splitten ved pel '+nb(+s.st,1)+' · '+s.loc,i:near.i}}
      else{const h=rmNearChain(x,y);if(h){const sg=rmSugg().map(s=>({...s,d:Math.hypot(...[0,1].map(k=>rmS(s.x,s.y)[k]-[x,y][k]))})).filter(s=>s.d<14).sort((a,b)=>a.d-b.d)[0];
        rmHov=sg?{kind:'split',x:sg.x,y:sg.y,snap:true,loc:sg.loc,st:sg.st,label:sg.label+' · pel '+nb(sg.st,1)}:{kind:'split',x:h.x,y:h.y,loc:h.c.name,st:Math.round(h.st),label:'Splitt ved pel '+nb(Math.round(h.st),0)+' · '+h.c.name}}}}
    else{const l=rmNearLoc(x,y);if(l){const P=repLast.r.parts,ex=(P.exclude||[]).includes(l.name),ch=repLast.X.chain.some(c=>c.id===l.id);
      if(!rmTool){const ai=rmAreaOf().get(l.id),nAll=rmNearAll(x,y).length;rmHov={kind:'loc',id:l.id,label:l.name+(ex?' · utelatt':ch?' · hovedlinje':repLast.X.tw?.has(l.id)?' · parallelt løp, deles med hovedlinja':ai!=null&&ai>=0?' · '+(repLast.X.areas[ai]?.name||''):' · ikke i område')+(nAll>1?` · +${nAll-1} til her`:'')}}else{
      const nAll=rmNearAll(x,y).length;rmHov={kind:'loc',id:l.id,label:l.name+(ex?' · utelatt':'')+(rmTool==='add'&&ch?' · hovedlinje (deles med splitter)':'')+(nAll>1?` · ${nAll} linjer her, klikk for å velge`:'')}}}}
    c.style.cursor=rmHov&&rmTool?'pointer':!rmTool||rmTool==='split'?'grab':'crosshair';rmDraw()});
  c.addEventListener('pointerup',e=>{const d=rmDrag;rmDrag=null;if(!d)return;const r=rpGet();if(!r?.parts){rmDraw();return}
    if(d.box){rmApply(rmInBox(d.x0,d.y0,d.x1,d.y1));return}if(d.moved||d.mid||e.shiftKey){rmDraw();return}
    if(rmTool==='split'&&rmHov?.kind==='split'){const P=r.parts;P.splits=P.splits||[];if(rmHov.del)P.splits.splice(rmHov.i,1);else P.splits.push({loc:rmHov.loc,st:Math.round(rmHov.st*10)/10});rmHov=null;repChanged(true);return}
    if(rmTool&&rmTool!=='split'){const [x,y]=pt(e),all=rmNearAll(x,y);if(all.length>1){const cx=e.clientX,cy=e.clientY;setTimeout(()=>rmPick(all,cx,cy,l=>rmApply([l])))}else{const l=rmNearLoc(x,y);if(l)rmApply([l])}}});
  c.addEventListener('pointerleave',()=>{if(!rmDrag){rmHov=null;rmDraw()}});
  c.addEventListener('dblclick',()=>{rmFit();rmDraw()});
  c.addEventListener('contextmenu',e=>{e.preventDefault();if(!rmv||!repLast?.X?.split)return;const [x,y]=pt(e),all=rmNearAll(x,y);if(all.length>1){rmPick(all,e.clientX,e.clientY,l=>rmCtx(l,e.clientX,e.clientY));return}const l=rmNearLoc(x,y);if(l)rmCtx(l,e.clientX,e.clientY)});
  new ResizeObserver(()=>rmDraw()).observe(c)}
/* right-click a location in the report map: pick its area (then left clicks keep adding to that area, like a format painter) */
function rmCtx(l,cx,cy){const r=rpGet(),P=r?.parts,X=repLast?.X;if(!P||!X)return;let m=$('#rmctx');if(!m){m=document.createElement('div');m.id='rmctx';m.setAttribute('popover','');m.setAttribute('role','menu');document.body.append(m)}
  const ex=(P.exclude||[]).includes(l.name),onMain=X.chain.some(c=>c.id===l.id),cur=onMain||ex?-1:(rmAreaOf().get(l.id)??-1);
  m.innerHTML=`<div class="rch"><b>${esc(l.name)}</b><span>${ex?'Utelatt':onMain?'Hovedlinje: deles med splitter':cur>=0?'Ligger i '+esc(X.areas[cur]?.name||''):'Ikke i noe område'}</span></div>
    ${onMain?'':X.areas.map((a,i)=>`<button type="button" role="menuitemradio" aria-checked="${i===cur}" data-i="${i}"><i style="background:${rpCol(i)}"></i><span>${esc(a.name)}</span>${i===cur?'<b aria-hidden="true">✓</b>':''}</button>`).join('')+`<button type="button" role="menuitem" data-new="1"><i class="nw">+</i><span>Nytt område</span></button>`}
    <hr><button type="button" role="menuitem" data-ex="1"><i class="xo"></i><span>${ex?'Ta med igjen':'Utelat'}</span></button>
    ${onMain?'':'<p>Etter valget legger venstreklikk i kartet i samme område, til du bytter verktøy.</p>'}`;
  m.onclick=e=>{const b=e.target.closest('button');if(!b)return;m.hidePopover();
    if(b.dataset.ex){P.exclude=ex?P.exclude.filter(n=>n!==l.name):[...new Set([...(P.exclude||[]),l.name])];if(!ex)P.extra=(P.extra||[]).filter(x=>x.loc!==l.name);rmTool='ex';repNote(ex?l.name+' er tatt med igjen':l.name+' er utelatt. Klikk flere locations for å utelate dem også.');repChanged(true);return}
    let aid;if(b.dataset.new){aid=P.nid++;(P.free=P.free||[]).push(aid)}else aid=X.areas[+b.dataset.i].aid;
    P.exclude=(P.exclude||[]).filter(x=>x!==l.name);P.extra=(P.extra||[]).filter(x=>x.loc!==l.name).concat([{loc:l.name,area:aid}]);
    rmTool='add';rmAreaAid=aid;repNote(`${l.name} lagt i ${b.dataset.new?'Område '+aid:X.areas[+b.dataset.i].name}. Klikk flere locations for å legge dem i samme område.`);repChanged(true)};
  m.showPopover();const w=m.offsetWidth,h=m.offsetHeight;m.style.left=Math.max(8,Math.min(innerWidth-w-8,cx+2))+'px';m.style.top=Math.max(8,Math.min(innerHeight-h-8,cy+2))+'px';m.querySelector('button')?.focus()}
let rpLooseAll=false;
function repSplitEditor(r,box){const P=r.parts,X=repResolve(r),cat=tpUFCatalog(TP.A),chainN=X.chain.map(c=>c.name);P.splits=P.splits||[];P.extra=P.extra||[];P.exclude=P.exclude||[];P.nm=P.nm||{};P.free=P.free||[];
  const nParts=X.bounds.length-1,seq=X.areas.every((a,i)=>a.aid===i+1);
  box.innerHTML=`<p>Alt i planen er med. Del hovedlinja med splitter, i kartet eller med pel her. Sideveger følger området der de kobler seg på. Dra en location til et annet område for å flytte den.</p>
    <div class="rpml">${X.chain.length?'Hovedlinje: '+X.chain.map(c=>esc(c.name)+(X.tw&&[...X.tw.values()].some(t=>t.c===c)?' (+ '+[...X.tw.values()].filter(t=>t.c===c).map(t=>esc(t.name)).join(', ')+')':'')).join(' → '):'Fant ingen hovedlinje med senterlinje. Bruk områdene under.'} <button type="button" class="btn rpmlb" id="rpmlb" title="Velg hvilke locations som er hovedlinja. Samme valg som i kartpanelet.">Endre hovedlinje</button></div>
    <div class="rpsplits" id="rpsplits"></div><div class="rpacts">${X.chain.length?`<button class="btn" type="button" id="rpaddS">${IC_P}<span>Splitt</span></button>`:''}<button class="btn" type="button" id="rpaddP">${IC_P}<span>Nytt område</span></button>${seq?'':`<button class="btn" type="button" id="rprenum" title="Gi områdene nummer 1, 2, 3 … i rekkefølgen langs hovedlinja. Navn du har skrevet selv beholdes.">Nummerer langs linja</button>`}</div>
    <div id="rpparts" class="rpsec"></div>`;
  const twL=[...(X.tw?.values()||[])].filter(t=>!(P.exclude||[]).includes(t.name)),twN=twL.map(t=>t.name),twOf=n=>twL.find(t=>t.name===n);
  const SB=$('#rpsplits'),srt=[...P.splits].map((s,i)=>({s,i,p:X.pos(s.loc,s.st)??Infinity})).sort((a,b)=>a.p-b.p);
  // insert a split halfway between two saved ones (Magnus): position on the chain → location + pel
  const atPos=q=>{for(const c of X.chain){const len=c.s1-c.s0;if(q>=c.base-1e-6&&q<=c.base+len+1e-6){const d=q-c.base;return {loc:c.name,st:Math.round((c.rev?c.s1-d:c.s0+d)*10)/10}}}return null};
  srt.forEach(({s,i,p},k)=>{if(k&&isFinite(p)&&isFinite(srt[k-1].p)&&p-srt[k-1].p>2){const b=document.createElement('button');b.type='button';b.className='rpins';b.innerHTML=`${IC_P}<span>Splitt mellom ${k} og ${k+1}</span>`;b.title='Legger inn en splitt midt mellom de to. Skriv riktig pel etterpå.';
      b.onclick=()=>{const m=atPos((p+srt[k-1].p)/2);if(!m)return;const ns={id:rpId('s'),...m};P.splits.push(ns);repChanged(true);const inp=$('#rpsplits').querySelectorAll('.rpsplit input')[k];if(inp){inp.focus();inp.select()}};SB.append(b)}
    const row=document.createElement('div');row.className='rpsplit';
    const on=X.pos(s.loc,s.st)!=null&&s.st!=='';
    row.innerHTML=`<span class="no">${on?k+1:'ny'}</span><select aria-label="Location">${twN.length?'<optgroup label="Hovedlinje">':''}${chainN.map(n=>`<option ${n===s.loc?'selected':''}>${esc(n)}</option>`).join('')}${twN.length?'</optgroup><optgroup label="Parallelle løp (splitten legges på hovedlinja samme sted)">'+twN.map(n=>`<option>${esc(n)}</option>`).join('')+'</optgroup>':''}</select><input class="num" inputmode="decimal" aria-label="Pel" placeholder="pel" value="${s.st??''}"><button class="btn ib" type="button" aria-label="Fjern splitten" title="Fjern splitten">${IC_X}</button><div class="rpsq" hidden></div>`;
    const [,ls,si,rm,sq]=row.children;
    // apply when the value is done (Enter / leaving the field), never per keystroke; check range and order first
    let tried=null;const apply=()=>{tried=ls.value+'|'+si.value;const tw=twOf(ls.value),c=tw?{name:tw.name,s0:Math.min(tw.l.s0,tw.l.s1),s1:Math.max(tw.l.s0,tw.l.s1)}:X.chain.find(c=>c.name===ls.value),v0=rpNum(si.value);let v=v0;si.setCustomValidity('');sq.hidden=true;
      if(v===''){if(si.value.trim()){si.setCustomValidity('Skriv et tall');si.reportValidity()}return}
      if(c&&(v<c.s0-1e-6||v>c.s1+1e-6)){const end=v<c.s0?c.s0:c.s1,alt=X.chain.find(o=>o!==c&&v>=o.s0-1e-6&&v<=o.s1+1e-6);
        sq.hidden=false;sq.innerHTML=`<span>${esc(c.name)} går fra pel ${nb(c.s0,0)} til ${nb(c.s1,0)}, så pel ${nb(v,0)} finnes ikke her.</span>${alt?`<button type="button" class="btn" data-a="alt">Bruk ${esc(alt.name)} pel ${nb(v,0)}</button>`:''}<button type="button" class="btn" data-a="end">Bruk pel ${nb(v<c.s0?Math.ceil(end):Math.floor(end),0)}</button><button type="button" class="btn" data-a="no">Avbryt</button>`;
        sq.querySelector('[data-a=end]').onclick=()=>{si.value=String(v<c.s0?Math.ceil(end*10)/10:Math.floor(end*10)/10);sq.hidden=true;apply()};
        const ab=sq.querySelector('[data-a=alt]');if(ab)ab.onclick=()=>{ls.value=alt.name;sq.hidden=true;apply()};
        sq.querySelector('[data-a=no]').onclick=()=>{ls.value=s.loc;si.value=s.st??'';sq.hidden=true;si.focus()};sq.querySelector('button').focus();return}
      // a split typed on a parallel lane goes onto the main line at the same place (Magnus: split 13200 where the main line is split)
      let loc=ls.value;if(tw){loc=tw.c.name;v=Math.round(Math.max(tw.c.s0,Math.min(tw.c.s1,tw.f(v0)))*10)/10}
      const p=X.pos(loc,v),oth=P.splits.filter(x=>x!==s).map(x=>X.pos(x.loc,x.st)).filter(x=>x!=null);
      if(oth.some(q=>Math.abs(q-p)<1e-6)){si.setCustomValidity('Det er allerede en splitt her');si.reportValidity();return}
      const p0=on?X.pos(s.loc,s.st):null,crossed=p0==null?0:oth.filter(q=>(q-p0)*(q-p)<0).length;
      const go=()=>{s.loc=loc;s.st=v;if(tw)repNote(`${tw.name} pel ${nb(v0,0)} er samme sted som ${loc} pel ${nb(v,0)}. Splitten deler begge.`);repChanged(true)};
      if(!crossed){go();return}
      sq.hidden=false;sq.innerHTML=`<span>Pel ${nb(v,0)} ligger forbi ${crossed===1?'en annen splitt':crossed+' andre splitter'}, så områdene mellom blir slått sammen og delt på nytt. Skrivefeil?</span><button type="button" class="btn">Flytt likevel</button><button type="button" class="btn">Angre</button>`;
      const [,yes,no]=sq.children;yes.onclick=go;no.onclick=()=>{ls.value=s.loc;si.value=s.st??'';sq.hidden=true};no.focus()};
    ls.onchange=()=>{if(si.value.trim())apply()};si.onchange=()=>{if(ls.value+'|'+si.value!==tried)apply()};si.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();apply()}};si.oninput=()=>si.setCustomValidity('');
    rm.onclick=()=>{P.splits.splice(i,1);repChanged(true)};SB.append(row)});
  $('#rpmlb').onclick=e=>mlOpen(e.currentTarget);
  const aS=$('#rpaddS');if(aS)aS.onclick=()=>{const c=X.chain[0];P.splits.push({id:rpId('s'),loc:c.name,st:''});repChanged(true);[...$('#rpsplits').querySelectorAll('input')].at(-1)?.focus()};
  $('#rpaddP').onclick=()=>{P.free.push(P.nid++);repChanged(true)};
  const rn=$('#rprenum');if(rn)rn.onclick=()=>{const map=new Map(X.areas.map((a,i)=>[a.aid,i+1])),nm={};Object.entries(P.nm).forEach(([k,v])=>{if(map.has(+k))nm[map.get(+k)]=v});
    P.nm=nm;P.ids=P.ids.map(id=>map.get(id)??id);P.free=P.free.map(id=>map.get(id)??id);P.extra.forEach(e=>{if(map.has(e.area))e.area=map.get(e.area)});P.nid=X.areas.length+1;repChanged(true)};
  const PB=$('#rpparts'),side=repLast?.B?.side||[];const loose=new Set(X.loose||[]);
  const chip=(n,ai,kind)=>`<span class="chip${kind==='off'?' off':''}" draggable="true" data-loc="${esc(n)}" title="${kind==='loose'?'Ingen kobling til hovedlinja: lagt her automatisk. Dra for å flytte.':kind==='off'?'Utelatt. Dra til et område eller klikk + for å ta med.':'Lagt her av deg. Dra for å flytte.'}"><span>${esc(n)}</span><button type="button" data-act="${kind==='off'?'in':'ex'}" aria-label="${kind==='off'?'Ta med':'Utelat'} ${esc(n)}">${kind==='off'?IC_P:IC_X}</button></span>`;
  X.areas.forEach((a,i)=>{const c=document.createElement('div');c.className='rpcard rppart';c.dataset.ai=i;
    const mainSegs=a.segs.filter(s=>chainN.includes(s.loc)||s.twin).map(s=>esc(s.loc)+(s.twin?' (parallelt)':'')+(s.from===''&&s.to===''?'':' '+(s.from===''?'start':nb(+s.from,0))+'–'+(s.to===''?'slutt':nb(+s.to,0)))),mine=P.extra.filter(e=>X.aidx(e.area)===i).map(e=>e.loc).filter(n=>!P.exclude.includes(n)),lz=i===X.looseIdx?[...loose]:[];
    c.innerHTML=`<div class="rpch"><i class="dot" style="background:${rpCol(i)}"></i><input aria-label="Områdenavn" value="${esc(a.name)}">${i>=Math.max(1,nParts)?`<button class="btn ib" type="button" aria-label="Slett området" title="Slett området (locationene går tilbake til Område 1)">${IC_T}</button>`:''}</div>
      ${mainSegs.length?`<div class="rpsub2">Hovedlinje: ${mainSegs.join(', ')}</div>`:''}${(side[i]||[]).length?`<div class="rpsub2">Sideveger: ${side[i].map(esc).join(', ')}</div>`:''}
      <div class="rpchips">${mine.map(n=>chip(n,i,'mine')).join('')}${(rpLooseAll?lz:lz.slice(0,6)).map(n=>chip(n,i,'loose')).join('')}${lz.length>6?`<button type="button" class="btn rpmore">${rpLooseAll?'Vis færre':'Vis alle '+lz.length+' uten kobling'}</button>`:''}${lz.length>1?`<button type="button" class="btn rpexall" title="Flytt alle locations uten kobling til hovedlinja til «Utelatt». Du kan ta dem med igjen derfra.">Utelat alle ${lz.length} uten kobling</button>`:''}</div><input list="rpdl-loc" class="rpadd" placeholder="Legg til location …" aria-label="Legg til location i ${esc(a.name)}">`;
    const ni=c.querySelector('.rpch input');ni.oninput=()=>{if(ni.value.trim())P.nm[a.aid]=ni.value;else delete P.nm[a.aid];repChanged()};
    const del=c.querySelector('.rpch .btn');if(del)del.onclick=()=>{const to=Math.min(...X.areas.filter(x=>x.aid!==a.aid).map(x=>x.aid));P.extra.forEach(e=>{if(e.area===a.aid)e.area=to});P.free=P.free.filter(x=>x!==a.aid);delete P.nm[a.aid];repChanged(true)};
    const inp=c.querySelector('.rpadd'),add=()=>{const v=cat.location.find(n=>n===inp.value)||cat.location.find(n=>n.toLowerCase()===inp.value.trim().toLowerCase());if(!v){inp.setCustomValidity('Velg en location fra lista');inp.reportValidity();return}
      if(chainN.includes(v)){inp.setCustomValidity('Hovedlinja deles med splitter');inp.reportValidity();return}rpMove(r,v,i);PB.querySelector(`.rppart[data-ai="${i}"] .rpadd`)?.focus()};
    inp.addEventListener('input',()=>{inp.setCustomValidity('');if(cat.location.includes(inp.value))add()});inp.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();add()}});
    PB.append(c)});
  const off=document.createElement('div');off.className='rpcard rppart off';off.dataset.ai='ex';off.innerHTML=`<div class="rpch"><i class="dot" style="background:#9aa0ab"></i><b>Utelatt</b></div><div class="rpchips">${P.exclude.map(n=>chip(n,-1,'off')).join('')||'<span class="rpsub2">Dra hit det som ikke skal være med.</span>'}${P.exclude.length>1?`<button type="button" class="btn rpinall">Ta med alle ${P.exclude.length} igjen</button>`:''}</div>`;PB.append(off);
  PB.onclick=e=>{if(e.target.closest('.rpmore')){rpLooseAll=!rpLooseAll;repSplitEditor(r,box);return}if(e.target.closest('.rpexall')){P.exclude=[...new Set([...P.exclude,...loose])];repChanged(true);return}if(e.target.closest('.rpinall')){P.exclude=[];repChanged(true);return}const b=e.target.closest('.chip button');if(!b)return;const n=b.closest('.chip').dataset.loc;if(b.dataset.act==='in')P.exclude=P.exclude.filter(x=>x!==n);else{P.exclude=[...new Set([...P.exclude,n])];P.extra=P.extra.filter(x=>x.loc!==n)}repChanged(true)};
  PB.ondragstart=e=>{const ch=e.target.closest('.chip[data-loc]');if(!ch)return;e.dataTransfer.setData('text/plain',ch.dataset.loc);e.dataTransfer.effectAllowed='move'};
  PB.ondragover=e=>{const t=e.target.closest('.rppart');if(!t)return;e.preventDefault();PB.querySelectorAll('.drop').forEach(x=>x!==t&&x.classList.remove('drop'));t.classList.add('drop')};
  PB.ondragleave=e=>{const t=e.target.closest('.rppart');if(t&&!t.contains(e.relatedTarget))t.classList.remove('drop')};
  PB.ondrop=e=>{const t=e.target.closest('.rppart');if(!t)return;e.preventDefault();t.classList.remove('drop');const n=e.dataTransfer.getData('text/plain');if(!n)return;if(t.dataset.ai==='ex'){P.exclude=[...new Set([...P.exclude,n])];P.extra=P.extra.filter(x=>x.loc!==n);repChanged(true)}else rpMove(r,n,+t.dataset.ai)}}
// back to what the app suggested when the setup was made: whole main line as one area, no splits, nothing left out; groups are kept
function rpResetAsk(r){let d=$('#rpresdlg');if(!d){d=document.createElement('dialog');d.id='rpresdlg';d.setAttribute('aria-labelledby','rprestt');document.body.append(d)}
  d.innerHTML=`<h2 id="rprestt">Tilbakestille oppdelingen?</h2><p>Områdene settes tilbake til forslaget appen laget: hele hovedlinja som ett område, uten splitter og uten utelatte locations. Splittene, områdene og flyttingene du har gjort nå, blir borte. Massegruppene beholdes.</p><p>Vil du kunne hente fram oppsettet du har nå senere, kan du lagre det som en fil først.</p><div class="rpresb"><button type="button" class="btn" id="rpres-save">Lagre oppsettet først</button><span class="grow"></span><button type="button" class="btn" id="rpres-no">Avbryt</button><button type="button" class="btn primary" id="rpres-go">Tilbakestill</button></div>`;
  $('#rpres-save').onclick=()=>{repExport(r);$('#rpres-save').textContent='Lagret ✓'};$('#rpres-no').onclick=()=>d.close();
  $('#rpres-go').onclick=()=>{r.parts={v:2,splits:[],order:[],ids:[1],free:[],nm:{},nid:2,exclude:[],extra:[]};r.areas=[];delete r._parts;delete r._areas;rpLooseAll=false;d.close();repChanged(true);repNote('Oppdelingen er tilbakestilt')};
  d.showModal();$('#rpres-no').focus()}
function rpMove(r,n,i){const P=r.parts;i=repLast?.X?.areas?.[i]?.aid??i;P.exclude=(P.exclude||[]).filter(x=>x!==n);P.extra=(P.extra||[]).filter(x=>x.loc!==n).concat([{loc:n,area:i}]);repChanged(true)}
