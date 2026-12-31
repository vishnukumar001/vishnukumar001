/**
 * Theme system and CSS variable stylesheet generator for GitHub-compatible SVGs.
 * Supports automatic GitHub light/dark mode via prefers-color-scheme, plus
 * optional forced theme override used by the local preview page.
 */

export const FONT_SANS =
  "-apple-system, BlinkMacSystemFont, 'Segoe UI', 'Noto Sans', Helvetica, Arial, sans-serif";
export const FONT_MONO =
  "ui-monospace, SFMono-Regular, 'SF Mono', Menlo, Consolas, 'Liberation Mono', monospace";

export function buildThemeVars(palette) {
  const vars = [
    `--bg: ${palette.bg};`,
    `--card: ${palette.card};`,
    `--card-alt: ${palette.cardAlt || palette.card};`,
    `--border: ${palette.border};`,
    `--text: ${palette.text};`,
    `--muted: ${palette.muted};`,
    `--subtle: ${palette.subtle || palette.muted};`,
    `--accent: ${palette.accent};`,
    `--accent-bright: ${palette.accentBright || palette.accent};`,
    `--accent-soft: ${palette.accentSoft || palette.accent};`,
    `--empty: ${palette.emptyCell};`,
    `--term-head: ${palette.terminalHeader || palette.bg};`,
    `--green: ${palette.green || '#3FB950'};`,
    `--amber: ${palette.amber || '#D29922'};`,
  ];
  palette.levels.forEach((c, i) => vars.push(`--lvl-${i}: ${c};`));
  palette.portraitShades.forEach((c, i) => vars.push(`--p-${i}: ${c};`));
  return vars.join('\n      ');
}

/**
 * Generates an inline <style> block for an SVG card.
 * Default root uses dark theme or light theme based on `defaultMode`.
 * GitHub automatically picks dark/light using prefers-color-scheme.
 */
export function buildSvgStyle(theme, extraCss = '', forceMode = null) {
  const lightVars = buildThemeVars(theme.light);
  const darkVars = buildThemeVars(theme.dark);

  let modeCss = '';
  if (forceMode === 'dark') {
    modeCss = `:root { ${darkVars} }`;
  } else if (forceMode === 'light') {
    modeCss = `:root { ${lightVars} }`;
  } else {
    modeCss = `
    :root {
      ${lightVars}
    }
    @media (prefers-color-scheme: dark) {
      :root {
        ${darkVars}
      }
    }`;
  }

  return `<style>
    ${modeCss}
    svg {
      font-family: ${FONT_SANS};
    }
    .mono {
      font-family: ${FONT_MONO};
    }
    .card-bg {
      fill: var(--card);
      stroke: var(--border);
      stroke-width: 1;
    }
    .card-alt {
      fill: var(--card-alt);
      stroke: var(--border);
      stroke-width: 1;
    }
    .text-main { fill: var(--text); }
    .text-muted { fill: var(--muted); }
    .text-subtle { fill: var(--subtle); }
    .text-accent { fill: var(--accent); }
    .text-green { fill: var(--green); }
    .text-amber { fill: var(--amber); }
    .sample-badge-bg {
      fill: var(--amber);
      fill-opacity: 0.16;
      stroke: var(--amber);
      stroke-width: 1;
      stroke-opacity: 0.55;
    }
    .sample-badge-text {
      fill: var(--amber);
      font-family: ${FONT_MONO};
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 0.06em;
    }
    ${extraCss}
    @media (prefers-reduced-motion: reduce) {
      *, *::before, *::after {
        animation: none !important;
        transition: none !important;
      }
    }
  </style>`;
}

/**
 * Color for each of the 10-language palette slots that works cleanly on both light and dark.
 */
export function getLanguageColor(langName, fallbackIndex = 0) {
  const map = {
    TypeScript: '#3178C6',
    JavaScript: '#E3B341',
    Python: '#3572A5',
    HTML: '#E34C26',
    CSS: '#663399',
    Java: '#B07219',
    'C++': '#F34B7D',
    C: '#8B949E',
    Go: '#00ADD8',
    Shell: '#3FB950',
    Batchfile: '#9A6700',
    Dockerfile: '#384D54',
    Solidity: '#8C8C8C',
    Rust: '#DEA584',
    Other: '#8B949E',
  };
  if (map[langName]) return map[langName];
  const cycle = ['#FF5A5F', '#3178C6', '#3572A5', '#3FB950', '#E3B341', '#A371F7', '#00ADD8', '#F34B7D'];
  return cycle[fallbackIndex % cycle.length];
}
