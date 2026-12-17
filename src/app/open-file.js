async function openFile(file){
  const msg=$('#msg');msg.textContent='Leser '+file.name+' …';
  try{const buf=new Uint8Array(await file.arrayBuffer());let txt;
    if(buf[0]===0x1f&&buf[1]===0x8b){txt=await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).text()}
    else txt=new TextDecoder().decode(buf);
    if(/^\s*</.test(txt)){openArchive(tpParse(txt),file.name);return}
    if(/^\s*\{/.test(txt)&&/"planviewer-oppsett"/.test(txt.slice(0,200))){setupApply(JSON.parse(txt),file.name);return}
    if(/^\s*\{/.test(txt)&&/"planviewer-filtre"/.test(txt.slice(0,200))){ufImport(JSON.parse(txt),file.name);return}
    if(/^\s*\{/.test(txt)&&/"planviewer-rapporter"/.test(txt.slice(0,200))){repImport(JSON.parse(txt),file.name);return}
    setDemo(false);TP=null;MAP=null;lsel.hidden=true;fsel.hidden=true;$('#fedit').hidden=true;mbar.hidden=true;
    const p=/^\s*[{[]/.test(txt)?JSON.parse(txt):parseCSV(txt);
    load(p,file.name);msg.textContent=`Lastet ${P.activities.length} aktiviteter, ${P.sections.length} seksjoner`}
  catch(err){msg.textContent='Kunne ikke lese filen: '+err.message;console.error(err)}}
let hintOff=false;
function placeHint(){const h=$('#ohint'),b=$('label.btn.file');const show=false;h.hidden=!show;b.classList.toggle('pulse',show);if(!show)return;
  const r=b.getBoundingClientRect(),w=h.offsetWidth;const left=Math.max(8,Math.min(innerWidth-w-8,r.left+r.width/2-w+40));h.style.left=left+'px';h.style.top=(r.bottom+14)+'px';h.style.setProperty('--ax',Math.max(12,left+w-(r.left+r.width/2)-13)+"px")}
$('#ohint .x').onclick=()=>{hintOff=true;placeHint()};addEventListener('resize',placeHint);
let demoX=false;$('#demox').onclick=()=>{demoX=true;$('#demo').hidden=true};
function setDemo(on){DEMO=on;$('#demo').hidden=!on||demoX;$('#demotag').hidden=!on;placeHint()}
$('#demoopen').onclick=()=>$('#f').click();
// choices that start fresh every time a plan is opened, so nobody forgets the feature is there (Magnus); kept while the plan is open
function resetOnOpen(){const pr=(id,on)=>{const b=$(id);if(b){b.setAttribute('aria-pressed',on);b.classList.toggle('on',on)}};
  // masseprofil: konstruksjoner, sideveger and terrain on, layers above traubunn off, «Komplett»
  ppKon=true;store.set('dv-ppk','1');ppSv=true;store.set('dv-ppsv','1');ppTerrOn=true;store.set('dv-ppterr','1');ppOver=false;store.set('dv-ppov','0');
  ppTm=false;store.set('dv-pptm','0');if(ppPlay){clearInterval(ppPlay);ppPlay=null}PPM=null;
  // kartpanel: not frozen, not following time
  pipFreeze=false;store.set('dv-pipfrz','0');pr('#pipfrz',false);pipLive=false;store.set('dv-piplive','0');pr('#piplive',false);$('#piprad').hidden=true;
  // labels as in the file, names on the map, report list shown
  $('#tlab').value='file';opts.lab='file';store.set('dv-lab','file');mNames=true;store.set('dv-mnames','1');pr('#mnames',true);
  rmTool='';tSel=null;rpNavOff=false;store.set('dv-rpnav','1');$('#rep').classList.remove('navoff');$('#rpnavo').hidden=true}
function openArchive(A,file){resetOnOpen();setDemo(A.app==='fiktiv eksempelplan');
      TP={A,file};const L=tpLayouts(A);
      if(!L.list.length&&!L.locs.length)throw new Error('Fant verken location layouts eller locations i filen');
      const opt=l=>`<option value="${esc(l.id)}">${esc(l.name)}</option>`;lsel.innerHTML=(L.list.length?`<optgroup label="Location layouts">${L.list.map(opt).join('')}</optgroup>`:'')+(L.locs.length?`<optgroup label="Locations">${L.locs.map(opt).join('')}</optgroup>`:'');
      const all=[...L.list,...L.locs];lsel.value=(all.find(l=>l.id===L.active||l.id==='loc:'+L.active)||L.list[0]||L.locs.find(l=>l.root)||all[0]).id;lsel.hidden=false;
      const F=tpFilters(A);TP.F=F;fillFilters();TP.fl={tl:F.active,gantt:F.gantt,rep:''};fsel.value=mode==='gantt'?F.gantt:mode==='rep'?'':F.active;fsel.hidden=false;$('#fedit').hidden=false;
      if(mode==='map')setMode('map');showLayout(lsel.value);
      // a newly opened plan always starts with the whole plan in view, with no half-finished drag or zoom box
      ptrs.clear();pinch=null;downAt=null;zb=null;cv.classList.remove('drag');view={...ext};draw()}
