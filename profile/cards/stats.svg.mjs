/**
 * CARD 4 — GITHUB STATISTICS (630 × 310, half-width)
 * Four stacked contribution-square towers with logarithmic scaling and
 * smooth falling/building animation.
 */

import { buildSvgStyle } from '../lib/theme.mjs';
import { escXml, sectionHeading, sampleBadge, svgDocument, formatShortNumber } from '../lib/svg-utils.mjs';
import { computeLogTowerBlocks } from '../lib/statistics.mjs';

export function generateStatsSvg({ config, data, forceMode = null }) {
  const W = 630;
  const H = 310;
  const isSample = Boolean(data?.isSample);
  const s = data?.stats || {};

  const maxBlocks = 10;
  const rawMetrics = [
    {
      key: 'commits',
      label: 'COMMITS',
      sublabel: s.commitsSource === 'graphql' ? '1y incl. private' : s.commitsSource === 'search' ? 'public' : s.commitsSource === 'sample' ? 'sample' : 'unavailable',
      value: s.commits,
      display: formatShortNumber(s.commits),
      colorVar: 'var(--lvl-4)',
    },
    {
      key: 'prs',
      label: 'PULL REQS',
      sublabel: 'authored',
      value: s.pullRequests,
      display: formatShortNumber(s.pullRequests),
      colorVar: 'var(--lvl-3)',
    },
    {
      key: 'issues',
      label: 'ISSUES',
      sublabel: 'authored',
      value: s.issues,
      display: formatShortNumber(s.issues),
      colorVar: 'var(--lvl-2)',
    },
    {
      key: 'stars',
      label: 'STARS / REPOS',
      sublabel: s.repos !== null && s.repos !== undefined ? `${s.repos} public repos` : 'public repos',
      value: s.stars !== null && s.repos !== null ? (s.stars || 0) + (s.repos || 0) : s.stars,
      display: s.stars !== null && s.repos !== null ? `${formatShortNumber(s.stars)}★ · ${formatShortNumber(s.repos)}` : formatShortNumber(s.stars),
      colorVar: 'var(--accent)',
    },
  ];

  const metrics = computeLogTowerBlocks(rawMetrics, maxBlocks);

  const areaLeft = 36;
  const areaW = W - areaLeft * 2;
  const colW = areaW / 4;
  const sq = 11;
  const gap = 3;
  const step = sq + gap; // 14
  const baseY = 232; // bottom of tower baseline

  const towersMarkup = metrics
    .map((m, idx) => {
      const cx = areaLeft + colW * idx + colW / 2;
      const topOfTowerY = baseY - (m.blocks * step);
      const valueY = Math.min(baseY - 26, topOfTowerY - 12);
      const squares = [];

      // 10 faint ghost guide slots
      for (let b = 0; b < maxBlocks; b++) {
        const sy = baseY - (b + 1) * step;
        // 3 columns of micro-squares per tower gives rich architectural feel
        for (let cc = -1; cc <= 1; cc++) {
          const sx = cx + cc * (sq + 2.5) - sq / 2;
          squares.push(
            `<rect x="${sx.toFixed(1)}" y="${sy.toFixed(1)}" width="${sq}" height="${sq}" rx="2.4" fill="var(--empty)" opacity="0.48" />`
          );
        }
      }

      // Active stacked blocks with staggered drop animation
      for (let b = 0; b < m.blocks; b++) {
        const sy = baseY - (b + 1) * step;
        const level = Math.min(4, Math.max(1, Math.ceil(((b + 1) / Math.max(1, m.blocks)) * 4)));
        const delay = (0.15 + idx * 0.14 + b * 0.055).toFixed(2);
        for (let cc = -1; cc <= 1; cc++) {
          const sx = cx + cc * (sq + 2.5) - sq / 2;
          squares.push(
            `<rect x="${sx.toFixed(1)}" y="${sy.toFixed(1)}" width="${sq}" height="${sq}" rx="2.4" fill="var(--lvl-${level})" class="stat-blk" style="animation-delay:${delay}s" />`
          );
        }
      }

      return `<g>
        ${squares.join('\n        ')}
        <text x="${cx.toFixed(1)}" y="${valueY.toFixed(1)}" text-anchor="middle" class="mono text-main" font-size="${m.key === 'stars' ? '15.5' : '19'}" font-weight="800">${escXml(m.display)}</text>
        <text x="${cx.toFixed(1)}" y="${baseY + 20}" text-anchor="middle" class="mono text-main" font-size="11" font-weight="700" letter-spacing="0.06em">${escXml(m.label)}</text>
        <text x="${cx.toFixed(1)}" y="${baseY + 35}" text-anchor="middle" class="mono text-subtle" font-size="10">${escXml(m.sublabel)}</text>
      </g>`;
    })
    .join('\n');

  const extraCss = `
    .stat-blk {
      animation: dropBlock 0.52s cubic-bezier(0.22, 1, 0.36, 1) both;
      transform-box: fill-box;
      transform-origin: center;
    }
    @keyframes dropBlock {
      0% { opacity: 0.12; transform: translateY(-20px) scale(0.8); }
      75% { opacity: 1; transform: translateY(2px) scale(1.02); }
      100% { opacity: 1; transform: translateY(0) scale(1); }
    }
  `;

  const body = `
    <rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="14" class="card-bg" />
    ${sectionHeading({
      x: 24,
      y: 32,
      command: '$ gh stats --towers',
      subtitle: 'Log-scaled square towers from live GitHub API',
    })}
    ${isSample ? sampleBadge(W - 22, 18, 'SAMPLE DATA') : ''}

    <!-- Baseline -->
    <line x1="${areaLeft - 4}" y1="${baseY}" x2="${W - areaLeft + 4}" y2="${baseY}" stroke="var(--border)" stroke-width="1" />

    ${towersMarkup}

    <!-- Footnote -->
    <text x="24" y="${H - 14}" class="mono text-subtle" font-size="10">
      Scale: logarithmic (min 2 blocks for non-zero values) · source: ${escXml(data?.source || 'unavailable')}
    </text>
  `;

  return svgDocument({
    width: W,
    height: H,
    title: `${config.identity.fullName} — GitHub Statistics`,
    desc: 'Logarithmically scaled square towers displaying commits, pull requests, issues, stars, and public repositories.',
    style: buildSvgStyle(config.theme, extraCss, forceMode),
    body,
  });
}
