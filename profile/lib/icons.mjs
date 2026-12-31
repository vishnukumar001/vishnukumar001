/**
 * Icon loader: uses authentic brand SVGs from `simple-icons` (CC0) where available,
 * and clean, consistent custom geometric symbols for concepts without an official logo.
 */

import * as simpleIcons from 'simple-icons';

const CUSTOM_ICONS = {
  // Java cup + steam (consistent minimalist line/fill glyph, 24x24 viewBox)
  java: `<g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
    <path d="M5 10h11v4.5a4.5 4.5 0 0 1-4.5 4.5h-2A4.5 4.5 0 0 1 5 14.5V10z"/>
    <path d="M16 11h1.8a2.2 2.2 0 0 1 0 4.4H16"/>
    <path d="M4 21h13"/>
    <path d="M8.5 7c0-1.4 1.2-1.8 1.2-3.2"/>
    <path d="M12.5 7c0-1.4 1.2-1.8 1.2-3.2"/>
  </g>`,

  // LinkedIn clean vector mark (24x24)
  linkedin: `<path fill="currentColor" d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 1 1 0-4.125 2.062 2.062 0 0 1 0 4.125zM7.119 20.452H3.555V9h3.564v11.452z"/>`,

  // Cybersecurity shield + lock
  shield: `<g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
    <path d="M12 2.5L4.5 5.6v5.9c0 4.9 3.2 9 7.5 10 4.3-1 7.5-5.1 7.5-10V5.6L12 2.5z"/>
    <rect x="9.5" y="11" width="5" height="4" rx="1" fill="currentColor" fill-opacity="0.18"/>
    <path d="M10.5 11V9.5a1.5 1.5 0 0 1 3 0V11"/>
  </g>`,

  // Penetration testing crosshair
  target: `<g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
    <circle cx="12" cy="12" r="7.5"/>
    <circle cx="12" cy="12" r="3"/>
    <path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>
  </g>`,

  // Intrusion detection radar
  radar: `<g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
    <circle cx="12" cy="12" r="8.5" stroke-opacity="0.55"/>
    <circle cx="12" cy="12" r="4.5"/>
    <path d="M12 12l5.8-5.8"/>
    <circle cx="16.5" cy="7.5" r="1.3" fill="currentColor" stroke="none"/>
  </g>`,

  // AI Agent neural node cluster
  agent: `<g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
    <rect x="8.5" y="8.5" width="7" height="7" rx="1.5" fill="currentColor" fill-opacity="0.18"/>
    <circle cx="5" cy="6" r="1.6"/>
    <circle cx="19" cy="6" r="1.6"/>
    <circle cx="5" cy="18" r="1.6"/>
    <circle cx="19" cy="18" r="1.6"/>
    <path d="M6.4 7.1L8.8 9.2M17.6 7.1L15.2 9.2M6.4 16.9L8.8 14.8M17.6 16.9L15.2 14.8"/>
  </g>`,

  // API Integration brackets + connector
  api: `<g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
    <path d="M7 6L3.5 12 7 18"/>
    <path d="M17 6l3.5 6L17 18"/>
    <circle cx="10" cy="12" r="1.5" fill="currentColor" stroke="none"/>
    <circle cx="14" cy="12" r="1.5" fill="currentColor" stroke="none"/>
    <path d="M11.5 12h1"/>
  </g>`,

  // Project icons (24x24)
  terminal: `<g fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
    <rect x="3" y="4.5" width="18" height="15" rx="2.5"/>
    <path d="M7 9.5l3 2.5-3 2.5M12.5 14.5h4.5"/>
  </g>`,
  chain: `<g fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
    <path d="M10 13a4.5 4.5 0 0 0 6.4.4l2.4-2.4a4.5 4.5 0 0 0-6.4-6.4L11 6"/>
    <path d="M14 11a4.5 4.5 0 0 0-6.4-.4L5.2 13a4.5 4.5 0 0 0 6.4 6.4L13 18"/>
  </g>`,
  grid: `<g fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
    <rect x="4" y="4" width="6.5" height="6.5" rx="1.4"/>
    <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.4"/>
    <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.4"/>
    <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.4" fill="currentColor" fill-opacity="0.25"/>
  </g>`,
  star: `<path fill="currentColor" d="M12 2.5l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.3 6.2 20.4l1.1-6.5-4.7-4.6 6.5-.9L12 2.5z"/>`,
  fork: `<g fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
    <circle cx="6" cy="6" r="2.2"/>
    <circle cx="18" cy="6" r="2.2"/>
    <circle cx="12" cy="18" r="2.2"/>
    <path d="M6 8.2v2.3a3 3 0 0 0 3 3h6a3 3 0 0 0 3-3V8.2M12 13.5v2.3"/>
  </g>`,
  arrowUpRight: `<g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <path d="M7 17L17 7M9 7h8v8"/>
  </g>`,
  lock: `<g fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
    <rect x="5" y="10.5" width="14" height="10" rx="2.2" fill="currentColor" fill-opacity="0.16"/>
    <path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/>
  </g>`,
  gamepad: `<g fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
    <rect x="2.5" y="7" width="19" height="11" rx="4.5"/>
    <path d="M7 12.5h4M9 10.5v4"/>
    <circle cx="15.5" cy="11.2" r="1" fill="currentColor" stroke="none"/>
    <circle cx="17.8" cy="13.6" r="1" fill="currentColor" stroke="none"/>
  </g>`,
};

/**
 * Returns SVG inner markup rendered inside a 24×24 coordinate space using `color`.
 */
export function renderIcon(iconRef, { x = 0, y = 0, size = 24, color = 'currentColor' } = {}) {
  const scale = size / 24;
  let inner = '';
  if (iconRef?.startsWith('custom:')) {
    const key = iconRef.slice('custom:'.length);
    inner = CUSTOM_ICONS[key] || CUSTOM_ICONS.grid;
  } else if (iconRef && simpleIcons[iconRef]) {
    inner = `<path fill="${color}" d="${simpleIcons[iconRef].path}" />`;
  } else if (CUSTOM_ICONS[iconRef]) {
    inner = CUSTOM_ICONS[iconRef];
  } else {
    inner = CUSTOM_ICONS.grid;
  }

  return `<g transform="translate(${x}, ${y}) scale(${scale.toFixed(4)})" style="color:${color}">${inner}</g>`;
}
