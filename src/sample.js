/* ---------- built-in example plan (fictional project, same archive shape as a DynaRoad file) ---------- */
function sampleArchive(){
  const by=new Map();let n=0;
  const add=(cls,o)=>{o._cls=cls;o._id=o._id||'ex-'+(++n);o.id=o.id??n;by.set(o._id,o);return o};
  const p2=v=>String(v).padStart(2,'0');
  const T=(y,m,d,h=7)=>`${y}-${p2(m)}-${p2(d)}T${p2(h)}:00:00`;
  const col=hex=>'#ff'+hex.replace('#','');
  // calendars: Mon–Fri, holidays, summer and Christmas breaks
  const H=h=>h*3600;
  function cal(name,span,hpd){const c=add('domain__Calendar',{name,hoursPerWorkDay:hpd,spans0:[[],[span],[span],[span],[span],[span],[]]});let i=1;
    [[1,1,'Nyttårsdag'],[5,1,'Arbeidernes dag'],[5,17,'Grunnlovsdag'],[12,25,'1. juledag'],[12,26,'2. juledag']].forEach(([m,d,nm])=>{Object.assign(c,{['type'+i]:2,['workTimeSpans'+i]:[],['begin'+i]:T(2020,m,d,0),['repeat'+i]:4,['yearlyMonth'+i]:m,['day'+i]:d,['name'+i]:nm});i++});
    [[T(2027,3,25,0),T(2027,3,30,0),'Påske'],[T(2027,7,5,0),T(2027,7,26,0),'Fellesferie'],[T(2027,12,22,0),T(2028,1,3,0),'Juleferie'],[T(2028,4,13,0),T(2028,4,18,0),'Påske'],
     [T(2028,7,3,0),T(2028,7,24,0),'Fellesferie'],[T(2028,12,22,0),T(2029,1,2,0),'Juleferie'],[T(2029,3,29,0),T(2029,4,3,0),'Påske'],[T(2029,7,2,0),T(2029,7,23,0),'Fellesferie']]
      .forEach(([b,e,nm])=>{Object.assign(c,{['type'+i]:2,['workTimeSpans'+i]:[],['begin'+i]:b,['end'+i]:e,['repeat'+i]:0,['name'+i]:nm});i++});
    return c}
  const cDay=cal('Dagskift 07–15',[H(7),H(15)],8),cTun=cal('Tunnel 2-skift 06–22',[H(6),H(22)],16);
  const project=add('domain__Project',{name:'Fv. 998 Nordvik–Sørvik (eksempel)',coordinateSystem:'EPSG:5105',defaultCalendar:cDay._id,__dynamic:{}});
  // geometry: main road as a smooth curve, side roads branching off
  const X0=144000,Y0=1426600;
  function walk(x,y,h,len,turn,step=20){const pts=[];let s=0;pts.push([0,x,y]);while(s<len-1e-6){const d=Math.min(step,len-s);h+=turn(s)*d;x+=Math.cos(h)*d;y+=Math.sin(h)*d;s+=d;pts.push([s,x,y])}return pts}
  const main=walk(X0,Y0,.25,5200,s=>.00055*Math.cos(s/700)-(s>2600&&s<3400?.0004:0));
  const at=s=>{for(let i=1;i<main.length;i++)if(main[i][0]>=s){const a=main[i-1],b=main[i],f=(s-a[0])/((b[0]-a[0])||1);return [a[1]+(b[1]-a[1])*f,a[2]+(b[2]-a[2])*f,Math.atan2(b[2]-a[2],b[1]-a[1])]}return main.at(-1).slice(1).concat(0)};
  const cut=(a,b)=>{const o=main.filter(p=>p[0]>a&&p[0]<b).map(p=>[p[0],[p[1],p[2]]]);const A=at(a),B=at(b);return [[a,[A[0],A[1]]],...o,[b,[B[0],B[1]]]]};
  const buffer=(cl,w)=>{const L=[],R=[];cl.forEach((p,i)=>{const a=cl[Math.max(0,i-1)][1],b=cl[Math.min(cl.length-1,i+1)][1];const dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy)||1,nx=-dy/l*w/2,ny=dx/l*w/2;L.push([p[1][0]+nx,p[1][1]+ny]);R.push([p[1][0]-nx,p[1][1]-ny])});return [...L,...R.reverse()]};
  const blob=(cx,cy,r,k=9)=>Array.from({length:k},(_,i)=>{const a=i/k*Math.PI*2,q=r*(1+.22*Math.sin(i*2.3));return [cx+Math.cos(a)*q*1.3,cy+Math.sin(a)*q]});
  const root=add('domain__Location',{name:'Fv. 998 Nordvik–Sørvik',children:[],centerline:[],polygon:[],__dynamic:{}});
  const L={};
  const loc=(key,name,color,cl,width,extra={})=>{const o=add('domain__Location',{name,parent:root._id,childIndex:root.children.length,centerline:cl,width,polygon:cl.length>1?buffer(cl,width):[],children:[],__dynamic:{color:col(color)},...extra});root.children.push(o._id);L[key]=o;return o};
  loc('rigg','Riggområde Nordvik','b0bec5',[],0,{polygon:blob(at(1380)[0]-60,at(1380)[1]+130,55)});
  loc('a','Veg A Nordvik','f4b183',cut(0,1500),12);
  const kb=at(900),kc=walk(kb[0],kb[1],kb[2]+1.45,350,s=>-.0012).map(p=>[p[0],[p[1],p[2]]]);
  loc('k','Kryss Nordvik','ffd966',kc,9);
  loc('t','Tunnel Hestnakken','c9a37a',cut(1500,2700),11);
  loc('b','Veg B Elvadalen','a9d18e',cut(2700,3300),12);
  loc('bru','Bru over Elva','9dc3e6',cut(3300,3520),14);
  loc('c','Veg C Sørvik','f8cbad',cut(3520,5200),12);
  const sb=at(4400),sc=walk(sb[0],sb[1],sb[2]-1.35,600,s=>.0009).map(p=>[p[0],[p[1],p[2]]]);
  loc('s','Sideveg Sørvikstranda','b4a7d6',sc,7);
  loc('dep','Deponi Hestnakken','d5c4a1',[],0,{polygon:blob(at(2200)[0]+80,at(2200)[1]-330,120,11)});
  // materials
  const M={};
  const mat=(key,name,color,unit,dyn={})=>M[key]=add('domain__Material',{name,unit,__dynamic:{color:col(color),...dyn}});
  mat('hogst','Hogst','4e7d2a','m2');mat('veg','Vegetasjon','9acd32','m2');
  mat('jord','Jord','8b5a2b','pfm3');mat('fjell','Fjell','6d7b8d','pfm3');mat('fyll','Fylling','e69138','pfm3');
  mat('frost','Vann og frost','17becf','m',{lineMarkerSymbol:'■',lineMarkerSize:9,lineMarkerDistance:70});
  mat('fors','Forsterkningslag','3d85c6','pfm3');mat('baer','Bærelag','cc0000','pfm3');mat('asf','Asfalt','222222','m2',{lineWidth:4});
  mat('rekk','Rekkverk','8e8e8e','m',{lineStyle:2});
  mat('driv','Tunneldriving','c2185b','pfm3',{lineWidth:4});mat('sikr','Sikring','7b1fa2','m',{lineStyle:2});
  mat('tvf','Vann og frost tunnel','0097a7','m',{lineMarkerSymbol:'◆',lineMarkerSize:10,lineMarkerDistance:60});
  mat('el','Elektro og styring','f1c232','m',{lineStyle:4});mat('bru','Bruarbeider','5c6bc0','stk');
  mat('rigg','Rigg og drift','90a4ae','stk');mat('test','Test og prøvedrift','8bc34a','stk');
  // tasks
  const tasks=[],idx={};let mb={};
  function task(key,locK,matK,s0,s1,start,finish,o={}){const m=M[matK],l=L[locK];mb[matK]=(mb[matK]||0)+1;
    const t=add('domain__Task',{name:o.name??null,location:l._id,material:m._id,materialBasedId:mb[matK],startTime:T(...start),finishTime:T(...finish,15),
      intervals:[[Math.min(s0,s1),Math.max(s0,s1),o.q??1]],order:o.order??(s1<s0?1:0),mustHaul:o.mustHaul??true,calendar:(o.cal||cDay)._id,
      comment:o.comment??null,predecessors:[],successors:[],children:[],resourceUnits:[],priority:o.prio??0,completion:o.done??0,offset:0,__dynamic:{...(o.dyn||{})}});
    const c=tpCal(o.cal||cDay),w=c.work(tpTime(t.startTime),tpTime(t.finishTime)).reduce((s,[a,b])=>s+b-a,0)/36e5;
    t.duration=`${Math.floor(w)}:${p2(Math.round((w%1)*60))}:00`;
    t.earlyStart=t.startTime;t.lateStart=t.startTime;
    tasks.push(t);idx[key]=t;return t}
  const dep=(a,b,type=2,hard=true)=>{const A=idx[a],B=idx[b];add('domain__Dependency',{parent:A._id,successor:B._id,type,hard,delay:'0:00:00',__dynamic:{}});A.successors.push(B._id);B.predecessors.push(A._id)};
  // rigg
  task('rigg1','rigg','rigg',0,100,[2027,3,1],[2027,3,24],{order:2,name:'Etablering rigg',q:.05});
  // Veg A (0–1500)
  task('a1','a','hogst',0,1500,[2027,4,5],[2027,4,30],{q:30});
  task('a2','a','veg',0,1500,[2027,5,3],[2027,5,28],{q:28,dyn:{'TimeLocationView/label':''}});
  task('a3','a','jord',0,1500,[2027,6,1],[2027,9,24],{q:18});
  task('a4','a','fjell',1500,0,[2027,8,16],[2028,3,10],{q:26});
  task('a5','a','fyll',0,1500,[2027,10,4],[2028,5,26],{q:31});
  task('a6','a','frost',0,1500,[2028,4,24],[2028,6,23],{q:1});
  task('a7','a','fors',0,1500,[2028,8,7],[2028,10,27],{q:7});
  task('a8','a','baer',0,1500,[2028,11,1],[2028,12,15],{q:3});
  task('a9','a','asf',0,1500,[2029,5,7],[2029,6,1],{q:9});
  task('a10','a','rekk',0,1500,[2029,6,4],[2029,6,29],{q:1});
  ['a1','a2','a3','a5','a7','a8'].reduce((p,c)=>(dep(p,c),c));dep('a3','a4',3);dep('a4','a5',0);dep('a5','a6',0);dep('a6','a7');dep('a8','a9',2,false);dep('a9','a10');
  // Kryss Nordvik
  task('k1','k','jord',0,350,[2027,9,27],[2027,11,5],{q:12});task('k2','k','fyll',0,350,[2028,1,10],[2028,3,3],{q:16});
  task('k3','k','baer',0,350,[2028,9,4],[2028,9,29],{q:2.4});task('k4','k','asf',350,0,[2029,4,16],[2029,4,27],{q:7});
  dep('a3','k1');dep('k1','k2');dep('k2','k3');dep('k3','k4',2,false);
  // Tunnel Hestnakken (1500–2700): driving from both portals
  task('t1','t','fjell',1500,1560,[2027,4,12],[2027,6,25],{order:2,name:'Forskjæring vest',q:80});
  task('t2','t','fjell',2640,2700,[2027,5,3],[2027,7,2],{order:2,name:'Forskjæring øst',q:80});
  task('t3','t','driv',1560,2120,[2027,8,2],[2028,5,12],{name:'Driving fra vest',cal:cTun,q:78,dyn:{'TimeLocationView/label':'[name]'}});
  task('t4','t','driv',2640,2120,[2027,8,23],[2028,5,12],{name:'Driving fra øst',cal:cTun,q:78});
  task('t5','t','sikr',1560,2640,[2028,5,22],[2028,11,24],{name:'Permanent sikring',cal:cTun});
  task('t6','t','tvf',1560,2640,[2028,9,4],[2029,2,23],{name:'Vann- og frostsikring',cal:cTun});
  task('t7','t','el',1500,2700,[2029,1,8],[2029,6,29],{name:'Elektro og tunnelstyring'});
  task('t8','t','baer',1500,2700,[2029,3,5],[2029,4,27],{q:2.2});
  task('t9','t','asf',2700,1500,[2029,5,7],[2029,5,25],{q:8.5});
  task('t10','t','test',1500,2700,[2029,8,6],[2029,9,21],{order:2,name:'Prøvedrift tunnel',q:.001,dyn:{'TimeLocationView/label':'[name]: [startTime]'}});
  dep('t1','t3');dep('t2','t4');dep('t3','t5',0);dep('t4','t5',0);dep('t5','t6',3);dep('t6','t7',3);dep('t6','t8');dep('t8','t9');dep('t7','t10');dep('t9','t10');
  // Veg B
  task('b1','b','hogst',2700,3300,[2027,4,19],[2027,4,30],{q:30});task('b2','b','jord',2700,3300,[2027,5,10],[2027,8,27],{q:15});
  task('b3','b','fjell',3300,2700,[2027,8,30],[2027,12,17],{q:22});task('b4','b','fyll',2700,3300,[2028,2,7],[2028,5,5],{q:25});
  task('b5','b','fors',2700,3300,[2028,8,14],[2028,9,22],{q:7});task('b6','b','baer',2700,3300,[2028,10,2],[2028,10,27],{q:3});
  task('b7','b','asf',2700,3300,[2029,5,28],[2029,6,8],{q:9});
  ['b1','b2','b3','b4','b5','b6'].reduce((p,c)=>(dep(p,c),c));dep('b6','b7',2,false);
  // Bru over Elva: blocks
  task('br1','bru','bru',3300,3520,[2027,6,7],[2027,10,29],{order:2,name:'Fundamenter og landkar',q:.02});
  task('br2','bru','bru',3330,3490,[2027,11,8],[2028,3,31],{order:2,name:'Søyler',q:.02});
  task('br3','bru','bru',3300,3520,[2028,4,3],[2028,10,27],{order:2,name:'Overbygning',q:.01});
  task('br4','bru','bru',3300,3520,[2028,11,6],[2029,2,2],{order:2,name:'Brudekke og membran',q:.01});
  task('br5','bru','asf',3300,3520,[2029,6,11],[2029,6,15],{q:9});
  dep('br1','br2');dep('br2','br3');dep('br3','br4');dep('br4','br5',2,false);
  // Veg C
  task('c1','c','hogst',3520,5200,[2027,4,5],[2027,5,7],{q:30});task('c2','c','jord',3520,5200,[2027,5,18],[2027,10,15],{q:17});
  task('c3','c','fjell',5200,3520,[2027,9,13],[2028,4,28],{q:24});task('c4','c','fyll',3520,5200,[2027,11,1],[2028,6,30],{q:29});
  task('c5','c','frost',3520,5200,[2028,5,8],[2028,6,30],{q:1});task('c6','c','fors',3520,5200,[2028,8,7],[2028,10,13],{q:7});
  task('c7','c','baer',3520,5200,[2028,10,16],[2028,12,8],{q:3});task('c8','c','asf',3520,5200,[2029,5,14],[2029,6,15],{q:9});
  task('c9','c','rekk',3520,5200,[2029,6,18],[2029,8,24],{q:1});
  ['c1','c2'].reduce((p,c)=>(dep(p,c),c));dep('c2','c3',3);dep('c3','c4',0);dep('c4','c5',0);['c5','c6','c7'].reduce((p,c)=>(dep(p,c),c));dep('c7','c8',2,false);dep('c8','c9');
  // Sideveg Sørvikstranda
  task('s1','s','jord',0,600,[2027,10,18],[2027,12,10],{q:11});task('s2','s','fyll',0,600,[2028,1,10],[2028,4,7],{q:14});
  task('s3','s','baer',600,0,[2028,9,11],[2028,10,6],{q:2.2});task('s4','s','asf',0,600,[2029,6,18],[2029,6,29],{q:7});
  dep('s1','s2');dep('s2','s3');dep('s3','s4',2,false);
  // Deponi: masses received, not hauled along the line -> box
  task('d1','dep','jord',0,200,[2027,6,1],[2028,6,30],{name:'Mottak overskuddsmasser',mustHaul:false,q:260});
  dep('a3','d1',3,false);
  // milestone and task tree (summary tasks) for the Gantt view
  {const ms=add('domain__Task',{name:'Åpning for trafikk',milestone:true,location:L.b._id,startTime:T(2029,10,1),finishTime:T(2029,10,1),duration:'0:00:00',intervals:[],order:0,mustHaul:false,
     calendar:cDay._id,predecessors:[],successors:[],children:[],resourceUnits:[],completion:0,__dynamic:{}});idx.ms=ms;tasks.push(ms);
   dep('t10','ms');dep('c9','ms');dep('a10','ms');dep('br5','ms');dep('s4','ms');}
  {const top=add('domain__Task',{name:null,id:0,children:[],calendar:cDay._id,predecessors:[],successors:[],intervals:[],__dynamic:{}});
   const grp=(par,name,items)=>{const g=add('domain__Task',{name,parent:par._id,childIndex:par.children.length,children:[],calendar:cDay._id,predecessors:[],successors:[],intervals:[],completion:0,__dynamic:{}});par.children.push(g._id);
     items.forEach(k=>{if(Array.isArray(k)){grp(g,k[0],k[1]);return}const t=idx[k];t.parent=g._id;t.childIndex=g.children.length;g.children.push(t._id)});return g};
   const seq=(p,n)=>Array.from({length:n},(_,i)=>p+(i+1));
   grp(top,'Rigg og drift',['rigg1']);
   grp(top,'Veg A Nordvik',[...seq('a',10),['Kryss Nordvik',seq('k',4)]]);
   grp(top,'Tunnel Hestnakken',[['Forskjæringer',['t1','t2']],['Driving',['t3','t4']],['Sikring og installasjoner',['t5','t6','t7']],['Vegbygging i tunnel',['t8','t9']],'t10']);
   grp(top,'Veg B Elvadalen',seq('b',7));
   grp(top,'Bru over Elva',seq('br',5));
   grp(top,'Veg C Sørvik',[...seq('c',9),['Sideveg Sørvikstranda',seq('s',4)]]);
   grp(top,'Deponi Hestnakken',['d1']);
   const t=top.children.length;top.childIndex=0;const msT=idx.ms;msT.parent=top._id;msT.childIndex=t;top.children.push(msT._id);
   // summary dates and work hours from the leaves
   const fill=g=>{const ks=g.children.map(id=>by.get(id));ks.forEach(k=>{if(k.children.length)fill(k)});
     const a=Math.min(...ks.map(k=>tpTime(k.startTime))),b=Math.max(...ks.map(k=>tpTime(k.finishTime)));
     const iso=v=>new Date(v).toISOString().slice(0,19);g.startTime=iso(a);g.finishTime=iso(b);
     const w=tpCal(cDay).work(a,b).reduce((s,[x,y])=>s+y-x,0)/36e5;g.duration=`${Math.floor(w)}:${p2(Math.round((w%1)*60))}:00`};
   fill(top);}
  // layouts
  const settings=add('presentation__Settings',{children:[]});
  const lay=(name,kids)=>{const r=add('presentation__LocationLayout',{name,parent:settings._id,children:[],childIndex:settings.children.length,location:null,scale:1});settings.children.push(r._id);
    const mk=(par,[k,sc=1,extra={}],i)=>{const o=add('presentation__LocationLayout',{name:null,parent:par._id,location:L[k]._id,scale:sc,children:[],childIndex:i,stackStation:null,stationParent:0,...extra});par.children.push(o._id);(extra.kids||[]).forEach((c,j)=>mk(o,c,j));return o};
    kids.forEach((k,i)=>mk(r,k,i));return r};
  const lay1=lay('Hele strekningen',[['rigg',2],['a',1,{kids:[['k',1,{stationParent:900}]]}],['t'],['b'],['bru',3],['c',1,{kids:[['s',1,{stackStation:0,stationParent:4400}]]}],['dep',2]]);
  lay('Tunnel og bru',[['t'],['b'],['bru',2]]);
  // filters
  const of=(cherries,critIds=[])=>add('presentation__ObjectFilter',{cherries,children:critIds});
  const crit=(o)=>add('presentation__Criterion',{children:[],...o});
  const flt=(name,o)=>add('presentation__Filter',{name,taskFilter:o.task?._id||null,materialFilter:o.mat?._id||null,locationFilter:o.loc?._id||null});
  flt('Tunnel og bru',{loc:of([[L.t._id,true],[L.bru._id,true]])});
  {const c1=crit({property:'material.name',op:11,value:'Jord'}),c2=crit({property:'material.name',op:11,value:'Fjell'}),c3=crit({property:'material.name',op:11,value:'Fylling'});
   const orC=crit({op:1,children:[c1._id,c2._id,c3._id]});flt('Masseflytting',{task:of([],[orC._id])})}
  flt('Overbygning',{mat:of([[M.fors._id,true],[M.baer._id,true],[M.asf._id,true]])});
  flt('Store mengder (> 20 000)',{task:of([],[crit({property:'quantity',op:9,value:20000})._id])});
  // text boxes are placed as fractions of the full view: compute them from the layout and the time span
  const tl=add('presentation__TimeLocationViewSettings',{activeLocation:lay1._id,activeFilter:null,calendar:cDay._id,graphicsObjects:[]});
  const A={by,app:'fiktiv eksempelplan'};
  const b=tpBuild(A,lay1._id,'');const X=b.xspan[1];
  let t0=Infinity,t1=-Infinity;b.activities.forEach(a=>{const ts=a.kind==='block'?a.t:a.pts.map(p=>p[1]);ts.forEach(v=>{t0=Math.min(t0,v);t1=Math.max(t1,v)})});
  const D0=new Date(t0),D1=new Date(t1);t0=Date.UTC(D0.getUTCFullYear(),D0.getUTCMonth()-1,1);t1=Date.UTC(D1.getUTCFullYear(),D1.getUTCMonth()+2,1);
  const sec=id=>b.sections.find(s=>s.id===id&&!s.stacked);
  const fx=(k,s)=>{const q=sec(L[k]._id);return (q.from+(s-q.s0)/((q.s1-q.s0)||1)*(q.to-q.from))/X};
  const box=(text,x,y,pt=14)=>{const o=add('presentation__TextBox',{name:text,x,y,visible:true,text:`<p><span style="font-size:${pt}pt;font-weight:600">${text}</span></p>`,parent:tl._id});tl.graphicsObjects.push(o._id)};
  box('Gjennomslag',fx('t',2120),(Date.UTC(2028,4,12)-t0)/(t1-t0)-.035,13);
  box('Åpning for trafikk 01.10.29',fx('b',3000),(Date.UTC(2029,9,1)-t0)/(t1-t0),13);
  // map view: a corridor polygon (planned area) around the line
  const mv=add('presentation__MapViewSettings',{graphicsObjects:[]});
  const corridor=add('presentation__Polygon',{name:'Planområde',color:'#ff6aa84f',opacity:.12,strokeColor:'#ff6aa84f',strokeWidth:1,visible:true,points:buffer(main.map(p=>[p[0],[p[1],p[2]]]),90),parent:mv._id});
  mv.graphicsObjects.push(corridor._id);
  return A;
}
