/* ---------- PDF ---------- */
const PAPER={A4:[297,210],A3:[420,297],A2:[594,420],A1:[841,594],A0:[1189,841]};
const pdlg=$('#pdlg'),pmsg=$('#pmsg');
/* minimal PDF writer: one JPEG image per page, Helvetica text (no external library) */
function makePdf(wPt,hPt,jpeg,imgW,imgH,box,texts){return makePdfPages([{wPt,hPt,jpeg,imgW,imgH,box,texts}])}
function makePdfPages(pages){
  const parts=[],offs=[];let len=0;
  const WA={0x2013:0x96,0x2014:0x97,0x2018:0x91,0x2019:0x92,0x201C:0x93,0x201D:0x94,0x2022:0x95,0x2026:0x85,0x20AC:0x80}; // WinAnsi
  const push=b=>{if(typeof b==='string'){const u=new Uint8Array(b.length);for(let i=0;i<b.length;i++){const c=b.charCodeAt(i);u[i]=c<256?c:(WA[c]||63)}b=u}parts.push(b);len+=b.length};
  const obj=(n,body)=>{offs[n]=len;push(`${n} 0 obj\n`);body();push('\nendobj\n')};
  const pstr=s=>'('+String(s).replace(/[\\()]/g,m=>'\\'+m).replace(/[\r\n]+/g,' ')+')';
  const N=pages.length,pid=i=>4+i*3,fB=4+N*3,lid=i=>5+N*3+i;   // per page: page, image, content; then bold font, logos
  push('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n');
  obj(1,()=>push('<< /Type /Catalog /Pages 2 0 R >>'));
  obj(2,()=>push(`<< /Type /Pages /Kids [${pages.map((_,i)=>pid(i)+' 0 R').join(' ')}] /Count ${N} >>`));
  obj(3,()=>push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>'));
  pages.forEach((pg,i)=>{const n=pid(i),box=pg.box;
    let cs=`q ${box.w.toFixed(2)} 0 0 ${box.h.toFixed(2)} ${box.x.toFixed(2)} ${box.y.toFixed(2)} cm /Im0 Do Q\n`;
    if(pg.logo){const b=pg.logo.box;cs+=`q ${b.w.toFixed(2)} 0 0 ${b.h.toFixed(2)} ${b.x.toFixed(2)} ${b.y.toFixed(2)} cm /Im1 Do Q\n`}
    (pg.texts||[]).forEach(t=>{const w0=t.w??String(t.str).length*t.size*.5,w=t.align==='right'?w0:t.align==='center'?w0/2:0;cs+=`BT /${t.bold?'F2':'F1'} ${t.size} Tf ${t.gray??0} g ${(t.x-w).toFixed(2)} ${t.y.toFixed(2)} Td ${pstr(t.str)} Tj ET\n`});
    obj(n,()=>push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pg.wPt.toFixed(2)} ${pg.hPt.toFixed(2)}] /Resources << /XObject << /Im0 ${n+1} 0 R${pg.logo?` /Im1 ${lid(i)} 0 R`:''} >> /Font << /F1 3 0 R /F2 ${fB} 0 R >> >> /Contents ${n+2} 0 R >>`));
    obj(n+1,()=>{push(`<< /Type /XObject /Subtype /Image /Width ${pg.imgW} /Height ${pg.imgH} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${pg.jpeg.length} >>\nstream\n`);push(pg.jpeg);push('\nendstream')});
    obj(n+2,()=>{push(`<< /Length ${cs.length} >>\nstream\n`);push(cs);push('endstream')})});
  obj(fB,()=>push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>'));
  pages.forEach((pg,i)=>{if(!pg.logo)return;const L=pg.logo;obj(lid(i),()=>{push(`<< /Type /XObject /Subtype /Image /Width ${L.imgW} /Height ${L.imgH} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${L.jpeg.length} >>\nstream\n`);push(L.jpeg);push('\nendstream')})});
  const total=offs.length,x=len;let xr=`xref\n0 ${total}\n0000000000 65535 f \n`;for(let i=1;i<total;i++)xr+=offs[i]!=null?String(offs[i]).padStart(10,'0')+' 00000 n \n':'0000000000 65535 f \n';
  push(xr+`trailer\n<< /Size ${total} /Root 1 0 R >>\nstartxref\n${x}\n%%EOF`);
  return new Blob(parts,{type:'application/pdf'});
}

let dlP=null;const getDownloads=()=>dlP||(dlP=(window.claude?.use?window.claude.use('downloads'):Promise.resolve(null)).catch(()=>null).then(d=>d||{save:async({filename,data})=>{const u=URL.createObjectURL(data),a=document.createElement('a');a.href=u;a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),4000)}}));
$('#pdf').onclick=()=>openPdfDialog();
$('#pcancel').onclick=()=>pdlg.close();
// draw the map panel off screen at print size: same centre, rotation and horizontal extent as on screen
let pdfRendering=false;
function renderMap(wCss,hCss,scale){pdfRendering=true;const off=document.createElement('canvas');off.width=Math.round(wCss*scale);off.height=Math.round(hCss*scale);
  const sv={mctx,MW,MH,dpr,mv,mHover};const k=wCss/MW;
  try{mctx=off.getContext('2d');MW=wCss;MH=hCss;dpr=scale;mv={...sv.mv,s:sv.mv.s*k};mHover=null;mdraw()}
  finally{({mctx,MW,MH,dpr,mv,mHover}=sv);pdfRendering=false;mdraw()}
  return off}
function renderChart(wCss,hCss,scale,v){
  const off=document.createElement('canvas');off.width=Math.round(wCss*scale);off.height=Math.round(hCss*scale);
  const sv={ctx,W,H,dpr,view,hover,sel};ctx=off.getContext('2d');W=wCss;H=hCss;dpr=scale;view=v;hover=null;sel=null;
  try{draw()}finally{({ctx,W,H,dpr,view,hover,sel}=sv)}
  return off}
/* ---------- PDF page setup: header/footer texts, margins, live preview ---------- */
// defaults come from the file's print setup (texts, logo, paper); margins default to 8 mm (the file's can be applied)
let PC=null;
function pcDefaults(){const PS=TP?(TP.print!==undefined?TP.print:(TP.print=tpPrint(TP.A))):null;
  const title=(($('#sub').textContent||'').split(' · ')[0]||'').slice(0,140);const st=k=>PS?.[k]?{size:PS[k].size,bold:PS[k].bold}:{size:10,bold:false};
  const t=k=>PS?.[k]?.text||'';
  const pc={on:true,info:true,logo:!!(PS?.hl?.img),logoSrc:PS?.hl?.img||null,fileMargins:PS?.margins&&Object.values(PS.margins).every(v=>v!=null)?PS.margins:null,
    hl:t('hl'),hc:t('hc'),hr:t('hr'),fl:t('fl'),fc:t('fc'),fr:t('fr'),st:{hl:st('hl'),hc:PS?.hc?st('hc'):{size:12,bold:true},hr:st('hr'),fl:st('fl'),fc:st('fc'),fr:st('fr')},
    m:{t:8,b:8,l:8,r:8},paper:PS?.paper||null,orient:PS?.orient||null};
  if(!PS||!Object.keys(pc.st).some(k=>pc[k]))pc.hc=title; // no print setup in the file: the plan's file name, centred
  return pc}
const pcIds={hl:'#phl',hc:'#phc',hr:'#phr',fl:'#pfl',fc:'#pfc',fr:'#pfr'};
function pcToForm(){Object.entries(pcIds).forEach(([k,id])=>$(id).value=PC[k]);$('#ptitle').checked=PC.on;$('#pinfo').checked=PC.info;$('#plogo').checked=PC.logo;$('#plogorow').hidden=!PC.logoSrc;
  $('#pmt').value=PC.m.t;$('#pmb').value=PC.m.b;$('#pml').value=PC.m.l;$('#pmr').value=PC.m.r;
  const fm=PC.fileMargins;$('#pmfile').hidden=!fm;if(fm)$('#pmfile').textContent=`Fra fila (${fm.t}/${fm.b}/${fm.l}/${fm.r})`;
  $('#phf').setAttribute('aria-disabled',!PC.on)}
function pcFromForm(){Object.entries(pcIds).forEach(([k,id])=>PC[k]=$(id).value);PC.on=$('#ptitle').checked;PC.info=$('#pinfo').checked;PC.logo=$('#plogo').checked&&!!PC.logoSrc;
  const n=(id,d)=>{const v=+$(id).value;return isFinite(v)&&v>=0?Math.min(60,v):d};PC.m={t:n('#pmt',8),b:n('#pmb',8),l:n('#pml',8),r:n('#pmr',8)};$('#phf').setAttribute('aria-disabled',!PC.on)}
const pmeasure=document.createElement('canvas').getContext('2d');
const ptW=(str,size,bold)=>{pmeasure.font=`${bold?'bold ':''}${size}px Helvetica, Arial, sans-serif`;return pmeasure.measureText(str).width}; // width in pt for a size in pt
let logoImg=null,logoInfo=null;
// layout of one page in mm (y measured from the top edge); text sizes in pt
function pageLayout(pw,ph,pc,i,n,info){const m=pc.m,PT=.3528;
  if(!pc.on)return {box:{x:m.l,y:m.t,w:pw-m.l-m.r,h:ph-m.t-m.b},texts:[],logo:null};
  const tok=s=>String(s||'').replace(/\[date\]/gi,fmtD(Date.now())).replace(/\[time\]/gi,new Date().toLocaleTimeString('nb-NO',{hour:'2-digit',minute:'2-digit'})).replace(/\[page\]/gi,i+1).replace(/\[pages\]/gi,n).replace(/\[file\]/gi,(($('#sub').textContent||'').split(' · ')[0]||'')).replace(/\[project\]/gi,projName());
  const sz=k=>Math.min(18,Math.max(6,pc.st[k]?.size||10)),texts=[];
  if(info&&['hl','hc','hr','fl','fc','fr'].some(k=>/\[date\]/i.test(pc[k])))info=info.replace(/(^| - )Skrevet ut [\d.]+/,'');
  const hasLogo=pc.logo&&logoInfo,hdrTxt=['hl','hc','hr'].some(k=>pc[k].trim());
  const hdrH=hasLogo?12:hdrTxt?Math.max(...['hl','hc','hr'].filter(k=>pc[k].trim()).map(k=>sz(k)))*PT*1.5:0;
  const top=m.t+(hdrH?hdrH+2:0);
  const xs={l:m.l,c:pw/2,r:pw-m.r},al={l:'left',c:'center',r:'right'};
  ['hl','hc','hr'].forEach(k=>{const v=tok(pc[k]).trim();if(!v)return;const z=sz(k);texts.push({str:v,size:z,bold:pc.st[k]?.bold,x:k==='hl'&&hasLogo?m.l+12*logoInfo.w/logoInfo.h+3:xs[k[1]],y:m.t+hdrH/2+z*PT*.35,align:al[k[1]]})});
  // footer: centre column may hold the file's text plus the layout/filter line (below it)
  const cl=[];if(pc.fc.trim())cl.push({str:tok(pc.fc).trim(),size:sz('fc'),bold:pc.st.fc?.bold});if(pc.info&&info)cl.push({str:info,size:7.5,gray:.4});
  const lh=k=>Math.max(3.4,k*PT*1.35),side=['fl','fr'].filter(k=>pc[k].trim());
  const lines=Math.max(cl.length,side.length?1:0),fh=lines?cl.reduce((s,c)=>s+lh(c.size),0)||lh(Math.max(...side.map(sz))):0;
  const bot=m.b+(lines?Math.max(fh,side.length?lh(Math.max(...side.map(sz))):0)+1.5:0);
  let y=ph-m.b-Math.max(fh,0);cl.forEach(c=>{y+=lh(c.size);texts.push({...c,x:pw/2,y:y-c.size*PT*.3,align:'center'})});
  side.forEach(k=>{const z=sz(k);texts.push({str:tok(pc[k]).trim(),size:z,bold:pc.st[k]?.bold,x:xs[k[1]],y:ph-m.b-z*PT*.3,align:al[k[1]]})});
  return {box:{x:m.l,y:top,w:pw-m.l-m.r,h:ph-top-bot},texts,logo:hasLogo?{x:m.l,y:m.t,w:12*logoInfo.w/logoInfo.h,h:12}:null}}
async function ensureLogo(){if(!PC?.logoSrc){logoImg=logoInfo=null;return}if(logoImg&&logoImg.src===PC.logoSrc)return;
  logoImg=new Image();logoImg.src=PC.logoSrc;try{await logoImg.decode();const bin=atob(PC.logoSrc.split(',')[1]);const u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);logoInfo={w:logoImg.naturalWidth,h:logoImg.naturalHeight,jpeg:u}}catch{logoImg=logoInfo=null}}
function paperMm(){let [pw,ph]=PAPER[$('#ppaper').value];if($('#porient').value==='p')[pw,ph]=[ph,pw];return [pw,ph]}
function pdfInfo(){const lay=$('#layout');return mode==='rep'?['Massebalanse: '+(repLast?.r?.name||''),TP?.fl?.rep?'Filter: '+fsel.selectedOptions[0]?.textContent:'','Skrevet ut '+fmtD(Date.now())].filter(Boolean).join(' - '):mode==='gantt'?['Gantt',fsel.value&&!fsel.hidden?'Filter: '+fsel.selectedOptions[0].textContent:'',q?'Søk: '+q:'','Skrevet ut '+fmtD(Date.now())].filter(Boolean).join(' - ')
  :[!lay.hidden&&lay.selectedOptions[0]?lay.selectedOptions[0].textContent:'',!fsel.hidden&&fsel.value?'Filter: '+fsel.selectedOptions[0].textContent:'','Skrevet ut '+fmtD(Date.now())].filter(Boolean).join(' - ')}
// the drawing for a content box (TL with optional map panel); Gantt pages come from ganttPages
function tlCanvas(wCss,hCss,scale){const v0=$('#parea').value==='all'?{...ext}:{...view};
  if(!(pipActive()&&$('#pmap').checked&&MAP&&mv))return renderChart(wCss,hCss,scale,v0);
  const gap=8,mapH=Math.round(hCss*MH/(MH+gap+H)),chH=hCss-mapH-gap;const ch=renderChart(wCss,chH,scale,v0),mp=renderMap(wCss,mapH,scale);
  const c=document.createElement('canvas');c.width=Math.round(wCss*scale);c.height=Math.round(hCss*scale);const x=c.getContext('2d');
  x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(mp,0,0,c.width,Math.round(mapH*scale));
  x.strokeStyle='#0003';x.lineWidth=scale;x.strokeRect(scale/2,scale/2,c.width-scale,Math.round(mapH*scale)-scale);x.drawImage(ch,0,Math.round((mapH+gap)*scale));return c}
const pxmm=mm=>mm*96/25.4;
let prevT=0,prevKey='',prevImg=null;
function previewSoon(){clearTimeout(prevT);prevT=setTimeout(preview,120)}
function preview(){if(!pdlg.open||!PC)return;pcFromForm();const [pw,ph]=paperMm();const cv=$('#pcv'),box=cv.parentElement;
  const availW=Math.max(260,box.clientWidth-28),availH=Math.max(260,innerHeight-150);const k=Math.min(availW/pw,availH/ph);const dp=devicePixelRatio||1;
  cv.style.width=Math.round(pw*k)+'px';cv.style.height=Math.round(ph*k)+'px';cv.width=Math.round(pw*k*dp);cv.height=Math.round(ph*k*dp);
  const x=cv.getContext('2d');x.setTransform(dp*k,0,0,dp*k,0,0);x.fillStyle='#fff';x.fillRect(0,0,pw,ph);
  const L=pageLayout(pw,ph,PC,0,1,pdfInfo()),b=L.box;
  // content thumbnail (re-rendered only when its size or source changes)
  const key=[b.w.toFixed(1),b.h.toFixed(1),$('#parea').value,$('#pmap').checked,mode,...(mode==='rep'?[$('#prmap').checked,$('#prch').checked,$('#prprof').checked,$('#prmat').checked,$('#prmz').value]:[])].join('|');
  if(key!==prevKey){prevKey=key;try{const wC=pxmm(b.w),hC=pxmm(b.h),sc=Math.min(1,900/wC);prevImg=mode==='rep'?(repPages(wC,hC,Math.max(sc,1))[0]||null):mode==='gantt'?(ganttPages(wC,hC,sc,$('#parea').value==='all')[0]||null):tlCanvas(wC,hC,sc)}catch(e){prevImg=null;console.warn(e)}}
  if(prevImg)x.drawImage(prevImg,b.x,b.y,b.w,b.h);x.strokeStyle='#0002';x.lineWidth=.3;x.strokeRect(b.x,b.y,b.w,b.h);
  x.setLineDash([1.5,1.5]);x.strokeStyle='#2b6cff66';x.strokeRect(PC.m.l,PC.m.t,pw-PC.m.l-PC.m.r,ph-PC.m.t-PC.m.b);x.setLineDash([]);
  if(L.logo&&logoImg)x.drawImage(logoImg,L.logo.x,L.logo.y,L.logo.w,L.logo.h);
  L.texts.forEach(t=>{const fs=t.size*.3528;x.font=`${t.bold?'bold ':''}${fs}px Helvetica, Arial, sans-serif`;x.fillStyle=t.gray?`rgba(0,0,0,${1-t.gray*.9})`:'#111';x.textAlign=t.align;x.textBaseline='alphabetic';x.fillText(t.str,t.x,t.y)});
  $('#pcap').textContent=`${$('#ppaper').value} ${$('#porient').value==='p'?'stående':'liggende'} · ${pw} × ${ph} mm · stiplet linje = marger`}
async function openPdfDialog(){pmsg.textContent='';$('#pmaprow').hidden=!pipActive()||mode==='rep';$('#parearow').hidden=mode==='rep';$('#prep').hidden=mode!=='rep'||rpView==='sch';
  if(mode==='rep'){const X=repLast?.X,ok=!!(X?.split&&X.chain?.length),hasMap=ok&&!!MAP;$('#prmap').disabled=!hasMap;$('#prch').disabled=!ok;$('#prmap').checked=hasMap&&(rpView==='split'||rpView==='bal'&&rpShow.map);$('#prch').checked=ok&&rpView==='bal'&&rpShow.chart;const okP=ok||!!(X?.manual&&ppBase()?.chain?.length);$('#prprof').disabled=!okP;$('#prprof').checked=okP&&rpView==='prof';$('#prmat').checked=false;
    $('#prnote').textContent=ok?'Kart, massekurve og masseprofil kommer øverst på første side, tabellen under. Kartbladet tas med over masseprofilet når det er på.':'Kart, massekurve og masseprofil finnes bare når områdene lages med «Del hovedlinja».';prepSync()}
  const key=TP?TP.file+'|'+projName():'-';if(!PC||PC.key!==key){PC=pcDefaults();PC.key=key;if(PC.paper)$('#ppaper').value=PC.paper;if(PC.orient)$('#porient').value=PC.orient}
  await ensureLogo();pcToForm();prevKey='';pdlg.showModal();getDownloads();preview()}
function prepSync(){$('#prmzrow').hidden=!$('#prmap').checked}
$('#prmap').addEventListener('change',prepSync);
$('#pform').addEventListener('input',previewSoon);$('#pform').addEventListener('change',previewSoon);addEventListener('resize',()=>{if(pdlg.open)previewSoon()});
$('#pmdef').onclick=()=>{['#pmt','#pmb','#pml','#pmr'].forEach(id=>$(id).value=8);previewSoon()};
$('#pmfile').onclick=()=>{const fm=PC.fileMargins;if(!fm)return;$('#pmt').value=fm.t;$('#pmb').value=fm.b;$('#pml').value=fm.l;$('#pmr').value=fm.r;previewSoon()};
$('#preset').onclick=async()=>{const k=PC.key;PC=pcDefaults();PC.key=k;if(PC.paper)$('#ppaper').value=PC.paper;if(PC.orient)$('#porient').value=PC.orient;await ensureLogo();pcToForm();prevKey='';preview()};
$('#pform').addEventListener('submit',async e=>{e.preventDefault();
  const go=$('#pgo');go.disabled=true;pmsg.textContent='Lager PDF …';
  try{pcFromForm();const [pw,ph]=paperMm();const pt=mm=>mm*72/25.4;const info=pdfInfo();
    const page=(cv,i,n)=>{const L=pageLayout(pw,ph,PC,i,n,info),b=L.box;
      return {L,wCss:pxmm(b.w),hCss:pxmm(b.h),mk:async c=>{const jb=await new Promise(r=>c.toBlob(r,'image/jpeg',.93));
        return {wPt:pt(pw),hPt:pt(ph),jpeg:new Uint8Array(await jb.arrayBuffer()),imgW:c.width,imgH:c.height,box:{x:pt(b.x),y:pt(ph-b.y-b.h),w:pt(b.w),h:pt(b.h)},
          texts:L.texts.map(t=>({str:t.str,size:t.size,bold:t.bold,gray:t.gray,align:t.align,x:pt(t.x),y:pt(ph-t.y),w:ptW(t.str,t.size,t.bold)})),
          logo:L.logo&&logoInfo?{jpeg:logoInfo.jpeg,imgW:logoInfo.w,imgH:logoInfo.h,box:{x:pt(L.logo.x),y:pt(ph-L.logo.y-L.logo.h),w:pt(L.logo.w),h:pt(L.logo.h)}}:null}}}};
    const p0=page(null,0,1);const scale=Math.min(200/96,Math.sqrt(36e6/(p0.wCss*p0.hCss)));
    const base=($('#sub').textContent.split(' · ')[0]||'plan').replace(/\.[^.]+$/,'').replace(/[^\wæøåÆØÅ\- ]+/g,'_');let pages=[],name;
    if(mode==='rep'){const cs=repPages(p0.wCss,p0.hCss,scale);for(let i=0;i<cs.length;i++)pages.push(await page(null,i,cs.length).mk(cs[i]));name=`${base}_${rpView==='sch'?'Skjematisk':(repLast?.r?.name||'Massebalanse').replace(/[^\wæøåÆØÅ\- ]+/g,'_')}.pdf`}
    else if(mode==='gantt'){if(!G)gBuild();if(!G)throw new Error('ingen plan');
      const cs=ganttPages(p0.wCss,p0.hCss,scale,$('#parea').value==='all');for(let i=0;i<cs.length;i++)pages.push(await page(null,i,cs.length).mk(cs[i]));name=`${base}_Gantt_${$('#ppaper').value}.pdf`}
    else{pages.push(await p0.mk(tlCanvas(p0.wCss,p0.hCss,scale)));name=`${base}_${$('#ppaper').value}.pdf`}
    const blob=makePdfPages(pages);const dl=await getDownloads();
    if(!dl){pmsg.textContent='Nedlasting er ikke tilgjengelig i denne visningen.';return}
    await dl.save({filename:name,data:blob});pmsg.textContent='Lagret '+name+(pages.length>1?` (${pages.length} sider)`:'');setTimeout(()=>pdlg.close(),1200);
  }catch(err){pmsg.textContent=err?.code==='declined'?'Lagring avbrutt.':err?.message?'Kunne ikke lage PDF: '+err.message:'PDF-en ble ikke lagret.'}
  finally{go.disabled=false}});

