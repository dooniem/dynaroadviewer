/* --- Masseprofil (lengdeprofil): terrain along the main line, per area (first step towards «Masseprofil»).
   Terrain heights come from Kartverket's open elevation API (ws.geonorge.no/hoydedata, no key). Points along each main-line
   centerline are converted from the plan's coordinate system (tpCrs) to UTM 32/33/35 (EPSG:2583x) and fetched 50 at a time.
   Heights are cached in localStorage per project + location, so they are fetched once. The Claude preview blocks external
   requests: this only works on GitHub Pages or a locally opened index.html. --- */
const TERR_API='https://ws.geonorge.no/hoydedata/v1/punkt';
let ppArea=store.get('dv-rparea')||'all',ppHover=null,ppBusy=null;
const ppKey=l=>'dv-terr:'+(projName()||TP?.file||'')+':'+l;
function ppStep(len){return len>20000?20:len>8000?10:5}
function ppCached(name){try{return JSON.parse(localStorage.getItem(ppKey(name))||'null')}catch{return null}}
// sample stations along a main-line location and return UTM33 points (or null if the plan has no known coordinate system)
function ppSamples(c){const proj=MAP?.proj;if(!proj||c.l.cl.length<2)return null;const st=ppStep(c.s1-c.s0),out=[];
  // UTM zone by longitude, as Kartverket accepts 25832 / 25833 / 25835 (keeps the projection accurate in the west and east)
  const lon0=proj.inv(c.l.cl[0][1],c.l.cl[0][2])[1],ks=lon0<12?25832:lon0<24?25833:25835,u=tpCrs(String(ks));
  for(let s=c.s0;s<c.s1+st/2;s+=st){const v=Math.min(s,c.s1),[x,y]=clAt(c.l.cl,v),[lat,lon]=proj.inv(x,y),[e,n]=u.fwd(lat,lon);out.push({st:v,e:Math.round(e*100)/100,n:Math.round(n*100)/100})}out.ks=ks;return out}
async function ppFetch(chain,onProg){const todo=chain.filter(c=>!ppCached(c.name));let done=0,total=0;const jobs=[];
  for(const c of todo){const S=ppSamples(c);if(!S)throw new Error('Planen mangler et kjent koordinatsystem ('+(MAP?.crs||'ukjent')+')');total+=S.length;jobs.push({c,S,z:new Array(S.length).fill(null),src:new Set()})}
  const batches=[];jobs.forEach(j=>{for(let i=0;i<j.S.length;i+=50)batches.push({j,i,ks:j.S.ks,pts:j.S.slice(i,i+50)})});
  const run=async b=>{const q=encodeURIComponent(JSON.stringify(b.pts.map(p=>[p.e,p.n])));let res;
    try{res=await fetch(`${TERR_API}?koordsys=${b.ks}&geojson=false&punkter=${q}`)}catch(e){throw new Error('Fikk ikke kontakt med Kartverkets høydedata. Forhåndsvisningen i Claude stenger for eksterne tjenester; åpne vieweren fra GitHub Pages eller som lokal fil.')}
    if(!res.ok)throw new Error('Kartverket svarte '+res.status);const js=await res.json(),P=js.punkter||js.points||[];
    P.forEach((p,k)=>{const z=p.z??p.hoyde??null;b.j.z[b.i+k]=z==null||!isFinite(+z)?null:+z;if(p.datakilde)b.j.src.add(p.datakilde)});done+=b.pts.length;onProg&&onProg(done,total)};
  for(let k=0;k<batches.length;k+=4)await Promise.all(batches.slice(k,k+4).map(run));
  jobs.forEach(j=>{const pts=j.S.map((p,i)=>[p.st,j.z[i]]).filter(p=>p[1]!=null);localStorage.setItem(ppKey(j.c.name),JSON.stringify({t:Date.now(),src:[...j.src],step:ppStep(j.c.s1-j.c.s0),pts}))});
  return jobs.length}
// the profile's own «X»: the main line (repLast.X), or one side road / other location on its own, along its own stations
function ppX(){const X=repLast?.X;if(!X||!String(ppArea).startsWith('loc:'))return X;const nm=ppArea.slice(4),l=MAP?.locs?.find(l=>l.name===nm&&l.cl.length>1);if(!l)return X;
  const ss=l.cl.map(p=>p[0]),s0=Math.min(...ss),s1=Math.max(...ss),c={id:l.id,name:l.name,l,s0,s1,base:0,rev:false};
  return {chain:[c],pos:(n,st)=>n===l.name&&st!==''&&st!=null&&isFinite(+st)?Math.max(0,Math.min(s1-s0,+st-s0)):null,tot:s1-s0,bounds:[0,s1-s0],cuts:[],areas:[{name:l.name}],skip:X.skip,split:true,single:true}}
function ppBar(){const X0=repLast?.X,bar=$('#rppbar');if(!X0?.chain?.length){bar.innerHTML='';return}
  const mainN=new Set(X0.chain.map(c=>c.name)),side=[...new Set((repLast?.B?.side||[]).flat())],others=(MAP?.locs||[]).filter(l=>l.cl.length>1&&l.name&&!mainN.has(l.name)&&!X0.skip.includes(l.name)).map(l=>l.name);
  const sideL=side.filter(n=>others.includes(n)).sort((a,b)=>a.localeCompare(b,'nb',{numeric:true})),restL=others.filter(n=>!side.includes(n)).sort((a,b)=>a.localeCompare(b,'nb',{numeric:true}));
  if(String(ppArea).startsWith('loc:')?!others.includes(ppArea.slice(4)):ppArea!=='all'&&!(+ppArea<X0.bounds.length-1))ppArea='all';
  const X=ppX(),have=X.chain.filter(c=>ppCached(c.name)).length,all=X.chain.length;
  bar.innerHTML=`<select id="ppsel" aria-label="Område eller location i masseprofilet"><optgroup label="Hovedlinja"><option value="all">Hele hovedlinja</option>${X0.areas.map((a,i)=>i<X0.bounds.length-1?`<option value="${i}">${esc(a.name)}</option>`:'').join('')}</optgroup>${sideL.length?`<optgroup label="Sideveger">${sideL.map(n=>`<option value="loc:${esc(n)}">${esc(n)}</option>`).join('')}</optgroup>`:''}${restL.length?`<optgroup label="Andre locations">${restL.map(n=>`<option value="loc:${esc(n)}">${esc(n)}</option>`).join('')}</optgroup>`:''}</select>
    <span>${ppBusy?esc(ppBusy):have===all?'Terreng: Kartverket høydedata':have?`Terreng for ${have} av ${all} locations`:X.single?'Ingen terrengdata for denne locationen ennå':'Ingen terrengdata ennå'}</span><span class="grow"></span>
 ${X.single?'':`<label class="ppchk"><input type="checkbox" id="ppsv" ${ppSv?'checked':''}> Sideveger</label><label class="ppchk" ${ppSv?'':'hidden'}><input type="checkbox" id="ppsvn" ${ppSvN?'checked':''}> Navn</label>`}
    <label class="ppchk"><input type="checkbox" id="ppk" ${ppKon?'checked':''}> Konstruksjoner</label><select id="ppkv" aria-label="Plassering av kulverter" ${ppKon?'':'hidden'}><option value="bunn">Kulvert i bunn av fyllingen</option><option value="topp">Kulvert i flukt med traubunn</option></select>
    <label class="ppchk"><input type="checkbox" id="ppov" ${ppOver?'checked':''}> Lag over traubunn</label>
    ${ppBusy?'':`<button type="button" class="btn" id="ppget">${have===all?'Hent terreng på nytt':'Hent terreng'}</button>`}`;
  const sv=$('#ppsv');if(sv){sv.onchange=e=>{ppSv=e.target.checked;store.set('dv-ppsv',ppSv?'1':'0');ppBar();ppDraw()};$('#ppsvn').onchange=e=>{ppSvN=e.target.checked;store.set('dv-ppsvn',ppSvN?'1':'0');ppDraw()}}
  $('#ppk').onchange=e=>{ppKon=e.target.checked;store.set('dv-ppk',ppKon?'1':'0');ppBar();ppDraw()};const kv=$('#ppkv');kv.value=ppKulv;kv.onchange=()=>{ppKulv=kv.value;store.set('dv-ppkv',ppKulv);ppDraw()};
  $('#ppov').onchange=e=>{ppOver=e.target.checked;store.set('dv-ppov',ppOver?'1':'0');ppDraw()};
  const s=$('#ppsel');s.value=String(ppArea);s.onchange=()=>{ppArea=s.value;store.set('dv-rparea',ppArea);ppBar();ppDraw()};
  const g=$('#ppget');if(g)g.onclick=async()=>{if(have===all)X.chain.forEach(c=>localStorage.removeItem(ppKey(c.name)));ppBusy='Henter terreng …';ppBar();
    try{const n=await ppFetch(X.chain,(d,t)=>{ppBusy=`Henter terreng … ${Math.round(d/t*100)} %`;const sp=$('#rppbar span');if(sp)sp.textContent=ppBusy});repNote(n?'Terrenghøyder hentet fra Kartverket':'Terrenget var allerede hentet')}
    catch(e){repNote(e.message)}finally{ppBusy=null;ppBar();ppDraw()}};
  const Mo=ppModel(X),tun=Mo.tun.v>0?' Tunnelen er tegnet som et hull med såle på traubunn og høyde lik tverrsnittet delt på bredden.':'';
  $('#rppcap').innerHTML=`<span class="pplg">${Object.entries(PPC).filter(([k])=>k!=='ov'||ppOver).map(([k,[n,c]])=>`<span><i style="background:${c}${k==='tun'?';outline:1px solid #888':''}${k==='hs'?';background-image:repeating-linear-gradient(135deg,#fff8 0 1px,transparent 1px 4px)':''}"></i>${n}</span>`).join('')}<span><i class="tb"></i>Traubunn</span><span><i class="tb est"></i>Anslått</span>${ppSv&&!X.single?'<span><i style="width:7px;height:7px;border-radius:50%;background:#2f6fdf"></i>Sideveg som krysser</span><span><i style="height:3px;background:#2f6fdf"></i>Sideveg langs linja</span>':''}</span> Volum per meter delt på bredden til locationen, med skråning 1:1,5 i fylling, 1:2 i jord og 10:1 i fjell. Vegetasjon er et 20 cm topplag. Høyden er overdrevet.${X.chain.some(c=>!ppCached(c.name))?' Uten høydedata ligger traubunn flatt på 0, og terrenget (stiplet) er utledet fra massene: skjæring over linja, fylling under.':''}${tun}`}
// terrain as [[pos,z]] along the main line, between a and b (positions)
function ppTerrain(X,a,b,bins){const out=[];X.chain.forEach(c=>{const T=ppCached(c.name);if(!T){const pts=(bins||[]).filter(x=>x.c===c&&x.p>=a-1e-6&&x.p<=b+1e-6).map(x=>[x.p,x.z]);if(pts.length)out.push({c,pts,est:true});return}const seg=[];T.pts.forEach(([st,z])=>{const p=X.pos(c.name,st);if(p!=null&&p>=a-1e-6&&p<=b+1e-6)seg.push([p,z])});seg.sort((u,v)=>u[0]-v[0]);if(seg.length)out.push({c,pts:seg})});return out}
/* --- the mass model: volumes per metre in short bins along the main line, stacked into layers, and a traubunn line ---
   Classes come from material names (Statens vegvesen process codes) and mass usage. Depth from area per metre with the
   location width as bottom width and fixed side slopes (horizontal per vertical): fill 1:1,5, soil 1:2, rock 10:1. */
const PPC={tun:['Tunnel','#fbfbfd'],hs:['Halvskjæring','#8f8aa8'],veg:['Vegetasjon','#6f9a4c'],myr:['Myr','#5f4b32'],jo:['Jord / løsmasser','#c69c5d'],fj:['Fjell','#7d828c'],fst:['Steinfylling','#9fb0c9'],fjo:['Jordfylling','#ddc48f'],ov:['Lag over traubunn','#3d4250']};
const PPS={fill:1.5,soil:2,rock:.1,veg:.2};
let ppSv=store.get('dv-ppsv')!=='0',ppSvN=store.get('dv-ppsvn')!=='0',ppKon=store.get('dv-ppk')!=='0',ppKulv=store.get('dv-ppkv')||'bunn',ppKons=[],ppOver=store.get('dv-ppov')==='1',ppHit=null,ppBodies=[],PPM=null;
function ppClass(name,usage){const n=String(name||'').toLowerCase().trim();if(usage!=='Cut'&&usage!=='Fill')return null;
  if(/tunnel|\bt-n\d|^32(\.|\s|$)/.test(n))return 'tun';
  if(usage==='Cut'){if(/vegetasjon|matjord|^21\./.test(n))return 'veg';if(/myr|masseutskift/.test(n))return 'myr';if(/fjell|berg|alunskifer|^22(\.|\s|$)/.test(n))return 'fj';return 'jo'}
  if(/forsterk|bærelag|bindlag|slitelag|asfalt|frostsikr|^[567]\d(\.|\s|$)/.test(n))return 'ov';if(/jord|løsmass|matjord/.test(n))return 'fjo';return 'fst'}
const ppH=(A,w,s)=>A<=0?0:s<1e-6?A/w:(-w+Math.sqrt(w*w+4*s*A))/(2*s);
function ppModel(X){const key=[repLast?.r?.id,JSON.stringify(TP.fl?.rep||''),X.chain.map(c=>c.name+(ppCached(c.name)?.t||0)).join('|'),X.skip.join('|')].join('#');if(PPM?.key===key&&PPM.src===repLast)return PPM;
  const A=TP.A,get=k=>A.by.get(k),M=tpMatInfo(A),keep=repKeep(),ex=new Set(X.skip),bins=[],tun={v:0,u:''};
  X.chain.forEach(c=>{if(ex.has(c.name))return;const len=c.s1-c.s0,dx=Math.max(1,len/Math.max(50,Math.min(1200,len/2))),n=Math.max(1,Math.ceil(len/dx)),T=ppCached(c.name)?.pts||[];
    const zAt=st=>{if(!T.length)return null;if(st<=T[0][0])return T[0][1];for(let i=1;i<T.length;i++)if(st<=T[i][0]){const f=(st-T[i-1][0])/((T[i][0]-T[i-1][0])||1);return T[i-1][1]+(T[i][1]-T[i-1][1])*f}return T.at(-1)[1]};
    for(let k=0;k<n;k++){const s0=c.s0+k*len/n,s1=c.s0+(k+1)*len/n,m=(s0+s1)/2;bins.push({c,s0,s1,len:s1-s0,p:X.pos(c.name,m),z:zAt(m),w:+c.l.width>0?+c.l.width:10,a:{},t:{}})}});
  const byLoc=new Map();bins.forEach((b,i)=>{if(!byLoc.has(b.c.id))byLoc.set(b.c.id,[]);byLoc.get(b.c.id).push(b)});
  tpLeaves(A).forEach(t=>{if(keep&&!keep(t))return;const L=byLoc.get(t.location);if(!L)return;const m=get(t.material),info=m&&M.get(m.name),cl=info&&ppClass(m.name,info.usage);if(!cl)return;
    (t.intervals||[]).forEach(v=>{const lo=Math.min(v[0],v[1]),hi=Math.max(v[0],v[1]),q=+v[2]||0;if(hi<=lo||!q)return;if(cl==='tun'){tun.v+=q*(hi-lo);tun.u=info.unit}
      L.forEach(b=>{const o=Math.min(hi,b.s1)-Math.max(lo,b.s0);if(o<=0)return;b.a[cl]=(b.a[cl]||0)+q*o/b.len;(b.t[cl]=b.t[cl]||new Set()).add(t._id);b.u=b.u||{};b.u[cl]=info.unit})})});
  bins.sort((u,v)=>u.p-v.p);
  // layers and traubunn per bin
  // no terrain (no coordinates, or no height data): keep traubunn flat at 0 and put the ground where the masses say it is:
  // cuts rise above the line, fills hang below it. The ground line is then drawn dashed as «utledet».
  bins.forEach(b=>{if(b.z!=null)return;const a=b.a,w=b.w,sf=(a.myr||0)+(a.jo||0),F=(a.fst||0)+(a.fjo||0),v=a.veg?.2:0,dS=ppH(sf,w,PPS.soil),dR=ppH(a.fj||0,w+2*PPS.soil*dS,PPS.rock),hF=ppH(F,w,PPS.fill);
    b.zd=true;b.z=a.fj&&F?v+dS+(dR-hF)/2:F?v+dS-hF:(a.fj||sf||a.veg)?v+dS+dR:0});
  bins.forEach(b=>{const a=b.a,w=b.w,z=b.z??0,soft=(a.myr||0)+(a.jo||0),F=(a.fst||0)+(a.fjo||0),dv=a.veg?Math.min(.2,ppH(a.veg,w,PPS.soil)||.2):0;
    const dMyr=ppH(a.myr||0,w,PPS.soil),dSoft=ppH(soft,w,PPS.soil),dRock=ppH(a.fj||0,w+2*PPS.soil*dSoft,PPS.rock);b.L={};
    const top=z,veg0=top,veg1=top-(a.veg?.2:0);if(a.veg)b.L.veg=[veg0,veg1];
    if(a.myr)b.L.myr=[veg1,veg1-dMyr];if(a.jo)b.L.jo=[veg1-dMyr,veg1-dSoft];
    const rockTop=veg1-dSoft;if(a.fj)b.L.fj=[rockTop,rockTop-dRock];
    if(F&&a.fj){b.hs=true;b.tb=null}else if(F){const base=veg1-dSoft;b.tb=base+ppH(F,w,PPS.fill)}else if(a.fj||soft||a.veg){b.tb=a.fj?rockTop-dRock:veg1-dSoft}else b.tb=null;
    b.F=F});
  // traubunn where unknown (no masses, or halvskjæring): straight line between the nearest known bins
  const known=bins.map((b,i)=>b.tb!=null?i:-1).filter(i=>i>=0);bins.forEach((b,i)=>{b.est=b.tb==null;if(!b.est)return;const L=known.filter(k=>k<i).at(-1),R=known.find(k=>k>i);
    if(L!=null&&R!=null){const f=(b.p-bins[L].p)/((bins[R].p-bins[L].p)||1);b.tb=bins[L].tb+(bins[R].tb-bins[L].tb)*f}else if(L!=null)b.tb=bins[L].tb;else if(R!=null)b.tb=bins[R].tb;else b.tb=b.z});
  // light smoothing of traubunn (a road line is smooth)
  const sm=bins.map((b,i)=>{let s=0,n=0;for(let k=Math.max(0,i-2);k<=Math.min(bins.length-1,i+2);k++){if(bins[k].c!==b.c)continue;s+=bins[k].tb;n++}return s/n});bins.forEach((b,i)=>b.tb=sm[i]);
  // halvskjæring: rock down to traubunn, fill up to traubunn from below; plain fill: fill body from the dug bottom up to traubunn
  bins.forEach(b=>{const a=b.a;if(b.hs){const top=b.L.fj?b.L.fj[0]:(b.z??0);delete b.L.fj;b.L.hs=[Math.max(top,b.tb),Math.min(top,b.tb)];b.a.hs=1;b.t.hs=new Set([...(b.t.fj||[]),...(b.t.fst||[]),...(b.t.fjo||[])])}
    else if(b.F){const lo=(b.z??0)-(a.veg?.2:0)-ppH((a.myr||0)+(a.jo||0),b.w,PPS.soil),fc=(a.fst||0)>=(a.fjo||0)?'fst':'fjo';b.L[fc]=[b.tb,lo]}
    if(a.ov)b.L.ov=[b.tb+ppH(a.ov,b.w,PPS.fill),b.tb];
    // tunnel: a hole in the rock, floor on traubunn, height = cross-section / width
    if(a.tun)b.L.tun=[b.tb+a.tun/b.w,b.tb]});
  // constructions: blocks named with a K-number, or bridges, culverts, wildlife crossings and portals (by task or material name)
  const K=new Map(),kRe=/\bK\s?-?(\d{3})\b/i,tRe=t=>/vilt|fauna/.test(t)?'vilt':/kulvert|culvert|stikkrenne|rørgjennomf/.test(t)?'kulv':/\bbru\b|\bbro\b|bridge|\bbru[a-zæøå]/.test(t)?'bru':/portal/.test(t)?'port':null;
  tpLeaves(A).forEach(t=>{if(keep&&!keep(t))return;const c=X.chain.find(c=>c.id===t.location);if(!c||ex.has(c.name))return;const nm=tpTaskName(t,get)||'',mn=get(t.material)?.name||'',n=nm.toLowerCase();
    const st=(t.intervals||[]).flatMap(v=>[+v[0],+v[1]]).filter(isFinite);if(!st.length)return;const span=Math.max(...st)-Math.min(...st);
    // by material only for short blocks (a «Bru» material on a task over the whole tunnel is not a bridge)
    const kn=nm.match(kRe),ty=tRe(n)||(!/montasje|arbeid|rigg|sikring|komplett|mobil|slakk/.test(n)&&span<=Math.min(500,(c.s1-c.s0)*.3)&&tRe(mn.toLowerCase()));if(!kn&&!ty)return;const key=kn?'K'+kn[1]:c.name+'|'+nm;
    const k=K.get(key)||{key,name:nm,kno:kn?'K'+kn[1]:'',type:ty||'konstr',c,s0:Infinity,s1:-Infinity,tasks:new Set()};k.s0=Math.min(k.s0,...st);k.s1=Math.max(k.s1,...st);k.tasks.add(t._id);if(!k.type||k.type==='konstr')k.type=ty||'konstr';K.set(key,k)});
  const kons=[...K.values()].map(k=>{const p0=X.pos(k.c.name,k.s0),p1=X.pos(k.c.name,k.s1);return p0==null||p1==null?null:{...k,p0:Math.min(p0,p1),p1:Math.max(p0,p1)}}).filter(Boolean);
  // side roads joining the main line (Intersection in the file): crossing ones as a point at the junction, ones that run along the main line as a line under traubunn
  const sroads=[];if(!X.single){const near=(x,y)=>{let best=null;X.chain.forEach(c=>{const cl=c.l.cl;for(let i=1;i<cl.length;i++){const ax=cl[i-1][1],ay=cl[i-1][2],dx=cl[i][1]-ax,dy=cl[i][2]-ay,L2=dx*dx+dy*dy;let t=L2?((x-ax)*dx+(y-ay)*dy)/L2:0;t=Math.max(0,Math.min(1,t));
      const d=Math.hypot(x-ax-t*dx,y-ay-t*dy);if(!best||d<best.d)best={d,c,st:cl[i-1][0]+(cl[i][0]-cl[i-1][0])*t,dir:Math.atan2(dy,dx)}}});return best};
    [...A.by.values()].forEach(o=>{if(o._cls!=='domain__Intersection')return;const c=X.chain.find(c=>c.id===o.locationTo);const sl=MAP?.locById?.get(o.parent);if(!c||!sl||ex.has(sl.name)||X.chain.some(q=>q.id===sl.id)||sroads.some(q=>q.id===sl.id))return;
      const p=X.pos(c.name,+o.stationTo);if(p==null)return;const w=Math.max(15,(+c.l.width||10)/2+10);let lo=Infinity,hi=-Infinity,along=0;
      if(sl.cl.length>1){const hits=sl.cl.map(q=>near(q[1],q[2])).filter(h=>h&&h.d<w);hits.forEach(h=>{const hp=X.pos(h.c.name,h.st);if(hp!=null){lo=Math.min(lo,hp);hi=Math.max(hi,hp)}});along=isFinite(lo)?hi-lo:0}
      sroads.push({name:sl.name,id:sl.id,p,lo:along>40?lo:p,hi:along>40?hi:p,along:along>40})})}
  PPM={key,src:repLast,bins,tun,kons,sroads};return PPM}
// bodies: runs of neighbouring bins that hold the same class (one rock knoll, one whole fill), regardless of how the plan splits the tasks
function ppBodiesOf(bins){const out=[];Object.keys(PPC).forEach(cl=>{let cur=null;bins.forEach((b,i)=>{const L=b.L[cl];const prev=bins[i-1];const cont=cur&&prev&&prev.L[cl]&&Math.abs(b.p-prev.p)<(b.len+prev.len)*1.01;
    if(L&&L[0]-L[1]>1e-3){if(!cont){cur={cl,bins:[],tasks:new Set(),vols:{}};out.push(cur)}cur.bins.push(b);(cl==='hs'?['fj','fst','fjo']:[cl]).forEach(k=>{if(b.a[k]){const key=PPC[k][0]+'|'+(b.u?.[k]||'m3');cur.vols[key]=(cur.vols[key]||0)+b.a[k]*b.len}});(b.t[cl]||[]).forEach(id=>cur.tasks.add(id))}else cur=null})});return out}
function ppDraw(o){const X=ppX();const c=o?.c||$('#rpprof');if(!c||!X?.chain?.length||(!o&&$('#rpprw').hidden))return;
  let W,H,d;if(o){W=o.w;H=o.h;d=o.sc}else{const r=c.getBoundingClientRect();if(r.width<60)return;W=r.width;H=r.height;d=devicePixelRatio||1;if(c.width!==Math.round(W*d)||c.height!==Math.round(H*d)){c.width=Math.round(W*d);c.height=Math.round(H*d)}}
  const g=c.getContext('2d');g.setTransform(d,0,0,d,0,0);g.fillStyle=css('--bg');g.fillRect(0,0,W,H);const ink=css('--ink'),mute=css('--mute'),line=css('--line');
  const ai=ppArea==='all'||X.single?-1:+ppArea,a=ai<0?0:X.bounds[ai],b=ai<0?X.tot:X.bounds[ai+1],Mo=ppModel(X),bins=Mo.bins.filter(x=>x.p>=a-1e-6&&x.p<=b+1e-6),T=ppTerrain(X,a,b,Mo.bins);
  const hasT=T.some(s=>!s.est);
  let z0=Infinity,z1=-Infinity;const ext=v=>{if(v!=null&&isFinite(v)){z0=Math.min(z0,v);z1=Math.max(z1,v)}};T.forEach(s=>s.pts.forEach(p=>ext(p[1])));
  bins.forEach(x=>{ext(x.tb);Object.entries(x.L).forEach(([k,L])=>{if(k==='ov'&&!ppOver)return;ext(L[0]);ext(L[1])})});
  if(!isFinite(z0)){g.fillStyle=mute;g.font='12px Inter,sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText('Ingen masser på hovedlinja i dette området.',W/2,H/2);ppBodies=[];return}
  const pad=Math.max(2,(z1-z0)*.1);z0-=pad;z1+=pad;
  const l=56,rr=12,t=14,bm=34,pw=W-l-rr,ph=H-t-bm,sx=p=>l+(p-a)/((b-a)||1)*pw,sy=z=>t+(z1-z)/((z1-z0)||1)*ph;
  const step=(()=>{const raw=(z1-z0)/4,p=10**Math.floor(Math.log10(raw)),m=raw/p;return (m<1.5?1:m<3.5?2:m<7.5?5:10)*p})();g.textAlign='right';g.textBaseline='middle';g.font='11px Inter,sans-serif';
  for(let v=Math.ceil(z0/step)*step;v<=z1;v+=step){const y=Math.round(sy(v))+.5;g.fillStyle=line;g.fillRect(l,y,pw,.6);g.fillStyle=mute;g.fillText(v.toLocaleString('nb-NO'),l-6,y)}
  g.save();g.translate(12,t+ph/2);g.rotate(-Math.PI/2);g.textAlign='center';g.fillText(hasT?'kote (moh.)':'høyde over traubunn (m)',0,0);g.restore();
  g.save();g.beginPath();g.rect(l,t,pw,ph);g.clip();
  // terrain ground
  T.forEach(s=>{g.beginPath();g.moveTo(sx(s.pts[0][0]),t+ph);s.pts.forEach(p=>g.lineTo(sx(p[0]),sy(p[1])));g.lineTo(sx(s.pts.at(-1)[0]),t+ph);g.closePath();g.fillStyle=css('--panel');g.fill()});
  // bodies
  ppBodies=ppBodiesOf(bins).filter(B=>B.cl!=='ov'||ppOver);
  const poly=B=>{const pts=[];B.bins.forEach(x=>{pts.push([sx(x.p-x.len/2),sy(x.L[B.cl][0])],[sx(x.p+x.len/2),sy(x.L[B.cl][0])])});for(let i=B.bins.length-1;i>=0;i--){const x=B.bins[i];pts.push([sx(x.p+x.len/2),sy(x.L[B.cl][1])],[sx(x.p-x.len/2),sy(x.L[B.cl][1])])}return pts};
  ppBodies.forEach(B=>{B.poly=poly(B);g.beginPath();B.poly.forEach((p,i)=>i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1]));g.closePath();const col=PPC[B.cl][1];g.fillStyle=B.cl==='tun'?col:col+(ppHit===B?'':'cc');g.fill();if(B.cl==='hs'){g.save();g.clip();g.strokeStyle='#ffffffaa';g.lineWidth=1;const bb=B.poly.reduce((m,p)=>[Math.min(m[0],p[0]),Math.min(m[1],p[1]),Math.max(m[2],p[0]),Math.max(m[3],p[1])],[1e9,1e9,-1e9,-1e9]);for(let x=bb[0]-(bb[3]-bb[1]);x<bb[2];x+=6){g.beginPath();g.moveTo(x,bb[3]);g.lineTo(x+(bb[3]-bb[1]),bb[1]);g.stroke()}g.restore()}if(ppHit===B||B.cl==='tun'){g.strokeStyle=B.cl==='tun'&&ppHit!==B?mute:ink;g.lineWidth=ppHit===B?1.5:1;g.stroke()}});
  // terrain line on top
  T.forEach(s=>{g.beginPath();s.pts.forEach((p,i)=>i?g.lineTo(sx(p[0]),sy(p[1])):g.moveTo(sx(p[0]),sy(p[1])));g.setLineDash(s.est?[3,3]:[]);g.strokeStyle=mute;g.lineWidth=1.2;g.stroke();g.setLineDash([])});
  // traubunn: solid where computed from the masses, dashed where estimated (no masses / halvskjæring)
  {let run=null;const flush=()=>{if(run&&run.pts.length>1){g.beginPath();run.pts.forEach((q,i)=>i?g.lineTo(q[0],q[1]):g.moveTo(q[0],q[1]));g.setLineDash(run.est?[6,4]:[]);g.strokeStyle='#111318';g.lineWidth=2.4;g.stroke()}};
    bins.forEach((v,i)=>{const u=bins[i-1],gap=u&&Math.abs(v.p-u.p)>(u.len+v.len),q=[sx(v.p),sy(v.tb)];if(!run||gap||run.est!==v.est){const last=run&&!gap?run.pts.at(-1):null;flush();run={est:v.est,pts:last?[last]:[]}}run.pts.push(q)});flush();g.setLineDash([])}
  // constructions: bridge deck on traubunn, wildlife crossing on top of the fill, culvert at the bottom of the fill or flush under traubunn
  ppKons=[];if(ppKon)(Mo.kons||[]).forEach(k=>{if(k.p1<a||k.p0>b)return;const inK=bins.filter(x=>x.p>=k.p0-x.len&&x.p<=k.p1+x.len);if(!inK.length)return;
    const tb=inK.reduce((s,x)=>s+x.tb,0)/inK.length,zs=inK.map(x=>x.z).filter(v=>v!=null),zmin=zs.length?Math.min(...zs):tb;let lo,hi,col;
    if(k.type==='bru'){lo=tb;hi=tb+2;col='#3b4a63'}else if(k.type==='vilt'){lo=tb;hi=tb+6;col='#4f7a4a'}else if(k.type==='kulv'){if(ppKulv==='topp'){hi=tb;lo=tb-3}else{lo=zmin;hi=zmin+3}col='#6a5a8c'}else{lo=tb;hi=tb+3;col='#5b6270'}
    const x0=sx(Math.max(a,k.p0)),x1=Math.max(x0+3,sx(Math.min(b,k.p1))),y0=sy(hi),y1=sy(lo);
    if(k.type==='bru'){g.strokeStyle=col;g.lineWidth=1.5;g.setLineDash([3,3]);[x0,x1].forEach(x=>{g.beginPath();g.moveTo(x,y1);g.lineTo(x,sy(Math.min(zmin,lo)));g.stroke()});g.setLineDash([])}
    g.fillStyle=col+(k===ppHit?'':'d9');g.fillRect(x0,y0,x1-x0,y1-y0);g.strokeStyle=k===ppHit?ink:col;g.lineWidth=k===ppHit?1.5:1;g.strokeRect(x0+.5,y0+.5,x1-x0-1,y1-y0-1);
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
  g.restore();
  // locations, pel ticks, splits
  g.textBaseline='top';X.chain.forEach(cc=>{const p0=cc.base,p1=cc.base+cc.s1-cc.s0;if(p1<a||p0>b)return;const x0=sx(Math.max(a,p0)),x1=sx(Math.min(b,p1));if(p0>a){g.fillStyle=line;g.fillRect(Math.round(x0),t,1,ph)}
    g.fillStyle=mute;g.textAlign='left';let nm=cc.name;g.font='600 11px Inter,sans-serif';while(nm.length>3&&g.measureText(nm).width>x1-x0-6)nm=nm.slice(0,-2);if(x1-x0>30)g.fillText(nm===cc.name?nm:nm+'…',x0+3,t+ph+18);
    g.font='10.5px Inter,sans-serif';const span=Math.min(b,p1)-Math.max(a,p0),k=(()=>{const raw=span/Math.max(1,(x1-x0)/90),p=10**Math.floor(Math.log10(raw||1)),m=raw/p;return (m<1.5?1:m<3.5?2:m<7.5?5:10)*p})();
    for(let s=Math.ceil(cc.s0/k)*k;s<=cc.s1;s+=k){const p=X.pos(cc.name,s);if(p==null||p<a||p>b)continue;const x=sx(p);g.fillStyle=line;g.fillRect(Math.round(x),t+ph,1,4);g.fillStyle=mute;g.textAlign='center';g.fillText(Math.round(s).toLocaleString('nb-NO'),x,t+ph+5)}});
  g.setLineDash([4,3]);g.strokeStyle=ink;g.lineWidth=1;X.cuts.forEach(p=>{if(p<=a||p>=b)return;g.beginPath();g.moveTo(Math.round(sx(p))+.5,t);g.lineTo(Math.round(sx(p))+.5,t+ph);g.stroke()});g.setLineDash([]);
  if(o)return;
  // hover: body under the pointer, or pel/kote readout
  const hb=ppBodies.find(B=>B===ppHit),hk=ppKons.find(q=>q.k===ppHit)?.k;let lines=null,hx=ppHover?.[0];
  if(hk)lines=[(hk.kno&&!hk.name.includes(hk.kno)?hk.kno+' ':'')+hk.name,{bru:'Bru',vilt:'Viltovergang',kulv:'Kulvert',port:'Portal',konstr:'Konstruksjon'}[hk.type]+' · '+hk.c.name+' · pel '+Math.round(hk.s0).toLocaleString('nb-NO')+'–'+Math.round(hk.s1).toLocaleString('nb-NO'),hk.tasks.size+' aktivitet'+(hk.tasks.size===1?'':'er')+' · klikk for å velge'];else
  if(hb){const f=hb.bins[0],e=hb.bins.at(-1),st=x=>x.c.rev?x.c.s1-(x.p-x.c.base):x.c.s0+(x.p-x.c.base);const locs=[...new Set(hb.bins.map(x=>x.c.name))];
    lines=[PPC[hb.cl][0]+(hb.cl==='hs'?': skjæring og fylling i samme profil':''),locs.join(', ')+' · pel '+Math.round(Math.min(st(f),st(e))).toLocaleString('nb-NO')+'–'+Math.round(Math.max(st(f),st(e))).toLocaleString('nb-NO'),Object.entries(hb.vols).map(([k,v])=>(hb.cl==='hs'?k.split('|')[0]+' ':'')+Math.round(v).toLocaleString('nb-NO')+' '+k.split('|')[1]).join(' · ')+' · '+hb.tasks.size+' aktivitet'+(hb.tasks.size===1?'':'er'),'Klikk for aktivitetene']}
  else if(hx!=null&&hx>=l&&hx<=l+pw){const p=a+(hx-l)/pw*(b-a),x=bins.reduce((m,v)=>!m||Math.abs(v.p-p)<Math.abs(m.p-p)?v:m,null);if(x){const st=x.c.rev?x.c.s1-(p-x.c.base):x.c.s0+(p-x.c.base);
    g.fillStyle=ink;g.fillRect(Math.round(hx),t,1,ph);lines=[x.c.name+' · pel '+Math.round(st).toLocaleString('nb-NO'),(x.z!=null?(x.zd?'Terreng (utledet) ':'Terreng ')+x.z.toFixed(1).replace('.',',')+' · ':'')+'Traubunn '+x.tb.toFixed(1).replace('.',',')+(x.est?' (anslått)':'')]}}
  if(lines){g.font='500 11.5px Inter,sans-serif';const w=Math.max(...lines.map(s=>g.measureText(s).width))+16,h=lines.length*16+8;let bx=hx+12;if(bx+w>W-4)bx=hx-12-w;const by=t+6;
    g.fillStyle=css('--bg');g.strokeStyle=line;g.lineWidth=1;g.beginPath();g.roundRect(bx,by,w,h,6);g.fill();g.stroke();g.textAlign='left';g.textBaseline='top';lines.forEach((s,i)=>{g.fillStyle=i===lines.length-1&&(hb||hk)?mute:ink;g.font=(i?'':'600 ')+'11.5px Inter,sans-serif';g.fillText(s,bx+8,by+5+i*16)})}}
function ppPick(x,y){const inP=(P,x,y)=>{let c=false;for(let i=0,j=P.length-1;i<P.length;j=i++){const [xi,yi]=P[i],[xj,yj]=P[j];if((yi>y)!==(yj>y)&&x<(xj-xi)*(y-yi)/((yj-yi)||1e-9)+xi)c=!c}return c};
  const k=ppKons.find(q=>x>=q.box[0]&&x<=q.box[2]&&y>=q.box[1]&&y<=q.box[3]);if(k)return k.k;
  for(let i=ppBodies.length-1;i>=0;i--)if(ppBodies[i].poly&&inP(ppBodies[i].poly,x,y))return ppBodies[i];return null}
{const c=$('#rpprof');c.addEventListener('pointermove',e=>{const r=c.getBoundingClientRect();ppHover=[e.clientX-r.left,e.clientY-r.top];ppHit=ppPick(...ppHover);c.style.cursor=ppHit?'pointer':'crosshair';ppDraw()});
  c.addEventListener('pointerleave',()=>{ppHover=null;ppHit=null;ppDraw()});
  c.addEventListener('click',e=>{const r=c.getBoundingClientRect(),B=ppPick(e.clientX-r.left,e.clientY-r.top);if(!B)return;const ids=[...B.tasks];if(!ids.length)return;const what=B.cl?PPC[B.cl][0]:B.name;
    const am=new Map((typeof acts!=='undefined'?acts:[]).map(a=>[a.id,a])),sel_=ids.map(id=>am.get(id)).filter(Boolean);if(sel_.length){select(sel_[0],false);sel_.slice(1).forEach(x=>select(x,true))}repNote(`${what}: ${ids.length} aktivitet${ids.length===1?'':'er'} valgt. Se Egenskaper, eller høyreklikk i Time-location for detaljer.`)});
  new ResizeObserver(()=>ppDraw()).observe(c)}
