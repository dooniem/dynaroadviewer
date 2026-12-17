/* ---------- Gantt ---------- */
const gc=$('#gc');let gctx=gc.getContext('2d');
let G=null,gv=null,gy=0,gHover=null,gHead=null,gPrint=false,gList=[],gLim=Infinity;
const gShut=new Set();
// sorting: click a column header (asc → desc → file order). gSortIn = sort inside each group (keeps the WBS tree)
let gSort=null,gSortIn=true,gCm=null,gRange=null;
// cell range (like Excel): drag over cells in the table, Shift+click extends; Ctrl/Cmd+C copies only those cells
const gRB=()=>{if(!gRange)return null;const nc=gCols().length;if(!nc||!gList.length)return null;const cl=(v,n)=>Math.max(0,Math.min(n-1,v));
  return {r0:cl(Math.min(gRange.a.ri,gRange.b.ri),gList.length),r1:cl(Math.max(gRange.a.ri,gRange.b.ri),gList.length),c0:cl(Math.min(gRange.a.ci,gRange.b.ci),nc),c1:cl(Math.max(gRange.a.ci,gRange.b.ci),nc)}};
const gRangeN=()=>{const b=gRB();return b?(b.r1-b.r0+1)*(b.c1-b.c0+1):0};
const gRangeTSV=()=>{const b=gRB();if(!b)return '';const cols=gCols().slice(b.c0,b.c1+1);return gList.slice(b.r0,b.r1+1).map(r=>cols.map(c=>gCell(r,c).replace(/[\t\r\n]+/g,' ')).join('\t')).join('\n')};
const gInRange=(row,col)=>{const b=gRB();if(!b||!col)return false;const ri=gList.indexOf(row),ci=gCols().indexOf(col);return ri>=b.r0&&ri<=b.r1&&ci>=b.c0&&ci<=b.c1};
const gCellAt=(px,py)=>{if(py<=GHD||px>=gTW())return null;const ri=Math.floor((py-GHD+gy)/GRH);if(ri<0||ri>=gList.length)return null;let x=0,ci=0;for(const c of gCols()){if(px>=x&&px<x+c.w)return {ri,ci};x+=c.w;ci++}return null};
const gSK={num:r=>+r.num,days:r=>r.ms?0:r.days!=null?r.days:isFinite(r.t1-r.t0)?(r.t1-r.t0)/DAY:null,t0:r=>isFinite(r.t0)?r.t0:null,t1:r=>isFinite(r.t1)?r.t1:null,qty:r=>r.qty||null,s0:r=>r.sum?null:r.s0,s1:r=>r.sum?null:r.s1,done:r=>r.done};
const gColl=new Intl.Collator('nb',{numeric:true,sensitivity:'base'});
function gCmp(col,dir){const f=gSK[col.k];return (a,b)=>{let x,y;if(f){x=f(a);y=f(b);if(!isFinite(x))x=null;if(!isFinite(y))y=null}else{x=String(col.v(a)??'');y=String(col.v(b)??'');if(x==='')x=null;if(y==='')y=null}
  if(x==null||y==null)return x==null&&y==null?a.i-b.i:x==null?1:-1;const c=f?x-y:gColl.compare(x,y);return c?c*dir:a.i-b.i}}
function gOrder(){const R=G.rows;if(!gSort)return R;const col=GCOLS.find(c=>c.k===gSort.k);if(!col)return R;const cmp=gCmp(col,gSort.dir);
  if(!gSortIn)return R.filter(r=>!r.sum).sort(cmp);
  const kids=new Map();R.forEach(r=>{const k=r.parent??-1;if(!kids.has(k))kids.set(k,[]);kids.get(k).push(r)});
  const out=[],walk=k=>{const l=kids.get(k);if(!l)return;l.sort(cmp).forEach(r=>{out.push(r);walk(r.i)})};walk(-1);
  if(out.length<R.length){const seen=new Set(out);R.forEach(r=>{if(!seen.has(r))out.push(r)})}return out}
const gSelRow=r=>selSet.has(r.id)||!!sel&&sel.id===r.id;
const gFlat=()=>!!gSort&&!gSortIn;
function gSortBy(k){gRange=null;if(!gSort||gSort.k!==k)gSort={k,dir:1};else if(gSort.dir===1)gSort.dir=-1;else gSort=null;gy=0;gdraw()}
const gCell=(r,col)=>String(col.k==='name'?r.name:col.v(r)??'');
const gTSV=(rows,head)=>{const cols=gCols(),cl=v=>String(v).replace(/[\t\r\n]+/g,' ');return (head?[cols.map(c=>c.n).join('\t')]:[]).concat(rows.map(r=>cols.map(c=>cl(gCell(r,c))).join('\t'))).join('\n')};
function gFlash(t,x,y){tip.innerHTML=`<div class="tt-h">${esc(t)}</div>`;tip.style.display='block';const r=gc.getBoundingClientRect();tip.style.left=Math.max(4,Math.min(x-r.left+10,W-tip.offsetWidth-6))+'px';tip.style.top=Math.max(4,y-r.top-34)+'px';clearTimeout(gFlash.t);gFlash.t=setTimeout(()=>tip.style.display='none',1200)}
async function gCopy(t,x,y,what){const ok=await copyText(t);gFlash(ok?what+' kopiert':'Kopiering ble blokkert av nettleseren',x,y)}
const GRH=22,GHH=18,GHD=GHH*3;
const MON=['januar','februar','mars','april','mai','juni','juli','august','september','oktober','november','desember'];
const GCOLS=[
  {k:'num',n:'ID',w:54,r:1,on:1,v:r=>r.num??''},
  {k:'name',n:'Navn',w:250,on:1,v:r=>r.name},
  {k:'days',n:'Varighet',w:72,r:1,on:1,v:r=>r.ms?'0 d':r.days!=null?nb(r.days,r.days>=100||Math.abs(r.days-Math.round(r.days))<.05?0:1)+' d':isFinite(r.t1-r.t0)?Math.max(0,Math.round((r.t1-r.t0)/DAY))+' d':''},
  {k:'t0',n:'Start',w:80,on:1,v:r=>isFinite(r.t0)?fmtD(r.t0):''},
  {k:'t1',n:'Slutt',w:80,on:1,v:r=>isFinite(r.t1)?fmtD(r.t1):''},
  {k:'loc',n:'Location',w:150,v:r=>r.loc},
  {k:'mat',n:'Materiale',w:120,v:r=>r.mat},
  {k:'qty',n:'Mengde',w:110,r:1,v:r=>r.qty?nb(r.qty)+(r.unit?' '+r.unit:''):''},
  {k:'s0',n:'Pel fra',w:70,r:1,v:r=>r.s0!=null&&!r.sum?nb(r.s0,0):''},
  {k:'s1',n:'Pel til',w:70,r:1,v:r=>r.s1!=null&&!r.sum?nb(r.s1,0):''},
  {k:'cal',n:'Kalender',w:130,v:r=>r.calName},
  {k:'pred',n:'Forgjengere',w:120,v:r=>r.preds.map(id=>G.byId.get(id)?.num).filter(v=>v!=null).join(', ')},
  {k:'done',n:'Fullført',w:66,r:1,v:r=>Math.round(r.done*100)+' %'},
  {k:'wbs',n:'WBS',w:80,v:r=>r.wbs},
  {k:'comment',n:'Kommentar',w:180,v:r=>r.comment}];
{let s={};try{s=JSON.parse(store.get('dv-gcols')||'{}')}catch{}GCOLS.forEach(c=>{c.w0=c.w;c.on0=!!c.on;if(s[c.k]){c.w=s[c.k].w||c.w;c.on=s[c.k].on?1:0}})}
const gSave=()=>store.set('dv-gcols',JSON.stringify(Object.fromEntries(GCOLS.map(c=>[c.k,{w:Math.round(c.w),on:c.on?1:0}]))));
const gCols=()=>GCOLS.filter(c=>c.on);
const gTW=()=>Math.min(Math.max(120,W*.75),gCols().reduce((s,c)=>s+c.w,0)+1);
const GX=t=>gTW()+(t-gv.t0)/DAY*gv.ppd, iGX=x=>gv.t0+(x-gTW())/gv.ppd*DAY;

function gBuild(){
  if(TP){G=tpGantt(TP.A,TP.fl.gantt);
    let acts=[];try{acts=tpBuild(TP.A,lsel.value,TP.fl.gantt,{all:true}).activities}catch(e){console.warn(e)}
    G.acts=new Map(acts.map(a=>[a.id,a]))}
  else if(P){const rows=P.activities.map((a,i)=>{let t0,t1,c0,c1;if(a.kind==='block'){[t0,t1]=a.t;[c0,c1]=a.ch}else{const ts=a.pts.map(p=>p[1]),cs=a.pts.map(p=>p[0]);t0=Math.min(...ts);t1=Math.max(...ts);c0=Math.min(...cs);c1=Math.max(...cs)}
      return {id:a.id,num:a.id,name:a.name,depth:0,sum:false,t0,t1,ms:false,days:null,loc:'',mat:'',unit:'',qty:null,s0:c0,s1:c1,done:0,wbs:'',comment:'',calName:'',color:a.color,preds:P.deps.filter(d=>d.to===a.id).map(d=>d.from),parent:null,i}});
    let tmin=Infinity,tmax=-Infinity;rows.forEach(r=>{tmin=Math.min(tmin,r.t0);tmax=Math.max(tmax,r.t1)});
    G={rows,deps:P.deps.map(d=>({from:d.from,to:d.to,type:d.type,rel:'fs'})),bands:P.bands||[],t:[tmin,tmax],gaps:()=>[],acts:new Map(P.activities.map(a=>[a.id,a]))}}
  else{G=null;return}
  G.byId=new Map(G.rows.map(r=>[r.id,r]));gRange=null;
  if(!gv||!isFinite(gv.t0))gfit()}
function gfit(){if(!G||!isFinite(G.t[0])){gv={t0:Date.now(),ppd:2};return}const cw=Math.max(100,W-gTW());const span=(G.t[1]-G.t[0])/DAY||30;gv={ppd:cw/(span*1.04),t0:G.t[0]-span*.02*DAY}}
function gVisible(){if(!G)return [];const R=G.rows,O=gOrder();
  if(q){const keep=new Set();R.forEach(r=>{if(r.name.toLowerCase().includes(q)||String(r.num)===q){let x=r;while(x&&!keep.has(x.i)){keep.add(x.i);x=x.parent!=null?R[x.parent]:null}}});return O.filter(r=>keep.has(r.i))}
  if(gFlat())return O;
  const out=[];let hide=-1;O.forEach(r=>{if(hide>=0&&r.depth>hide)return;hide=-1;out.push(r);if(r.sum&&gShut.has(r.id))hide=r.depth});return out}
const gAct=r=>{let a=G.acts.get(r.id);if(a)return a;
  a={id:r.id,name:r.name,color:r.color,info:{loc:r.loc,s0:r.s0??0,s1:r.s1??0,material:r.mat,qty:r.qty||0,t0:r.t0,t1:r.t1},
    props:[['General',[['ID',r.num],['Name',r.name],['WBS',r.wbs],['Comment',r.comment]]],
      ['Schedule',[['Calendar',r.calName],['Start',{d:isFinite(r.t0)?r.t0:null}],['Finish',{d:isFinite(r.t1)?r.t1:null}],['Duration',r.days!=null?{days:r.days}:null],['Predecessors',r.preds.map(id=>G.byId.get(id)?.name).filter(Boolean).join(', ')]]],
      ['Actuals',[['Completion',Math.round(r.done*100)+'%']]]]};
  G.acts.set(r.id,a);return a};
function gTip(r){const rows=[['Start',isFinite(r.t0)?fmtD(r.t0):''],['Slutt',isFinite(r.t1)?fmtD(r.t1):''],['Varighet',GCOLS[2].v(r)]];
  if(!r.sum&&r.s0!=null)rows.push(['Pel',`${nb(r.s0,0)} – ${nb(r.s1,0)}`]);if(r.mat)rows.push(['Materiale',r.mat]);if(r.qty)rows.push(['Mengde',GCOLS[7].v(r)]);
  return tipCard(r.name,r.sum?'Sammendrag'+(r.loc?' · '+r.loc:''):r.ms?'Milepæl':r.loc,rows,r.preds.map(id=>G.byId.get(id)?.name).filter(Boolean))}

function gdraw(){
  if(mode!=='gantt'&&!gPrint||!W)return;if(!G)gBuild();
  const c=gctx;c.setTransform(dpr,0,0,dpr,0,0);
  const bg=css('--bg'),ink=css('--ink'),mute=css('--mute'),ln=css('--line'),pan=css('--panel'),acc=css('--acc');
  const dark=(()=>{const m=bg.match(/\d+/g)||[255];return (+m[0]+ +m[1]+ +m[2])<300})();
  c.fillStyle=bg;c.fillRect(0,0,W,H);
  if(!G){c.fillStyle=mute;c.font='13px Inter,sans-serif';c.fillText('Ingen plan lastet.',20,30);return}
  gList=gVisible();const TW=gTW(),cols=gCols();
  const maxY=Math.max(0,gList.length*GRH-(H-GHD)+GRH);if(!gPrint)gy=Math.max(0,Math.min(gy,maxY));
  const r0=Math.max(0,Math.floor(gy/GRH)),r1=Math.min(gList.length,gLim,Math.ceil((gy+H-GHD)/GRH)+1);
  const rowY=i=>GHD+i*GRH-gy;
  const tA=iGX(TW),tB=iGX(W);
  const selOn=r=>!gPrint&&(selSet.has(r.id)||sel&&sel.id===r.id);
  // ---- chart body
  c.save();c.beginPath();c.rect(TW,GHD,W-TW,H-GHD);c.clip();
  if(gv.ppd>=5){c.fillStyle=dark?'#ffffff08':'#0000000a';const d0=Math.floor(tA/DAY)*DAY;for(let d=d0;d<tB;d+=DAY){const wd=new Date(d).getUTCDay();if(wd===0||wd===6)c.fillRect(GX(d),GHD,gv.ppd,H-GHD)}}
  c.fillStyle=dark?'#ffffff14':'#0000001a';(G.bands||[]).forEach(([b,e])=>{if(e<tA||b>tB)return;const x0=GX(b),x1=GX(e);c.fillRect(x0,GHD,Math.max(1,x1-x0),H-GHD)});
  // row stripes, selection, hover
  for(let i=r0;i<r1;i++){const r=gList[i],y=rowY(i);
    if(selOn(r)){c.fillStyle=acc;c.globalAlpha=.12;c.fillRect(0,y,W,GRH);c.globalAlpha=1}
    else if(!gPrint&&gHover===r){c.fillStyle=dark?'#ffffff0d':'#0000000a';c.fillRect(0,y,W,GRH)}}
  // month / year grid
  {const D=new Date(tA);let y=D.getUTCFullYear(),m=D.getUTCMonth();for(;;){const t=Date.UTC(y,m,1);if(t>tB)break;const x=Math.round(GX(t))+.5;
    if(gv.ppd*30>14||m===0){c.strokeStyle=m===0?(dark?'#ffffff30':'#00000030'):ln;c.beginPath();c.moveTo(x,GHD);c.lineTo(x,H);c.stroke()}if(++m>11){m=0;y++}}}
  if(opts.today&&!gPrint){const x=GX(Date.now());c.strokeStyle='#d33';c.setLineDash([4,3]);c.beginPath();c.moveTo(x,GHD);c.lineTo(x,H);c.stroke();c.setLineDash([])}
  // dependencies
  if(opts.deps){const idx=new Map(gList.map((r,i)=>[r.id,i]));
    G.deps.forEach(d=>{const ia=idx.get(d.from),ib=idx.get(d.to);if(ia==null||ib==null)return;if(Math.max(ia,ib)<r0-1||Math.min(ia,ib)>r1)return;
      const A_=gList[ia],B_=gList[ib];const fromEnd=d.rel==='fs'||d.rel==='ff',toEnd=d.rel==='ff'||d.rel==='sf';
      const xa=GX(fromEnd?A_.t1:A_.t0),xb=GX(toEnd?B_.t1:B_.t0),ya=rowY(ia)+GRH/2,yb=rowY(ib)+GRH/2;if(!isFinite(xa+xb))return;
      const out=fromEnd?xa+6:xa-6,inn=toEnd?xb+6:xb-6;const ym=yb+(yb>ya?-GRH/2:GRH/2);
      c.strokeStyle=DEPC[d.type]||DEPC.hard;c.globalAlpha=.55;c.lineWidth=1;c.setLineDash(d.type==='soft'?[3,2]:[]);c.beginPath();c.moveTo(xa,ya);c.lineTo(out,ya);
      c.lineTo(out,ym);c.lineTo(inn,ym);c.lineTo(inn,yb);c.lineTo(xb+(toEnd?3:-3),yb);
      c.stroke();c.setLineDash([]);c.fillStyle=c.strokeStyle;c.beginPath();const s=toEnd?1:-1;c.moveTo(xb,yb);c.lineTo(xb+s*5,yb-3);c.lineTo(xb+s*5,yb+3);c.closePath();c.fill();c.globalAlpha=1})}
  // bars
  for(let i=r0;i<r1;i++){const r=gList[i],y=rowY(i)+GRH/2;if(!isFinite(r.t0)||!isFinite(r.t1))continue;
    const x0=GX(r.t0),x1=Math.max(GX(r.t1),x0+1);if(x1<TW-10||x0>W+10)continue;const on=selOn(r)||gHover===r&&!gPrint;
    if(r.ms){c.fillStyle=ink;c.beginPath();c.moveTo(x0,y-7);c.lineTo(x0+7,y);c.lineTo(x0,y+7);c.lineTo(x0-7,y);c.closePath();c.fill();continue}
    if(r.sum){c.fillStyle=ink;c.fillRect(x0,y-5,x1-x0,6);c.beginPath();c.moveTo(x0,y+1);c.lineTo(x0+5,y+1);c.lineTo(x0,y+6);c.closePath();c.moveTo(x1,y+1);c.lineTo(x1-5,y+1);c.lineTo(x1,y+6);c.closePath();c.fill();continue}
    const segs=[];let s=r.t0;G.gaps(r).forEach(([a,b])=>{segs.push([s,a]);s=b});segs.push([s,r.t1]);
    c.fillStyle=r.color;c.strokeStyle=r.color;c.lineWidth=1.5;
    segs.forEach(([a,b],k)=>{const xa=GX(a),xb=Math.max(GX(b),xa+1);c.globalAlpha=.85;c.beginPath();c.roundRect?c.roundRect(xa,y-6,xb-xa,12,2):c.rect(xa,y-6,xb-xa,12);c.fill();c.globalAlpha=1;
      if(k){const xp=GX(segs[k-1][1]);c.beginPath();c.moveTo(xp,y+.5);c.lineTo(xa,y+.5);c.stroke()}});
    if(r.done>0){c.fillStyle=dark?'#fff8':'#0006';c.fillRect(x0,y-1.5,(x1-x0)*Math.min(1,r.done),3)}
    if(on){c.strokeStyle=acc;c.lineWidth=2;c.strokeRect(x0-2,y-8,x1-x0+4,16)}}
  c.restore();
  // ---- timeline header: year / month / week
  c.fillStyle=pan;c.fillRect(TW,0,W-TW,GHD);
  c.save();c.beginPath();c.rect(TW,0,W-TW,GHD);c.clip();c.textBaseline='middle';c.font='500 11px Inter,sans-serif';
  {const y0=new Date(tA).getUTCFullYear(),y1=new Date(tB).getUTCFullYear();for(let y=y0;y<=y1;y++){const a=GX(Date.UTC(y,0,1)),b=GX(Date.UTC(y+1,0,1));
    c.strokeStyle=ln;c.beginPath();c.moveTo(Math.round(a)+.5,0);c.lineTo(Math.round(a)+.5,GHD);c.stroke();
    const tx=Math.max(a,TW)+6;if(b-tx>30){c.fillStyle=ink;c.textAlign='left';c.fillText(String(y),tx,GHH/2+1)}}}
  {c.font='11px Inter,sans-serif';const D=new Date(tA);let y=D.getUTCFullYear(),m=D.getUTCMonth();for(;;){const t=Date.UTC(y,m,1);if(t>tB)break;const a=GX(t),b=GX(Date.UTC(y,m+1,1)),w=b-a;
    c.strokeStyle=ln;c.beginPath();c.moveTo(Math.round(a)+.5,GHH);c.lineTo(Math.round(a)+.5,GHD);c.stroke();
    const mw=gv.ppd*28,lab=mw>74?MON[m]:mw>28?MON[m].slice(0,3):mw>11?MON[m][0].toUpperCase():'';if(lab){c.fillStyle=ink;c.textAlign='center';const cx=Math.min(Math.max((a+b)/2,TW+c.measureText(lab).width/2+4),b-c.measureText(lab).width/2-2);c.fillText(lab,cx,GHH*1.5+1)}
    if(++m>11){m=0;y++}}}
  // weeks: bars only (no numbers), alternate shading so holidays line up with the weeks
  if(gv.ppd*7>=6){const d0=Math.floor(tA/DAY)*DAY;let t=d0-((new Date(d0).getUTCDay()+6)%7)*DAY;for(;t<tB;t+=7*DAY){const a=GX(t),b=GX(t+7*DAY);
    if(Math.floor(t/(7*DAY))%2){c.fillStyle=dark?'#ffffff0c':'#0000000a';c.fillRect(a,GHH*2,b-a,GHH)}
    c.strokeStyle=ln;c.beginPath();c.moveTo(Math.round(a)+.5,GHH*2+3);c.lineTo(Math.round(a)+.5,GHD);c.stroke()}}
  c.fillStyle=dark?'#ffffff22':'#00000026';(G.bands||[]).forEach(([b,e])=>{if(e<tA||b>tB)return;const x0=GX(b),x1=GX(e);c.fillRect(x0,GHH*2,Math.max(1,x1-x0),GHH)});
  c.strokeStyle=ln;c.beginPath();[GHH,GHH*2].forEach(y=>{c.moveTo(TW,y+.5);c.lineTo(W,y+.5)});c.stroke();
  c.restore();
  // ---- table
  c.fillStyle=bg;c.fillRect(0,GHD,TW,H-GHD);
  for(let i=r0;i<r1;i++){const r=gList[i];if(selOn(r)){c.fillStyle=acc;c.globalAlpha=.12;c.fillRect(0,rowY(i),TW,GRH);c.globalAlpha=1}else if(!gPrint&&gHover===r){c.fillStyle=dark?'#ffffff0d':'#0000000a';c.fillRect(0,rowY(i),TW,GRH)}}
  {const b=!gPrint&&gRB();if(b){let x=0,xa=0,xb=0;cols.forEach((col,ci)=>{if(ci===b.c0)xa=x;x+=col.w;if(ci===b.c1)xb=x});const ya=rowY(b.r0),yb=rowY(b.r1)+GRH;
    c.save();c.beginPath();c.rect(0,GHD,TW,H-GHD);c.clip();c.fillStyle=acc;c.globalAlpha=.13;c.fillRect(xa,ya,xb-xa,yb-ya);c.globalAlpha=1;c.strokeStyle=acc;c.lineWidth=2;c.strokeRect(xa+1,ya+1,xb-xa-3,yb-ya-2);c.restore()}}
  c.save();c.beginPath();c.rect(0,GHD,TW,H-GHD);c.clip();c.textBaseline='middle';
  for(let i=r0;i<r1;i++){const r=gList[i],y=rowY(i);let x=0;
    c.strokeStyle=ln;c.globalAlpha=.6;c.beginPath();c.moveTo(0,y+GRH-.5);c.lineTo(TW,y+GRH-.5);c.stroke();c.globalAlpha=1;
    cols.forEach(col=>{const w=col.w;c.save();c.beginPath();c.rect(x,y,w-1,GRH);c.clip();
      c.font=(r.sum?'600 ':'')+'12px Inter,sans-serif';c.fillStyle=ink;
      if(col.k==='name'){let tx=x+8+(gFlat()?0:r.depth)*14;
        if(r.sum){const sh=gShut.has(r.id)&&!q;c.fillStyle=mute;c.beginPath();if(sh){c.moveTo(tx+1,y+7);c.lineTo(tx+6,y+11);c.lineTo(tx+1,y+15)}else{c.moveTo(tx,y+8);c.lineTo(tx+8,y+8);c.lineTo(tx+4,y+13)}c.closePath();c.fill();tx+=13}
        else if(r.ms){c.fillStyle=ink;c.beginPath();c.moveTo(tx+4,y+7);c.lineTo(tx+8,y+11);c.lineTo(tx+4,y+15);c.lineTo(tx,y+11);c.closePath();c.fill();tx+=13}
        else{c.fillStyle=r.color;c.fillRect(tx+1,y+7,8,8);tx+=13}
        c.fillStyle=ink;c.textAlign='left';c.fillText(r.name,tx,y+GRH/2+.5)}
      else{const v=String(col.v(r)??'');c.fillStyle=col.k==='num'?mute:ink;if(col.r){c.textAlign='right';c.fillText(v,x+w-8,y+GRH/2+.5)}else{c.textAlign='left';c.fillText(v,x+8,y+GRH/2+.5)}}
      c.restore();x+=w});}
  c.restore();
  // table header
  c.fillStyle=pan;c.fillRect(0,0,TW,GHD);c.font='600 12px Inter,sans-serif';c.textBaseline='middle';
  {let x=0;cols.forEach(col=>{c.save();c.beginPath();c.rect(x,0,col.w-1,GHD);c.clip();const so=gSort?.k===col.k,yy=GHD-GHH/2;
    if(!gPrint&&gHead===col){c.fillStyle=dark?'#ffffff0d':'#0000000a';c.fillRect(x,GHH,col.w-1,GHD-GHH)}
    c.fillStyle=so?ink:mute;c.textAlign=col.r?'right':'left';const lw=c.measureText(col.n).width,lx=col.r?x+col.w-8-(so?12:0):x+8;c.fillText(col.n,lx,yy);
    if(so){const ax=col.r?x+col.w-11:x+8+lw+7,d=-gSort.dir;c.fillStyle=acc;c.beginPath();c.moveTo(ax-4,yy-2*d);c.lineTo(ax+4,yy-2*d);c.lineTo(ax,yy+3*d);c.closePath();c.fill()}
    c.restore();
    x+=col.w;c.strokeStyle=ln;c.beginPath();c.moveTo(Math.round(x)-.5,GHH);c.lineTo(Math.round(x)-.5,GHD);c.stroke()})}
  c.strokeStyle=ln;c.beginPath();c.moveTo(0,GHD-.5);c.lineTo(W,GHD-.5);c.stroke();
  c.strokeStyle=dark?'#ffffff40':'#00000033';c.lineWidth=1;c.beginPath();c.moveTo(TW-.5,0);c.lineTo(TW-.5,H);c.stroke();
  drawDemo(c,gTW(),GHD,W-gTW(),H-GHD);
  if(!gPrint&&!gList.length){c.fillStyle=mute;c.font='13px Inter,sans-serif';c.textAlign='left';c.fillText(q?'Ingen oppgaver passer søket.':'Ingen oppgaver passer filteret.',16,GHD+24)}
}
function gRowAt(py){if(py<GHD)return null;return gList[Math.floor((py-GHD+gy)/GRH)]||null}
function gColEdge(px,py){if(py>GHD)return null;let x=0;for(const col of gCols()){x+=col.w;if(Math.abs(px-x)<5&&x<=gTW()+2)return col}return null}
function gColAt(px,py){if(py>GHD||py<GHH||px>gTW())return null;let x=0;for(const col of gCols()){if(px>=x&&px<x+col.w)return col;x+=col.w}return null}
function gBarHit(r,px){if(!r||!isFinite(r.t0))return false;const a=GX(r.t0),b=Math.max(GX(r.t1),a+1);return px>=a-6&&px<=b+6}
{let drag=null;
 gc.addEventListener('wheel',e=>{e.preventDefault();if(!gv)return;const r=gc.getBoundingClientRect(),px=e.clientX-r.left;const TW=gTW();
   if(px<TW){gy+=e.deltaY;gdraw();return}
   if(e.shiftKey||Math.abs(e.deltaX)>Math.abs(e.deltaY)){gv.t0+=(e.shiftKey?e.deltaY:e.deltaX)/gv.ppd*DAY;gdraw();return}
   const t=iGX(px);gv.ppd=Math.max(.01,Math.min(300,gv.ppd*Math.exp(-e.deltaY*.0015)));gv.t0=t-(px-TW)/gv.ppd*DAY;gdraw()},{passive:false});
 gc.addEventListener('pointerdown',e=>{const r=gc.getBoundingClientRect(),px=e.clientX-r.left,py=e.clientY-r.top;gc.setPointerCapture(e.pointerId);tip.style.display='none';
   const col=gColEdge(px,py);if(col){drag={col,x:e.clientX,w:col.w};return}
   drag={x:e.clientX,y:e.clientY,x0:e.clientX,y0:e.clientY,chart:px>gTW()};
   if(!drag.chart&&!e.button&&!(e.ctrlKey||e.metaKey)){const ce=gCellAt(px,py);if(ce){drag.cell=e.shiftKey&&gRange?gRange.a:ce;if(e.shiftKey&&gRange){gRange={a:gRange.a,b:ce};drag.shift=true;gdraw()}}}if(drag.chart)gc.style.cursor='grabbing'});
 gc.addEventListener('pointermove',e=>{const r=gc.getBoundingClientRect(),px=e.clientX-r.left,py=e.clientY-r.top;
   if(drag&&drag.col){drag.col.w=Math.max(36,drag.w+e.clientX-drag.x);gdraw();return}
   if(drag&&drag.cell){if(Math.hypot(e.clientX-drag.x0,e.clientY-drag.y0)>=4||drag.shift){if(py>H-8)gy+=GRH/2;else if(py<GHD+8&&gy>0)gy=Math.max(0,gy-GRH/2);const ce=gCellAt(Math.min(Math.max(px,1),gTW()-1),Math.min(Math.max(py,GHD+1),H-1));if(ce){gRange={a:drag.cell,b:ce};drag.moved=true;tip.style.display='none';gdraw()}}return}
   if(drag){const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.x=e.clientX;drag.y=e.clientY;if(drag.chart)gv.t0-=dx/gv.ppd*DAY;gy-=dy;gdraw();return}
   const hc=gColEdge(px,py)?null:gColAt(px,py);if(hc!==gHead){gHead=hc;gdraw()}gc.style.cursor=gColEdge(px,py)?'col-resize':hc?'pointer':px>gTW()&&py>GHD?'grab':'default';
   if(hc){gc.title=`Sorter etter ${hc.n}`+(gSort?.k===hc.k?gSort.dir===1?' (synkende neste)':' (fjern sortering neste)':'');tip.style.display='none';return}gc.title='';
   const row=gRowAt(py);if(row!==gHover){gHover=row;gdraw()}
   const show=row&&(px<gTW()||gBarHit(row,px));
   if(show){tip.innerHTML=gTip(row);tip.style.display='block';const tw=tip.offsetWidth,th=tip.offsetHeight;tip.style.left=Math.min(px+14,W-tw-6)+'px';tip.style.top=(py+16+th>H?py-th-10:py+16)+'px'}else tip.style.display='none'});
 const up=e=>{const d=drag;drag=null;gc.classList.remove('drag');if(!d||e.button>0&&!d.col)return;if(d.col){gSave();return}
   if(d.cell&&(d.moved||d.shift))return;
   if(e.type!=='pointerup'||Math.hypot(e.clientX-d.x0,e.clientY-d.y0)>=5)return;
   const r=gc.getBoundingClientRect(),px=e.clientX-r.left,py=e.clientY-r.top;{const hc=gColAt(px,py);if(hc){gSortBy(hc.k);return}}const row=gRowAt(py);if(!row){if(py>GHD)select(null);return}
   // the triangle in the name column folds a summary task
   if(row.sum&&!q&&!gFlat()){let x=0;for(const col of gCols()){if(col.k==='name'){const tx=x+8+row.depth*14;if(px>=tx-4&&px<=tx+12){gShut.has(row.id)?gShut.delete(row.id):gShut.add(row.id);gdraw();return}}x+=col.w}}
   {const ce=!(e.ctrlKey||e.metaKey)&&gCellAt(px,py);gRange=ce?{a:ce,b:ce}:null}
   select(gAct(row),e.ctrlKey||e.metaKey)};
 gc.addEventListener('pointerup',up);gc.addEventListener('pointercancel',up);
 gc.addEventListener('pointerleave',()=>{if(gHover||gHead){gHover=null;gHead=null;gdraw()}tip.style.display='none'});
 gc.addEventListener('dblclick',e=>{const r=gc.getBoundingClientRect(),px=e.clientX-r.left,py=e.clientY-r.top,row=gRowAt(py);
   if(row&&row.sum&&px<gTW()){gShut.has(row.id)?gShut.delete(row.id):gShut.add(row.id);gdraw()}else if(px>gTW()&&py>GHD&&!row){gfit();gdraw()}});}
// Ctrl/Cmd+C in the Gantt copies the selected rows (tab separated, with headings when more than one)
addEventListener('keydown',e=>{if(mode!=='gantt'||!G||!(e.ctrlKey||e.metaKey)||e.key.toLowerCase()!=='c'||e.shiftKey||e.altKey)return;const t=e.target;if(t&&(t.isContentEditable||/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)))return;if(String(getSelection?.()||''))return;
  const r=gc.getBoundingClientRect();if(gRB()){e.preventDefault();const n=gRangeN();gCopy(gRangeTSV(),r.left+gTW()/2,r.top+GHD+30,n===1?'Cellen':n+' celler');return}
  const rows=gVisible().filter(gSelRow);if(!rows.length)return;e.preventDefault();gCopy(gTSV(rows,rows.length>1),r.left+gTW()/2,r.top+GHD+30,rows.length>1?rows.length+' rader':'Raden')});
addEventListener('keydown',e=>{if(e.key==='Escape'&&mode==='gantt'&&gRange&&cmenu.hidden){gRange=null;gdraw()}});
// column menu
function gMenu(){const m=$('#gcmenu');m.innerHTML=GCOLS.map(c=>`<button class="mi${c.on?' on':''}" data-k="${c.k}" aria-pressed="${!!c.on}"${c.k==='name'?' disabled title="Navn kan ikke skjules"':''}><svg class="ic" viewBox="0 0 20 20" aria-hidden="true"><path d="m4.5 10.5 3.5 3.5 7.5-8"/></svg>${esc(c.n)}</button>`).join('')+
  '<hr>'+(gSort?`<button class="mi" data-a="unsort">Fjern sortering (${esc(GCOLS.find(c=>c.k===gSort.k)?.n||'')})</button>`:'')+`<button class="mi${gSortIn?' on':''}" data-a="sortin" aria-pressed="${gSortIn}"><svg class="ic" viewBox="0 0 20 20" aria-hidden="true"><path d="m4.5 10.5 3.5 3.5 7.5-8"/></svg>Sorter innenfor grupper</button>`+'<button class="mi" data-a="copyall">Kopier tabellen</button><hr><button class="mi" data-a="close">Lukk alle grupper</button><button class="mi" data-a="open">Åpne alle grupper</button><button class="mi" data-a="reset">Standard kolonner og bredder</button>'}
$('#gcmenu').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
  if(b.dataset.k){const c=GCOLS.find(x=>x.k===b.dataset.k);c.on=c.on?0:1;b.classList.toggle('on',!!c.on);b.setAttribute('aria-pressed',!!c.on);gSave();gdraw();return}
  const a=b.dataset.a;if(a==='unsort'){gSort=null;gMenu()}if(a==='sortin'){gSortIn=!gSortIn;gy=0;gMenu()}if(a==='copyall'&&G){$('#gcmenu').hidePopover?.();const r=$('#gcols').getBoundingClientRect();gCopy(gTSV(gVisible(),true),r.left,r.bottom+40,'Tabellen');return}if(a==='close'&&G)G.rows.forEach(r=>{if(r.sum)gShut.add(r.id)});if(a==='open')gShut.clear();
  if(a==='reset'){GCOLS.forEach(c=>{c.w=c.w0;c.on=c.on0?1:0});gSave();gMenu()}gdraw()});
{const vm=$('#gcmenu'),vb=$('#gcols');vm.addEventListener('beforetoggle',e=>{if(e.newState!=='open')return;gMenu();const r=vb.getBoundingClientRect();vm.style.top=(r.bottom+6)+'px';vm.style.right=Math.max(8,innerWidth-r.right)+'px';vm.style.left='auto'});}
// PDF: the time window on screen (or the whole plan) at page width, all rows over as many pages as needed
function ganttPages(wCss,hCss,scale,whole){
  const rows=gVisible(),per=Math.max(1,Math.floor((hCss-GHD)/GRH)),n=Math.max(1,Math.ceil(rows.length/per));
  const span=G.t[1]-G.t[0];const t0=whole?G.t[0]-span*.01:gv.t0,t1=whole?G.t[1]+span*.01:iGX(W);
  const sv={gctx,W,H,dpr,gv,gy,gHover};const out=[];gPrint=true;
  try{for(let p=0;p<n;p++){const off=document.createElement('canvas');off.width=Math.round(wCss*scale);off.height=Math.round(hCss*scale);
      gctx=off.getContext('2d');W=wCss;H=hCss;dpr=scale;gHover=null;gv={t0,ppd:(W-gTW())/((t1-t0)/DAY)};gy=p*per*GRH;gLim=(p+1)*per;gdraw();out.push(off)}}
  finally{gPrint=false;gLim=Infinity;({gctx,W,H,dpr,gv,gy,gHover}=sv)}
  return out}

