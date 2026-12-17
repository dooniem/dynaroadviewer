function setupOut(){const by=TP.A.by,nm=id=>by.get(id)?.name||null;const f=[...flipSet()];
  const main=(()=>{try{return JSON.parse(pget('main')||'null')}catch{return null}})();
  return {type:'planviewer-oppsett',version:1,project:projName()||null,file:TP.file,saved:new Date().toISOString(),
    flip:f.filter(k=>!k.startsWith('layout:')).map(id=>({id,name:nm(id)})),
    flipLayout:f.filter(k=>k.startsWith('layout:')).map(k=>{const id=k.slice(7);return {id,name:id.startsWith('loc:')?'Location: '+(nm(id.slice(4))||''):nm(id)}}),
    mainLine:Array.isArray(main)?main.map(id=>({id,name:nm(id)})):null,mapFlip:mapFlip(),userFilters:UF,reports:RPP(),
    views:vwGet().map(v=>({...v,layName:[...lsel.options].find(x=>x.value===v.lay)?.textContent||null})),
    profile:Object.fromEntries(['ppgeo','ppflip','ppkv','ppktype'].map(k=>{let v=null;try{v=JSON.parse(pget(k)||'null')}catch{}return [k,v]}).filter(([,v])=>v!=null))}}
const isSetup=o=>o&&typeof o==='object'&&o.type==='planviewer-oppsett';
function setupApply(o,src){if(!TP)throw new Error('Åpne planen først, så oppsettet');
  const by=TP.A.by,all=[...by.values()];let miss=0;
  const res=(e,cls)=>{if(!e)return null;const o_=by.get(e.id);if(o_&&o_._cls===cls)return e.id;const n=all.find(x=>x._cls===cls&&e.name&&x.name===e.name);if(n)return n._id;miss++;return null};
  const fl=(o.flip||[]).map(e=>res(e,'domain__Location')).filter(Boolean);
  const ly=(o.flipLayout||[]).map(e=>{if(String(e.id).startsWith('loc:')){const id=res({id:e.id.slice(4),name:(e.name||'').replace(/^Location: /,'')},'domain__Location');return id&&'loc:'+id}return res(e,'presentation__LocationLayout')}).filter(Boolean).map(id=>'layout:'+id);
  TP.flip=new Set([...fl,...ly]);store.set(pkey('flip'),JSON.stringify([...TP.flip]));
  if(Array.isArray(o.mainLine))store.set(pkey('main'),JSON.stringify(o.mainLine.map(e=>res(e,'domain__Location')).filter(Boolean)));
  if(typeof o.mapFlip==='boolean')store.set(pkey('mapflip'),o.mapFlip?'1':'0');syncMapFlip();
  let nUF=0;if(Array.isArray(o.userFilters))o.userFilters.forEach(f=>{if(!f||typeof f.id!=='string'||!f.id.startsWith('u:')||!Array.isArray(f.rules))return;const i=UF.findIndex(x=>x.id===f.id);if(i>=0)UF[i]=f;else UF.push(f);nUF++});if(nUF){saveUF();fillFilters()}
  if(Array.isArray(o.reports))o.reports.forEach(r=>{if(!r||typeof r.id!=='string'||!r.id.startsWith('r:'))return;r.proj=rpProj();const i=RP.findIndex(x=>x.id===r.id);if(i>=0)RP[i]=r;else RP.push(r)});if(Array.isArray(o.reports)){saveRP();if(mode==='rep')repDraw(true)}
  let nV=0;if(Array.isArray(o.views)){const a=vwGet();o.views.forEach(v=>{if(!v||!v.v)return;const lay=[...lsel.options].some(x=>x.value===v.lay)?v.lay:[...lsel.options].find(x=>v.layName&&x.textContent===v.layName)?.value;if(!lay)return;
    const n={id:v.id,name:v.name,lay,v:v.v,t:v.t},i=a.findIndex(x=>x.id===v.id);if(i>=0)a[i]=n;else a.push(n);nV++});vwPut(a)}
  if(o.profile&&typeof o.profile==='object')['ppgeo','ppflip','ppkv','ppktype'].forEach(k=>{if(o.profile[k]!=null)pset(k,JSON.stringify(o.profile[k]))});
  store.set(pkey('otime'),String(Date.parse(o.saved)||Date.now()));
  if(MAP)MAP.main=mainLine(MAP);showLayout(lsel.value);if(pipActive())pipFocus(false);mdraw();
  const n=TP.flip.size;$('#msg').textContent=`Oppsett lastet${src?' fra '+src:''}: ${n} speilvending${n===1?'':'er'}${Array.isArray(o.mainLine)?', hovedlinje':''}${nUF?`, ${nUF} eget filter${nUF===1?'':'e'}`:''}${Array.isArray(o.reports)&&o.reports.length?`, ${o.reports.length} rapportoppsett`:''}${nV?`, ${nV} utsnitt`:''}${o.profile?', masseprofil-innstillinger':''}${miss?` · ${miss} location${miss===1?'':'s'} fantes ikke i planen`:''}`}
$('#osave').onclick=async()=>{if(!TP)return;const o=setupOut();const name=(o.project||TP.file.replace(/\.[^.]+$/,'')).replace(/[\\/:*?"<>|]+/g,'_').replace(/[æÆ]/g,m=>m==='æ'?'ae':'AE').replace(/[øØ]/g,m=>m==='ø'?'o':'O').replace(/[åÅ]/g,m=>m==='å'?'a':'A').replace(/[–—]/g,'-').normalize('NFKD').replace(/[^\x20-\x7e]/g,'')+'.planoppsett.json';
  const blob=new Blob([JSON.stringify(o,null,1)],{type:'application/json'});const note=$('#onote');
  try{if(window.showSaveFilePicker&&!window.claude){const h=await showSaveFilePicker({suggestedName:name,id:'dv-plans',types:[{description:'Planoppsett',accept:{'application/json':['.json']}}]});const w=await h.createWritable();await w.write(blob);await w.close()}
    else{const dl=await getDownloads();await dl.save({filename:name,data:blob})}
    note.textContent='Lagret '+name+'. Legg den i samme mappe som planen, så lastes den automatisk fra Planmappe.'}
  catch(e){if(e?.name!=='AbortError')note.textContent=e?.code==='declined'?'Lagring avbrutt.':'Kunne ikke lagre: '+(e?.message||e)}};
$('#oload').onclick=()=>$('#ofile').click();
$('#ofile').addEventListener('change',async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;try{const o=JSON.parse(await f.text());if(!isSetup(o))throw new Error('Fila er ikke en planoppsett-fil');setupApply(o,f.name);$('#onote').textContent='Lastet '+f.name}catch(err){$('#onote').textContent=err.message}});
function toggleFlip(id){const f=flipSet();f.has(id)?f.delete(id):f.add(id);pset('flip',JSON.stringify([...f]));showLayout(lsel.value);if(pipActive())pipFocus(false);mdraw()}
const mainKey=()=>pkey('main');
// main line: start at the location with most tasks and follow locations whose ends meet and keep the direction
// parallel lanes / twin tubes: a location that runs beside a main-line location with about the same profile numbers is the same road in
// another lane (Magnus: 12000 + 12500), so it joins the main line as a twin instead of being a road of its own
function clProj(cl,x,y){let best=null;for(let i=1;i<cl.length;i++){const ax=cl[i-1][1],ay=cl[i-1][2],dx=cl[i][1]-ax,dy=cl[i][2]-ay,L2=dx*dx+dy*dy;let t=L2?((x-ax)*dx+(y-ay)*dy)/L2:0;t=Math.max(0,Math.min(1,t));const d=Math.hypot(ax+t*dx-x,ay+t*dy-y);if(!best||d<best.d)best={d,s:cl[i-1][0]+t*(cl[i][0]-cl[i-1][0])}}return best}
function twinOf(ref,l){if(!ref||!l||ref===l||l.cl.length<2||ref.cl.length<2)return null;const len=Math.abs(l.s1-l.s0);if(len<50)return null;
  const near=l.cl.map(p=>{const q=clProj(ref.cl,p[1],p[2]);return q&&q.d<=60?[p[0],q.s]:null}).filter(Boolean);if(near.length<Math.max(3,l.cl.length*.6))return null;
  const rs=near.map(q=>q[1]),ov=Math.max(...rs)-Math.min(...rs);if(ov<Math.max(80,len*.5))return null;
  // same station system: lanes of one road share the profile numbering, a service road beside it has its own
  const df=near.map(q=>Math.abs(q[0]-q[1])).sort((a,b)=>a-b);if(df[df.length>>1]>Math.max(100,len*.15))return null;
  near.sort((a,b)=>a[0]-b[0]);for(let i=1;i<near.length;i++)if(near[i][1]<near[i-1][1]-5)return null;return near}
// station on the twin → station on its main-line location (and back); constant offset past the ends
function twMap(map,s,inv){const a=inv?1:0,b=inv?0:1,M=inv?[...map].sort((u,v)=>u[1]-v[1]):map;if(s<=M[0][a])return s-M[0][a]+M[0][b];for(let i=1;i<M.length;i++)if(s<=M[i][a]){const f=(s-M[i-1][a])/((M[i][a]-M[i-1][a])||1);return M[i-1][b]+(M[i][b]-M[i-1][b])*f}return s-M.at(-1)[a]+M.at(-1)[b]}
function mlTwins(m,ml){let x;try{x=new Set(JSON.parse(pget('mainx')||'[]'))}catch{x=new Set()}const tw=new Map(),ids=[];
  ml.ids.forEach(id=>{const l=m.locById.get(id);for(const r of ids){const mp=twinOf(m.locById.get(r),l);if(mp){tw.set(id,{ref:r,map:mp});return}}ids.push(id)});
  m.locs.forEach(l=>{if(l.cl.length<2||ids.includes(l.id)||tw.has(l.id)||x.has(l.id))return;for(const r of ids){const mp=twinOf(m.locById.get(r),l);if(mp){tw.set(l.id,{ref:r,map:mp});break}}});
  ml.ids=ids;ml.tw=tw;return ml}
function mainLine(m){const ml=mlTwins(m,mainLine0(m));if(ml.manual)mlOrder(m,ml);mlTrim(m,ml);return ml}
// manual main line: put the chosen locations in order along the ground (nearest ends), whatever order they were ticked in,
// and turn each one so the line runs on (Magnus: 15000 and 17000 ticked last drew a diagonal back across the map)
function mlOrder(m,ml){const L=ml.ids.map(id=>m.locById.get(id)).filter(l=>l?.cl.length>1);if(L.length<2){ml.rev=new Map(L.map(l=>[l.id,false]));return}
  const E=(l,t)=>{const p=t?l.cl.at(-1):l.cl[0];return [p[1],p[2]]},D=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
  const seed=L.reduce((b,l)=>Math.abs(l.s1-l.s0)>Math.abs(b.s1-b.s0)?l:b),ch=[{l:seed,rev:false}],used=new Set([seed.id]);
  while(used.size<L.length){let best=null;const tl=ch.at(-1),hd=ch[0],T=E(tl.l,!tl.rev),H=E(hd.l,hd.rev);
    L.forEach(l=>{if(used.has(l.id))return;[false,true].forEach(t=>{const q=E(l,t),dt=D(q,T),dh=D(q,H);if(!best||dt<best.d)best={l,d:dt,tail:true,rev:t};if(dh<best.d)best={l,d:dh,tail:false,rev:!t}})});
    used.add(best.l.id);best.tail?ch.push({l:best.l,rev:best.rev}):ch.unshift({l:best.l,rev:best.rev})}
  if(ch.filter(c=>c.rev).length>ch.length/2){ch.reverse();ch.forEach(c=>c.rev=!c.rev)}
  ml.ids=ch.map(c=>c.l.id);ml.rev=new Map(ch.map(c=>[c.l.id,c.rev]))}
// consecutive main-line locations often overlap a little (the next one starts before the last one ends, with the stations running on);
// cut the overlap off the next one so the profile neither doubles nor leaves a gap: rng = id → [s0, s1] actually used
function mlTrim(m,ml){ml.rng=new Map();const E=(l,t)=>{const p=t?l.cl.at(-1):l.cl[0];return [p[1],p[2]]};
  for(let i=1;i<ml.ids.length;i++){const a=m.locById.get(ml.ids[i-1]),b=m.locById.get(ml.ids[i]);if(!a||!b)continue;const ra=!!ml.rev?.get(a.id),rb=!!ml.rev?.get(b.id);
    const P=E(a,!ra),q=clProj(b.cl,P[0],P[1]);if(!q||q.d>25)continue;const s0=Math.min(b.s0,b.s1),s1=Math.max(b.s0,b.s1),cur=ml.rng.get(b.id)||[s0,s1];
    if(!rb&&q.s-cur[0]>20&&q.s<cur[1]-1)ml.rng.set(b.id,[q.s,cur[1]]);else if(rb&&cur[1]-q.s>20&&q.s>cur[0]+1)ml.rng.set(b.id,[cur[0],q.s])}}
function mainLine0(m){
  try{const saved=JSON.parse(pget('main')||'null');if(Array.isArray(saved)){const ok=saved.filter(id=>m.locById.get(id)?.cl.length>1);if(ok.length)return {ids:ok,manual:true}}}catch{}
  const L_=m.locs.filter(l=>l.cl.length>1);if(!L_.length)return {ids:[],manual:false};
  const len=l=>Math.abs(l.s1-l.s0),score=l=>l.ntask*1000+len(l);
  const end=(l,tail)=>{const p=tail?l.cl.at(-1):l.cl[0];return [p[1],p[2]]};
  const tan=(l,tail)=>{const a=clAt(l.cl,tail?l.s1:l.s0),b=clAt(l.cl,tail?Math.max(l.s0,l.s1-30):Math.min(l.s1,l.s0+30));const dx=a[0]-b[0],dy=a[1]-b[1],n=Math.hypot(dx,dy)||1;return [dx/n,dy/n]}; // pointing outwards
  const seed=L_.reduce((b,l)=>score(l)>score(b)?l:b);const used=new Set([seed.id]);
  const chain=[{l:seed,rev:false}];
  const grow=fwd=>{for(let guard=0;guard<50;guard++){const e=fwd?chain.at(-1):chain[0];const atTail=fwd!==e.rev;const P_=end(e.l,atTail),d=tan(e.l,atTail);
      let best=null;for(const l of L_){if(used.has(l.id)||!(l.ntask>0||len(l)>300))continue;
        for(const t of [false,true]){const q=end(l,t);let gap=Math.hypot(q[0]-P_[0],q[1]-P_[1]);
          // or it starts a little before this one ends, right on top of it (overlapping profile ranges)
          if(gap>Math.max(30,len(e.l)*.01)){const pr=clProj(e.l.cl,q[0],q[1]),al=pr?Math.abs((atTail?e.l.cl.at(-1)[0]:e.l.cl[0][0])-pr.s):Infinity;const f=end(l,!t),pf=clProj(e.l.cl,f[0],f[1]),fa=pf?Math.abs((atTail?e.l.cl.at(-1)[0]:e.l.cl[0][0])-pf.s):0;
            // and runs on past the end (a short piece lying on top of the line, e.g. a ramp, is not the next part)
            if(pr&&pr.d<=20&&al<=300&&fa<1&&Math.hypot(f[0]-P_[0],f[1]-P_[1])>50)gap=pr.d;else continue}
          const o=tan(l,!t);const cos=-(o[0]*d[0]+o[1]*d[1])*-1;if(o[0]*d[0]+o[1]*d[1]<Math.cos(60*Math.PI/180))continue;
          const sc=score(l)-gap;if(!best||sc>best.sc)best={l,rev:fwd?t:!t,sc}}}
      if(!best)return;used.add(best.l.id);const it={l:best.l,rev:best.rev};fwd?chain.push(it):chain.unshift(it)}};
  grow(true);grow(false);
  return {ids:chain.map(c=>c.l.id),rev:new Map(chain.map(c=>[c.l.id,c.rev])),manual:false}}
function fitWorld(pts,dir,k=1){if(!pts.length||!MW)return;
  let mx=0,my=0;pts.forEach(p=>{mx+=p[0];my+=p[1]});mx/=pts.length;my/=pts.length;let sxx=0,syy=0,sxy=0;pts.forEach(p=>{const x=p[0]-mx,y=p[1]-my;sxx+=x*x;syy+=y*y;sxy+=x*y});
  let a=.5*Math.atan2(2*sxy,sxx-syy);if(sxx+syy<1&&dir)a=Math.atan2(dir[1],dir[0]);if(dir&&Math.cos(a)*dir[0]+Math.sin(a)*dir[1]<0)a+=Math.PI;if(mapFlip())a+=Math.PI;
  const c=Math.cos(a),s_=Math.sin(a);let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity;pts.forEach(([x,y])=>{const qx=c*x+s_*y,qy=s_*x-c*y;x0=Math.min(x0,qx);x1=Math.max(x1,qx);y0=Math.min(y0,qy);y1=Math.max(y1,qy)});
  const padX=14,padT=40,padB=18;let sc=Math.min(60,(MW-2*padX)/Math.max(x1-x0,40),(MH-padT-padB)/Math.max(y1-y0,20));
  sc/=k;const qcx=(x0+x1)/2,qcy=(y0+y1)/2-(padT-padB)/2/sc;mv={s:sc,r:a,cx:c*qcx+s_*qcy,cy:s_*qcx-c*qcy}}
// force: 'btn' = user asked for a refit (button/dblclick, overrides Frys); true = refit even if the target is unchanged
function pipFocus(force){if(!MAP||!MW)return;if(pipFreeze&&mv&&force!=='btn'){pipFocused=true;return}pipFocused=true;
  // selected tasks on the main line keep the main-line view; tasks elsewhere (side roads) get their own view
  const main=new Set([...(MAP.main?.ids||[]),...(MAP.main?.tw?.keys()||[])]);
  const ids=new Set((selSet.size?[...selSet.keys()]:sel&&!sel._loc?[sel.id]:[]).filter(id=>{const m=MAP.acts.find(x=>x.id===id);return m&&!main.has(m.loc)}));
  const tgt=ids.size?[...ids].sort().join('|'):'main:'+[...main].join('|')+':'+[...flipSet()].join('|');
  if(force!==true&&force!=='btn'&&tgt===pipTarget&&mv)return;pipTarget=tgt;
  const pts=[];let dir=[0,0];
  if(ids.size){MAP.acts.forEach(m=>{if(!ids.has(m.id))return;const l=MAP.locById.get(m.loc);if(!l||l.cl.length<2)return;const i=m.info,a=Math.min(i.s0,i.s1),b=Math.max(i.s0,i.s1);
      clSub(l.cl,a,b).forEach(p=>pts.push(p));const A_=clAt(l.cl,Math.max(l.s0,a-1)),B_=clAt(l.cl,Math.min(l.s1,b+1));const rv=P?.sections?.find(s=>s.id===l.id)?.rev?-1:1;dir[0]+=rv*(B_[0]-A_[0]);dir[1]+=rv*(B_[1]-A_[1])})}
  if(!pts.length){const M_=MAP.main;(M_?.ids||[]).forEach(id=>{const l=MAP.locById.get(id);l.cl.forEach(p=>pts.push([p[1],p[2]]));const scs=(P?.sections||[]).filter(s=>s.id===id&&!s.stacked);
    if(scs.length)scs.forEach(sc=>{const A_=clAt(l.cl,sc.s0),B_=clAt(l.cl,sc.s1);dir[0]+=B_[0]-A_[0];dir[1]+=B_[1]-A_[1]});
    else{const rv=M_.rev?.get(id)?-1:1;dir[0]+=rv*(l.cl.at(-1)[1]-l.cl[0][1]);dir[1]+=rv*(l.cl.at(-1)[2]-l.cl[0][2])}})}
  if(!pts.length){mfit();return}
  fitWorld(pts,Math.hypot(dir[0],dir[1])>0?dir:null,ids.size?2.2:1)}
let pipRaf=0;const pipDraw=()=>{if(!pipRaf)pipRaf=requestAnimationFrame(()=>{pipRaf=0;mdraw()})};
// Følg tid: tasks that cross the cursor's date line within ±R px of the cursor (= in progress right there, right then)
let pipHits=[];
function nearTasks(px,py,R){const r=[];for(const a of P.activities){if(!match(a)||!a.info)continue;let d=1e9,hx=null;
    if(a.kind==='block'){const x=Math.min(X(a.ch[0]),X(a.ch[1])),x2=Math.max(X(a.ch[0]),X(a.ch[1])),y=Math.min(Y(a.t[0]),Y(a.t[1])),y2=Math.max(Y(a.t[0]),Y(a.t[1]));if(py>=y&&py<=y2){d=Math.max(x-px,0,px-x2);hx=Math.min(x2,Math.max(x,px))}}
    else for(let i=1;i<a.pts.length;i++){const x0=X(a.pts[i-1][0]),y0=Y(a.pts[i-1][1]),x1=X(a.pts[i][0]),y1=Y(a.pts[i][1]);if(py<Math.min(y0,y1)||py>Math.max(y0,y1))continue;
      const xx=y1===y0?Math.min(x1,Math.max(x0,px)):x0+(py-y0)/(y1-y0)*(x1-x0);const dd=Math.abs(xx-px);if(dd<d){d=dd;hx=xx}}
    if(d<=R)r.push([d,a.id,hx,a])}
  r.sort((a,b)=>a[0]-b[0]);const k=r.slice(0,12);pipHits=k.map(x=>({x:x[2],a:x[3]}));return new Set(k.map(x=>x[1]))}
function pipHover(px,py,a){if(!MAP)return;let ch=false;if(!pipLive)a=null;
  if(pipLive){const inside=px>M.l&&py>M.t;const n=inside?nearTasks(px,py,pipRad):null;const k=n?[...n].join():'',k0=pipNear?[...pipNear].join():'';if(k!==k0||!!n!==!!pipNear){pipNear=n;ch=true}
    const tm=inside?{x:px,y:py}:null;if(tm||tlMouse){tlMouse=tm;draw()}}
  if(pipLive&&py>M.t){const t=Math.min(MAP.t[1],Math.max(MAP.t[0],iY(py)));if(Math.abs(t-mDate)>DAY/2){mDate=t;ch=true}}
  let h=null;if(a){h=MAP.acts.find(x=>x.id===a.id)||null}
  else if(px>M.l&&py>M.t){const c=iX(px),sc=P.sections.find(s=>!s.stacked&&c>=Math.min(s.from,s.to)&&c<=Math.max(s.from,s.to));const l=sc&&MAP.locById.get(sc.id);
    if(l&&l.cl.length>1){const st=sc.s0+(c-sc.from)/((sc.to-sc.from)||1)*(sc.s1-sc.s0);h={_loc:true,id:l.id,name:l.name,st,pt:clAt(l.cl,st)}}}
  if((h&&(h.id+(h.st||'')))!==(mHover&&(mHover.id+(mHover.st||''))))ch=true;mHover=h;if(ch)pipDraw()}
cv.addEventListener('pointerleave',()=>{if(tlMouse){tlMouse=null;pipHits=[];draw()}if(pipNear){pipNear=null;pipDraw()}if(pipActive()&&mHover){mHover=null;pipDraw()}});
{const b=$('#tpip');const sync=()=>{b.setAttribute('aria-pressed',pipOn);b.classList.toggle('on',pipOn)};sync();
 b.onclick=()=>{pipOn=!pipOn;store.set('dv-pip',pipOn?'1':'0');sync();setMode(mode)}}
$('#pipfit').onclick=()=>{pipFocus('btn');mdraw()};
$('#pipflip').onclick=()=>{if(!TP)return;pset('mapflip',mapFlip()?'0':'1');syncMapFlip();pipFocus('btn');mdraw()};
{const tg=(id,key,get,set)=>{const b=$(id);const sync=()=>{b.setAttribute('aria-pressed',get());b.classList.toggle('on',get())};sync();b.onclick=()=>{set(!get());store.set(key,get()?'1':'0');sync();if(!get()&&id==='#piplive'){mHover=null;pipNear=null;tlMouse=null;draw()}$('#piprad').hidden=!pipLive;mdraw()}};
 tg('#piplive','dv-piplive',()=>pipLive,v=>pipLive=v);tg('#pipfrz','dv-pipfrz',()=>pipFreeze,v=>pipFreeze=v)}
{const s=$('#piprad');if(![...s.options].some(o=>+o.value===pipRad))pipRad=70;s.value=String(pipRad);s.hidden=!pipLive;s.onchange=()=>{pipRad=+s.value;store.set('dv-piprad',s.value);draw()}}
const onNorth=(px,py)=>Math.hypot(px-(MW-30),py-32)<=17;
function drawNorth(c,r){const x=MW-30,y=32;c.save();c.translate(x,y);c.beginPath();c.arc(0,0,15,0,7);c.fillStyle='#ffffffe8';c.fill();c.strokeStyle='#0003';c.lineWidth=1;c.stroke();
  c.rotate(r);c.beginPath();c.moveTo(0,-11);c.lineTo(4,1);c.lineTo(-4,1);c.closePath();c.fillStyle='#c62828';c.fill();c.beginPath();c.moveTo(0,11);c.lineTo(4,1);c.lineTo(-4,1);c.closePath();c.fillStyle='#9aa0a6';c.fill();
  c.rotate(-r);c.font='600 9px Inter,sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillStyle='#c62828';c.fillText('N',19.5*Math.sin(r),-19.5*Math.cos(r));c.restore()}
{const g=$('#pipgrip');let d=null;
 g.addEventListener('pointerdown',e=>{d={y:e.clientY,h:MH};g.setPointerCapture(e.pointerId);g.classList.add('drag')});
 g.addEventListener('pointermove',e=>{if(!d)return;pipH=d.h+e.clientY-d.y;resize()});
 const end=()=>{if(!d)return;d=null;g.classList.remove('drag');pipH=MH;store.set('dv-piph',String(Math.round(pipH)));pipFocus(true);mdraw()};
 g.addEventListener('pointerup',end);g.addEventListener('pointercancel',end);
 g.addEventListener('dblclick',()=>{pipH=260;resize();end()})}
function mlRender(){const box=$('#mllist');if(!MAP){box.innerHTML='';return}const tw=MAP.main?.tw||new Map(),on=new Set([...(MAP.main?.ids||[]),...tw.keys()]);
  const L_=MAP.locs.filter(l=>l.cl.length>1);const a=(MAP.main?.ids||[]).flatMap(id=>[MAP.locById.get(id),...[...tw].filter(([,t])=>t.ref===id).map(([k])=>MAP.locById.get(k))]),b=L_.filter(l=>!on.has(l.id)).sort((p,q)=>q.ntask-p.ntask||String(p.name).localeCompare(String(q.name),'nb',{numeric:true}));
  const row=l=>`<label><input type="checkbox" data-id="${esc(l.id)}"${on.has(l.id)?' checked':''}><span>${esc(l.name||'(uten navn)')}</span><small>${tw.has(l.id)?'parallelt løp · ':''}${l.ntask} oppg.</small></label>`;
  box.innerHTML=a.map(row).join('')+(a.length&&b.length?'<div class="mlsep"></div>':'')+b.map(row).join('');
  $('#mlauto').disabled=!MAP.main?.manual}
$('#mllist').addEventListener('change',()=>{const ids=[...$('#mllist').querySelectorAll('input:checked')].map(i=>i.dataset.id);
  // keep the chain order for locations already in it, add new ones at the end
  const tw=MAP.main?.tw||new Map();let x;try{x=new Set(JSON.parse(pget('mainx')||'[]'))}catch{x=new Set()}tw.forEach((t,id)=>{if(!ids.includes(id))x.add(id)});ids.forEach(id=>x.delete(id));pset('mainx',JSON.stringify([...x]));
  const old=MAP.main?.ids||[];const ord=[...old.filter(id=>ids.includes(id)),...ids.filter(id=>!old.includes(id)&&!tw.has(id))];
  pset('main',JSON.stringify(ord));MAP.main=mainLine(MAP);mlRender();pipFocus(false);mdraw();$('#mlauto').disabled=false;mlChanged()});
$('#mlauto').onclick=()=>{pset('main','');pset('mainx','');MAP.main=mainLine(MAP);mlRender();pipFocus(false);mdraw();mlChanged()};
{const m=$('#mlmenu');m.addEventListener('beforetoggle',e=>{if(e.newState!=='open')return;mlRender();const b=m._at&&document.body.contains(m._at)&&m._at.offsetParent?m._at:$('#pipmain'),r=b.getBoundingClientRect();m.style.left=Math.max(8,Math.min(innerWidth-m.offsetWidth-8,r.left))+'px';m.style.top=(r.bottom+6)+'px'});m.addEventListener('toggle',e=>{if(e.newState!=='open')return;const h=m.offsetHeight,t=parseFloat(m.style.top)||0;if(t+h>innerHeight-8)m.style.top=Math.max(8,innerHeight-h-8)+'px'})}
// open the main-line list from anywhere (Rapport: Oppdeling and Masseprofil, Magnus); the change redraws the reports too
function mlOpen(btn){const m=$('#mlmenu');m._at=btn;if(m.matches(':popover-open'))m.hidePopover();m.showPopover()}
function mlChanged(){if(typeof PPM!=='undefined')PPM=null;if(mode==='rep'&&typeof repDraw==='function'){repDraw(true)}}
window.__flip={toggleFlip,flipSet,get P(){return P},select:a=>select(a,false)};window.__pip={pipFocus,get MAP(){return MAP},get mv(){return mv},mainLine};window.__gantt={get G(){return G},get gv(){return gv},set gv(v){gv=v;gdraw()},gdraw,gShut};
window.__map={setMode,get MAP(){return MAP},setDate:d=>{mDate=d;mdraw()},get mv(){return mv},set mv(v){mv=v;mdraw()}};

{const lk=linkFromQuery();if(lk)openLink(lk)}
try{openArchive(sampleArchive(),'Eksempel: Fv. 998 Nordvik–Sørvik')}catch(err){console.error(err);$('#msg').textContent='Eksempelplanen kunne ikke vises: '+err.message}
}
