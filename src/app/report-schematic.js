/* ---------- Rapport: «Skjematisk» – activities per area as boxes along a time line (one swimlane per area from Oppdeling).
   Boxes are grouped dynamically (material → material group → time clusters) so the whole plan fits the height at the
   current zoom (Magnus Dec 16). Above: the real Time-location view of any layout/location (own zoom in x and y), or the
   schematic skråstrek of the main line. Hover links the two panels; click = mark, click on a group = zoom in to it,
   double click = show in the Time-location tab. ---------- */
let schV=null,schTL=store.get('dv-schtl')!=='0',schHov=null,schSel=new Set(),schData=null,schLay=null,schTLH=+store.get('dv-schtlh')||260,
  schBH=+store.get('dv-schbh')||18,schFitH=store.get('dv-schfit')!=='0',schSK=store.get('dv-schtl')==='0'&&store.get('dv-schsk')==='1',schSKH=+store.get('dv-schskh')||200,schTW=new Map(),schHide=new Set(),schOff=new Set(),schSub=store.get('dv-schsub')==='1',schGrp=store.get('dv-schgrp')||'auto',schSrc=null,schT=null,schTLv=null;
const SCH_LW=168,SCH_GAP=4,SCH_AH=44;
function schBuild(){const L=repLast;if(!L?.X||!TP)return null;const key=[L.r?.id,TP.fl?.rep||'',JSON.stringify(L.X.areas.map(a=>a.segs))].join('#');
  if(schData&&schData.src===L&&schData.key===key)return schData;
  const A=TP.A,get=k=>A.by.get(k),GT=tpGantt(A,TP.fl?.rep||''),X=L.X,BA=tpBalAreas(A,X.areas),XB=ppBase();
  const lanes=X.areas.map((a,i)=>({name:a.name||('Område '+(i+1)),col:rpCol(i),items:[]})),other={name:'Utenfor områdene',col:'#9aa0ab',items:[],other:true},tl=[];
  let t0=Infinity,t1=-Infinity;
  GT.rows.forEach(r=>{if(r.sum||!isFinite(r.t0)||!isFinite(r.t1))return;const t=get(r.id);if(!t||t.__dynamic?.['TimeLocationView/visible']===false)return;
    // area: a side road / location that belongs wholly to one area, else the area whose stretch covers most of the task
    let ai=BA.whole.get(t.location);
    if(ai==null){let best=-1,bo=-Infinity;const a0=r.s0,a1=r.s1;(BA.segs.get(t.location)||[]).forEach(s=>{const lo=s.a==null?-Infinity:s.a,hi=s.b==null?Infinity:s.b,ov=a0==null?0:Math.min(hi,a1)-Math.max(lo,a0)+(a0===a1&&a0>=lo&&a0<=hi?1e-3:0);if(ov>bo){bo=ov;best=s.ai}});if(best>=0&&bo>=0)ai=best}
    const nm=r.name||'(uten navn)',mat=(r.mat||'').trim()||nm.replace(/\s*\d+$/,''),code=(mat.match(/^(\d+)/)||[])[1]||mat;
    const it={id:r.id,name:nm,t0:r.t0,t1:Math.max(r.t0,r.t1),ms:!!r.ms,color:r.color||'#8a8f98',r,ai,k1:mat,k2:code};(ai!=null&&lanes[ai]?lanes[ai]:other).items.push(it);
    t0=Math.min(t0,r.t0);t1=Math.max(t1,r.t1);
    // the same task on the schematic skråstrek when it lies on the main line (or a parallel lane)
    const on=XB?.chain?.length?chOn(XB,t.location):null;it.main=!!on;if(on&&r.s0!=null){const lo=on.f(r.s0),hi=on.f(r.s1),p0=XB.pos(on.c.name,lo),p1=XB.pos(on.c.name,hi);
      if(p0!=null&&p1!=null)tl.push({it,blk:t.order===2||t.mustHaul===false,pa:t.order===1?p1:p0,pb:t.order===1?p0:p1})}});
  if(other.items.length)lanes.push(other);lanes.forEach(l=>l.items.sort((a,b)=>a.t0-b.t0||b.t1-a.t1));
  return schData={src:L,key,lanes,tl,X:XB,areas:X,t:[t0,t1],bands:GT.bands||[]}}
const schTip=()=>{let d=$('#schtip');if(!d){d=document.createElement('div');d.id='schtip';document.body.append(d)}return d};
function schCard(it){const r=it.r,d=Math.max(1,Math.round((it.t1-it.t0)/DAY));
  return tipCard(it.name,r.loc||'',[['Start',fmtD(it.t0)],['Slutt',fmtD(it.t1)],['Varighet',it.ms?'milepæl':(r.days!=null?nb(r.days):d)+' d'],r.s0!=null?['Pel',`${nb(r.s0,0)} – ${nb(r.s1,0)}`]:null,['Materiale',r.mat||''],['Mengde',r.qty>0?nb(r.qty)+(r.unit?' '+r.unit:''):'']])}
function schGCard(g){const u=new Set(g.items.map(i=>i.r.unit||'')),q=g.items.reduce((s,i)=>s+(i.r.qty>0?i.r.qty:0),0);
  const top=[...g.items].sort((a,b)=>(b.r.qty||0)-(a.r.qty||0)).slice(0,6);
  return tipCard(g.label,g.items.length+' aktiviteter · klikk for å zoome inn',[['Start',fmtD(g.t0)],['Slutt',fmtD(g.t1)],u.size===1&&q>0?['Mengde',nb(q)+' '+[...u][0]]:null])
    +`<ul>${top.map(i=>`<li>${esc(i.name)}</li>`).join('')}${g.items.length>6?`<li>… og ${g.items.length-6} til</li>`:''}</ul>`}
function schTicks(a,b,w){const span=b-a,days=span/DAY,pxd=w/Math.max(1,days);return pxd>18?'d':pxd>3?'w':pxd>.9?'m':pxd>.25?'q':'y'}
// grouping levels: 0 none, 1 same material, 2 same material code (25, 22 …), 3 everything in the lane; touching boxes merge
const SCH_LVL=['enkeltaktiviteter','gruppert per materiale','gruppert per materialgruppe','gruppert per område og tid'];
function schTxW(mg,fs,t){const k=fs+'|'+t;let w=schTW.get(k);if(w==null){if(schTW.size>20000)schTW.clear();mg.font=fs+'px Inter,sans-serif';w=mg.measureText(t).width+10;schTW.set(k,w)}return w}
function schPack(lane,lvl,sx,mg,bh,noOut){const its=lane.items,key=it=>lvl===1?it.k1:lvl===2?it.k2:'',out=[];
  if(!lvl)its.forEach(it=>out.push({it}));
  else{const by=new Map();its.forEach(it=>{const k=key(it);if(!by.has(k))by.set(k,[]);by.get(k).push(it)});
    by.forEach((arr,k)=>{let cur=null;arr.forEach(it=>{const x0=sx(it.t0),x1=Math.max(sx(it.t1),x0+3);if(cur&&x0<=cur.x1+8){cur.items.push(it);cur.x1=Math.max(cur.x1,x1)}else{cur={k,items:[it],x0,x1};out.push(cur)}})});
    out.forEach((g,i)=>{if(g.items.length===1){out[i]={it:g.items[0]};return}
      const n=g.items.length,cnt=new Map();g.items.forEach(x=>cnt.set(x.color,(cnt.get(x.color)||0)+1));const mix=[...cnt].sort((a,b)=>b[1]-a[1]),col=mix[0][0];g.mix=mix;
      const mats=new Set(g.items.map(x=>x.k1));g.label=(lvl===3||!g.k?`${n} aktiviteter`:mats.size===1?`${[...mats][0]} · ${n}`:`${g.k}.x · ${n} (${mats.size} materialer)`);
      g.t0=Math.min(...g.items.map(x=>x.t0));g.t1=Math.max(...g.items.map(x=>x.t1));g.color=col;g.id='g:'+g.items[0].id;out[i]={grp:g}})}
  const fs=Math.max(9,Math.min(12,bh-3)),rows=[];mg.font=fs+'px Inter,sans-serif';
  const P=out.map(o=>{const it=o.it,g=o.grp,nm=it?it.name:g.label,x0=sx(it?it.t0:g.t0),ms=it?.ms,x1=ms?x0:Math.max(sx(it?it.t1:g.t1),x0+3),tw0=bh>=11?schTxW(mg,fs,nm):0,inside=!ms&&x1-x0>=tw0,e=inside||noOut?x1+(ms?6:0):x1+(ms?8:4)+tw0,tw=noOut&&!inside?0:tw0;
    return {it,g,nm,x0,x1,tw,inside,e,ms}}).sort((a,b)=>a.x0-b.x0);
  P.forEach(p=>{let r=rows.findIndex(end=>end<p.x0-3);if(r<0){r=rows.length;rows.push(p.e)}else rows[r]=p.e;p.r=r});return {P,n:Math.max(1,rows.length)}}
// the Time-location panel: its own model (layout/location + Rapport filter) and view, drawn by the TL tab's draw() with swapped state
function schTLModel(){const id=schSrc&&schSrc!=='__sch'?schSrc:lsel.value;const key=id+'#'+(TP.fl?.rep||'')+'#'+[...flipSet()].join(',');
  if(schT&&schT.key===key&&schT.tp===TP)return schT;
  const m=tpBuild(TP.A,id,TP.fl?.rep||'',{flip:flipSet(),flipAll:flipSet().has('layout:'+id)}),r=norm(m);
  const keep=schT&&schT.tp===TP&&schT.id===id;schT={key,id,tp:TP,P:r.p,ext:r.ext,view:keep?schT.view:{...r.ext}};return schT}
function schWith(c,w,h,fn,dp){const S=schT,sv={ctx,W,H,dpr,view,hover,sel,P,ext},ss=new Map(selSet),ids=new Set([...schSel,...(schHov?.ids||[])].map(String));
  ctx=c.getContext('2d');W=w;H=h;dpr=dp||devicePixelRatio||1;view=S.view;P=S.P;ext=S.ext;hover=null;sel=null;selSet.clear();
  S.P.activities.forEach(a=>{if(ids.has(String(a.id)))selSet.set(a.id,a)});
  // a marked box or group: the rest of the Time-location fades, so the marked activities stand out (Magnus)
  const m0=match,on=new Set([...schSel].map(String));if(on.size)match=a=>m0(a)&&on.has(String(a.id));
  try{return fn()}finally{match=m0;S.view=view;({ctx,W,H,dpr,view,hover,sel,P,ext}=sv);selSet.clear();ss.forEach((v,k)=>selSet.set(k,v))}}
function schSrcFill(){const s=$('#schsrc');if(!s||!TP)return;const cur=schSrc||lsel.value;
  s.innerHTML=lsel.innerHTML;s.value=cur;if(s.value!==cur)s.value=lsel.value}
// o = print: {W, laneH, tlH, skH, sc, ax, lanes, tl, sk} draws offscreen at paper size (fit to the sheet), nothing on screen changes
function schDraw(o){o=o&&typeof o==='object'&&o.W?o:null;const o0=!!o;const W0=$('#rpschw');if(!o&&(!W0||W0.hidden))return;const D=schBuild();if(!D)return;const fitH=o?true:schFitH;
  if(!schV||schV.k!==D.key){const pad=(D.t[1]-D.t[0])*.02||DAY*7;schV={k:D.key,a:D.t[0]-pad,b:D.t[1]+pad}}
  if(!o&&$('#schsrc').dataset.tp!==String(TP.file)+lsel.innerHTML.length){schSrcFill();$('#schsrc').dataset.tp=String(TP.file)+lsel.innerHTML.length}
  const hasSK=schSK&&D.tl.length>0;
  // the panels never take more than ~55 % of the height, so the boxes keep room to show the whole plan
  let tlH,skH;if(o){tlH=o.tlH;skH=o.skH}else{const room=$('#rpschw').clientHeight-$('#rpschbar').offsetHeight-SCH_AH-24,pk=Math.min(1,room*.55/Math.max(1,(schTL?schTLH:0)+(hasSK?schSKH:0)));tlH=Math.max(80,Math.round(schTLH*pk));skH=Math.max(80,Math.round(schSKH*pk));
  $('#schtlw').hidden=!schTL;$('#schgrip').hidden=!schTL;$('#schtlw').style.height=tlH+'px';$('#schsrc').hidden=!schTL;
  $('#schskw').hidden=!hasSK;$('#schskgrip').hidden=!hasSK;$('#schskw').style.height=skH+'px';
  $('#schskb').classList.toggle('on',schSK);$('#schskb').setAttribute('aria-pressed',schSK);$('#schskb').disabled=!D.tl.length;$('#schskb').title=D.tl.length?'Skjematisk skråstrek for hovedlinja, med samme tidsakse som boksene':'Ingen aktiviteter på hovedlinja';
  $('#schtlb').classList.toggle('on',schTL);$('#schtlb').setAttribute('aria-pressed',schTL);$('#schtlb').title='Vis Time-location over boksene (velg layout eller location i lista ved siden av)'}
  const ink=css('--ink'),mute=css('--mute'),line=css('--line'),bg=css('--bg'),pan=css('--panel'),acc=css('--acc'),d=o?o.sc:devicePixelRatio||1;
  const fit=(c,h)=>{const W=o?o.W:Math.floor(c.parentElement.clientWidth);if(W<60)return null;if(c.width!==Math.round(W*d)||c.height!==Math.round(h*d)){c.width=Math.round(W*d);c.height=Math.round(h*d)}if(!o){c.style.width=W+'px';c.style.height=h+'px'}const g=c.getContext('2d');g.setTransform(d,0,0,d,0,0);g.clearRect(0,0,W,h);return {g,W}};
  const ax=o?o.ax:$('#schax'),f0=fit(ax,SCH_AH);if(!f0)return;const W=f0.W,pw=W-SCH_LW-8,sx=t=>SCH_LW+(t-schV.a)/(schV.b-schV.a)*pw;
  // holiday bands and month/year lines, shared by the canvases
  const dkS=(()=>{const m=bg.match(/\d+/g)||[255,255,255];return (+m[0]+ +m[1]+ +m[2])<300})();
  const grid=(g,y0,h,lab)=>{g.save();g.beginPath();g.rect(SCH_LW,y0,pw,h);g.clip();// holidays from the Time-location calendar of the file, shaded like the Time-location tab
    g.fillStyle=dkS?'#ffffff14':'#0000001a';D.bands.forEach(b=>{const x0=sx(b[0]),x1=sx(b[1]);if(x1>SCH_LW&&x0<SCH_LW+pw)g.fillRect(x0,y0,Math.max(1,x1-x0),h)});
    const kind=schTicks(schV.a,schV.b,pw),dt=new Date(schV.a);dt.setHours(0,0,0,0);dt.setDate(1);if(kind==='y'||kind==='q')dt.setMonth(kind==='y'?0:Math.floor(dt.getMonth()/3)*3);
    g.lineWidth=1;for(let k=0;k<600&&dt.getTime()<schV.b;k++){const x=Math.round(sx(dt.getTime()))+.5,yr=dt.getMonth()===0;g.strokeStyle=yr?mute:line;g.globalAlpha=yr?.55:1;g.beginPath();g.moveTo(x,y0);g.lineTo(x,y0+h);g.stroke();g.globalAlpha=1;
      if(lab)lab(dt,x,kind);if(kind==='y')dt.setFullYear(dt.getFullYear()+1);else if(kind==='q')dt.setMonth(dt.getMonth()+3);else dt.setMonth(dt.getMonth()+1)}g.restore()};
  // swimlanes: choose the least grouping that fits the available height (automatic: up to material group, then scroll;
  // «per område og tid» only when chosen, it can swallow a whole lane), pack greedily in rows
  // «tilpass høyden» (default, and «Vis hele»): the least grouping and the largest rows that fit without a scrollbar;
  // auto grouping goes material → material group with rows ≥ 12 px, then «område og tid» with rows down to 8 px
  const lc=o?o.lanes:$('#schl'),hits=[],mg=lc.getContext('2d'),avail=o?o.laneH:Math.max(60,$('#schlw').clientHeight-2),LMIN=30;
  // «Hovedlinje / andre» (Magnus): each area lane split into a main-line sub-lane on top and one for the other locations below
  const units=[];D.lanes.forEach((l,ai)=>{if(schOff.has(l.name))return;if(schHide.has(l.name)||!schSub){units.push({l,ai,items:l.items,first:true,last:true});return}
    const parts=[['main',l.items.filter(i=>i.main)],['other',l.items.filter(i=>!i.main)]].filter(x=>x[1].length);if(!parts.length)parts.push(['main',[]]);
    parts.forEach(([sub,its],k)=>units.push({l,ai,items:its,sub,first:!k,last:k===parts.length-1}))});
  const LSUB=22,umin=u=>u.first?LMIN:LSUB;
  const LHID=26,tryL=(lvl,bh,noOut)=>{const LH=k=>k*(bh+SCH_GAP)+SCH_GAP+10,lay=units.map(u=>schHide.has(u.l.name)?{...u,P:[],n:0,hid:true}:({...u,...schPack(u,lvl,sx,mg,bh,noOut)})),tot=lay.reduce((s,o)=>s+(o.hid?LHID:Math.max(umin(o),LH(o.n))),0);return {lay,tot,lvl,bh,LH,noOut}};
  let best=null;const lv=schGrp==='auto'?[0,1,2]:[+schGrp];
  // with names beside the boxes first; then names only inside boxes (hover shows the rest) before merging whole lanes
  if(fitH){const BHS=[18,16,14,12];outer:for(const no of [false,true])for(const l of lv)for(const b of BHS){const r=tryL(l,b,no);if(r.tot<=avail){best=r;break outer}}
    if(!best)for(const b of [18,16,14,12,10,8,6]){const r=tryL(schGrp==='auto'?3:+schGrp,b);best=r;if(r.tot<=avail)break}}
  else{for(const l of lv){best=tryL(l,schBH);if(best.tot<=avail)break}}
  // fit: taller rows while they still fit (up to 26 px), then the lanes share what is left so the boxes fill the sheet (Magnus)
  if(fitH&&best.tot<=avail){for(let b=best.bh+2;b<=26;b+=2){const r=tryL(best.lvl,b,best.noOut);if(r.tot>avail)break;best=r}}
  let {lay,lvl,bh,LH}=best;const spare=fitH&&best.tot<avail?(avail-best.tot)/Math.max(1,lay.filter(o=>!o.hid).length):0;
  const lvlTxt=D.lanes.reduce((s,l)=>s+l.items.length,0)+' aktiviteter, '+SCH_LVL[lvl]+(best.noOut?', navn i boksene':'')+(best.tot>avail?' · rull for resten':'');if(o)o.lvl=lvlTxt.replace(' · rull for resten','');else $('#schlvl').textContent=lvlTxt;
  // time axis in three rows (Magnus): years · months (3 or 1 letters) or quarters · ticks only (weeks under months, months under quarters)
  {const g=f0.g,AH=SCH_AH;g.fillStyle=bg;g.fillRect(0,0,W,AH);const MN=['jan','feb','mar','apr','mai','jun','jul','aug','sep','okt','nov','des'];
    const pxd=pw/Math.max(1e-9,(schV.b-schV.a)/DAY),mW=pxd*30.44,qW=mW*3,wW=pxd*7,r2=mW>=10?'m':qW>=18?'q':'',r3=r2==='m'?(wW>=3?'w':''):r2==='q'?'m':(qW>=3?'q':'');
    g.save();g.beginPath();g.rect(SCH_LW,0,pw,AH);g.clip();
    g.fillStyle=css('--ink');g.globalAlpha=.1;D.bands.forEach(b=>{const x0=sx(b[0]),x1=sx(b[1]);if(x1>SCH_LW&&x0<SCH_LW+pw)g.fillRect(x0,32,Math.max(1,x1-x0),AH-32)});g.globalAlpha=1;
    if(r3==='w'){const dt=new Date(schV.a);dt.setHours(0,0,0,0);dt.setDate(dt.getDate()-((dt.getDay()+6)%7));g.strokeStyle=mute;g.globalAlpha=.6;g.lineWidth=1;g.beginPath();
      for(let k=0;k<3000&&dt.getTime()<schV.b;k++){const x=Math.round(sx(dt.getTime()))+.5;g.moveTo(x,AH-6);g.lineTo(x,AH);
        if(wW>=24){const t=new Date(Date.UTC(dt.getFullYear(),dt.getMonth(),dt.getDate()+3)),y1=new Date(Date.UTC(t.getUTCFullYear(),0,4)),wk=1+Math.round(((t-y1)/DAY-3+((y1.getUTCDay()+6)%7))/7);g.save();g.globalAlpha=1;g.fillStyle=mute;g.font='9.5px Inter,sans-serif';g.textAlign='left';g.textBaseline='middle';g.fillText(String(wk),x+3,AH-6);g.restore()}
        dt.setDate(dt.getDate()+7)}g.stroke();g.globalAlpha=1}
    const dt=new Date(schV.a);dt.setHours(0,0,0,0);dt.setDate(1);dt.setMonth(0);g.textBaseline='middle';g.textAlign='left';
    for(let k=0;k<1200&&dt.getTime()<schV.b;k++){const m=dt.getMonth(),x=Math.round(sx(dt.getTime()))+.5,nx=sx(new Date(dt.getFullYear(),m+1,1).getTime());g.lineWidth=1;
      if(m===0){g.strokeStyle=mute;g.globalAlpha=.7;g.beginPath();g.moveTo(x,0);g.lineTo(x,AH);g.stroke();g.globalAlpha=1;g.fillStyle=ink;g.font='600 12px Inter,sans-serif';g.fillText(String(dt.getFullYear()),x+4,8.5)}
      if(r2==='m'){if(m){g.strokeStyle=line;g.beginPath();g.moveTo(x,16);g.lineTo(x,AH);g.stroke()}const w=nx-x;if(w>=10){g.fillStyle=mute;g.font='11px Inter,sans-serif';g.fillText(w>=28?MN[m]:MN[m][0].toUpperCase(),x+3,24)}}
      else if(r2==='q'&&m%3===0){if(m){g.strokeStyle=line;g.beginPath();g.moveTo(x,16);g.lineTo(x,AH);g.stroke()}g.fillStyle=mute;g.font='11px Inter,sans-serif';g.fillText('K'+(m/3+1),x+3,24)}
      if((r3==='m'&&m%3)||(r3==='q'&&m%3===0&&m)){g.strokeStyle=mute;g.globalAlpha=.6;g.beginPath();g.moveTo(x,AH-6);g.lineTo(x,AH);g.stroke();g.globalAlpha=1}
      dt.setMonth(m+1)}
    g.restore();const y0=new Date(schV.a).getFullYear();if(sx(new Date(y0+1,0,1).getTime())-SCH_LW>40){g.font='600 12px Inter,sans-serif';g.fillStyle=ink;g.textAlign='left';g.textBaseline='middle';g.fillText(String(y0),SCH_LW+4,8.5)}
    g.strokeStyle=line;g.globalAlpha=.6;g.beginPath();g.moveTo(SCH_LW,16.5);g.lineTo(W,16.5);g.moveTo(SCH_LW,32.5);g.lineTo(W,32.5);g.stroke();g.globalAlpha=1;g.beginPath();g.moveTo(0,AH-.5);g.lineTo(W,AH-.5);g.stroke()}
  let H=0;lay.forEach(o=>{o.y=H;o.h=o.hid?LHID:Math.floor(Math.max(umin(o),LH(o.n))+spare);H+=o.h});H=Math.min(H,30000);
  const f1=fit(lc,Math.max(H,10));if(!f1)return;const g=f1.g,hov=new Set((schHov?.ids||[]).map(String)),fs=Math.max(9,Math.min(12,bh-3));
  lay.forEach(o=>{const y=o.y,li=o.ai;g.fillStyle=li%2?pan:bg;g.globalAlpha=li%2?.45:1;g.fillRect(0,y,W,o.h);g.globalAlpha=1;
    if(o.sub==='main'){g.fillStyle=o.l.col;g.globalAlpha=.07;g.fillRect(SCH_LW,y,W-SCH_LW,o.h);g.globalAlpha=1}});
  grid(g,0,H);
  // hovered time span from the Time-location panel
  if(schHov?.t){g.fillStyle=acc;g.globalAlpha=.08;g.fillRect(sx(schHov.t[0]),0,Math.max(2,sx(schHov.t[1])-sx(schHov.t[0])),H);g.globalAlpha=1}
  lay.forEach(o=>{const y=o.y;if(o.last){g.strokeStyle=line;g.beginPath();g.moveTo(0,y+o.h-.5);g.lineTo(W,y+o.h-.5);g.stroke()}else{g.strokeStyle=o.l.col;g.globalAlpha=.55;g.setLineDash([5,4]);g.beginPath();g.moveTo(SCH_LW-70,y+o.h-.5);g.lineTo(W,y+o.h-.5);g.stroke();g.setLineDash([]);g.globalAlpha=1}
    if(o.hid){g.fillStyle=o.l.col;g.globalAlpha=.5;g.fillRect(0,y+1,4,o.h-2);g.globalAlpha=1;g.fillStyle=mute;g.font='12px Inter,sans-serif';g.textAlign='left';g.textBaseline='middle';o0||schX(g,y+o.h/2,mute);let hn='▸ '+o.l.name;while(hn.length>4&&g.measureText(hn).width>SCH_LW-38)hn=hn.slice(0,-2);g.fillText(hn,10,y+o.h/2);
      g.font='11.5px Inter,sans-serif';g.fillText(`Skjult (${o.l.items.length} aktiviteter) · klikk navnet for å vise`,SCH_LW+10,y+o.h/2);g.strokeStyle=line;g.beginPath();g.moveTo(SCH_LW-.5,y);g.lineTo(SCH_LW-.5,y+o.h);g.stroke();return}
    g.fillStyle=o.l.col;g.globalAlpha=o.sub==='other'?.4:1;g.fillRect(0,y+(o.first?1:0),4,o.h-(o.first?1:0)-(o.last?1:0));g.globalAlpha=1;
    // sub-lane label on the right of the head column; the area name only once, in the first sub-lane
    let sw=0;if(o.sub){const st=o.sub==='main'?'Hovedlinje':'Andre';g.font='500 10.5px Inter,sans-serif';sw=g.measureText(st).width+10;g.fillStyle=o.sub==='main'?o.l.col:mute;g.textAlign='right';g.textBaseline='middle';g.fillText(st,SCH_LW-8,y+Math.min(o.h/2,(o.first?28:o.h/2)));g.textAlign='left'}
    if(o.first){const iy=o.h<46?Math.max(11,o.h/2):15;o0||schX(g,iy,mute);g.fillStyle=ink;g.font='600 12.5px Inter,sans-serif';g.textAlign='left';g.textBaseline='top';let nm=(o0?'':'▾ ')+o.l.name;const mw=SCH_LW-40-(o.h<46?sw:0);while(nm.length>3&&g.measureText(nm).width>mw)nm=nm.slice(0,-2);const cmp=o.h<46;if(cmp&&!o.sub){const cn=' · '+o.l.items.length;while(nm.length>3&&g.measureText(nm+cn).width>mw)nm=nm.slice(0,-2)}g.fillText((nm===(o0?'':'▾ ')+o.l.name?nm:nm+'…'),12,y+(cmp?Math.max(4,o.h/2-7):8));
      g.fillStyle=mute;g.font='11.5px Inter,sans-serif';if(cmp){if(!o.sub){g.textAlign='right';g.fillText(String(o.l.items.length),SCH_LW-8,y+Math.max(4,o.h/2-7));g.textAlign='left'}}else g.fillText(o.l.items.length+' aktiviteter',12,y+25)}
    g.strokeStyle=line;g.beginPath();g.moveTo(SCH_LW-.5,y);g.lineTo(SCH_LW-.5,y+o.h);g.stroke();
    g.save();g.beginPath();g.rect(SCH_LW,y,pw+8,o.h);g.clip();g.textBaseline='middle';g.font=fs+'px Inter,sans-serif';
    o.P.forEach(p=>{const by=y+SCH_GAP+5+p.r*(bh+SCH_GAP);if(p.x1<SCH_LW-400||p.x0>W)return;const ids=p.it?[p.it.id]:p.g.items.map(i=>i.id),on=ids.some(id=>schSel.has(String(id))||hov.has(String(id)));
      const col=p.it?p.it.color:p.g.color;let lt=isLight(col);g.fillStyle=col;
      if(p.ms){g.beginPath();g.moveTo(p.x0,by+2);g.lineTo(p.x0+6,by+bh/2);g.lineTo(p.x0,by+bh-2);g.lineTo(p.x0-6,by+bh/2);g.closePath();g.fill();g.strokeStyle=lt?'#0006':'#0003';g.lineWidth=1;g.stroke()}
      else if(p.g){// groups never look like a material (Magnus: read as steinfylling): neutral hatched box, the materials as a colour strip at the bottom
        const w=p.x1-p.x0,sh=Math.max(3,Math.min(5,Math.round(bh*.25)));g.fillStyle=pan;g.fillRect(p.x0,by,w,bh);
        g.save();g.beginPath();g.rect(p.x0,by,w,bh-sh);g.clip();g.strokeStyle=ink;g.globalAlpha=.16;g.lineWidth=1;g.beginPath();for(let hx=p.x0-bh;hx<p.x1;hx+=6){g.moveTo(hx,by+bh);g.lineTo(hx+bh,by)}g.stroke();g.restore();
        const tot=p.g.items.length;let xx=p.x0;p.g.mix.forEach(([c,n])=>{const ww=w*n/tot;g.fillStyle=c;g.fillRect(xx,by+bh-sh,Math.max(.5,ww),sh);xx+=ww});
        g.strokeStyle=ink;g.globalAlpha=.55;g.lineWidth=1;g.strokeRect(p.x0+.5,by+.5,w-1,bh-1);g.globalAlpha=1;lt=true}
      else{g.fillRect(p.x0,by,p.x1-p.x0,bh);g.strokeStyle=lt?'#0005':'#0002';g.lineWidth=1;g.strokeRect(p.x0+.5,by+.5,p.x1-p.x0-1,bh-1)}
      if(on){g.strokeStyle=acc;g.lineWidth=2;g.strokeRect(p.x0-2,by-2,Math.max(4,p.x1-p.x0)+4,bh+4)}
      if(p.tw){if(p.inside){g.fillStyle=p.g?ink:lt?'#1b1d22':'#fff';g.textAlign='center';if(p.g)g.font='600 '+fs+'px Inter,sans-serif';g.fillText(p.nm,(p.x0+p.x1)/2,by+(bh-(p.g?Math.max(3,Math.min(5,Math.round(bh*.25))):0))/2+.5);g.font=fs+'px Inter,sans-serif'}
        else{g.fillStyle=ink;g.textAlign='left';g.fillText(p.nm,p.x1+(p.ms?8:4),by+bh/2+.5)}}
      hits.push({x0:p.x0-(p.ms?6:0),x1:Math.max(p.x1+(p.ms?6:0),p.x0+4),y0:by,y1:by+bh,it:p.it,g:p.g})});g.restore()});
  if(o)o.H=H;else{schLay={hits,sx,pw,W,bh,lanes:lay.map(o=>({name:o.l.name,y:o.y,h:o.h,hid:!!o.hid,first:o.first}))};schLanesBtn()}
  if(schTL){const c=o?o.tl:$('#schtl');// real Time-location of the chosen layout/location; hovered box → its time span as a band
    const S=schTLModel(),w=o?o.W:Math.floor(c.parentElement.clientWidth),h=tlH;if(!S||w<60)return;c.width=Math.round(w*d);c.height=Math.round(h*d);if(!o){c.style.width=w+'px';c.style.height=h+'px'}
    schWith(c,w,h,()=>{draw();const tt=schHov?.tl;if(tt){ctx.save();ctx.setTransform(d,0,0,d,0,0);ctx.beginPath();ctx.rect(M.l,M.t,W-M.l-M.r,H-M.t-M.b);ctx.clip();ctx.fillStyle=acc;ctx.globalAlpha=.1;const y0=Y(tt[0]),y1=Y(tt[1]);ctx.fillRect(M.l,y0,W,Math.max(2,y1-y0));ctx.globalAlpha=.6;ctx.strokeStyle=acc;ctx.setLineDash([4,3]);ctx.beginPath();ctx.moveTo(M.l,y0+.5);ctx.lineTo(W,y0+.5);ctx.moveTo(M.l,y1-.5);ctx.lineTo(W,y1-.5);ctx.stroke();ctx.restore()}},d);
  }
  if(!hasSK)return;const c=o?o.sk:$('#schsk');
  // schematic skråstrek: main line top→bottom (area bands from the split), the same time axis as the boxes
  const f2=fit(c,skH);if(!f2)return;{const g=f2.g,h=skH,XB=D.X,tot=XB.tot||1,t=8,ph=h-16;g.fillStyle=bg;g.fillRect(0,0,W,h);
    // areas hidden or minimised in the lanes are taken out of the skråstrek too; the visible ones share the height (Magnus)
    const bnd=D.areas.split?D.areas.bounds:null,hidA=new Set();if(bnd)D.lanes.forEach((l,i)=>{if(i<bnd.length-1&&(schOff.has(l.name)||schHide.has(l.name)))hidA.add(i)});
    const vis=(bnd?[...Array(bnd.length-1).keys()].filter(i=>!hidA.has(i)).map(i=>[bnd[i],bnd[i+1],i]):[[0,tot,-1]]);let vacc=0;vis.forEach(v=>{v.push(vacc);vacc+=v[1]-v[0]});const vt=vacc||1;
    const sy=p=>{for(const v of vis)if(p>=v[0]-1e-6&&p<=v[1]+1e-6)return t+(v[3]+Math.min(v[1],Math.max(v[0],p))-v[0])/vt*ph;return null};
    // a line or block clipped to the visible stretches: [[pa,pb,ya,yb],…]
    const pieces=(pa,pb)=>{const out=[],lo0=Math.min(pa,pb),hi0=Math.max(pa,pb);vis.forEach(v=>{const lo=Math.max(lo0,v[0]),hi=Math.min(hi0,v[1]);if(hi>lo||(lo0===hi0&&lo0>=v[0]&&lo0<=v[1]&&!out.length))out.push([lo,hi])});return out};
    if(!vis.length){g.fillStyle=mute;g.font='12px Inter,sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText('Alle områdene er skjult',W/2,h/2);if(!o)schLay.tl=[];return}
    if(bnd)vis.forEach(([,,i],k)=>{const y0=sy(bnd[i]),y1=sy(bnd[i+1]);g.fillStyle=rpCol(i);g.globalAlpha=.07;g.fillRect(SCH_LW,y0,pw,y1-y0);g.globalAlpha=1;g.fillStyle=rpCol(i);g.fillRect(SCH_LW-6,y0+1,3,Math.max(1,y1-y0-2));
      g.font='600 11.5px Inter,sans-serif';g.textAlign='right';g.textBaseline='middle';if(y1-y0>14){let nm=D.areas.areas[i]?.name||'';while(nm.length>3&&g.measureText(nm).width>SCH_LW-24)nm=nm.slice(0,-2);g.fillText(nm,SCH_LW-12,(y0+y1)/2)}
      if(k){g.strokeStyle=rpCol(i);g.setLineDash([4,3]);g.beginPath();g.moveTo(SCH_LW,Math.round(y0)+.5);g.lineTo(SCH_LW+pw,Math.round(y0)+.5);g.stroke();g.setLineDash([])}});
    else{g.fillStyle=mute;g.font='11.5px Inter,sans-serif';g.textAlign='right';g.textBaseline='middle';g.fillText('Hovedlinja',SCH_LW-12,t+ph/2)}
    g.font='10.5px Inter,sans-serif';g.fillStyle=mute;g.textAlign='left';g.textBaseline='top';if(!bnd)XB.chain.forEach(cc=>{const y=sy(cc.base);if(sy(cc.base+cc.s1-cc.s0)-y>12)g.fillText(cc.name.slice(0,22),8,y+2)});
    grid(g,t,ph);g.strokeStyle=line;g.strokeRect(SCH_LW+.5,t+.5,pw-1,ph-1);
    g.save();g.beginPath();g.rect(SCH_LW,t,pw,ph);g.clip();const tlh=[];
    const hidIds=new Set();D.lanes.forEach(l=>{if(schHide.has(l.name)||schOff.has(l.name))l.items.forEach(i=>hidIds.add(i.id))});
    D.tl.forEach(s=>{const it=s.it,x0=sx(it.t0),x1=sx(it.t1);if(x1<SCH_LW||x0>W||hidIds.has(it.id))return;const on=schSel.has(String(it.id))||hov.has(String(it.id));g.strokeStyle=it.color;g.fillStyle=it.color;
      const pc=pieces(s.pa,s.pb);if(!pc.length)return;const xe=Math.max(x1,x0+1),xAt=p=>s.pb===s.pa?x0:x0+(p-s.pa)/(s.pb-s.pa)*(xe-x0);
      pc.forEach(([lo,hi])=>{if(s.blk){const y0=sy(lo),y1=sy(hi);g.globalAlpha=.35;g.fillRect(x0,y0,Math.max(2,x1-x0),Math.max(2,y1-y0));g.globalAlpha=1;g.lineWidth=on?2.5:1;g.strokeRect(x0,y0,Math.max(2,x1-x0),Math.max(2,y1-y0));
          if(on){g.strokeStyle=acc;g.globalAlpha=.35;g.lineWidth=9;g.strokeRect(x0,y0,Math.max(2,x1-x0),Math.max(2,y1-y0));g.globalAlpha=1;g.strokeStyle=it.color}tlh.push({s,x0,x1,y0,y1})}
        else{const a=s.pa<=s.pb?lo:hi,b=s.pa<=s.pb?hi:lo,xa=xAt(a),xb=xAt(b),ya=sy(a),yb=sy(b);g.lineWidth=on?4:2;g.beginPath();g.moveTo(xa,ya);g.lineTo(xb,yb);g.stroke();
          if(on){g.strokeStyle=acc;g.globalAlpha=.35;g.lineWidth=9;g.beginPath();g.moveTo(xa,ya);g.lineTo(xb,yb);g.stroke();g.globalAlpha=1;g.strokeStyle=it.color}tlh.push({s:{...s,blk:false},x0:xa,x1:xb,y0:ya,y1:yb})}})});g.restore();if(!o)schLay.tl=tlh}}
function schLanesBtn(){const b=$('#schlanes');if(!b||!schData)return;const n=schData.lanes.filter(l=>schOff.has(l.name)).length,mn=schData.lanes.filter(l=>schHide.has(l.name)&&!schOff.has(l.name)).length;b.textContent=n||mn?`Baner (${[n?n+' skjult':'',mn?mn+' minimert':''].filter(Boolean).join(', ')})`:'Baner';b.classList.toggle('on',!!(n||mn))}
function schLanesFill(){const m=$('#schlanem');if(!m||!schData)return;m.innerHTML=`<div class="mlh"><b>Baner</b><span>Skjul en bane helt, eller minimer den til én linje. Klikk navnet i banen for å minimere, × for å skjule.</span></div>`+
  schData.lanes.map(l=>`<div class="schlr"><i style="background:${l.col}"></i><label><input type="checkbox" data-k="on" data-n="${esc(l.name)}" ${schOff.has(l.name)?'':'checked'}><span>${esc(l.name)}</span></label><label class="mn"><input type="checkbox" data-k="min" data-n="${esc(l.name)}" ${schHide.has(l.name)?'checked':''} ${schOff.has(l.name)?'disabled':''}><span>minimert</span></label></div>`).join('')+
  `<div class="mlf"><button type="button" class="btn" data-all="1">Vis alle</button></div>`}
function schZoomY(k){schBH=Math.round(Math.max(6,Math.min(48,(schFitH?(schLay?.bh||schBH):schBH)*k))*2)/2;schFitH=false;store.set('dv-schfit','0');store.set('dv-schbh',String(schBH));schDraw()}
// the × in a lane head: hide the lane completely (it comes back from «Baner»)
function schX(g,cy,col){const x=SCH_LW-15;g.save();g.strokeStyle=col;g.lineWidth=1.5;g.beginPath();g.moveTo(x-3.5,cy-3.5);g.lineTo(x+3.5,cy+3.5);g.moveTo(x+3.5,cy-3.5);g.lineTo(x-3.5,cy+3.5);g.stroke();g.restore()}
const schXAt=(o,x,y)=>{if(x<SCH_LW-26)return false;const cy=o.hid?o.y+o.h/2:o.h<46?o.y+Math.max(11,o.h/2):o.y+15;return o.first!==false&&Math.abs(y-cy)<=9};
// PDF: the schematic laid out again for the sheet (Magnus: use the paper, not a copy of the screen): title, the panel that is on,
// time axis and lanes; grouping and row height fitted to the page, same time window and lane choices as on screen
function schPages(W0,H0,sc){const D=schBuild();if(!D)return [];const de=document.documentElement,cs=de.style.colorScheme;de.style.colorScheme='light';
  const sv={hov:schHov,sel:schSel,lay:schLay};schHov=null;schSel=new Set();
  try{const head=46,hasSK=schSK&&D.tl.length>0,pan=schTL||hasSK?Math.round((H0-head)*(H0>W0?.36:.4)):0,gap=pan?8:0,mk=()=>document.createElement('canvas');
    const o={W:W0,sc,tlH:pan,skH:pan,laneH:H0-head-pan-gap-SCH_AH-2,ax:mk(),lanes:mk(),tl:mk(),sk:mk()};schDraw(o);
    const c=mk();c.width=Math.round(W0*sc);c.height=Math.round(H0*sc);const g=c.getContext('2d');g.setTransform(sc,0,0,sc,0,0);g.fillStyle='#fff';g.fillRect(0,0,W0,H0);
    const r=repLast?.r||rpGet(),fn=TP.fl?.rep?fsel.selectedOptions[0]?.textContent:'';
    g.fillStyle='#111';g.font='600 17px Inter, Helvetica, Arial, sans-serif';g.textBaseline='alphabetic';g.textAlign='left';g.fillText('Skjematisk'+(r?.name?' – '+r.name:''),0,18);
    g.fillStyle='#6b6f7a';g.font='10.5px Inter, Helvetica, Arial, sans-serif';g.fillText([o.lvl||'',fn?'Filter: '+fn:'',schTL?'Time-location: '+(lsel.querySelector(`option[value="${CSS.escape(schSrc&&schSrc!=='__sch'?schSrc:lsel.value)}"]`)?.textContent||''):'','Utskrevet '+fmtD(Date.now())].filter(Boolean).join('  ·  '),0,36);
    let y=head;const put=(cv,h)=>{if(!cv.width)return;g.drawImage(cv,0,y,W0,h);g.strokeStyle='#d5d8df';g.lineWidth=1;g.strokeRect(.5,y+.5,W0-1,h-1);y+=h};
    if(pan){put(schTL?o.tl:o.sk,pan);y+=gap}g.drawImage(o.ax,0,y,W0,SCH_AH);y+=SCH_AH;g.drawImage(o.lanes,0,y,W0,o.H||0);g.strokeStyle='#d5d8df';g.strokeRect(.5,y-SCH_AH+.5,W0-1,(o.H||0)+SCH_AH-1);
    return [c]}
  finally{de.style.colorScheme=cs;schHov=sv.hov;schSel=sv.sel;schLay=sv.lay}}
function schHit(kind,x,y){if(!schLay)return null;if(kind==='l'){const h=schLay.hits.find(h=>x>=h.x0-2&&x<=h.x1+2&&y>=h.y0-2&&y<=h.y1+2);return h?(h.it||{grp:h.g}):null}
  let best=null,bd=7;(schLay.tl||[]).forEach(h=>{let d;if(h.s.blk){const ya=Math.min(h.y0,h.y1),yb=Math.max(h.y0,h.y1);d=x>=h.x0-2&&x<=Math.max(h.x1,h.x0+2)+2&&y>=ya-2&&y<=yb+2?0:99}
    else{const dx=h.x1-h.x0,dy=h.y1-h.y0,L2=dx*dx+dy*dy;let u=L2?((x-h.x0)*dx+(y-h.y0)*dy)/L2:0;u=Math.max(0,Math.min(1,u));d=Math.hypot(h.x0+u*dx-x,h.y0+u*dy-y)}if(d<bd){bd=d;best=h.s.it}});return best}
const schPlace=(T,e)=>{T.style.display='block';const tw=T.offsetWidth,th=T.offsetHeight;T.style.left=Math.min(e.clientX+14,innerWidth-tw-8)+'px';T.style.top=(e.clientY+16+th>innerHeight?e.clientY-th-10:e.clientY+16)+'px'};
{const tip=()=>schTip();let drag=null;
  // boxes + time axis (and the schematic skråstrek): wheel = zoom time, Shift+wheel = row height, drag = pan time
  const bind=(c,kind)=>{
    c.addEventListener('wheel',e=>{if(!schV||!schLay)return;e.preventDefault();const r=c.getBoundingClientRect(),x=e.clientX-r.left;
      if(e.shiftKey||e.altKey){if(kind==='s'){const k=Math.exp((e.deltaY||e.deltaX)*.0015);schSKH=Math.round(Math.max(90,Math.min(innerHeight*.7,schSKH/k)));store.set('dv-schskh',String(schSKH));schDraw();return}
        schZoomY(Math.exp(-(e.deltaY||e.deltaX)*.002));return}
      const f=(x-SCH_LW)/schLay.pw,tm=schV.a+f*(schV.b-schV.a),k=Math.exp((e.deltaY||e.deltaX)*.0015),span=Math.max(DAY*7,Math.min((schData.t[1]-schData.t[0])*3,(schV.b-schV.a)*k));schV.a=tm-f*span;schV.b=schV.a+span;schDraw()},{passive:false});
    c.addEventListener('pointerdown',e=>{if(e.button)return;drag={x:e.clientX,a:schV.a,b:schV.b,moved:false}});
    c.addEventListener('pointermove',e=>{const r=c.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;
      if(drag&&(e.buttons&1)){const dx=e.clientX-drag.x;if(Math.abs(dx)>3)drag.moved=true;if(drag.moved){const dt=dx/schLay.pw*(drag.b-drag.a);schV.a=drag.a-dt;schV.b=drag.b-dt;tip().style.display='none';schDraw();return}}
      const hdr=kind==='l'&&x<SCH_LW?schLay?.lanes?.find(o=>y>=o.y&&y<o.y+o.h):null;if(hdr){c.style.cursor='pointer';c.title=schXAt(hdr,x,y)?'Skjul banen helt (hent den fram igjen under «Baner»)':hdr.hid?'Klikk for å folde ut banen':'Klikk for å minimere banen';const T=tip();T.style.display='none';if(schHov){schHov=null;schDraw()}return}if(kind==='l')c.title='';
      const h=x>SCH_LW?schHit(kind,x,y):null,g=h?.grp,it=g?null:h,key=g?g.id:it?String(it.id):null;
      if(key!==(schHov?.key||null)){schHov=key?{key,ids:g?g.items.map(i=>i.id):[it.id],tl:g?[g.t0,g.t1]:[it.t0,it.t1]}:null;schDraw()}c.style.cursor=h?'pointer':x>SCH_LW?'grab':'';
      const T=tip();if(h){T.innerHTML=g?schGCard(g):schCard(it);schPlace(T,e)}else T.style.display='none'});
    c.addEventListener('pointerleave',()=>{tip().style.display='none';if(schHov){schHov=null;schDraw()}});
    c.addEventListener('pointerup',e=>{const d0=drag;drag=null;if(d0?.moved)return;const r=c.getBoundingClientRect();
      if(kind==='l'&&e.clientX-r.left<SCH_LW){const o=schLay?.lanes?.find(o=>e.clientY-r.top>=o.y&&e.clientY-r.top<o.y+o.h);if(o){if(schXAt(o,e.clientX-r.left,e.clientY-r.top)){schOff.add(o.name);schHide.delete(o.name);schDraw();return}schHide.has(o.name)?schHide.delete(o.name):schHide.add(o.name);schDraw()}return}
      const h=schHit(kind,e.clientX-r.left,e.clientY-r.top);
      if((e.ctrlKey||e.metaKey)&&h){const ids=h.grp?h.grp.items.map(i=>String(i.id)):[String(h.id)],all=ids.every(i=>schSel.has(i));ids.forEach(i=>all?schSel.delete(i):schSel.add(i));schSel=new Set(schSel);schDraw();return}
      if(h?.grp){const g=h.grp,pad=Math.max(DAY*3,(g.t1-g.t0)*.08);schV.a=g.t0-pad;schV.b=g.t1+pad;schSel=new Set(g.items.map(i=>String(i.id)));tip().style.display='none';schDraw();return}
      schSel=h?new Set([String(h.id)]):new Set();schDraw()});
    c.addEventListener('dblclick',e=>{const r=c.getBoundingClientRect(),h=schHit(kind,e.clientX-r.left,e.clientY-r.top);if(h&&!h.grp){tip().style.display='none';ppSelectTasks([h.id],h.name);return}if(!h){schV=null;schDraw()}})};
  bind($('#schl'),'l');bind($('#schsk'),'s');bind($('#schax'),'a');
  [['#schl','l'],['#schsk','s']].forEach(([q,kind])=>{const c=$(q);c.addEventListener('contextmenu',e=>{const r=c.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;if(kind==='l'&&x<SCH_LW)return;e.preventDefault();tip().style.display='none';
    const h=schHit(kind,x,y);if(!h){schCtx([],null,e);return}if(h.grp){schCtx(h.grp.items.map(i=>i.id),h.grp.label||'Gruppe',e,true);return}schCtx([h.id],h.name,e)})});
  // the real Time-location panel: same controls as the Time-location tab (wheel = both axes, Shift = time, Alt = pel, over an axis = that axis; drag = pan)
  {const c=$('#schtl');let pd=null;const loc=e=>{const r=c.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top,r.width,r.height]};
    const real=()=>schTL&&schT;
    c.addEventListener('wheel',e=>{if(!real())return;e.preventDefault();const [x,y,w,h]=loc(e),f=Math.exp((e.deltaY||e.deltaX)*.0015);
      schWith(c,w,h,()=>zoom(x,y,f,e.shiftKey?'y':e.altKey?'x':x<M.l?'y':y<M.t?'x':null));schDraw()},{passive:false});
    c.addEventListener('pointerdown',e=>{if(!real()||e.button)return;c.setPointerCapture(e.pointerId);pd={x:e.clientX,y:e.clientY,v:{...schT.view},moved:false}});
    c.addEventListener('pointermove',e=>{if(!real())return;const [x,y,w,h]=loc(e);
      if(pd&&(e.buttons&1)){const dx=e.clientX-pd.x,dy=e.clientY-pd.y;if(Math.hypot(dx,dy)>3)pd.moved=true;if(pd.moved){const v=pd.v,kx=(v.x1-v.x0)/(w-M.l-M.r),kt=(v.t1-v.t0)/(h-M.t-M.b);schT.view={...v,x0:v.x0-dx*kx,x1:v.x1-dx*kx,t0:v.t0-dy*kt,t1:v.t1-dy*kt};schTip().style.display='none';schDraw();return}}
      const a=schWith(c,w,h,()=>{const a=hit(x,y);return a?{a,html:tipHtml(a),t:a.kind==='block'?a.t:[Math.min(...a.pts.map(p=>p[1])),Math.max(...a.pts.map(p=>p[1]))]}:null});
      const key=a?String(a.a.id):null;if(key!==(schHov?.key||null)){schHov=a?{key,ids:[a.a.id],t:a.t}:null;schDraw()}c.style.cursor=a?'pointer':'grab';
      const T=schTip();if(a){T.innerHTML=a.html;schPlace(T,e)}else T.style.display='none'});
    c.addEventListener('pointerleave',()=>{if(!real())return;schTip().style.display='none';if(schHov){schHov=null;schDraw()}});
    c.addEventListener('pointerup',e=>{if(!real())return;const p=pd;pd=null;if(p?.moved)return;const [x,y,w,h]=loc(e),a=schWith(c,w,h,()=>hit(x,y));if((e.ctrlKey||e.metaKey)&&a){const k=String(a.id);schSel.has(k)?schSel.delete(k):schSel.add(k);schSel=new Set(schSel);schDraw();return}schSel=a?new Set([String(a.id)]):new Set();schDraw()});
    c.addEventListener('contextmenu',e=>{if(!real())return;e.preventDefault();const [x,y,w,h]=loc(e),a=schWith(c,w,h,()=>hit(x,y));schTip().style.display='none';schCtx(a?[a.id]:[],a?.name,e)})
    c.addEventListener('dblclick',e=>{if(!real())return;const [x,y,w,h]=loc(e),a=schWith(c,w,h,()=>hit(x,y));if(a){schTip().style.display='none';ppSelectTasks([a.id],a.name);return}schT.view={...schT.ext};schDraw()})}
  $('#schtlb').onclick=()=>{schTL=!schTL;if(schTL)schSK=false;store.set('dv-schtl',schTL?'1':'0');store.set('dv-schsk',schSK?'1':'0');schDraw()};
  $('#schfit').onclick=()=>{schV=null;schFitH=true;store.set('dv-schfit','1');if(schT)schT.view={...schT.ext};schDraw()};
  {const b=$('#schsubb');const sync=()=>{b.classList.toggle('on',schSub);b.setAttribute('aria-pressed',schSub)};sync();b.onclick=()=>{schSub=!schSub;store.set('dv-schsub',schSub?'1':'0');sync();schDraw()}}
  {const b=$('#schlanes'),m=$('#schlanem');b.onclick=()=>{if(m.matches(':popover-open')){m.hidePopover();return}schLanesFill();m.showPopover();const r=b.getBoundingClientRect();m.style.left=Math.max(8,Math.min(innerWidth-m.offsetWidth-8,r.left))+'px';m.style.top=(r.bottom+6)+'px'};
    m.onchange=e=>{const t=e.target,n=t.dataset.n;if(n==null)return;if(t.dataset.k==='on'){t.checked?schOff.delete(n):schOff.add(n)}else{t.checked?schHide.add(n):schHide.delete(n)}schDraw();schLanesFill()};
    m.onclick=e=>{if(e.target.closest('[data-all]')){schOff.clear();schHide.clear();schDraw();schLanesFill()}}}
  {const b=$('#schhelp'),m=$('#schhelpm');b.onclick=()=>{if(m.matches(':popover-open')){m.hidePopover();return}m.showPopover();const r=b.getBoundingClientRect();m.style.left=Math.max(8,Math.min(innerWidth-m.offsetWidth-8,r.right-m.offsetWidth))+'px';m.style.top=(r.bottom+6)+'px'}}
  $('#schyin').onclick=()=>schZoomY(1.25);$('#schyout').onclick=()=>schZoomY(.8);
  $('#schskb').onclick=()=>{schSK=!schSK;if(schSK)schTL=false;store.set('dv-schtl',schTL?'1':'0');store.set('dv-schsk',schSK?'1':'0');schDraw()};
  $('#schsrc').onchange=e=>{schSrc=e.target.value;schDraw()};
  const gs=$('#schgrp');gs.value=schGrp;gs.onchange=()=>{schGrp=gs.value;store.set('dv-schgrp',schGrp);schDraw()};
  const gp=$('#schgrip');gp.addEventListener('pointerdown',e=>{if(e.button)return;e.preventDefault();gp.setPointerCapture(e.pointerId);const y0=e.clientY,h0=schTLH;
    const mv=ev=>{schTLH=Math.round(Math.max(90,Math.min(innerHeight*.7,h0+ev.clientY-y0)));schDraw()},up=()=>{store.set('dv-schtlh',String(schTLH));gp.removeEventListener('pointermove',mv);gp.removeEventListener('pointerup',up)};
    gp.addEventListener('pointermove',mv);gp.addEventListener('pointerup',up)});gp.addEventListener('dblclick',()=>{schTLH=260;store.set('dv-schtlh','260');schDraw()});
  const g2=$('#schskgrip');g2.addEventListener('pointerdown',e=>{if(e.button)return;e.preventDefault();g2.setPointerCapture(e.pointerId);const y0=e.clientY,h0=schSKH;
    const mv=ev=>{schSKH=Math.round(Math.max(90,Math.min(innerHeight*.7,h0+ev.clientY-y0)));schDraw()},up=()=>{store.set('dv-schskh',String(schSKH));g2.removeEventListener('pointermove',mv);g2.removeEventListener('pointerup',up)};
    g2.addEventListener('pointermove',mv);g2.addEventListener('pointerup',up)});g2.addEventListener('dblclick',()=>{schSKH=200;store.set('dv-schskh','200');schDraw()});
  new ResizeObserver(()=>schDraw()).observe($('#rpschw'))}

/* ---------- hide tasks from the view: right-click → «Skjul fra visning» adds them to a project «exclusion filter» (an own filter with
   rule «Aktivitet er ingen av [...]», plus the filter that was active as its base, so the view stays the same minus the hidden tasks) ---------- */
const schPN=()=>(typeof projName==='function'&&projName())||TP?.file||'';
const schExcl=()=>UF.filter(f=>f.excl&&(f.proj||'')===schPN());
const schExRule=f=>{let r=f.rules.find(r=>r.field==='task'&&r.op==='notin');if(!r){r={field:'task',op:'notin',value:[]};f.rules.unshift(r)}if(!Array.isArray(r.value))r.value=[];return r};
const schNm=id=>{const get=x=>TP.A.by.get(x),t=get(id);return t?tpTaskName(t,get):null};
let schUndo=null;
function schToast(html,undo){let t=$('#schtoast');if(!t){t=document.createElement('div');t.id='schtoast';t.setAttribute('role','status');document.body.append(t)}
  t.innerHTML=html+(undo?' <button type="button" class="btn">Angre</button>':'');t.hidden=false;const b=t.querySelector('button');if(b)b.onclick=()=>{t.hidden=true;undo()};const arm=()=>{clearTimeout(t._t);t._t=setTimeout(()=>t.hidden=true,10000)};arm();t.onpointerenter=()=>clearTimeout(t._t);t.onpointerleave=arm}
function schSnap(){const ufs=JSON.stringify(UF),cur=fsel.value;return ()=>{UF.length=0;JSON.parse(ufs).forEach(f=>UF.push(f));saveUF();fillFilters();ufApply(cur)}}
// target: id of an exclusion filter, or 'new'
function schHideTasks(ids,target){if(!TP||!ids.length)return;const undo=schSnap(),cur=fsel.value,pn=schPN();
  let f=target==='new'?null:UF.find(x=>x.id===target);
  if(!f){const names=new Set(UF.map(x=>x.name));let nm='Skjult i visning',i=2;while(names.has(nm))nm='Skjult i visning '+i++;
    f={id:'u:'+Date.now().toString(36)+Math.random().toString(36).slice(2,6),name:nm,match:'all',excl:true,proj:pn,rules:[]};UF.push(f)}
  if(cur!==f.id){// base = what is shown now (another exclusion filter passes on its own base)
    const cf=cur.startsWith('u:')?UF.find(x=>x.id===cur):null;f.rules=f.rules.filter(r=>!r.base);
    if(cf?.excl)cf.rules.filter(r=>r.base).forEach(r=>f.rules.push(JSON.parse(JSON.stringify(r))));
    else if(cf)f.rules.push({field:'uf',op:'in',value:[cf.name],base:1});
    else if(cur){const ff=TP.F.list.find(x=>x.id===cur);if(ff)f.rules.push({field:'file',op:'in',value:[ff.name],base:1})}}
  const r=schExRule(f),nms=[...new Set(ids.map(schNm).filter(Boolean))],add=nms.filter(n=>!r.value.includes(n));r.value.push(...add);
  saveUF();fillFilters();schSel=new Set();schHov=null;ufApply(f.id);
  const n=ids.length;schToast(`${n===1?'1 aktivitet':n+' aktiviteter'} skjult med filteret <b>${esc(f.name)}</b>`,undo)}
function schShowAll(f){const undo=schSnap(),r=schExRule(f),n=r.value.length;r.value=[];saveUF();fillFilters();ufApply(f.id);schToast(`${n} skjulte vises igjen`,undo)}
function schCtx(ids,label,e,grp){if(!TP)return;let m=$('#schctx');if(!m){m=document.createElement('div');m.id='schctx';m.setAttribute('popover','');m.setAttribute('role','menu');document.body.append(m)}
  ids=ids.map(String);if(ids.length===1&&schSel.size>1&&schSel.has(ids[0])){ids=[...schSel];label=null}
  const EX=schExcl(),act=EX.find(f=>f.id===fsel.value),n=ids.length,get=x=>TP.A.by.get(x);
  const dup=n===1?(()=>{const nm=schNm(ids[0]);return nm?[...TP.A.by.values()].filter(t=>t._cls==='domain__Task'&&!(t.children||[]).some(c=>get(c)?._cls==='domain__Task')&&tpTaskName(t,get)===nm).length:1})():1;
  const what=n===1?'aktiviteten':`de ${n} aktivitetene`,X='<i class="xo"></i>';
  let h=`<div class="rch"><b>${esc(label||(n?n+' markerte aktiviteter':'Skjematisk'))}</b><span>${n?grp?`Gruppe med ${n} aktiviteter`:n>1?'Markert med Ctrl/⌘ + klikk':'':act?`Filter: ${esc(act.name)}`:'Høyreklikk en aktivitet for å skjule den'}</span></div>`;
  if(n){if(act)h+=`<button type="button" role="menuitem" data-t="${esc(act.id)}">${X}<span>Skjul ${what}</span></button>`;
    else if(EX.length===1)h+=`<button type="button" role="menuitem" data-t="${esc(EX[0].id)}">${X}<span>Skjul ${what}</span></button>`;
    EX.filter(f=>f!==act&&!(EX.length===1&&!act)).forEach(f=>h+=`<button type="button" role="menuitem" data-t="${esc(f.id)}">${X}<span>Skjul i «${esc(f.name)}»</span></button>`);
    h+=`<button type="button" role="menuitem" data-t="new">${X}<span>${EX.length?'Skjul i nytt skjulefilter':'Skjul '+what}</span></button>`;
    if(dup>1)h+=`<p>${dup} aktiviteter heter det samme. Filteret skjuler på navn, så alle ${dup} skjules.</p>`;
    if(!EX.length)h+=`<p>Lager filteret «Skjult i visning» for dette prosjektet. Det tar med filteret som er valgt nå, og kan endres under Egne filtre.</p>`}
  if(act){const k=schExRule(act).value.length;h+=(n?'<hr>':'')+`<button type="button" role="menuitem" data-a="all" ${k?'':'disabled'}><i class="nw">↺</i><span>Vis alle skjulte igjen${k?' ('+k+')':''}</span></button><button type="button" role="menuitem" data-a="edit"><i class="nw">✎</i><span>Rediger «${esc(act.name)}» …</span></button><button type="button" role="menuitem" data-a="off"><i class="nw">×</i><span>Slå av filteret</span></button>`}
  if(n===1)h+=`<hr><button type="button" role="menuitem" data-a="tl"><i class="nw">↗</i><span>Vis i Time-location</span></button>`;
  if(!n&&!act){if(!EX.length)return;h+=EX.map(f=>`<button type="button" role="menuitem" data-u="${esc(f.id)}"><i class="nw">✓</i><span>Bruk «${esc(f.name)}»</span></button>`).join('')}
  m.innerHTML=h;m.onclick=ev=>{const b=ev.target.closest('button');if(!b||b.disabled)return;m.hidePopover();
    if(b.dataset.t)schHideTasks(ids,b.dataset.t);else if(b.dataset.u)ufApply(b.dataset.u);
    else if(b.dataset.a==='all')schShowAll(act);else if(b.dataset.a==='edit')ufOpen(act.id);else if(b.dataset.a==='off')ufApply('');
    else if(b.dataset.a==='tl')ppSelectTasks([ids[0]],label)};
  m.showPopover();m.style.left=Math.max(8,Math.min(e.clientX,innerWidth-m.offsetWidth-8))+'px';m.style.top=Math.max(8,Math.min(e.clientY,innerHeight-m.offsetHeight-8))+'px';m.querySelector('button:not([disabled])')?.focus()}
