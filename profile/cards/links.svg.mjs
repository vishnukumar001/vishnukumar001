/**
 * CARD 8 — SOCIAL LINKS (1280 × 146 combined + individual clickable link SVGs)
 *
 * Exports:
 *   - generateLinksHeaderSvg({ config, forceMode }) -> links-header.svg (1280 × 58)
 *   - generateLinkCardSvg({ link, index, count, config, forceMode }) -> link-<id>.svg
 *   - generateLinksSvg({ config, forceMode }) -> links.svg (combined overview)
 *
 * Note: Unconfigured links (empty URL, such as Instagram before user supplies their URL)
 * are never turned into fake or generic homepage links in README.md.
 */

import { buildSvgStyle } from '../lib/theme.mjs';
import { escXml, sectionHeading, svgDocument, truncate } from '../lib/svg-utils.mjs';
import { renderIcon } from '../lib/icons.mjs';

const LINK_ANIM_CSS = `
  .link-tile {
    animation: linkIn 0.5s ease both;
  }
  @keyframes linkIn {
    0% { opacity: 0.22; transform: translateY(6px); }
    100% { opacity: 1; transform: translateY(0); }
  }
`;

function renderLinkInner(link, tileW, tileH, idx) {
  const configured = Boolean(link.url && link.url.trim());
  const delay = (0.08 + idx * 0.08).toFixed(2);
  const iconColor = configured ? 'var(--accent)' : 'var(--subtle)';

  return `<g class="link-tile" style="animation-delay:${delay}s">
    <rect x="0.5" y="0.5" width="${(tileW - 1).toFixed(1)}" height="${(tileH - 1).toFixed(1)}" rx="11" class="card-bg"${configured ? '' : ' stroke-dasharray="5 4" opacity="0.72"'} />
    <rect x="18" y="0" width="44" height="2.8" rx="1.4" fill="${configured ? 'var(--accent)' : 'var(--border)'}" opacity="0.88" />
    <!-- Left icon square -->
    <rect x="14" y="13" width="42" height="42" rx="9" fill="var(--bg)" stroke="var(--border)" stroke-width="1" />
    ${renderIcon(link.icon, { x: 23, y: 22, size: 24, color: iconColor })}
    <!-- Label & handle -->
    <text x="68" y="31" class="${configured ? 'text-main' : 'text-muted'}" font-size="14.5" font-weight="700">${escXml(link.label)}</text>
    <text x="68" y="49" class="mono ${configured ? 'text-muted' : 'text-subtle'}" font-size="11.2">${escXml(truncate(configured ? link.value : 'Add URL in config.json', 28))}</text>
    <!-- Right arrow / status -->
    ${
      configured
        ? `${renderIcon('arrowUpRight', { x: tileW - 30, y: 14, size: 15, color: 'var(--accent)' })}`
        : `<rect x="${(tileW - 24).toFixed(1)}" y="14" width="10" height="10" rx="2" fill="var(--empty)" stroke="var(--border)" />`
    }
  </g>`;
}

export function generateLinksHeaderSvg({ config, forceMode = null }) {
  const W = 1280;
  const H = 58;
  const configuredCount = (config.links || []).filter((l) => l.url && l.url.trim()).length;

  const body = `
    <rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="14" class="card-bg" />
    ${sectionHeading({
      x: 28,
      y: 34,
      command: '$ cat ./links.md',
    })}
    <text x="${W - 28}" y="34" text-anchor="end" class="mono text-subtle" font-size="11">
      ${configuredCount} verified clickable ${configuredCount === 1 ? 'link' : 'links'} — click any card below
    </text>
  `;

  return svgDocument({
    width: W,
    height: H,
    title: `${config.identity.fullName} — Social Links Header`,
    desc: 'Section heading for clickable social and contact link cards.',
    style: buildSvgStyle(config.theme, '', forceMode),
    body,
  });
}

export function generateLinkCardSvg({ link, index = 0, count = 4, config, forceMode = null }) {
  // Exact widths matching a 1280px row with 16px gaps so 3 or 4 cards always balance cleanly
  const gap = 16;
  const W = Math.round((1280 - gap * Math.max(0, count - 1)) / Math.max(1, count));
  const H = 68;

  const body = renderLinkInner(link, W, H, index);

  return svgDocument({
    width: W,
    height: H,
    title: `${link.label} — ${link.url ? link.value : 'Unconfigured'}`,
    desc: link.url ? `Click to open ${link.label} (${link.url})` : `${link.label} URL not yet configured in profile/config.json`,
    style: buildSvgStyle(config.theme, LINK_ANIM_CSS, forceMode),
    body,
  });
}

export function generateLinksSvg({ config, forceMode = null }) {
  const W = 1280;
  const H = 146;
  const links = (config.links || []).slice(0, 4);
  const padX = 28;
  const gap = 16;
  const tileW = (W - padX * 2 - gap * 3) / 4;
  const tileY = 62;
  const tileH = 68;

  const tilesMarkup = links
    .map((link, idx) => {
      const x = padX + idx * (tileW + gap);
      return `<g transform="translate(${x.toFixed(1)}, ${tileY})">${renderLinkInner(link, tileW, tileH, idx)}</g>`;
    })
    .join('\n');

  const body = `
    <rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="14" class="card-bg" />
    ${sectionHeading({
      x: 28,
      y: 34,
      command: '$ cat ./links.md',
    })}
    <text x="${W - 28}" y="34" text-anchor="end" class="mono text-subtle" font-size="11">
      Individual clickable cards rendered in README.md
    </text>
    ${tilesMarkup}
  `;

  return svgDocument({
    width: W,
    height: H,
    title: `${config.identity.fullName} — Social Links`,
    desc: 'Contact and social links overview.',
    style: buildSvgStyle(config.theme, LINK_ANIM_CSS, forceMode),
    body,
  });
}
