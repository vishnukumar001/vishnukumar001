/**
 * CARD 5 — PROGRAMMING LANGUAGES (630 × 310, half-width)
 * 10×10 grid of exactly 100 rounded squares — each square represents 1%
 * of detected source-code bytes across non-fork public repositories.
 */

import { buildSvgStyle } from '../lib/theme.mjs';
import { escXml, sectionHeading, sampleBadge, svgDocument, truncate } from '../lib/svg-utils.mjs';

export function generateLanguagesSvg({ config, data, forceMode = null }) {
  const W = 630;
  const H = 310;
  const isSample = Boolean(data?.isSample);
  const langData = data?.languages || { available: false, languages: [], squares: [] };

  const gridX = 28;
  const gridY = 74;
  const sq = 16.5;
  const gap = 3.5;
  const step = sq + gap; // 20 -> 10*20 - 3.5 = 196.5

  const cells = [];
  if (langData.available) {
    for (let r = 0; r < 10; r++) {
      for (let c = 0; c < 10; c++) {
        const idx = r * 10 + c;
        const item = langData.squares[idx] || { name: 'Other', color: '#8B949E' };
        const x = gridX + c * step;
        const y = gridY + r * step;
        const delay = (0.08 + idx * 0.015).toFixed(3);
        cells.push(
          `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${sq}" height="${sq}" rx="3.5" fill="${item.color}" class="lang-sq" style="animation-delay:${delay}s" />`
        );
      }
    }
  } else {
    for (let r = 0; r < 10; r++) {
      for (let c = 0; c < 10; c++) {
        const x = gridX + c * step;
        const y = gridY + r * step;
        cells.push(
          `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${sq}" height="${sq}" rx="3.5" fill="var(--empty)" />`
        );
      }
    }
  }

  // Right-hand readable legend
  const legendX = gridX + 10 * step + 34; // ~262
  const legendW = W - legendX - 28; // ~340
  const legendRows = langData.available
    ? langData.languages.slice(0, 8).map((l, i) => {
        const y = 84 + i * 24;
        const barMaxW = 128;
        const barW = Math.max(3, (l.pct / 100) * barMaxW);
        return `<g transform="translate(${legendX}, ${y})">
          <g class="lang-row" style="animation-delay:${(0.18 + i * 0.06).toFixed(2)}s">
            <rect x="0" y="-9" width="11" height="11" rx="2.5" fill="${l.color}" />
            <text x="19" y="1" class="text-main" font-size="12.5" font-weight="600">${escXml(truncate(l.name, 14))}</text>
            <!-- Proportional bar -->
            <rect x="128" y="-7" width="${barMaxW}" height="7" rx="3" fill="var(--empty)" opacity="0.7" />
            <rect x="128" y="-7" width="${barW.toFixed(1)}" height="7" rx="3" fill="${l.color}" />
            <text x="${legendW}" y="1" text-anchor="end" class="mono text-muted" font-size="11.5" font-weight="600">${l.pct.toFixed(1)}%</text>
          </g>
        </g>`;
      })
    : [
        `<text x="${legendX}" y="150" class="mono text-muted" font-size="12.5">Language breakdown unavailable</text>`,
        `<text x="${legendX}" y="172" class="mono text-subtle" font-size="11">Run npm run fetch with GitHub API access</text>`,
      ];

  const extraCss = `
    .lang-sq {
      animation: langPop 0.35s ease both;
      transform-box: fill-box;
      transform-origin: center;
    }
    @keyframes langPop {
      0% { opacity: 0.3; transform: scale(0.72); }
      70% { opacity: 1; transform: scale(1.04); }
      100% { opacity: 1; transform: scale(1); }
    }
    .lang-row {
      animation: rowFade 0.5s ease both;
    }
    @keyframes rowFade {
      0% { opacity: 0.2; transform: translateX(6px); }
      100% { opacity: 1; transform: translateX(0); }
    }
  `;

  const body = `
    <rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="14" class="card-bg" />
    ${sectionHeading({
      x: 24,
      y: 32,
      command: '$ linguist --grid 10x10',
      subtitle: '1 square = 1% of detected code bytes across public repos',
    })}
    ${isSample ? sampleBadge(W - 22, 18, 'SAMPLE DATA') : ''}

    <!-- 10×10 grid frame -->
    <g aria-label="10 by 10 programming language waffle grid">
      ${cells.join('\n      ')}
    </g>

    <!-- Legend -->
    <g>
      ${legendRows.join('\n      ')}
    </g>

    <!-- Honest methodology note -->
    <text x="24" y="${H - 14}" class="mono text-subtle" font-size="10">
      Note: GitHub percentages measure detected source-code bytes, not time spent coding.
    </text>
  `;

  return svgDocument({
    width: W,
    height: H,
    title: `${config.identity.fullName} — Programming Languages`,
    desc: '10x10 waffle grid showing detected source-code language percentages from non-fork public GitHub repositories.',
    style: buildSvgStyle(config.theme, extraCss, forceMode),
    body,
  });
}
