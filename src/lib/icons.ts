// 内联 SVG 图标。颜色用 currentColor。Icon.astro 和 src/ui/Icon.tsx 共用。
const solid = (d: string) => `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${d}</svg>`;
const line = (d: string, w = 2.2) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;

export const ICONS = {
  summary: solid('<path d="M12 3a9 9 0 1 0 9 9h-9z"/><path d="M14 2.2V10h7.8A9 9 0 0 0 14 2.2z" opacity=".55"/>'),
  task: line('<circle cx="12" cy="12" r="9"/><path d="M8 12l3 3 5-6"/>'),
  client: solid('<path d="M4 21V8l8-5 8 5v13h-5v-6H9v6z"/>'),
  project: solid('<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>'),
  resource: solid('<path d="M5 3h11l3 3v15H5z"/>'),
  growth: solid('<path d="M12 3l2.6 5.6 6.1.6-4.6 4.1 1.3 6L12 16.3 6.6 19.3l1.3-6L3.3 9.2l6.1-.6z"/>'),
  log: solid('<rect x="4" y="5" width="16" height="16" rx="3"/><rect x="7" y="2" width="2" height="5" rx="1"/><rect x="15" y="2" width="2" height="5" rx="1"/>'),
  more: solid('<circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/>'),
  play: solid('<path d="M8 5v14l11-7z"/>'),
  warn: solid('<path d="M12 2L1 21h22z"/><rect x="11" y="9" width="2" height="6" fill="var(--card)"/><rect x="11" y="16.5" width="2" height="2" fill="var(--card)"/>'),
  clock: solid('<circle cx="12" cy="12" r="10"/><path d="M12 7v5l3 2" stroke="var(--card)" stroke-width="2" fill="none" stroke-linecap="round"/>'),
  bell: solid('<path d="M12 2a7 7 0 0 0-7 7v4l-2 3v1h18v-1l-2-3V9a7 7 0 0 0-7-7zM9.5 19a2.5 2.5 0 0 0 5 0z"/>'),
  flag: solid('<rect x="4" y="3" width="2.4" height="18" rx="1.2"/><path d="M7.5 4h11.5l-2.8 4.5L19 13H7.5z"/>'),
  data: solid('<rect x="4" y="4" width="16" height="16" rx="3" opacity=".35"/><rect x="11" y="7" width="2" height="7"/><rect x="11" y="15.5" width="2" height="2"/>'),
  sparkle: solid('<path d="M12 2l2.2 6.3L20.5 10l-6.3 2.2L12 18.5l-2.2-6.3L3.5 10l6.3-1.7z"/>'),
  trend: line('<path d="M3 17l6-6 4 4 8-8"/><path d="M14 7h7v7"/>'),
  ring: line('<circle cx="12" cy="12" r="8"/>', 3),
  chevron: `<svg viewBox="0 0 8 13" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M1.5 1.5l5 5-5 5"/></svg>`,
  back: `<svg viewBox="0 0 10 16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 2L2 8l6 6"/></svg>`,
  search: line('<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>', 2.4),
  edit: line('<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>'),
  link: line('<path d="M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1"/><path d="M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1"/>'),
  pin: solid('<path d="M16 3l5 5-3 1-4 4 1 5-2 2-4-4-5 5-1-1 5-5-4-4 2-2 5 1 4-4z"/>'),
  bolt: solid('<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>'),
  sun: line('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>'),
  moon: solid('<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/>'),
  auto: line('<circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor"/>'),
};

export type IconName = keyof typeof ICONS;
