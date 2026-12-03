/** Safari's browser bars change the visible area without changing the physical screen. */
export function gameViewport() {
  const vv = window.visualViewport;
  return { width: Math.round(vv?.width ?? innerWidth), height: Math.round(vv?.height ?? innerHeight) };
}
export function trackViewport() {
  document.body.classList.add("urban");
  const update = () => {
    if (document.body.classList.contains('typing')) return;
    const { width, height } = gameViewport();
    document.documentElement.style.setProperty('--uc-vw', `${width}px`);
    document.documentElement.style.setProperty('--uc-vh', `${height}px`);
    document.body.classList.toggle('compact-viewport', height < 340);
  };
  update(); window.addEventListener('resize', update);
  window.visualViewport?.addEventListener('resize', update);
  window.addEventListener('orientationchange', update);
}
