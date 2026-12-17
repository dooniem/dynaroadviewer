/* ---------- map view ---------- */
const mc=$('#mc'),mbar=$('#mbar');let mctx=mc.getContext('2d');
const PLAYI='<svg class="ic" viewBox="0 0 20 20" aria-hidden="true"><path d="M6 4.5v11l9-5.5z" fill="currentColor"/></svg>',PAUSEI='<svg class="ic" viewBox="0 0 20 20" aria-hidden="true"><path d="M6.5 4.5v11M13.5 4.5v11" stroke-width="2.5"/></svg>';
let tlMapSt=null,mSpan=0,mDone=false,mStat=false,mNames=true,mode='tl',MAP=null,mv=null,mDate=Date.now(),mHover=null,mHits=[],mPlay=null,bgBlocked=false;
const tiles=new Map();
let MW=0,MH=0;
const unrot=(x,y)=>{const r=mv&&mv.r||0;if(!r)return [x,y];const c=Math.cos(r),s_=Math.sin(r),x0=x-MW/2,y0=y-MH/2;return [MW/2+x0*c+y0*s_,MH/2-x0*s_+y0*c]};
const rot=(x,y)=>{const r=mv&&mv.r||0;if(!r)return [x,y];const c=Math.cos(r),s_=Math.sin(r),x0=x-MW/2,y0=y-MH/2;return [MW/2+x0*c-y0*s_,MH/2+x0*s_+y0*c]};
const MX=x=>MW/2+(x-mv.cx)*mv.s,MY=y=>MH/2-(y-mv.cy)*mv.s,iMX=x=>mv.cx+(x-MW/2)/mv.s,iMY=y=>mv.cy-(y-MH/2)/mv.s;
function clAt(cl,s){if(s<=cl[0][0])return [cl[0][1],cl[0][2]];for(let i=1;i<cl.length;i++)if(s<=cl[i][0]){const a=cl[i-1],b=cl[i],f=(s-a[0])/((b[0]-a[0])||1);return [a[1]+(b[1]-a[1])*f,a[2]+(b[2]-a[2])*f]}const l=cl.at(-1);return [l[1],l[2]]}
function clSub(cl,a,b){if(a>b)[a,b]=[b,a];const o=[clAt(cl,a)];cl.forEach(p=>{if(p[0]>a&&p[0]<b)o.push([p[1],p[2]])});o.push(clAt(cl,b));return o}
function offsetPath(sp,d){if(!d||sp.length<2)return sp;return sp.map((p,i)=>{const a=sp[Math.max(0,i-1)],b=sp[Math.min(sp.length-1,i+1)];const dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy)||1;return [p[0]-dy/l*d,p[1]+dx/l*d]})}
function mapBuild(){
  if(!TP){MAP=null;return}
  const m=tpMap(TP.A);m.proj=tpCrs(m.crs);TP.lay=null;
  m.acts=tpBuild(TP.A,lsel.value,TP.fl.tl,{all:true}).activities;
  m.locById=new Map(m.locs.map(l=>[l.id,l]));
  {const nm=new Map(m.acts.map(x=>[x.id,x.name]));m.preds=new Map();[...TP.A.by.values()].forEach(o=>{if(o._cls==='domain__Dependency'&&nm.has(o.parent)&&nm.has(o.successor)){const k=o.successor;if(!m.preds.has(k))m.preds.set(k,[]);m.preds.get(k).push(nm.get(o.parent))}})}
  m.locs.forEach(l=>{l.s0=l.cl.length?l.cl[0][0]:0;l.s1=l.cl.length?l.cl.at(-1)[0]:0;l.ntask=m.acts.filter(a=>a.loc===l.id).length});
  let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity;const inc=(x,y)=>{if(isFinite(x)&&isFinite(y)){x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y)}};
  m.locs.forEach(l=>{l.cl.forEach(p=>inc(p[1],p[2]));l.poly.forEach(p=>inc(p[0],p[1]))});
  if(!isFinite(x0))m.polys.forEach(p=>p.pts.forEach(q=>inc(q[0],q[1])));
  m.bbox=isFinite(x0)?[x0,y0,x1,y1]:[0,0,1000,1000];m.noGeo=!isFinite(x0);
  let t0=Infinity,t1=-Infinity;m.acts.forEach(a=>{if(a.info){t0=Math.min(t0,a.info.t0);t1=Math.max(t1,a.info.t1)}});
  m.t=isFinite(t0)?[t0,t1]:[Date.now(),Date.now()+DAY];
  m.images.forEach(im=>{im.el=new Image();im.el.onload=()=>mode==='map'&&mdraw();im.el.src=im.src});
  const keepView=MAP&&MAP.src===TP;m.src=TP;MAP=m;pipFocused=false;m.main=mainLine(m);layerBar();if(m.noGeo&&m.tiles.length)layerExtent(m,m.tiles.find(layerOn)||m.tiles[0]);
  const md=$('#mdate');md.min=Math.floor(m.t[0]/DAY);md.max=Math.ceil(m.t[1]/DAY);
  // new plan: forget both map views (tab and panel) so each starts at its default fit, even with Frys on
  if(!keepView){mDate=Math.min(m.t[1],Math.max(m.t[0],Date.now()));mvMap=null;mvPip=null;mv=null;pipTarget='';syncMapFlip();if(!pipActive())mfit()}
  md.value=Math.round(mDate/DAY);
}
function mfit(){if(!MAP||!MW)return;const [x0,y0,x1,y1]=MAP.bbox;const pad=40;mv={cx:(x0+x1)/2,cy:(y0+y1)/2,s:Math.min((MW-2*pad)/((x1-x0)||1),(MH-2*pad-60)/((y1-y0)||1))};mv.cy-=30/mv.s}
const tileUrl=(L,z,x,y)=>`https://cache.kartverket.no/v1/wmts/1.0.0/${L}/default/webmercator/${z}/${y}/${x}.png`;
// tile layers stored in the plan file (presentation__TileMap): XYZ/TMS url templates with {z} {x} {y} {s} {q}; '?flipY=true' (DynaRoad) = TMS rows counted from the bottom
function fileTileUrl(T,z,x,y){let u=T.url;const flip=/[?&]flipY=true/i.test(u);if(flip){y=2**z-1-y;u=u.replace(/([?&])flipY=true&?/i,'$1').replace(/[?&]$/,'')}
  const q=[...Array(z)].map((_,i)=>{const b=z-i-1,m=1<<b;return ((x&m)?1:0)+((y&m)?2:0)}).join('');
  return u.replace(/\{z\}/g,z).replace(/\{x\}/g,x).replace(/\{y\}/g,y).replace(/\{-y\}/g,2**z-1-y).replace(/\{q\}/g,q).replace(/\{s\}/g,T.sub.length?T.sub[(x+y)%T.sub.length]:'')}
const layerOn=T=>{const h=layerState();return h[T.id]??T.visible};
function layerState(){if(!TP)return {};if(!TP.lay){try{TP.lay=JSON.parse(pget('layers')||'{}')}catch{TP.lay={}}}return TP.lay}
function layerBar(){const box=$('#mlayers');const L=MAP?.tiles||[];box.hidden=!L.length;
  box.innerHTML=L.map(T=>`<button class="btn" type="button" data-l="${esc(T.id)}" aria-pressed="${layerOn(T)}" title="Kartlag fra plan-fila: ${esc(T.url.replace(/\?.*$/,''))}"><svg class="ic" viewBox="0 0 20 20" aria-hidden="true"><path d="m10 3.5 7 3.5-7 3.5L3 7z"/><path d="m3 10.5 7 3.5 7-3.5M3 14l7 3.5 7-3.5"/></svg><span>${esc(T.name)}</span></button>`).join('');
  box.querySelectorAll('button').forEach(b=>b.classList.toggle('on',b.getAttribute('aria-pressed')==='true'))}
// a plan without map geometry: zoom to the tile layer's own extent (TMS metadata: GeoServer/GWC answers with <BoundingBox> in EPSG:3857, or WGS84)
async function layerExtent(m,T){if(!T||!m.proj)return;const base=T.url.split('{')[0].replace(/\/$/,'');try{
  const r=await fetch(base);if(!r.ok)return;const d=new DOMParser().parseFromString(await r.text(),'application/xml');const bb=d.querySelector('BoundingBox');if(!bb)return;
  let [a,b,c,e]=['minx','miny','maxx','maxy'].map(k=>+bb.getAttribute(k));if(![a,b,c,e].every(isFinite))return;
  const ll=(x,y)=>Math.abs(x)<=180&&Math.abs(y)<=90?[y,x]:[Math.atan(Math.sinh(y/6378137))*180/Math.PI,x/6378137*180/Math.PI];
  const ps=[ll(a,b),ll(c,e),ll(a,e),ll(c,b)].map(([la,lo])=>m.proj.fwd(la,lo));if(MAP!==m)return;
  m.bbox=[Math.min(...ps.map(p=>p[0])),Math.min(...ps.map(p=>p[1])),Math.max(...ps.map(p=>p[0])),Math.max(...ps.map(p=>p[1]))];mfit();mdraw()}catch{}}
function drawTiles(c){if(!MAP.proj)return;const L=$('#mbg').value;
  if(L!=='none'&&!bgBlocked)drawTileLayer(c,{key:L,url:(z,x,y)=>tileUrl(L,z,x,y),z0:4,z1:18,op:.8,kv:true});
  (MAP.tiles||[]).forEach(T=>{if(layerOn(T))drawTileLayer(c,{key:'f:'+T.id,url:(z,x,y)=>fileTileUrl(T,z,x,y),z0:Math.max(0,T.z0),z1:Math.min(22,T.z1),op:T.op,bb:T.bb})})}
function drawTileLayer(c,Ly){const L=Ly.key;
  const P_=MAP.proj;const cs=[[0,0],[MW,0],[0,MH],[MW,MH]].map(([x,y])=>{const [u,v]=unrot(x,y);return P_.inv(iMX(u),iMY(v))});
  const lats=cs.map(c=>c[0]),lons=cs.map(c=>c[1]);const la=(Math.min(...lats)+Math.max(...lats))/2;
  let z=Math.round(Math.log2(156543.034*Math.cos(la*Math.PI/180)*mv.s));z=Math.max(Ly.z0,Math.min(Ly.z1,z));
  const n=2**z,tx=lon=>(lon+180)/360*n,ty=lat=>{const r=lat*Math.PI/180;return (1-Math.log(Math.tan(r)+1/Math.cos(r))/Math.PI)/2*n};
  const lon2=x=>x/n*360-180,lat2=y=>{const k=Math.PI-2*Math.PI*y/n;return 180/Math.PI*Math.atan(.5*(Math.exp(k)-Math.exp(-k)))};
  const xa=Math.floor(tx(Math.min(...lons))),xb=Math.floor(tx(Math.max(...lons))),ya=Math.floor(ty(Math.max(...lats))),yb=Math.floor(ty(Math.min(...lats)));
  if((xb-xa+1)*(yb-ya+1)>220)return;
  let bx=null;if(Ly.bb){const [w,s_,e,n_]=Ly.bb;bx=[Math.floor(tx(w)),Math.floor(ty(n_)),Math.floor(tx(e)),Math.floor(ty(s_))]}
  c.save();c.globalAlpha=Ly.op;const base=c.getTransform();
  for(let x=xa;x<=xb;x++)for(let y=ya;y<=yb;y++){if(x<0||y<0||x>=n||y>=n||bx&&(x<bx[0]||x>bx[2]||y<bx[1]||y>bx[3]))continue;
    const key=L+'/'+z+'/'+x+'/'+y;let t=tiles.get(key);
    if(!t){t=new Image();t.crossOrigin='anonymous';const src=Ly.url(z,x,y);t.onload=()=>{t.ok=true;if(mode==='map'||pipActive())pipDraw();if(typeof ppTileLoaded==='function')ppTileLoaded()};
      // without CORS headers: load again plainly (shows on screen, but is left out of the PDF)
      t.onerror=()=>{if(t.crossOrigin&&!Ly.kv){const u=new Image();u.onload=()=>{u.ok=true;u.taint=true;if(mode==='map'||pipActive())pipDraw()};u.onerror=()=>{u.bad=true};u.src=src;tiles.set(key,u);return}
        t.bad=true;if(Ly.kv&&![...tiles.entries()].some(([k,q])=>q.ok&&!k.startsWith('f:'))){bgBlocked=true;$('#mnote').textContent='Bakgrunnskartet kan ikke lastes i Claude-vinduet. Åpne viewer-fila lokalt i nettleseren for å se det.'}};t.src=src;tiles.set(key,t)}
    if(!t.ok||t.taint&&pdfRendering)continue;
    const nw=P_.fwd(lat2(y),lon2(x)),ne=P_.fwd(lat2(y),lon2(x+1)),sw=P_.fwd(lat2(y+1),lon2(x));
    const p0=[MX(nw[0]),MY(nw[1])],p1=[MX(ne[0]),MY(ne[1])],p2=[MX(sw[0]),MY(sw[1])];
    c.setTransform(base);c.transform((p1[0]-p0[0])/256,(p1[1]-p0[1])/256,(p2[0]-p0[0])/256,(p2[1]-p0[1])/256,p0[0],p0[1]);
    c.drawImage(t,0,0,256.6,256.6)}
  c.restore();if(tiles.size>600){const k=[...tiles.keys()].slice(0,200);k.forEach(q=>tiles.delete(q))}
}
function drawImg(c,im){const e=im.el;if(!e||!e.complete||!e.naturalWidth)return;const Ww=e.naturalWidth,Hh=e.naturalHeight;
  const [i0,i1,i2,i3]=im.i,[w0,w1,w2,w3]=im.w;const sx=(w2-w0)/((i2-i0)||1);
  let sy=im.keep||Math.abs(i3-i1)<1e-9?(im.invY?Math.abs(sx):-Math.abs(sx)):(w3-w1)/(i3-i1);
  const s=mv.s;let a,e_,d,f;
  if(im.invX){a=-sx*s;e_=MW/2+(w0+(Ww-i0)*sx-mv.cx)*s}else{a=sx*s;e_=MW/2+(w0-i0*sx-mv.cx)*s}
  if(im.invY){d=sy*s;f=MH/2-(w1+(Hh-i1)*sy-mv.cy)*s}else{d=-sy*s;f=MH/2-(w1-i1*sy-mv.cy)*s}
  c.save();c.globalAlpha=im.op;c.transform(a,0,0,d,e_,f);c.drawImage(e,0,0);c.restore()}
function frontAt(a,D){const P_=a.ptsS;let s=P_[0][0];for(let k=1;k<P_.length;k++){if(D<=P_[k][1]){const p=P_[k-1],q=P_[k],f=(D-p[1])/((q[1]-p[1])||1);s=p[0]+(q[0]-p[0])*f;break}s=P_[k][0]}return s}
// station ranges of a task for the time window [D0,D1]: pre = done before the window, win = done inside it
function taskSpan(a,D0,D1=D0){const i=a.info;if(!i||D1<i.t0||D0>i.t1)return null;
  if(a.kind==='block'||!a.ptsS)return {all:[i.s0,i.s1],win:[i.s0,i.s1],block:true};
  const st=a.ptsS[0][0],f1=frontAt(a,D1),f0=D0>i.t0&&D1>D0?frontAt(a,D0):st;
  return {all:[i.s0,i.s1],pre:f0!==st?[st,f0]:null,win:[f0,f1],done:[st,f1],front:D1<i.t1?f1:null}}
function isLight(c){const m=/^#?([0-9a-f]{6})/i.exec(c||'');if(!m){const r=/(\d+)\D+(\d+)\D+(\d+)/.exec(c||'');return r?(.3*r[1]+.59*r[2]+.11*r[3])>170:false}const v=parseInt(m[1],16);return (.3*(v>>16)+.59*(v>>8&255)+.11*(v&255))>170}
function mdraw(){
  const pip=pipActive();if(!(mode==='map'||pip)||!MW)return;if(!MAP)mapBuild();if(!MAP)return;if(pip&&(!pipFocused||!mv))pipFocus(true);if(!mv)mfit();if(!mv)return;
  const c=mctx,bg=css('--bg'),ink=css('--ink'),mute=css('--mute'),ln=css('--line');
  c.setTransform(dpr,0,0,dpr,0,0);c.fillStyle=bg;c.fillRect(0,0,MW,MH);
  const R_=mv.r||0;c.save();if(R_){c.translate(MW/2,MH/2);c.rotate(R_);c.translate(-MW/2,-MH/2)}
  drawTiles(c);
  // grid + coordinates (left out when the map is rotated)
  if(!R_){
  const step=nice(MW/mv.s,MW,110);c.lineWidth=1;c.strokeStyle=ln;c.fillStyle=mute;c.font='11px Inter,sans-serif';c.textBaseline='top';
  for(let x=Math.ceil(iMX(0)/step)*step;x<iMX(MW);x+=step){const px=Math.round(MX(x))+.5;c.beginPath();c.moveTo(px,0);c.lineTo(px,MH);c.stroke();c.fillText(String(Math.round(x)),px+3,3)}
  for(let y=Math.ceil(iMY(MH)/step)*step;y<iMY(0);y+=step){const py=Math.round(MY(y))+.5;c.beginPath();c.moveTo(0,py);c.lineTo(MW,py);c.stroke();c.fillText(String(Math.round(y)),3,py+3)}}
  if($('#mimg').checked)MAP.images.filter(i=>i.visible).forEach(i=>drawImg(c,i));
  const path=pts=>{c.beginPath();pts.forEach((p,i)=>i?c.lineTo(MX(p[0]),MY(p[1])):c.moveTo(MX(p[0]),MY(p[1])))};
  const lab=[];const put=(x,y,t,font,col)=>{[x,y]=rot(x,y);c.font=font;const w=c.measureText(t).width,b={x:x-w/2-2,y:y-8,w:w+4,h:16};if(lab.some(p=>p.x<b.x+b.w&&b.x<p.x+p.w&&p.y<b.y+b.h&&b.y<p.y+p.h))return;lab.push(b);c.textAlign='center';c.textBaseline='middle';c.lineWidth=3;c.strokeStyle=bg;c.strokeText(t,x,y);c.fillStyle=col||ink;c.fillText(t,x,y)};
  // map polygons
  MAP.polys.filter(p=>p.visible).forEach(p=>{path(p.pts);c.closePath();c.globalAlpha=p.op;c.fillStyle=p.color;c.fill();c.globalAlpha=1;if(p.stroke&&p.sw){c.lineWidth=Math.max(1,p.sw);c.strokeStyle=p.stroke;c.stroke()}});
  // location polygons and centerlines
  const hl=sel&&sel._loc?sel.id:null,hv=mHover&&mHover._loc?mHover.id:null;
  MAP.locs.forEach(l=>{if(l.poly.length>2){path(l.poly);c.closePath();c.globalAlpha=.45;c.fillStyle=l.color;c.fill();c.globalAlpha=1;c.lineWidth=.8;c.strokeStyle=l.color;c.stroke()}});
  MAP.locs.forEach(l=>{if(l.cl.length<2)return;path(l.cl.map(p=>[p[1],p[2]]));c.lineWidth=l.id===hl||l.id===hv?3.5:1.4;c.strokeStyle=l.id===hl?css('--acc'):ink;c.stroke()});
  // station ticks
  const stTxt=[];const sStep=nice(1000,1000*mv.s,70);const minor=sStep/5;
  if(sStep*mv.s>=50)MAP.locs.forEach(l=>{if(l.cl.length<2)return;
    for(let s=Math.ceil(l.s0/minor)*minor;s<=l.s1+1e-6;s+=minor){const major=Math.abs(s/sStep-Math.round(s/sStep))<1e-6;
      const a=clAt(l.cl,Math.max(l.s0,s-.5)),b=clAt(l.cl,Math.min(l.s1,s+.5)),p=clAt(l.cl,s);const dx=MX(b[0])-MX(a[0]),dy=MY(b[1])-MY(a[1]),len=Math.hypot(dx,dy)||1;
      const nx=-dy/len,ny=dx/len,x=MX(p[0]),y=MY(p[1]),k=major?7:3.5;if(x<-20||y<-20||x>MW+20||y>MH+20)continue;
      c.beginPath();c.moveTo(x-nx*k,y-ny*k);c.lineTo(x+nx*k,y+ny*k);c.lineWidth=1;c.strokeStyle=ink;c.stroke();
      if(major)stTxt.push([x+nx*15,y+ny*15,String(Math.round(s))])}});
  // active work at the chosen date
  mHits=[];const mLab=[];const mAll=mSpan==='all',D=mAll?MAP.t[0]-DAY:mDate,D1=mAll?MAP.t[1]+DAY:mDate+mSpan*DAY;let nAct=0,nDone=0;
  // lanes: only tasks whose station ranges overlap on the same location are pushed sideways
  const onlySel=pip&&(!pipLive||!pipNear);const act=[];const qm=!pip&&!!q;const stat=mStat&&!pip&&!mAll&&!qm;let nNs=0;let nQ=0;MAP.acts.forEach(a=>{if(q&&!a.name.toLowerCase().includes(q))return;const l=MAP.locById.get(a.loc);if(!l||l.cl.length<2)return;const nr=pip&&!onlySel&&pipNear.has(a.id);if(pip&&!onlySel&&!nr&&!(selSet.has(a.id)||sel&&sel.id===a.id))return;let sp=onlySel?null:taskSpan(a,D,D1);if(!sp&&nr&&a.info){const i=a.info;sp={all:[i.s0,i.s1],done:[],win:[i.s0,i.s1]}}if(qm){nQ++;if(!sp&&a.info){const i=a.info;sp={all:[i.s0,i.s1],done:[],win:[i.s0,i.s1]}}}if(sp)act.push({a,l,sp,lo:Math.min(...sp.all),hi:Math.max(...sp.all)});else if(a.info&&(selSet.has(a.id)||sel&&sel.id===a.id)){const i=a.info;act.push({a,l,sp:{all:[i.s0,i.s1],done:[i.s0,i.s1],win:[i.s0,i.s1],whole:true},lo:Math.min(i.s0,i.s1),hi:Math.max(i.s0,i.s1)})}
    else if(stat&&a.info){const i=a.info;act.push({a,l,sp:{all:[i.s0,i.s1],done:i.t1<D?[i.s0,i.s1]:[],win:[i.s0,i.s1],fin:i.t1<D,ns:i.t1>=D},lo:Math.min(i.s0,i.s1),hi:Math.max(i.s0,i.s1)})}
    else if(!onlySel&&mDone&&a.info&&a.info.t1<D){const i=a.info;act.push({a,l,sp:{all:[i.s0,i.s1],done:[i.s0,i.s1],win:[i.s0,i.s1],fin:true},lo:Math.min(i.s0,i.s1),hi:Math.max(i.s0,i.s1)})}});
  const lanes=new Map(),gap=4/mv.s;act.slice().sort((u,v)=>(u.sp.fin||u.sp.ns?1:0)-(v.sp.fin||v.sp.ns?1:0)||u.lo-v.lo||v.hi-u.hi).forEach(t=>{const L_=lanes.get(t.l.id)||[];lanes.set(t.l.id,L_);let k=L_.findIndex(iv=>iv.every(([lo,hi])=>t.hi<lo-gap||t.lo>hi+gap));if(k<0){k=L_.length;L_.push([])}L_[k].push([t.lo,t.hi]);t.k=k});
  (stat?act.slice().sort((u,v)=>(u.sp.fin||u.sp.ns?0:1)-(v.sp.fin||v.sp.ns?0:1)):act).forEach(({a,l,sp,k})=>{if(sp.fin)nDone++;else if(sp.ns)nNs++;else nAct++;const off=(k%2?1:-1)*(4+Math.floor(k/2)*5);
    const toS=r=>offsetPath(clSub(l.cl,r[0],r[1]).map(p=>[MX(p[0]),MY(p[1])]),off);
    const all=toS(sp.all),done=toS(sp.block?sp.win:sp.done),on=sel&&sel.id===a.id||selSet.has(a.id)||mHover&&mHover.id===a.id;
    const line=(pts,w,al,dash,col)=>{c.beginPath();pts.forEach((p,i)=>i?c.lineTo(p[0],p[1]):c.moveTo(p[0],p[1]));c.globalAlpha=al;c.lineWidth=w;c.strokeStyle=col||a.color;c.setLineDash(dash||[]);c.lineCap='round';c.lineJoin='round';c.stroke();c.setLineDash([]);c.globalAlpha=1;c.lineCap='butt'};
    // a light casing under every stroke keeps grey and pale colours readable on the background map
    const w=on?6:4;line(all,w+3,.5,null,bg);line(all,w,.38);line(done,w+3.5,.92,null,bg);
    if(sp.ns){line(all,w+1,.95);line(all,Math.max(1.5,w-2.5),1,null,bg)}
    else if(stat&&!sp.fin&&!sp.whole){line(all,w+6,1,null,bg);line(all,w+4,.85,null,ink);line(all,w+2,1);{c.beginPath();all.forEach((p,i)=>i?c.lineTo(p[0],p[1]):c.moveTo(p[0],p[1]));c.lineWidth=w+2;c.lineCap='butt';c.setLineDash([3,4]);c.globalAlpha=isLight(a.color)?.55:.85;c.strokeStyle=isLight(a.color)?ink:bg;c.stroke();c.setLineDash([]);c.globalAlpha=1}}
    else if(sp.fin||sp.whole)line(all,w,sp.whole||stat?1:.72);else if(sp.block)line(done,w,.8,[8,5]);else{if(sp.pre)line(toS(sp.pre),w,stat?1:.55);line(toS(sp.win),w,1)}
    if(sp.front!=null){const f=toS([sp.front,sp.front])[0];c.beginPath();c.arc(f[0],f[1],on?6:4.5,0,7);c.fillStyle=a.color;c.fill();c.lineWidth=1.5;c.strokeStyle=bg;c.stroke()}
    mHits.push({a,pts:all});if((!isDummy(a)||on)&&(!stat||on||!(sp.fin||sp.ns)))mLab.push({a,on,fin:!!sp.fin,pts:done.length>1?done:all,front:sp.front!=null?toS([sp.front,sp.front])[0]:null})});
  if(mHover&&mHover._loc&&mHover.pt){const l=MAP.locById.get(mHover.id),s0=mHover.st,a=clAt(l.cl,s0-.5),b=clAt(l.cl,s0+.5),dx=MX(b[0])-MX(a[0]),dy=MY(b[1])-MY(a[1]),n=Math.hypot(dx,dy)||1,x=MX(mHover.pt[0]),y=MY(mHover.pt[1]),k=Math.max(10,(l.width||0)/2*mv.s+4);
    c.beginPath();c.moveTo(x+dy/n*k,y-dx/n*k);c.lineTo(x-dy/n*k,y+dx/n*k);c.lineWidth=2;c.strokeStyle=css('--acc');c.stroke();c.beginPath();c.arc(x,y,3.5,0,7);c.fillStyle=css('--acc');c.fill()}
  c.restore();
  c.font='10px Inter,sans-serif';c.fillStyle=mute;c.textAlign='center';c.textBaseline='middle';stTxt.forEach(([x,y,t])=>{const [u,v]=rot(x,y);c.fillText(t,u,v)});
  // labels: locations then map polygons (positions turned with the map, text kept upright)
  MAP.locs.forEach(l=>{if(!l.name||l.cl.length<2&&l.poly.length<3)return;let p;
    if(l.cl.length>1){p=clAt(l.cl,(l.s0+l.s1)/2)}else{let sx=0,sy=0;l.poly.forEach(q=>{sx+=q[0];sy+=q[1]});p=[sx/l.poly.length,sy/l.poly.length]}
    const x=MX(p[0]),y=MY(p[1]);if(x>0&&y>0&&x<MW&&y<MH)put(x,y-12,l.name,'600 12px Inter,sans-serif')});
  // activity names: selected/hovered first, then the rest; each tries several spots along its stroke and is skipped if every spot collides
  {const showAll=mNames,todo=mLab.filter(t=>showAll||t.on).sort((u,v)=>v.on-u.on||u.fin-v.fin);
   const tryPut=(t)=>{const P_=t.pts.map(p=>rot(p[0],p[1]));if(!P_.length)return;const cand=[];const along=f=>{let L=0;const seg=[];for(let i=1;i<P_.length;i++){const d=Math.hypot(P_[i][0]-P_[i-1][0],P_[i][1]-P_[i-1][1]);seg.push(d);L+=d}
       let want=L*f;for(let i=1;i<P_.length;i++){if(want<=seg[i-1]||i===P_.length-1){const r=seg[i-1]?Math.min(1,want/seg[i-1]):0;const x=P_[i-1][0]+(P_[i][0]-P_[i-1][0])*r,y=P_[i-1][1]+(P_[i][1]-P_[i-1][1])*r;const n=seg[i-1]||1;return [x,y,-(P_[i][1]-P_[i-1][1])/n,(P_[i][0]-P_[i-1][0])/n]}want-=seg[i-1]}return [P_[0][0],P_[0][1],0,-1]};
     const base=t.front?rot(t.front[0],t.front[1]):null;[.5,.25,.75,.1,.9].forEach(f=>{const [x,y,nx,ny]=along(f);[1,-1].forEach(sg=>[16,30].forEach(d=>cand.push([x,y,x+nx*d*sg,y+ny*d*sg]))) });
     if(base)cand.unshift([base[0],base[1],base[0],base[1]-18],[base[0],base[1],base[0],base[1]+18]);
     let txt=t.a.name;if(txt.length>34)txt=txt.slice(0,33)+'…';c.font=(t.on?'600 ':'500 ')+'11.5px Inter,sans-serif';const tw=c.measureText(txt).width,bw=tw+22,bh=20;
     for(const [ax,ay,x,y] of cand){const b={x:x-bw/2,y:y-bh/2,w:bw,h:bh};if(b.x<4||b.y<4||b.x+b.w>MW-4||b.y+b.h>MH-(pip?8:(mbar.offsetHeight||60)+24))continue;
       if(lab.some(p=>p.x<b.x+b.w+3&&b.x<p.x+p.w+3&&p.y<b.y+b.h+2&&b.y<p.y+p.h+2))continue;lab.push(b);
       if(Math.hypot(x-ax,y-ay)>12){c.beginPath();c.moveTo(ax,ay);c.lineTo(x,y);c.strokeStyle=t.a.color;c.lineWidth=1.25;c.globalAlpha=.9;c.stroke();c.globalAlpha=1}
       c.beginPath();c.roundRect(b.x,b.y,b.w,b.h,b.h/2);c.fillStyle=bg;c.globalAlpha=.94;c.fill();c.globalAlpha=1;c.lineWidth=t.on?1.5:1;c.strokeStyle=t.on?css('--acc'):t.a.color;c.stroke();
       if(t.fin){c.beginPath();c.moveTo(b.x+6.5,y+.5);c.lineTo(b.x+9,y+3);c.lineTo(b.x+13.5,y-3);c.strokeStyle=t.a.color;c.lineWidth=2;c.lineCap='round';c.lineJoin='round';c.stroke();c.lineCap='butt'}else{c.beginPath();c.arc(b.x+10,y,3.5,0,7);c.fillStyle=t.a.color;c.fill()}
       c.fillStyle=t.fin&&!t.on?mute:ink;c.textAlign='left';c.textBaseline='middle';c.fillText(txt,b.x+17,y+.5);return}};
   todo.forEach(tryPut)}
  if(mv.s>.15)MAP.polys.filter(p=>p.visible&&p.name).forEach(p=>{let sx=0,sy=0;p.pts.forEach(q=>{sx+=q[0];sy+=q[1]});const x=MX(sx/p.pts.length),y=MY(sy/p.pts.length);if(x>0&&y>0&&x<MW&&y<MH)put(x,y,p.name,'11px Inter,sans-serif',mute)});
  // scale bar
  const sb=nice(120/mv.s,120,120);const sw=sb*mv.s;c.fillStyle=ink;const barH=pip?0:(mbar.offsetHeight||60)+10;const sbY=pip?MH-14:MH-barH-10;c.fillRect(MW-sw-16,sbY,sw,3);c.font='11px Inter,sans-serif';c.textAlign='right';c.textBaseline='bottom';c.fillText((sb>=1000?sb/1000+' km':sb+' m')+(MAP.proj&&!pip?' · '+MAP.proj.name:''),MW-16,sbY-4);
  $('#mdl').textContent=mAll?'Hele planen':mSpan?fmtD(D)+' – '+fmtD(D1):fmtD(D);$('#mact').textContent=qm?`${nQ} treff på «${q}» (vises uansett dato)`:mAll?nAct+' aktiviteter':(stat?`${nDone} ferdige · ${nAct} pågår · ${nNs} ikke startet`:(mSpan?nAct+' aktive i perioden':nAct+' pågår')+(mDone?` · ${nDone} ferdige`:''));
  for(const id of ['#mdate','#mplay','#mtoday','#mvact','#mdone','#mstat'])$(id).disabled=mAll;
  if(!pip)drawDemo(c,0,0,MW,MH-(mbar.offsetHeight||60)-14);drawZB(c);if(pip)$('#pipdate').hidden=!pipLive;drawNorth(c,R_);if(pip)$('#pipdate').textContent=mAll?'Hele planen':mSpan?fmtD(D)+' – '+fmtD(D1):fmtD(D);
}
function mhit(px,py){let best=null,bd=8;
  mHits.forEach(h=>{for(let i=1;i<h.pts.length;i++){const d=segD(px,py,h.pts[i-1][0],h.pts[i-1][1],h.pts[i][0],h.pts[i][1]);if(d<bd){bd=d;best=h.a}}});
  if(best)return best;const L=locAt(px,py);if(!L)return null;const bl=L.l;
  return {_loc:true,id:bl.id,name:bl.name,st:L.s,pt:L.p,props:[['General',[['Name',bl.name],['Station',{m:L.s}],['Start station',{m:bl.s0}],['End station',{m:bl.s1}],['Length',{m:bl.s1-bl.s0}],['Width',bl.width!=null?{m:bl.width}:'']]],['Oppgaver',[['Antall oppgaver',bl.ntask]]]]}}
function inPoly(x,y,P_){let c=false;for(let i=0,j=P_.length-1;i<P_.length;j=i++){const a=P_[i],b=P_[j];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])c=!c}return c}
function locAt(px,py){const x=iMX(px),y=iMY(py);let best=null;
  MAP.locs.forEach(l=>{if(l.cl.length<2)return;let bd=Infinity,bs=0,bp=null;
    for(let i=1;i<l.cl.length;i++){const a=l.cl[i-1],b=l.cl[i],dx=b[1]-a[1],dy=b[2]-a[2],L2=dx*dx+dy*dy;let t=L2?((x-a[1])*dx+(y-a[2])*dy)/L2:0;t=Math.max(0,Math.min(1,t));
      const qx=a[1]+t*dx,qy=a[2]+t*dy,d=Math.hypot(x-qx,y-qy);if(d<bd){bd=d;bs=a[0]+t*(b[0]-a[0]);bp=[qx,qy]}}
    const near=bd*mv.s<8||(l.poly.length>2&&inPoly(x,y,l.poly));if(near&&(!best||bd<best.d))best={l,d:bd,s:bs,p:bp}});
  return best}
function pdfOff(off,why){const b=$('#pdf');b.hidden=false;b.disabled=!!off;b.title=off?why:'Lag PDF av det du ser'}
function visOff(why){const b=$('#vbtn');b.hidden=false;b.disabled=!!why;b.title=why||'Hva som vises i diagrammet'}
function setMode(m){mode=m;const map=m==='map',gan=m==='gantt',rep=m==='rep';if(TP&&TP.fl)fsel.value=gan?TP.fl.gantt:rep?(TP.fl.rep||''):TP.fl.tl;
  $('#tabTL').setAttribute('aria-selected',m==='tl');$('#tabGantt').setAttribute('aria-selected',gan);$('#tabMap').setAttribute('aria-selected',map);$('#tabRep').setAttribute('aria-selected',rep);
  $('#rep').hidden=!rep;$('#q').disabled=rep;$('#q').title=rep?'Søk finnes ikke i Rapport':'';$('#fit').disabled=rep;$('#views').hidden=rep||gan||mode==='map';$('#zbox').disabled=rep||gan;$('#zbox').title=rep||gan?'Zoom til rute finnes bare i Time-location og Kart':'Zoom til rute: dra et rektangel som skal fylle skjermen (eller Shift + dra)';$('#fit').title=rep?'Ikke i Rapport':'Vis alt (dobbeltklikk i diagrammet)';
  if(rep){cv.hidden=true;mc.hidden=true;gc.hidden=true;mbar.hidden=true;wrap.classList.remove('pip');$('#pipgrip').hidden=true;$('#pipbar').hidden=true;$('#tpip').hidden=true;
    $('#layout').hidden=!TP;$('#layout').disabled=true;$('#layout').title='Layout gjelder bare Time-location';visOff('Vis-valgene gjelder Time-location og Gantt');pdfOff(!TP,'Åpne en plan først');$('#gcols').hidden=true;document.querySelectorAll('footer .lg').forEach(e=>e.hidden=true);tip.style.display='none';
    $('#msg').textContent=TP?'Klikk på et område for å se materialene · Kopier tabell gir data klare for Excel':'Åpne en plan for å se rapporter.';repDraw(true);return}
  const pip=pipActive();useView(map?'map':pip?'pip':mvKind);wrap.classList.toggle('pip',pip);$('#pipgrip').hidden=!pip;$('#pipbar').hidden=!pip;$('#tpip').hidden=m!=='tl'||!TP;
  cv.hidden=m!=='tl';mc.hidden=!(map||pip);gc.hidden=!gan;mbar.hidden=!map||!TP;resize();
  $('#layout').hidden=!TP;$('#layout').disabled=m!=='tl';$('#layout').title=m==='tl'?'Location layout':'Layout gjelder bare Time-location';visOff(map?'Vis-valgene gjelder Time-location og Gantt':'');pdfOff(map,'PDF finnes ikke for Kart ennå. Bruk Time-location med kartpanel.');$('#gcols').hidden=!gan;
  $('#tnames').hidden=gan;$('#tlab').closest('label').hidden=gan;
  document.querySelectorAll('footer .lg').forEach(e=>e.hidden=map);
  tip.style.display='none';
  if(gan){$('#msg').textContent='Hjul i diagrammet: zoom tid · Shift+hjul: rull i tid · Hjul i tabellen: rull · Dra i tabellen: marker celler (Ctrl+C kopierer) · Dra i diagrammet: panorer · Klikk på trekanten: lukk/åpne gruppe · Klikk på kolonnetittel: sorter · Høyreklikk: kopier';gdraw();return}
  if(map){if(!TP){$('#msg').textContent='Åpne en .drproj-, .tpp- eller .xml-fil for å se kartet.';mctx.setTransform(dpr,0,0,dpr,0,0);mctx.fillStyle=css('--bg');mctx.fillRect(0,0,MW,MH);return}
    $('#msg').textContent='Hjul: zoom · Ctrl+hjul: roter · Dra: panorer · Shift+dra: zoom til rute · Klikk: egenskaper · Klikk på kompasset: nord opp';mdraw()}
  else{$('#msg').textContent='Hjul: zoom · Shift+hjul: zoom tid · Alt+hjul: zoom profil · Dra: panorer · Shift+dra: zoom til rute · Høyreklikk: speilvend location';draw()}}
$('#tabTL').onclick=()=>setMode('tl');$('#tabGantt').onclick=()=>setMode('gantt');$('#tabMap').onclick=()=>setMode('map');$('#tabRep').onclick=()=>setMode('rep');
// Faner: én tabulatorstopp, piltaster bytter fane
{const tabs=[...document.querySelectorAll('#tabs [role=tab]')];const sync=()=>tabs.forEach(t=>t.tabIndex=t.getAttribute('aria-selected')==='true'?0:-1);sync();
 new MutationObserver(sync).observe($('#tabs'),{subtree:true,attributes:true,attributeFilter:['aria-selected']});
 $('#tabs').addEventListener('keydown',e=>{const i=tabs.indexOf(document.activeElement);if(i<0)return;let j=null;
  if(e.key==='ArrowRight')j=(i+1)%tabs.length;else if(e.key==='ArrowLeft')j=(i+tabs.length-1)%tabs.length;else if(e.key==='Home')j=0;else if(e.key==='End')j=tabs.length-1;
  if(j==null)return;e.preventDefault();tabs[j].click();tabs[j].focus()})}
// Menyer: piltaster, Home/End, Esc tilbake til knappen
function menuKeys(menu,items){menu.addEventListener('keydown',e=>{const it=items().filter(b=>!b.hidden&&!b.disabled&&b.offsetParent);if(!it.length)return;const i=it.indexOf(document.activeElement.closest('.mi')||document.activeElement);let j=null;
  if(e.key==='ArrowDown')j=i<0?0:(i+1)%it.length;else if(e.key==='ArrowUp')j=i<0?it.length-1:(i+it.length-1)%it.length;else if(e.key==='Home')j=0;else if(e.key==='End')j=it.length-1;
  if(j==null)return;if(document.activeElement.tagName==='SELECT'&&(e.key==='ArrowDown'||e.key==='ArrowUp'))return;e.preventDefault();const t=it[j];(t.matches('label')?t.querySelector('select'):t).focus()})}
const miItems=m=>()=>[...m.querySelectorAll('.mi')];
for(const [mid,bid] of [['#vmenu','#vbtn'],['#gcmenu','#gcols']]){const m=$(mid),b=$(bid);menuKeys(m,miItems(m));
 m.addEventListener('toggle',e=>{b.setAttribute('aria-expanded',e.newState==='open');if(e.newState==='open'&&m._kbd){const f=miItems(m)().find(x=>!x.hidden&&!x.disabled);f&&(f.matches('label')?f.querySelector('select'):f).focus()}m._kbd=false});
 b.addEventListener('keydown',e=>{if(e.key==='ArrowDown'||e.key==='Enter'||e.key===' '){m._kbd=true;if(e.key==='ArrowDown'){e.preventDefault();m.showPopover()}}})}
{const cm=$('#cmenu');menuKeys(cm,miItems(cm))}
// Hjelp-popover med snarveilista
{const h=$('#helpmenu'),b=$('#help');h.addEventListener('beforetoggle',e=>{if(e.newState!=='open')return;h.innerHTML=tipsHtml().replace('<p>Klikk på en aktivitet for å se egenskapene.</p>','<p><b>Mus og tastatur</b></p>')+'<div class="ptips" style="padding-top:0"><h3>Snarveier</h3><dl><dt><kbd>/</kbd></dt><dd>Søk</dd><dt><kbd>?</kbd></dt><dd>Denne hjelpen</dd><dt><kbd>←</kbd> <kbd>→</kbd></dt><dd>Bytt fane (når en fane har fokus)</dd><dt><kbd>↑</kbd> <kbd>↓</kbd></dt><dd>Gå i menyer</dd></dl></div>';
  const r=b.getBoundingClientRect();h.style.top=(r.bottom+6)+'px';h.style.right=Math.max(8,innerWidth-r.right)+'px';h.style.left='auto'});
 h.addEventListener('toggle',e=>b.setAttribute('aria-expanded',e.newState==='open'))}
// Ctrl/Cmd+F = the app's search field (where there is one; Rapport has none, so the browser's own find works there)
addEventListener('keydown',e=>{if(!(e.ctrlKey||e.metaKey)||e.altKey||e.shiftKey||e.key.toLowerCase()!=='f')return;const q_=$('#q');if(q_.disabled||q_.closest('[hidden]')||document.querySelector('dialog[open]'))return;e.preventDefault();q_.focus();q_.select()});
addEventListener('keydown',e=>{if(e.ctrlKey||e.metaKey||e.altKey)return;const t=e.target;if(t.closest&&t.closest('input,select,textarea,[contenteditable],dialog'))return;
 if(e.key==='/'&&!$('#q').disabled&&!$('#q').closest('[hidden]')){e.preventDefault();$('#q').focus()}
 else if(e.key==='?'){e.preventDefault();$('#helpmenu').togglePopover()}});
$('#mdate').addEventListener('input',e=>{mDate=+e.target.value*DAY+12*3600e3;mdraw()});
$('#mtoday').onclick=()=>{mDate=Date.now();$('#mdate').value=Math.round(mDate/DAY);mdraw()};
$('#mplay').onclick=()=>{const b=$('#mplay');if(mPlay){clearInterval(mPlay);mPlay=null;b.innerHTML=PLAYI;b.setAttribute('aria-label','Spill av');return}
  if(!MAP)return;if(mDate>=MAP.t[1]-DAY)mDate=MAP.t[0];b.innerHTML=PAUSEI;b.setAttribute('aria-label','Pause');
  const st=Math.max(1,Math.round((MAP.t[1]-MAP.t[0])/DAY/300));
  mPlay=setInterval(()=>{mDate+=st*DAY;if(mDate>=MAP.t[1]){mDate=MAP.t[1];clearInterval(mPlay);mPlay=null;b.innerHTML=PLAYI;b.setAttribute('aria-label','Spill av')}$('#mdate').value=Math.round(mDate/DAY);mdraw()},80)};
{const v=store.get('dv-bg');if(v)$('#mbg').value=v}
$('#mlayers').addEventListener('click',e=>{const b=e.target.closest('[data-l]');if(!b||!MAP)return;const T=MAP.tiles.find(x=>x.id===b.dataset.l);const h=layerState();h[T.id]=!layerOn(T);pset('layers',JSON.stringify(h));layerBar();mdraw()});
$('#mbg').onchange=e=>{store.set('dv-bg',e.target.value);bgBlocked=false;$('#mnote').textContent='';tiles.forEach((t,k)=>{if(t.bad)tiles.delete(k)});mdraw()};
$('#mimg').onchange=mdraw;
if(window.ResizeObserver)new ResizeObserver(()=>{if(mode==='map')mdraw()}).observe(mbar);
{const sp=$('#mspan');sp.value=store.get('dv-mspan')||'0';if(!sp.value)sp.value='0';const pv=v=>v==='all'?'all':+v;mSpan=pv(sp.value);sp.onchange=()=>{mSpan=pv(sp.value);if(mSpan==='all'&&mPlay)$('#mplay').click();store.set('dv-mspan',sp.value);mdraw()};
 }
{const V={act:$('#mvact'),done:$('#mdone'),stat:$('#mstat')};const set=v=>{mDone=v==='done';mStat=v==='stat';for(const k in V){V[k].setAttribute('aria-pressed',k===v);V[k].classList.toggle('on',k===v)}store.set('dv-mdone',mDone?'1':'0');store.set('dv-mstat',mStat?'1':'0')};
 set(store.get('dv-mstat')==='1'?'stat':store.get('dv-mdone')==='1'?'done':'act');for(const k in V)V[k].onclick=()=>{set(k);mdraw()}}
{const b=$('#mimgb'),cb=$('#mimg');const set=on=>{cb.checked=on;b.setAttribute('aria-pressed',on);b.classList.toggle('on',on);store.set('dv-mimg',on?'1':'0')};set(store.get('dv-mimg')!=='0');b.onclick=()=>{set(!cb.checked);mdraw()}}
{const b=$('#mnames');const set=on=>{mNames=on;b.setAttribute('aria-pressed',on);b.classList.toggle('on',on);store.set('dv-mnames',on?'1':'0')};set(store.get('dv-mnames')!=='0');b.onclick=()=>{set(!mNames);mdraw()}}
{const mp=new Map();let pin=null,down=null;
 mc.addEventListener('wheel',e=>{e.preventDefault();if(!mv)return;const r=mc.getBoundingClientRect(),[px,py]=unrot(e.clientX-r.left,e.clientY-r.top);const x=iMX(px),y=iMY(py);
   if(e.ctrlKey||e.metaKey){mv.r=((mv.r||0)+(e.deltaY||e.deltaX)*.0025)%(2*Math.PI);const [qx,qy]=unrot(e.clientX-r.left,e.clientY-r.top);mv.cx=x-(qx-MW/2)/mv.s;mv.cy=y+(qy-MH/2)/mv.s;mdraw();return}mv.s*=Math.exp(-(e.deltaY||e.deltaX)*.0015);mv.s=Math.max(1e-4,Math.min(200,mv.s));mv.cx=x-(px-MW/2)/mv.s;mv.cy=y+(py-MH/2)/mv.s;mdraw()},{passive:false});
 mc.addEventListener('pointerdown',e=>{const r=mc.getBoundingClientRect();mc.setPointerCapture(e.pointerId);tip.style.display='none';
   if((zmode||e.shiftKey)&&e.isPrimary&&!mp.size){zb={x0:e.clientX-r.left,y0:e.clientY-r.top,x1:e.clientX-r.left,y1:e.clientY-r.top};return}
   down={x:e.clientX,y:e.clientY};mp.set(e.pointerId,{x:e.clientX,y:e.clientY});mc.classList.add('drag');if(mp.size===2){const [a,b]=[...mp.values()];pin=Math.hypot(a.x-b.x,a.y-b.y)}});
 mc.addEventListener('pointermove',e=>{if(!mv)return;const r=mc.getBoundingClientRect(),px=e.clientX-r.left,py=e.clientY-r.top;
   if(zb){zb.x1=px;zb.y1=py;mdraw();return}
   if(mp.has(e.pointerId)){const p=mp.get(e.pointerId);
     if(mp.size===1){const r_=mv.r||0,dx=e.clientX-p.x,dy=e.clientY-p.y,ux=dx*Math.cos(r_)+dy*Math.sin(r_),uy=-dx*Math.sin(r_)+dy*Math.cos(r_);mv.cx-=ux/mv.s;mv.cy+=uy/mv.s;p.x=e.clientX;p.y=e.clientY;mdraw()}
     else{p.x=e.clientX;p.y=e.clientY;const [a,b]=[...mp.values()];const d=Math.hypot(a.x-b.x,a.y-b.y);if(pin&&d>0){mv.s*=d/pin;pin=d;mdraw()}}return}
   if(onNorth(px,py)){if(mHover){mHover=null;mdraw()}mc.style.cursor='pointer';tip.innerHTML=tipCard('Kompass','',[['Roter',(isMac?'Cmd':'Ctrl')+' + hjul'],['Nord opp','Klikk her'],['Tilpass kartet','Dobbeltklikk i kartet']]);
     tip.style.display='block';const tw=tip.offsetWidth;tip.style.left=Math.max(6,Math.min(px-tw+10,MW-tw-6))+'px';tip.style.top=(py+18)+'px';return}mc.style.cursor='';
   const [ux,uy]=unrot(px,py);const h=MAP?mhit(ux,uy):null;if((h&&h.id)!==(mHover&&mHover.id)||h&&h._loc){mHover=h;mdraw()}
   if(mode==='tl'&&pipActive()){const L=h&&h._loc?{id:h.id,st:h.st}:(()=>{const q=MAP?locAt(ux,uy):null;return q?{id:q.l.id,st:q.s}:null})();if((L&&L.id+':'+Math.round(L.st))!==(tlMapSt&&tlMapSt.id+':'+Math.round(tlMapSt.st))){tlMapSt=L;draw()}}
   if(h){const L=h._loc?null:locAt(ux,uy);tip.innerHTML=h._loc?tipCard(h.name,'',[['Profil',nb(h.st,3)]]):tipCard(h.name,h.info.loc,[...taskRows(h),L?['Profil her',nb(L.s,3)]:null],MAP.preds?.get(h.id));
     tip.style.display='block';const tw=tip.offsetWidth,th=tip.offsetHeight;tip.style.left=Math.min(px+14,MW-tw-6)+'px';tip.style.top=(py+16+th>MH?py-th-10:py+16)+'px'}else tip.style.display='none'});
 const up=e=>{const r=mc.getBoundingClientRect();
   if(zb){const b=zb;zb=null;setZ(false);if(e.type==='pointerup'&&Math.abs(b.x1-b.x0)>6&&Math.abs(b.y1-b.y0)>6){const A_=unrot(b.x0,b.y0),B_=unrot(b.x1,b.y1),x0=iMX(Math.min(A_[0],B_[0])),x1=iMX(Math.max(A_[0],B_[0])),y0=iMY(Math.max(A_[1],B_[1])),y1=iMY(Math.min(A_[1],B_[1]));mv={cx:(x0+x1)/2,cy:(y0+y1)/2,s:Math.min(MW/(x1-x0),MH/(y1-y0)),r:mv.r||0}}mdraw();return}
   if(down&&e.type==='pointerup'&&mp.size===1&&Math.hypot(e.clientX-down.x,e.clientY-down.y)<5&&onNorth(e.clientX-r.left,e.clientY-r.top)){if(mv)mv.r=0;mdraw()}
   else if(down&&e.type==='pointerup'&&mp.size===1&&Math.hypot(e.clientX-down.x,e.clientY-down.y)<5&&MAP){const h=mhit(...unrot(e.clientX-r.left,e.clientY-r.top));pipNoFocus=true;select(h,(e.ctrlKey||e.metaKey)&&!(h&&h._loc));pipNoFocus=false}
   down=null;mp.delete(e.pointerId);if(mp.size<2)pin=null;if(!mp.size)mc.classList.remove('drag')};
 mc.addEventListener('pointerup',up);mc.addEventListener('pointercancel',up);
 mc.addEventListener('pointerleave',()=>{if(tlMapSt){tlMapSt=null;draw()}if(mHover){mHover=null;mdraw()}tip.style.display='none'});
 mc.addEventListener('dblclick',()=>{if(pipActive())pipFocus('btn');else mfit();mdraw()});}

// theme + colour-blind help (Vis → Utseende)
{applyLook();const th=$('#ttheme'),cv=$('#tcvd');th.value=store.get('dv-theme')||'auto';cv.value=store.get('dv-cvd')||'';
 th.onchange=()=>{store.set('dv-theme',th.value);applyLook();requestAnimationFrame(redrawAll)};cv.onchange=()=>{store.set('dv-cvd',cv.value);applyLook()};
 matchMedia('(prefers-color-scheme: dark)').addEventListener('change',()=>requestAnimationFrame(redrawAll))}

/* ---------- saved views («utsnitt») in Time-location: per project, per layout (Magnus: hard to get back to a zoom that isn't «vis alt») ---------- */
const vwGet=()=>{try{const a=JSON.parse(pget('views')||'[]');return Array.isArray(a)?a:[]}catch{return []}};
const vwPut=a=>pset('views',JSON.stringify(a));
function vwName(v){const MN=['jan','feb','mar','apr','mai','jun','jul','aug','sep','okt','nov','des'],d=t=>MN[new Date(t).getUTCMonth()]+' '+new Date(t).getUTCFullYear();const a=d(v.t0),b=d(v.t1);return a===b?a:a+' – '+b}
function vwGo(o){if(!TP)return;if(o.lay!==lsel.value&&[...lsel.options].some(x=>x.value===o.lay)){lsel.value=o.lay;showLayout(o.lay)}view={...o.v};draw();$('#viewsm').hidePopover()}
function vwRender(){const m=$('#viewsm'),A=vwGet(),cur=A.filter(o=>o.lay===lsel.value),oth=A.filter(o=>o.lay!==lsel.value),lname=id=>[...lsel.options].find(x=>x.value===id)?.textContent||'annen layout';
  const row=o=>`<li><button type="button" class="vo" data-id="${esc(o.id)}"><span class="fn">${esc(o.name)}</span><span class="fp">${esc(vwName(o.v))}${o.lay!==lsel.value?' · '+esc(lname(o.lay)):''}</span></button><button type="button" class="vx" data-x="${esc(o.id)}" aria-label="Slett ${esc(o.name)}" title="Slett utsnittet"><svg class="ic" viewBox="0 0 20 20" aria-hidden="true"><path d="m5 5 10 10M15 5 5 15"/></svg></button></li>`;
  m.innerHTML=`<div class="rh"><b>Lagrede utsnitt</b><span>Zoom og panorering i Time-location, lagret for dette prosjektet.</span></div>`+
    (cur.length?`<ul>${cur.map(row).join('')}</ul>`:'<p class="pe">Ingen lagrede utsnitt i denne layouten ennå.</p>')+(oth.length?`<div class="vh">Andre layouter</div><ul>${oth.map(row).join('')}</ul>`:'')+
    `<form class="vs"><input id="vname" aria-label="Navn på utsnittet" placeholder="${esc(vwName(view))}" maxlength="60"><button class="btn primary" type="submit">Lagre utsnittet</button></form>`;
  m.querySelector('form').onsubmit=e=>{e.preventDefault();const n=$('#vname').value.trim()||vwName(view),a=vwGet();a.push({id:Date.now().toString(36)+Math.random().toString(36).slice(2,5),name:n,lay:lsel.value,v:{x0:view.x0,x1:view.x1,t0:view.t0,t1:view.t1},t:Date.now()});vwPut(a);vwRender();$('#msg').textContent=`Lagret utsnittet «${n}»`};
  m.onclick=e=>{const x=e.target.closest('[data-x]'),o=e.target.closest('[data-id]');
    if(x){if(!x.classList.contains('armed')){m.querySelectorAll('.vx.armed').forEach(b=>{b.classList.remove('armed');b.innerHTML=b.dataset.ic});x.dataset.ic=x.innerHTML;x.classList.add('armed');x.textContent='Slett?';x.title='Klikk igjen for å slette';return}
      vwPut(vwGet().filter(v=>v.id!==x.dataset.x));vwRender();return}
    if(o){const it=vwGet().find(v=>v.id===o.dataset.id);if(it)vwGo(it)}}}
$('#views').onclick=()=>{const m=$('#viewsm'),b=$('#views');if(m.matches(':popover-open')){m.hidePopover();return}if(!TP||!view)return;vwRender();m.showPopover();const r=b.getBoundingClientRect();m.style.top=(r.bottom+6)+'px';m.style.left=Math.max(8,Math.min(r.left,innerWidth-m.offsetWidth-8))+'px';$('#vname').focus()};

// «Oppsett» in the app bar: the visible home of Lagre/Hent oppsett (the buttons also stay under Speilvending)
$('#setbtn').onclick=()=>{const m=$('#setm'),b=$('#setbtn');if(m.matches(':popover-open')){m.hidePopover();return}m.showPopover();const r=b.getBoundingClientRect();m.style.top=(r.bottom+6)+'px';m.style.left=Math.max(8,Math.min(r.left,innerWidth-m.offsetWidth-8))+'px';$('#setsave').disabled=!TP;$('#setsave').title=TP?'':'Åpne en plan først'};
$('#setsave').onclick=()=>{$('#setm').hidePopover();$('#osave').click()};$('#setload').onclick=()=>{$('#setm').hidePopover();$('#oload').click()};
