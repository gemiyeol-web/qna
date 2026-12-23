
(()=>{
  const root=document.documentElement;
  function syncInsets(){
    const hosted=!!document.getElementById('z-v70-child-pad');
    root.classList.toggle('desk-insets',hosted);
    if(!hosted)return;
    const style=getComputedStyle(root);
    root.style.setProperty('--host-top',style.paddingTop,'important');
    root.style.setProperty('--host-bottom',style.paddingBottom,'important');
  }
  // Only the host inset stylesheet can change the launcher offsets.
let insetFrame=0;
new MutationObserver(records=>{
 if(insetFrame||!records.some(r=>r.target.id==='z-v70-child-pad'||r.target.parentElement?.id==='z-v70-child-pad'||[...r.addedNodes,...r.removedNodes].some(el=>el.id==='z-v70-child-pad')))return;
 insetFrame=requestAnimationFrame(()=>{insetFrame=0;syncInsets()})
}).observe(document.head,{childList:true,subtree:true,characterData:true});
  window.addEventListener('resize',syncInsets);
  window.addEventListener('load',syncInsets);
  syncInsets();
})();
