/**
 * CARD 2 — ABOUT / GIT LOG (1280 × 310)
 * Terminal-inspired Git commit history panel representing Vishnu's current focus,
 * learning areas, and real verified repository milestones.
 */

import { buildSvgStyle } from '../lib/theme.mjs';
import { escXml, sampleBadge, svgDocument, seedFromString, formatMonthDay, truncate } from '../lib/svg-utils.mjs';

function shortHash(seedText) {
  return seedFromString(seedText).toString(16).padStart(7, '0').slice(0, 7);
}

export function generateAboutSvg({ config, data, forceMode = null }) {
  const W = 1280;
  const H = 310;
  const isSample = Boolean(data?.isSample);
  const branch = config.aboutLog?.branch || 'main';
  const repoMap = new Map((data?.repos || []).map((r) => [r.name, r]));

  const entries = (config.aboutLog?.entries || []).map((entry, idx) => {
    const repo = entry.repo ? repoMap.get(entry.repo) : null;
    const dateLabel = repo?.updatedAt
      ? formatMonthDay(repo.updatedAt) + ' ' + new Date(repo.updatedAt).getUTCFullYear()
      : entry.date || entry.fallbackDate || '—';
    const hash = entry.hash === 'head'
      ? shortHash(`${config.identity.username}-head`)
      : entry.hash === 'learn'
        ? shortHash(`${config.identity.username}-learn`)
        : shortHash(`${entry.repo || idx}-${entry.message}`);
    return {
      ...entry,
      hash,
      dateLabel,
      isHead: idx === 0,
    };
  });

  const startY = 82;
  const rowGap = 35;
  const lineX = 56;
  const lastY = startY + (entries.length - 1) * rowGap;

  const rowsMarkup = entries
    .map((e, i) => {
      const y = startY + i * rowGap;
      const delay = (0.15 + i * 0.14).toFixed(2);
      const isHead = e.isHead;
      const nodeColor = isHead
        ? 'var(--accent)'
        : e.type === 'learn'
          ? 'var(--amber)'
          : e.type === 'docs'
            ? 'var(--lvl-3)'
            : 'var(--lvl-2)';
      const headPill = isHead
        ? `<g transform="translate(154, -13)">
            <rect x="0" y="0" width="96" height="20" rx="4" fill="var(--accent)" fill-opacity="0.16" stroke="var(--accent)" stroke-width="1" stroke-opacity="0.6" />
            <text x="48" y="13.5" text-anchor="middle" class="mono text-accent" font-size="10.5" font-weight="700">${escXml(e.tag || `HEAD → ${branch}`)}</text>
          </g>`
        : '';
      const msgX = isHead ? 262 : 154;
      const maxMsgChars = isHead ? 78 : 92;

      return `<g transform="translate(0, ${y})">
        <g class="log-row" style="animation-delay:${delay}s">
          <!-- Subtle hover band divider -->
          ${i < entries.length - 1 ? `<line x1="90" y1="18" x2="${W - 36}" y2="18" stroke="var(--border)" stroke-opacity="0.4" stroke-dasharray="3 4" />` : ''}
          <!-- Square commit node on branch -->
          <rect x="${lineX - 5.5}" y="-5.5" width="11" height="11" rx="2.5" fill="${nodeColor}" stroke="var(--card)" stroke-width="2" />
          ${isHead ? `<rect x="${lineX - 8.5}" y="-8.5" width="17" height="17" rx="4" fill="none" stroke="var(--accent)" stroke-width="1" opacity="0.55" class="head-ring" />` : ''}
          <!-- Hash -->
          <text x="84" y="4" class="mono text-accent" font-size="12.5" font-weight="700">${escXml(e.hash)}</text>
          ${headPill}
          <!-- Message -->
          <text x="${msgX}" y="4" class="mono text-main" font-size="13">${escXml(truncate(e.message, maxMsgChars))}</text>
          <!-- Right-aligned date -->
          <text x="${W - 38}" y="4" text-anchor="end" class="mono text-muted" font-size="11.5">${escXml(e.dateLabel)}</text>
        </g>
      </g>`;
    })
    .join('\n');

  const extraCss = `
    .log-row {
      animation: slideIn 0.55s ease both;
    }
    @keyframes slideIn {
      0% { opacity: 0.15; transform: translateX(-8px); }
      100% { opacity: 1; transform: translateX(0); }
    }
    .head-ring {
      animation: headPulse 2.4s ease-in-out infinite;
    }
    @keyframes headPulse {
      0%, 100% { opacity: 0.7; }
      50% { opacity: 0.2; }
    }
    .cursor-blk {
      animation: blink 1.1s steps(2, start) infinite;
    }
    @keyframes blink {
      0%, 49% { opacity: 1; }
      50%, 100% { opacity: 0.15; }
    }
  `;

  const body = `
    <rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="14" class="card-bg" />
    <!-- Terminal title bar -->
    <path d="M 1 14 Q 1 1 14 1 H ${W - 14} Q ${W - 1} 1 ${W - 1} 14 V 44 H 1 Z" fill="var(--term-head)" />
    <line x1="1" y1="44" x2="${W - 1}" y2="44" stroke="var(--border)" />

    <!-- Square window controls -->
    <rect x="20" y="17" width="10" height="10" rx="2" fill="var(--accent)" />
    <rect x="36" y="17" width="10" height="10" rx="2" fill="var(--lvl-2)" />
    <rect x="52" y="17" width="10" height="10" rx="2" fill="var(--lvl-1)" />

    <text x="78" y="26" class="mono text-main" font-size="12.5" font-weight="600">
      $ git log --graph --oneline --decorate -n ${entries.length}
    </text>
    <rect x="444" y="16" width="7" height="13" rx="1" fill="var(--accent)" class="cursor-blk" />

    ${isSample ? sampleBadge(W - 160, 12, 'SAMPLE DATA') : ''}
    <text x="${W - 24}" y="26" text-anchor="end" class="mono text-muted" font-size="11.5">
      branch: ${escXml(branch)}
    </text>

    <!-- Branch vertical rail -->
    <line x1="${lineX}" y1="${startY}" x2="${lineX}" y2="${lastY}" stroke="var(--border)" stroke-width="2" />

    <!-- Commit rows -->
    ${rowsMarkup}

    <!-- Subtle footer note inside panel -->
    <text x="84" y="${H - 16}" class="mono text-subtle" font-size="10.5">
      ${escXml(config.identity.focusNote || 'Verified profile entries and public GitHub repository milestones')}
    </text>
  `;

  return svgDocument({
    width: W,
    height: H,
    title: `${config.identity.fullName} — About & Git Log`,
    desc: 'Terminal-style commit log showing current focus, learning goals, and verified repository milestones.',
    style: buildSvgStyle(config.theme, extraCss, forceMode),
    body,
  });
}
