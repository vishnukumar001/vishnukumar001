/**
 * CARD 7 — PROJECT PORTFOLIO (EXPLICIT FEATURED PROJECTS)
 *
 * Exports:
 *   - resolveConfiguredProjects(config, data)
 *   - generateProjectsHeaderSvg({ config, data, forceMode })  -> projects-header.svg (1280 × 70)
 *   - generateProjectCardSvg({ project, index, config, data, forceMode }) -> project-<id>.svg (628 × 184)
 *   - generateProjectsSvg({ config, data, forceMode })        -> projects.svg (1280 × 448, combined fallback)
 *
 * Privacy & Priority Rules:
 *   - Projects are controlled strictly via `config.projects` (`featured: true, enabled: true`).
 *   - Automatic GitHub repository discovery can NEVER override or inject unwanted repos.
 *   - Private repositories are NEVER dropped simply because they are private.
 *   - Private repository cards use ONLY explicitly approved config fields — never private API data,
 *     commits, stars, source code, or internal secrets.
 */

import { buildSvgStyle, getLanguageColor } from '../lib/theme.mjs';
import {
  escXml,
  sectionHeading,
  sampleBadge,
  svgDocument,
  wrapText,
  truncate,
} from '../lib/svg-utils.mjs';
import { renderIcon } from '../lib/icons.mjs';

function shortRepoPath(url, fallback) {
  if (!url) return fallback;
  const m = url.match(/github\.com\/([^/]+\/[^/#?]+)/i);
  return m ? m[1] : fallback;
}

/**
 * Resolves the explicitly configured featured projects without letting GitHub
 * discovery override, reorder, inject, or drop private repositories.
 */
export function resolveConfiguredProjects(config, data) {
  const isSample = Boolean(data?.isSample);
  const configured = Array.isArray(config.projects)
    ? config.projects
    : Array.isArray(config.featuredProjects)
      ? config.featuredProjects
      : [];

  const publicRepoMap = new Map(
    (data?.repos || [])
      .filter((r) => !r.isPrivate)
      .map((r) => [r.name.toLowerCase(), r])
  );

  const syncedMap = data?.syncedProjects || {};

  return configured
    .filter((p) => p.enabled !== false && p.featured !== false)
    .slice(0, 4)
    .map((p) => {
      const id = p.id || (p.repo || '').toLowerCase().replace(/[^a-z0-9]+/g, '-');
      const sync = syncedMap[id] || null;
      const visibility = sync?.visibility === 'private' || p.visibility === 'private' ? 'private' : 'public';
      const isPrivate = visibility === 'private';

      // Canonical repo name & URL synced automatically via stable GitHub repo ID when available
      const syncedRepoName = sync?.repo || p.repo || '';
      const repoUrl =
        sync?.url ||
        p.repository_url ||
        (syncedRepoName ? `https://github.com/${p.owner || config.identity.username}/${syncedRepoName}` : '');

      // Auto-sync displayed title when GitHub repo is renamed (while preserving manual descriptions & identity)
      const isRenamed = Boolean(sync?.renamedFrom && sync.repo && sync.repo !== sync.renamedFrom);
      const displayName =
        p.autoSyncName !== false && isRenamed
          ? sync.repo
          : (p.name || p.displayName || syncedRepoName);

      const liveRepo =
        !isPrivate && !isSample && syncedRepoName
          ? publicRepoMap.get(syncedRepoName.toLowerCase()) || null
          : null;

      return {
        id,
        name: displayName,
        configuredName: p.name || p.displayName || syncedRepoName,
        repo: syncedRepoName,
        repo_id: sync?.repo_id ?? p.repo_id ?? null,
        url: repoUrl,
        shortPath: shortRepoPath(repoUrl, syncedRepoName ? `${p.owner || config.identity.username}/${syncedRepoName}` : 'URL not configured'),
        visibility,
        isPrivate,
        isRenamed,
        syncStatus: sync?.syncStatus || (isPrivate ? 'private-config' : 'config'),
        category: p.category || (isPrivate ? 'PRIVATE PROJECT' : 'PUBLIC REPOSITORY'),
        // Never overwrite manually written descriptions
        description: p.description || p.shortDescription || (liveRepo?.description || ''),
        // Private projects NEVER pull language/stars/dates from GitHub API
        language: isPrivate ? (p.language || null) : (sync?.primaryLanguage || liveRepo?.primaryLanguage || p.language || null),
        stars: isPrivate ? null : (typeof sync?.stars === 'number' ? sync.stars : (liveRepo ? liveRepo.stars : null)),
        updatedAt: isPrivate ? null : ((sync?.updatedAt || liveRepo?.updatedAt) ? String(sync?.updatedAt || liveRepo.updatedAt).slice(0, 10) : null),
        tags: (p.tags || []).slice(0, 3),
        icon: p.icon || (isPrivate ? 'lock' : 'grid'),
        motif: p.motif || 'blocks',
      };
    });
}

/**
 * Generates a subtle contribution-square decorative motif unique to each project.
 */
function renderMotif(motif, baseX, baseY) {
  const sq = 7;
  const gap = 3;
  const step = sq + gap;
  let pattern = [];

  if (motif === 'arena') {
    // Crosshair arena grid (LAST ZONE)
    pattern = [
      '00100',
      '01010',
      '10201',
      '01010',
      '00100',
    ];
  } else if (motif === 'nodes') {
    // Connected node cluster (HACKMATE AI)
    pattern = [
      '20102',
      '01010',
      '10201',
      '01010',
      '20102',
    ];
  } else if (motif === 'pulse') {
    // Audio/voice wave bars (YASHI AI)
    pattern = [
      '00100',
      '01210',
      '12221',
      '01210',
      '00100',
    ];
  } else {
    // AST code blocks (STITCH INNOVATION)
    pattern = [
      '22100',
      '12210',
      '01122',
      '11021',
      '01220',
    ];
  }

  const rects = [];
  for (let r = 0; r < pattern.length; r++) {
    for (let c = 0; c < pattern[r].length; c++) {
      const ch = pattern[r][c];
      const x = baseX + c * step;
      const y = baseY + r * step;
      if (ch === '0') {
        rects.push(`<rect x="${x}" y="${y}" width="${sq}" height="${sq}" rx="1.6" fill="var(--empty)" opacity="0.34" />`);
      } else if (ch === '1') {
        rects.push(`<rect x="${x}" y="${y}" width="${sq}" height="${sq}" rx="1.6" fill="var(--lvl-2)" opacity="0.55" />`);
      } else {
        rects.push(`<rect x="${x}" y="${y}" width="${sq}" height="${sq}" rx="1.6" fill="var(--accent)" opacity="0.72" />`);
      }
    }
  }
  return `<g aria-hidden="true">${rects.join('')}</g>`;
}

/**
 * Renders the reusable inner markup for one project card at local origin (0, 0).
 */
function renderCardInner(p, idx, cardW, cardH) {
  const delay = (0.08 + idx * 0.1).toFixed(2);
  const langColor = p.language ? getLanguageColor(p.language, idx) : 'var(--amber)';
  const descLines = wrapText(p.description, 60, 2);
  const stripeColor = p.isPrivate ? 'var(--amber)' : 'var(--accent)';

  const visBadgeText = p.isPrivate ? 'PRIVATE' : 'PUBLIC';
  const visBadgeW = p.isPrivate ? 68 : 54;
  const visBadgeColor = p.isPrivate ? 'var(--amber)' : 'var(--green)';

  let tagX = 22;
  const tagsMarkup = p.tags
    .map((tag) => {
      const tw = Math.max(54, tag.length * 6.9 + 18);
      const html = `<g transform="translate(${tagX.toFixed(1)}, ${cardH - 42})">
        <rect x="0" y="0" width="${tw.toFixed(1)}" height="23" rx="5" fill="var(--bg)" stroke="var(--border)" stroke-width="1" />
        <text x="${(tw / 2).toFixed(1)}" y="15" text-anchor="middle" class="mono text-muted" font-size="10.2">${escXml(tag)}</text>
      </g>`;
      tagX += tw + 8;
      return html;
    })
    .join('');

  const bottomRightText = p.isPrivate
    ? 'Private repo · Open ↗'
    : p.stars !== null && p.stars > 0
      ? `★ ${p.stars} · Open ↗`
      : 'Open repo ↗';

  const langBlock = p.isPrivate
    ? ''
    : p.language
      ? `<g transform="translate(${(cardW - 22 - visBadgeW - 102).toFixed(1)}, 31)">
          <circle cx="4" cy="-3.5" r="4.5" fill="${langColor}" />
          <text x="15" y="0" class="mono text-muted" font-size="11" font-weight="600">${escXml(truncate(p.language, 12))}</text>
        </g>`
      : '';

  return `<g class="proj-card" style="animation-delay:${delay}s">
    <rect x="0.5" y="0.5" width="${(cardW - 1).toFixed(1)}" height="${(cardH - 1).toFixed(1)}" rx="14" class="card-bg" />
    <!-- Subtle top corner bar -->
    <rect x="22" y="0" width="64" height="3" rx="1.5" fill="${stripeColor}" opacity="0.9" />
    <!-- Left accent stripe -->
    <rect x="0" y="24" width="3.5" height="${cardH - 48}" rx="1.75" fill="${stripeColor}" />

    <!-- Project motif watermark -->
    ${renderMotif(p.motif, cardW - 68, cardH - 64)}

    <!-- Icon square -->
    <rect x="22" y="20" width="44" height="44" rx="10" fill="var(--bg)" stroke="var(--border)" stroke-width="1" />
    ${renderIcon(p.icon, { x: 32, y: 30, size: 24, color: stripeColor })}

    <!-- Category eyebrow & visibility pill -->
    <text x="78" y="31" class="mono text-subtle" font-size="9.8" font-weight="700" letter-spacing="0.06em">${escXml(truncate(p.category, 28))}</text>

    <!-- Visibility badge top right -->
    <g transform="translate(${(cardW - 22 - visBadgeW).toFixed(1)}, 18)">
      <rect x="0" y="0" width="${visBadgeW}" height="19" rx="5" fill="${visBadgeColor}" fill-opacity="0.14" stroke="${visBadgeColor}" stroke-opacity="0.55" stroke-width="1" />
      <text x="${(visBadgeW / 2).toFixed(1)}" y="13" text-anchor="middle" class="mono" fill="${visBadgeColor}" font-size="9.2" font-weight="700" letter-spacing="0.06em">${visBadgeText}</text>
    </g>

    <!-- Title & repo path -->
    <text x="78" y="54" class="text-main" font-size="18.5" font-weight="800" letter-spacing="0.01em">${escXml(p.name)}</text>
    <text x="78" y="70" class="mono text-subtle" font-size="10.5">${escXml(truncate(p.shortPath, 46))}</text>

    <!-- Language / Private indicator -->
    ${langBlock}

    <!-- Description -->
    <text x="22" y="99" class="text-muted" font-size="12.5">${escXml(descLines[0] || '')}</text>
    ${descLines[1] ? `<text x="22" y="117" class="text-muted" font-size="12.5">${escXml(descLines[1])}</text>` : ''}

    <!-- Tags -->
    ${tagsMarkup}

    <!-- Bottom-right click affordance -->
    <text x="${(cardW - 84).toFixed(1)}" y="${cardH - 26}" text-anchor="end" class="mono ${p.isPrivate ? 'text-amber' : 'text-accent'}" font-size="10.5" font-weight="600">
      ${escXml(bottomRightText)}
    </text>
  </g>`;
}

const CARD_ANIM_CSS = `
  .proj-card {
    animation: cardRise 0.55s ease both;
  }
  @keyframes cardRise {
    0% { opacity: 0.22; transform: translateY(8px); }
    100% { opacity: 1; transform: translateY(0); }
  }
`;

/**
 * Generates the full-width Projects section heading banner (1280 × 70).
 */
export function generateProjectsHeaderSvg({ config, data, forceMode = null }) {
  const W = 1280;
  const H = 70;
  const isSample = Boolean(data?.isSample);
  const projects = resolveConfiguredProjects(config, data);
  const privateCount = projects.filter((p) => p.isPrivate).length;
  const countLabel =
    privateCount > 0
      ? `${projects.length} featured · ${projects.length - privateCount} public · ${privateCount} private`
      : `${projects.length} featured repositories`;

  const body = `
    <rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="14" class="card-bg" />
    ${sectionHeading({
      x: 28,
      y: 31,
      command: '$ ls ./featured-projects',
      subtitle: 'Explicitly curated portfolio — click any project card below to open its GitHub repository',
    })}
    ${isSample ? sampleBadge(W - 220, 24, 'SAMPLE DATA') : ''}
    <text x="${W - 28}" y="38" text-anchor="end" class="mono text-subtle" font-size="11">${escXml(countLabel)}</text>
  `;

  return svgDocument({
    width: W,
    height: H,
    title: `${config.identity.fullName} — Featured Projects Header`,
    desc: 'Section heading for the four featured GitHub projects.',
    style: buildSvgStyle(config.theme, '', forceMode),
    body,
  });
}

/**
 * Generates one standalone clickable project card SVG (628 × 184).
 */
export function generateProjectCardSvg({ project, index = 0, config, data, forceMode = null }) {
  const W = 628;
  const H = 184;
  const isSample = Boolean(data?.isSample);

  const body = `
    ${renderCardInner(project, index, W, H)}
    ${isSample ? sampleBadge(W - 102, 18, 'SAMPLE') : ''}
  `;

  return svgDocument({
    width: W,
    height: H,
    title: `${project.name} — ${project.isPrivate ? 'Private' : 'Public'} GitHub Repository`,
    desc: `${project.description} (${project.visibility} repository: ${project.shortPath})`,
    style: buildSvgStyle(config.theme, CARD_ANIM_CSS, forceMode),
    body,
  });
}

/**
 * Generates the combined 1280 × 456 overview card (kept in sync for backward compatibility).
 */
export function generateProjectsSvg({ config, data, forceMode = null }) {
  const W = 1280;
  const H = 472;
  const isSample = Boolean(data?.isSample);
  const projects = resolveConfiguredProjects(config, data);

  const padX = 28;
  const topY = 74;
  const gapX = 20;
  const gapY = 18;
  const cardW = (W - padX * 2 - gapX) / 2; // 602
  const cardH = 180;

  const cardsMarkup = projects
    .map((p, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const x = padX + col * (cardW + gapX);
      const y = topY + row * (cardH + gapY);
      return `<g transform="translate(${x.toFixed(1)}, ${y.toFixed(1)})">${renderCardInner(p, idx, cardW, cardH)}</g>`;
    })
    .join('\n');

  const body = `
    <rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="14" class="card-bg" />
    ${sectionHeading({
      x: 28,
      y: 34,
      command: '$ ls ./featured-projects',
      subtitle: 'Curated portfolio: LAST ZONE, HACKMATE AI (private), STITCH INNOVATION, and YASHI AI',
    })}
    ${isSample ? sampleBadge(W - 28, 18, 'SAMPLE DATA') : ''}
    ${cardsMarkup}
  `;

  return svgDocument({
    width: W,
    height: H,
    title: `${config.identity.fullName} — Project Portfolio`,
    desc: 'Four featured repositories: LAST ZONE, HACKMATE AI (private), STITCH INNOVATION, and YASHI AI.',
    style: buildSvgStyle(config.theme, CARD_ANIM_CSS, forceMode),
    body,
  });
}
