/* ---------- right-click menu: show an activity in the map ---------- */
let cmA=null;const cmenu=$('#cmenu');
function closeCm(){cmenu.hidden=true;cmA=null;gCm=null}
function geoOf(a){if(!a||!TP)return null;if(!MAP)mapBuild();if(!MAP)return null;const m=MAP.acts.find(x=>x.id===a.id);const l=m&&MAP.locById.get(m.loc);if(!l||l.cl.length<2)return null;
  const i=m.info;const pts=clSub(l.cl,Math.min(i.s0,i.s1),Math.max(i.s0,i.s1));return {m,pts}}
let cmLoc=null;
function openCm(a,x,y,loc,gx){if(a&&a._loc)a=null;if(!a&&!loc&&!gx){closeCm();return}gCm=gx||null;cmA=a;cmLoc=loc||(TP&&a?.loc)||null;
  const ln=cmLoc&&P.sections.find(s=>s.id===cmLoc)?.name;cmenu.querySelector('.ch').textContent=a?a.name:gCm?gCm.row.name:ln||'Location';
  {const gc1=cmenu.querySelector('[data-a=gcell]'),gr=cmenu.querySelector('[data-a=grow]'),gs=cmenu.querySelector('[data-a=gsel]');gc1.hidden=!gCm?.col;gr.hidden=gs.hidden=!gCm;cmenu.querySelectorAll('[data-a=grng],[data-a=gcol]').forEach(x=>x.hidden=true);cmenu.querySelector('.gsep').hidden=!gCm;
   if(gCm?.col){const v=gCell(gCm.row,gCm.col);gc1.lastChild.textContent=v?`Kopier ${gCm.col.n.toLowerCase()} «${v.length>28?v.slice(0,27)+'…':v}»`:`Kopier ${gCm.col.n.toLowerCase()} (tom)`;gc1.disabled=!v}
   if(gCm){const n=gCm.n;gs.hidden=n<2;gs.lastChild.textContent=`Kopier ${n} valgte rader`;
   const gk=cmenu.querySelector('[data-a=gcol]'),gg=cmenu.querySelector('[data-a=grng]'),rn=gCm.inR?gRangeN():0;gg.hidden=rn<2;gg.lastChild.textContent=`Kopier ${rn} markerte celler`;
   gk.hidden=!(gCm.col&&n>1);if(!gk.hidden)gk.lastChild.textContent=`Kopier ${gCm.col.n.toLowerCase()} for ${n} valgte rader`}}
  const fb=cmenu.querySelector('[data-a=flip]');fb.hidden=!cmLoc||!P.sections.some(s=>s.id===cmLoc)||mode!=='tl';const on=!!cmLoc&&flipSet().has(cmLoc);fb.classList.toggle('on',on);fb.setAttribute('aria-checked',on);
  fb.querySelector('span').textContent=a&&ln?'Speilvend '+ln:'Speilvend profilretning';
  {const db=cmenu.querySelector('[data-a=det]'),n=a&&selSet.size>1&&selSet.has(a.id)?selSet.size:0;db.lastChild.textContent=n?`Detaljer for ${n} valgte …`:'Detaljer …'}
  {const fa=cmenu.querySelector('[data-a=flipall]'),on2=!!TP&&flipSet().has('layout:'+lsel.value);fa.hidden=fb.hidden;fa.classList.toggle('on',on2);fa.setAttribute('aria-checked',on2)}
  cmenu.querySelector('[data-a=props]').hidden=!a;cmenu.querySelector('[data-a=det]').hidden=!a||!TP;
  const g=a?geoOf(a):null,b=cmenu.querySelector('[data-a=map]');b.hidden=!a;b.disabled=!g;cmenu.querySelector('.cn').textContent=!a||g?'':TP?'Aktiviteten har ingen kartgeometri.':'Kartet krever en .drproj-, .tpp- eller .xml-fil.';
  cmenu.hidden=false;const w=cmenu.offsetWidth,h=cmenu.offsetHeight;cmenu.style.left=Math.min(x,innerWidth-w-8)+'px';cmenu.style.top=Math.min(y,innerHeight-h-8)+'px';(gCm?.inR&&gRangeN()>1?cmenu.querySelector('[data-a=grng]'):gCm?.col?cmenu.querySelector('[data-a=gcell]'):a?b.disabled?cmenu.querySelector('[data-a=props]'):b:gCm?cmenu.querySelector('[data-a=grow]'):fb).focus()}
function showInMap(a){const g=geoOf(a);if(!g)return;
  let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity;g.pts.forEach(([x,y])=>{x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y)});
  const i=g.m.info;if(!(mDate>=i.t0&&mDate<=i.t1))mDate=Math.round((i.t0+(i.t1-i.t0)*.6));$('#mdate').value=Math.round(mDate/DAY);
  select(g.m,false);
  setMode('map');const dx=Math.max(x1-x0,60),dy=Math.max(y1-y0,60);mv={cx:(x0+x1)/2,cy:(y0+y1)/2,s:Math.min(200,(MW-120)/(dx*1.5),(MH-180)/(dy*1.5)),r:0};mv.cy-=30/mv.s;mdraw()}
cmenu.addEventListener('click',e=>{const b=e.target.closest('button');if(!b||b.disabled)return;const a=cmA,lc=cmLoc,gx=gCm;closeCm();if(gx&&b.dataset.a?.[0]==='g'&&b.dataset.a!=='gdet'){const k=b.dataset.a;if(k==='grng')gCopy(gRangeTSV(),gx.x,gx.y,gRangeN()+' celler');else if(k==='gcol')gCopy(gVisible().filter(gSelRow).map(r=>gCell(r,gx.col)).join('\n'),gx.x,gx.y,gx.n+' celler');else if(k==='gcell')gCopy(gCell(gx.row,gx.col),gx.x,gx.y,gx.col.n);else if(k==='grow')gCopy(gTSV([gx.row]),gx.x,gx.y,'Raden');else gCopy(gTSV(gVisible().filter(r=>gSelRow(r)),true),gx.x,gx.y,gx.n+' rader');return}if(b.dataset.a==='flip')toggleFlip(lc);else if(b.dataset.a==='flipall')toggleFlip('layout:'+lsel.value);else if(b.dataset.a==='map')showInMap(a);else if(b.dataset.a==='det')openDetails(a);else{select(a,false);setPanel(true)}});
addEventListener('pointerdown',e=>{if(!cmenu.hidden&&!cmenu.contains(e.target))closeCm()},true);
addEventListener('keydown',e=>{if(e.key==='Escape'&&!cmenu.hidden){closeCm();e.stopPropagation()}},true);
addEventListener('blur',closeCm);
cv.addEventListener('contextmenu',e=>{if(!P)return;const r=cv.getBoundingClientRect(),px=e.clientX-r.left,py=e.clientY-r.top;const a=py>M.t?hit(px,py):null;
  let loc=null;if(TP&&px>M.l){const c=iX(px),ss=P.sections.filter(s=>c>=s.from&&c<=s.to);const sc=(py<40&&py>20&&ss.find(s=>s.stacked))||ss.find(s=>!s.stacked);loc=sc?.id||null}
  if(!a&&!loc)return;e.preventDefault();tip.style.display='none';openCm(a,e.clientX,e.clientY,loc)});
gc.addEventListener('contextmenu',e=>{const r=gc.getBoundingClientRect(),px=e.clientX-r.left;const row=gRowAt(e.clientY-r.top);if(!row)return;e.preventDefault();tip.style.display='none';
  let col=null;if(px<gTW()){let x=0;for(const c of gCols()){if(px>=x&&px<x+c.w){col=c;break}x+=c.w}}
  const n=gSelRow(row)?gVisible().filter(gSelRow).length:0;openCm(row.sum?null:gAct(row),e.clientX,e.clientY,null,{row,col,x:e.clientX,y:e.clientY,n,inR:gInRange(row,col)})});

/* ---------- map above the time-location view ---------- */
let mvMap=null,mvPip=null,mvKind='map';
function useView(k){if(k===mvKind)return;if(mvKind==='map')mvMap=mv;else mvPip=mv;mv=k==='map'?mvMap:mvPip;mvKind=k;if(k==='pip')pipFocused=!!mv}
// per-project view setup (flips, main line), keyed by project name so new versions of the plan file inherit it
const projName=()=>[...(TP?.A.by.values()||[])].find(o=>o._cls==='domain__Project')?.name||'';
const pkey=k=>'dv-'+k+':'+(projName()||TP?.file||'');
const pget=k=>store.get(pkey(k))??store.get('dv-'+k+':'+(TP?.file||'')+':'+projName());
function pset(k,v){store.set(pkey(k),v);store.set(pkey('otime'),String(Date.now()))}
const flipKey=()=>pkey('flip');
const mapFlip=()=>!!TP&&pget('mapflip')==='1';
function syncMapFlip(){const b=$('#pipflip'),v=mapFlip();b.setAttribute('aria-pressed',v);b.classList.toggle('on',v)}
function flipSet(){if(!TP)return new Set();if(!TP.flip){let v=[];try{v=JSON.parse(pget('flip')||'[]')}catch{}TP.flip=new Set(Array.isArray(v)?v:[])}return TP.flip}
function syncFlipAll(){const b=$('#tflip');b.disabled=!TP;const f=TP?flipSet():new Set(),ids=new Set((P?.sections||[]).map(s=>s.id));
  const n=[...f].filter(k=>ids.has(k)).length+(f.has('layout:'+lsel.value)?1:0);$('#tflipn').textContent=n?String(n):'';if($('#flmenu').matches(':popover-open'))flRender()}
function flRender(){const box=$('#fllist');if(!TP||!P){box.innerHTML='';return}const f=flipSet();const seen=new Set();
  const secs=P.sections.slice().sort((p,q)=>p.from-q.from).filter(s=>!seen.has(s.id)&&seen.add(s.id));
  const rng=id=>{const ss=P.sections.filter(s=>s.id===id);const lo=Math.min(...ss.map(s=>Math.min(s.s0,s.s1))),hi=Math.max(...ss.map(s=>Math.max(s.s0,s.s1)));return nb(lo,0)+'–'+nb(hi,0)};
  const row=(id,name,meta,cls='')=>`<label class="${cls}"><input type="checkbox" data-id="${esc(id)}"${f.has(id)?' checked':''}><span>${esc(name)}</span><small>${esc(meta)}</small></label>`;
  box.innerHTML=row('layout:'+lsel.value,'Hele layouten','A–B–C blir C–B–A','all')+'<div class="mlsep"></div>'+secs.map(s=>row(s.id,(s.stacked?'↳ ':'')+(s.name||'(uten navn)'),rng(s.id))).join('');
  $('#flreset').disabled=![...f].some(k=>k==='layout:'+lsel.value||seen.has(k))}
$('#fllist').addEventListener('change',e=>{const id=e.target.dataset.id;if(id)toggleFlip(id)});
$('#flreset').onclick=()=>{const f=flipSet(),ids=new Set((P?.sections||[]).map(s=>s.id));[...f].forEach(k=>{if(k==='layout:'+lsel.value||ids.has(k))f.delete(k)});pset('flip',JSON.stringify([...f]));showLayout(lsel.value);if(pipActive())pipFocus(false);mdraw()};
{const m=$('#flmenu');m.addEventListener('beforetoggle',e=>{if(e.newState!=='open')return;flRender();const r=$('#vbtn').getBoundingClientRect();m.style.top=(r.bottom+6)+'px';m.style.left=Math.max(8,r.right-420)+'px'})}
/* ---------- view setup file (.planoppsett.json): flips + main line, matched by id, then by name ---------- */
