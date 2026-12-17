/* ---------- layout ---------- */
const M={l:72,t:58,r:10,b:10};const TWK=58;let tSel=null,tsDrag=null,tsPill=null; // time axis columns: year 0–30 · month 30–58 · week 58–M.l
let W=0,H=0,dpr=1;
const X=c=>M.l+(c-view.x0)/(view.x1-view.x0)*(W-M.l-M.r);
const Y=t=>M.t+(t-view.t0)/(view.t1-view.t0)*(H-M.t-M.b);
const iX=x=>view.x0+(x-M.l)/(W-M.l-M.r)*(view.x1-view.x0);
const iY=y=>view.t0+(y-M.t)/(H-M.t-M.b)*(view.t1-view.t0);
const probe=document.createElement('i');probe.style.display='none';document.body.append(probe);
function css(v){probe.style.color=`var(${v})`;return getComputedStyle(probe).color}
function resize(){const r=wrap.getBoundingClientRect();if(r.width<80||r.height<80)return;dpr=window.devicePixelRatio||1;W=r.width;const pip=pipActive();const ph=pip?Math.round(Math.max(120,Math.min(r.height-180,pipH))):0;wrap.style.setProperty('--pipH',ph+'px');
  H=pip?r.height-ph-8:r.height;if(pip&&(MW!==W||MH!==ph)&&typeof pipFocused!=='undefined')pipFocused=false;MW=W;MH=pip?ph:H;cv.width=W*dpr;cv.height=H*dpr;const m=document.getElementById('mc');if(m){m.width=MW*dpr;m.height=MH*dpr}const g_=document.getElementById('gc');if(g_){g_.width=W*dpr;g_.height=H*dpr}draw();if(typeof gdraw==='function'&&mode==='gantt')gdraw();if(typeof mdraw==='function')mdraw()}

function match(a){return !q||a.name.toLowerCase().includes(q)}
function nice(span,px,minPx){const raw=span/(px/minPx),p=10**Math.floor(Math.log10(raw));return [1,2,5,10].map(m=>m*p).find(s=>s>=raw)}

function draw(){clampView();if(view&&ext&&!(isFinite(view.x0)&&isFinite(view.x1)&&isFinite(view.t0)&&isFinite(view.t1)&&view.x1-view.x0>1e-3&&view.t1-view.t0>3600e3))view={...ext};
  if(!P||!W)return;
  const bg=css('--bg'),ink=css('--ink'),mute=css('--mute'),ln=css('--line');
  const dark=(()=>{const m=bg.match(/\d+/g)||[255];return (+m[0]+ +m[1]+ +m[2])<300})();
  ctx.setTransform(dpr,0,0,dpr,0,0);ctx.fillStyle=bg;ctx.fillRect(0,0,W,H);
  const cw=W-M.l-M.r,ch=H-M.t-M.b;
  // location rulers (header)
  const RH=40;M.t=RH+(opts.names?18:4);
  ctx.save();ctx.beginPath();ctx.rect(M.l,0,cw,H);ctx.clip();
  P.sections.forEach(s=>{if(s.stacked)return;const a=X(s.from),b=X(s.to);if(b<M.l||a>W)return;
    ctx.globalAlpha=dark?.07:.08;ctx.fillStyle=s.color;ctx.fillRect(a,M.t,b-a,H-M.t);ctx.globalAlpha=1;
    ctx.strokeStyle=dark?'#0005':'#0002';ctx.beginPath();ctx.moveTo(a+.5,RH);ctx.lineTo(a+.5,H);ctx.stroke()});
  const ruler=(s,y0,h,th=h)=>{const a=Math.min(X(s.from),X(s.to)),b=Math.max(X(s.from),X(s.to));if(b<M.l||a>W||b-a<.5)return;
    ctx.save();ctx.beginPath();ctx.rect(a,y0,b-a,h);ctx.clip();
    const RA=dark?.6:.5;ctx.fillStyle=bg;ctx.fillRect(a,y0,b-a,h);ctx.globalAlpha=RA;ctx.fillStyle=s.color;ctx.fillRect(a,y0,b-a,h);ctx.globalAlpha=1;
    const bgv=dark?13:255;const rgb=(ctx.fillStyle.match(/[0-9a-f]{2}/gi)||['cc','cc','cc']).slice(0,3).map(v=>parseInt(v,16)*RA+bgv*(1-RA));const lum=(.299*rgb[0]+.587*rgb[1]+.114*rgb[2])/255;
    const tc=lum<.5?'#fff':'#111';ctx.strokeStyle=tc;ctx.fillStyle=tc;ctx.lineWidth=1;
    const sx=st=>X(s.from)+(st-s.s0)/((s.s1-s.s0)||1)*(X(s.to)-X(s.from));
    const pxPerM=Math.abs(b-a)/(Math.abs(s.s1-s.s0)||1);
    const major=nice(Math.abs(s.s1-s.s0)||1,Math.max(b-a,1),60);
    const div=[10,5,2,1].find(d=>major/d*pxPerM>=6)||1,minor=major/div;
    const lo=Math.min(s.s0,s.s1),hi=Math.max(s.s0,s.s1),bot=y0+th;
    ctx.beginPath();
    for(let k=Math.ceil(lo/minor-1e-9);k*minor<=hi+1e-9;k++){const c=k*minor,x=Math.round(sx(c))+.5;if(x<M.l-2||x>W+2)continue;
      const isMaj=Math.abs(c/major-Math.round(c/major))<1e-6,isHalf=!isMaj&&div%2===0&&Math.abs((c/major)*2-Math.round((c/major)*2))<1e-6;
      const L=isMaj?th*.55:isHalf?th*.38:th*.2;ctx.moveTo(x,bot);ctx.lineTo(x,bot-L)}
    ctx.stroke();
    ctx.font=`${h>24?11:9}px Inter,sans-serif`;ctx.textAlign='left';ctx.textBaseline='top';let lastEnd=-1e9;
    const lab=[];for(let k=Math.ceil(lo/major-1e-9);k*major<=hi+1e-9;k++){const c=k*major;lab.push([sx(c),c])}lab.sort((p,q)=>p[0]-q[0]);
    for(const [x,c] of lab){const t=String(Math.round(c*100)/100),tw=ctx.measureText(t).width;if(x+2<lastEnd)continue;ctx.fillText(t,x+2,y0+2);lastEnd=x+2+tw+6}
    ctx.restore();
    ctx.strokeStyle=dark?'#000a':'#0008';ctx.strokeRect(Math.max(a,M.l-1)+.5,y0+.5,Math.min(b,W)-Math.max(a,M.l-1)-1,h-1)};
  const stk=P.sections.filter(s=>s.stacked);
  P.sections.forEach(s=>{if(s.stacked)return;const lo=Math.min(s.from,s.to),hi=Math.max(s.from,s.to);ruler(s,0,RH,stk.some(k=>Math.max(k.from,k.to)>lo&&Math.min(k.from,k.to)<hi)?RH/2:RH)});
  P.sections.forEach(s=>{if(s.stacked)ruler(s,RH/2,RH/2)});
  if(opts.names){ctx.font='500 11px Inter,sans-serif';ctx.textAlign='left';ctx.textBaseline='middle';ctx.fillStyle=ink;
    P.sections.forEach(s=>{if(s.stacked)return;const a=X(s.from),b=X(s.to);if(b<M.l||a>W||b-a<14)return;ctx.save();ctx.beginPath();ctx.rect(a,RH,b-a,18);ctx.clip();ctx.fillText((s.rev?'⇆ ':'')+s.name,Math.max(a,M.l)+3,RH+9);ctx.restore()})}
  if(hdrHov&&pipActive()){const s_=hdrHov,a=Math.max(X(Math.min(s_.from,s_.to)),M.l),b=Math.min(X(Math.max(s_.from,s_.to)),W),y0=s_.stacked?RH/2:0,h=s_.stacked?RH/2:(opts.names?RH+18:RH);
    if(b>a){ctx.save();ctx.strokeStyle=css('--acc');ctx.lineWidth=2;ctx.beginPath();ctx.roundRect(a+1,y0+1,b-a-2,h-2,3);ctx.stroke();ctx.restore()}}
  ctx.restore();
  // time axis
  ctx.save();ctx.beginPath();ctx.rect(0,M.t,W,ch);ctx.clip();
  const pxMonth=ch/((view.t1-view.t0)/(30.44*DAY));
  const ML='JFMAMJJASOND',MN=['jan','feb','mar','apr','mai','jun','jul','aug','sep','okt','nov','des'];
  const d0=new Date(view.t0);let y=d0.getUTCFullYear(),m=d0.getUTCMonth();
  ctx.font='11px Inter,sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
  for(;;m++){const t=Date.UTC(y,m,1);if(t>view.t1)break;const yy=Y(t),yn=Y(Date.UTC(y,m+1,1));const mo=((m%12)+12)%12;
    ctx.strokeStyle=mo===0?(dark?'#ffffff40':'#00000040'):ln;ctx.lineWidth=mo===0?1.2:1;
    if(pxMonth>3||mo===0){ctx.beginPath();ctx.moveTo(mo===0?0:30,Math.round(yy)+.5);ctx.lineTo(W,Math.round(yy)+.5);ctx.stroke()}
    if(pxMonth>=6.5){ctx.fillStyle=mute;ctx.font=pxMonth>=13?'11px Inter,sans-serif':pxMonth>=9?'9px Inter,sans-serif':'7.5px Inter,sans-serif';ctx.fillText(pxMonth>=13?MN[mo]:ML[mo],(30+TWK)/2,(yy+yn)/2)}
    if(pxMonth>120){ctx.strokeStyle=ln;ctx.setLineDash([2,4]);for(let w=1;w<5;w++){const wy=Y(t+w*7*DAY);if(wy<yn){ctx.beginPath();ctx.moveTo(M.l,wy);ctx.lineTo(W,wy);ctx.stroke()}}ctx.setLineDash([])}
  }
  ctx.lineWidth=1;
  // week column (Magnus: like Topcon, just the week boxes; numbers only when they fit), holidays of the view calendar shaded in it
  {const pxW=ch/((view.t1-view.t0)/(7*DAY));if(pxW>=2.5){const wk0=Math.floor(view.t0/DAY)*DAY;let t=wk0-((new Date(wk0).getUTCDay()+6)%7)*DAY;
    if(P.bands){ctx.fillStyle=dark?'#ffffff22':'#00000026';P.bands.forEach(([b,e])=>{const y0=Y(b),y1=Y(e);if(y1>M.t&&y0<H)ctx.fillRect(TWK,y0,M.l-TWK,Math.max(1,y1-y0))})}
    ctx.font='9px Inter,sans-serif';ctx.textAlign='center';
    for(;t<=view.t1;t+=7*DAY){const a=Y(t),b=Y(t+7*DAY);if(Math.floor(t/(7*DAY))%2){ctx.fillStyle=dark?'#ffffff0c':'#0000000a';ctx.fillRect(TWK,a,M.l-TWK,b-a)}
      ctx.strokeStyle=ln;ctx.beginPath();ctx.moveTo(TWK,Math.round(a)+.5);ctx.lineTo(M.l,Math.round(a)+.5);ctx.stroke();
      if(pxW>=13){const d=new Date(t+3*DAY),y1=Date.UTC(d.getUTCFullYear(),0,1),wn=Math.ceil(((d-y1)/DAY+1)/7);ctx.fillStyle=mute;ctx.fillText(wn,(TWK+M.l)/2,(a+b)/2)}}}}
  for(let yr=new Date(view.t0).getUTCFullYear();Date.UTC(yr,0,1)<=view.t1;yr++){
    const a=Math.max(Y(Date.UTC(yr,0,1)),M.t),b=Math.min(Y(Date.UTC(yr+1,0,1)),H);if(b-a<14)continue;
    ctx.save();ctx.translate(15,(a+b)/2);ctx.rotate(-Math.PI/2);ctx.fillStyle=ink;ctx.font='600 12px Inter,sans-serif';ctx.fillText(yr,0,0);ctx.restore();
  }
  ctx.restore();
  ctx.strokeStyle=ln;ctx.beginPath();ctx.moveTo(M.l+.5,M.t);ctx.lineTo(M.l+.5,H);ctx.moveTo(30.5,M.t);ctx.lineTo(30.5,H);ctx.moveTo(TWK+.5,M.t);ctx.lineTo(TWK+.5,H);ctx.moveTo(0,M.t+.5);ctx.lineTo(W,M.t+.5);ctx.stroke();

  // plot area
  ctx.save();ctx.beginPath();ctx.rect(M.l+1,M.t+1,cw,ch);ctx.clip();
  // non-working periods from the view calendar
  if(P.bands){ctx.fillStyle=dark?'#ffffff14':'#0000001a';P.bands.forEach(([b,e])=>{const y0=Y(b),y1=Y(e);if(y1>M.t&&y0<H)ctx.fillRect(M.l,y0,cw,Math.max(1,y1-y0))})}
  // time selection band across the plan
  tsPill=null;if(tSel){let y0=Y(tSel.a),y1=Y(tSel.b);if(y1-y0<4){const c=(y0+y1)/2;y0=c-2;y1=c+2}if(y1>M.t&&y0<H){
    // stronger green, edges with a white casing so the band stays visible when zoomed far out (Magnus)
    ctx.fillStyle='#22a33a';ctx.globalAlpha=dark?.32:.24;ctx.fillRect(M.l,y0,cw,y1-y0);ctx.globalAlpha=1;
    const edge=y=>{ctx.beginPath();ctx.moveTo(M.l,y);ctx.lineTo(W,y);ctx.strokeStyle='#fff';ctx.lineWidth=4;ctx.stroke();ctx.strokeStyle='#1f9d3a';ctx.lineWidth=2;ctx.stroke()};edge(Math.round(y0));edge(Math.round(y1))}}
  // today
  const now=new Date(),today=Date.UTC(now.getFullYear(),now.getMonth(),now.getDate());
  if(opts.today&&today>view.t0&&today<view.t1){const ty=Y(today);ctx.strokeStyle='#e0364d';ctx.setLineDash([6,4]);ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(M.l,ty);ctx.lineTo(W,ty);ctx.stroke();ctx.setLineDash([]);ctx.fillStyle='#e0364d';ctx.font='600 11px Inter';ctx.textAlign='left';ctx.fillText('I dag',M.l+4,ty-7)}
  // deps
  if(opts.deps){P.deps.forEach(dp=>{const a=P.byId.get(dp.from),b=P.byId.get(dp.to);if(!a||!b)return;
    const rel=dp.rel||'fs';const [x1,y1]=(rel[0]==='s'?startPt:endPt)(a),[x2,y2]=(rel[1]==='s'?startPt:endPt)(b);const dim=q&&!(match(a)||match(b));
    ctx.globalAlpha=dim?.06:.55;ctx.strokeStyle=DEPC[dp.type]||DEPC.hard;ctx.lineWidth=1;
    ctx.setLineDash(dp.type==='material'?[6,3]:dp.type==='soft'?[2,3]:[]);
    ctx.beginPath();ctx.moveTo(X(x1),Y(y1));ctx.lineTo(X(x2),Y(y2));ctx.stroke();
    const ang=Math.atan2(Y(y2)-Y(y1),X(x2)-X(x1));ctx.setLineDash([]);ctx.fillStyle=ctx.strokeStyle;ctx.beginPath();ctx.moveTo(X(x2),Y(y2));ctx.lineTo(X(x2)-7*Math.cos(ang-.4),Y(y2)-7*Math.sin(ang-.4));ctx.lineTo(X(x2)-7*Math.cos(ang+.4),Y(y2)-7*Math.sin(ang+.4));ctx.fill()});
    ctx.globalAlpha=1;ctx.setLineDash([])}
  // activities
  const labels=[],thin=[];
  // a block only a few px high (e.g. a 0,01 d milestone across a stretch) is really a line: drawn last, at least 2 px, so a big block's edge can't hide it
  const drawBlk=(a,x,y,w,h,on,hl)=>{ctx.globalAlpha=on?(a.fill??.25):.05;ctx.fillStyle=a.color;ctx.fillRect(x,y,w,h);
      ctx.globalAlpha=on?1:.12;ctx.strokeStyle=a.color;ctx.lineWidth=Math.max(hl?a.w+2:a.w,Math.abs(h)<4||Math.abs(w)<4?2:0);ctx.strokeRect(x,y,w,h)};
  // blocks first, lines on top (as in Topcon: a milestone line on the edge of a block stays visible)
  P.activities.filter(a=>a.kind==='block').concat(P.activities.filter(a=>a.kind!=='block')).forEach(a=>{
    const on=match(a),isS=sel===a||selSet.has(a.id),hl=hover===a||isS;ctx.globalAlpha=on?1:.12;
    // selected: a soft accent halo under the line/box so the selection is easy to find (Magnus)
    if(isS&&on){ctx.save();ctx.globalAlpha=.32;ctx.strokeStyle=css('--acc');ctx.lineWidth=a.w+10;ctx.lineJoin='round';ctx.lineCap='round';ctx.beginPath();
      if(a.kind==='block'){const x=X(a.ch[0]),y=Y(a.t[0]);ctx.strokeRect(x,y,X(a.ch[1])-x,Y(a.t[1])-y)}else{a.pts.forEach(([c,t],i)=>i?ctx.lineTo(X(c),Y(t)):ctx.moveTo(X(c),Y(t)));ctx.stroke()}ctx.restore()}
    if(a.kind==='block'){
      const x=X(a.ch[0]),y=Y(a.t[0]),w=X(a.ch[1])-x,h=Y(a.t[1])-y;
      if(Math.abs(h)<4||Math.abs(w)<4)thin.push([a,x,y,w,h,on,hl]);else drawBlk(a,x,y,w,h,on,hl);
      const LT=labText(a);if(LT&&on){if(Math.abs(h)<4&&Math.abs(w)>=4)labels.push({text:LT,x:x+w/2,y:Math.min(y,y+h),ang:0,maxw:Math.abs(w)*1.6,off:-(Math.max(a.w,2)/2+3)});
        else labels.push({text:LT,x:x+w/2,y:y+h/2,ang:Math.abs(w)<Math.abs(h)*.6&&Math.abs(w)<90?-Math.PI/2:0,maxw:Math.max(Math.abs(w),Math.abs(h)),box:true,y0:Math.min(y,y+h),y1:Math.max(y,y+h),x0:Math.min(x,x+w),x1:Math.max(x,x+w)})}
    }else{
      ctx.strokeStyle=a.color;ctx.lineWidth=hl?a.w+3:a.w;ctx.lineJoin='round';ctx.lineCap='round';
      ctx.setLineDash(dashFor(a.style,a.w));
      ctx.beginPath();a.pts.forEach(([c,t],i)=>i?ctx.lineTo(X(c),Y(t)):ctx.moveTo(X(c),Y(t)));ctx.stroke();ctx.setLineDash([]);
      if(a.marker&&on)drawMarkers(a);
      const LT=labText(a);if(LT&&on){
        const sp=a.pts.map(([c,t])=>[X(c),Y(t)]);const segs=[];let tot=0;
        for(let i=1;i<sp.length;i++){const l=Math.hypot(sp[i][0]-sp[i-1][0],sp[i][1]-sp[i-1][1]);segs.push(l);tot+=l}
        let best=null;
        if(a.lp!=null&&tot>0){let target=tot*a.lp,acc=0;for(let i=0;i<segs.length;i++){if(acc+segs[i]>=target||i===segs.length-1){const f=segs[i]?(target-acc)/segs[i]:0;const [x1,y1]=sp[i],[x2,y2]=sp[i+1];best={x:x1+(x2-x1)*f,y:y1+(y2-y1)*f,dx:x2-x1,dy:y2-y1};break}acc+=segs[i]}}
        else{let bl=-1;for(let i=0;i<segs.length;i++)if(segs[i]>bl){bl=segs[i];const [x1,y1]=sp[i],[x2,y2]=sp[i+1];best={x:(x1+x2)/2,y:(y1+y2)/2,dx:x2-x1,dy:y2-y1}}}
        if(best){let {dx,dy}=best;if(dx<0){dx=-dx;dy=-dy}labels.push({text:LT,x:best.x,y:best.y,ang:Math.atan2(dy,dx),maxw:a.info?1e9:tot*1.6,off:-(a.w/2+4)})}}
    }
  });
  thin.forEach(t=>drawBlk(...t));
  ctx.globalAlpha=1;
  // labels with simple collision avoidance (line-like labels first, so a box label can move aside inside its box)
  ctx.font='12px Inter,sans-serif';ctx.textAlign='center';ctx.textBaseline='bottom';const placed=[];
  const hitP=bx=>placed.some(p=>p.x<bx.x+bx.w&&bx.x<p.x+p.w&&p.y<bx.y+bx.h&&bx.y<p.y+p.h);
  labels.sort((a,b)=>!!a.box-!!b.box).forEach(L=>{const tw=ctx.measureText(L.text).width;if(tw>L.maxw&&!L.box)return;
    const mk=y=>{const bx={x:L.x-tw/2-2,y:y-16,w:tw+4,h:16};if(L.box&&Math.abs(L.ang)<=.6){bx.y=y-8}if(Math.abs(L.ang)>.6){bx.x=L.x-10;bx.y=y-tw/2;bx.w=20;bx.h=tw}return bx};
    let bx=mk(L.y);
    // a box label that collides tries other heights inside its own box (Magnus: «Slakk» vanished next to a milestone label)
    if(hitP(bx)&&L.box&&Math.abs(L.ang)<=.6&&L.y1-L.y0>=12){const x00=L.x,y00=L.y,dxm=Math.max(0,(L.x1-L.x0-tw)/2-6),dym=Math.max(0,(L.y1-L.y0)/2-9),c=[];
      for(let j=0;j<=Math.min(30,Math.ceil(dym/9));j++)for(const sy of j?[-1,1]:[1])for(let i=0;i<=Math.min(30,Math.ceil(dxm/30));i++)for(const sx of i?[1,-1]:[1]){const dy=Math.min(dym,j*9)*sy,dx=Math.min(dxm,i*30)*sx;c.push([Math.hypot(dx,dy*2),dx,dy])}
      c.sort((a,b)=>a[0]-b[0]);bx=null;for(const [,dx,dy] of c){L.x=x00+dx;L.y=y00+dy;const b=mk(L.y);if(!hitP(b)){bx=b;break}}if(!bx)return}
    else if(hitP(bx))return;placed.push(bx);
    ctx.save();ctx.translate(L.x,L.y);ctx.rotate(L.ang);
    if(L.box){ctx.textBaseline='middle';ctx.font='500 12px Inter,sans-serif'}
    ctx.lineWidth=3;ctx.strokeStyle=bg;ctx.strokeText(L.text,0,L.off||0);ctx.fillStyle=ink;ctx.fillText(L.text,0,L.off||0);ctx.restore()});
  // marks
  P.marks.forEach(mk=>{ctx.font=`600 ${mk.size||13}px "Inter Tight",Inter,sans-serif`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineWidth=4;ctx.strokeStyle=bg;ctx.strokeText(mk.text,X(mk.ch),Y(mk.t));ctx.fillStyle=ink;ctx.fillText(mk.text,X(mk.ch),Y(mk.t))});
  ctx.restore();
  drawDemo(ctx,M.l,M.t,W-M.l-M.r,H-M.t-M.b);drawZB(ctx);
  if(tSel){const y0=Math.max(M.t+1,Y(tSel.a)),y1=Math.min(H,Y(tSel.b));if(y1>y0){ctx.save();ctx.fillStyle='#22a33a';ctx.globalAlpha=dark?.45:.38;ctx.fillRect(0,y0,M.l,Math.max(3,y1-y0));ctx.restore()}
    // pill with the period and a ×, top left of the plot: the obvious way out
    ctx.save();ctx.font='600 12px Inter,sans-serif';ctx.textBaseline='middle';const t=tsLabel(tSel),tw=ctx.measureText(t).width,x=M.l+8,y=M.t+8,h=24,w=tw+46;
    ctx.fillStyle='#1f9d3a';ctx.beginPath();ctx.roundRect(x,y,w,h,12);ctx.fill();ctx.fillStyle='#fff';ctx.textAlign='left';ctx.fillText(t,x+12,y+h/2+.5);
    const cx=x+w-16;ctx.strokeStyle='#fff';ctx.lineWidth=1.6;ctx.beginPath();ctx.moveTo(cx-4,y+h/2-4);ctx.lineTo(cx+4,y+h/2+4);ctx.moveTo(cx+4,y+h/2-4);ctx.lineTo(cx-4,y+h/2+4);ctx.stroke();ctx.restore();
    tsPill={x,y,w,h,xx:x+w-30}}
  // pointer in the map panel → the same station as a line through the whole time axis (gone when the pointer leaves the map)
  if(tlMapSt&&pipActive()){const ac=css('--acc'),st=tlMapSt.st;ctx.save();ctx.beginPath();ctx.rect(M.l,M.t,W-M.l-M.r,H-M.t-M.b);ctx.clip();ctx.font='600 11px Inter,sans-serif';ctx.textBaseline='middle';
    P.sections.filter(sc=>sc.id===tlMapSt.id).forEach(sc=>{if(st<Math.min(sc.s0,sc.s1)-1e-6||st>Math.max(sc.s0,sc.s1)+1e-6)return;const x=Math.round(X(sc.from+(st-sc.s0)/((sc.s1-sc.s0)||1)*(sc.to-sc.from)))+.5;
      ctx.strokeStyle=bg;ctx.globalAlpha=.9;ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(x,M.t);ctx.lineTo(x,H-M.b);ctx.stroke();ctx.globalAlpha=1;ctx.strokeStyle=ac;ctx.lineWidth=1.5;ctx.setLineDash([6,4]);ctx.stroke();ctx.setLineDash([]);
      const t='pel '+nb(st,0),tw=ctx.measureText(t).width+12,lx=Math.min(Math.max(M.l+2,x-tw/2),W-M.r-tw-2),ly=M.t+6;ctx.fillStyle=ac;ctx.beginPath();ctx.roundRect(lx,ly,tw,18,9);ctx.fill();ctx.fillStyle='#fff';ctx.textAlign='center';ctx.fillText(t,lx+tw/2,ly+9.5)});ctx.restore()}
  if(tlMouse&&pipLive&&pipActive()){const R=pipRad,{x,y}=tlMouse,ac=css('--acc');ctx.save();ctx.beginPath();ctx.rect(M.l,M.t,W-M.l-M.r,H-M.t-M.b);ctx.clip();
    ctx.fillStyle=ac;ctx.globalAlpha=.07;ctx.fillRect(x-R,y-5,2*R,10);ctx.globalAlpha=.85;ctx.strokeStyle=ac;ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(x-R,y);ctx.lineTo(x+R,y);ctx.moveTo(x-R,y-6);ctx.lineTo(x-R,y+6);ctx.moveTo(x+R,y-6);ctx.lineTo(x+R,y+6);ctx.stroke();
    ctx.globalAlpha=1;pipHits.forEach(h=>{ctx.beginPath();ctx.arc(h.x,y,4,0,7);ctx.fillStyle=h.a.color||ac;ctx.fill();ctx.lineWidth=1.5;ctx.strokeStyle=bg;ctx.stroke()});ctx.restore()}
}
function drawDemo(c,x,y,w,h){if(!DEMO)return;c.save();c.translate(x+w/2,y+h/2);c.rotate(-.35);c.textAlign='center';c.textBaseline='middle';c.fillStyle=css('--ink');c.globalAlpha=.06;
  const fs=Math.max(48,Math.min(180,w/5));c.font=`800 ${fs}px Inter,sans-serif`;c.fillText('DEMO',0,0);c.font=`600 ${Math.round(fs/6)}px Inter,sans-serif`;c.fillText('Fiktivt eksempelprosjekt',0,fs*.62);c.restore()}
function drawZB(c){if(!zb)return;const x=Math.min(zb.x0,zb.x1),y=Math.min(zb.y0,zb.y1),w=Math.abs(zb.x1-zb.x0),h=Math.abs(zb.y1-zb.y0);
  c.save();c.setTransform(dpr,0,0,dpr,0,0);c.fillStyle='rgba(29,43,216,.08)';c.fillRect(x,y,w,h);c.setLineDash([5,4]);c.lineWidth=1.5;c.strokeStyle=css('--acc');c.strokeRect(x+.5,y+.5,w,h);c.restore()}
// Qt pen styles: 1 solid, 2 dash, 3 dot, 4 dash-dot, 5 dash-dot-dot
const dashFor=(st,w)=>{const u=Math.max(1,w);return st===2?[4*u,2*u]:st===3?[u,2*u]:st===4?[4*u,2*u,u,2*u]:st===5?[4*u,2*u,u,2*u,u,2*u]:[]};
function drawMarkers(a){const m=a.marker,sp=a.pts.map(([c,t])=>[X(c),Y(t)]);const dist=Math.max(8,m.dist||50);
  ctx.save();ctx.font=`${Math.max(6,m.size||10)*1.2}px "Segoe UI Symbol","Noto Color Emoji","Apple Color Emoji",sans-serif`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=a.color;
  let next=(m.off||0)+dist/2,acc=0,n=0;
  for(let i=1;i<sp.length&&n<4000;i++){const [x1,y1]=sp[i-1],[x2,y2]=sp[i],L=Math.hypot(x2-x1,y2-y1);
    while(next<=acc+L&&n<4000){const f=(next-acc)/L,x=x1+(x2-x1)*f,y=y1+(y2-y1)*f;if(x>M.l-20&&x<W+20&&y>M.t-20&&y<H+20)ctx.fillText(m.sym,x,y);next+=dist;n++}
    acc+=L}
  ctx.restore()}
const isDummy=a=>opts.dummy&&/dummy/i.test(a.name||'')||opts.vert&&a.info&&Math.abs(a.info.s1-a.info.s0)<=2+1e-6;
const labText=a=>opts.lab==='none'||isDummy(a)?'':a.lbl?a.lbl[opts.lab]:a.name;
const startPt=a=>a.kind==='block'?[(a.ch[0]+a.ch[1])/2,a.t[0]]:a.pts[0][1]<=a.pts.at(-1)[1]?a.pts[0]:a.pts.at(-1);
const endPt=a=>{if(a.kind==='block')return[(a.ch[0]+a.ch[1])/2,a.t[1]];let b=a.pts[0];a.pts.forEach(p=>{if(p[1]>b[1])b=p});return b};

/* ---------- hit test ---------- */
function segD(px,py,x1,y1,x2,y2){const dx=x2-x1,dy=y2-y1,l=dx*dx+dy*dy;let t=l?((px-x1)*dx+(py-y1)*dy)/l:0;t=Math.max(0,Math.min(1,t));return Math.hypot(px-x1-t*dx,py-y1-t*dy)}
function hit(px,py){let best=null,bd=7;
  for(const a of P.activities){if(!match(a))continue;
    if(a.kind==='block'){const x=Math.min(X(a.ch[0]),X(a.ch[1])),x2=Math.max(X(a.ch[0]),X(a.ch[1])),y=Y(a.t[0]),y2=Y(a.t[1]);if(px>=x&&px<=x2&&py>=y&&py<=y2&&bd>=6){best=a;bd=6}}
    else for(let i=1;i<a.pts.length;i++){const d=segD(px,py,X(a.pts[i-1][0]),Y(a.pts[i-1][1]),X(a.pts[i][0]),Y(a.pts[i][1]));if(d<bd){bd=d;best=a}}}
  return best}
const nb=(v,d=2)=>v.toLocaleString('nb-NO',{minimumFractionDigits:d,maximumFractionDigits:d});
function tipCard(title,sub,rows,after){
  return `<div class="tt-h">${esc(title)}</div>`+(sub?`<div class="tt-s">${esc(sub)}</div>`:'')+
    `<dl>${rows.filter(r=>r&&r[1]!=null&&r[1]!=='').map(([k,v])=>`<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>`+
    (after&&after.length?`<div class="tt-a"><span>Etter</span>${after.slice(0,5).map(n=>`<div>${esc(n)}</div>`).join('')}${after.length>5?`<div class="tt-m">+ ${after.length-5} til</div>`:''}</div>`:'')}
function taskRows(a){const i=a.info,g=k=>{for(const [,rows] of a.props||[])for(const [n,v] of rows)if(n===k)return v;return null};
  const du=g('Duration'),q=g('Quantity');
  return [['Start',fmtD(i.t0)],['Slutt',fmtD(i.t1)],['Varighet',du?.days!=null?nb(du.days)+' d':Math.max(1,Math.round((i.t1-i.t0)/DAY))+' d'],
    ['Pel',`${nb(Math.min(i.s0,i.s1),0)} – ${nb(Math.max(i.s0,i.s1),0)}`],['Materiale',i.material||''],['Mengde',typeof q==='string'?q:q&&q.q?nb(q.q)+' '+q.u:i.qty>0?nb(i.qty):'']]}
function tipHtml(a){
  if(a.info){const i=a.info;const pre=P.deps.filter(d=>d.to===a.id).map(d=>P.byId.get(d.from)?.name||'').filter(Boolean);
    return tipCard(a.name,i.loc,taskRows(a),pre)}
  let c0,c1,t0,t1;if(a.kind==='block'){[c0,c1]=a.ch;[t0,t1]=a.t}else{const cs=a.pts.map(p=>p[0]),ts=a.pts.map(p=>p[1]);c0=Math.min(...cs);c1=Math.max(...cs);t0=Math.min(...ts);t1=Math.max(...ts)}
  const pre=P.deps.filter(d=>d.to===a.id).map(d=>`${P.byId.get(d.from)?.name||d.from} (${DEPN[d.type]||d.type})`);
  return tipCard(a.name,'',[['Start',fmtD(t0)],['Slutt',fmtD(t1)],['Varighet',Math.round((t1-t0)/DAY)+' d'],['Pel',`${nb(c0,0)} – ${nb(c1,0)}`],['Mengde',a.qty||'']],pre)}

/* ---------- interaction ---------- */
// keep the time-location view sensible for the active layout: at most ~2x the layout's extent (or the full plan span if wider), and never panned off the plan
function clampView(){if(!view||!ext||!isFinite(view.x0)||!isFinite(view.t0))return;
  const lo=ext.all?Math.min(ext.t0,ext.all[0]):ext.t0,hi=ext.all?Math.max(ext.t1,ext.all[1]):ext.t1;
  // a view wider than the content (at most 20% wider) keeps all content in view; a narrower one may only pan 10% past the edges
  const ax=(a,b,L,H)=>{const E=H-L,max=E*1.2;let w=b-a;if(w>max){const c=(a+b)/2;a=c-max/2;b=c+max/2;w=max}
    if(w>=E){if(a>L)[a,b]=[L,L+w];if(b<H)[a,b]=[H-w,H]}else{const m=w*.1;if(a<L-m)[a,b]=[L-m,L-m+w];if(b>H+m)[a,b]=[H+m-w,H+m]}return [a,b]};
  [view.x0,view.x1]=ax(view.x0,view.x1,ext.x0,ext.x1);[view.t0,view.t1]=ax(view.t0,view.t1,lo,hi)}
function zoom(cx,cy,f,ax){const c=iX(cx),t=iY(cy);
  if(ax!=='y'){const nx0=c-(c-view.x0)*f,nx1=c+(view.x1-c)*f;if(nx1-nx0>20)[view.x0,view.x1]=[nx0,nx1]}
  if(ax!=='x'){const nt0=t-(t-view.t0)*f,nt1=t+(view.t1-t)*f;if(nt1-nt0>2*DAY)[view.t0,view.t1]=[nt0,nt1]}
  draw()}
cv.addEventListener('wheel',e=>{e.preventDefault();const r=cv.getBoundingClientRect();const f=Math.exp((e.deltaY||e.deltaX)*.0015);zoom(e.clientX-r.left,e.clientY-r.top,f,e.shiftKey?'y':e.altKey?'x':e.clientX-r.left<M.l?'y':e.clientY-r.top<M.t?'x':null)},{passive:false});
const ptrs=new Map();let pinch=null;
let downAt=null;
/* ---------- time selection (Magnus, like Topcon's green band): click/drag in the time axis columns (year · month · week) marks those dates across the whole plan.
   A click on the axis while a selection is shown only removes it (never makes a new one); dragging always makes a new one; Shift+click extends; Esc or × in the pill clears ---------- */
const tsUnit=px=>px<30?'y':px<TWK?'m':'w';
const tsStart=(t,u)=>{const d=new Date(t);if(u==='y')return Date.UTC(d.getUTCFullYear(),0,1);if(u==='m')return Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),1);const x=Math.floor(t/DAY)*DAY;return x-((new Date(x).getUTCDay()+6)%7)*DAY};
const tsEnd=(t,u)=>{const a=tsStart(t,u),d=new Date(a);return u==='y'?Date.UTC(d.getUTCFullYear()+1,0,1):u==='m'?Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,1):a+7*DAY};
const tsRange=(t0,t1,u)=>({a:Math.min(tsStart(t0,u),tsStart(t1,u)),b:Math.max(tsEnd(t0,u),tsEnd(t1,u)),u});
const isoWk=t=>{const d=new Date(tsStart(t,'w')+3*DAY),y1=Date.UTC(d.getUTCFullYear(),0,1);return [Math.ceil(((d-y1)/DAY+1)/7),d.getUTCFullYear()]};
function tsLabel(S){const MN=['jan','feb','mar','apr','mai','jun','jul','aug','sep','okt','nov','des'],l=S.b-DAY,ya=new Date(S.a).getUTCFullYear(),yb=new Date(l).getUTCFullYear();let u;
  if(S.u==='w'){const [wa,ya_]=isoWk(S.a),[wb,yb_]=isoWk(l);u=wa===wb&&ya_===yb_?`Uke ${wa} ${ya_}`:ya_===yb_?`Uke ${wa}–${wb} ${ya_}`:`Uke ${wa} ${ya_} – ${wb} ${yb_}`}
  else if(S.u==='m'){const ma=MN[new Date(S.a).getUTCMonth()],mb=MN[new Date(l).getUTCMonth()];u=ya===yb?(ma===mb?`${ma} ${ya}`:`${ma}–${mb} ${ya}`):`${ma} ${ya} – ${mb} ${yb}`}
  else u=ya===yb?String(ya):`${ya}–${yb}`;
  return u+' · '+fmtD(S.a)+' – '+fmtD(l)}
function tsClear(){if(!tSel)return;tSel=null;tsPill=null;draw()}
addEventListener('keydown',e=>{if(e.key==='Escape'&&tSel&&mode==='tl'&&!document.querySelector('dialog[open],:popover-open')&&(typeof cmenu==='undefined'||cmenu.hidden)){tsClear()}});
cv.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'&&e.button!==0&&e.button!==1)return;
  {const r=cv.getBoundingClientRect(),px=e.clientX-r.left,py=e.clientY-r.top;
   if(tsPill&&!e.button&&px>=tsPill.x&&px<=tsPill.x+tsPill.w&&py>=tsPill.y&&py<=tsPill.y+tsPill.h){if(px>=tsPill.xx)tsClear();e.preventDefault();return}
   if(P&&!e.button&&e.isPrimary&&px<M.l&&py>M.t&&!zmode){const u=tsUnit(px),t=iY(py);cv.setPointerCapture(e.pointerId);tip.style.display='none';
     tsDrag={u,t0:e.shiftKey&&tSel?(tSel.a<t?tSel.a:tSel.b-1):t,y0:py,had:!!tSel,shift:e.shiftKey&&!!tSel,moved:false};if(tsDrag.shift){tSel=tsRange(tsDrag.t0,t,tSel.u);draw()}return}}
  if((zmode||e.shiftKey)&&e.isPrimary&&!ptrs.size){const r=cv.getBoundingClientRect();zb={x0:e.clientX-r.left,y0:e.clientY-r.top,x1:e.clientX-r.left,y1:e.clientY-r.top};cv.setPointerCapture(e.pointerId);tip.style.display='none';return}
  downAt={x:e.clientX,y:e.clientY};cv.setPointerCapture(e.pointerId);ptrs.set(e.pointerId,{x:e.clientX,y:e.clientY});cv.classList.add('drag');tip.style.display='none';
  if(ptrs.size===2){const [a,b]=[...ptrs.values()];pinch={d:Math.hypot(a.x-b.x,a.y-b.y)}}});
// location strip in the header: with the map panel on, hover outlines a location and a click offers to move the map panel there
function hdrHit(px,py){if(!P||!P.sections||py<0||py>=M.t||px<M.l)return null;const c=iX(px),RH_=40,inS=s_=>c>=Math.min(s_.from,s_.to)&&c<=Math.max(s_.from,s_.to);
  if(py>=RH_/2&&py<RH_){const k=P.sections.find(s_=>s_.stacked&&inS(s_));if(k)return k}return P.sections.find(s_=>!s_.stacked&&inS(s_))||null}
function pipGoLoc(sec){const l=MAP&&MAP.locById.get(sec.id);if(!l)return false;if(l.cl.length<2){if(l.poly.length<3)return false;pipTarget='loc:'+sec.id;pipFocused=true;fitWorld(l.poly.map(q=>[q[0],q[1]]),null,1.3);mdraw();return true}const a=Math.min(sec.s0,sec.s1),b=Math.max(sec.s0,sec.s1);
  const pts=clSub(l.cl,Math.max(l.s0,a),Math.min(l.s1,b)),A_=clAt(l.cl,sec.s0),B_=clAt(l.cl,sec.s1),dir=[B_[0]-A_[0],B_[1]-A_[1]];
  pipTarget='loc:'+sec.id;pipFocused=true;fitWorld(pts,Math.hypot(dir[0],dir[1])>0?dir:null,1.15);mdraw();return true}
function hdrAsk(sec,cx,cy){const pop=$('#gopop'),l=MAP&&MAP.locById.get(sec.id);
  if(!l||l.cl.length<2&&l.poly.length<3){$('#msg').textContent=`«${sec.name}» har ingen senterlinje eller flate i kartet`;return}
  pop.querySelector('.gq').textContent=sec.name;pop.style.left=Math.max(8,Math.min(innerWidth-260,cx-20))+'px';pop.style.top=(cy+14)+'px';
  pop.querySelector('.go').onclick=()=>{pop.hidePopover();pipGoLoc(sec)};setTimeout(()=>{if(pop.matches(':popover-open'))pop.hidePopover();pop.showPopover();pop.querySelector('.go').focus({preventScroll:true})},0)}
cv.addEventListener('pointermove',e=>{const r=cv.getBoundingClientRect(),px=e.clientX-r.left,py=e.clientY-r.top;
  {const h=!ptrs.size&&!zb&&pipActive()?hdrHit(px,py):null;if(h!==hdrHov){hdrHov=h;cv.style.cursor=h?'pointer':'';draw()}}
  if(zb){zb.x1=px;zb.y1=py;draw();return}
  if(tsDrag){if(Math.abs(py-tsDrag.y0)>3)tsDrag.moved=true;if(tsDrag.moved||tsDrag.shift){tSel=tsRange(tsDrag.t0,iY(Math.max(M.t+1,Math.min(H-M.b,py))),tsDrag.shift?tSel.u:tsDrag.u);draw()}return}
  if(px<M.l&&py>M.t&&!ptrs.size){cv.style.cursor='pointer';const u=tsUnit(px);tip.innerHTML=`<div class="tt-h">${tSel?'Klikk for å fjerne tidsutvalget':'Velg '+(u==='y'?'år':u==='m'?'måned':'uke')}</div><div class="tt-s">${tSel?'Dra for å velge en ny periode. Esc fjerner også.':'Klikk: én '+(u==='y'?'år':u==='m'?'måned':'uke')+' · dra: flere · Shift+klikk: utvid'}</div>`;tip.style.display='block';tip.style.left=(px+14)+'px';tip.style.top=(pipActive()?MH+8:0)+py+16+'px';if(hover){hover=null;draw()}return}
  if(tsPill&&px>=tsPill.x&&px<=tsPill.x+tsPill.w&&py>=tsPill.y&&py<=tsPill.y+tsPill.h){cv.style.cursor='pointer';tip.style.display='none';return}else if(cv.style.cursor==='pointer'&&!hdrHov)cv.style.cursor='';
  if(ptrs.has(e.pointerId)){const p=ptrs.get(e.pointerId);
    if(ptrs.size===1){const dx=e.clientX-p.x,dy=e.clientY-p.y;const sx=(view.x1-view.x0)/(W-M.l-M.r)*dx,sy=(view.t1-view.t0)/(H-M.t-M.b)*dy;view.x0-=sx;view.x1-=sx;view.t0-=sy;view.t1-=sy;p.x=e.clientX;p.y=e.clientY;draw()}
    else{p.x=e.clientX;p.y=e.clientY;const [a,b]=[...ptrs.values()];const d=Math.hypot(a.x-b.x,a.y-b.y);if(pinch&&d>0){zoom((a.x+b.x)/2-r.left,(a.y+b.y)/2-r.top,pinch.d/d);pinch.d=d}}
    return}
  if(!P)return;const a=hit(px,py);if(a!==hover){hover=a;draw()}
  let th_=null;if(!a&&px>M.l&&py>M.t&&TP){const c=iX(px),sc=P.sections.find(s=>!s.stacked&&c>=Math.min(s.from,s.to)&&c<=Math.max(s.from,s.to));
    if(sc){const st=sc.s0+(c-sc.from)/((sc.to-sc.from)||1)*(sc.s1-sc.s0);th_=tipCard(sc.name,'',[['Profil',nb(st,3)],['Dato',fmtD(iY(py))]])}}
  if(pipActive())pipHover(px,py,a);
  if(a||th_){tip.innerHTML=a?tipHtml(a):th_;tip.style.display='block';const tw=tip.offsetWidth,th=tip.offsetHeight,ot=pipActive()?MH+8:0;tip.style.left=Math.min(px+14,W-tw-6)+'px';tip.style.top=ot+(py+16+th>H?py-th-10:py+16)+'px'}else tip.style.display='none'});
const up=e=>{if(tsDrag){const d=tsDrag;tsDrag=null;if(e.type==='pointerup'&&!d.moved&&!d.shift){if(d.had)tSel=null;else tSel=tsRange(d.t0,d.t0,d.u)}draw();return}
  if(zb){const b=zb;zb=null;setZ(false);
    if(e.type==='pointerup'&&Math.abs(b.x1-b.x0)>6&&Math.abs(b.y1-b.y0)>6){
      const xa=Math.max(M.l,Math.min(b.x0,b.x1)),xb=Math.min(W-M.r,Math.max(b.x0,b.x1)),ya=Math.max(M.t,Math.min(b.y0,b.y1)),yb=Math.min(H-M.b,Math.max(b.y0,b.y1));
      if(xb-xa>4&&yb-ya>4){const v={x0:iX(xa),x1:iX(xb),t0:iY(ya),t1:iY(yb)};if(v.x1-v.x0<20){const c=(v.x0+v.x1)/2;v.x0=c-10;v.x1=c+10}if(v.t1-v.t0<DAY){const c=(v.t0+v.t1)/2;v.t0=c-DAY/2;v.t1=c+DAY/2}view=v}}
    draw();return}
  if(downAt&&e.type==='pointerup'&&Math.hypot(e.clientX-downAt.x,e.clientY-downAt.y)<5&&ptrs.size===1){const r=cv.getBoundingClientRect(),px=e.clientX-r.left,py=e.clientY-r.top,hs=pipActive()&&py<M.t?hdrHit(px,py):null;if(hs)hdrAsk(hs,e.clientX,e.clientY);else select(hit(px,py),e.ctrlKey||e.metaKey)}downAt=null;ptrs.delete(e.pointerId);if(ptrs.size<2)pinch=null;if(!ptrs.size)cv.classList.remove('drag')};
cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);cv.addEventListener('lostpointercapture',e=>{if(ptrs.has(e.pointerId))up(e)});
cv.addEventListener('pointerleave',()=>{const hh=!!hdrHov;if(hh){hdrHov=null;cv.style.cursor=''}if(hover||hh){hover=null;draw()}tip.style.display='none'});
cv.addEventListener('dblclick',e=>{const r=cv.getBoundingClientRect(),a=TP?hit(e.clientX-r.left,e.clientY-r.top):null;if(a){openDetails(a);return}view={...ext};draw()});
$('#fit').onclick=()=>{if(mode==='gantt'){gfit();gdraw()}else if(mode==='map'){mfit();mdraw()}else{view={...ext};draw()}};
function setZ(on){zmode=on;const b=$('#zbox');b.classList.toggle('on',on);b.setAttribute('aria-pressed',on);wrap.classList.toggle('zon',on)}
$('#zbox').onclick=()=>setZ(!zmode);
addEventListener('keydown',e=>{if(e.key==='Escape'&&zmode){setZ(false);if(zb){zb=null;draw();mdraw()}}});
{const vm=$('#vmenu'),vb=$('#vbtn');vm.addEventListener('beforetoggle',e=>{if(e.newState!=='open')return;const r=vb.getBoundingClientRect();vm.style.top=(r.bottom+6)+'px';vm.style.right=Math.max(8,innerWidth-r.right)+'px';vm.style.left='auto'});
 vm.addEventListener('toggle',e=>vb.setAttribute('aria-expanded',e.newState==='open'))}
const tog=(id,k)=>{const b=$(id);b.onclick=()=>{opts[k]=!opts[k];b.classList.toggle('on',opts[k]);b.setAttribute('aria-pressed',opts[k]);draw();if(mode==='gantt')gdraw()}};
tog('#tdep','deps');
{const b=$('#tdummy');let on=true;try{on=localStorage.getItem('dv-dummy')!=='0'}catch{}const set_=()=>{opts.dummy=on;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on)};set_();
 b.onclick=()=>{on=!on;try{localStorage.setItem('dv-dummy',on?'1':'0')}catch{}set_();draw();if(MAP)mdraw()}}
{const b=$('#tvert');let on=true;try{on=localStorage.getItem('dv-vert')!=='0'}catch{}const set_=()=>{opts.vert=on;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on)};set_();
 b.onclick=()=>{on=!on;try{localStorage.setItem('dv-vert',on?'1':'0')}catch{}set_();draw();if(MAP)mdraw()}}tog('#ttoday','today');{const b=$('#ttoday');let v=null;try{v=localStorage.getItem('dv-today')}catch{}if(v==='1'){opts.today=true;b.classList.add('on');b.setAttribute('aria-pressed',true)}b.addEventListener('click',()=>{try{localStorage.setItem('dv-today',opts.today?'1':'0')}catch{}})}tog('#tnames','names');{let v=null;try{v=localStorage.getItem('dv-names')}catch{}if(v==='0'){opts.names=false;$('#tnames').classList.remove('on');$('#tnames').setAttribute('aria-pressed',false)}$('#tnames').addEventListener('click',()=>{try{localStorage.setItem('dv-names',opts.names?'1':'0')}catch{}})}
{const ls=$('#tlab');try{const v=localStorage.getItem('dv-lab');if(v)ls.value=v}catch{}opts.lab=ls.value;ls.onchange=()=>{opts.lab=ls.value;try{localStorage.setItem('dv-lab',ls.value)}catch{}draw()}}
$('#q').addEventListener('input',e=>{q=e.target.value.trim().toLowerCase();draw();if(mode==='gantt'){gy=0;gdraw()}if(mode==='map'){mdraw();clearTimeout(qT);qT=setTimeout(mapFitQuery,450)}});
$('#q').addEventListener('keydown',e=>{if(e.key==='Enter'&&mode==='map'){clearTimeout(qT);mapFitQuery()}});
let qT=0;
// map search: zoom to everything that matches, whatever the date
function mapFitQuery(){if(!q||!MAP||mode!=='map')return;let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity;
  MAP.acts.forEach(a=>{if(!a.name.toLowerCase().includes(q)||!a.info)return;const l=MAP.locById.get(a.loc);if(!l||l.cl.length<2)return;
    clSub(l.cl,Math.min(a.info.s0,a.info.s1),Math.max(a.info.s0,a.info.s1)).forEach(([x,y])=>{x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y)})});
  if(!isFinite(x0))return;const pad=60,w=Math.max(x1-x0,60),h=Math.max(y1-y0,60);mv={cx:(x0+x1)/2,cy:(y0+y1)/2,s:Math.min((MW-2*pad)/w,(MH-2*pad-80)/h,40),r:mv?.r||0};mv.cy-=40/mv.s;mdraw()}
const ro=new ResizeObserver(resize);ro.observe(wrap);
matchMedia('(prefers-color-scheme: dark)').addEventListener('change',draw);
new MutationObserver(draw).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});

