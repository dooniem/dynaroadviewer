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
