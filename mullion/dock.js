// Apron's dock asks this for everything; the desktop (desk.js) answers.
window.__TAURI__ = {
  core: { invoke: async (cmd, args = {}) => window.parent.Desk.dock[cmd]?.(args) ?? null },
  event: { listen: async (event, fn) => window.parent.Desk.onDock(event, fn) },
};
