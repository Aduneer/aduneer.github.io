// Runs in each app's page before its own scripts: what those pages need to live inside a web page.
"use strict";
{
  const desk = window.parent.Desk;
  // The apps switch off the browser's own keys, as a desktop app should. This is a browser: keep them.
  addEventListener("keydown", e => {
    const k = e.key.toLowerCase();
    if (desk.key(e)) return;
    if (["f5", "f7", "f12"].includes(k) || ((e.ctrlKey || e.metaKey) && ["r", "f", "g", "p", "u", "j", "i", "+", "-", "=", "0"].includes(k)) || (e.altKey && k.startsWith("arrow"))) e.stopImmediatePropagation();
  }, true);
  addEventListener("wheel", e => { if (e.ctrlKey) e.stopImmediatePropagation(); }, true);
  addEventListener("pointerdown", e => desk.touched(window.frameElement, e), true);
}
