/* ---------- saved views («utsnitt») in Time-location: per project, per layout (Magnus: hard to get back to a zoom that isn't «vis alt») ---------- */
const vwGet=()=>{try{const a=JSON.parse(pget('views')||'[]');return Array.isArray(a)?a:[]}catch{return []}};
const vwPut=a=>pset('views',JSON.stringify(a));
function vwName(v){const MN=['jan','feb','mar','apr','mai','jun','jul','aug','sep','okt','nov','des'],d=t=>MN[new Date(t).getUTCMonth()]+' '+new Date(t).getUTCFullYear();const a=d(v.t0),b=d(v.t1);return a===b?a:a+' – '+b}
function vwGo(o){if(!TP)return;if(o.lay!==lsel.value&&[...lsel.options].some(x=>x.value===o.lay)){lsel.value=o.lay;showLayout(o.lay)}view={...o.v};draw();$('#viewsm').hidePopover()}
function vwRender(){const m=$('#viewsm'),A=vwGet(),cur=A.filter(o=>o.lay===lsel.value),oth=A.filter(o=>o.lay!==lsel.value),lname=id=>[...lsel.options].find(x=>x.value===id)?.textContent||'annen layout';
  const row=o=>`<li><button type="button" class="vo" data-id="${esc(o.id)}"><span class="fn">${esc(o.name)}</span><span class="fp">${esc(vwName(o.v))}${o.lay!==lsel.value?' · '+esc(lname(o.lay)):''}</span></button><button type="button" class="vx" data-x="${esc(o.id)}" aria-label="Slett ${esc(o.name)}" title="Slett utsnittet"><svg class="ic" viewBox="0 0 20 20" aria-hidden="true"><path d="m5 5 10 10M15 5 5 15"/></svg></button></li>`;
  m.innerHTML=`<div class="rh"><b>Lagrede utsnitt</b><span>Zoom og panorering i Time-location, lagret for dette prosjektet.</span></div>`+
    (cur.length?`<ul>${cur.map(row).join('')}</ul>`:'<p class="pe">Ingen lagrede utsnitt i denne layouten ennå.</p>')+(oth.length?`<div class="vh">Andre layouter</div><ul>${oth.map(row).join('')}</ul>`:'')+
    `<form class="vs"><input id="vname" aria-label="Navn på utsnittet" placeholder="${esc(vwName(view))}" maxlength="60"><button class="btn primary" type="submit">Lagre utsnittet</button></form>`;
  m.querySelector('form').onsubmit=e=>{e.preventDefault();const n=$('#vname').value.trim()||vwName(view),a=vwGet();a.push({id:Date.now().toString(36)+Math.random().toString(36).slice(2,5),name:n,lay:lsel.value,v:{x0:view.x0,x1:view.x1,t0:view.t0,t1:view.t1},t:Date.now()});vwPut(a);vwRender();$('#msg').textContent=`Lagret utsnittet «${n}»`};
  m.onclick=e=>{const x=e.target.closest('[data-x]'),o=e.target.closest('[data-id]');
    if(x){if(!x.classList.contains('armed')){m.querySelectorAll('.vx.armed').forEach(b=>{b.classList.remove('armed');b.innerHTML=b.dataset.ic});x.dataset.ic=x.innerHTML;x.classList.add('armed');x.textContent='Slett?';x.title='Klikk igjen for å slette';return}
      vwPut(vwGet().filter(v=>v.id!==x.dataset.x));vwRender();return}
    if(o){const it=vwGet().find(v=>v.id===o.dataset.id);if(it)vwGo(it)}}}
$('#views').onclick=()=>{const m=$('#viewsm'),b=$('#views');if(m.matches(':popover-open')){m.hidePopover();return}if(!TP||!view)return;vwRender();m.showPopover();const r=b.getBoundingClientRect();m.style.top=(r.bottom+6)+'px';m.style.left=Math.max(8,Math.min(r.left,innerWidth-m.offsetWidth-8))+'px';$('#vname').focus()};

// «Oppsett» in the app bar: the visible home of Lagre/Hent oppsett (the buttons also stay under Speilvending)
$('#setbtn').onclick=()=>{const m=$('#setm'),b=$('#setbtn');if(m.matches(':popover-open')){m.hidePopover();return}m.showPopover();const r=b.getBoundingClientRect();m.style.top=(r.bottom+6)+'px';m.style.left=Math.max(8,Math.min(r.left,innerWidth-m.offsetWidth-8))+'px';$('#setsave').disabled=!TP;$('#setsave').title=TP?'':'Åpne en plan først'};
$('#setsave').onclick=()=>{$('#setm').hidePopover();$('#osave').click()};$('#setload').onclick=()=>{$('#setm').hidePopover();$('#oload').click()};
