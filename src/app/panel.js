/* ---------- properties panel ---------- */
const aside=$('#props'),pbody=$('#pbody'),tprop=$('#tprop');
const store={get:k=>{try{return localStorage.getItem(k)}catch{return null}},set:(k,v)=>{try{localStorage.setItem(k,v)}catch{}}};
const pw=+store.get('dv-pw');if(pw>200)document.documentElement.style.setProperty('--pw',pw+'px');
function setPanel(open){aside.hidden=!open;tprop.classList.toggle('on',open);tprop.setAttribute('aria-pressed',open);store.set('dv-panel',open?'1':'0')}
setPanel(store.get('dv-panel')==='1');
tprop.onclick=()=>setPanel(aside.hidden);$('#pclose').onclick=()=>setPanel(false);
const fmtV=v=>{if(v==null||v==='')return '';if(typeof v!=='object')return String(v);
  if('rich' in v)return richText(v.rich);
  if('m' in v)return v.m.toLocaleString('nb-NO',{minimumFractionDigits:2,maximumFractionDigits:2})+'\u00a0m';
  if('d' in v)return v.d==null?'':fmtD(v.d);
  if('q' in v)return v.q.toLocaleString('nb-NO',{minimumFractionDigits:2,maximumFractionDigits:2})+'\u00a0'+v.u;
  if('days' in v)return v.days.toLocaleString('nb-NO',{minimumFractionDigits:2,maximumFractionDigits:2})+'\u00a0days';return ''};
const isMac=/Mac|iPhone|iPad/.test(navigator.platform||navigator.userAgent);
function tipsHtml(){const C=isMac?'Cmd':'Ctrl',k=t=>`<kbd>${t}</kbd>`,g=(h,rows)=>`<h3>${h}</h3><dl>${rows.map(([a,b])=>`<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl>`;
  return '<div class="ptips"><p>Klikk på en aktivitet for å se egenskapene.</p>'+
   g('Velge',[[k('Klikk'),'Vis egenskaper'],[k(C)+' + '+k('Klikk'),'Velg flere og summer mengdene'],[k('Dobbeltklikk'),'Detaljer: mengder, hauls, ressurser m.m.'],[k('Høyreklikk'),'Vis i kart, egenskaper, detaljer, speilvend location'],[k('Esc'),'Fjern valget']])+
   g('Time-location',[[k('Hjul'),'Zoom'],[k('Shift')+' + '+k('Hjul'),'Zoom tid'],[k('Alt')+' + '+k('Hjul'),'Zoom profil'],[k('Dra'),'Panorer'],[k('Shift')+' + '+k('Dra'),'Zoom til rute']])+g('Gantt',[[k('Hjul')+' i diagrammet','Zoom tid'],[k('Hjul')+' i tabellen','Rull']])+
   g('Kart og kartpanel',[[k(C)+' + '+k('Hjul'),'Roter kartet'],[k('Klikk')+' kompass','Nord opp'],[k('Dobbeltklikk'),'Tilpass kartet'],[k('Dra')+' i kanten','Endre høyden på kartpanelet']])+'</div>'}
function cellTxt(c){if(c&&typeof c==='object'){if('n' in c)return nb(c.n,c.d);if('t' in c)return fmtD(c.t)}return c==null?'':String(c)}
const isNum=c=>c&&typeof c==='object'&&'n' in c;
function dTable(cols,rows,foot,empty){if(!rows.length)return `<p class="de">${esc(empty||'Ingen data.')}</p>`;
  const keep=cols.map((_,i)=>i===0||rows.some(r=>cellTxt(r[i])!=='')||foot&&cellTxt(foot[i])!=='');cols=cols.filter((_,i)=>keep[i]);rows=rows.map(r=>Object.assign(r.filter((_,i)=>keep[i]),{lvl:r.lvl,key:r.key,kids:r.kids}));if(foot)foot=foot.filter((_,i)=>keep[i]);
  const right=cols.map((_,i)=>rows.some(r=>isNum(r[i])));
  return '<table><thead><tr>'+cols.map(([h,u],i)=>`<th${right[i]?' class="r"':''}>${esc(h)}${u?` <span class="u">[${esc(u)}]</span>`:''}</th>`).join('')+'</tr></thead><tbody>'+
    rows.map(r=>'<tr'+(r.lvl!=null?` class="lv${r.lvl}"`:'')+'>'+r.map((c,i)=>i===0&&r.lvl!=null?`<td style="padding-left:${10+r.lvl*20}px">${r.kids?`<button class="tg" data-k="${esc(r.key)}" aria-expanded="${DET.open.has(r.key)}" aria-label="${DET.open.has(r.key)?'Lukk':'Åpne'}">${DET.open.has(r.key)?'▾':'▸'}</button>`:'<span class="tgs"></span>'}${esc(cellTxt(c))}</td>`:`<td${right[i]?' class="r"':''}>${esc(cellTxt(c))}</td>`).join('')+'</tr>').join('')+'</tbody>'+
    (foot?'<tfoot><tr>'+foot.map((c,i)=>`<td${right[i]?' class="r"':''}>${esc(cellTxt(c))}</td>`).join('')+'</tr></tfoot>':'')+'</table>'}
function visRows(T){if(!T.tree)return T.rows;const op=DET.open,out=[];let o0=false,o1=false;
  for(const r of T.rows){if(r.lvl===0){o0=op.has(r.key);out.push(r)}else if(r.lvl===1){o1=op.has(r.key);if(o0)out.push(r)}else if(o0&&o1)out.push(r)}return out}
let DET=null,detTab=localStorage.getItem('dv-dtab')||'q';
function hView(T){if(!T.views)return;$('#dhdir').options[0].textContent=T.kind==='cut'?'Auto (cut: Source → Destination)':'Auto (fill: Destination → Source)';const m=$('#dhdir').value,k=m==='auto'?T.auto:m;Object.assign(T,T.views[k])}
function detRender(){const T=DET.tabs.find(x=>x.id===detTab)||DET.tabs[0];detTab=T.id;hView(T);$('#dhdir').hidden=!(T.views&&T.rows.length);
  $('#dtabs').innerHTML=DET.tabs.map(x=>{const n=x.rows?x.rows.length:x.parts?null:null;return `<button role="tab" data-t="${x.id}" aria-selected="${x.id===T.id}">${esc(x.label)}${x.rows&&x.cols?`<small>${x.count??n}</small>`:''}</button>`}).join('');
  let h='';if(T.kv)h+='<dl>'+T.kv.map(([k,v])=>`<dt>${esc(k)}</dt><dd>${esc(cellTxt(v))}</dd>`).join('')+'</dl>';
  if(T.parts)h+=T.parts.map(p=>`<div class="dpart"><h4>${esc(p.title)}</h4>${dTable(p.cols,p.rows,null,p.empty)}</div>`).join('');
  if(T.cols)h+=dTable(T.cols,visRows(T),T.foot,T.empty);else if(T.rows&&!T.rows.length&&T.empty)h+=`<p class="de">${esc(T.empty)}</p>`;
  if('text' in T)h+=T.html?`<div class="dt rich">${T.html}</div>`:T.text?`<p class="dt">${esc(T.text)}</p>`:`<p class="de">${esc(T.empty)}</p>`;
  $('#dbody').innerHTML=h;$('#dbody').scrollTop=0;$('#dcopy').hidden=!(T.cols&&T.rows.length);$('#dexp').hidden=$('#dcol').hidden=!(T.tree&&T.rows.length);$('#dcopy span').textContent='Kopier tabell'}
// tab-separated, headers with units, numbers without thousand separators and with the locale's decimal comma, so Excel splits into columns
function detTSV(T){const keep=T.cols.map((_,i)=>i===0||T.rows.some(r=>cellTxt(r[i])!==''));const num=c=>(Math.round(c.n*1e6)/1e6).toLocaleString('nb-NO',{useGrouping:false,maximumFractionDigits:6}).replace(/\u2212/g,'-');
  const cell=c=>isNum(c)?num(c):cellTxt(c).replace(/[\t\n]+/g,' ');
  return [T.cols.filter((_,i)=>keep[i]).map(([h,u])=>u?`${h} [${u}]`:h).join('\t'),...visRows(T).map(r=>r.filter((_,i)=>keep[i]).map((c,i)=>(i===0&&r.lvl?'    '.repeat(r.lvl):'')+cell(c)).join('\t')),...(T.foot?[T.foot.filter((_,i)=>keep[i]).map(cell).join('\t')]:[])].join('\r\n')}
async function copyText(t){try{await navigator.clipboard.writeText(t);return true}catch{const ta=document.createElement('textarea');ta.value=t;ta.style.cssText='position:fixed;opacity:0';$('#ddlg').append(ta);ta.select();let ok=false;try{ok=document.execCommand('copy')}catch{}ta.remove();return ok}}
$('#dcopy').onclick=async()=>{const T=DET.tabs.find(x=>x.id===detTab);if(!T?.cols)return;const ok=await copyText(detTSV(T));$('#dcopy span').textContent=ok?`Kopiert ${visRows(T).length} rader`:'Kunne ikke kopiere';setTimeout(()=>{$('#dcopy span').textContent='Kopier tabell'},2500)};
function openDetails(a){if(!TP||!a)return;const multi=selSet.size>1&&selSet.has(a.id);const d=multi?tpDetailsMulti(TP.A,[...selSet.keys()]):tpDetails(TP.A,a.id);if(!d)return;DET=d;if(multi)detTab='h';else try{detTab=localStorage.getItem('dv-dtab')||detTab}catch{}d.open=new Set(d.tabs.flatMap(x=>x.views?Object.values(x.views).flatMap(v=>v.rows.filter(r=>r.lvl===0).map(r=>r.key)):x.tree?x.rows.filter(r=>r.lvl===0).map(r=>r.key):[]));if(!multi)select(a,false);$('#dtitle').textContent=d.title;$('#dsub').textContent=d.sub;detRender();const g=$('#ddlg');if(!g.open)g.showModal();g.querySelector('[aria-selected=true]')?.focus()}
$('#dbody').addEventListener('click',e=>{const b=e.target.closest('.tg');if(!b)return;const k=b.dataset.k;DET.open.has(k)?DET.open.delete(k):DET.open.add(k);const y=$('#dbody').scrollTop;detRender();$('#dbody').scrollTop=y;$(`#dbody .tg[data-k="${CSS.escape(k)}"]`)?.focus()});
{const h=$('#dhdir');try{h.value=localStorage.getItem('dv-hdir')||'auto'}catch{}h.onchange=()=>{try{localStorage.setItem('dv-hdir',h.value)}catch{}detRender()}}
$('#dexp').onclick=()=>{const T=DET.tabs.find(x=>x.id===detTab);T.rows.forEach(r=>{if(r.kids)DET.open.add(r.key)});detRender()};
$('#dcol').onclick=()=>{const T=DET.tabs.find(x=>x.id===detTab);T.rows.forEach(r=>DET.open.delete(r.key));detRender()};
$('#dtabs').addEventListener('click',e=>{const b=e.target.closest('[data-t]');if(!b)return;detTab=b.dataset.t;try{if(!DET.multi)localStorage.setItem('dv-dtab',detTab)}catch{}detRender();$('#dtabs [aria-selected=true]').focus()});
$('#dtabs').addEventListener('keydown',e=>{if(e.key!=='ArrowRight'&&e.key!=='ArrowLeft')return;const i=DET.tabs.findIndex(x=>x.id===detTab),n=DET.tabs.length;detTab=DET.tabs[(i+(e.key==='ArrowRight'?1:n-1))%n].id;detRender();$('#dtabs [aria-selected=true]').focus();e.preventDefault()});
window.__det={tsv:()=>detTSV(DET.tabs.find(x=>x.id===detTab)),open:openDetails,sel:(a,add)=>select(a,add),n:()=>selSet.size,cm:(a)=>openCm(a,300,300),find:n=>P.activities.find(x=>x.name===n),any:()=>{const H=new Set([...TP.A.by.values()].filter(o=>o._cls==='domain__Haul').map(o=>o.parent));return P.activities.find(x=>H.has(x.id))}};$('#dclose').onclick=()=>$('#ddlg').close();$('#ddlg').addEventListener('click',e=>{if(e.target.id==='ddlg')e.target.close()});
function showProps(){
  if(!sel){pbody.innerHTML=tipsHtml();return}
  let groups=sel.props;
  if(!groups){let c0,c1,t0,t1;if(sel.kind==='block'){[c0,c1]=sel.ch;[t0,t1]=sel.t}else{const cs=sel.pts.map(p=>p[0]),ts=sel.pts.map(p=>p[1]);c0=Math.min(...cs);c1=Math.max(...cs);t0=Math.min(...ts);t1=Math.max(...ts)}
    groups=[['General',[['ID',sel.id],['Name',sel.name]]],['Location',[['Start station',{m:c0}],['End station',{m:c1}]]],['Schedule',[['Start',{d:t0}],['Finish',{d:t1}],['Predecessors',P.deps.filter(d=>d.to===sel.id).map(d=>P.byId.get(d.from)?.name).filter(Boolean).join(', ')]]]]}
  const shut=pShut();const sub=sel.info?.loc||'';const multi=selSet.size>1?`<div class="pmulti">${selSet.size} oppgaver valgt`+((m=>m?` · sum ${esc(m)}`:'')(selSum()))+`. Viser egenskaper for den sist valgte.</div>`:'';
  pbody.innerHTML=`<div class="pt"><div class="pn">${esc(sel.name||'')}</div>${sub?`<div class="psub">${esc(sub)}</div>`:''}${multi}</div>`+
    groups.map(([g,rows])=>`<details class="pg" data-g="${esc(g)}"${shut.includes(g)?'':' open'}><summary><svg class="ic" viewBox="0 0 20 20" aria-hidden="true"><path d="m7.5 5 5 5-5 5"/></svg>${esc(g)}</summary><dl>`+
      rows.map(([k,v])=>{const t=fmtV(v);return `<dt title="${esc(k)}">${esc(k)}</dt><dd${t===''?' class="nil"':v?.rich?' class="rich"':''}>${t===''?'–':v?.rich?richHtml(v.rich):esc(t)}</dd>`}).join('')+'</dl></details>').join('');
  pbody.querySelectorAll('details').forEach(d=>d.addEventListener('toggle',()=>{const g=d.dataset.g;let a=pShut().filter(x=>x!==g);if(!d.open)a.push(g);store.set('dv-pshut',JSON.stringify(a));foldBtn()}));
  foldBtn();
}
function pShut(){try{return JSON.parse(store.get('dv-pshut')||'[]')}catch{return []}}
function foldBtn(){const b=$('#pfold'),ds=[...pbody.querySelectorAll('details')];b.hidden=!ds.length;const any=ds.some(d=>d.open);b.dataset.open=any?'1':'';const l=any?'Lukk alle grupper':'Åpne alle grupper';b.title=l;b.setAttribute('aria-label',l);b.querySelector('path').setAttribute('d',any?'m6 4 4 4 4-4M6 16l4-4 4 4':'m6 8 4-4 4 4M6 12l4 4 4-4')}
$('#pfold').onclick=()=>{const ds=[...pbody.querySelectorAll('details')];const open=!ds.some(d=>d.open);ds.forEach(d=>d.open=open)};
const selSet=new Map();
function qtyOf(a){for(const [,rows] of a.props||[])for(const [n,v] of rows)if(n==='Quantity'&&v&&v.q)return v;if(a.info&&a.info.qty>0)return {q:a.info.qty,u:''};const n=parseFloat(String(a.qty||'').replace(/\s/g,'').replace(',','.'));return isFinite(n)?{q:n,u:String(a.qty).replace(/^[\d\s.,-]+/,'')}:null}
function selSum(){const by=new Map();selSet.forEach(a=>{const q=qtyOf(a);if(q){const u=q.u||'';by.set(u,(by.get(u)||0)+q.q)}});return [...by].map(([u,v])=>nb(v)+(u?' '+u:'')).join(' · ')}
function select(a,add){
  if(add&&a&&!a._loc){if(selSet.has(a.id)){selSet.delete(a.id);sel=[...selSet.values()].at(-1)||null}else{selSet.set(a.id,a);sel=a}}
  else{selSet.clear();if(a&&!a._loc)selSet.set(a.id,a);sel=a}
  if(sel&&aside.hidden)setPanel(true);showProps();
  const el=$('#selsum');if(selSet.size>1){const sm=selSum();el.innerHTML=`<b>Antall: ${selSet.size}</b>`+(sm?` · Sum: ${esc(sm)}`:'');el.hidden=false}else el.hidden=true;
  draw();if(pipActive()&&!pipNoFocus)pipFocus(false);if(mode==='map'||pipActive())mdraw();if(mode==='gantt')gdraw()}
{let drag=null;const g=$('#grip');
 g.addEventListener('pointerdown',e=>{drag={x:e.clientX,w:aside.getBoundingClientRect().width};g.setPointerCapture(e.pointerId)});
 g.addEventListener('pointermove',e=>{if(!drag)return;const w=Math.max(220,Math.min(innerWidth*.85,drag.w+drag.x-e.clientX));document.documentElement.style.setProperty('--pw',w+'px')});
 g.addEventListener('pointerup',()=>{if(drag){store.set('dv-pw',Math.round(aside.getBoundingClientRect().width));drag=null}});}
addEventListener('keydown',e=>{if(e.key==='Escape'&&sel&&!document.querySelector('dialog[open]'))select(null)});

