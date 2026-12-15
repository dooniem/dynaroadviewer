/* ---------- import ---------- */
const CSV_T=`id;type;navn;start_pel;slutt_pel;start_dato;slutt_dato;farge;avhengig_av
S1;seksjon;Veg A;0;1200;;;#f5b9b0;
S2;seksjon;Bru;1200;1500;;;#a8e6df;
A1;linje;Hogst;0;1200;2027-03-01;2027-03-20;#9ad13b;
A2;linje;Steinfylling;0;1200;2027-04-01;2027-08-15;#22c3e6;A1:hard
A3;blokk;Bru – bygging;1250;1450;2027-04-01;2028-02-01;#e8772e;A1:myk
A4;linje;Bærelag;0;1500;2028-03-01;2028-04-01;#c41e2e;A2:hard|A3:material`;
$('#csvT').textContent=CSV_T;
$('#jsonT').textContent=JSON.stringify({name:'Prosjekt',sections:[{from:0,to:1200,name:'Veg A',color:'#f5b9b0'}],activities:[{id:'A1',name:'Hogst',kind:'line',pts:[[0,'2027-03-01'],[1200,'2027-03-20']],color:'#9ad13b',w:3},{id:'A3',name:'Bru',kind:'block',ch:[1250,1450],t:['2027-04-01','2028-02-01'],color:'#e8772e'}],deps:[{from:'A1',to:'A3',type:'soft'}],marks:[{ch:600,t:'2027-01-15',text:'Anleggsstart'}]},null,1);
function parseCSV(txt){
  const lines=txt.replace(/^﻿/,'').split(/\r?\n/).filter(l=>l.trim());const sep=(lines[0].match(/;/g)||[]).length>=(lines[0].match(/,/g)||[]).length?';':',';
  const split=l=>{const o=[];let cur='',qt=false;for(const ch of l){if(ch==='"'){qt=!qt;continue}if(ch===sep&&!qt){o.push(cur);cur=''}else cur+=ch}o.push(cur);return o.map(s=>s.trim())};
  const h=split(lines[0]).map(s=>s.toLowerCase());const col=(...n)=>h.findIndex(x=>n.includes(x));
  const ci={id:col('id'),type:col('type','kind'),navn:col('navn','name','aktivitet'),a:col('start_pel','from','start_ch','fra_pel'),b:col('slutt_pel','to','end_ch','til_pel'),t0:col('start_dato','start','fra_dato'),t1:col('slutt_dato','finish','end','til_dato'),c:col('farge','color'),dep:col('avhengig_av','predecessors','forgjengere')};
  if(ci.navn<0||ci.a<0||ci.t0<0)throw new Error('Fant ikke kolonnene navn, start_pel og start_dato');
  const p={name:'',sections:[],activities:[],deps:[]};const num=s=>+String(s).replace(/\s/g,'').replace(',','.').replace(/^(\d+)\+(\d+)$/,(_,a,b)=>a*1000+ +b);
  lines.slice(1).forEach((l,i)=>{const r=split(l),g=k=>ci[k]>=0?r[ci[k]]:'';const ty=(g('type')||'linje').toLowerCase();const id=g('id')||'R'+(i+1);
    if(ty.startsWith('seks')||ty==='section'){p.sections.push({from:num(g('a')),to:num(g('b')),name:g('navn'),color:g('c')||'#ddd'});return}
    const a=num(g('a')),b=ci.b>=0&&g('b')!==''?num(g('b')):a,t0=g('t0'),t1=g('t1')||t0;
    if(ty.startsWith('blo')||ty==='block')p.activities.push({id,name:g('navn'),kind:'block',ch:[a,b],t:[t0,t1],color:g('c')||'#666',w:2});
    else p.activities.push({id,name:g('navn'),kind:'line',pts:[[a,t0],[b,t1]],color:g('c')||'#333',w:3});
    (g('dep')||'').split(/[|,]/).map(s=>s.trim()).filter(Boolean).forEach(s=>{const [f,t]=s.split(':');p.deps.push({from:f,to:id,type:({myk:'soft',soft:'soft',material:'material'})[(t||'').toLowerCase()]||'hard'})})});
  return p}
let TP=null;
const lsel=$('#layout');
const fsel=$('#filter');
function showLayout(id){queueMicrotask(()=>typeof syncFlipAll==='function'&&syncFlipAll());const v=view&&TP.shown?{...view}:null;const m=tpBuild(TP.A,id,TP.fl.tl,{flip:flipSet(),flipAll:flipSet().has('layout:'+id)});load(m,TP.file+' · '+TP.A.app);
  if(v&&TP.shown===id)view=v,draw();TP.shown=id;
  $('#msg').textContent=`${m.activities.length} oppgaver, ${m.sections.length} locations, ${m.deps.length} avhengigheter`+(m.filterNotes.length?' · filteret inneholder regler vieweren bare tilnærmer':'')
  if(MAP&&MAP.src!==TP)MAP=null;if(MAP)mapBuild();G=null;setMode(mode)}
fsel.addEventListener('change',()=>{if(TP&&mode==='rep'){TP.fl.rep=fsel.value;(TP.repF=TP.repF||new Map()).set(repCur,fsel.value);repDraw();return}if(TP&&mode==='gantt'){TP.fl.gantt=fsel.value;G=null;gy=0;gdraw();return}if(TP)TP.fl.tl=fsel.value;try{showLayout(lsel.value)}catch(err){$('#msg').textContent='Kunne ikke bruke filteret: '+err.message}});

