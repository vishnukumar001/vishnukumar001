/**
 * Shared SVG construction utilities: XML escaping, deterministic PRNG,
 * card shell, sample-data pill, wrapping, and safe truncation.
 */

export function escXml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

export function truncate(str, maxLen) {
  const s = String(str ?? '').trim();
  if (s.length <= maxLen) return s;
  return `${s.slice(0, Math.max(0, maxLen - 1)).trimEnd()}…`;
}

export function wrapText(text, maxChars = 40, maxLines = 2) {
  const words = String(text ?? '').trim().split(/\s+/).filter(Boolean);
  const lines = [];
  let current = '';
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxChars) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      if (lines.length >= maxLines - 1) {
        const remaining = [word, ...words.slice(words.indexOf(word) + 1)].join(' ');
        current = truncate(remaining, maxChars);
        break;
      }
      current = word;
    }
  }
  if (current && lines.length < maxLines) lines.push(current);
  return lines;
}

/**
 * Deterministic PRNG (Mulberry32) so regenerated SVGs don't produce noisy git diffs.
 */
export function createRng(seed = 20261227) {
  let state = seed >>> 0;
  return () => {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function seedFromString(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function sampleBadge(x, y, label = 'SAMPLE DATA') {
  const width = Math.max(84, label.length * 7.2 + 16);
  return `<g transform="translate(${x - width}, ${y})">
    <rect x="0" y="0" width="${width.toFixed(1)}" height="20" rx="5" class="sample-badge-bg" />
    <text x="${(width / 2).toFixed(1)}" y="13.5" text-anchor="middle" class="sample-badge-text">${escXml(label)}</text>
  </g>`;
}

export function sectionHeading({ x = 28, y = 32, command, subtitle = '' }) {
  const sq = `<rect x="${x}" y="${y - 10}" width="10" height="10" rx="2" fill="var(--accent)" />`;
  const cmd = `<text x="${x + 18}" y="${y}" class="mono text-main" font-size="13" font-weight="700" letter-spacing="0.04em">${escXml(command)}</text>`;
  const sub = subtitle
    ? `<text x="${x + 18}" y="${y + 18}" class="text-muted" font-size="12">${escXml(subtitle)}</text>`
    : '';
  return `${sq}${cmd}${sub}`;
}

export function svgDocument({ width, height, title, desc, style, body, extraAttrs = '' }) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" fill="none" role="img" aria-label="${escXml(title)}"${extraAttrs ? ' ' + extraAttrs : ''}>
  <title>${escXml(title)}</title>
  <desc>${escXml(desc)}</desc>
  ${style}
  ${body}
</svg>
`;
}

export function formatShortNumber(n) {
  if (n === null || n === undefined || Number.isNaN(n)) return 'N/A';
  if (n >= 1000000) return `${(n / 1000000).toFixed(1).replace(/\.0$/, '')}M`;
  if (n >= 10000) return `${(n / 1000).toFixed(1).replace(/\.0$/, '')}k`;
  return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

export function formatDateShort(iso) {
  if (!iso) return '—';
  const d = new Date(iso.length === 10 ? `${iso}T00:00:00Z` : iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function formatMonthDay(iso) {
  if (!iso) return '—';
  const d = new Date(iso.length === 10 ? `${iso}T00:00:00Z` : iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
}
