/* ---------- app shell: tab switching (setMode), tab/menu keyboard, help popover, global shortcuts ---------- */
function pdfOff(off,why){const b=$('#pdf');b.hidden=false;b.disabled=!!off;b.title=off?why:'Lag PDF av det du ser'}
function visOff(why){const b=$('#vbtn');b.hidden=false;b.disabled=!!why;b.title=why||'Hva som vises i diagrammet'}
function setMode(m){mode=m;const map=m==='map',gan=m==='gantt',rep=m==='rep';if(TP&&TP.fl)fsel.value=gan?TP.fl.gantt:rep?(TP.fl.rep||''):TP.fl.tl;
  $('#tabTL').setAttribute('aria-selected',m==='tl');$('#tabGantt').setAttribute('aria-selected',gan);$('#tabMap').setAttribute('aria-selected',map);$('#tabRep').setAttribute('aria-selected',rep);
  $('#rep').hidden=!rep;$('#q').disabled=rep;$('#q').title=rep?'Søk finnes ikke i Rapport':'';$('#fit').disabled=rep;$('#views').hidden=rep||gan||mode==='map';$('#zbox').disabled=rep||gan;$('#zbox').title=rep||gan?'Zoom til rute finnes bare i Time-location og Kart':'Zoom til rute: dra et rektangel som skal fylle skjermen (eller Shift + dra)';$('#fit').title=rep?'Ikke i Rapport':'Vis alt (dobbeltklikk i diagrammet)';
  if(rep){cv.hidden=true;mc.hidden=true;gc.hidden=true;mbar.hidden=true;wrap.classList.remove('pip');$('#pipgrip').hidden=true;$('#pipbar').hidden=true;$('#tpip').hidden=true;
    $('#layout').hidden=!TP;$('#layout').disabled=true;$('#layout').title='Layout gjelder bare Time-location';visOff('Vis-valgene gjelder Time-location og Gantt');pdfOff(!TP,'Åpne en plan først');$('#gcols').hidden=true;document.querySelectorAll('footer .lg').forEach(e=>e.hidden=true);tip.style.display='none';
    $('#msg').textContent=TP?'Klikk på et område for å se materialene · Kopier tabell gir data klare for Excel':'Åpne en plan for å se rapporter.';repDraw(true);return}
  const pip=pipActive();useView(map?'map':pip?'pip':mvKind);wrap.classList.toggle('pip',pip);$('#pipgrip').hidden=!pip;$('#pipbar').hidden=!pip;$('#tpip').hidden=m!=='tl'||!TP;
  cv.hidden=m!=='tl';mc.hidden=!(map||pip);gc.hidden=!gan;mbar.hidden=!map||!TP;resize();
  $('#layout').hidden=!TP;$('#layout').disabled=m!=='tl';$('#layout').title=m==='tl'?'Location layout':'Layout gjelder bare Time-location';visOff(map?'Vis-valgene gjelder Time-location og Gantt':'');pdfOff(map,'PDF finnes ikke for Kart ennå. Bruk Time-location med kartpanel.');$('#gcols').hidden=!gan;
  $('#tnames').hidden=gan;$('#tlab').closest('label').hidden=gan;
  document.querySelectorAll('footer .lg').forEach(e=>e.hidden=map);
  tip.style.display='none';
  if(gan){$('#msg').textContent='Hjul i diagrammet: zoom tid · Shift+hjul: rull i tid · Hjul i tabellen: rull · Dra i tabellen: marker celler (Ctrl+C kopierer) · Dra i diagrammet: panorer · Klikk på trekanten: lukk/åpne gruppe · Klikk på kolonnetittel: sorter · Høyreklikk: kopier';gdraw();return}
  if(map){if(!TP){$('#msg').textContent='Åpne en .drproj-, .tpp- eller .xml-fil for å se kartet.';mctx.setTransform(dpr,0,0,dpr,0,0);mctx.fillStyle=css('--bg');mctx.fillRect(0,0,MW,MH);return}
    $('#msg').textContent='Hjul: zoom · Ctrl+hjul: roter · Dra: panorer · Shift+dra: zoom til rute · Klikk: egenskaper · Klikk på kompasset: nord opp';mdraw()}
  else{$('#msg').textContent='Hjul: zoom · Shift+hjul: zoom tid · Alt+hjul: zoom profil · Dra: panorer · Shift+dra: zoom til rute · Høyreklikk: speilvend location';draw()}}
$('#tabTL').onclick=()=>setMode('tl');$('#tabGantt').onclick=()=>setMode('gantt');$('#tabMap').onclick=()=>setMode('map');$('#tabRep').onclick=()=>setMode('rep');
// Faner: én tabulatorstopp, piltaster bytter fane
{const tabs=[...document.querySelectorAll('#tabs [role=tab]')];const sync=()=>tabs.forEach(t=>t.tabIndex=t.getAttribute('aria-selected')==='true'?0:-1);sync();
 new MutationObserver(sync).observe($('#tabs'),{subtree:true,attributes:true,attributeFilter:['aria-selected']});
 $('#tabs').addEventListener('keydown',e=>{const i=tabs.indexOf(document.activeElement);if(i<0)return;let j=null;
  if(e.key==='ArrowRight')j=(i+1)%tabs.length;else if(e.key==='ArrowLeft')j=(i+tabs.length-1)%tabs.length;else if(e.key==='Home')j=0;else if(e.key==='End')j=tabs.length-1;
  if(j==null)return;e.preventDefault();tabs[j].click();tabs[j].focus()})}
// Menyer: piltaster, Home/End, Esc tilbake til knappen
function menuKeys(menu,items){menu.addEventListener('keydown',e=>{const it=items().filter(b=>!b.hidden&&!b.disabled&&b.offsetParent);if(!it.length)return;const i=it.indexOf(document.activeElement.closest('.mi')||document.activeElement);let j=null;
  if(e.key==='ArrowDown')j=i<0?0:(i+1)%it.length;else if(e.key==='ArrowUp')j=i<0?it.length-1:(i+it.length-1)%it.length;else if(e.key==='Home')j=0;else if(e.key==='End')j=it.length-1;
  if(j==null)return;if(document.activeElement.tagName==='SELECT'&&(e.key==='ArrowDown'||e.key==='ArrowUp'))return;e.preventDefault();const t=it[j];(t.matches('label')?t.querySelector('select'):t).focus()})}
const miItems=m=>()=>[...m.querySelectorAll('.mi')];
for(const [mid,bid] of [['#vmenu','#vbtn'],['#gcmenu','#gcols']]){const m=$(mid),b=$(bid);menuKeys(m,miItems(m));
 m.addEventListener('toggle',e=>{b.setAttribute('aria-expanded',e.newState==='open');if(e.newState==='open'&&m._kbd){const f=miItems(m)().find(x=>!x.hidden&&!x.disabled);f&&(f.matches('label')?f.querySelector('select'):f).focus()}m._kbd=false});
 b.addEventListener('keydown',e=>{if(e.key==='ArrowDown'||e.key==='Enter'||e.key===' '){m._kbd=true;if(e.key==='ArrowDown'){e.preventDefault();m.showPopover()}}})}
{const cm=$('#cmenu');menuKeys(cm,miItems(cm))}
// Hjelp-popover med snarveilista
{const h=$('#helpmenu'),b=$('#help');h.addEventListener('beforetoggle',e=>{if(e.newState!=='open')return;h.innerHTML=tipsHtml().replace('<p>Klikk på en aktivitet for å se egenskapene.</p>','<p><b>Mus og tastatur</b></p>')+'<div class="ptips" style="padding-top:0"><h3>Snarveier</h3><dl><dt><kbd>/</kbd></dt><dd>Søk</dd><dt><kbd>?</kbd></dt><dd>Denne hjelpen</dd><dt><kbd>←</kbd> <kbd>→</kbd></dt><dd>Bytt fane (når en fane har fokus)</dd><dt><kbd>↑</kbd> <kbd>↓</kbd></dt><dd>Gå i menyer</dd></dl></div>';
  const r=b.getBoundingClientRect();h.style.top=(r.bottom+6)+'px';h.style.right=Math.max(8,innerWidth-r.right)+'px';h.style.left='auto'});
 h.addEventListener('toggle',e=>b.setAttribute('aria-expanded',e.newState==='open'))}
// Ctrl/Cmd+F = the app's search field (where there is one; Rapport has none, so the browser's own find works there)
addEventListener('keydown',e=>{if(!(e.ctrlKey||e.metaKey)||e.altKey||e.shiftKey||e.key.toLowerCase()!=='f')return;const q_=$('#q');if(q_.disabled||q_.closest('[hidden]')||document.querySelector('dialog[open]'))return;e.preventDefault();q_.focus();q_.select()});
addEventListener('keydown',e=>{if(e.ctrlKey||e.metaKey||e.altKey)return;const t=e.target;if(t.closest&&t.closest('input,select,textarea,[contenteditable],dialog'))return;
 if(e.key==='/'&&!$('#q').disabled&&!$('#q').closest('[hidden]')){e.preventDefault();$('#q').focus()}
 else if(e.key==='?'){e.preventDefault();$('#helpmenu').togglePopover()}});
