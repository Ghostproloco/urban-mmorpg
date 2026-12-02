// Device detection. "touch" = phone/tablet (coarse pointer); everything else is treated as a desktop.
export function isTouchDevice(): boolean {
  try {
    if (matchMedia("(pointer: coarse)").matches) return true;
    if (matchMedia("(pointer: fine)").matches) return false;
  } catch { /* old browser */ }
  return "ontouchstart" in window || navigator.maxTouchPoints > 0;
}

export const isIOS = (): boolean =>
  /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

export const isStandalone = (): boolean => {
  try { return matchMedia("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone === true; }
  catch { return false; }
};

/** Adds classes on <body> that the stylesheet uses: touch | desktop, ios, standalone. */
export function tagDevice() {
  const c = document.body.classList;
  const touch = isTouchDevice();
  c.toggle("touch", touch);
  c.toggle("desktop", !touch);
  c.toggle("ios", isIOS());
  c.toggle("standalone", isStandalone());
}
