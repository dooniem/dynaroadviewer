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
