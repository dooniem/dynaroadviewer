/* ---------- theme (auto/light/dark) and colour-blind help, both remembered (look, not hiding anything) ---------- */
function redrawAll(){try{draw()}catch{}try{if(mode==='gantt')gdraw();if(mode==='map')mdraw();if(mode==='rep')repDraw()}catch{}}
function applyLook(){const de=document.documentElement,th=store.get('dv-theme')||'auto',cv=store.get('dv-cvd')||'';
  if(th==='auto')de.removeAttribute('data-theme');else de.setAttribute('data-theme',th);if(cv)de.setAttribute('data-cvd',cv);else de.removeAttribute('data-cvd')}
// theme + colour-blind help (Vis → Utseende)
{applyLook();const th=$('#ttheme'),cv=$('#tcvd');th.value=store.get('dv-theme')||'auto';cv.value=store.get('dv-cvd')||'';
 th.onchange=()=>{store.set('dv-theme',th.value);applyLook();requestAnimationFrame(redrawAll)};cv.onchange=()=>{store.set('dv-cvd',cv.value);applyLook()};
 matchMedia('(prefers-color-scheme: dark)').addEventListener('change',()=>requestAnimationFrame(redrawAll))}
