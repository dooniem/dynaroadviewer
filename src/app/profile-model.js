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
