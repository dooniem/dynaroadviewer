/* ---------- Rapport: «Skjematisk» – activities per area as boxes along a time line (one swimlane per area from Oppdeling),
   with the skråstrek in a panel on top: time runs left→right like the boxes, the main line runs top→bottom, so the two can be read
   together (Magnus Dec 16). Wheel = zoom time, drag = pan, dblclick = whole plan, hover = card, click = mark in both,
   double click = show in Time-location. ---------- */
let schV=null,schTL=store.get('dv-schtl')!=='0',schHov=null,schSel=null,schData=null,schLay=null,schTLH=+store.get('dv-schtlh')||220;
const SCH_LW=168,SCH_BH=18,SCH_GAP=4;
function schBuild(){const L=repLast;if(!L?.X||!TP)return null;const key=[L.r?.id,TP.fl?.rep||'',JSON.stringify(L.X.areas.map(a=>a.segs))].join('#');
  if(schData&&schData.src===L&&schData.key===key)return schData;
  const A=TP.A,get=k=>A.by.get(k),GT=tpGantt(A,TP.fl?.rep||''),X=L.X,BA=tpBalAreas(A,X.areas),XB=ppBase();
  const lanes=X.areas.map((a,i)=>({name:a.name||('Område '+(i+1)),col:rpCol(i),items:[]})),other={name:'Utenfor områdene',col:'#9aa0ab',items:[],other:true},tl=[];
  let t0=Infinity,t1=-Infinity;
  GT.rows.forEach(r=>{if(r.sum||!isFinite(r.t0)||!isFinite(r.t1))return;const t=get(r.id);if(!t||t.__dynamic?.['TimeLocationView/visible']===false)return;
    // area: a side road / location that belongs wholly to one area, else the area whose stretch covers most of the task
    let ai=BA.whole.get(t.location);
    if(ai==null){let best=-1,bo=-Infinity;const a0=r.s0,a1=r.s1;(BA.segs.get(t.location)||[]).forEach(s=>{const lo=s.a==null?-Infinity:s.a,hi=s.b==null?Infinity:s.b,ov=a0==null?0:Math.min(hi,a1)-Math.max(lo,a0)+(a0===a1&&a0>=lo&&a0<=hi?1e-3:0);if(ov>bo){bo=ov;best=s.ai}});if(best>=0&&bo>=0)ai=best}
    const it={id:r.id,name:r.name||'(uten navn)',t0:r.t0,t1:Math.max(r.t0,r.t1),ms:!!r.ms,color:r.color||'#8a8f98',r,ai};(ai!=null&&lanes[ai]?lanes[ai]:other).items.push(it);
    t0=Math.min(t0,r.t0);t1=Math.max(t1,r.t1);
    // the same task on the skråstrek panel when it lies on the main line (or a parallel lane)
    const on=XB?.chain?.length?chOn(XB,t.location):null;if(on&&r.s0!=null){const lo=on.f(r.s0),hi=on.f(r.s1),p0=XB.pos(on.c.name,lo),p1=XB.pos(on.c.name,hi);
      if(p0!=null&&p1!=null)tl.push({it,blk:t.order===2||t.mustHaul===false,pa:t.order===1?p1:p0,pb:t.order===1?p0:p1})}});
  if(other.items.length)lanes.push(other);lanes.forEach(l=>l.items.sort((a,b)=>a.t0-b.t0||b.t1-a.t1));
  return schData={src:L,key,lanes,tl,X:XB,areas:X,t:[t0,t1],bands:GT.bands||[]}}
const schTip=()=>{let d=$('#schtip');if(!d){d=document.createElement('div');d.id='schtip';document.body.append(d)}return d};
function schCard(it){const r=it.r,d=Math.max(1,Math.round((it.t1-it.t0)/DAY));
  return tipCard(it.name,r.loc||'',[['Start',fmtD(it.t0)],['Slutt',fmtD(it.t1)],['Varighet',it.ms?'milepæl':(r.days!=null?nb(r.days):d)+' d'],r.s0!=null?['Pel',`${nb(r.s0,0)} – ${nb(r.s1,0)}`]:null,['Materiale',r.mat||''],['Mengde',r.qty>0?nb(r.qty)+(r.unit?' '+r.unit:''):'']])}
function schTicks(a,b,w){const span=b-a,days=span/DAY,pxd=w/Math.max(1,days);return pxd>18?'d':pxd>3?'w':pxd>.9?'m':pxd>.25?'q':'y'}
function schDraw(){const W0=$('#rpschw');if(!W0||W0.hidden)return;const D=schBuild();if(!D)return;
  if(!schV||schV.k!==D.key){const pad=(D.t[1]-D.t[0])*.02||DAY*7;schV={k:D.key,a:D.t[0]-pad,b:D.t[1]+pad}}
  $('#schtlw').hidden=!schTL||!D.tl.length;$('#schgrip').hidden=!schTL||!D.tl.length;$('#schtlw').style.height=schTLH+'px';
  $('#schtlb').classList.toggle('on',schTL);$('#schtlb').setAttribute('aria-pressed',schTL);$('#schtlb').disabled=!D.tl.length;$('#schtlb').title=D.tl.length?'Vis skråstreken for hovedlinja over boksene, med samme tidsakse':'Ingen aktiviteter på hovedlinja';
  const ink=css('--ink'),mute=css('--mute'),line=css('--line'),bg=css('--bg'),pan=css('--panel'),acc=css('--acc'),d=devicePixelRatio||1;
  const fit=(c,h)=>{const W=Math.floor(c.parentElement.clientWidth);if(W<60)return null;if(c.width!==Math.round(W*d)||c.height!==Math.round(h*d)){c.width=Math.round(W*d);c.height=Math.round(h*d)}c.style.width=W+'px';c.style.height=h+'px';const g=c.getContext('2d');g.setTransform(d,0,0,d,0,0);g.clearRect(0,0,W,h);return {g,W}};
  const ax=$('#schax'),f0=fit(ax,36);if(!f0)return;const W=f0.W,pw=W-SCH_LW-8,sx=t=>SCH_LW+(t-schV.a)/(schV.b-schV.a)*pw;
  // holiday bands and month/year lines, shared by all three canvases
  const grid=(g,y0,h,lab)=>{g.save();g.beginPath();g.rect(SCH_LW,y0,pw,h);g.clip();g.fillStyle=pan;D.bands.forEach(b=>{const x0=sx(b[0]),x1=sx(b[1]);if(x1>SCH_LW&&x0<SCH_LW+pw)g.fillRect(x0,y0,Math.max(1,x1-x0),h)});
    const kind=schTicks(schV.a,schV.b,pw),dt=new Date(schV.a);dt.setHours(0,0,0,0);dt.setDate(1);if(kind==='y'||kind==='q')dt.setMonth(kind==='y'?0:Math.floor(dt.getMonth()/3)*3);
    g.lineWidth=1;for(let k=0;k<600&&dt.getTime()<schV.b;k++){const x=Math.round(sx(dt.getTime()))+.5,yr=dt.getMonth()===0;g.strokeStyle=yr?mute:line;g.globalAlpha=yr?.55:1;g.beginPath();g.moveTo(x,y0);g.lineTo(x,y0+h);g.stroke();g.globalAlpha=1;
      if(lab)lab(dt,x,kind);if(kind==='y')dt.setFullYear(dt.getFullYear()+1);else if(kind==='q')dt.setMonth(dt.getMonth()+3);else dt.setMonth(dt.getMonth()+1)}g.restore()};
  // time axis: years above, months (or quarters) below
  {const g=f0.g;g.fillStyle=bg;g.fillRect(0,0,W,36);g.font='600 12px Inter,sans-serif';g.textBaseline='middle';const MN=['jan','feb','mar','apr','mai','jun','jul','aug','sep','okt','nov','des'];
    grid(g,0,36,(dt,x,kind)=>{g.fillStyle=ink;g.textAlign='left';if(dt.getMonth()===0){g.font='600 12px Inter,sans-serif';g.fillText(String(dt.getFullYear()),x+4,10)}
      const nx=sx(new Date(dt.getFullYear(),dt.getMonth()+(kind==='q'?3:1),1).getTime())-x;if(kind!=='y'&&nx>22){g.font='11px Inter,sans-serif';g.fillStyle=mute;g.fillText(kind==='q'?'K'+(Math.floor(dt.getMonth()/3)+1):nx>30?MN[dt.getMonth()]:MN[dt.getMonth()][0].toUpperCase(),x+4,27)}});
    const y0=new Date(schV.a).getFullYear();if(sx(new Date(y0+1,0,1).getTime())-SCH_LW>40){g.font='600 12px Inter,sans-serif';g.fillStyle=ink;g.textAlign='left';g.fillText(String(y0),SCH_LW+4,10)}
    g.strokeStyle=line;g.beginPath();g.moveTo(0,35.5);g.lineTo(W,35.5);g.stroke();g.fillStyle=mute;g.font='11px Inter,sans-serif';g.textAlign='left';g.fillText(D.lanes.reduce((s,l)=>s+l.items.length,0)+' aktiviteter',8,18)}
  // swimlanes: greedy packing in rows, label inside the box when it fits, else to the right of it
  const lc=$('#schl'),hits=[];const mg=lc.getContext('2d');mg.font='12px Inter,sans-serif';
  const lay=D.lanes.map(l=>{const rows=[];const P=l.items.map(it=>{const x0=sx(it.t0),x1=it.ms?x0:Math.max(sx(it.t1),x0+3),tw=mg.measureText(it.name).width+10,inside=!it.ms&&x1-x0>=tw,e=inside?x1:x1+(it.ms?8:4)+tw;
      let r=rows.findIndex(end=>end<x0-3);if(r<0){r=rows.length;rows.push(e)}else rows[r]=e;return {it,x0,x1,tw,inside,r}});return {l,P,n:Math.max(1,rows.length)}});
  const LH=k=>k*(SCH_BH+SCH_GAP)+SCH_GAP+10;let H=0;lay.forEach(o=>{o.y=H;o.h=Math.max(46,LH(o.n));H+=o.h});H=Math.min(H,30000);
  const f1=fit(lc,Math.max(H,10));if(!f1)return;const g=f1.g;
  lay.forEach((o,li)=>{const y=o.y;g.fillStyle=li%2?css('--panel'):bg;g.globalAlpha=li%2?.45:1;g.fillRect(0,y,W,o.h);g.globalAlpha=1});
  grid(g,0,H);
  lay.forEach(o=>{const y=o.y;g.strokeStyle=line;g.beginPath();g.moveTo(0,y+o.h-.5);g.lineTo(W,y+o.h-.5);g.stroke();
    // lane head: colour bar + area name + count
    g.fillStyle=o.l.col;g.fillRect(0,y+1,4,o.h-2);g.fillStyle=ink;g.font='600 12.5px Inter,sans-serif';g.textAlign='left';g.textBaseline='top';let nm=o.l.name;while(nm.length>3&&g.measureText(nm).width>SCH_LW-22)nm=nm.slice(0,-2);g.fillText(nm===o.l.name?nm:nm+'…',12,y+8);
    g.fillStyle=mute;g.font='11.5px Inter,sans-serif';g.fillText(o.l.items.length+' aktiviteter',12,y+25);g.strokeStyle=line;g.beginPath();g.moveTo(SCH_LW-.5,y);g.lineTo(SCH_LW-.5,y+o.h);g.stroke();
    g.save();g.beginPath();g.rect(SCH_LW,y,pw+8,o.h);g.clip();g.textBaseline='middle';g.font='12px Inter,sans-serif';
    o.P.forEach(p=>{const by=y+SCH_GAP+5+p.r*(SCH_BH+SCH_GAP),it=p.it,on=schSel===it.id||schHov===it.id;if(p.x1<SCH_LW-200||p.x0>W)return;
      const lt=isLight(it.color);g.fillStyle=it.color;
      if(it.ms){g.beginPath();g.moveTo(p.x0,by+2);g.lineTo(p.x0+6,by+SCH_BH/2);g.lineTo(p.x0,by+SCH_BH-2);g.lineTo(p.x0-6,by+SCH_BH/2);g.closePath();g.fill();g.strokeStyle=lt?'#0006':'#0003';g.lineWidth=1;g.stroke()}
      else{g.fillRect(p.x0,by,p.x1-p.x0,SCH_BH);g.strokeStyle=lt?'#0005':'#0002';g.lineWidth=1;g.strokeRect(p.x0+.5,by+.5,p.x1-p.x0-1,SCH_BH-1)}
      if(on){g.strokeStyle=acc;g.lineWidth=2;g.strokeRect(p.x0-2,by-2,Math.max(4,p.x1-p.x0)+4,SCH_BH+4)}
      if(p.inside){g.fillStyle=lt?'#1b1d22':'#fff';g.textAlign='center';let t=it.name;g.fillText(t,(Math.max(p.x0,SCH_LW)+Math.min(p.x1,W))/2>p.x0+p.tw/2?(p.x0+p.x1)/2:p.x0+p.tw/2,by+SCH_BH/2+.5)}
      else{g.fillStyle=ink;g.textAlign='left';g.fillText(it.name,p.x1+(it.ms?8:4),by+SCH_BH/2+.5)}
      hits.push({x0:p.x0-(it.ms?6:0),x1:Math.max(p.x1+(it.ms?6:0),p.x0+4),y0:by,y1:by+SCH_BH,it})});g.restore()});
  schLay={hits,sx,pw,W};
  // skråstrek panel: main line top→bottom (area bands from the split), the same time axis as the boxes
  if(schTL&&D.tl.length){const c=$('#schtl'),f2=fit(c,schTLH);if(f2){const g=f2.g,h=schTLH,XB=D.X,tot=XB.tot||1,t=8,ph=h-16,sy=p=>t+p/tot*ph;g.fillStyle=bg;g.fillRect(0,0,W,h);
      const bnd=D.areas.split?D.areas.bounds:null;if(bnd)for(let i=0;i<bnd.length-1;i++){const y0=sy(bnd[i]),y1=sy(bnd[i+1]);g.fillStyle=rpCol(i);g.globalAlpha=.07;g.fillRect(SCH_LW,y0,pw,y1-y0);g.globalAlpha=1;g.fillStyle=rpCol(i);g.fillRect(SCH_LW-6,y0+1,3,Math.max(1,y1-y0-2));
        g.font='600 11.5px Inter,sans-serif';g.textAlign='right';g.textBaseline='middle';if(y1-y0>14){let nm=D.areas.areas[i]?.name||'';while(nm.length>3&&g.measureText(nm).width>SCH_LW-24)nm=nm.slice(0,-2);g.fillText(nm,SCH_LW-12,(y0+y1)/2)}
        if(i){g.strokeStyle=rpCol(i);g.setLineDash([4,3]);g.beginPath();g.moveTo(SCH_LW,Math.round(y0)+.5);g.lineTo(SCH_LW+pw,Math.round(y0)+.5);g.stroke();g.setLineDash([])}}
      else{g.fillStyle=mute;g.font='11.5px Inter,sans-serif';g.textAlign='right';g.textBaseline='middle';g.fillText('Hovedlinja',SCH_LW-12,t+ph/2)}
      // location names along the left edge
      g.font='10.5px Inter,sans-serif';g.fillStyle=mute;g.textAlign='left';g.textBaseline='top';if(!bnd)XB.chain.forEach(cc=>{const y=sy(cc.base);if(sy(cc.base+cc.s1-cc.s0)-y>12)g.fillText(cc.name.slice(0,22),8,y+2)});
      grid(g,t,ph);g.strokeStyle=line;g.strokeRect(SCH_LW+.5,t+.5,pw-1,ph-1);
      g.save();g.beginPath();g.rect(SCH_LW,t,pw,ph);g.clip();const tlh=[];
      D.tl.forEach(s=>{const it=s.it,x0=sx(it.t0),x1=sx(it.t1);if(x1<SCH_LW||x0>W)return;const on=schSel===it.id||schHov===it.id;g.strokeStyle=it.color;g.fillStyle=it.color;
        if(s.blk){const y0=sy(Math.min(s.pa,s.pb)),y1=sy(Math.max(s.pa,s.pb));g.globalAlpha=.35;g.fillRect(x0,y0,Math.max(2,x1-x0),Math.max(2,y1-y0));g.globalAlpha=1;g.lineWidth=on?2.5:1;g.strokeRect(x0,y0,Math.max(2,x1-x0),Math.max(2,y1-y0))}
        else{g.lineWidth=on?4:2;g.beginPath();g.moveTo(x0,sy(s.pa));g.lineTo(Math.max(x1,x0+1),sy(s.pb));g.stroke()}
        if(on){g.strokeStyle=acc;g.globalAlpha=.35;g.lineWidth=9;g.beginPath();if(s.blk)g.strokeRect(x0,sy(Math.min(s.pa,s.pb)),Math.max(2,x1-x0),Math.max(2,Math.abs(sy(s.pb)-sy(s.pa))));else{g.moveTo(x0,sy(s.pa));g.lineTo(Math.max(x1,x0+1),sy(s.pb));g.stroke()}g.globalAlpha=1}
        tlh.push({s,x0,x1,y0:sy(s.pa),y1:sy(s.pb)})});g.restore();schLay.tl=tlh;schLay.tlt=t;schLay.tlph=ph}}}
function schHit(kind,x,y){if(!schLay)return null;if(kind==='l')return schLay.hits.find(h=>x>=h.x0-2&&x<=h.x1+2&&y>=h.y0-2&&y<=h.y1+2)?.it||null;
  let best=null,bd=7;(schLay.tl||[]).forEach(h=>{let d;if(h.s.blk){const ya=Math.min(h.y0,h.y1),yb=Math.max(h.y0,h.y1);d=x>=h.x0-2&&x<=Math.max(h.x1,h.x0+2)+2&&y>=ya-2&&y<=yb+2?0:99}
    else{const dx=h.x1-h.x0,dy=h.y1-h.y0,L2=dx*dx+dy*dy;let u=L2?((x-h.x0)*dx+(y-h.y0)*dy)/L2:0;u=Math.max(0,Math.min(1,u));d=Math.hypot(h.x0+u*dx-x,h.y0+u*dy-y)}if(d<bd){bd=d;best=h.s.it}});return best}
// wheel = zoom time around the pointer, drag = pan, dblclick = whole plan, hover = card, click = mark, double click = Time-location
{const tip=()=>schTip();let drag=null;
  const bind=(c,kind)=>{
    c.addEventListener('wheel',e=>{if(!schV||!schLay)return;e.preventDefault();const r=c.getBoundingClientRect(),x=e.clientX-r.left;if(kind==='l'&&!e.ctrlKey&&Math.abs(e.deltaY)>Math.abs(e.deltaX)&&!e.altKey&&e.shiftKey){return}
      const f=(x-SCH_LW)/schLay.pw,tm=schV.a+f*(schV.b-schV.a),k=Math.exp((e.deltaY||e.deltaX)*.0015),span=Math.max(DAY*7,Math.min((schData.t[1]-schData.t[0])*3,(schV.b-schV.a)*k));schV.a=tm-f*span;schV.b=schV.a+span;schDraw()},{passive:false});
    c.addEventListener('pointerdown',e=>{if(e.button)return;drag={x:e.clientX,a:schV.a,b:schV.b,moved:false}});
    c.addEventListener('pointermove',e=>{const r=c.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;
      if(drag&&(e.buttons&1)){const dx=e.clientX-drag.x;if(Math.abs(dx)>3)drag.moved=true;if(drag.moved){const dt=dx/schLay.pw*(drag.b-drag.a);schV.a=drag.a-dt;schV.b=drag.b-dt;tip().style.display='none';schDraw();return}}
      const it=x>SCH_LW?schHit(kind,x,y):null,id=it?.id||null;if(id!==schHov){schHov=id;schDraw()}c.style.cursor=it?'pointer':x>SCH_LW?'grab':'';
      const T=tip();if(it){T.innerHTML=schCard(it);T.style.display='block';const tw=T.offsetWidth,th=T.offsetHeight;T.style.left=Math.min(e.clientX+14,innerWidth-tw-8)+'px';T.style.top=(e.clientY+16+th>innerHeight?e.clientY-th-10:e.clientY+16)+'px'}else T.style.display='none'});
    c.addEventListener('pointerleave',()=>{tip().style.display='none';if(schHov){schHov=null;schDraw()}});
    c.addEventListener('pointerup',e=>{const d0=drag;drag=null;if(d0?.moved)return;const r=c.getBoundingClientRect(),it=schHit(kind,e.clientX-r.left,e.clientY-r.top);const id=it?.id||null;if(id!==schSel){schSel=id;schDraw()}});
    c.addEventListener('dblclick',e=>{const r=c.getBoundingClientRect(),it=schHit(kind,e.clientX-r.left,e.clientY-r.top);if(it){tip().style.display='none';ppSelectTasks([it.id],it.name);return}schV=null;schDraw()})};
  bind($('#schl'),'l');bind($('#schtl'),'t');bind($('#schax'),'a');
  $('#schtlb').onclick=()=>{schTL=!schTL;store.set('dv-schtl',schTL?'1':'0');schDraw()};$('#schfit').onclick=()=>{schV=null;schDraw()};
  const gp=$('#schgrip');gp.addEventListener('pointerdown',e=>{if(e.button)return;e.preventDefault();gp.setPointerCapture(e.pointerId);const y0=e.clientY,h0=schTLH;
    const mv=ev=>{schTLH=Math.round(Math.max(90,Math.min(innerHeight*.6,h0+ev.clientY-y0)));schDraw()},up=()=>{store.set('dv-schtlh',String(schTLH));gp.removeEventListener('pointermove',mv);gp.removeEventListener('pointerup',up)};
    gp.addEventListener('pointermove',mv);gp.addEventListener('pointerup',up)});gp.addEventListener('dblclick',()=>{schTLH=220;store.set('dv-schtlh','220');schDraw()});
  new ResizeObserver(()=>schDraw()).observe($('#rpschw'))}
