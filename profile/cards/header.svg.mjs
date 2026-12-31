/**
 * CARD 1 — HEADER / IDENTITY (1280 × 420)
 * Left: 40×40 contribution-square portrait from Vishnu's actual photo (7 shades).
 * Right: 5×7 pixel-art letter grid spelling VISHNU with contribution-graph reveal
 *        and subtle looping light sweep + role/education/tagline reveal underneath.
 */

import { buildSvgStyle } from '../lib/theme.mjs';
import { escXml, sampleBadge, svgDocument, createRng, formatShortNumber } from '../lib/svg-utils.mjs';
import { rasterizePixelText } from '../lib/pixel-font.mjs';

export function generateHeaderSvg({ config, data, portrait, forceMode = null }) {
  const W = 1280;
  const H = 420;
  const id = config.identity;
  const isSample = Boolean(data?.isSample);
  const locationText = data?.profile?.location || id.education || id.locationFallback;

  // ── Left: 40×40 rounded-square portrait ────────────────────────────────────
  const pSize = portrait.size; // 40
  const cell = 7.4;
  const gap = 1.15;
  const step = cell + gap; // 8.55
  const gridPx = pSize * step - gap; // ~340.85
  const framePad = 14;
  const frameX = 32;
  const frameY = Math.round((H - (gridPx + framePad * 2)) / 2); // ~26
  const pX = frameX + framePad;
  const pY = frameY + framePad;

  const rng = createRng(17072026);
  const portraitRects = [];
  for (let r = 0; r < pSize; r++) {
    for (let c = 0; c < pSize; c++) {
      const shade = portrait.grid[r][c];
      const x = (pX + c * step).toFixed(2);
      const y = (pY + r * step).toFixed(2);
      if (shade === 0) {
        portraitRects.push(
          `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="1.5" fill="var(--p-0)" opacity="0.52" />`
        );
      } else {
        // Diagonal + slight jitter stagger for organic contribution-graph illumination
        const delay = (((r + c) / (pSize * 2)) * 1.15 + rng() * 0.25).toFixed(2);
        portraitRects.push(
          `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="1.5" fill="var(--p-${shade})" class="p-cell" style="animation-delay:${delay}s" />`
        );
      }
    }
  }

  // Decorative square corner brackets around portrait frame
  const fw = gridPx + framePad * 2;
  const fh = gridPx + framePad * 2;

  // ── Right: 5×7 pixel-art display name ("VISHNU") ───────────────────────────
  const rightX = frameX + fw + 54; // ~454
  const rightW = W - rightX - 40; // ~786
  const pixelName = rasterizePixelText(id.displayName || 'VISHNU', 1);
  // Compute cell size so name fills right column comfortably with crisp padding
  const nGap = 3.2;
  const maxNameW = rightW - 4;
  const nCell = Math.min(19.2, Math.floor(((maxNameW + nGap) / pixelName.cols - nGap) * 10) / 10);
  const nStep = nCell + nGap;
  const nameGridW = pixelName.cols * nStep - nGap;
  const nameGridH = pixelName.rows * nStep - nGap;
  const nameX = rightX;
  const nameY = 72;

  // Background ambient contribution squares behind / around name
  const nameRects = [];
  for (let r = 0; r < pixelName.rows; r++) {
    for (let c = 0; c < pixelName.cols; c++) {
      const on = pixelName.grid[r][c];
      const x = (nameX + c * nStep).toFixed(2);
      const y = (nameY + r * nStep).toFixed(2);
      if (!on) {
        const bgLvl = rng() > 0.86 ? 1 : 0;
        const opacity = bgLvl === 1 ? '0.45' : '0.42';
        nameRects.push(
          `<rect x="${x}" y="${y}" width="${nCell}" height="${nCell}" rx="3.2" fill="var(--lvl-${bgLvl})" opacity="${opacity}" />`
        );
      } else {
        const sweepDelay = ((c / Math.max(1, pixelName.cols - 1)) * 1.4).toFixed(2);
        const glintDelay = (2.6 + (c / Math.max(1, pixelName.cols - 1)) * 1.1).toFixed(2);
        nameRects.push(
          `<rect x="${x}" y="${y}" width="${nCell}" height="${nCell}" rx="3.2" fill="var(--accent)" class="n-cell" style="animation-delay:${sweepDelay}s, ${glintDelay}s" />`
        );
      }
    }
  }

  // Subtle ambient contribution dot row underneath name
  const metaY = nameY + nameGridH + 26;
  const reposCount = data?.stats?.repos ?? null;
  const starsCount = data?.stats?.stars ?? null;
  const followersCount = data?.profile?.followers ?? null;
  const statPills = [
    reposCount !== null ? `${formatShortNumber(reposCount)} repos` : null,
    starsCount !== null ? `${formatShortNumber(starsCount)} ${starsCount === 1 ? 'star' : 'stars'}` : null,
    followersCount !== null ? `${formatShortNumber(followersCount)} followers` : null,
    data?.contributions?.available ? `${formatShortNumber(data.contributions.totalContributions)} contribs/yr` : null,
  ].filter(Boolean);

  let pillX = rightX;
  const pillMarkup = statPills
    .map((label, i) => {
      const w = Math.max(82, label.length * 7.8 + 24);
      const html = `<g transform="translate(${pillX.toFixed(1)}, ${metaY + 75})">
        <g class="reveal-row" style="animation-delay:${(1.7 + i * 0.1).toFixed(2)}s">
          <rect x="0" y="0" width="${w.toFixed(1)}" height="30" rx="6" class="card-alt" />
          <rect x="9" y="11" width="8" height="8" rx="2" fill="var(--lvl-${Math.min(4, 2 + (i % 3))})" />
          <text x="23" y="19.5" class="mono text-main" font-size="12.2" font-weight="600">${escXml(label)}</text>
        </g>
      </g>`;
      pillX += w + 10;
      return html;
    })
    .join('\n');

  const extraCss = `
    .p-cell {
      animation: portraitFade 0.9s ease both;
      transform-box: fill-box;
      transform-origin: center;
    }
    @keyframes portraitFade {
      0% { opacity: 0.14; transform: scale(0.76); }
      55% { opacity: 1; transform: scale(1.04); }
      100% { opacity: 1; transform: scale(1); }
    }
    .n-cell {
      animation: nameBuild 0.65s ease both, nameGlint 6.5s ease-in-out infinite;
      transform-box: fill-box;
      transform-origin: center;
    }
    @keyframes nameBuild {
      0% { opacity: 0.18; fill: var(--lvl-1); transform: scale(0.84); }
      45% { opacity: 0.95; fill: var(--accent-bright); transform: scale(1.06); }
      100% { opacity: 1; fill: var(--accent); transform: scale(1); }
    }
    @keyframes nameGlint {
      0%, 72%, 100% { fill: var(--accent); }
      82% { fill: var(--accent-bright); }
    }
    .sweep-bar {
      animation: sweepAcross 6.5s ease-in-out infinite;
      animation-delay: 2.0s;
    }
    @keyframes sweepAcross {
      0% { transform: translateX(-140px); opacity: 0; }
      12% { opacity: 0.5; }
      42% { transform: translateX(${(nameGridW + 140).toFixed(0)}px); opacity: 0; }
      100% { transform: translateX(${(nameGridW + 140).toFixed(0)}px); opacity: 0; }
    }
    .reveal-row {
      animation: riseIn 0.7s ease both;
    }
    @keyframes riseIn {
      0% { opacity: 0.12; transform: translateY(6px); }
      100% { opacity: 1; transform: translateY(0); }
    }
    .blink-sq {
      animation: pulseSq 2.2s ease-in-out infinite;
    }
    @keyframes pulseSq {
      0%, 100% { opacity: 1; }
      50% { opacity: 0.35; }
    }
  `;

  const body = `
    <defs>
      <clipPath id="name-clip">
        <rect x="${nameX}" y="${nameY}" width="${nameGridW.toFixed(1)}" height="${nameGridH.toFixed(1)}" rx="4" />
      </clipPath>
      <linearGradient id="sweep-grad" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0" />
        <stop offset="50%" stop-color="#FFFFFF" stop-opacity="0.42" />
        <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0" />
      </linearGradient>
      <pattern id="header-dots" width="24" height="24" patternUnits="userSpaceOnUse">
        <rect x="11" y="11" width="2" height="2" rx="0.5" fill="var(--border)" opacity="0.45" />
      </pattern>
    </defs>

    <!-- Outer card shell -->
    <rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="16" class="card-bg" />
    <rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="15" fill="url(#header-dots)" opacity="0.55" />

    <!-- Top accent bar -->
    <rect x="32" y="0" width="120" height="3" rx="1.5" fill="var(--accent)" />

    <!-- Portrait Frame -->
    <rect x="${frameX}" y="${frameY}" width="${fw.toFixed(1)}" height="${fh.toFixed(1)}" rx="12" fill="var(--bg)" stroke="var(--border)" stroke-width="1" />
    <!-- Subtle pixel corner ticks -->
    <path d="M ${frameX + 12} ${frameY} H ${frameX} V ${frameY + 12}" stroke="var(--accent)" stroke-width="2" fill="none" />
    <path d="M ${frameX + fw - 12} ${frameY} H ${frameX + fw} V ${frameY + 12}" stroke="var(--accent)" stroke-width="2" fill="none" />
    <path d="M ${frameX + 12} ${frameY + fh} H ${frameX} V ${frameY + fh - 12}" stroke="var(--accent)" stroke-width="2" fill="none" />
    <path d="M ${frameX + fw - 12} ${frameY + fh} H ${frameX + fw} V ${frameY + fh - 12}" stroke="var(--accent)" stroke-width="2" fill="none" />

    <!-- 40×40 Portrait Grid -->
    <g aria-label="Pixel-art portrait of ${escXml(id.fullName)}">
      ${portraitRects.join('\n      ')}
    </g>

    <!-- Tiny portrait caption -->
    <text x="${(frameX + fw / 2).toFixed(1)}" y="${(frameY + fh + 18).toFixed(1)}" text-anchor="middle" class="mono text-subtle" font-size="10.5" letter-spacing="0.06em">
      avatar.matrix[${pSize}x${pSize}] · 7 shades
    </text>

    <!-- Right Header Top Micro-Bar -->
    <g transform="translate(${rightX}, 44)">
      <rect x="0" y="-9" width="10" height="10" rx="2" fill="var(--accent)" class="blink-sq" />
      <text x="18" y="0" class="mono text-muted" font-size="13" font-weight="600" letter-spacing="0.06em">
        ${escXml(id.handle || `@${id.username}`)}
      </text>
      <text x="18" y="0" dx="${((id.handle || `@${id.username}`).length * 8.4 + 14).toFixed(0)}" class="mono text-subtle" font-size="12.5">
        // ${escXml(id.fullName)}
      </text>
    </g>
    ${isSample ? sampleBadge(W - 36, 30, 'SAMPLE DATA') : ''}

    <!-- 5×7 Pixel-Art Name -->
    <g aria-label="${escXml(id.displayName)}">
      ${nameRects.join('\n      ')}
      <g clip-path="url(#name-clip)">
        <g transform="skewX(-18)">
          <rect x="${nameX}" y="${nameY - 12}" width="96" height="${(nameGridH + 24).toFixed(1)}" fill="url(#sweep-grad)" class="sweep-bar" />
        </g>
      </g>
    </g>

    <!-- Thin accent divider line -->
    <rect x="${rightX}" y="${metaY - 16}" width="44" height="3" rx="1.5" fill="var(--accent)" class="reveal-row" style="animation-delay:1.2s" />
    <rect x="${rightX + 52}" y="${metaY - 15}" width="${Math.max(120, Math.min(540, nameGridW - 52)).toFixed(1)}" height="1" fill="var(--border)" />

    <!-- Role & University -->
    <g class="reveal-row" style="animation-delay:1.35s">
      <text x="${rightX}" y="${metaY + 9}" class="mono text-accent" font-size="17.5" font-weight="700" letter-spacing="0.08em">
        ${escXml(id.role)}
      </text>
      <text x="${rightX}" y="${metaY + 37}" class="text-main" font-size="19" font-weight="600">
        ${escXml(id.subrole)}
      </text>
      <text x="${rightX}" y="${metaY + 62}" class="mono text-muted" font-size="14.5">
        ${escXml(locationText)}
      </text>
    </g>

    <!-- Live Profile Pills -->
    ${pillMarkup}

    <!-- Subtle tagline anchored bottom-right -->
    <text x="${rightX}" y="${H - 25}" class="mono text-subtle reveal-row" font-size="12.5" style="animation-delay:2.0s">
      &gt; &quot;${escXml(id.tagline)}&quot;
    </text>

    <!-- Decorative mini contribution bar right corner -->
    <g transform="translate(${W - 118}, ${H - 36})">
      ${[0, 1, 2, 3, 4]
        .map(
          (lvl, idx) =>
            `<rect x="${idx * 16}" y="0" width="12" height="12" rx="2.5" fill="var(--lvl-${lvl})" />`
        )
        .join('')}
    </g>
  `;

  return svgDocument({
    width: W,
    height: H,
    title: `${id.fullName} — GitHub Profile Header`,
    desc: `Animated contribution-square portrait and pixel-art name banner for ${id.fullName} (${id.username})`,
    style: buildSvgStyle(config.theme, extraCss, forceMode),
    body,
  });
}
