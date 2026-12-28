// The pretend desktop: puts Mullion's real pages where Windows would, and answers them.
// Lintel and Fanlight have their own stand-ins (apps/*/host.js, copied from Mullion); Shutter's is
// in its page (apps/shutter/mock.js); Apron's dock is answered here.
"use strict";
const $ = id => document.getElementById(id);
const page = matchMedia("(max-height: 520px)");   // too short for a desktop
const phone = matchMedia("(max-width: 820px) and (min-height: 521px)");
const url = path => new URL(path, document.baseURI).href;
const shutter = $("shutter"), shutterFrame = shutter.querySelector("iframe");

let sayTimer = 0;
function say(text) {
  $("say").textContent = text;
  $("say").classList.add("on");
  clearTimeout(sayTimer);
  sayTimer = setTimeout(() => $("say").classList.remove("on"), 4200);
}

// ---- Windows: in front, away and back, dragged about ----
let front = "shutter", top_ = 10;
const isAway = id => $(id).classList.contains("away");
function raise(id) {
  front = id;
  if (id) $(id).style.zIndex = ++top_;
  if (top_ > 38) for (const [i, w] of [...document.querySelectorAll(".win")].sort((a, b) => a.style.zIndex - b.style.zIndex).entries()) { top_ = 10 + i; w.style.zIndex = top_; }
  drawDock();
  window.LintelHost?.emit("front", id ? { hwnd: 4242, pid: 812, exe: id, name: { shutter: "Shutter", note: "Notes" }[id], desktop: false } : { hwnd: 1, pid: 4, exe: "explorer", name: "Desktop", desktop: true });
}
function show(id) { $(id).classList.remove("away"); raise(id); }
function putAway(id) {
  $(id).classList.add("away");
  raise(["shutter", "note"].find(w => !isAway(w)) ?? null);
}
function drag(el, handle, e) {
  if (page.matches || phone.matches || e.button) return;
  // Screen positions, since the pointer may be in a page inside this one.
  const x0 = e.screenX, y0 = e.screenY, left = el.offsetLeft, top = el.offsetTop;
  handle.setPointerCapture(e.pointerId);
  const move = m => {
    el.style.left = `${Math.min(innerWidth - 120, Math.max(120 - el.offsetWidth, left + m.screenX - x0))}px`;
    el.style.top = `${Math.min(innerHeight - 110, Math.max(34, top + m.screenY - y0))}px`;
    el.style.right = "auto";
  };
  handle.addEventListener("pointermove", move);
  handle.addEventListener("lostpointercapture", () => handle.removeEventListener("pointermove", move), { once: true });
}
$("note").addEventListener("pointerdown", () => raise("note"));
document.querySelector(".caption").addEventListener("pointerdown", e => drag($("note"), e.currentTarget, e));

// ---- Shutter, and the nags it closes ----
// Three of its nags are on the desktop too, saying what they say in its windows.
const LOUD = ["finish-setup", "explorer-offers", "tips"];
const days = {}, back = {};
let nags = [];
function toast(id) {
  if (page.matches || $(`toast-${id}`) || !nags.find(n => n.id === id)?.open) return;
  const card = shutterFrame.contentDocument.querySelector(`[data-id="${id}"] .card`);
  const t = document.createElement("div");
  t.className = "toast out";
  t.id = `toast-${id}`;
  t.append(Object.assign(document.createElement("small"), { textContent: days[id] ? `${days[id]} days later` : "Now" }),
    Object.assign(document.createElement("b"), { textContent: card.querySelector("b").textContent }), document.createElement("div"));
  for (const b of card.querySelectorAll("i")) t.lastChild.append(Object.assign(document.createElement("button"), { textContent: b.textContent }));
  t.lastChild.addEventListener("click", e => {
    if (!e.target.closest("button")) return;
    days[id] = (days[id] ?? 0) + 3;
    drop(id);
    back[id] = setTimeout(toast, 1900, id);
  });
  $("toasts").prepend(t);
  void t.offsetWidth;
  t.classList.remove("out");
}
function drop(id) {
  clearTimeout(back[id]);
  const t = $(`toast-${id}`);
  if (!t) return;
  t.removeAttribute("id");
  t.inert = true;
  t.style.marginTop = `${-t.offsetHeight - 10}px`;
  t.classList.add("out");
  setTimeout(() => t.remove(), 340);
}
let quiet = false;
function heard(now) {
  nags = now;
  LOUD.forEach((id, i) => {
    if (!nags.find(n => n.id === id)?.open) { drop(id); delete days[id]; }
    else if (!$(`toast-${id}`) && !days[id]) { clearTimeout(back[id]); back[id] = setTimeout(toast, 500 + i * 450, id); }
  });
  if (quiet === nags.every(n => !n.open)) return;
  quiet = !quiet;
  document.body.classList.toggle("quiet", quiet);
  if (quiet && phone.matches) setTimeout(() => quiet && say("Hear that? Nothing."), 2600);
  // The glass of the bar and the dock shows the wallpaper: halfway through its fade.
  setTimeout(() => { window.LintelHost?.emit("backdrop", null); emitDock("settings", dockSettings); }, 1100);
}
shutterFrame.addEventListener("load", async () => {
  const w = shutterFrame.contentWindow, d = w.document;
  if (!w.__TAURI__) return;   // Firefox says "loaded" for the empty frame too
  const core = w.__TAURI__.core, invoke = core.invoke;
  core.invoke = async (cmd, args) => {
    const answer = await invoke(cmd, args);
    if (["close", "open", "restore"].includes(cmd)) heard((await invoke("hello")).nags);
    return answer;
  };
  w.__TAURI__.window.getCurrentWindow = () => ({
    minimize: () => putAway("shutter"),
    close: () => { putAway("shutter"); say("Shutter keeps watching with its window closed. It’s in the dock."); },
  });
  d.addEventListener("pointerdown", e => { if (e.target.closest("[data-tauri-drag-region]") && !e.target.closest("button")) drag(shutter, e.target, e); });
  fit();
  const { nags } = await invoke("hello");
  setTimeout(heard, 900, nags);
});
function fit() {
  const scene = shutterFrame.contentDocument?.getElementById("scene"), w = document.documentElement.clientWidth;
  shutter.style.removeProperty("--h");
  shutter.style.removeProperty("--w");
  shutterFrame.style.height = "";
  if (!scene) return;
  const narrow = phone.matches && w < 600;
  scene.classList.toggle("narrow", narrow);
  if (page.matches) shutterFrame.style.height = `${720 * w / 920}px`;
  if (phone.matches) {
    // As wide as fits between the strip and the dock.
    const [sw, sh] = narrow ? [480, 640] : [920, 720], z = Math.min((w - 20) / sw, (innerHeight - 54 - 70 - 12) / sh);
    scene.style.setProperty("--z", z);
    shutter.style.setProperty("--w", `${sw * z}px`);
    shutter.style.setProperty("--h", `${sh * z}px`);
  }
}
addEventListener("resize", fit);

// ---- Apron's dock ----
const OTHERS = {
  bay: ["Bay", "Bay shows every open window at once. It isn’t in this demo."],
  sash: ["Sash", "Sash snaps windows into place from the keyboard. It isn’t in this demo."],
  mitre: ["Mitre", "Mitre gives your screen hot corners. It isn’t in this demo."],
  oriel: ["Oriel", "Oriel is a dashboard for your second screen. It isn’t in this demo."],
  lintel: ["Lintel", "Lintel is the bar along the top. Click anything on it."],
  apron: ["Apron", "Apron is this dock. You’re using it."],
};
const noteIcon = "data:image/svg+xml," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#f5c843"/><path d="M18 21h28M18 32h28M18 43h17" fill="none" stroke="#8a6a12" stroke-width="5" stroke-linecap="round"/></svg>`);
const dockSettings = { theme: "dark", palette: "oriel", glass: true, edge: "bottom", size: "medium", float: false, magnify: true };
const dockListeners = {};
const emitDock = (event, payload) => dockListeners[event]?.({ event, payload });
function dockItems() {
  const item = (key, name, icon, windows = []) => ({ key, name, icon, pinned: true, windows });
  const win = id => [{ hwnd: 1, pid: 1, title: "", front: front === id, minimized: isAway(id) }];
  return [item("shutter", "Shutter", url("apps/icons/shutter.svg"), win("shutter")), item("note", "Read me", noteIcon, win("note")),
    item("fanlight", "Fanlight", url("apps/icons/fanlight.svg")), ...Object.entries(OTHERS).filter(([key]) => !phone.matches || !["mitre", "lintel", "apron"].includes(key)).map(([key, [name]]) => item(key, name, url(`apps/icons/${key}.svg`)))];
}
const drawDock = () => emitDock("items", dockItems());

const canBlur = "filter" in CanvasRenderingContext2D.prototype;
window.Desk = {
  // The apps blur it for their glass. Safari can't, so it gets one blurred already.
  wall: () => url((quiet ? "night" : "wall") + (canBlur ? "" : "-soft") + ".webp"),
  dock: {
    hello: () => ({ settings: dockSettings, items: dockItems(), tray: [], lintel_tray: true, fanlight: true }),
    activate({ key }) {
      if (key === "fanlight") return void search();
      if (OTHERS[key]) return void say(OTHERS[key][1]);
      // The note stays, as it has the download on it. A phone has that at the top, and less room.
      if ((key !== "note" || phone.matches) && front === key && !isAway(key)) { putAway(key); return "minimize"; }
      show(key);
      return "focus";
    },
    open_grid: () => search("apps"),
    wallpaper() {
      const r = $("dock").getBoundingClientRect(), d = devicePixelRatio, screen = [0, 0, innerWidth, innerHeight].map(v => Math.round(v * d));
      return { key: Desk.wall(), color: "#402a55", position: "fill", monitor: screen, desktop: screen, bar: [r.left, r.top, r.width, r.height].map(v => Math.round(v * d)) };
    },
    wallpaper_image: () => Desk.wall(),
  },
  onDock(event, fn) { dockListeners[event] = fn; },

  // From the pages (frame.js): a key pressed, and a click in one of them.
  key(e) {
    if (page.matches || e.altKey) return false;
    const typing = e.target.closest?.("input, textarea");
    if ((e.key === "/" && !e.ctrlKey && !typing) || (e.key.toLowerCase() === "k" && (e.ctrlKey || e.metaKey))) {
      e.preventDefault();
      e.stopImmediatePropagation();
      if ($("win").classList.contains("on")) FanlightHost.hide(); else search();
      return true;
    }
    return false;
  },
  touched(frame) {
    if (frame !== $("panel")) window.FanlightHost?.hide();
    if (frame !== $("menu") && frame !== $("bar")) window.LintelHost?.hideMenu();
    if (frame === shutterFrame) { if (phone.matches && !isAway("note")) putAway("note"); raise("shutter"); }
  },

  // Something was opened from the search, or asked for in a menu.
  opened(key, how) {
    const [kind, ...rest] = key.split(":"), id = rest.join(":");
    if (id === "Mullion.Shutter") return show("shutter");
    if (id === "clipboard" || id === "settings") return;
    if (kind === "calc" || kind === "clip" || how === "copy") return say("On your PC, that’s copied now. Here, nothing leaves the page.");
    if (kind === "web") return say("On your PC, that opens in your browser. This one doesn’t go anywhere.");
    say("On your PC, that would open now. This one is only pretending.");
  },
  asked(what) { if (!what.startsWith("media")) say("On your PC, that would work. This one is only pretending."); },
};

function search(only = null) {
  window.LintelHost?.hideMenu();
  window.FanlightHost.show();
  window.FanlightHost.only(only);
}
document.addEventListener("keydown", e => Desk.key(e), true);
document.addEventListener("pointerdown", e => {
  if (!e.target.closest("#menu, #bar")) window.LintelHost?.hideMenu();
  if (e.target.id === "wall" || e.target.id === "night") raise(null);
});
$("search").addEventListener("click", () => search());
$("tries").addEventListener("pointerdown", e => e.stopPropagation());
$("tries").addEventListener("click", e => {
  const b = e.target.closest("button");
  if (!b) return;
  FanlightHost.only(null);
  FanlightHost.type(b.textContent);
  $("panel").contentWindow.focus();
});
new MutationObserver(() => document.body.classList.toggle("searching", $("win").classList.contains("on"))).observe($("win"), { attributes: true, attributeFilter: ["class"] });

// ---- Start ----
shutterFrame.src = "apps/shutter/index.html?mode=dark&mullion=1&v=2";
shutter.style.zIndex = 10;
const loaded = new Set();
const load = app => { if (!loaded.has(app)) document.body.append(Object.assign(document.createElement("script"), { src: `apps/${app}/host.js` })); loaded.add(app); };
function start() {
  fit();
  drawDock();
  // On its side a phone gets Shutter alone; upright, everything but Lintel's bar, which needs the width.
  if (page.matches) return;
  if (!loaded.size) {
    $("dock").src = "apps/apron/dock.html";
    if (phone.matches) $("note").classList.add("away");
  }
  load("fanlight");
  if (!phone.matches) load("lintel");
  new Image().src = "night.webp";
  if (nags.length) heard(nags);
}
page.addEventListener("change", start);
phone.addEventListener("change", start);
start();
