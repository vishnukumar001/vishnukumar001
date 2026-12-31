/**
 * CARD 3 — TECH STACK (1280 × 278)
 * 16 square-inspired technology tiles (8 per row × 2 rows) using authentic
 * Simple Icons vector paths and consistent custom symbols for domain concepts.
 */

import { buildSvgStyle } from '../lib/theme.mjs';
import { escXml, sectionHeading, svgDocument } from '../lib/svg-utils.mjs';
import { renderIcon } from '../lib/icons.mjs';

export function generateStackSvg({ config, forceMode = null }) {
  const W = 1280;
  const H = 278;
  const items = config.stack || [];
  const cols = 8;
  const padX = 28;
  const topY = 74;
  const gapX = 14;
  const gapY = 14;
  const tileW = (W - padX * 2 - gapX * (cols - 1)) / cols; // 140.75
  const tileH = 82;

  const tilesMarkup = items
    .map((item, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const x = padX + col * (tileW + gapX);
      const y = topY + row * (tileH + gapY);
      const delay = (0.08 + idx * 0.065).toFixed(2);
      const isDomain = item.category === 'Domain' || item.category === 'Interest';
      const iconColor = isDomain ? 'var(--accent)' : 'var(--text)';
      const badgeAccent = isDomain ? 'var(--accent)' : 'var(--lvl-2)';

      return `<g transform="translate(${x.toFixed(1)}, ${y.toFixed(1)})">
        <g class="stack-tile" style="animation-delay:${delay}s">
          <rect x="0" y="0" width="${tileW.toFixed(1)}" height="${tileH}" rx="10" class="card-alt" />
          <rect x="14" y="0" width="${(tileW - 28).toFixed(1)}" height="2.8" rx="1.4" fill="${badgeAccent}" opacity="0.9" />
          <!-- Corner micro-square -->
          <rect x="${(tileW - 14).toFixed(1)}" y="10" width="6" height="6" rx="1.5" fill="var(--lvl-${isDomain ? 4 : 1})" opacity="0.7" />
          <!-- Centered Icon -->
          ${renderIcon(item.icon, {
            x: Number((tileW / 2 - 14).toFixed(1)),
            y: 15,
            size: 28,
            color: iconColor,
          })}
          <!-- Label -->
          <text x="${(tileW / 2).toFixed(1)}" y="60" text-anchor="middle" class="text-main" font-size="12.5" font-weight="600">${escXml(item.label)}</text>
          <text x="${(tileW / 2).toFixed(1)}" y="74" text-anchor="middle" class="mono text-subtle" font-size="9.5" letter-spacing="0.04em">${escXml(item.category.toUpperCase())}</text>
        </g>
      </g>`;
    })
    .join('\n');

  const extraCss = `
    .stack-tile {
      animation: tileFlip 0.6s ease both;
      transform-box: fill-box;
      transform-origin: center;
    }
    @keyframes tileFlip {
      0% { opacity: 0.15; transform: scaleX(0.25) scaleY(0.92); }
      65% { opacity: 1; transform: scaleX(1.04) scaleY(1); }
      100% { opacity: 1; transform: scaleX(1) scaleY(1); }
    }
  `;

  const body = `
    <rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="14" class="card-bg" />
    ${sectionHeading({
      x: 28,
      y: 34,
      command: '$ ls -la ./stack/',
      subtitle: 'Languages, core tooling, and active cybersecurity / AI learning areas',
    })}
    <text x="${W - 28}" y="34" text-anchor="end" class="mono text-subtle" font-size="11">
      ${items.length} tiles · 8 × ${Math.ceil(items.length / cols)}
    </text>
    <!-- Coral legend dot -->
    <g transform="translate(${W - 252}, 44)">
      <rect x="0" y="0" width="8" height="8" rx="2" fill="var(--lvl-2)" />
      <text x="13" y="8" class="mono text-subtle" font-size="10">Tool / Language</text>
      <rect x="116" y="0" width="8" height="8" rx="2" fill="var(--accent)" />
      <text x="129" y="8" class="mono text-subtle" font-size="10">Domain / Interest</text>
    </g>

    ${tilesMarkup}
  `;

  return svgDocument({
    width: W,
    height: H,
    title: `${config.identity.fullName} — Tech Stack`,
    desc: 'Animated square technology tiles showing programming languages, tools, cybersecurity, and AI interests.',
    style: buildSvgStyle(config.theme, extraCss, forceMode),
    body,
  });
}
