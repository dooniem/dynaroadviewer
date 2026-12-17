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
const TP_UFIELDS={task:'set',uf:'set',name:'text',material:'set',location:'set',parent:'set',usage:'set',file:'set',start:'date',finish:'date',period:'date',qty:'num'};
function tpUFCatalog(A){const all=[...A.by.values()],get=id=>A.by.get(id),u=a=>[...new Set(a.filter(Boolean))].sort((x,y)=>x.localeCompare(y,'nb',{numeric:true}));
  const tasks=all.filter(o=>o._cls==='domain__Task'),sum=t=>(t.children||[]).some(c=>get(c)?._cls==='domain__Task');
  return {material:u(tasks.map(t=>get(t.material)?.name)),location:u(all.filter(o=>o._cls==='domain__Location').map(o=>o.name)),
    parent:u(tasks.filter(sum).map(t=>t.name)),usage:['Cut','Fill','Facility','None'],file:u(all.filter(o=>o._cls==='presentation__Filter').map(o=>o.name)),
    name:u(tasks.filter(t=>!sum(t)).map(t=>tpTaskName(t,get))),get task(){return this.name},uf:u((globalThis.TP_UF||[]).map(f=>f.name))}}
function tpUFActive(r){const v=r.value;return Array.isArray(v)?v.some(x=>x!==''&&x!=null):v!=null&&String(v).trim()!==''}
function tpUserFilterFn(A,uf,depth=0){const get=id=>A.by.get(id),all=[...A.by.values()];
  const ufn=new Map(),uff=n=>{if(!ufn.has(n)){const f=depth<4&&(globalThis.TP_UF||[]).find(x=>x.name===n&&x!==uf);ufn.set(n,f?tpUserFilterFn(A,f,depth+1).fn:()=>false)}return ufn.get(n)};
  const ffn=new Map(),ff=n=>{if(!ffn.has(n)){const f=all.find(o=>o._cls==='presentation__Filter'&&o.name===n);ffn.set(n,f?tpFilterFn(A,f._id).fn:()=>false)}return ffn.get(n)};
  const chain=(id,cls)=>{const out=[];let o=get(id),k=40;while(o&&o._cls===cls&&k--){if(o.name)out.push(o.name);o=get(o.parent)}return out};
  const D=864e5,day=x=>{const d=Date.parse(x);return isFinite(d)?d:NaN},num=x=>x===''||x==null?NaN:+String(x).replace(/\s/g,'').replace(',','.');
  const rules=(uf?.rules||[]).filter(r=>TP_UFIELDS[r.field]&&tpUFActive(r));
  const test=(r,t)=>{const v=r.value,ty=TP_UFIELDS[r.field];
    if(ty==='set'){const want=Array.isArray(v)?v:[v];let hit;
      if(r.field==='file')hit=want.some(n=>ff(n)(t));
      else if(r.field==='uf')hit=want.some(n=>uff(n)(t));
      else if(r.field==='task'){const nm=tpTaskName(t,get);hit=want.includes(nm)}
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
      ['General',[['ID',t.id],['Name',label],['Comment',t.comment?{rich:t.comment}:''],['Parent',par&&par._cls==='domain__Task'&&par.name?par.name:'(None)']]],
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
      done:t.completion||0,wbs:t.WBS||'',comment:t.comment?richText(t.comment).replace(/\s*\n\s*/g,' · '):'',color:tpColor(md.color||t.__dynamic?.color),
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
  tabs.push({id:'c',label:'Comment',text:t.comment?richText(t.comment):'',html:t.comment?richHtml(t.comment):'',empty:'Ingen kommentar.'});
  return {title:nm(id),sub:get(t.location)?.name||'',tabs}}
/* ---------- Reports: mass balance per area (own engine) + the file's built-in reports ---------- */
const TP_VOL=u=>/^(p?[fal]m3|m3)$/i.test(String(u||'').trim());
function tpLeaves(A){const get=k=>k&&A.by.get(k),isT=o=>o&&o._cls==='domain__Task';
  return [...A.by.values()].filter(t=>isT(t)&&!(t.children||[]).some(c=>isT(get(c)))&&(t.intervals||[]).length)}
// quantity of a task inside [a,b] (null = open). Interval value is quantity per metre.
function tpQtyIn(t,a,b){let s=0;for(const v of t.intervals||[]){if(!v||v.length<3)continue;const lo=Math.min(v[0],v[1]),hi=Math.max(v[0],v[1]),q=+v[2]||0;
  if(hi===lo){if((a==null||lo>=a)&&(b==null||lo<=b))s+=0;continue}const x=Math.max(lo,a==null?-Infinity:a),y=Math.min(hi,b==null?Infinity:b);if(y>x)s+=(y-x)*q}return s}
// one row per material name: unit, usage, total, typical coefficient (fills: most frequent coefficient from CUT sources)
function tpMatInfo(A){const get=k=>k&&A.by.get(k),M=new Map();
  for(const t of tpLeaves(A)){const m=get(t.material);if(!m||!m.name)continue;let r=M.get(m.name);if(!r)M.set(m.name,r={name:m.name,unit:m.unit||'',usage:tpMassUsage(m),qty:0,n:0,m});r.qty+=tpQtyIn(t);r.n++}
  // a fill's factor = the Coefficient towards its LARGEST cut source in the plan (25.42 Utslaking jord ← 25 Jord 1,1), not the most frequent value
  for(const r of M.values()){const L=[];(r.m.sources||[]).forEach(s=>{const src=get(s[0]),k=Array.isArray(s[1])?+s[1][0]:NaN;if(!src||!isFinite(k))return;if(tpMassUsage(src)!=='Cut'&&!/fjell|stein|jord|tunnel/i.test(src.name||''))return;L.push({name:src.name,k,q:M.get(src.name)?.qty||0})});
    const c={};L.forEach(x=>c[x.k]=(c[x.k]||0)+1);const big=L.filter(x=>x.q>0).sort((a,b)=>b.q-a.q)[0],freq=Object.entries(c).sort((a,b)=>b[1]-a[1]||b[0]-a[0])[0];
    r.coef=big?big.k:freq?+freq[0]:1;r.coefFrom=big?.name||'';r.coefs=L.map(x=>x.name+' '+String(x.k).replace('.',','));r.feeds=(r.m.sources||[]).map(s=>get(s[0])?.name).filter(Boolean);delete r.m}
  return M}
// first-guess groups for a new balance report: «Stein» (rock cut + rock fills + forsterkningslag) and «Jord» (soil cut incl. vegetation + soil fills)
function tpBalSuggest(A){const M=tpMatInfo(A),V=[...M.values()].filter(r=>TP_VOL(r.unit)&&r.qty>0&&r.usage!=='Facility'&&!/mellomlager|lager|deponi.*mottak/i.test(r.name));
  const STONE=/fjell|stein|tunnel|t-n\d|berg|sprengt|forsterk/i,SOIL=/jord|vegetasjon|løsmass|myr|leire|matjord|torv|morene/i;
  const fills=V.filter(r=>r.usage==='Fill'),cuts=V.filter(r=>r.usage==='Cut'||(r.usage==='None'&&/vegetasjon|matjord|fjell|tunnel/i.test(r.name)));
  const kind=r=>{if(r.usage==='Fill'){if(SOIL.test(r.name))return 'soil';if(STONE.test(r.name))return 'stone';const f=r.feeds.join(' ');return STONE.test(f)?'stone':SOIL.test(f)?'soil':null}
    if(SOIL.test(r.name))return 'soil';if(STONE.test(r.name))return 'stone';const fed=fills.filter(f=>f.feeds.includes(r.name));if(fed.some(f=>STONE.test(f.name)))return 'stone';if(fed.some(f=>SOIL.test(f.name)))return 'soil';return null};
  const stoneCoef=(()=>{const c={};fills.filter(f=>kind(f)==='stone').forEach(f=>c[f.coef]=(c[f.coef]||0)+1);const b=Object.entries(c).filter(e=>+e[0]!==1).sort((a,b)=>b[1]-a[1])[0];return b?+b[0]:1.4})();
  const mk=k=>[...cuts.filter(r=>kind(r)===k).map(r=>({name:r.name,role:'cut',f:1})),...fills.filter(r=>kind(r)===k).map(r=>({name:r.name,role:'fill',f:k==='stone'&&r.coef===1&&/forsterk|knust|pukk/i.test(r.name)?stoneCoef:r.coef}))];
  return [{id:'g1',name:'Stein',mats:mk('stone')},{id:'g2',name:'Jord',mats:mk('soil')}].filter(g=>g.mats.length)}
// side roads guessed from geometry, for locations that take part in no Intersection at all: a centerline END within max(15 m, half the road width) of another
// location's centerline joins it there. Hits near the other road's own ends are taken as a continuation of the line, not a branch.
function tpGeoLinks(A,ints){const L=[...A.by.values()].filter(o=>o._cls==='domain__Location'&&(o.centerline||[]).length>1).map(l=>({id:l._id,w:+l.width||0,cl:l.centerline.map(p=>[+p[0],+p[1][0],+p[1][1]])})),has=new Set(ints.flatMap(i=>[i.s,i.l])),out=[];
  for(const a of L){if(has.has(a.id))continue;let best=null;
    for(const end of [a.cl[0],a.cl.at(-1)])for(const b of L){if(b===a)continue;const tol=Math.max(15,b.w/2);
      for(let i=1;i<b.cl.length;i++){const p=b.cl[i-1],q=b.cl[i],dx=q[1]-p[1],dy=q[2]-p[2],L2=dx*dx+dy*dy;let t=L2?((end[1]-p[1])*dx+(end[2]-p[2])*dy)/L2:0;t=Math.max(0,Math.min(1,t));
        const d=Math.hypot(end[1]-p[1]-t*dx,end[2]-p[2]-t*dy);if(d>tol||(best&&d>=best.d))continue;const st=p[0]+t*(q[0]-p[0]),s0=b.cl[0][0],s1=b.cl.at(-1)[0];
        if(Math.abs(st-s0)<tol||Math.abs(st-s1)<tol)continue;best={s:a.id,l:b.id,st,d,geo:true}}}
    if(best)out.push(best)}
  return out}
// which locations (and station ranges) belong to each area. Side roads (domain__Intersection: parent joins locationTo at stationTo) are added whole, recursively.
function tpBalAreas(A,areas){const all=[...A.by.values()],get=k=>k&&A.by.get(k),byName=new Map();
  all.filter(o=>o._cls==='domain__Location'&&o.name).forEach(l=>{if(!byName.has(l.name))byName.set(l.name,[]);byName.get(l.name).push(l._id)});
  const ints=all.filter(o=>o._cls==='domain__Intersection'&&o.parent&&o.locationTo).map(i=>({s:i.parent,l:i.locationTo,st:+i.stationTo}));ints.push(...tpGeoLinks(A,ints));
  const segs=new Map(),explicit=new Set(),whole=new Map(),side=areas.map(()=>[]),miss=new Set();
  areas.forEach((ar,ai)=>(ar.segs||[]).forEach(sg=>{const ids=byName.get(sg.loc);if(!ids){if(sg.loc)miss.add(sg.loc);return}
    const a=sg.from===''||sg.from==null||!isFinite(+sg.from)?null:+sg.from,b=sg.to===''||sg.to==null||!isFinite(+sg.to)?null:+sg.to;
    ids.forEach(id=>{explicit.add(id);if(!segs.has(id))segs.set(id,[]);segs.get(id).push({ai,a:a!=null&&b!=null?Math.min(a,b):a,b:a!=null&&b!=null?Math.max(a,b):b})})}));
  const inArea=(id,st,ai)=>whole.get(id)===ai||(segs.get(id)||[]).some(s=>s.ai===ai&&(s.a==null||st>=s.a-1e-6)&&(s.b==null||st<=s.b+1e-6));
  areas.forEach((ar,ai)=>{if(ar.side===false)return;const ex=new Set(ar.exclude||[]);let grew=true;
    while(grew){grew=false;for(const x of ints){if(explicit.has(x.s)||whole.has(x.s))continue;const nm=get(x.s)?.name;if(ex.has(nm))continue;
      if(inArea(x.l,x.st,ai)){whole.set(x.s,ai);side[ai].push({id:x.s,name:nm||'',via:get(x.l)?.name||'',geo:!!x.geo});grew=true}}}});
  return {segs,whole,side,miss:[...miss]}}
// share of a task per area: [{ai,qty}], rest = outside
function tpBalSplit(t,G){const q=tpQtyIn(t),out=[];if(!q)return {out,rest:0,q};const w=G.whole.get(t.location);if(w!=null)return {out:[{ai:w,qty:q}],rest:0,q};
  const ss=G.segs.get(t.location);if(!ss)return {out,rest:q,q};const per=new Map();
  // merge ranges per area so overlapping segments are not counted twice
  ss.forEach(s=>{if(!per.has(s.ai))per.set(s.ai,[]);per.get(s.ai).push([s.a==null?-Infinity:s.a,s.b==null?Infinity:s.b])});let used=0;
  per.forEach((rs,ai)=>{rs.sort((x,y)=>x[0]-y[0]);const m=[];rs.forEach(r=>{const l=m.at(-1);if(l&&r[0]<=l[1])l[1]=Math.max(l[1],r[1]);else m.push([...r])});
    const v=m.reduce((s,r)=>s+tpQtyIn(t,isFinite(r[0])?r[0]:null,isFinite(r[1])?r[1]:null),0);if(v){out.push({ai,qty:v});used+=v}});
  return {out,rest:Math.max(0,q-used),q}}
// R = {areas:[{name,segs:[{loc,from,to}],side,exclude}], groups:[{name,mats:[{name,role:'cut'|'fill',f}]}]}; quantities converted to pfm3: cut × f, fill ÷ f
function tpBalance(A,R,keep){const get=k=>k&&A.by.get(k),areas=R.areas||[],G=tpBalAreas(A,areas),M=tpMatInfo(A),skip=new Set(R.skip||[]),leaves=tpLeaves(A).filter(t=>(!keep||keep(t))&&!skip.has(get(t.location)?.name));
  const blank=name=>({name,cut:0,fill:0,need:0,mats:new Map(),tasks:new Set(),locs:new Set()});
  const groups=(R.groups||[]).map(g=>{const role=new Map((g.mats||[]).map(m=>[m.name,m]));
    const rows=areas.map(a=>blank(a.name||'Uten navn')),other=blank('Utenfor områdene'),tot=blank('Totalt');
    for(const t of leaves){const m=get(t.material),def=m&&role.get(m.name);if(!def)continue;const f=+def.f>0?+def.f:1,sp=tpBalSplit(t,G);
      const add=(row,q)=>{if(!q)return;const ref=def.role==='fill'?q/f:q*f;if(def.role==='fill'){row.fill+=q;row.need+=ref}else row.cut+=ref;
        let r=row.mats.get(m.name);if(!r)row.mats.set(m.name,r={name:m.name,role:def.role,unit:m.unit||'',f,qty:0,ref:0,n:0});r.qty+=q;r.ref+=ref;r.n++;row.tasks.add(t._id);row.locs.add(get(t.location)?.name||'(uten location)')};
      sp.out.forEach(o=>{add(rows[o.ai],o.qty);add(tot,o.qty)});if(sp.rest){add(other,sp.rest);add(tot,sp.rest)}}
    const fin=r=>({name:r.name,cut:r.cut,fill:r.fill,need:r.need,bal:r.cut-r.need,n:r.tasks.size,locs:[...r.locs].sort((a,b)=>a.localeCompare(b,'nb',{numeric:true})),mats:[...r.mats.values()].sort((a,b)=>(a.role===b.role?0:a.role==='cut'?-1:1)||b.ref-a.ref)});
    return {id:g.id,name:g.name||'Gruppe',rows:rows.map(fin),other:fin(other),total:fin(tot),missing:(g.mats||[]).filter(x=>!M.has(x.name)).map(x=>x.name)}});
  const used=new Set((R.groups||[]).flatMap(g=>(g.mats||[]).map(m=>m.name)));
  const unused=[...M.values()].filter(r=>TP_VOL(r.unit)&&r.qty>0&&!used.has(r.name)).sort((a,b)=>b.qty-a.qty).map(r=>({name:r.name,unit:r.unit,usage:r.usage,qty:r.qty,coef:r.coef}));
  return {groups,side:G.side.map(s=>s.map(x=>x.name)),geo:new Set(G.side.flat().filter(x=>x.geo).map(x=>x.name)),miss:G.miss,unused,G}}

/* ---------- the file's own reports (presentation__Report). Generic: rows of tasks or hauls, group by, sums, cross table. hauled/unhauled are computed from the hauls ---------- */
const TP_RCLS={'5b3a000f-0674-57e0-8456-d15af1877117':'task','85742dd7-a1b3-5d1a-a8de-4c085441b10c':'haul','48a21772-9932-46d1-9051-59e07dc3910d':'actual'};
const TP_RCOL={task:{name:['Aktivitet','t'],material:['Material','t'],location:['Location','t'],taskParent:['Sum task','t'],massUsage:['Mass usage','t'],quantity_u:['Quantity','q'],hauledQuantity_u:['Hauled','q'],unhauledQuantity_u:['Unhauled','q'],startStation_u:['Start station','m'],endStation_u:['End station','m'],startTime:['Start','d'],finishTime:['Finish','d'],unit:['Unit','t']},
  haul:{source:['Source','t'],destination:['Destination','t'],sourceMaterial:['Source material','t'],'source.material':['Source task material','t'],'destination.material':['Destination material','t'],'source.location':['Source location','t'],'destination.location':['Destination location','t'],'source.startStation_u':['Source start','m'],'source.endStation_u':['Source end','m'],'destination.startStation_u':['Destination start','m'],'destination.endStation_u':['Destination end','m'],quantity_u:['Amount','q'],distance_u:['Distance','m'],startTime:['Start','d'],finishTime:['Finish','d'],routeString:['Route','t']}};
function tpFileReports(A){const get=k=>k&&A.by.get(k);return [...A.by.values()].filter(o=>o._cls==='presentation__Report').map(r=>({id:r._id,name:r.name||'Rapport',kind:TP_RCLS[r.classId]||'other',filter:get(get(r.viewSettings)?.activeFilter)?._id||'',filterName:get(get(r.viewSettings)?.activeFilter)?.name||'',r})).sort((a,b)=>a.name.localeCompare(b.name,'nb',{numeric:true}))}
// raw rows (objects keyed by column id) for a report kind
function tpReportRows(A,kind,keep){const get=k=>k&&A.by.get(k),all=[...A.by.values()],nm=o=>!o?'':o._cls==='domain__Task'?tpTaskName(o,get):o.name||'';
  const hauls=all.filter(o=>o._cls==='domain__Haul');
  if(kind==='task'){const out=new Map(),inn=new Map();hauls.forEach(h=>{out.set(h.parent,(out.get(h.parent)||0)+(+h.quantity||0));
      const d=get(h.destination),dm=get(d?.material),sm=get(h.sourceMaterial)||get(get(h.parent)?.material),c=(dm?.sources||[]).find(s=>s[0]===sm?._id),k=c&&Array.isArray(c[1])?+c[1][0]||1:1;inn.set(h.destination,(inn.get(h.destination)||0)+(+h.quantity||0)*k)});
    return tpLeaves(A).filter(t=>!keep||keep(t)).map(t=>{const m=get(t.material),q=tpQtyIn(t),iv=t.intervals||[],hd=out.has(t._id)?out.get(t._id):inn.get(t._id)||0;
      return {_id:t._id,name:nm(t),material:m?.name||'',location:get(t.location)?.name||'',taskParent:nm(get(t.parent)),massUsage:m?tpMassUsage(m):'',unit:m?.unit||'',quantity_u:q,hauledQuantity_u:hd,unhauledQuantity_u:Math.max(0,q-hd),
        startStation_u:Math.min(...iv.map(v=>Math.min(v[0],v[1]))),endStation_u:Math.max(...iv.map(v=>Math.max(v[0],v[1]))),startTime:tpTime(t.startTime),finishTime:tpTime(t.finishTime)}})}
  if(kind==='haul')return hauls.filter(h=>!keep||keep(get(h.parent))||keep(get(h.destination))).map(h=>{const s=get(h.parent),d=get(h.destination);
    return {_id:h._id,unit:(get(h.sourceMaterial)||get(s?.material))?.unit||'',source:nm(s),destination:nm(d),sourceMaterial:get(h.sourceMaterial)?.name||get(s?.material)?.name||'','source.material':get(s?.material)?.name||'','destination.material':get(d?.material)?.name||'','source.location':get(s?.location)?.name||'','destination.location':get(d?.location)?.name||'',
      'source.startStation_u':+h.sourceStartStation,'source.endStation_u':+h.sourceEndStation,'destination.startStation_u':+h.destinationStartStation,'destination.endStation_u':+h.destinationEndStation,quantity_u:+h.quantity||0,distance_u:+h.distance||0,startTime:tpTime(h.startTime),finishTime:tpTime(h.finishTime),routeString:h.routeString||''}});
  return []}
// run a file report. cfg = {cols, sums:'only'|'rows', cross:bool} from the user's column chooser; falls back to the file's settings
function tpReportRun(A,fr,cfg={},keep){const r=fr.r,C=TP_RCOL[fr.kind];if(!C)return {err:fr.kind==='actual'?'Rapporten bygger på faktiske data (actuals), som denne planen ikke har.':'Ukjent rapporttype.'};
  const rows=tpReportRows(A,fr.kind,keep).filter(x=>cfg.zero||fr.kind!=='task'||x.quantity_u),cols=(cfg.cols||r.columns||[]).filter(c=>C[c]);if(!cols.length)return {err:'Ingen kolonner valgt.'};
  const gb=(r.groupBy||[]).filter(c=>cols.includes(c)),agg=new Map((r.aggregates||[]).filter(a=>C[a[0]])),wt=new Map(r.aggregateWeightColumns||[]),ivl=new Map(r.groupIntervals||[]);
  cols.forEach(c=>{if(!agg.has(c)&&C[c][1]==='q')agg.set(c,1)});gb.forEach(c=>agg.delete(c));
  const only=cfg.sums?cfg.sums==='only':!!r.onlySummaries,cross=(cfg.cross??!!r.crosstab)&&gb.length>=1&&[...agg.keys()].some(c=>cols.includes(c)),D=86400e3;
  const bucket=(c,v)=>{const iv=ivl.get(c);if(!iv||v==null||v===''||(typeof v==='number'&&!isFinite(v)))return v;
    const unit=(iv.find(e=>e[0]==='3'&&typeof e[1]==='string'&&/DAY|WEEK|MONTH|YEAR/i.test(e[1]))||[])[1];
    if(unit&&C[c][1]==='d'){const d=new Date(v);if(/YEAR/i.test(unit))return Date.UTC(d.getUTCFullYear(),0,1);if(/MONTH/i.test(unit))return Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),1);if(/WEEK/i.test(unit)){const x=Math.floor(v/D)*D;return x-((new Date(x).getUTCDay()+6)%7)*D}return Math.floor(v/D)*D}
    const lim=iv.filter(e=>e[0]==='2').map(e=>+e[1]).filter(isFinite).sort((a,b)=>a-b);if(!lim.length)return v;let i=lim.length-1;while(i>0&&v<lim[i])i--;return v<lim[0]?'< '+lim[0]:i<lim.length-1?lim[i]+'–'+lim[i+1]:'≥ '+lim[i]};
  const key=(row,c)=>{const v=bucket(c,row[c]);return v==null||(typeof v==='number'&&!isFinite(v))?'':v};
  const cmp=(a,b)=>typeof a==='number'&&typeof b==='number'?a-b:String(a).localeCompare(String(b),'nb',{numeric:true});
  const so=new Map(r.sortOrders||[]),sb=[...gb,...(r.sortBy||[]).filter(c=>!gb.includes(c)&&C[c])];
  rows.sort((x,y)=>{for(const c of sb){const d=cmp(key(x,c),key(y,c))*(so.get(c)===1?-1:1);if(d)return d}return 0});
  const N=(v,d=2)=>v==null||!isFinite(v)?'':{n:+v,d},cell=(c,v)=>{const t=C[c][1];if(t==='d')return isFinite(v)?{t:v}:'';if(t==='q'||t==='m')return N(v,t==='m'&&/Station/i.test(C[c][0])?3:2);return v??''};
  const aggr=(c,rs)=>{const ty=agg.get(c),vs=rs.map(x=>x[c]).filter(v=>typeof v==='number'&&isFinite(v));if(!vs.length)return '';
    if(C[c][1]==='q'){const us=new Set(rs.map(x=>x.unit));if(us.size>1&&ty!==3&&ty!==4)return {n:NaN,mixed:true}}
    if(ty===2){const w=wt.get(c);let s=0,sw=0;rs.forEach(x=>{const ww=+x[w]||0;if(isFinite(x[c])){s+=x[c]*ww;sw+=ww}});return cell(c,sw?s/sw:NaN)}
    if(ty===3)return cell(c,Math.min(...vs));if(ty===4)return cell(c,Math.max(...vs));return cell(c,vs.reduce((a,b)=>a+b,0))};
  // a column that is neither grouped nor summed: show it in a group row when every row agrees (e.g. the source's location); stations as min–max span
  const same=(c,rs)=>{if(/startStation_u$/.test(c))return cell(c,Math.min(...rs.map(x=>x[c]).filter(isFinite)));if(/endStation_u$/.test(c))return cell(c,Math.max(...rs.map(x=>x[c]).filter(isFinite)));
    const v=rs[0][c];return rs.every(x=>x[c]===v)?cell(c,v):''};
  const unitOf=rs=>{const us=[...new Set(rs.map(x=>x.unit))];return us.length===1?us[0]:''};
  if(cross){const piv=gb.at(-1),rg=gb.slice(0,-1),meas=cols.find(c=>agg.has(c)&&c!==piv),pv=[...new Set(rows.map(x=>key(x,piv)))].sort(cmp);
    const lab=v=>v===''?'(tom)':C[piv][1]==='d'&&typeof v==='number'?{t:v}:v;
    const head=[...rg.map(c=>({id:c,label:C[c][0]})),...pv.map(v=>({id:'p:'+v,label:lab(v),num:true})),{id:'tot',label:'Total',num:true}];const out=[];
    const groups=new Map();rows.forEach(x=>{const k=rg.map(c=>key(x,c)).join('\u0001');if(!groups.has(k))groups.set(k,[]);groups.get(k).push(x)});
    groups.forEach(rs=>out.push({lvl:0,kind:'row',unit:unitOf(rs),cells:[...rg.map(c=>cell(c,key(rs[0],c))),...pv.map(v=>{const s=rs.filter(x=>key(x,piv)===v);return s.length?aggr(meas,s):''}),aggr(meas,rs)]}));
    if(!rg.length)out[0]&&(out[0].cells.unshift(C[meas][0]),head.unshift({id:'m',label:''}));
    const foot=(r.grandTotals||rg.length)?{kind:'tot',cells:[...(rg.length?rg.map((c,i)=>i?'':'Sum'):['Sum']),...pv.map(v=>aggr(meas,rows.filter(x=>key(x,piv)===v))),aggr(meas,rows)]}:null;
    return {cols:head,rows:out,foot:rg.length?foot:null,measure:C[meas][0],unit:unitOf(rows),n:rows.length,cross:true}}
  const head=cols.map(c=>({id:c,label:C[c][0],num:/[qm]/.test(C[c][1])}));const out=[];
  const walk=(rs,lvl)=>{if(lvl>=gb.length){if(!only)rs.forEach(x=>out.push({lvl,kind:'row',unit:x.unit,cells:cols.map(c=>cell(c,x[c]))}));return}
    const c=gb[lvl],m=new Map();rs.forEach(x=>{const k=key(x,c);if(!m.has(k))m.set(k,[]);m.get(k).push(x)});
    m.forEach((g,k)=>{out.push({lvl,kind:'grp',n:g.length,unit:unitOf(g),leaf:lvl===gb.length-1&&only,cells:cols.map(cc=>cc===c?(C[c][1]==='d'&&typeof k==='number'?{t:k}:k===''?'(tom)':k):gb.indexOf(cc)>=0&&gb.indexOf(cc)<lvl?'':agg.has(cc)?aggr(cc,g):same(cc,g))});walk(g,lvl+1)})};
  walk(rows,0);
  const foot=r.grandTotals||!gb.length?{kind:'tot',unit:unitOf(rows),cells:cols.map((c,i)=>agg.has(c)?aggr(c,rows):i===0?'Sum':'')}:null;
  return {cols:head,rows:out,foot,n:rows.length,groups:gb.length}}
