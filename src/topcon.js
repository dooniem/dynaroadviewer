/* ---------- Topcon Project / DynaRoad archive (.tpp = gzip XML, .xml) ---------- */
function tpVal(e){
  const t=e.getAttribute('type'),x=e.textContent;
  if(t==='container'){const k=[...e.children];
    if(e.tagName==='__dynamic'&&k.every(c=>c.tagName==='__dynamic'&&c.children.length===2)){const o={};k.forEach(c=>o[tpVal(c.children[0])]=tpVal(c.children[1]));return o}
    return k.map(tpVal)}
  if(t==='double'||t==='int32'||t==='int64')return x===''?null:+x;
  if(t==='bool')return x==='true';
  return x===''?null:x}
function tpParse(text){
  const doc=new DOMParser().parseFromString(text,'application/xml');
  const root=doc.documentElement;
  if(!root||root.tagName!=='Archive')throw new Error('Fant ikke et DynaRoad/Topcon Project-arkiv i filen');
  const by=new Map();
  for(const e of root.children){const o={_cls:e.tagName.replace(/^dr__/,''),_id:e.getAttribute('objectId')};for(const f of e.children)o[f.tagName]=tpVal(f);by.set(o._id,o)}
  return {by,app:root.getAttribute('applicationName')+' '+(root.getAttribute('applicationVersion')||'').split('+')[0]};
}
const tpColor=c=>c&&/^#[0-9a-f]{8}$/i.test(c)?'#'+c.slice(3):c||'#555';
const tpTime=s=>{if(!s)return NaN;const m=s.match(/^(\d{4})-(\d\d)-(\d\d)(?:T(\d\d):(\d\d):(\d\d))?/);return m?Date.UTC(+m[1],m[2]-1,+m[3],+(m[4]||0),+(m[5]||0),+(m[6]||0)):NaN};
/* ---------- work calendars ---------- */
function tpCal(c){
  if(!c||!Array.isArray(c.spans0)||c.spans0.length!==7)return null;
  const week=c.spans0.map(d=>(d||[]).filter(s=>s&&s.length===2).map(([a,b])=>[a*1000,b*1000]));
  const once=[],yearly=[];
  for(let i=1;c['type'+i]!==undefined;i++){
    if(c['type'+i]!==2||(c['workTimeSpans'+i]||[]).length)continue;
    const b=tpTime(c['begin'+i]),e=tpTime(c['end'+i]);if(!isFinite(b))continue;
    const r=c['repeat'+i];
    if(r===0||r==null)once.push([b,isFinite(e)?e:b+DAY_MS]);
    else if(r===4)yearly.push({m:+c['yearlyMonth'+i]-1,d:+c['day'+i],b,e:isFinite(e)?e:Infinity,name:c['name'+i]});
  }
  const off=day=>{if(once.some(([b,e])=>day>=b&&day<e))return true;
    if(yearly.length){const D=new Date(day),m=D.getUTCMonth(),d=D.getUTCDate();if(yearly.some(y=>y.m===m&&y.d===d&&day>=y.b&&day<=y.e))return true}return false};
  const spans=day=>off(day)?[]:week[new Date(day).getUTCDay()];
  // working intervals clipped to [t0,t1]
  const work=(t0,t1)=>{const out=[];if(!(t1>t0))return out;let day=Math.floor(t0/DAY_MS)*DAY_MS;let n=0;
    for(;day<t1&&n<40000;day+=DAY_MS,n++)for(const [a,b] of spans(day)){const s=Math.max(t0,day+a),e=Math.min(t1,day+b);if(e>s){const L=out.at(-1);if(L&&L[1]===s)L[1]=e;else out.push([s,e])}}
    return out};
  const holidays=(t0,t1)=>{const out=once.filter(([b,e])=>e>t0&&b<t1).map(r=>r.slice());
    if(yearly.length)for(let day=Math.floor(t0/DAY_MS)*DAY_MS;day<t1;day+=DAY_MS)if(off(day)&&!out.some(([b,e])=>day>=b&&day<e))out.push([day,day+DAY_MS]);
    out.sort((p,q)=>p[0]-q[0]);const m=[];out.forEach(r=>{const L=m.at(-1);if(L&&r[0]<=L[1])L[1]=Math.max(L[1],r[1]);else m.push(r)});return m};
  return {work,holidays,name:c.name};
}
const DAY_MS=864e5;
/* ---------- saved filters ---------- */
// DynaRoad task name: with «Auto-name» on, the name is always material name + material-based number (the stored name can be stale)
function tpTaskName(t,get){const m=get(t.material);if(t.autoname&&m?.name)return m.name+' '+t.materialBasedId;
  return t.name||(m?.name?m.name+' '+t.materialBasedId:'Task '+(t.materialBasedId??t.id))}
// DynaRoad «Mass usage» is not stored; derived from the material's suitabilities:
// facility = a source is refined into other materials («Add refined»: crusher, depot, stockpile), cut = may deliver (destinations), fill = may receive (sources), else none
function tpMassUsage(m){if(!m)return 'None';const S=m.sources||[];
  if(S.some(e=>Array.isArray(e)&&Array.isArray(e[1])&&Array.isArray(e[1][1])&&e[1][1].some(r=>Array.isArray(r))))return 'Facility';
  if((m.destinations||[]).length)return 'Cut';if(S.length)return 'Fill';return 'None'}
/* ---------- user filters: made in the viewer, kept outside the plan file. Values are stored by NAME so a filter keeps working on new plan versions ---------- */
const TP_UFIELDS={name:'text',material:'set',location:'set',parent:'set',usage:'set',file:'set',start:'date',finish:'date',period:'date',qty:'num'};
function tpUFCatalog(A){const all=[...A.by.values()],get=id=>A.by.get(id),u=a=>[...new Set(a.filter(Boolean))].sort((x,y)=>x.localeCompare(y,'nb',{numeric:true}));
  const tasks=all.filter(o=>o._cls==='domain__Task'),sum=t=>(t.children||[]).some(c=>get(c)?._cls==='domain__Task');
  return {material:u(tasks.map(t=>get(t.material)?.name)),location:u(all.filter(o=>o._cls==='domain__Location').map(o=>o.name)),
    parent:u(tasks.filter(sum).map(t=>t.name)),usage:['Cut','Fill','Facility','None'],file:u(all.filter(o=>o._cls==='presentation__Filter').map(o=>o.name)),
    name:u(tasks.filter(t=>!sum(t)).map(t=>tpTaskName(t,get)))}}
function tpUFActive(r){const v=r.value;return Array.isArray(v)?v.some(x=>x!==''&&x!=null):v!=null&&String(v).trim()!==''}
function tpUserFilterFn(A,uf){const get=id=>A.by.get(id),all=[...A.by.values()];
  const ffn=new Map(),ff=n=>{if(!ffn.has(n)){const f=all.find(o=>o._cls==='presentation__Filter'&&o.name===n);ffn.set(n,f?tpFilterFn(A,f._id).fn:()=>false)}return ffn.get(n)};
  const chain=(id,cls)=>{const out=[];let o=get(id),k=40;while(o&&o._cls===cls&&k--){if(o.name)out.push(o.name);o=get(o.parent)}return out};
  const D=864e5,day=x=>{const d=Date.parse(x);return isFinite(d)?d:NaN},num=x=>x===''||x==null?NaN:+String(x).replace(/\s/g,'').replace(',','.');
  const rules=(uf?.rules||[]).filter(r=>TP_UFIELDS[r.field]&&tpUFActive(r));
  const test=(r,t)=>{const v=r.value,ty=TP_UFIELDS[r.field];
    if(ty==='set'){const want=Array.isArray(v)?v:[v];let hit;
      if(r.field==='file')hit=want.some(n=>ff(n)(t));
      else{const have=r.field==='material'?[get(t.material)?.name]:r.field==='location'?chain(t.location,'domain__Location'):r.field==='parent'?chain(t.parent,'domain__Task'):[tpMassUsage(get(t.material))];hit=have.some(h=>want.includes(h))}
      return r.op==='notin'?!hit:hit}
    if(ty==='text'){const s=tpTaskName(t,get).toLowerCase(),w=String(v).toLowerCase().trim();return r.op==='notcontains'?!s.includes(w):r.op==='starts'?s.startsWith(w):r.op==='equals'?s===w:s.includes(w)}
    if(ty==='num'){const q=(t.intervals||[]).reduce((s,x)=>s+x[2]*Math.abs(x[1]-x[0]),0),[a,b]=(Array.isArray(v)?v:[v]).map(num);
      return r.op==='lt'?!(q>=a):r.op==='between'?!(q<a)&&!(q>b):!(q<=a)}
    if(ty==='date'){const t0=tpTime(t.startTime),t1=tpTime(t.finishTime),[a,b]=(Array.isArray(v)?v:[v]).map(day),lo=isFinite(a)?a:-Infinity,hi=isFinite(b)?b+D:Infinity;
      if(r.field==='period')return t0<hi&&t1>lo;const x=r.field==='start'?t0:t1;
      return r.op==='before'?x<(isFinite(a)?a:Infinity):r.op==='between'?x>=lo&&x<hi:x>=lo}
    return true};
  const any=uf?.match==='any';
  return {fn:t=>!rules.length||(any?rules.some(r=>test(r,t)):rules.every(r=>test(r,t))),notes:[]}}
function tpFilters(A){
  const all=[...A.by.values()];
  const list=all.filter(o=>o._cls==='presentation__Filter'&&o.name).map(o=>({id:o._id,name:o.name})).sort((a,b)=>a.name.localeCompare(b.name,'nb'));
  const tl=all.find(o=>o._cls==='presentation__TimeLocationViewSettings'),gv=all.find(o=>o._cls==='presentation__GanttViewSettings');
  const ok=id=>list.some(f=>f.id===id)?id:'';
  return {list,active:ok(tl?.activeFilter),gantt:gv?ok(gv.activeFilter):ok(tl?.activeFilter)};
}
// returns task => bool, plus notes about parts that could only be approximated
function tpFilterFn(A,fid){
  if(typeof fid==='string'&&fid.startsWith('u:'))return tpUserFilterFn(A,(globalThis.TP_UF||[]).find(x=>x.id===fid));
  const get=id=>A.by.get(id),f=get(fid);
  if(!f)return {fn:()=>true,notes:[]};
  const notes=[];const NIL='00000000-0000-0000-0000-000000000000';
  const ancestors=(id,max=20)=>{const out=[];let o=get(id);while(o&&max--){out.push(o._id);o=get(o.parent)}return out};
  const prop=(t,path)=>{let cur=t;for(const p of path.split('.')){if(!cur)return undefined;
      if(p==='taskParent')cur=get(cur.parent)?._cls==='domain__Task'?get(cur.parent):null;
      else if(p==='material'||p==='location'||p==='calendar')cur=get(cur[p]);
      else if(p==='quantity'||p==='unhauledQuantity'){cur=(cur.intervals||[]).reduce((s,v)=>s+v[2]*Math.abs(v[1]-v[0]),0);if(p==='unhauledQuantity'&&!notes.includes(p))notes.push(p)}
      else cur=cur[p]}
    return cur&&typeof cur==='object'?cur._id:cur};
  const crit=(c,t)=>{
    const kids=(c.children||[]).map(get).filter(k=>k?._cls==='presentation__Criterion');
    if(!c.property){if(!kids.length)return true;return c.op===1?kids.some(k=>crit(k,t)):kids.every(k=>crit(k,t))}
    const v=prop(t,c.property),want=Array.isArray(c.value)?c.value[1]:c.value;
    const s=String(v??'').toLowerCase(),w=String(want??'').toLowerCase(),n=+v,m=+want;
    switch(c.op){
      // operator codes as seen in DynaRoad's Advanced Filter (5 equals, 9 greater than and 11 contains confirmed)
      case 5:return v===want||s===w||(isFinite(n)&&n===m);
      case 6:return !(v===want||s===w||(isFinite(n)&&n===m));
      case 7:return n<m; case 8:return n<=m; case 9:return n>m; case 10:return n>=m;
      case 11:return s.includes(w); case 12:return !s.includes(w);
      default:if(!notes.includes('op'+c.op))notes.push('op'+c.op);return true}};
  const obj=id=>id&&id!==NIL?get(id):null;
  const parts=[['task',obj(f.taskFilter)],['material',obj(f.materialFilter)],['location',obj(f.locationFilter)]].filter(p=>p[1]);
  const test=(of,ids,t)=>{const ch=new Map((of.cherries||[]).map(([id,on])=>[id,on]));
    for(const id of ids)if(ch.has(id))return ch.get(id);
    const roots=(of.children||[]).map(get).filter(k=>k?._cls==='presentation__Criterion');
    if(!roots.length)return ch.size===0;
    return roots.every(r=>crit(r,t))};
  const fn=t=>parts.every(([k,of])=>k==='task'?test(of,ancestors(t._id),t):k==='material'?test(of,ancestors(t.material),t):test(of,ancestors(t.location),t));
  return {fn,notes};
}
function tpLayouts(A){
  const out=[];for(const o of A.by.values())if(o._cls==='presentation__LocationLayout'&&A.by.get(o.parent)?._cls!=='presentation__LocationLayout')out.push(o);
  out.sort((a,b)=>String(a.name).localeCompare(String(b.name)));
  const tl=[...A.by.values()].find(o=>o._cls==='presentation__TimeLocationViewSettings');
  const locs=[...A.by.values()].filter(o=>o._cls==='domain__Location'&&((o.centerline||[]).length>1||(o.children||[]).some(c=>A.by.get(c)?._cls==='domain__Location')||[...A.by.values()].some(t=>t._cls==='domain__Task'&&t.location===o._id)))
    .map(o=>{const root=A.by.get(o.parent)?._cls!=='domain__Location'&&(o.children||[]).some(c=>A.by.get(c)?._cls==='domain__Location');return {id:'loc:'+o._id,name:o.name||(root?'Alle locations':'(uten navn)'),root}})
    .sort((a,b)=>(b.root-a.root)||a.name.localeCompare(b.name,'nb',{numeric:true}));
  return {list:out.map(o=>({id:o._id,name:o.name||'(uten navn)'})),locs,active:tl?.activeLocation};
}
function tpBuild(A,layoutId,filterId,opt={}){
  const FL=tpFilterFn(A,filterId);
  const by=A.by,get=id=>by.get(id);
  const all=[...by.values()];
  const tasks=all.filter(o=>o._cls==='domain__Task');
  const isTask=id=>get(id)?._cls==='domain__Task';
  // station range per location
  const range=new Map();
  const locRange=id=>{if(range.has(id))return range.get(id);const L=get(id);let a=Infinity,b=-Infinity;
    const cl=L?.centerline||[];cl.forEach(p=>{if(Array.isArray(p)&&typeof p[0]==='number'){a=Math.min(a,p[0]);b=Math.max(b,p[0])}});
    if(!isFinite(a))tasks.forEach(t=>{if(t.location===id)(t.intervals||[]).forEach(v=>{a=Math.min(a,v[0]);b=Math.max(b,v[1])})});
    if(!isFinite(a)||b-a<1e-6){a=0;b=Math.max(b,10)}
    const r=[a,b];range.set(id,r);return r};
  // lay out columns
  const sections=[],maps=new Map(),locName=new Map();let X=0;
  const kidsOf=o=>(o.children||[]).map(get).filter(k=>k&&k._cls==='presentation__LocationLayout').sort((a,b)=>a.childIndex-b.childIndex);
  function place(ly,parentMap){
    const L=get(ly.location);const sc=ly.scale||1;
    const [a,b]=locRange(ly.location);
    if(L)locName.set(L._id,L.name||'(uten navn)');
    const kids=kidsOf(ly);
    const flip=!!(opt.flip&&opt.flip.has(ly.location));
    if(parentMap){ // stacked onto parent's axis
      const ss=ly.stackStation||0,sp=ly.stationParent||0;
      maps.set(ly.location,flip?s=>parentMap(sp+((a+b-s)-ss)*sc):s=>parentMap(sp+(s-ss)*sc));
      {const mp=maps.get(ly.location),fa=mp(a),fb=mp(b);sections.push({from:Math.min(fa,fb),to:Math.max(fa,fb),s0:fa<=fb?a:b,s1:fa<=fb?b:a,rev:fa>fb,name:L?.name||'',color:tpColor(L?.__dynamic?.color),id:ly.location,stacked:true})}
      kids.forEach(k=>place(k,maps.get(ly.location)));return}
    const X0=X,sec0=sections.length,key0=new Set(maps.keys());
    const ins=kids.filter(k=>k.stackStation==null).sort((p,q)=>p.stationParent-q.stationParent);
    const stk=kids.filter(k=>k.stackStation!=null);
    const cuts=[a,...ins.map(k=>Math.min(b,Math.max(a,k.stationParent))),b];
    const pieces=[];
    for(let i=0;i<cuts.length-1;i++){
      const s0=cuts[i],s1=cuts[i+1];
      if(s1>s0||(i===0&&cuts.length===2)){const p={s0,s1,x0:X,sc};pieces.push(p);X+=Math.max(s1-s0,1e-3)*sc;
        sections.push({from:p.x0,to:X,s0,s1,name:L?.name||'',color:tpColor(L?.__dynamic?.color),id:ly.location})}
      if(i<ins.length)place(ins[i],null);
    }
    const map=s=>{let p=pieces.find(p=>s>=p.s0&&s<=p.s1)||(s<a?pieces[0]:pieces.at(-1));return p.x0+(s-p.s0)*p.sc};
    if(ly.location)maps.set(ly.location,map);
    stk.forEach(k=>place(k,map));
    if(flip){ // mirror the whole column (with inserted/stacked children): stations run right to left
      const X1=X,m=x=>X0+X1-x;
      for(let i=sec0;i<sections.length;i++){const q=sections[i];sections[i]={...q,from:Math.min(m(q.from),m(q.to)),to:Math.max(m(q.from),m(q.to)),s0:m(q.from)<m(q.to)?q.s0:q.s1,s1:m(q.from)<m(q.to)?q.s1:q.s0,rev:!q.rev}}
      [...maps.keys()].filter(k=>!key0.has(k)).forEach(k=>{const f=maps.get(k);maps.set(k,s=>m(f(s)))})}
  }
  const lid=String(layoutId||'').startsWith('loc:')?layoutId.slice(4):null;
  const synth=[];
  if(lid){const L0=get(lid);if(!L0)throw new Error('Fant ikke locationen');
    const kids=(L0.children||[]).map(get).filter(o=>o&&o._cls==='domain__Location').sort((a,b)=>(a.childIndex??0)-(b.childIndex??0));
    const own=(L0.centerline||[]).length>1||tasks.some(t=>t.location===lid);
    [...(own?[L0]:[]),...kids].forEach((L,i)=>{const id='__single'+i;synth.push(id);by.set(id,{_cls:'presentation__LocationLayout',_id:id,location:L._id,scale:1,children:[],childIndex:i})})}
  const root=lid?{name:get(lid)?.name||'Location',children:synth}:get(layoutId);if(!root)throw new Error('Fant ikke visningen');
  kidsOf(root).forEach(k=>place(k,null));
  if(opt.flipAll){ // mirror the whole layout: A,B,C becomes C,B,A with every location running high to low
    const XT=X,m=x=>XT-x;
    for(let i=0;i<sections.length;i++){const q=sections[i];sections[i]={...q,from:m(q.to),to:m(q.from),s0:q.s1,s1:q.s0,rev:!q.rev}}
    [...maps.keys()].forEach(k=>{const f=maps.get(k);maps.set(k,s=>m(f(s)))})}
  // tasks
  const calC=new Map();const calOf=id=>{if(!calC.has(id))calC.set(id,tpCal(get(id)));return calC.get(id)};
  const acts=[],drawn=new Set();
  const matName=t=>{const m=get(t.material);return m?.name};
  for(const t of tasks){
    if((t.children||[]).some(isTask))continue; // sum task
    if(!FL.fn(t))continue;
    if(t.__dynamic?.['TimeLocationView/visible']===false)continue; // hidden in DynaRoad's time-location view
    const map=maps.get(t.location)||(opt.all?(s=>s):null);if(!map)continue;
    const iv=(t.intervals||[]).filter(v=>v&&v.length>=2).map(v=>[+v[0],+v[1],+(v[2]||0)]).sort((p,q)=>p[0]-q[0]);
    const t0=tpTime(t.startTime),t1=tpTime(t.finishTime);if(!iv.length||!isFinite(t0)||!isFinite(t1))continue;
    const dyn=t.__dynamic||{};
    const base=tpTaskName(t,get);
    // label template: missing = [name]; empty = no label in the file's own setting
    const hasT=Object.prototype.hasOwnProperty.call(dyn,'TimeLocationView/label'),tmpl=hasT?(dyn['TimeLocationView/label']||''):'[name]';
    const d2=v=>{const x=tpTime(v);if(!isFinite(x))return '';const D=new Date(x);return String(D.getUTCDate()).padStart(2,'0')+'.'+String(D.getUTCMonth()+1).padStart(2,'0')+'.'+String(D.getUTCFullYear()).slice(2)};
    const tok=k=>{const K=k.toLowerCase();if(K==='name')return base;if(/time$|start$|finish$|date$/i.test(k)&&typeof t[k]==='string')return d2(t[k]);
      if(K==='material')return matName(t)||'';if(K==='location')return locName.get(t.location)||'';if(K==='id')return String(t.id);
      const v=t[k];return v==null||typeof v==='object'?'':String(v)};
    const fill=s=>s.replace(/\[([^\]]+)\]/g,(_,k)=>tok(k)).trim();
    const lblFile=fill(tmpl),lblAll=tmpl.trim()?fill(tmpl)||base:base;
    const label=base;
    const s0=iv[0][0],s1=iv.at(-1)[1],qty=iv.reduce((s,v)=>s+v[2]*Math.abs(v[1]-v[0]),0); // interval value is quantity per metre
    const info={loc:locName.get(t.location)||'',s0,s1,material:matName(t),qty,t0,t1,order:t.order};
    // DynaRoad colours a task by its material; tasks without a (named) material use their own colour
    const mt=get(t.material),md=mt&&mt.name?mt.__dynamic||{}:{};
    const color=tpColor(md.color||dyn.color),lw=dyn.lineWidth??md.lineWidth,w=lw?Math.max(1.5,+lw):2.5;
    const a={id:t._id,loc:t.location,inLayout:maps.has(t.location),name:label,lbl:{file:lblFile,all:lblAll},color,w,info,lp:dyn['TimeLocationView/labelPosition']};
    const dv=k=>dyn[k]??md[k];
    if(dv('lineMarkerSymbol'))a.marker={sym:String(dv('lineMarkerSymbol')),size:+(dv('lineMarkerSize')??10),dist:+(dv('lineMarkerDistance')??50),off:+(dv('lineMarkerOffset')??0)};
    if(dv('lineStyle')!=null)a.style=+dv('lineStyle');
    const mat=get(t.material),cal=get(t.calendar),par=get(t.parent);
    const hrs=(String(t.duration||'').match(/^(-?\d+):(\d+):(\d+)/)||[]).slice(1).map(Number);
    const durH=hrs.length?hrs[0]+hrs[1]/60+hrs[2]/3600:NaN;
    const nm=id=>{const o=get(id);return o?tpTaskName(o,get):''};
    const DIR=['Low station to high station','High station to low station','Non-linear'];
    const pd=v=>{const x=tpTime(v);return isFinite(x)?x:null};
    a.props=[
      ['General',[['ID',t.id],['Name',label],['Comment',t.comment],['Parent',par&&par._cls==='domain__Task'&&par.name?par.name:'(None)']]],
      ['Location',[['Location',locName.get(t.location)||''],['Start station',{m:s0}],['End station',{m:s1}],['Offset',{m:t.offset||0}],['Direction of work',t.mustHaul===false?'Non-linear':DIR[t.order]??t.order]]],
      ['Quantity',[['Material',mat?.name],['Mass usage',mat?tpMassUsage(mat):''],['Must be hauled',t.mustHaul?'Ja':'Nei'],['Quantity',qty?{q:qty,u:mat?.unit||''}:mat&&tpMassUsage(mat)==='Facility'?'Ubegrenset':null]]],
      ['Schedule',[['Calendar',cal?.name],['Start',{d:pd(t.startTime)}],['Finish',{d:pd(t.finishTime)}],['Duration',isFinite(durH)&&cal?.hoursPerWorkDay?{days:durH/cal.hoursPerWorkDay}:null],
        ['Predecessors',(t.predecessors||[]).map(nm).filter(Boolean).join(', ')],['Successors',(t.successors||[]).map(nm).filter(Boolean).join(', ')],
        ['Early start',{d:pd(t.earlyStart)}],['Late start',{d:pd(t.lateStart)}],['Constraint date',{d:pd(t.constraintDate)}]]],
      ['Resources',[['Resource units',(t.resourceUnits||[]).map(([r,u])=>(get(r)?.name||'?')+': '+u).join(', ')],['Priority',t.priority]]],
      ['Actuals',[['Actual start',{d:pd(t.actualStartTime)}],['Actual finish',{d:pd(t.actualFinishTime)}],['Completion',Math.round((t.completion||0)*100)+'%']]]
    ];
    // order 2 = non-linear; DynaRoad also draws tasks with 'Must be hauled' off as boxes
    if(t.order===2||t.mustHaul===false){a.kind='block';{const u=map(s0),v=map(s1);a.ch=[Math.min(u,v),Math.max(u,v)]}a.s=[s0,s1];a.t=[t0,t1];a.fill=.2}
    else{
      let seq=t.order===1?iv.slice().reverse():iv;
      // trim empty ends
      if(qty>0){let i=0,j=seq.length-1;while(i<j&&!(seq[i][2]>0))i++;while(j>i&&!(seq[j][2]>0))j--;seq=seq.slice(i,j+1)}
      const wt=v=>qty>0?Math.max(v[2],0)*Math.abs(v[1]-v[0]):Math.abs(v[1]-v[0]);
      const tot=seq.reduce((s,v)=>s+wt(v),0)||1;
      const fwd=t.order!==1;
      // stations at cumulative work fractions
      const fr=[0],st=[fwd?seq[0][0]:seq[0][1]];let acc=0;
      seq.forEach(v=>{acc+=wt(v);fr.push(acc/tot);st.push(fwd?v[1]:v[0])});
      const stAt=f=>{for(let i=1;i<fr.length;i++)if(f<=fr[i]){const d=fr[i]-fr[i-1];return st[i-1]+(st[i]-st[i-1])*(d?(f-fr[i-1])/d:1)}return st.at(-1)};
      // time at work fraction, following the task's work calendar
      const cal=calOf(t.calendar);const wk=cal?cal.work(t0,t1):[];const W=wk.reduce((s,[a,b])=>s+b-a,0);
      let timeAt=f=>t0+(t1-t0)*f;const ev=[];
      if(W>0){const cum=[0];wk.forEach(([a,b])=>cum.push(cum.at(-1)+b-a));
        timeAt=f=>{const w=f*W;let i=1;while(i<cum.length-1&&cum[i]<w)i++;const [a]=wk[i-1];return Math.min(t1,a+(w-cum[i-1]))};
        for(let i=1;i<wk.length;i++)if(wk[i][0]-wk[i-1][1]>=2.9*DAY_MS)ev.push([cum[i]/W,wk[i-1][1],wk[i][0]]);}
      const pts=[];
      const all=fr.map((f,i)=>({f,k:0,i}));ev.forEach(e=>all.push({f:e[0],k:1,e}));all.sort((p,q)=>p.f-q.f||p.k-q.k);
      all.forEach(o=>{if(o.k===0)pts.push([map(st[o.i]),o.i===0?t0:o.i===fr.length-1?t1:timeAt(o.f),st[o.i]]);else{const sv=stAt(o.f),x=map(sv);pts.push([x,o.e[1],sv],[x,o.e[2],sv])}});
      pts.sort((p,q)=>p[1]-q[1]);
      // drop collinear points to keep drawing light
      const P=[pts[0]];for(let i=1;i<pts.length-1;i++){const p=P.at(-1),q=pts[i],r=pts[i+1];const cr=(q[0]-p[0])*(r[1]-p[1])/(t1-t0||1)-(q[1]-p[1])/(t1-t0||1)*(r[0]-p[0]);if(Math.abs(cr)>1e-4)P.push(q)}P.push(pts.at(-1));
      a.kind='line';a.pts=P;a.ptsS=pts.map(p=>[p[2],p[1]]);
    }
    acts.push(a);drawn.add(t._id);
  }
  // dependencies
  const KIND=['ff','sf','fs','ss'];
  const deps=all.filter(o=>o._cls==='domain__Dependency'&&drawn.has(o.parent)&&drawn.has(o.successor)&&o.__dynamic?.['TimeLocationView/visible']!==false)
    .map(o=>({from:o.parent,to:o.successor,type:o.hard===false?'soft':'hard',rel:KIND[o.type]||'fs',delay:o.delay}));
  // text boxes placed on the time-location view (x/y are fractions of the view)
  const tl=all.find(o=>o._cls==='presentation__TimeLocationViewSettings');
  const marks=(tl?.graphicsObjects||[]).map(get).filter(o=>o&&o._cls==='presentation__TextBox'&&o.visible!==false).map(o=>{
    const d=new DOMParser().parseFromString(o.text||'','text/html');const txt=(d.body.innerText||d.body.textContent||o.name||'').trim().split(/\n+/)[0];
    const fs=(o.text||'').match(/font-size:(\d+)pt/g);const size=fs?Math.max(...fs.map(s=>+s.match(/\d+/)[0])):10;
    return {fx:opt.flipAll&&o.x!=null?1-o.x:o.x,fy:o.y,text:txt||o.name||'',size:Math.min(28,size*1.35)}}).filter(m=>m.text);
  const project=all.find(o=>o._cls==='domain__Project');
  const vcal=calOf(tl?.calendar)||calOf(project?.defaultCalendar);
  let tmin=Infinity,tmax=-Infinity;acts.forEach(a=>{const ts=a.kind==='block'?a.t:a.pts.map(p=>p[1]);ts.forEach(v=>{tmin=Math.min(tmin,v);tmax=Math.max(tmax,v)})});
  const bands=vcal&&isFinite(tmin)?vcal.holidays(tmin-400*DAY_MS,tmax+400*DAY_MS):[];
  synth.forEach(id=>by.delete(id));
  return {name:root.name,marks:lid?[]:marks,sections,activities:acts,deps,bands,xspan:[0,X],filterNotes:FL.notes};
}

/* ---------- map view data ---------- */
function tpMap(A){
  const all=[...A.by.values()],get=id=>A.by.get(id);
  const proj=all.find(o=>o._cls==='domain__Project');
  const mv=all.find(o=>o._cls==='presentation__MapViewSettings');
  const num=v=>+v;
  const locs=all.filter(o=>o._cls==='domain__Location').map(L=>({id:L._id,name:L.name||'',color:tpColor(L.__dynamic?.color),width:L.width,
    cl:(L.centerline||[]).filter(p=>Array.isArray(p)&&Array.isArray(p[1])).map(p=>[num(p[0]),num(p[1][0]),num(p[1][1])]).sort((a,b)=>a[0]-b[0]),
    poly:(L.polygon||[]).filter(p=>Array.isArray(p)&&p.length>=2).map(p=>[num(p[0]),num(p[1])])})).filter(l=>l.cl.length>1||l.poly.length>2);
  const ids=new Set(mv?.graphicsObjects||[]);all.forEach(o=>{if(mv&&o.parent===mv._id)ids.add(o._id)});
  const gfx=[...ids].map(get).filter(Boolean);
  const polys=[],images=[],tiles=[];
  for(const o of gfx){
    if(o._cls==='presentation__Polygon'&&Array.isArray(o.points)&&o.points.length>1)
      polys.push({id:o._id,name:String(o.name||'').trim(),color:tpColor(o.color),op:o.opacity??1,stroke:/^#00/.test(o.strokeColor||'#00')?null:tpColor(o.strokeColor),sw:o.strokeWidth||0,visible:o.visible!==false,pts:o.points.map(p=>[num(p[0]),num(p[1])])});
    else if(o._cls==='presentation__Image'&&o.data){const b=String(o.data).replace(/\s+/g,'');
      const mime=b.startsWith('/9j/')?'image/jpeg':b.startsWith('R0lG')?'image/gif':'image/png';
      images.push({id:o._id,name:o.name||'',src:`data:${mime};base64,${b}`,visible:o.visible!==false,op:o.opacity??1,
        i:[o.imageX1,o.imageY1,o.imageX2,o.imageY2].map(num),w:[o.worldX1,o.worldY1,o.worldX2,o.worldY2].map(num),invX:!!o.invertX,invY:!!o.invertY,keep:o.maintainAspectRatio!==false})}
    else if(o._cls==='presentation__TileMap'&&o.url&&!/virtualearth\.net/i.test(o.url)) // Bing Maps for Enterprise is retired: skip it
      tiles.push({id:o._id,name:String(o.name||'Kartlag').trim(),url:String(o.url),op:o.opacity??1,visible:o.visible!==false,z0:o.minZoom??0,z1:o.maxZoom??22,sub:(o.subdomains||[]).filter(Boolean),
        bb:o.customAreaOfUse?[o.westBoundLongitude,o.southBoundLatitude,o.eastBoundLongitude,o.northBoundLatitude].map(Number):null,idx:o.childIndex??0})
  }
  tiles.sort((a,b)=>a.idx-b.idx);
  return {crs:proj?.coordinateSystem||'',locs,polys,images,tiles};
}
/* projected coordinates (EPSG) <-> WGS84, transverse Mercator on GRS80 (NTM 5105-5130, UTM 25832-25835) */
function tpCrs(code){
  const n=+String(code||'').replace(/\D+/g,'');let lon0,k0,x0,y0,lat0=0;
  if(n>=5105&&n<=5130){lon0=n-5100+.5;lat0=58;k0=1;x0=1e5;y0=1e6}
  else if(n>=25828&&n<=25838){lon0=(n-25800)*6-183;k0=.9996;x0=5e5;y0=0}
  else if(n>=32628&&n<=32638){lon0=(n-32600)*6-183;k0=.9996;x0=5e5;y0=0}
  else return null;
  const a=6378137,f=1/298.257222101,e2=f*(2-f),ep2=e2/(1-e2),R=Math.PI/180;
  const Mf=phi=>a*((1-e2/4-3*e2*e2/64-5*e2**3/256)*phi-(3*e2/8+3*e2*e2/32+45*e2**3/1024)*Math.sin(2*phi)+(15*e2*e2/256+45*e2**3/1024)*Math.sin(4*phi)-(35*e2**3/3072)*Math.sin(6*phi));
  const M0=Mf(lat0*R);
  const fwd=(lat,lon)=>{const p=lat*R,l=(lon-lon0)*R,s=Math.sin(p),c=Math.cos(p),t=Math.tan(p),N=a/Math.sqrt(1-e2*s*s),T=t*t,C=ep2*c*c,A_=l*c;
    const x=x0+k0*N*(A_+(1-T+C)*A_**3/6+(5-18*T+T*T+72*C-58*ep2)*A_**5/120);
    const y=y0+k0*(Mf(p)-M0+N*t*(A_*A_/2+(5-T+9*C+4*C*C)*A_**4/24+(61-58*T+T*T+600*C-330*ep2)*A_**6/720));return [x,y]};
  const inv=(x,y)=>{const e1=(1-Math.sqrt(1-e2))/(1+Math.sqrt(1-e2)),M=M0+(y-y0)/k0,mu=M/(a*(1-e2/4-3*e2*e2/64-5*e2**3/256));
    const p1=mu+(3*e1/2-27*e1**3/32)*Math.sin(2*mu)+(21*e1*e1/16-55*e1**4/32)*Math.sin(4*mu)+(151*e1**3/96)*Math.sin(6*mu)+(1097*e1**4/512)*Math.sin(8*mu);
    const s=Math.sin(p1),c=Math.cos(p1),t=Math.tan(p1),N=a/Math.sqrt(1-e2*s*s),Rr=a*(1-e2)/(1-e2*s*s)**1.5,T=t*t,C=ep2*c*c,D=(x-x0)/(N*k0);
    const lat=p1-(N*t/Rr)*(D*D/2-(5+3*T+10*C-4*C*C-9*ep2)*D**4/24+(61+90*T+298*C+45*T*T-252*ep2-3*C*C)*D**6/720);
    const lon=(D-(1+2*T+C)*D**3/6+(5-2*C+28*T-3*C*C+8*ep2+24*T*T)*D**5/120)/c;return [lat/R,lon0+lon/R]};
  return {fwd,inv,name:'EPSG:'+n};
}
/* ---------- Gantt: task tree with summary tasks, filtered like the time-location view ---------- */
function tpGantt(A,filterId){
  const FL=tpFilterFn(A,filterId),by=A.by,get=id=>by.get(id);
  const all=[...by.values()],tasks=all.filter(o=>o._cls==='domain__Task');
  const isT=id=>get(id)?._cls==='domain__Task';
  const ci=(a,b)=>(a.childIndex??0)-(b.childIndex??0);
  const kids=t=>(t.children||[]).map(get).filter(o=>o&&o._cls==='domain__Task').sort(ci);
  let roots=tasks.filter(t=>!isT(t.parent)).sort(ci);
  // DynaRoad keeps one unnamed project task (id 0) above everything: show its children as the top level
  while(roots.length===1&&kids(roots[0]).length&&(!roots[0].name||roots[0].id===0))roots=kids(roots[0]);
  const project=all.find(o=>o._cls==='domain__Project');
  const tl=all.find(o=>o._cls==='presentation__TimeLocationViewSettings');
  const calC=new Map();const calOf=id=>{if(!calC.has(id))calC.set(id,tpCal(get(id)));return calC.get(id)};
  const nm=t=>tpTaskName(t,get);
  const hrs=t=>{const m=String(t.duration||'').match(/^(-?\d+):(\d+):(\d+)/);return m?+m[1]+m[2]/60+m[3]/3600:NaN};
  const rows=[],keep=new Set();
  const qtyOf=t=>(t.intervals||[]).reduce((s,v)=>s+(+v[2]||0)*Math.abs(v[1]-v[0]),0);
  function walk(t,depth){
    const ks=kids(t),sum=ks.length>0;const at=rows.length;
    const t0=tpTime(t.startTime),t1=tpTime(t.finishTime);
    const cal=get(t.calendar)||get(project?.defaultCalendar);const h=hrs(t);
    const mt=get(t.material),md=mt&&mt.name?mt.__dynamic||{}:{};
    const iv=(t.intervals||[]).filter(v=>v&&v.length>=2);
    const r={id:t._id,num:t.id,name:nm(t),depth,sum,t0,t1,ms:!!t.milestone||(isFinite(t0)&&t0===t1),
      days:isFinite(h)&&cal?.hoursPerWorkDay?h/cal.hoursPerWorkDay:null,cal:t.calendar||project?.defaultCalendar,calName:cal?.name||'',
      loc:get(t.location)?.name||'',mat:sum?'':mt?.name||'',unit:mt?.unit||'',qty:sum?null:qtyOf(t),
      s0:iv.length?Math.min(...iv.map(v=>+v[0])):null,s1:iv.length?Math.max(...iv.map(v=>+v[1])):null,
      done:t.completion||0,wbs:t.WBS||'',comment:t.comment||'',color:tpColor(md.color||t.__dynamic?.color),
      preds:(t.predecessors||[]).filter(isT),parent:null};
    rows.push(r);
    let any=false;
    if(sum){ks.forEach(k=>{const i=rows.length;if(walk(k,depth+1)){any=true;rows[i].parent=at}})}
    const ok=sum?(any||!filterId):FL.fn(t);
    if(!ok)rows.length=at;   // drop this row and anything under it
    return ok}
  roots.forEach(t=>walk(t,0));
  rows.forEach((r,i)=>{r.i=i;keep.add(r.id)});
  const KIND=['ff','sf','fs','ss'];
  const deps=all.filter(o=>o._cls==='domain__Dependency'&&keep.has(o.parent)&&keep.has(o.successor))
    .map(o=>({from:o.parent,to:o.successor,type:o.hard===false?'soft':'hard',rel:KIND[o.type]||'fs'}));
  let tmin=Infinity,tmax=-Infinity;rows.forEach(r=>{if(isFinite(r.t0))tmin=Math.min(tmin,r.t0);if(isFinite(r.t1))tmax=Math.max(tmax,r.t1)});
  const vcal=calOf(tl?.calendar)||calOf(project?.defaultCalendar);
  const bands=vcal&&isFinite(tmin)?vcal.holidays(tmin-800*DAY_MS,tmax+800*DAY_MS):[];
  // non-working stretches of a task's own calendar (>= ~3 days), drawn as gaps in the bar
  const gapC=new Map();
  const gaps=r=>{if(gapC.has(r.id))return gapC.get(r.id);let g=[];const c=calOf(r.cal);
    if(c&&!r.sum&&!r.ms&&isFinite(r.t0)&&r.t1>r.t0){const wk=c.work(r.t0,r.t1);for(let i=1;i<wk.length;i++)if(wk[i][0]-wk[i-1][1]>=2.9*DAY_MS)g.push([wk[i-1][1],wk[i][0]])}
    gapC.set(r.id,g);return g};
  return {rows,deps,bands,t:[tmin,tmax],gaps,filterNotes:FL.notes};
}

// header/footer from the file's print setup (Qt rich text): text, size (pt), bold and an optional inline image
function tpPrint(A){const ps=[...A.by.values()].find(o=>o._cls==='presentation__PrintSettings');if(!ps)return null;
  const slot=h=>{if(!h||!String(h).trim())return null;const d=new DOMParser().parseFromString(h,'text/html');
    const img=d.querySelector('img')?.getAttribute('src')||null;const text=(d.body.textContent||'').replace(/\s+/g,' ').trim();
    const fs=h.match(/font-size:([\d.]+)pt/);const bold=/font-weight:(6|7|8|9)00|font-weight:bold/.test(h);
    return text||img?{text,img:img&&/^data:image\/jpe?g;base64,/.test(img)?img:null,size:fs?+fs[1]:10,bold}:null};
  const o={hl:slot(ps.headerLeft),hc:slot(ps.headerCenter),hr:slot(ps.headerRight),fl:slot(ps.footerLeft),fc:slot(ps.footerCenter),fr:slot(ps.footerRight)};
  // page setup: margins in mm, page size in pt (portrait numbers), orientation 1 = landscape
  const num=v=>typeof v==='number'&&isFinite(v)?v:null;
  o.margins={t:num(ps.layoutPageMarginsTop),b:num(ps.layoutPageMarginsBottom),l:num(ps.layoutPageMarginsLeft),r:num(ps.layoutPageMarginsRight)};
  const w=num(ps.layoutPageSizeWidth),h=num(ps.layoutPageSizeHeight);
  if(w&&h){const shortMm=Math.min(w,h)*25.4/72;const P={A4:210,A3:297,A2:420,A1:594,A0:841};o.paper=Object.keys(P).find(k=>Math.abs(P[k]-shortMm)<6)||null}
  o.orient=ps.layoutPageOrientation===0?'p':ps.layoutPageOrientation===1?'l':null;
  return o}
/* ---------- task details (DynaRoad's task property dialog: Quantities, Hauls, Allowed hauls, Resources, Predecessors, Successors, Actuals, Comment) ---------- */
// cells: number {n,d} | date {t} | string. Units go in the column header, not in the cells.
// several selected tasks: all their hauls in one tree (with sum) plus one quantity row per task
function tpDetailsMulti(A,ids){const get=k=>k&&A.by.get(k);ids=[...new Set(ids)].filter(i=>get(i)?._cls==='domain__Task');if(!ids.length)return null;if(ids.length===1)return tpDetails(A,ids[0]);
  const d=tpDetails(A,ids[0],ids),N=(n,k=2)=>n==null||!isFinite(n)?'':{n:+n,d:k};const T=ids.map(get),units=[...new Set(T.map(t=>get(t.material)?.unit||''))],u1=units.length===1?units[0]:'';
  const rows=T.map(t=>{const iv=(t.intervals||[]).filter(v=>v&&v.length>=2),m=get(t.material),q=iv.reduce((s,v)=>s+(+v[2]||0)*Math.abs(v[1]-v[0]),0),lo=Math.min(...iv.map(v=>Math.min(v[0],v[1]))),hi=Math.max(...iv.map(v=>Math.max(v[0],v[1])));
    return [tpTaskName(t,get),m?.name||'',m?tpMassUsage(m):'',get(t.location)?.name||'',N(isFinite(lo)?lo:null),N(isFinite(hi)?hi:null),!q&&m&&tpMassUsage(m)==='Facility'?'Ubegrenset':N(q),u1?'':(m?.unit||'')]});
  const qt={id:'q',label:'Quantities',cols:[['Aktivitet'],['Material'],['Mass usage'],['Location'],['Start station','m'],['End station','m'],['Quantity',u1],['Unit']],rows,
    foot:u1?['Sum','','','','','',N(rows.reduce((s,r)=>s+(r[6]&&r[6].n||0),0)),'']:null,empty:''};
  return {title:ids.length+' valgte aktiviteter',sub:T.slice(0,4).map(t=>tpTaskName(t,get)).join(', ')+(T.length>4?' …':''),tabs:[d.tabs.find(x=>x.id==='h'),qt].filter(Boolean),multi:true}}
function tpDetails(A,id,ids){const by=A.by,get=k=>k&&by.get(k),t=get(id);if(!t||t._cls!=='domain__Task')return null;
  const all=[...by.values()],mat=get(t.material),unit=mat?.unit||'';
  const nm=k=>{const o=get(k);if(!o)return '';return o._cls==='domain__Task'?tpTaskName(o,get):o.name||String(o.id??'')};
  const hrs=s=>{const m=String(s||'').match(/^(-?\d+):(\d+):(\d+)/);return m?+m[1]+m[2]/60+m[3]/3600:null};
  const pd=v=>{const x=tpTime(v);return isFinite(x)?{t:x}:''};const N=(n,d=2)=>n==null||!isFinite(n)?'':{n:+n,d};
  const tabs=[];
  // Quantities: interval value is quantity per metre
  const iv=(t.intervals||[]).filter(v=>v&&v.length>=2).map(v=>[+v[0],+v[1],+(v[2]||0)]).sort((p,q)=>p[0]-q[0]);
  const qs=iv.map(v=>v[2]*Math.abs(v[1]-v[0]));
  tabs.push({id:'q',label:'Quantities',cols:[['Start station','m'],['End station','m'],['Quantity',unit]],rows:iv.map((v,i)=>[N(v[0]),N(v[1]),N(qs[i])]),
    foot:iv.length?['Sum','',!qs.some(x=>x)&&tpMassUsage(mat)==='Facility'?'Ubegrenset':N(qs.reduce((s,x)=>s+x,0))]:null,empty:'Aktiviteten har ingen mengdeintervaller.'});
  // Hauls: parent = source task, destination = receiving task
  const S=new Set(ids||[id]);const hs=all.filter(o=>o._cls==='domain__Haul'&&(S.has(o.parent)||S.has(o.destination)));
  const hu=h=>get(h.sourceMaterial)?.unit||unit;const hun=[...new Set(hs.map(hu))];
  const f2=v=>(Math.round(v*100)/100).toLocaleString('nb-NO',{minimumFractionDigits:2,maximumFractionDigits:2,useGrouping:false});
  const rng=(a,b)=>a==null||!isFinite(a)?'':f2(a)+' – '+f2(b);
  // tree like Topcon/DynaRoad: source task > destination task > single hauls; amounts summed, station ranges joined, distance quantity-weighted
  const agg=list=>{const q=list.reduce((s,h)=>s+(h.quantity||0),0);const w=q?list.reduce((s,h)=>s+(h.quantity||0)*(h.distance||0),0)/q:list.reduce((s,h)=>s+(h.distance||0),0)/(list.length||1);
    const mn=(k)=>Math.min(...list.map(h=>h[k]).filter(v=>v!=null)),mx=k=>Math.max(...list.map(h=>h[k]).filter(v=>v!=null));
    const mats=[...new Set(list.map(h=>get(h.sourceMaterial)?.name||''))].join(', ');
    const t0=Math.min(...list.map(h=>tpTime(h.startTime)).filter(isFinite)),t1=Math.max(...list.map(h=>tpTime(h.finishTime)).filter(isFinite));
    return {q,w,mats,src:rng(mn('sourceStartStation'),mx('sourceEndStation')),dst:rng(mn('destinationStartStation'),mx('destinationEndStation')),t0:isFinite(t0)?{t:t0}:'',t1:isFinite(t1)?{t:t1}:''}};
  const grp=(list,k)=>{const m=new Map();list.forEach(h=>{const v=h[k];if(!m.has(v))m.set(v,[]);m.get(v).push(h)});return [...m]};
  // sd: source > destination > hauls (Topcon's view of a cut); ds: destination > source > hauls (its view of a fill)
  const byS=(a,b)=>(a.sourceStartStation||0)-(b.sourceStartStation||0);hs.sort(byS);
  const tree=ds=>{const out=[];const row=(cells,lvl,key,kids)=>{cells.lvl=lvl;cells.key=key;cells.kids=kids;out.push(cells)};
    const k0=ds?'destination':'parent',k1=ds?'parent':'destination';
    grp(hs,k0).forEach(([a,L])=>{const A=agg(L);row([nm(a),N(A.q),A.mats,ds?'':A.src,ds?A.dst:'',N(A.w),A.t0,A.t1,''],0,k0[0]+':'+a,true);
      grp(L,k1).forEach(([b,L2])=>{const B=agg(L2);row([nm(b),N(B.q),B.mats,ds?B.src:'',ds?'':B.dst,N(B.w),B.t0,B.t1,''],1,k1[0]+':'+a+':'+b,true);
        L2.forEach(h=>row(['Haul '+(h.id??''),N(h.quantity),get(h.sourceMaterial)?.name||'',rng(h.sourceStartStation,h.sourceEndStation),rng(h.destinationStartStation,h.destinationEndStation),N(h.distance),pd(h.startTime),pd(h.finishTime),h.calculated===false?'Ja':''],2,'h:'+h._id,false))})});
    return out};
  const cols=first=>[[first],['Amount',hun.length===1?hun[0]:''],['Source material'],['From station','m'],['To station','m'],['Distance','m'],['Start time'],['Finish time'],['Manual']];
  // Topcon's own choice: a task that delivers masses is shown as source first, a task that only receives as destination first
  // material decides cut/fill: a cut material lists destinations it may deliver to, a fill material lists sources it may receive from
  const cut=(mat?.destinations||[]).length>0,fill=(mat?.sources||[]).length>0;
  const mu=tpMassUsage(mat);const kind=mu==='Cut'?'cut':mu==='Fill'?'fill':mu==='Facility'?(hs.some(h=>h.parent===id)?'cut':'fill'):hs.some(h=>h.parent===id)&&!hs.some(h=>h.destination===id)?'cut':hs.length?'fill':cut?'cut':'fill';const auto=(ids?(ids.every(x=>hs.some(h=>h.parent===x))?'cut':ids.every(x=>!hs.some(h=>h.parent===x))?'fill':'cut'):kind)==='cut'?'sd':'ds';
  const TOT=agg(hs),hfoot=hs.length?['Sum ('+hs.length+' hauls)',N(TOT.q),'','','',N(TOT.w),'','','']:null;
  tabs.push({id:'h',label:'Hauls',tree:true,count:hs.length,auto,kind:auto==='sd'?'cut':'fill',views:{sd:{cols:cols('Source/Destination'),rows:tree(false),foot:hfoot},ds:{cols:cols('Destination/Source'),rows:tree(true),foot:hfoot}},
    cols:cols('Source/Destination'),rows:tree(false),foot:hfoot,empty:ids?'Ingen massetransport (hauls) til eller fra de valgte aktivitetene.':'Ingen massetransport (hauls) til eller fra denne aktiviteten.'});
  // Allowed hauls: the material's allowed sources (with conversion factor) and destinations, plus task exceptions
  const U=k=>get(k)?.unit||'';const src=[];(mat?.sources||[]).forEach(e=>{const f=Array.isArray(e[1])?e[1][0]:e[1],ref=Array.isArray(e[1])&&Array.isArray(e[1][1])?e[1][1]:[];
    src.push([get(e[0])?.name||'?',N(f,3),U(e[0])&&unit?U(e[0])+' → '+unit:'']);
    ref.filter(r=>Array.isArray(r)).forEach(r=>src.push(['    ↳ '+(r[0]===e[0]?'lagres som samme type':(get(r[0])?.name||'?')),N(r[1],3),U(e[0])&&U(r[0])?U(e[0])+' → '+U(r[0]):'']))});
  const dst=(mat?.destinations||[]).map(e=>[get(Array.isArray(e)?e[0]:e)?.name||'?',N(Array.isArray(e)&&Array.isArray(e[1])?e[1][0]:null,3)]);
  tabs.push({id:'a',label:'Allowed hauls',parts:[
    {title:'Hauls possible from (kilder for '+(mat?.name||'materialet')+'; ↳ = refined)',cols:[['Material'],['Coefficient'],['Units']],rows:src,empty:'Ingen kilder.'},
    {title:'Hauls possible to',cols:[['Material'],['Conversion factor']],rows:dst,empty:'Ingen mottakere.'},
    {title:'Unntak for denne aktiviteten',cols:[['Aktivitet']],rows:(t.haulExceptions||[]).map(e=>[nm(Array.isArray(e)?e[0]:e)]),empty:'Ingen unntak.'}],
    kv:[['Mass usage',tpMassUsage(mat)],['Maksimal transportavstand',t.maximumHaulDistance!=null?N(t.maximumHaulDistance,0):(mat?.maximumHaulDistance!=null?N(mat.maximumHaulDistance,0):'Ingen grense')]]});
  // Resources: production rate is per second in the file; show per hour
  tabs.push({id:'r',label:'Resources',cols:[['Resource'],['Units'],['Description'],['Production rate',unit?unit+'/h':'/h']],
    rows:(t.resourceUnits||[]).map(([r,u])=>{const R=get(r);const pr=(R?.productionRates||[]).find(p=>p[0]===t.material);return [R?.name||'?',N(u,2),R?.__dynamic?.['custom/Description']||'',pr?N(pr[1]*3600,2):'']}),
    empty:'Ingen ressurser er tildelt.'});
  // Predecessors / successors from Dependency objects (parent = predecessor)
  const TY=['FF','SF','FS','SS'];const dep=(o,other)=>{const cal=get(o.calendar),h=hrs(o.delay);const tt=get(other);
    return [tt?.id??'',nm(other),TY[o.type]??o.type,o.hard?'Hard':'Myk',h==null?'':N(cal?.hoursPerWorkDay?h/cal.hoursPerWorkDay:h/24,2),pd(tt?.startTime),pd(tt?.finishTime)]};
  const deps=all.filter(o=>o._cls==='domain__Dependency');
  const dc=[['ID'],['Name'],['Type'],['Hard/myk'],['Delay','d'],['Start'],['Finish']];
  tabs.push({id:'p',label:'Predecessors',cols:dc,rows:deps.filter(o=>o.successor===id).map(o=>dep(o,o.parent)),empty:'Ingen forgjengere.'});
  tabs.push({id:'s',label:'Successors',cols:dc,rows:deps.filter(o=>o.parent===id).map(o=>dep(o,o.successor)),empty:'Ingen etterfølgere.'});
  // Actuals
  const ac=(t.actuals||[]).map(x=>Array.isArray(x)?x.map(v=>typeof v==='string'&&isFinite(tpTime(v))?{t:tpTime(v)}:typeof v==='number'?N(v):String(v??'')):[String(x)]);
  tabs.push({id:'x',label:'Actuals',kv:[['Actual start',pd(t.actualStartTime)||'–'],['Actual finish',pd(t.actualFinishTime)||'–'],['Completion',Math.round((t.completion||0)*100)+' %'],['Status',t.status==null||t.status<0?'Ikke rapportert':String(t.status)]],
    cols:ac.length?ac[0].map((_,i)=>['Verdi '+(i+1)]):null,rows:ac,empty:'Ingen rapporterte actuals.'});
  tabs.push({id:'c',label:'Comment',text:t.comment||'',empty:'Ingen kommentar.'});
  return {title:nm(id),sub:get(t.location)?.name||'',tabs}}
