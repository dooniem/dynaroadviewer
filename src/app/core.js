{
const $=s=>document.querySelector(s);
const cv=$('#c'),tip=$('#tip'),wrap=$('#wrap');let ctx=cv.getContext('2d');
const DAY=864e5;
const T=s=>{if(typeof s==='number')return s;const iso=String(s).match(/^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d)/);if(iso)return Date.UTC(+iso[1],iso[2]-1,+iso[3],+iso[4],+iso[5]);const m=String(s).trim().match(/^(\d{4})-(\d{1,2})-(\d{1,2})/)||String(s).trim().match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})/);if(!m)return NaN;return m[1].length===4?Date.UTC(+m[1],m[2]-1,+m[3]):Date.UTC(+m[3],m[2]-1,+m[1])};
const fmtD=t=>{const d=new Date(t);return String(d.getUTCDate()).padStart(2,'0')+'.'+String(d.getUTCMonth()+1).padStart(2,'0')+'.'+d.getUTCFullYear()};
const fmtCh=c=>{c=Math.round(c);const k=Math.floor(c/1000);return k+'+'+String(Math.abs(c-k*1000)).padStart(3,'0')};
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const DEPC={hard:'#b3122e',material:'#d61f9a',soft:'#f08aa8'};
const DEPN={hard:'Hard',material:'Material',soft:'Myk'};

/* ---------- sample data ---------- */

/* ---------- state ---------- */
let hdrHov=null,zb=null,zmode=false,DEMO=false,pipOn=false,pipH=260,pipFocused=false,pipNoFocus=false,pipLive=false,pipFreeze=false,pipTarget='',pipNear=null,pipRad=70,tlMouse=null;
{try{pipOn=localStorage.getItem('dv-pip')==='1';pipH=+localStorage.getItem('dv-piph')||260;pipLive=localStorage.getItem('dv-piplive')==='1';pipFreeze=localStorage.getItem('dv-pipfrz')==='1';pipRad=+localStorage.getItem('dv-piprad')||70}catch{}}
function pipActive(){return pipOn&&mode==='tl'&&!!TP}
let P,ext,view,opts={today:false,deps:true,lab:'file',names:true},q='',hover=null,sel=null;
function norm(p){
  p.sections=(p.sections||[]).map(s=>({...s,from:+s.from,to:+s.to,s0:s.s0??+s.from,s1:s.s1??+s.to}));
  p.activities=(p.activities||[]).map(a=>{
    const o={...a,kind:a.kind||(a.ch?'block':'line'),color:a.color||'#333',w:+a.w||3};
    if(o.kind==='block'){o.ch=o.ch.map(Number);o.t=o.t.map(T)}else o.pts=o.pts.map(([c,t])=>[+c,T(t)]);
    return o});
  p.deps=p.deps||[];p.marks=p.marks||[];
  const byId=new Map(p.activities.map(a=>[a.id,a]));p.byId=byId;
  let x0=Infinity,x1=-Infinity,t0=Infinity,t1=-Infinity;
  const inc=(c,t)=>{if(isFinite(c)){x0=Math.min(x0,c);x1=Math.max(x1,c)}if(isFinite(t)){t0=Math.min(t0,t);t1=Math.max(t1,t)}};
  p.sections.forEach(s=>{inc(s.from);inc(s.to)});
  p.activities.forEach(a=>a.kind==='block'?(inc(a.ch[0],a.t[0]),inc(a.ch[1],a.t[1])):a.pts.forEach(([c,t])=>inc(c,t)));
  if(!isFinite(x0)){x0=0;x1=1000}if(!isFinite(t0)){t0=Date.now();t1=t0+365*DAY}
  // outlier dates (a stray milestone decades away) would squash the whole plan into a dark strip: fit the bulk of the plan instead
  const all=[t0,t1];{const ts=[];p.activities.forEach(a=>a.kind==='block'?ts.push(a.t[0],a.t[1]):a.pts.forEach(q=>ts.push(q[1])));const T_=ts.filter(isFinite).sort((a,b)=>a-b);
    if(T_.length>20){const lo=T_[Math.floor(T_.length*.01)],hi=T_[Math.ceil(T_.length*.99)-1];if(hi>lo&&(t1-t0)>3*(hi-lo)){const pd=(hi-lo)*.05;t0=lo-pd;t1=hi+pd}}}
  const y0=new Date(t0).getUTCFullYear(),y1=new Date(t1).getUTCFullYear();
  t0=Date.UTC(y0,new Date(t0).getUTCMonth()-1,1);t1=Date.UTC(y1,new Date(t1).getUTCMonth()+2,1);if(p.xspan){[x0,x1]=p.xspan}else{const px=(x1-x0)*.01;x0-=px;x1+=px}
  p.marks=p.marks.map(m=>m.fx!=null?{...m,ch:x0+m.fx*(x1-x0),t:t0+m.fy*(t1-t0)}:{...m,t:T(m.t)});
  return {p,ext:{x0,x1,t0,t1,all}};
}
function load(p,label){
  sel=null;selSet.clear();$('#selsum').hidden=true;showProps();
  const r=norm(p);P=r.p;ext=r.ext;view={...ext};
  $('#sub').textContent=label||P.name||'';G=null;
  draw();if(mode==='gantt')gdraw();
}


/* ---------- comments: Topcon/DynaRoad store task comments as Qt rich text (a whole HTML page). Show it formatted, safely:
   only text and a few tags are rebuilt (paragraphs, bold/italic/underline, lists, links), fonts and sizes are dropped ---------- */
const richIs=s=>typeof s==='string'&&/<(html|body|p|span|br|div)\b/i.test(s);
function richWalk(s){const doc=new DOMParser().parseFromString(s,'text/html'),out=document.createElement('div');
  const inl=(src,dst)=>src.childNodes.forEach(n=>{if(n.nodeType===3){if(!n.textContent.trim()&&/^(DIV|UL|OL)$/.test(dst.nodeName))return;dst.append(n.textContent);return}if(n.nodeType!==1)return;const t=n.tagName.toLowerCase(),st=(n.getAttribute('style')||'').toLowerCase();
    if(t==='br'){dst.append(document.createElement('br'));return}if(/^(script|style|head|title|meta)$/.test(t))return;
    if(/^(p|div|ul|ol|li|hr|h\d|table|tr)$/.test(t)){blk(n,dst);return}
    let el=dst;const wrap=tag=>{const e=document.createElement(tag);el.append(e);el=e};
    if(t==='a'){const h=n.getAttribute('href')||'';if(/^(https?:|mailto:)/i.test(h)){const a=document.createElement('a');a.href=h;a.target='_blank';a.rel='noopener noreferrer';el.append(a);el=a}}
    if(/^(b|strong)$/.test(t)||/font-weight:\s*(bold|[6-9]00)/.test(st))wrap('b');if(/^(i|em)$/.test(t)||/font-style:\s*italic/.test(st))wrap('i');if(t==='u'||/underline/.test(st))wrap('u');if(t==='s'||/line-through/.test(st))wrap('s');
    inl(n,el)});
  const blk=(n,dst)=>{const t=n.tagName.toLowerCase();if(t==='hr'){dst.append(document.createElement('hr'));return}
    if(t==='ul'||t==='ol'){const l=document.createElement(t);dst.append(l);n.childNodes.forEach(c=>{if(c.nodeType===1)blk(c,l)});return}
    const e=document.createElement(t==='li'?'li':'p');if(t==='li'){const c=(n.className||'');if(/unchecked/.test(c))e.append('☐ ');else if(/checked/.test(c))e.append('☒ ')}
    inl(n,e);if(t!=='li'&&!e.textContent.trim()&&!e.querySelector('br'))e.append(document.createElement('br'));dst.append(e)};
  if(doc.body)inl(doc.body,out);
  // trailing/leading empty paragraphs
  while(out.firstChild&&out.firstChild.nodeName==='P'&&!out.firstChild.textContent.trim())out.firstChild.remove();while(out.lastChild&&out.lastChild.nodeName==='P'&&!out.lastChild.textContent.trim())out.lastChild.remove();
  return out}
function richHtml(s){if(s==null||s==='')return '';if(!richIs(s))return esc(String(s)).replace(/\r?\n/g,'<br>');try{return richWalk(s).innerHTML}catch{return esc(richText(s))}}
function richText(s){if(s==null||s==='')return '';if(!richIs(s))return String(s);try{const out=richWalk(s),lines=[];
    const walk=(n,acc)=>{n.childNodes.forEach(c=>{if(c.nodeType===3)acc.t+=c.textContent;else if(c.nodeName==='BR')acc.t+='\n';else if(/^(P|LI|HR)$/.test(c.nodeName)){if(acc.t)lines.push(acc.t),acc.t='';const a={t:c.nodeName==='LI'&&!/^[☐☒]/.test(c.textContent)?'• ':''};walk(c,a);lines.push(a.t.replace(/\n$/,''));}else walk(c,acc)})};
    const a={t:''};walk(out,a);if(a.t)lines.push(a.t);return lines.join('\n').replace(/\n{3,}/g,'\n\n').trim()}catch{return String(s).replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim()}}

/* ---------- theme (auto/light/dark) and colour-blind help, both remembered (look, not hiding anything) ---------- */
function redrawAll(){try{draw()}catch{}try{if(mode==='gantt')gdraw();if(mode==='map')mdraw();if(mode==='rep')repDraw()}catch{}}
function applyLook(){const de=document.documentElement,th=store.get('dv-theme')||'auto',cv=store.get('dv-cvd')||'';
  if(th==='auto')de.removeAttribute('data-theme');else de.setAttribute('data-theme',th);if(cv)de.setAttribute('data-cvd',cv);else de.removeAttribute('data-cvd')}
