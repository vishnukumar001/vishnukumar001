/**
 * CARD 9 — FOOTER / BUILD STATUS (1280 × 126)
 * Animated contribution-square progress sequence representing the README
 * generation pipeline, ending with "Everything up-to-date."
 * Clearly framed as a visual build simulation (not live GitHub push telemetry).
 */

import { buildSvgStyle } from '../lib/theme.mjs';
import { escXml, svgDocument } from '../lib/svg-utils.mjs';

export function generateFooterSvg({ config, data, forceMode = null }) {
  const W = 1280;
  const H = 126;
  const totalSquares = 32;
  const sq = 15;
  const gap = 5;
  const step = sq + gap;
  const barX = 28;
  const barY = 58;

  const progressRects = Array.from({ length: totalSquares }, (_, i) => {
    const x = barX + i * step;
    const delay = (0.1 + i * 0.08).toFixed(2);
    const lvl = i < 8 ? 1 : i < 16 ? 2 : i < 24 ? 3 : 4;
    return `<rect x="${x}" y="${barY}" width="${sq}" height="${sq}" rx="3" fill="var(--lvl-${lvl})" class="prog-sq" style="animation-delay:${delay}s" />`;
  }).join('\n');

  const stages = [
    { x: 28, label: '01 fetch github data' },
    { x: 186, label: '02 render 9 svg cards' },
    { x: 356, label: '03 update readme assets' },
    { x: 540, label: '04 verify output' },
  ]
    .map(
      (st) =>
        `<text x="${st.x}" y="98" class="mono text-subtle" font-size="10.5">${escXml(st.label)}</text>`
    )
    .join('\n');

  const updatedDate = data?.fetchedAt ? data.fetchedAt.slice(0, 10) : '—';
  const modeNote = data?.isSample ? 'SAMPLE PREVIEW' : `data snapshot: ${updatedDate}`;

  const extraCss = `
    .prog-sq {
      animation: fillStep 5.5s ease-in-out infinite;
    }
    @keyframes fillStep {
      0%, 100% { opacity: 1; }
      10% { opacity: 0.25; }
      28%, 85% { opacity: 1; }
    }
    .status-ok {
      animation: okPulse 3.2s ease-in-out infinite;
    }
    @keyframes okPulse {
      0%, 100% { opacity: 1; }
      50% { opacity: 0.55; }
    }
  `;

  const body = `
    <rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="14" class="card-bg" />

    <!-- Header command line -->
    <rect x="28" y="23" width="10" height="10" rx="2" fill="var(--green)" class="status-ok" />
    <text x="46" y="32" class="mono text-main" font-size="12.5" font-weight="700">
      $ npm run build &amp;&amp; npm run validate
    </text>
    <text x="${W - 28}" y="32" text-anchor="end" class="mono text-green" font-size="13" font-weight="700">
      Everything up-to-date.
    </text>

    <!-- Animated square progress bar -->
    ${progressRects}

    <!-- Pipeline right metadata -->
    <text x="${W - 28}" y="${barY + 12}" text-anchor="end" class="mono text-muted" font-size="11.5">
      9/9 cards · SVG · ${escXml(modeNote)}
    </text>

    <!-- Stage labels -->
    ${stages}

    <!-- Honest disclaimer -->
    <text x="${W - 28}" y="98" text-anchor="end" class="mono text-subtle" font-size="10">
      Visual build simulation · customizable via profile/config.json · GitHub Actions daily refresh
    </text>
  `;

  return svgDocument({
    width: W,
    height: H,
    title: `${config.identity.fullName} — Build Status Footer`,
    desc: 'Simulated contribution-square build progress bar ending with Everything up-to-date.',
    style: buildSvgStyle(config.theme, extraCss, forceMode),
    body,
  });
}
