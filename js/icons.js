// Minimal line-art icons. Kept as stroke-based SVG so CSS can recolor them
// per sport via `stroke`. Add a new sport by adding a key here.
const ICONS = {
  tennis: `<svg viewBox="0 0 24 24" fill="none" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M4.5 7.5c3 1 3 12.5-1.5 15M19.5 7.5c-3 1-3 12.5 1.5 15"/></svg>`,
  basketball: `<svg viewBox="0 0 24 24" fill="none" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.8 2.6 2.8 15.4 0 18M12 3c-2.8 2.6-2.8 15.4 0 18M5 5.5c3 3 3 10 0 13M19 5.5c-3 3-3 10 0 13"/></svg>`,
  pickleball: `<svg viewBox="0 0 24 24" fill="none" stroke-width="1.8" stroke-linecap="round"><rect x="6" y="2.5" width="10" height="13" rx="5"/><circle cx="8" cy="7" r=".6" fill="currentColor" stroke="none"/><circle cx="11" cy="6" r=".6" fill="currentColor" stroke="none"/><circle cx="14" cy="7.5" r=".6" fill="currentColor" stroke="none"/><circle cx="9" cy="10" r=".6" fill="currentColor" stroke="none"/><circle cx="13" cy="10.5" r=".6" fill="currentColor" stroke="none"/><path d="M11 15.5v6M8.5 21.5h5"/></svg>`,
  swimming: `<svg viewBox="0 0 24 24" fill="none" stroke-width="1.8" stroke-linecap="round"><path d="M3 17c1.5 1.4 3 1.4 4.5 0s3-1.4 4.5 0 3 1.4 4.5 0 3-1.4 4.5 0"/><path d="M3 12c1.5 1.4 3 1.4 4.5 0s3-1.4 4.5 0 3 1.4 4.5 0 3-1.4 4.5 0"/><circle cx="17" cy="5" r="1.6"/><path d="M6 9.5l5.5-2 1 2.2 3.5 1"/></svg>`,
  dodgebee: `<svg viewBox="0 0 24 24" fill="none" stroke-width="1.8" stroke-linecap="round"><ellipse cx="12" cy="12" rx="9" ry="5.5"/><path d="M3 12c2 2.2 5.2 3.4 9 3.4s7-1.2 9-3.4"/></svg>`,
  circle: `<svg viewBox="0 0 24 24" fill="none" stroke-width="1.8"><circle cx="12" cy="12" r="9"/></svg>`,
};

const NAV_ICONS = {
  home: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 11.5 12 4l8 7.5"/><path d="M6 10v9h12v-9"/></svg>`,
  add: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>`,
  manage: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6h16M4 12h16M4 18h16"/><circle cx="8" cy="6" r="1.6" fill="currentColor" stroke="none"/><circle cx="16" cy="12" r="1.6" fill="currentColor" stroke="none"/><circle cx="9" cy="18" r="1.6" fill="currentColor" stroke="none"/></svg>`,
  report: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 19V10M12 19V5M19 19v-7"/></svg>`,
};

function iconSvg(key){ return ICONS[key] || ICONS.circle; }
