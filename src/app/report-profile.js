/* --- Lengdeprofil: terrain along the main line, per area (first step towards «Masseprofil»).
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
function ppBar(){const X=repLast?.X,bar=$('#rppbar');if(!X?.chain?.length){bar.innerHTML='';return}
  const have=X.chain.filter(c=>ppCached(c.name)).length,all=X.chain.length;if(ppArea!=='all'&&!(+ppArea<X.areas.length))ppArea='all';
  bar.innerHTML=`<select id="ppsel" aria-label="Område i lengdeprofilet"><option value="all">Hele hovedlinja</option>${X.areas.map((a,i)=>i<X.bounds.length-1?`<option value="${i}" ${String(i)===String(ppArea)?'selected':''}>${esc(a.name)}</option>`:'').join('')}</select>
    <span>${ppBusy?esc(ppBusy):have===all?'Terreng: Kartverket høydedata':have?`Terreng for ${have} av ${all} locations`:'Ingen terrengdata ennå'}</span><span class="grow"></span>
    ${ppBusy?'':`<button type="button" class="btn" id="ppget">${have===all?'Hent terreng på nytt':'Hent terreng'}</button>`}`;
  const s=$('#ppsel');s.value=String(ppArea);s.onchange=()=>{ppArea=s.value;store.set('dv-rparea',ppArea);ppDraw()};
  const g=$('#ppget');if(g)g.onclick=async()=>{if(have===all)X.chain.forEach(c=>localStorage.removeItem(ppKey(c.name)));ppBusy='Henter terreng …';ppBar();
    try{const n=await ppFetch(X.chain,(d,t)=>{ppBusy=`Henter terreng … ${Math.round(d/t*100)} %`;const sp=$('#rppbar span');if(sp)sp.textContent=ppBusy});repNote(n?'Terrenghøyder hentet fra Kartverket':'Terrenget var allerede hentet')}
    catch(e){repNote(e.message)}finally{ppBusy=null;ppBar();ppDraw()}};
  $('#rppcap').textContent='Lengdeprofil langs hovedlinja: terreng fra Kartverkets høydedata (laser der det finnes). Stiplede linjer er splitter. Volumene legges inn i neste steg.'}
// terrain as [[pos,z]] along the main line, between a and b (positions)
function ppTerrain(X,a,b){const out=[];X.chain.forEach(c=>{const T=ppCached(c.name);if(!T)return;const seg=[];T.pts.forEach(([st,z])=>{const p=X.pos(c.name,st);if(p!=null&&p>=a-1e-6&&p<=b+1e-6)seg.push([p,z])});seg.sort((u,v)=>u[0]-v[0]);if(seg.length)out.push({c,pts:seg})});return out}
function ppDraw(o){const X=repLast?.X;const c=o?.c||$('#rpprof');if(!c||!X?.chain?.length||(!o&&$('#rpprw').hidden))return;
  let W,H,d;if(o){W=o.w;H=o.h;d=o.sc}else{const r=c.getBoundingClientRect();if(r.width<60)return;W=r.width;H=r.height;d=devicePixelRatio||1;if(c.width!==Math.round(W*d)||c.height!==Math.round(H*d)){c.width=Math.round(W*d);c.height=Math.round(H*d)}}
  const g=c.getContext('2d');g.setTransform(d,0,0,d,0,0);g.fillStyle=css('--bg');g.fillRect(0,0,W,H);const ink=css('--ink'),mute=css('--mute'),line=css('--line');
  const ai=ppArea==='all'?-1:+ppArea,a=ai<0?0:X.bounds[ai],b=ai<0?X.tot:X.bounds[ai+1],T=ppTerrain(X,a,b);
  g.font='12px Inter,sans-serif';g.textAlign='center';g.textBaseline='middle';
  if(!T.length){g.fillStyle=mute;g.fillText(MAP?.proj?'Trykk «Hent terreng» for å hente terrenghøyder fra Kartverket.':'Planen har ikke et koordinatsystem vieweren kjenner, så terrenget kan ikke hentes.',W/2,H/2);return}
  let z0=Infinity,z1=-Infinity;T.forEach(s=>s.pts.forEach(p=>{z0=Math.min(z0,p[1]);z1=Math.max(z1,p[1])}));const pad=Math.max(2,(z1-z0)*.12);z0-=pad;z1+=pad;
  const l=56,rr=12,t=14,bm=34,pw=W-l-rr,ph=H-t-bm,sx=p=>l+(p-a)/((b-a)||1)*pw,sy=z=>t+(z1-z)/((z1-z0)||1)*ph;
  // grid + kote labels
  const step=(()=>{const raw=(z1-z0)/4,p=10**Math.floor(Math.log10(raw)),m=raw/p;return (m<1.5?1:m<3.5?2:m<7.5?5:10)*p})();g.textAlign='right';g.font='11px Inter,sans-serif';
  for(let v=Math.ceil(z0/step)*step;v<=z1;v+=step){const y=Math.round(sy(v))+.5;g.fillStyle=line;g.fillRect(l,y,pw,.6);g.fillStyle=mute;g.fillText(v.toLocaleString('nb-NO'),l-6,y)}
  g.save();g.translate(12,t+ph/2);g.rotate(-Math.PI/2);g.textAlign='center';g.fillText('kote (moh.)',0,0);g.restore();
  // terrain: filled ground, one piece per location
  T.forEach(s=>{g.beginPath();g.moveTo(sx(s.pts[0][0]),t+ph);s.pts.forEach(p=>g.lineTo(sx(p[0]),sy(p[1])));g.lineTo(sx(s.pts.at(-1)[0]),t+ph);g.closePath();g.fillStyle=css('--panel');g.fill();
    g.beginPath();s.pts.forEach((p,i)=>i?g.lineTo(sx(p[0]),sy(p[1])):g.moveTo(sx(p[0]),sy(p[1])));g.strokeStyle=mute;g.lineWidth=1.2;g.stroke()});
  // location boundaries + names + pel ticks
  g.textBaseline='top';X.chain.forEach(cc=>{const p0=cc.base,p1=cc.base+cc.s1-cc.s0;if(p1<a||p0>b)return;const x0=sx(Math.max(a,p0)),x1=sx(Math.min(b,p1));if(p0>a){g.fillStyle=line;g.fillRect(Math.round(x0),t,1,ph)}
    g.fillStyle=mute;g.textAlign='left';let nm=cc.name;g.font='600 11px Inter,sans-serif';while(nm.length>3&&g.measureText(nm).width>x1-x0-6)nm=nm.slice(0,-2);if(x1-x0>30)g.fillText(nm===cc.name?nm:nm+'…',x0+3,t+ph+18);
    g.font='10.5px Inter,sans-serif';const span=Math.min(b,p1)-Math.max(a,p0),k=(()=>{const raw=span/Math.max(1,(x1-x0)/90),p=10**Math.floor(Math.log10(raw||1)),m=raw/p;return (m<1.5?1:m<3.5?2:m<7.5?5:10)*p})();
    for(let s=Math.ceil(cc.s0/k)*k;s<=cc.s1;s+=k){const p=X.pos(cc.name,s);if(p==null||p<a||p>b)continue;const x=sx(p);g.fillStyle=line;g.fillRect(Math.round(x),t+ph,1,4);g.fillStyle=mute;g.textAlign='center';g.fillText(Math.round(s).toLocaleString('nb-NO'),x,t+ph+5)}});
  // splits
  g.setLineDash([4,3]);g.strokeStyle=ink;g.lineWidth=1;X.cuts.forEach(p=>{if(p<=a||p>=b)return;g.beginPath();g.moveTo(Math.round(sx(p))+.5,t);g.lineTo(Math.round(sx(p))+.5,t+ph);g.stroke()});g.setLineDash([]);
  // hover readout
  if(!o&&ppHover!=null&&ppHover>=l&&ppHover<=l+pw){const p=a+(ppHover-l)/pw*(b-a),cc=X.chain.find(c=>p>=c.base&&p<=c.base+c.s1-c.s0+1e-6);const seg=T.find(s=>s.c===cc);if(cc&&seg){const pts=seg.pts;let z=null;for(let i=1;i<pts.length;i++)if(pts[i][0]>=p){const f=(p-pts[i-1][0])/((pts[i][0]-pts[i-1][0])||1);z=pts[i-1][1]+(pts[i][1]-pts[i-1][1])*f;break}
    const st=cc.rev?cc.s1-(p-cc.base):cc.s0+(p-cc.base);g.fillStyle=ink;g.fillRect(Math.round(ppHover),t,1,ph);if(z!=null){g.beginPath();g.arc(ppHover,sy(z),3.5,0,7);g.fill()}
    const s=`${cc.name} · pel ${Math.round(st).toLocaleString('nb-NO')}${z!=null?' · kote '+z.toFixed(1).replace('.',','):''}`;g.font='500 11.5px Inter,sans-serif';const w=g.measureText(s).width+14;let bx=ppHover+10;if(bx+w>W-4)bx=ppHover-10-w;
    g.fillStyle=css('--bg');g.strokeStyle=line;g.beginPath();g.roundRect(bx,t+4,w,22,5);g.fill();g.stroke();g.fillStyle=ink;g.textAlign='left';g.textBaseline='middle';g.fillText(s,bx+7,t+15.5)}}}
{const c=$('#rpprof');c.addEventListener('pointermove',e=>{ppHover=e.clientX-c.getBoundingClientRect().left;ppDraw()});c.addEventListener('pointerleave',()=>{ppHover=null;ppDraw()});new ResizeObserver(()=>ppDraw()).observe(c)}
