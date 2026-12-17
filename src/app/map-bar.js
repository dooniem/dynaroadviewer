/* ---------- Kart tab: the map bar (date, play, period, view modes, background, layers) and map mouse handling ---------- */
$('#mdate').addEventListener('input',e=>{mDate=+e.target.value*DAY+12*3600e3;mdraw()});
$('#mtoday').onclick=()=>{mDate=Date.now();$('#mdate').value=Math.round(mDate/DAY);mdraw()};
$('#mplay').onclick=()=>{const b=$('#mplay');if(mPlay){clearInterval(mPlay);mPlay=null;b.innerHTML=PLAYI;b.setAttribute('aria-label','Spill av');return}
  if(!MAP)return;if(mDate>=MAP.t[1]-DAY)mDate=MAP.t[0];b.innerHTML=PAUSEI;b.setAttribute('aria-label','Pause');
  const st=Math.max(1,Math.round((MAP.t[1]-MAP.t[0])/DAY/300));
  mPlay=setInterval(()=>{mDate+=st*DAY;if(mDate>=MAP.t[1]){mDate=MAP.t[1];clearInterval(mPlay);mPlay=null;b.innerHTML=PLAYI;b.setAttribute('aria-label','Spill av')}$('#mdate').value=Math.round(mDate/DAY);mdraw()},80)};
{const v=store.get('dv-bg');if(v)$('#mbg').value=v}
$('#mlayers').addEventListener('click',e=>{const b=e.target.closest('[data-l]');if(!b||!MAP)return;const T=MAP.tiles.find(x=>x.id===b.dataset.l);const h=layerState();h[T.id]=!layerOn(T);pset('layers',JSON.stringify(h));layerBar();mdraw()});
$('#mbg').onchange=e=>{store.set('dv-bg',e.target.value);bgBlocked=false;$('#mnote').textContent='';tiles.forEach((t,k)=>{if(t.bad)tiles.delete(k)});mdraw()};
$('#mimg').onchange=mdraw;
if(window.ResizeObserver)new ResizeObserver(()=>{if(mode==='map')mdraw()}).observe(mbar);
{const sp=$('#mspan');sp.value=store.get('dv-mspan')||'0';if(!sp.value)sp.value='0';const pv=v=>v==='all'?'all':+v;mSpan=pv(sp.value);sp.onchange=()=>{mSpan=pv(sp.value);if(mSpan==='all'&&mPlay)$('#mplay').click();store.set('dv-mspan',sp.value);mdraw()};
 }
{const V={act:$('#mvact'),done:$('#mdone'),stat:$('#mstat')};const set=v=>{mDone=v==='done';mStat=v==='stat';for(const k in V){V[k].setAttribute('aria-pressed',k===v);V[k].classList.toggle('on',k===v)}store.set('dv-mdone',mDone?'1':'0');store.set('dv-mstat',mStat?'1':'0')};
 set(store.get('dv-mstat')==='1'?'stat':store.get('dv-mdone')==='1'?'done':'act');for(const k in V)V[k].onclick=()=>{set(k);mdraw()}}
{const b=$('#mimgb'),cb=$('#mimg');const set=on=>{cb.checked=on;b.setAttribute('aria-pressed',on);b.classList.toggle('on',on);store.set('dv-mimg',on?'1':'0')};set(store.get('dv-mimg')!=='0');b.onclick=()=>{set(!cb.checked);mdraw()}}
{const b=$('#mnames');const set=on=>{mNames=on;b.setAttribute('aria-pressed',on);b.classList.toggle('on',on);store.set('dv-mnames',on?'1':'0')};set(store.get('dv-mnames')!=='0');b.onclick=()=>{set(!mNames);mdraw()}}
{const mp=new Map();let pin=null,down=null;
 mc.addEventListener('wheel',e=>{e.preventDefault();if(!mv)return;const r=mc.getBoundingClientRect(),[px,py]=unrot(e.clientX-r.left,e.clientY-r.top);const x=iMX(px),y=iMY(py);
   if(e.ctrlKey||e.metaKey){mv.r=((mv.r||0)+(e.deltaY||e.deltaX)*.0025)%(2*Math.PI);const [qx,qy]=unrot(e.clientX-r.left,e.clientY-r.top);mv.cx=x-(qx-MW/2)/mv.s;mv.cy=y+(qy-MH/2)/mv.s;mdraw();return}mv.s*=Math.exp(-(e.deltaY||e.deltaX)*.0015);mv.s=Math.max(1e-4,Math.min(200,mv.s));mv.cx=x-(px-MW/2)/mv.s;mv.cy=y+(py-MH/2)/mv.s;mdraw()},{passive:false});
 mc.addEventListener('pointerdown',e=>{const r=mc.getBoundingClientRect();mc.setPointerCapture(e.pointerId);tip.style.display='none';
   if((zmode||e.shiftKey)&&e.isPrimary&&!mp.size){zb={x0:e.clientX-r.left,y0:e.clientY-r.top,x1:e.clientX-r.left,y1:e.clientY-r.top};return}
   down={x:e.clientX,y:e.clientY};mp.set(e.pointerId,{x:e.clientX,y:e.clientY});mc.classList.add('drag');if(mp.size===2){const [a,b]=[...mp.values()];pin=Math.hypot(a.x-b.x,a.y-b.y)}});
 mc.addEventListener('pointermove',e=>{if(!mv)return;const r=mc.getBoundingClientRect(),px=e.clientX-r.left,py=e.clientY-r.top;
   if(zb){zb.x1=px;zb.y1=py;mdraw();return}
   if(mp.has(e.pointerId)){const p=mp.get(e.pointerId);
     if(mp.size===1){const r_=mv.r||0,dx=e.clientX-p.x,dy=e.clientY-p.y,ux=dx*Math.cos(r_)+dy*Math.sin(r_),uy=-dx*Math.sin(r_)+dy*Math.cos(r_);mv.cx-=ux/mv.s;mv.cy+=uy/mv.s;p.x=e.clientX;p.y=e.clientY;mdraw()}
     else{p.x=e.clientX;p.y=e.clientY;const [a,b]=[...mp.values()];const d=Math.hypot(a.x-b.x,a.y-b.y);if(pin&&d>0){mv.s*=d/pin;pin=d;mdraw()}}return}
   if(onNorth(px,py)){if(mHover){mHover=null;mdraw()}mc.style.cursor='pointer';tip.innerHTML=tipCard('Kompass','',[['Roter',(isMac?'Cmd':'Ctrl')+' + hjul'],['Nord opp','Klikk her'],['Tilpass kartet','Dobbeltklikk i kartet']]);
     tip.style.display='block';const tw=tip.offsetWidth;tip.style.left=Math.max(6,Math.min(px-tw+10,MW-tw-6))+'px';tip.style.top=(py+18)+'px';return}mc.style.cursor='';
   const [ux,uy]=unrot(px,py);const h=MAP?mhit(ux,uy):null;if((h&&h.id)!==(mHover&&mHover.id)||h&&h._loc){mHover=h;mdraw()}
   if(mode==='tl'&&pipActive()){const L=h&&h._loc?{id:h.id,st:h.st}:(()=>{const q=MAP?locAt(ux,uy):null;return q?{id:q.l.id,st:q.s}:null})();if((L&&L.id+':'+Math.round(L.st))!==(tlMapSt&&tlMapSt.id+':'+Math.round(tlMapSt.st))){tlMapSt=L;draw()}}
   if(h){const L=h._loc?null:locAt(ux,uy);tip.innerHTML=h._loc?tipCard(h.name,'',[['Profil',nb(h.st,3)]]):tipCard(h.name,h.info.loc,[...taskRows(h),L?['Profil her',nb(L.s,3)]:null],MAP.preds?.get(h.id));
     tip.style.display='block';const tw=tip.offsetWidth,th=tip.offsetHeight;tip.style.left=Math.min(px+14,MW-tw-6)+'px';tip.style.top=(py+16+th>MH?py-th-10:py+16)+'px'}else tip.style.display='none'});
 const up=e=>{const r=mc.getBoundingClientRect();
   if(zb){const b=zb;zb=null;setZ(false);if(e.type==='pointerup'&&Math.abs(b.x1-b.x0)>6&&Math.abs(b.y1-b.y0)>6){const A_=unrot(b.x0,b.y0),B_=unrot(b.x1,b.y1),x0=iMX(Math.min(A_[0],B_[0])),x1=iMX(Math.max(A_[0],B_[0])),y0=iMY(Math.max(A_[1],B_[1])),y1=iMY(Math.min(A_[1],B_[1]));mv={cx:(x0+x1)/2,cy:(y0+y1)/2,s:Math.min(MW/(x1-x0),MH/(y1-y0)),r:mv.r||0}}mdraw();return}
   if(down&&e.type==='pointerup'&&mp.size===1&&Math.hypot(e.clientX-down.x,e.clientY-down.y)<5&&onNorth(e.clientX-r.left,e.clientY-r.top)){if(mv)mv.r=0;mdraw()}
   else if(down&&e.type==='pointerup'&&mp.size===1&&Math.hypot(e.clientX-down.x,e.clientY-down.y)<5&&MAP){const h=mhit(...unrot(e.clientX-r.left,e.clientY-r.top));pipNoFocus=true;select(h,(e.ctrlKey||e.metaKey)&&!(h&&h._loc));pipNoFocus=false}
   down=null;mp.delete(e.pointerId);if(mp.size<2)pin=null;if(!mp.size)mc.classList.remove('drag')};
 mc.addEventListener('pointerup',up);mc.addEventListener('pointercancel',up);
 mc.addEventListener('pointerleave',()=>{if(tlMapSt){tlMapSt=null;draw()}if(mHover){mHover=null;mdraw()}tip.style.display='none'});
 mc.addEventListener('dblclick',()=>{if(pipActive())pipFocus('btn');else mfit();mdraw()});}
