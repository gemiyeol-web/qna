
function setCareRail(mini) {
  document.documentElement.classList.toggle('care-mini', mini);
  document.getElementById('careFold').setAttribute('aria-expanded', String(!mini));
}
let careMotionTimer;
function toggleCareRail() {
  const root=document.documentElement;
  root.classList.add('care-moving');
  clearTimeout(careMotionTimer);
  careMotionTimer=setTimeout(()=>root.classList.remove('care-moving'),300);
  void document.getElementById('careRail').offsetWidth;
  const mini = !document.documentElement.classList.contains('care-mini');
  setCareRail(mini);
  try { localStorage.setItem('care.rail.mini', mini ? '1' : '0'); } catch {}
}
function fitCareWorkspace() {
  const frame = window.frameElement;
  if (!frame) return;
  const bounds = frame.getBoundingClientRect();
  const scale = bounds.height / Math.max(innerHeight, 1);
  if (!scale) return;
  const host = frame.ownerDocument;
  const top = host.getElementById('top-header')?.getBoundingClientRect().bottom ?? bounds.top;
  const bottom = host.getElementById('zalnet-utility-footer')?.getBoundingClientRect().top ?? bounds.bottom;
  const style = document.documentElement.style;
  if(document.documentElement.classList.contains('desk-insets'))return;
  style.setProperty('--host-top', Math.min(90, Math.max(0, (top - bounds.top) / scale)) + 'px');
  style.setProperty('--host-bottom', Math.min(70, Math.max(0, (bounds.bottom - bottom) / scale)) + 'px');
}
let careMini = innerWidth < 1050;
try { careMini = innerWidth < 750 || (localStorage.getItem('care.rail.mini') ?? String(+careMini)) === '1'; } catch {}
setCareRail(careMini);
bindDeskTheme(document.querySelector('.care-themes'));
installDeskLens(document.getElementById('careRail'),'button[id^=tabBtn].active');
fitCareWorkspace();
window.addEventListener('resize', fitCareWorkspace);
window.addEventListener('load', fitCareWorkspace);
if (window.frameElement) new ResizeObserver(fitCareWorkspace).observe(window.frameElement);
