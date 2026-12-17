/* ---------- user filters («Egne filtre»): built in the dialog, stored in localStorage (dv-ufilters) and in .planoppsett.json; values by name ---------- */
let UF=(()=>{try{const a=JSON.parse(store.get('dv-ufilters')||'[]');return Array.isArray(a)?a:[]}catch{return []}})();globalThis.TP_UF=UF;
const saveUF=()=>{globalThis.TP_UF=UF;store.set('dv-ufilters',JSON.stringify(UF))};
function fillFilters(){if(!TP||!TP.F)return;const cur=fsel.value,o=f=>`<option value="${esc(f.id)}">${esc(f.name)}</option>`;
  fsel.innerHTML='<option value="">(Ingen filter)</option>'+(UF.some(ufMine)?`<optgroup label="Mine filtre">${UF.filter(ufMine).map(f=>o({id:f.id,name:f.name||'Uten navn'})).join('')}</optgroup>`:'')+(TP.F.list.length?`<optgroup label="Fra fila">${TP.F.list.map(o).join('')}</optgroup>`:'');
  const ok=v=>!v||[...fsel.options].some(x=>x.value===v);if(TP.fl){if(!ok(TP.fl.tl))TP.fl.tl='';if(!ok(TP.fl.gantt))TP.fl.gantt=''}fsel.value=ok(cur)?cur:''}
const UFD={task:['Aktivitet','set'],uf:['Eget filter','set'],name:['Navn','text'],material:['Materiale','set'],location:['Location','set'],parent:['Ligger under','set'],usage:['Mass usage','set'],file:['Filter fra fila','set'],start:['Start','date'],finish:['Slutt','date'],period:['Pågår i perioden','date'],qty:['Mengde','num']};
const UFO={text:[['contains','inneholder'],['notcontains','inneholder ikke'],['starts','starter med'],['equals','er lik']],set:[['in','er en av'],['notin','er ingen av']],
  date:[['after','fra og med'],['before','før'],['between','mellom']],period:[['between','overlapper']],num:[['gt','større enn'],['lt','mindre enn'],['between','mellom']],file:[['in','oppfyller ett av'],['notin','oppfyller ingen av']]};
const ufOps=f=>UFO[f==='period'?'period':f==='file'||f==='uf'?'file':UFD[f][1]];
// filters made for one project (e.g. «Skjult i visning» from Skjematisk) are only offered in that project
const ufMine=f=>!f.proj||!TP||f.proj===((typeof projName==='function'&&projName())||TP.file||'');
let ufCur=null,ufCat=null,ufT=0;
const ufGet=()=>UF.find(f=>f.id===ufCur);
function ufNew(base){const n=base?{...JSON.parse(JSON.stringify(base)),id:'u:'+Date.now().toString(36)+Math.random().toString(36).slice(2,6)}:{id:'u:'+Date.now().toString(36)+Math.random().toString(36).slice(2,6),match:'all',rules:[{field:'name',op:'contains',value:''}]};
  const names=new Set(UF.map(f=>f.name));let nm=base?(base.name||'Filter')+' (kopi)':'Nytt filter',i=2;const stem=nm;while(names.has(nm))nm=stem+' '+i++;n.name=nm;UF.push(n);saveUF();return n}
function ufList(){const L=$('#uflist'),act=fsel.value;L.innerHTML=UF.filter(ufMine).map(f=>{const n=(f.rules||[]).filter(tpUFActive).length;return `<li><button type="button" data-id="${esc(f.id)}" aria-current="${f.id===ufCur}" class="${f.id===act?'act':''}"><span>${esc(f.name||'Uten navn')}</span><small>${n?n+' regel'+(n===1?'':'er'):'Ingen regler ennå'}</small></button></li>`}).join('')}
function ufValue(r,box){const ty=UFD[r.field][1],c=ufCat||{};box.innerHTML='';
  const set=v=>{r.value=v;ufChanged()};
  if(ty==='set'&&r.field==='usage'){const v=Array.isArray(r.value)?r.value:[];c.usage.forEach(u=>{const l=document.createElement('label');l.className='ufck';l.innerHTML=`<input type="checkbox" ${v.includes(u)?'checked':''}> ${u}`;l.firstChild.onchange=e=>{const a=new Set(Array.isArray(r.value)?r.value:[]);e.target.checked?a.add(u):a.delete(u);set([...a])};box.append(l)});return}
  if(ty==='set'){const v=Array.isArray(r.value)?r.value:[],opts=c[r.field]||[],have=new Set(opts);
    v.forEach(n=>{const ch=document.createElement('span');ch.className='chip'+(have.has(n)?'':' miss');ch.title=have.has(n)?n:n+' – finnes ikke i denne planen';ch.innerHTML=`<span>${esc(n)}</span><button type="button" aria-label="Fjern ${esc(n)}"><svg class="ic" viewBox="0 0 20 20" aria-hidden="true"><path d="m5 5 10 10M15 5 5 15"/></svg></button>`;ch.querySelector('button').onclick=()=>{set(v.filter(x=>x!==n));ufRules();box.closest('.ufr')?.querySelector('.ufv input')?.focus()};box.append(ch)});
    const dl='ufdl-r'+Math.random().toString(36).slice(2,8),list=document.createElement('datalist');list.id=dl;const left=opts.filter(o=>!v.includes(o));list.innerHTML=left.map(n=>`<option value="${esc(n)}">`).join('');box.append(list);const inp=document.createElement('input');inp.setAttribute('list',dl);if(!left.length&&opts.length)inp.placeholder='Alle er valgt';if(!inp.placeholder)inp.placeholder=v.length?'Legg til flere …':'Skriv for å søke …';inp.setAttribute('aria-label',UFD[r.field][0]);
    const add=()=>{const x=inp.value.trim();if(!x)return;const hit=opts.find(o=>o===x)||opts.find(o=>o.toLowerCase()===x.toLowerCase());if(!hit){inp.setCustomValidity('Velg et navn fra lista');inp.reportValidity();return}
      if(!v.includes(hit))set([...v,hit]);ufRules();const again=[...$('#ufrules').children][(ufGet().rules||[]).indexOf(r)]?.querySelector('.ufv input');again?.focus()};
    inp.addEventListener('input',()=>{inp.setCustomValidity('');if(opts.includes(inp.value))add()});inp.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();add()}if(e.key==='Backspace'&&!inp.value&&v.length){set(v.slice(0,-1));ufRules();[...$('#ufrules').children][(ufGet().rules||[]).indexOf(r)]?.querySelector('.ufv input')?.focus()}});
    box.append(inp);return}
  const two=r.op==='between',mk=(i,type)=>{const e=document.createElement('input');e.type=type;if(type==='text')e.inputMode='decimal';const a=Array.isArray(r.value)?r.value:[r.value];e.value=a[i]??'';e.oninput=()=>{const b=Array.isArray(r.value)?[...r.value]:[r.value??''];b[i]=e.value;set(two?b.slice(0,2):b[0])};return e};
  if(ty==='text'){const e=document.createElement('input');e.value=r.value??'';e.placeholder='Tekst i aktivitetsnavnet';e.setAttribute('aria-label','Tekst');e.oninput=()=>set(e.value);box.append(e);return}
  const type=ty==='date'?'date':'text';const a=mk(0,type);a.setAttribute('aria-label',two?'Fra':'Verdi');if(ty==='num')a.placeholder=two?'fra':'mengde';box.append(a);
  if(two){const t=document.createElement('span');t.className='to';t.textContent=ty==='date'?'til og med':'og';const b=mk(1,type);b.setAttribute('aria-label','Til');if(ty==='num')b.placeholder='til';box.append(t,b)}}
function ufRules(){const f=ufGet(),box=$('#ufrules');box.innerHTML='';if(!f)return;
  f.rules.forEach((r,i)=>{const row=document.createElement('div');row.className='ufr';
    const fs=document.createElement('select');fs.setAttribute('aria-label','Egenskap');fs.innerHTML=Object.entries(UFD).filter(([k])=>k!=='file'&&k!=='uf'&&k!=='task'||k==='file'&&(ufCat?.file||[]).length||k==='uf'&&UF.some(x=>x!==f&&ufMine(x))||k==='task'&&(r.field==='task'||f.excl)).map(([k,[l]])=>`<option value="${k}" ${k===r.field?'selected':''}>${l}</option>`).join('');
    const os=document.createElement('select');os.setAttribute('aria-label','Betingelse');os.innerHTML=ufOps(r.field).map(([k,l])=>`<option value="${k}" ${k===r.op?'selected':''}>${l}</option>`).join('');
    const vb=document.createElement('div');vb.className='ufv';
    const rm=document.createElement('button');rm.type='button';rm.className='btn ib';rm.setAttribute('aria-label','Fjern regel');rm.title='Fjern regel';rm.innerHTML='<svg class="ic" viewBox="0 0 20 20" aria-hidden="true"><path d="M4.5 6h11M8 6V4.5h4V6M6 6l.7 9.5h6.6L14 6"/></svg>';
    fs.onchange=()=>{const was=UFD[r.field][1];r.field=fs.value;r.op=ufOps(r.field)[0][0];if(UFD[r.field][1]!==was||was==='set')r.value=UFD[r.field][1]==='set'?[]:'';ufChanged();ufRules();box.children[i]?.querySelector('.ufv input')?.focus()};
    os.onchange=()=>{r.op=os.value;if(r.op!=='between'&&Array.isArray(r.value)&&UFD[r.field][1]!=='set')r.value=r.value[0]??'';ufChanged();ufValue(r,vb)};
    rm.onclick=()=>{f.rules.splice(i,1);ufChanged();ufRules();(box.children[Math.min(i,box.children.length-1)]?.querySelector('select')||$('#ufadd')).focus()};
    row.append(fs,os,vb,rm);box.append(row);ufValue(r,vb)})}
function ufResult(){const f=ufGet(),el=$('#ufres');if(!f||!TP){el.innerHTML='';return}
  try{const A=TP.A,get=id=>A.by.get(id),fn=tpUserFilterFn(A,f).fn,leaf=[...A.by.values()].filter(t=>t._cls==='domain__Task'&&!(t.children||[]).some(c=>get(c)?._cls==='domain__Task')&&(t.intervals||[]).length);
    const hit=leaf.filter(fn),n=(f.rules||[]).filter(tpUFActive).length;
    el.innerHTML=`<div><b>${hit.length.toLocaleString('nb-NO')}</b> av ${leaf.length.toLocaleString('nb-NO')} aktiviteter passer${n?'':' (ingen regler med verdi ennå)'}</div>`+(hit.length&&n?`<div class="ex">${hit.slice(0,6).map(t=>esc(tpTaskName(t,get))).join(' · ')}${hit.length>6?' …':''}</div>`:'')}
  catch(e){el.textContent='Kunne ikke teste filteret: '+e.message}}
function ufChanged(){saveUF();ufList();clearTimeout(ufT);ufT=setTimeout(ufResult,120)}
function ufShow(id){ufCur=id;const f=ufGet(),has=!!f;$('#ufed').hidden=!has;$('#ufempty').hidden=has;$('#ufdel').disabled=$('#ufdup').disabled=$('#ufuse').disabled=!has;ufDisarm();ufList();
  if(!has){$('#ufres').innerHTML='';return}
  $('#ufname').value=f.name||'';document.querySelectorAll('#ufdlg [data-m]').forEach(b=>{const on=b.dataset.m===(f.match||'all');b.setAttribute('aria-pressed',on);b.classList.toggle('on',on)});ufRules();ufResult()}
function ufOpen(pick){if(!TP)return;ufCat=tpUFCatalog(TP.A);
  const d=$('#ufdlg');let id=typeof pick==='string'?pick:fsel.value.startsWith('u:')?fsel.value:UF.find(ufMine)?.id;if(!id){id=ufNew().id}ufShow(id);if(!d.open)d.showModal();
  const nm=$('#ufname');if(nm.value.startsWith('Nytt filter')){nm.focus();nm.select()}else $('#uflist [aria-current=true]')?.focus()}
function ufApply(id){fsel.value=id;fsel.dispatchEvent(new Event('change'))}
function ufDisarm(){const b=$('#ufdel');b.classList.remove('armed');b.textContent='Slett filter'}
$('#fedit').onclick=ufOpen;
$('#uflist').addEventListener('click',e=>{const b=e.target.closest('[data-id]');if(b){ufShow(b.dataset.id);b.focus()}});
$('#ufnew').onclick=()=>{const f=ufNew();ufShow(f.id);$('#ufname').focus();$('#ufname').select()};
$('#ufdup').onclick=()=>{const f=ufGet();if(!f)return;const n=ufNew(f);ufShow(n.id);$('#ufname').focus();$('#ufname').select()};
$('#ufname').oninput=e=>{const f=ufGet();if(!f)return;f.name=e.target.value;saveUF();ufList();fillFilters()};
document.querySelectorAll('#ufdlg [data-m]').forEach(b=>b.onclick=()=>{const f=ufGet();if(!f)return;f.match=b.dataset.m;ufShow(f.id)});
$('#ufadd').onclick=()=>{const f=ufGet();if(!f)return;const last=f.rules[f.rules.length-1];f.rules.push({field:last&&last.field!=='name'?last.field:'material',op:'in',value:[]});if(UFD[f.rules.at(-1).field][1]!=='set')f.rules.at(-1).op=ufOps(f.rules.at(-1).field)[0][0],f.rules.at(-1).value='';ufChanged();ufRules();[...$('#ufrules').children].at(-1)?.querySelector('.ufv input,.ufv select')?.focus()};
$('#ufdel').onclick=()=>{const b=$('#ufdel'),f=ufGet();if(!f)return;if(!b.classList.contains('armed')){b.classList.add('armed');b.textContent=`Slett «${f.name||'Uten navn'}»?`;setTimeout(ufDisarm,4000);return}
  const i=UF.indexOf(f);UF.splice(i,1);saveUF();const wasActive=fsel.value===f.id;fillFilters();if(wasActive)fsel.dispatchEvent(new Event('change'));ufShow(UF[Math.min(i,UF.length-1)]?.id||null);if(!UF.length)$('#ufnew').focus()};
const ufClose=()=>{$('#ufdlg').close()};
$('#ufclose').onclick=ufClose;$('#ufoff').onclick=ufClose;
$('#ufdlg').addEventListener('close',()=>{fillFilters();if(TP&&fsel.value.startsWith('u:'))fsel.dispatchEvent(new Event('change'))});
$('#ufuse').onclick=()=>{const f=ufGet();if(!f)return;fillFilters();$('#ufdlg').close();ufApply(f.id)};
$('#ufdlg').addEventListener('click',e=>{if(e.target.id==='ufdlg')ufClose()});
const ufMsg=t=>{$('#msg').textContent=t;const n=$('#ufnote');n.textContent=t;clearTimeout(n._t);n._t=setTimeout(()=>n.textContent='',6000)};
function ufImport(o,src){const arr=Array.isArray(o?.filters)?o.filters:Array.isArray(o?.userFilters)?o.userFilters:null;if(!arr)throw new Error('Fila inneholder ingen filtre');let n=0;
  arr.forEach(f=>{if(!f||typeof f.id!=='string'||!f.id.startsWith('u:')||!Array.isArray(f.rules))return;const i=UF.findIndex(x=>x.id===f.id);if(i>=0)UF[i]=f;else UF.push(f);n++});
  saveUF();fillFilters();if($('#ufdlg').open)ufShow(ufCur&&ufGet()?ufCur:UF[0]?.id||null);ufMsg(`${n} eget filter${n===1?'':'e'} hentet${src?' fra '+src:''}`);return n}
$('#ufexp').onclick=async()=>{if(!UF.length){ufMsg('Ingen egne filtre å eksportere');return}
  const pn=(typeof projName==='function'&&projName())||'',name=(pn&&!/^unnamed project$/i.test(pn)?pn+' - ':'')+'egne-filtre'.replace(/[\\/:*?"<>|]+/g,'_').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[æÆ]/g,'ae').replace(/[øØ]/g,'o').replace(/[åÅ]/g,'a')+'.json';
  const blob=new Blob([JSON.stringify({type:'planviewer-filtre',version:1,saved:new Date().toISOString(),filters:UF},null,1)],{type:'application/json'});
  try{if(window.showSaveFilePicker&&!window.claude){const h=await showSaveFilePicker({suggestedName:name,id:'dv-plans',types:[{description:'Filtre',accept:{'application/json':['.json']}}]});const w=await h.createWritable();await w.write(blob);await w.close()}
    else{const dl=await getDownloads();await dl.save({filename:name,data:blob})}ufMsg('Lagret '+name)}
  catch(e){if(e?.name!=='AbortError')ufMsg(e?.code==='declined'?'Lagring avbrutt.':'Kunne ikke lagre: '+(e?.message||e))}};
$('#ufimp').onclick=()=>$('#uffile').click();
$('#uffile').addEventListener('change',async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;try{ufImport(JSON.parse(await f.text()),f.name)}catch(err){ufMsg('Kunne ikke hente filtre: '+err.message)}});
lsel.addEventListener('change',()=>{try{showLayout(lsel.value)}catch(err){$('#msg').textContent='Kunne ikke vise visningen: '+err.message}});
