/* --- views above the table: map (areas or balance colours) and mass curve along the main line --- */
let rpShow=(()=>{try{return {map:false,chart:false,prof:false,...JSON.parse(store.get('dv-rshow')||'{}')}}catch{return {map:true,chart:false,prof:false}}})(),rmCol=store.get('dv-rmcol')||'area',rcHover=null;
const GCOL=['#26324a','#a2601f','#3f7d52','#7a4fa0'];
// three views of one mass balance: Oppdeling (the area map, large), Massebalanse (table, with map and curve on/off), Masseprofil (the profile, large)
let rpView=store.get('dv-rpview')||'bal';
function rpViews(){const X=repLast?.X,bal=repLast?.kind==='bal',man=bal&&!!X?.manual,hasC=!!X?.chain?.length,hasP=hasC||man&&!!ppBase()?.chain?.length,on=!!X?.split&&bal||man&&(rpView==='prof'&&hasP||rpView==='sch'),R=$('.rpright');
  $('#rpvsel').hidden=true;let v=on?rpView:'bal';if(v==='prof'&&!hasP)v='bal';if(repLast?.kind==='bal'){$('#rptitle').textContent={split:'Oppdeling',bal:'Massebalanse',prof:'Masseprofil',sch:'Skjematisk'}[on?v:rpView==='prof'?'prof':rpView]||'Massebalanse';$('#rplist').querySelectorAll('[data-w]').forEach(b=>{b.setAttribute('aria-current',b.dataset.w===(on?v:rpView));if(b.dataset.w==='prof'){b.disabled=!hasP;b.title=hasP?'':'Masseprofilet trenger en hovedlinje med koordinater'}})}$('#rpvsel').querySelectorAll('[data-w]').forEach(b=>{const o=b.dataset.w===v;b.classList.toggle('on',o);b.setAttribute('aria-pressed',o);b.disabled=b.dataset.w==='prof'&&!hasC});
  R.classList.toggle('vsplit',v==='split');R.classList.toggle('vprof',v==='prof');R.classList.toggle('vsch',v==='sch');const H=$('.rphead');H.classList.toggle('vsplit',v==='split');H.classList.toggle('vprof',v==='prof');
  $('#rpviews').hidden=!on||v!=='bal';$('#rpviews').querySelectorAll('[data-v]').forEach(b=>{const s=rpShow[b.dataset.v];b.setAttribute('aria-pressed',s);b.classList.toggle('on',s);b.disabled=b.dataset.v==='chart'&&!hasC});
  $('#rpmapw').hidden=!on||!(v==='split'||v==='bal'&&rpShow.map);$('#rpchw').hidden=!on||v!=='bal'||!rpShow.chart||!hasC;$('#rpprw').hidden=!on||v!=='prof'||!hasP;$('#rpout').hidden=on&&v!=='bal';$('#rpschw').hidden=!on||v!=='sch';
  $('#rpunit').hidden=!repLast?.r||on&&(v==='prof'||v==='sch');if(!$('#rpprw').hidden)ppBar();if(!$('#rpschw').hidden)requestAnimationFrame(schDraw)}
$('#rpvsel').addEventListener('click',e=>{const b=e.target.closest('[data-w]');if(!b||b.disabled)return;rpView=b.dataset.w;store.set('dv-rpview',rpView);rpViews();requestAnimationFrame(()=>{rmDraw();rcDraw();ppDraw()})});
$('#rpviews').addEventListener('click',e=>{const b=e.target.closest('[data-v]');if(!b)return;rpShow[b.dataset.v]=!rpShow[b.dataset.v];store.set('dv-rshow',JSON.stringify(rpShow));rpViews();requestAnimationFrame(()=>{rmDraw();rcDraw();ppDraw()})});
// colour of area i on the map: by area, or diverging by that area's balance in a group
function rmColFn(){const B=repLast?.B;if(rmCol==='area'||!B)return i=>rpCol(i);const G=B.groups[+rmCol.slice(1)];if(!G)return i=>rpCol(i);
  const mx=Math.max(1,...G.rows.map(r=>Math.abs(r.bal)));return i=>{if(i<0)return '#9aa0ab';const b=G.rows[i]?.bal||0,t=.25+.75*Math.min(1,Math.abs(b)/mx);
    const [r,g,bb]=b>=0?[47,91,223]:[217,120,30];const m=x=>Math.round(255-(255-x)*t).toString(16).padStart(2,'0');return '#'+m(r)+m(g)+m(bb)}}
function repCurve(){const L=repLast,X=L?.X;if(!X?.chain?.length||!X.tot)return null;const A=TP.A,get=k=>A.by.get(k),keep=repKeep(),ex=new Set(X.skip),N=400,dx=X.tot/N;
  const chainBy=new Map(X.chain.map(c=>[c.id,c])),ints=[...A.by.values()].filter(o=>o._cls==='domain__Intersection'&&o.parent&&o.locationTo).map(i=>({s:i.parent,l:i.locationTo,st:+i.stationTo}));ints.push(...tpGeoLinks(A,ints));
  const jp=new Map();ints.forEach(i=>{const on=chOn(X,i.l);if(on&&!chOn(X,i.s)&&!jp.has(i.s))jp.set(i.s,X.pos(on.c.name,on.f(i.st)))});
  for(let grew=true,k=0;grew&&k<20;k++){grew=false;ints.forEach(i=>{if(!jp.has(i.s)&&!chOn(X,i.s)&&jp.has(i.l)){jp.set(i.s,jp.get(i.l));grew=true}})}
  const ex2=new Map((L.r.parts?.extra||[]).map(e=>[e.loc,X.aidx?X.aidx(e.area):e.area])),loose=new Set(X.loose||[]),nP=X.bounds.length-1,leaves=tpLeaves(A);
  // locations placed in an area by hand (or with no link to the main line) are put at the END of their area, so the rise/fall between two splits equals the area's balance
  const lump=ln=>{const i=ex2.has(ln)?ex2.get(ln):loose.has(ln)?(X.looseIdx||0):null;return i==null||i>=nP?null:X.bounds[i+1]-1e-6};
  return {tot:X.tot,dx,groups:(L.r.groups||[]).map(g=>{const role=new Map((g.mats||[]).map(m=>[m.name,m])),bins=new Float64Array(N+1);
    leaves.forEach(t=>{if(keep&&!keep(t))return;const m=get(t.material),d=m&&role.get(m.name);if(!d)return;const loc=get(t.location),ln=loc?.name;if(!loc||ex.has(ln))return;const f=+d.f>0?+d.f:1,sg=d.role==='fill'?-1/f:f;
      const on=chOn(X,loc._id);if(on){const cn=on.c.name;(t.intervals||[]).forEach(v=>{const w0=on.f(+v[0]),w1=on.f(+v[1]),lo=Math.min(w0,w1),hi=Math.max(w0,w1),q=(+v[2]||0)*(Math.abs(v[1]-v[0])/((hi-lo)||1));if(hi<=lo||!q)return;const n=Math.min(400,Math.max(1,Math.ceil((hi-lo)/Math.max(1,dx/2))));
        for(let k=0;k<n;k++){const s0=lo+(hi-lo)*k/n,s1=lo+(hi-lo)*(k+1)/n,p=X.pos(cn,(s0+s1)/2);if(p!=null)bins[Math.min(N,Math.max(0,Math.round(p/dx)))]+=(s1-s0)*q*sg}});return}
      const lp=lump(ln),p=lp!=null?lp:jp.get(loc._id);if(p==null)return;bins[Math.min(N,Math.max(0,Math.floor(p/dx)))]+=tpQtyIn(t)*sg});
    let cum=0;const pts=[];for(let k=0;k<=N;k++){cum+=bins[k];pts.push([k*dx,cum])}return {name:g.name,pts}})}}
let RC=null;
function rcDraw(o){if(o){const h=rcHover;rcHover=null;try{rcPaint(o.c,o.sc,o.w,o.h)}finally{rcHover=h}return}
  const c=$('#rpch');if(!c||$('#rpchw').hidden)return;const r=c.getBoundingClientRect();if(r.width<60)return;const d=devicePixelRatio||1;
  if(c.width!==Math.round(r.width*d)||c.height!==Math.round(r.height*d)){c.width=Math.round(r.width*d);c.height=Math.round(r.height*d)}
  rcPaint(c,d,r.width,r.height)}
/* paint the mass curve; o = print target (light colours, no hover) */
function rpOffscreen(kind,w,h,sc,fit){const c=document.createElement('canvas');c.width=Math.round(w*sc);c.height=Math.round(h*sc);const de=document.documentElement,cs=de.style.colorScheme;de.style.colorScheme='light';
  try{if(kind==='map')rmDraw({c,w,h,sc,fit});else if(kind==='prof')ppDraw({c,w,h,sc});else if(kind==='ppmap')ppMapDraw({c,w,h,sc});else rcDraw({c,w,h,sc})}finally{de.style.colorScheme=cs}return c}
function rcPaint(c,d,W,H){const g=c.getContext('2d');g.setTransform(d,0,0,d,0,0);g.fillStyle=css('--bg');g.fillRect(0,0,W,H);
  if(!RC||RC.src!==repLast)RC={src:repLast,cv:repCurve()};const C=RC.cv,X=repLast.X;if(!C)return;
  const l=72,rr=14,t=40,b=34,pw=W-l-rr,ph=H-t-b;let y0=0,y1=0;C.groups.forEach(G=>G.pts.forEach(p=>{y0=Math.min(y0,p[1]);y1=Math.max(y1,p[1])}));if(y1-y0<1)y1=y0+1;const pad=(y1-y0)*.08;y0-=pad;y1+=pad;
  const sx=p=>l+p/C.tot*pw,sy=v=>t+(y1-v)/(y1-y0)*ph;const ink=css('--ink'),mute=css('--mute'),line=css('--line');
  // area bands + names
  for(let i=0;i<X.bounds.length-1;i++){const a=sx(X.bounds[i]),e=sx(X.bounds[i+1]);g.fillStyle=rpCol(i)+'14';g.fillRect(a,t,e-a,ph);g.fillStyle=rpCol(i);g.font='600 11px Inter,sans-serif';g.textAlign='center';g.textBaseline='alphabetic';
    const nm=X.areas[i]?.name||'';if(e-a>40)g.fillText(nm.length*6.5>e-a?nm.slice(0,Math.max(3,Math.floor((e-a)/6.5)-1))+'…':nm,(a+e)/2,t-6)}
  // y grid
  g.font='11px Inter,sans-serif';g.textAlign='right';g.textBaseline='middle';const step=(()=>{const raw=(y1-y0)/4,p=10**Math.floor(Math.log10(raw)),m=raw/p;return (m<1.5?1:m<3.5?2:m<7.5?5:10)*p})();
  for(let v=Math.ceil(y0/step)*step;v<=y1;v+=step){const y=sy(v);g.fillStyle=Math.abs(v)<step/2?ink:line;g.fillRect(l,Math.round(y),pw,Math.abs(v)<step/2?1:.6);g.fillStyle=mute;g.fillText((Math.round(v)||0).toLocaleString('nb-NO'),l-6,y)}
  g.textAlign='right';g.fillStyle=mute;g.fillText('pfm³',l-6,t-8);
  // main-line locations along the bottom, splits
  g.textAlign='left';g.textBaseline='top';X.chain.forEach((cc,i)=>{const x=sx(cc.base);if(i){g.fillStyle=line;g.fillRect(Math.round(x),t,1,ph)}g.fillStyle=mute;const w=sx(cc.base+cc.s1-cc.s0)-x;if(w>30){let s=cc.name;while(s.length>3&&g.measureText(s).width>w-6)s=s.slice(0,-2);g.fillText(s===cc.name?s:s+'…',x+3,t+ph+6)}});
  g.setLineDash([4,3]);g.strokeStyle=ink;g.lineWidth=1;X.cuts.forEach(p=>{g.beginPath();g.moveTo(Math.round(sx(p))+.5,t);g.lineTo(Math.round(sx(p))+.5,t+ph);g.stroke()});g.setLineDash([]);
  // curves
  C.groups.forEach((G,gi)=>{g.beginPath();G.pts.forEach((p,i)=>{const x=sx(p[0]),y=sy(p[1]);i?g.lineTo(x,y):g.moveTo(x,y)});g.strokeStyle=GCOL[gi%GCOL.length];g.lineWidth=2;g.lineJoin='round';g.stroke()});
  // legend
  let lx=l+pw;g.textAlign='right';g.textBaseline='middle';g.font='600 11px Inter,sans-serif';for(let gi=C.groups.length-1;gi>=0;gi--){const s=C.groups[gi].name;g.fillStyle=GCOL[gi%GCOL.length];g.fillText(s,lx,t-24);lx-=g.measureText(s).width+8;g.fillRect(lx-14,t-25,14,2.5);lx-=24}
  // hover readout
  if(rcHover!=null&&rcHover>=l&&rcHover<=l+pw){const p=(rcHover-l)/pw*C.tot,k=Math.round(p/C.dx),cc=X.chain.find(c=>p>=c.base&&p<=c.base+c.s1-c.s0+1e-6)||X.chain.at(-1),st=cc.rev?cc.s1-(p-cc.base):cc.s0+(p-cc.base);
    g.fillStyle=ink;g.fillRect(Math.round(rcHover),t,1,ph);const lines=[cc.name+' · pel '+Math.round(st).toLocaleString('nb-NO'),...C.groups.map(G=>G.name+': '+Math.round(G.pts[Math.min(k,G.pts.length-1)][1]).toLocaleString('nb-NO')+' pfm³')];
    g.font='500 11.5px Inter,sans-serif';const w=Math.max(...lines.map(s=>g.measureText(s).width))+16,h=lines.length*16+8;let bx=rcHover+10;if(bx+w>W-4)bx=rcHover-10-w;
    g.fillStyle=css('--bg');g.strokeStyle=line;g.beginPath();g.roundRect(bx,t+24,w,h,6);g.fill();g.stroke();g.textAlign='left';g.textBaseline='top';lines.forEach((s,i)=>{g.fillStyle=i?GCOL[(i-1)%GCOL.length]:ink;g.fillText(s,bx+8,t+30+i*16)})}}
{const c=$('#rpch');c.addEventListener('pointermove',e=>{rcHover=e.clientX-c.getBoundingClientRect().left;rcDraw()});c.addEventListener('pointerleave',()=>{rcHover=null;rcDraw()});new ResizeObserver(()=>rcDraw()).observe(c)}
