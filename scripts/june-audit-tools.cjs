async function restore(p){await p.evaluate(()=>{for(const e of document.querySelectorAll('[data-june-font]')) {e.style.fontSize=e.dataset.juneOldSize;e.style.lineHeight=e.dataset.juneOldLine;delete e.dataset.juneFont;}})}
async function scale(p,factor){
 await p.evaluate(factor=>{
  // Remove only the web preview width cap; native screens use the full landscape width.
  for(const el of document.querySelectorAll('div'))if(getComputedStyle(el).maxWidth==='460px')el.style.maxWidth='none';
  const targets=[...document.querySelectorAll('div,span,input,textarea')].filter(e=>e.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})&&!e.closest('[aria-hidden="true"],[inert]')&&[...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim())&&!/ionicons|phosphor/i.test(getComputedStyle(e).fontFamily));
  const sizes=targets.map(e=>{const c=getComputedStyle(e);return [e,parseFloat(c.fontSize),c.lineHeight]});
  for(const [e,size,line] of sizes){e.dataset.juneFont='1';e.dataset.juneOldSize=e.style.fontSize;e.dataset.juneOldLine=e.style.lineHeight;e.style.fontSize=size*factor+'px';if(line!=='normal')e.style.lineHeight=parseFloat(line)*factor+'px';}
 },factor);await p.waitForTimeout(300);
}

module.exports={restore,scale};
