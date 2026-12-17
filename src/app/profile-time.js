/* --- Masseprofil i tid: periods to step through, progress per bin from each task's own time-location line --- */
let ppTm=store.get('dv-pptm')==='1',ppPer=store.get('dv-ppper')||'m',ppPi=null,ppPlay=null,ppHaul=store.get('dv-pphaul2')||'sel',ppSide=store.get('dv-ppside')!=='0',ppSel=null,ppHl=null,ppArcs=[],PPACT=null,ppSideSig='';
const PPACC='#e8590c',PPDONE='#37b24d',PPHC='#c2185b',PPCUT=new Set(['veg','myr','jo','fj','tun','hs']),PPPER={w:'1 uke','2w':'2 uker',m:'1 måned',q:'1 kvartal'};
function ppPerStart(t,per){const d=new Date(t),y=d.getUTCFullYear(),m=d.getUTCMonth();if(per==='m')return Date.UTC(y,m,1);if(per==='q')return Date.UTC(y,m-m%3,1);return Date.UTC(y,m,d.getUTCDate())-((d.getUTCDay()+6)%7)*DAY}
function ppPerAdd(t,per,n){if(per==='w'||per==='2w')return t+(per==='w'?7:14)*n*DAY;const d=new Date(t);return Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+n*(per==='q'?3:1),1)}
const ppWeek=t=>{const d=new Date(t),th=t+(3-(d.getUTCDay()+6)%7)*DAY,y=new Date(th).getUTCFullYear();return [y,Math.floor((th-Date.UTC(y,0,1))/DAY/7)+1]};
function ppPeriods(Mo){if(!isFinite(Mo.tmin))return null;const P0=ppPerStart(Mo.tmin,ppPer);let n=1;while(ppPerAdd(P0,ppPer,n)<Mo.tmax&&n<3000)n++;return {P0,n,at:i=>[ppPerAdd(P0,ppPer,i),ppPerAdd(P0,ppPer,i+1)]}}
function ppPerLabel(D0,D1){if(ppPer==='m'){const s=new Date(D0).toLocaleString('nb-NO',{month:'long',year:'numeric',timeZone:'UTC'});return s[0].toUpperCase()+s.slice(1)}
  if(ppPer==='q'){const d=new Date(D0);return (Math.floor(d.getUTCMonth()/3)+1)+'. kvartal '+d.getUTCFullYear()}const [y,w]=ppWeek(D0);return ppPer==='w'?`Uke ${w} ${y}`:`Uke ${w}–${ppWeek(D0+7*DAY)[1]} ${y}`}
// the current window [D0,D1) or null when showing the complete profile
function ppWin(Mo){if(!ppTm)return null;const P=ppPeriods(Mo);if(!P)return null;if(ppPi==null){ppPi=0;const now=Date.now();for(let i=0;i<P.n;i++)if(P.at(i)[0]<=now&&P.at(i)[1]>now){ppPi=i;break}}
  ppPi=Math.max(0,Math.min(P.n-1,ppPi));const [D0,D1]=P.at(ppPi);return {D0,D1,P}}
function ppActs(){if(PPACT?.A===TP.A&&PPACT.lay===lsel.value)return PPACT.m;const m=new Map();try{tpBuild(TP.A,lsel.value,null,{all:true}).activities.forEach(a=>m.set(String(a.id),a))}catch(e){}PPACT={A:TP.A,lay:lsel.value,m};return m}
// progress of one task in [D0,D1): line tasks by their front (follows the work calendar), blocks evenly over their duration
function ppProg(id,D0,D1){const t=TP.A.by.get(id);if(!t)return {fd:0,fw:0,blk:true};const a=ppActs().get(String(id)),t0=a?.info?.t0??tpTime(t.startTime),t1=a?.info?.t1??tpTime(t.finishTime);
  if(!isFinite(t0)||!isFinite(t1))return {fd:0,fw:0,blk:true,nod:true};const f=x=>Math.max(0,Math.min(1,(x-t0)/((t1-t0)||1)));
  if(D1<=t0)return {fd:0,fw:0,blk:true,t0,t1};if(D0>=t1)return {fd:1,fw:0,blk:true,t0,t1};
  if(!a?.ptsS||a.kind==='block'||t.order===2||t.mustHaul===false)return {fd:f(D1),fw:f(D1)-f(Math.max(D0,t0)),blk:true,t0,t1};
  const st=a.ptsS[0][0],e=a.ptsS.at(-1)[0],f0=D0>t0?frontAt(a,D0):st,f1=D1<t1?frontAt(a,D1):e;return {done:[Math.min(st,f1),Math.max(st,f1)],win:[Math.min(f0,f1),Math.max(f0,f1)],t0,t1,fd:f(D1),fw:f(D1)-f(Math.max(D0,t0))}}
// per bin and class: share done before the window (pre), inside it (win), and what is left
function ppTimeState(Mo,W){const key=W.D0+'|'+W.D1;if(Mo.tsKey===key)return;const P=new Map(),pg=id=>{if(!P.has(id))P.set(id,ppProg(id,W.D0,W.D1));return P.get(id)};
  Mo.bins.forEach(b=>{b.fd={};b.fw={};Object.entries(b.ta||{}).forEach(([cl,m])=>{let tot=0,fd=0,fw=0;Object.entries(m).forEach(([id,v])=>{const g=pg(id);tot+=v;
    if(g.blk){fd+=v*g.fd;fw+=v*g.fw}else{const ov=r=>Math.max(0,Math.min(r[1],b.s1)-Math.max(r[0],b.s0))/b.len;fd+=v*ov(g.done);fw+=v*ov(g.win)}});if(tot>0){b.fd[cl]=Math.min(1,fd/tot);b.fw[cl]=Math.min(b.fd[cl],fw/tot)}})});
  Mo.prog=P;Mo.tsKey=key}
function ppTimeBar(){const el=$('#rpptime');const X=ppX();if(!el)return;if(!ppTm||!X?.chain?.length||!TP){el.hidden=true;return}const Mo=ppModel(X),W=ppWin(Mo);el.hidden=false;
  if(!W){el.innerHTML='<span>Aktivitetene i profilet har ingen datoer.</span>';return}
  if(!el.firstChild||!$('#pptr')){el.innerHTML=`<button type="button" class="btn ib" id="ppprev" aria-label="Forrige periode" title="Forrige periode"><svg class="ic" viewBox="0 0 20 20" aria-hidden="true"><path d="M12 5l-5 5 5 5"/></svg></button><button type="button" class="btn ib" id="ppplay" aria-label="Spill av" title="Spill av periode for periode">${PLAYI}</button><button type="button" class="btn ib" id="ppnext" aria-label="Neste periode" title="Neste periode"><svg class="ic" viewBox="0 0 20 20" aria-hidden="true"><path d="M8 5l5 5-5 5"/></svg></button><input type="range" id="pptr" min="0" step="1" aria-label="Periode i masseprofilet"><b id="pptl"></b><select id="ppper" aria-label="Lengde på perioden">${Object.entries(PPPER).map(([k,v])=>`<option value="${k}">Periode: ${v}</option>`).join('')}</select><span id="ppts" class="ppts"></span>`;
    const go=i=>{ppPi=i;ppTimeBar();ppDraw()};$('#ppprev').onclick=()=>go(ppPi-1);$('#ppnext').onclick=()=>go(ppPi+1);$('#pptr').oninput=e=>go(+e.target.value);
    $('#ppper').onchange=e=>{const W0=ppWin(ppModel(ppX()));ppPer=e.target.value;store.set('dv-ppper',ppPer);ppPi=null;if(W0){const P=ppPeriods(ppModel(ppX()));for(let i=0;i<P.n;i++)if(P.at(i)[1]>W0.D0){ppPi=i;break}}ppTimeBar();ppDraw()};
    $('#ppplay').onclick=()=>{const b=$('#ppplay');if(ppPlay){clearInterval(ppPlay);ppPlay=null;b.innerHTML=PLAYI;b.setAttribute('aria-label','Spill av');return}const P=ppWin(ppModel(ppX()))?.P;if(!P)return;if(ppPi>=P.n-1)ppPi=0;b.innerHTML=PAUSEI;b.setAttribute('aria-label','Pause');
      ppPlay=setInterval(()=>{const P=ppWin(ppModel(ppX()))?.P;if(!P||ppPi>=P.n-1||$('#rpprw').hidden||!ppTm){clearInterval(ppPlay);ppPlay=null;const bb=$('#ppplay');if(bb){bb.innerHTML=PLAYI;bb.setAttribute('aria-label','Spill av')}return}ppPi++;ppTimeBar();ppDraw()},900)}}
  const r=$('#pptr');r.max=W.P.n-1;r.value=ppPi;$('#ppper').value=ppPer;$('#ppprev').disabled=ppPi<=0;$('#ppnext').disabled=ppPi>=W.P.n-1;
  $('#pptl').textContent=ppPerLabel(W.D0,W.D1);$('#pptl').title=fmtD(W.D0)+' – '+fmtD(W.D1-DAY)}
/* --- Massetransport: hauls summed per pair of bodies (source body → receiving body, or a location off the line), few arrows --- */
const ppN=v=>Math.round(v).toLocaleString('nb-NO');
function ppStOf(x,p){return x.c.rev?x.c.s1-(p-x.c.base):x.c.s0+(p-x.c.base)}
function ppBodyLabel(B){const f=B.bins[0],e=B.bins.at(-1),s0=ppStOf(f,f.p-f.len/2),s1=ppStOf(e,e.p+e.len/2),locs=[...new Set(B.bins.map(x=>x.c.name))];return PPC[B.cl][0]+' pel '+ppN(Math.min(s0,s1))+'–'+ppN(Math.max(s0,s1))+(ppX()?.chain?.length>1?' ('+locs.join(', ')+')':'')}
function ppAreaAt(X,p){if(!X.bounds||X.single||X.manual)return '';let i=0;while(i<X.bounds.length-2&&p>X.bounds[i+1])i++;return X.areas[i]?.name||''}
// share of a haul that falls in the window: overlap of the window with the time both tasks run (or the source task's time)
function ppHaulF(h,W){if(!W)return 1;const s=ppProg(h.s.id,W.D0,W.D1),d=ppProg(h.d.id,W.D0,W.D1);if(s.nod||!isFinite(s.t0))return 0;let i0=Math.max(s.t0,isFinite(d.t0)?d.t0:s.t0),i1=Math.min(s.t1,isFinite(d.t1)?d.t1:s.t1);if(!(i1>i0)){i0=s.t0;i1=s.t1}
  if(i1<=i0)return i0>=W.D0&&i0<W.D1?1:0;return Math.max(0,Math.min(i1,W.D1)-Math.max(i0,W.D0))/(i1-i0)}
function ppPairs(Mo,X,a,b,W,bodies){const node=e=>{if(e.on){if(e.p==null)return {key:'l:'+e.loc,label:e.loc,p:null};if(e.p<a-1e-6||e.p>b+1e-6){const nm=ppAreaAt(X,e.p);return {key:'o:'+nm+(e.p<a?'L':'R'),label:nm||'utenfor utsnittet',edge:e.p<a?-1:1}}
      const inB=B=>e.p>=B.p0-1e-6&&e.p<=B.p1+1e-6,B=bodies.find(B=>B.tasks.has(e.id)&&inB(B))||bodies.find(B=>B.tasks.has(e.id)&&Math.min(Math.abs(e.p-B.p0),Math.abs(e.p-B.p1))<50);
      if(B)return {key:'b'+bodies.indexOf(B),B,label:ppBodyLabel(B)};const x=X.chain.find(c=>c.name===e.loc);return {key:'p:'+e.loc+':'+Math.round(e.p/50),p:e.p,label:e.loc+' pel '+ppN(x?(x.rev?x.s1-(e.p-x.base):x.s0+(e.p-x.base)):e.p)}}
    return {key:'l:'+e.loc,label:e.loc,p:e.jp!=null&&e.jp>=a&&e.jp<=b?e.jp:null,ext:true}};
  const M=new Map();(Mo.hauls||[]).forEach(h=>{const S=node(h.s),D=node(h.d);if(S.key===D.key)return;if(S.edge&&D.edge)return;const f=ppHaulF(h,W);if(f<=1e-6)return;const k=S.key+'>'+D.key;
    const r=M.get(k)||{k,S,D,q:0,qd:0,n:0,u:h.u,tasks:new Map(),list:[]};const q=h.q*f;r.q+=q;r.qd+=q*h.dist;r.n++;r.list.push(h);const tk=h.s.id+'>'+h.d.id;r.tasks.set(tk,(r.tasks.get(tk)||0)+q);M.set(k,r)});
  // amounts that round to 0 (DynaRoad lists 0,00 hauls too) are left out
  return [...M.values()].filter(r=>r.q>=.5).sort((u,v)=>v.q-u.q)}
function ppTaskName(id){const t=TP.A.by.get(id);return t?tpTaskName(t,k=>TP.A.by.get(k))||'Aktivitet':'?'}
// arrows: thickness by quantity, arc height by distance, label with the amount; returns hit shapes
function ppArrows(g,pairs,geo,o){const out=[];if(!pairs.length)return out;const qmax=Math.max(...pairs.map(p=>p.q)),acc=PPHC,ink=css('--ink'),labs=[];
  const ends=pairs.map(r=>{let A=geo(r.S,null);const B=geo(r.D,A);if(!A&&B)A=geo(r.S,B);return A&&B?{r,A,B}:null}).filter(Boolean);
  // several arrows on one body: spread their ends along the body, ordered by where the other end is, so they fan out instead of piling up
  const att=new Map();ends.forEach(e=>[['S','A','B'],['D','B','A']].forEach(([k,me,ot])=>{const N=e.r[k];if(!N.B)return;if(!att.has(N.key))att.set(N.key,[]);att.get(N.key).push({e,me,ox:e[ot][0],N})}));
  att.forEach(L=>{if(L.length<2||!o.rng)return;const [x0,x1]=o.rng(L[0].N.B);L.sort((u,v)=>u.ox-v.ox);L.forEach((q,i)=>{const x=x0+(x1-x0)*(i+1)/(L.length+1);q.e[q.me]=[x,o.yAt(L[0].N.B,x)]})});
  ends.forEach(({r,A,B})=>{
    const hl=ppHl===r.k,w=1.5+5*Math.sqrt(r.q/qmax),dx=B[0]-A[0],h=18+Math.min(70,Math.abs(dx)*.3);let cy=Math.min(A[1],B[1])-h;cy=Math.max(cy,(o.top+6-.25*(A[1]+B[1]))/.5);const cx=(A[0]+B[0])/2;
    g.save();g.globalAlpha=hl||!ppHl?.85:.25;g.strokeStyle=hl?ink:acc;g.fillStyle=g.strokeStyle;g.lineWidth=w;g.lineCap='round';
    // stop short of the end so the head sits on the target
    const tA=.97,ex=(1-tA)**2*A[0]+2*(1-tA)*tA*cx+tA*tA*B[0],ey=(1-tA)**2*A[1]+2*(1-tA)*tA*cy+tA*tA*B[1];g.beginPath();g.moveTo(A[0],A[1]);g.quadraticCurveTo(cx,cy,ex,ey);const sc=g.strokeStyle;g.strokeStyle='#ffffffd0';g.lineWidth=w+3;g.stroke();g.strokeStyle=sc;g.lineWidth=w;g.stroke();
    const ang=Math.atan2(B[1]-cy,B[0]-cx),hs=6+w*1.2;g.beginPath();g.moveTo(B[0],B[1]);g.lineTo(B[0]-hs*Math.cos(ang-.45),B[1]-hs*Math.sin(ang-.45));g.lineTo(B[0]-hs*Math.cos(ang+.45),B[1]-hs*Math.sin(ang+.45));g.closePath();g.fill();g.restore();
    const px=.25*A[0]+.5*cx+.25*B[0],py=.25*A[1]+.5*cy+.25*B[1],pts=[];for(let i=0;i<=16;i++){const t=i/16;pts.push([(1-t)**2*A[0]+2*(1-t)*t*cx+t*t*B[0],(1-t)**2*A[1]+2*(1-t)*t*cy+t*t*B[1]])}
    const lab=ppN(r.q)+' '+(r.u||'m³');g.font='600 10.5px Inter,sans-serif';const lw=g.measureText(lab).width+8,lr=[px-lw/2,py-15,px+lw/2,py-1];
    if(!labs.some(q=>lr[0]<q[2]&&lr[2]>q[0]&&lr[1]<q[3]&&lr[3]>q[1])){labs.push(lr);g.fillStyle='#ffffffe6';g.fillRect(lr[0],lr[1],lw,14);g.fillStyle=hl?ink:acc;g.textAlign='center';g.textBaseline='bottom';g.fillText(lab,px,py-2)}
    [['S',A],['D',B]].forEach(([k,P_])=>{const N=r[k];if(N.B)return;const t=N.edge?(N.edge<0?'← ':'')+N.label+(N.edge>0?' →':''):N.label;g.font='500 10.5px Inter,sans-serif';const tw=g.measureText(t).width;let x=Math.max(o.l+2,Math.min(o.r-tw-2,P_[0]-tw/2)),y=P_[1]-16;
      if(!labs.some(q=>x<q[2]&&x+tw>q[0]&&y<q[3]&&y+13>q[1])){labs.push([x,y,x+tw,y+13]);g.fillStyle='#ffffffd9';g.fillRect(x-2,y-1,tw+4,14);g.fillStyle=ink;g.textAlign='left';g.textBaseline='top';g.fillText(t,x,y)}});
    out.push({r,pts})});return out}
/* --- side panel: table data for the selected body, or the transports in view --- */
let ppSelK=null;
// culvert placement per culvert (saved per project), the setting in «Vis» is the default
const PPKT={bru:'Bru',kulv:'Kulvert',vilt:'Viltovergang',port:'Portal',konstr:'Annen konstruksjon',none:'Ikke en konstruksjon'};
function ppKtMap(){try{return JSON.parse(pget('ppktype')||'{}')}catch{return {}}}
function ppKtSet(key,v,auto){const m=ppKtMap();if(!v||v===auto)delete m[key];else m[key]=v;pset('ppktype',JSON.stringify(m));PPM=null;ppSideSig=''}
const ppKtSel=(k,id)=>`<select ${id?`id="${id}"`:''} data-kk="${esc(k.key)}" aria-label="Type for ${esc(k.name)}">${Object.entries(PPKT).map(([v,t])=>`<option value="${v}"${k.type===v?' selected':''}>${t}${k.auto===v?' (antatt)':''}</option>`).join('')}</select>`;
function ppKvMap(){try{return JSON.parse(pget('ppkv')||'{}')}catch{return {}}}
const ppKvOf=k=>ppKvMap()[k.key]||ppKulv;
let ppCtx=null,ppCtx_stats=null,ppZoom=null,ppView=null,ppDrag=null;
// mirror (Magnus): draw from high to low pel, per line (main line or a single location), saved per project; the kartblad follows
function ppFlipSet(){try{return new Set(JSON.parse(pget('ppflip')||'[]'))}catch{return new Set()}}
const ppFlipKey=X=>X?.chain?.map(c=>c.name).join('|')||'';
function ppFlipped(X){return ppFlipSet().has(ppFlipKey(X||ppX()))}
function ppSelBody(bodies){if(!ppSel)return null;let best=null,bo=0;bodies.forEach(B=>{if(B.cl!==ppSel.cl)return;const o=Math.min(B.p1,ppSel.p1)-Math.max(B.p0,ppSel.p0);if(o>bo){bo=o;best=B}});return best}
function ppBodyTasks(B,W){const ks=B.cl==='hs'?['fj','fst','fjo']:[B.cl],m=new Map();B.bins.forEach(x=>ks.forEach(k=>Object.entries(x.ta?.[k]||{}).forEach(([id,v])=>m.set(id,(m.get(id)||0)+v*x.len))));
  const get=k=>TP.A.by.get(k),M=tpMatInfo(TP.A);return [...m.entries()].map(([id,q])=>{const t=get(id),iv=(t?.intervals||[]).flatMap(v=>[+v[0],+v[1]]).filter(isFinite),mt=get(t?.material),g=W?ppProg(id,W.D0,W.D1):null;
    let done=null;if(g){if(g.blk)done=g.fd;else{let a=0,d=0;(t.intervals||[]).forEach(v=>{const lo=Math.min(v[0],v[1]),hi=Math.max(v[0],v[1]),L=hi-lo,qq=(+v[2]||0)*L;a+=qq;d+=qq*(L?Math.max(0,Math.min(hi,g.done[1])-Math.max(lo,g.done[0]))/L:0)});done=a?d/a:g.fd}}
    return {id,name:ppTaskName(id),q,u:mt?(M.get(mt.name)?.unit||''):'',s0:iv.length?Math.min(...iv):null,s1:iv.length?Math.max(...iv):null,t0:tpTime(t?.startTime),t1:tpTime(t?.finishTime),done}}).sort((u,v)=>(u.t0||0)-(v.t0||0))}
const ppD=t=>isFinite(t)?fmtD(t).replace(/\.(\d\d)(\d\d)$/,'.$2'):'–';
function ppSideRender(){const el=$('#rppside');if(!el)return;el.hidden=!ppSide;if(!ppSide||!ppCtx)return;const {X,W,bodies,pairs,stats}=ppCtx,selB=ppSelBody(bodies),selK=ppSelK&&(ppCtx.Mo?.kons||[]).find(k=>k.key===ppSelK);
  if(selK){const sig='K'+selK.key+ppKvOf(selK)+selK.type;if(sig===ppSideSig)return;ppSideSig=sig;const ty={bru:'Bru',vilt:'Viltovergang',kulv:'Kulvert',port:'Portal',konstr:'Konstruksjon'}[selK.type]+(selK.byGap?` (tolket som bru: ${Math.round(selK.gap*100)} % av spennet har ingen masser)`:''),ids=[...selK.tasks],nm=(selK.kno&&!selK.name.includes(selK.kno)?selK.kno+' ':'')+selK.name;
    el.innerHTML=`<div class="pph"><div><b>${esc(nm)}</b><small>${ty} · ${esc(selK.c.name)} · pel ${ppN(selK.s0)}–${ppN(selK.s1)}</small></div><button type="button" class="btn ib" id="ppsx" aria-label="Lukk valget" title="Lukk valget (Esc)"><svg class="ic" viewBox="0 0 20 20" aria-hidden="true"><path d="M5 5l10 10M15 5 5 15"/></svg></button></div><h5>Type</h5><div class="ppkt">${ppKtSel(selK,'ppktsel')}${selK.user?'<small>Endret av deg</small>':''}</div>${selK.type==='kulv'?`<h5>Tegnes</h5><div class="grp" role="group" aria-label="Plassering av denne kulverten"><button type="button" class="btn${ppKvOf(selK)==='bunn'?' on':''}" data-kv="bunn" aria-pressed="${ppKvOf(selK)==='bunn'}">I bunn av fyllingen</button><button type="button" class="btn${ppKvOf(selK)==='topp'?' on':''}" data-kv="topp" aria-pressed="${ppKvOf(selK)==='topp'}">I flukt med traubunn</button></div>`:''}<div class="ppact" style="margin-top:8px"><button type="button" class="btn" id="ppselall">Velg aktivitetene i Time-location</button></div><h5>Aktiviteter</h5><table class="ppt"><tbody>${ids.map(id=>`<tr data-id="${esc(id)}"><td>${esc(ppTaskName(id))}</td></tr>`).join('')}</tbody></table>`;
    $('#ppsx').onclick=()=>{ppSelK=null;ppSideSig='';ppDraw()};$('#ppselall').onclick=()=>ppSelectTasks(ids,nm);el.querySelectorAll('tr[data-id]').forEach(tr=>tr.onclick=()=>ppSelectTasks([tr.dataset.id],ppTaskName(tr.dataset.id)));
    el.querySelectorAll('[data-kv]').forEach(b=>b.onclick=()=>{const m=ppKvMap();m[selK.key]=b.dataset.kv;pset('ppkv',JSON.stringify(m));ppSideSig='';ppDraw()});
    $('#ppktsel').onchange=e=>{ppKtSet(selK.key,e.target.value,selK.auto);if(e.target.value==='none'){ppSelK=null;repNote('«'+selK.name+'» vises ikke lenger som konstruksjon. Angre under Innstillinger → Konstruksjoner')}ppDraw()};return}
  const sig=JSON.stringify([selB?ppBodyLabel(selB):null,W?.D0,ppArea,bodies.length,bodies[0]?.p0,ppOver,pairs.length,pairs.slice(0,40).map(p=>Math.round(p.q)),ppHl,ppTm]);if(sig===ppSideSig)return;ppSideSig=sig;
  const tr=(rows,cols)=>rows.length?`<table class="ppt"><colgroup>${cols.map(c=>`<col${c[2]?` class="${c[2]}"`:''}>`).join('')}</colgroup><thead><tr>${cols.map(c=>`<th${c[1]?' class="n"':''}>${c[0]}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table>`:'';
  const per=W?ppPerLabel(W.D0,W.D1):'';
  const pairRow=(r,cols)=>`<tr data-k="${esc(r.k)}"${ppHl===r.k?' class="on"':''}>${cols.map(c=>c).join('')}</tr>`;
  if(selB){const T=ppBodyTasks(selB,W),vols=Object.entries(selB.vols).map(([k,v])=>`${ppN(v)} ${k.split('|')[1]}${selB.cl==='hs'?' '+k.split('|')[0].toLowerCase():''}`).join(' · ');
    const outs=pairs.filter(r=>r.S.B===selB),ins=pairs.filter(r=>r.D.B===selB),hr=(r,N)=>pairRow(r,[`<td>${esc(N.label)}<small>${[...r.tasks.keys()].slice(0,3).map(k=>esc(ppTaskName(k.split('>')[N===r.D?1:0]))).filter((v,i,a)=>a.indexOf(v)===i).join(', ')}</small></td>`,`<td class="n">${ppN(r.q)}</td>`,`<td class="n">${r.q?ppN(r.qd/r.q):'–'}</td>`]);
    const tdone=W?T.reduce((s,x)=>s+x.q*(x.done||0),0)/(T.reduce((s,x)=>s+x.q,0)||1):null;
    el.innerHTML=`<div class="pph"><div><b>${esc(ppBodyLabel(selB))}</b><small>${T.length} aktivitet${T.length===1?'':'er'} · ${vols}${W?` · ${Math.round(tdone*100)} % utført ved slutten av perioden`:''}</small></div><button type="button" class="btn ib" id="ppsx" aria-label="Lukk valget" title="Lukk valget (Esc)"><svg class="ic" viewBox="0 0 20 20" aria-hidden="true"><path d="M5 5l10 10M15 5 5 15"/></svg></button></div>
      ${selB.cl==='hs'?(()=>{let c=0,f=0;selB.bins.forEach(x=>{c+=(x.a.fj||0)*x.len;f+=(x.F||0)*x.len});const t=c+f||1,pc=Math.round(c/t*100);return `<div class="pphs" title="Fordeling av volumet i halvskjæringen (pfm3 og pam3 lagt sammen, omtrentlig)"><div class="pphsb"><i style="width:${pc}%;background:${PPC.fj[1]}"></i><i style="width:${100-pc}%;background:${PPC.fst[1]}"></i></div><small><span>Skjæring ${pc} %</span><span>Fylling ${100-pc} %</span></small></div>`})():''}
      <div class="ppact"><button type="button" class="btn" id="ppselall">Velg aktivitetene i Time-location</button></div>
      <h5>Aktiviteter</h5>${tr(T.map(x=>`<tr data-id="${esc(x.id)}" title="Klikk for å velge aktiviteten"><td>${esc(x.name)}</td><td class="n">${x.s0==null?'–':ppN(x.s0)+'–'+ppN(x.s1)}</td><td class="n">${ppN(x.q)}</td><td class="n t">${ppD(x.t0)}–<wbr>${ppD(x.t1)}</td>${W?`<td class="n">${Math.round((x.done||0)*100)} %</td>`:''}</tr>`),[['Aktivitet'],['Pel',1,'n2'],['Mengde',1,'n1'],['Tid',1,'n2'],...(W?[['Utført',1,'n1']]:[])])}
      <h5>Transport ut${W?' i perioden':''}</h5>${outs.length?tr(outs.map(r=>hr(r,r.D)),[['Til'],['Mengde',1,'n1'],['Avst. [m]',1,'n1']]):'<p class="pphint">Ingen.</p>'}
      <h5>Transport inn${W?' i perioden':''}</h5>${ins.length?tr(ins.map(r=>hr(r,r.S)),[['Fra'],['Mengde',1,'n1'],['Avst. [m]',1,'n1']]):'<p class="pphint">Ingen.</p>'}`;
    $('#ppsx').onclick=()=>{ppSel=null;ppDraw()};$('#ppselall').onclick=()=>ppSelectTasks(T.map(x=>x.id),ppBodyLabel(selB))}
  else{const st='';
    const tv=B=>Object.values(B.vols).reduce((s,v)=>s+v,0),vmax=Math.max(0,...bodies.map(tv)),BL=bodies.filter(B=>(B.cl!=='ov'||ppOver)&&tv(B)>=Math.max(1,vmax*.005)).slice().sort((u,v)=>u.p0-v.p0),vol=B=>Object.entries(B.vols).map(([k,v])=>ppN(v)+' '+k.split('|')[1]).join(' + ');
    el.innerHTML=`<div class="pph"><div><b>Skjæringer og fyllinger i utsnittet</b><small>${BL.length} kropp${BL.length===1?'':'er'}${W?' · '+per:' · komplett utført'} · klikk en rad eller i profilet for detaljer</small></div></div>
      ${tr(BL.map((B,i)=>`<tr data-b="${i}"><td><i class="ppsw" style="background:${PPC[B.cl][1]}"></i>${esc(ppBodyLabel(B))}</td><td class="n t">${vol(B)}</td>${W?`<td class="n">${Math.round(ppBodyDone(B)*100)} %</td>`:''}</tr>`),[['Kropp'],['Volum',1,'n2'],...(W?[['Utført',1,'n1']]:[])])||'<p class="pphint">Ingen masser i utsnittet.</p>'}
      <h5>Massetransport${W?' i perioden':''}</h5>${pairs.length?tr(pairs.map(r=>pairRow(r,[`<td>${esc(r.S.label)}</td>`,`<td>${esc(r.D.label)}</td>`,`<td class="n">${ppN(r.q)}</td>`,`<td class="n">${r.q?ppN(r.qd/r.q):'–'}</td>`])),[['Fra'],['Til'],['Mengde',1,'n1'],['Avst. [m]',1,'n1']]):'<p class="pphint">Ingen transport i utsnittet.</p>'}`;
    el.querySelectorAll('tr[data-b]').forEach(tr=>tr.onclick=()=>{const B=BL[+tr.dataset.b];ppSel={cl:B.cl,p0:B.p0,p1:B.p1};ppDraw()})}
  el.querySelectorAll('tr[data-k]').forEach(tr=>{tr.onmouseenter=()=>{ppHl=tr.dataset.k;ppDraw()};tr.onmouseleave=()=>{ppHl=null;ppDraw()};tr.onclick=()=>{const r=pairs.find(p=>p.k===tr.dataset.k);const B=r?.S.B||r?.D.B;if(B){ppSel={cl:B.cl,p0:B.p0,p1:B.p1};ppHl=null;ppDraw()}}});
  el.querySelectorAll('tr[data-id]').forEach(tr=>tr.onclick=()=>ppSelectTasks([tr.dataset.id],ppTaskName(tr.dataset.id)))}
function ppSelectTasks(ids,what){const am=new Map((P?.activities||[]).map(a=>[String(a.id),a])),s=ids.map(id=>am.get(String(id))).filter(Boolean);if(s.length){select(s[0],false);s.slice(1).forEach(x=>select(x,true))}
  if(!s.length){repNote(`${what}: aktivitetene er ikke med i Time-location-layouten som vises nå.`);return}
  // go to Time-location and zoom to the selected activities (Magnus: nothing seemed to happen)
  setMode('tl');let x0=1/0,x1=-1/0,t0=1/0,t1=-1/0;s.forEach(a=>{const P_=a.kind==='block'?[[a.ch[0],a.t[0]],[a.ch[1],a.t[1]]]:a.pts||[];P_.forEach(([c,t])=>{x0=Math.min(x0,c);x1=Math.max(x1,c);t0=Math.min(t0,t);t1=Math.max(t1,t)})});
  if(isFinite(x0)&&isFinite(t0)&&ext){const dx=Math.max(x1-x0,(ext.x1-ext.x0)*.05),dt=Math.max(t1-t0,30*864e5),cx=(x0+x1)/2,ct=(t0+t1)/2;view={...view,x0:cx-dx*.8,x1:cx+dx*.8,t0:ct-dt*.8,t1:ct+dt*.8}}draw()}
