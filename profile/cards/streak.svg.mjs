/**
 * CARD 6 — CONTRIBUTION STREAK SUMMARY (1280 × 178)
 * Compact streak & activity summary without the duplicate 53×7 calendar grid
 * (GitHub already renders the native contribution graph right below the README).
 *
 * Keeps:
 *   - Total contributions (1y) + active days + max/day
 *   - Longest streak + exact date range
 *   - Current streak + active date range / First & Last active dates
 *   - Historical yearly summary & counting convention note
 */

import { buildSvgStyle } from '../lib/theme.mjs';
import {
  escXml,
  sectionHeading,
  sampleBadge,
  svgDocument,
  formatShortNumber,
  formatDateShort,
  formatMonthDay,
} from '../lib/svg-utils.mjs';

export function generateStreakSvg({ config, data, forceMode = null }) {
  const W = 1280;
  const H = 178;
  const isSample = Boolean(data?.isSample);
  const cData = data?.contributions || {
    available: false,
    longestStreak: { length: 0, dates: [] },
    currentStreak: { length: 0, dates: [] },
  };

  // ── 3 Metric Summary Boxes ─────────────────────────────────────────────────
  const metricY = 66;
  const metricH = 60;
  const metricGap = 16;
  const metricW = (W - 56 - metricGap * 2) / 3;

  const longestRange =
    cData.longestStreak?.startDate && cData.longestStreak?.endDate
      ? `${formatMonthDay(cData.longestStreak.startDate)} – ${formatDateShort(cData.longestStreak.endDate)}`
      : 'No streak recorded';

  const currentRange =
    cData.currentStreak?.length > 0 && cData.currentStreak?.startDate
      ? `${formatMonthDay(cData.currentStreak.startDate)} – ${formatMonthDay(cData.currentStreak.endDate)}`
      : cData.available
        ? 'No active streak today'
        : 'Unavailable';

  const firstLast =
    cData.firstActiveDate && cData.lastActiveDate
      ? `First: ${formatMonthDay(cData.firstActiveDate)} · Last: ${formatMonthDay(cData.lastActiveDate)}`
      : '';

  const summaryBoxes = [
    {
      label: 'TOTAL CONTRIBUTIONS (1Y)',
      value: cData.available ? formatShortNumber(cData.totalContributions) : 'N/A',
      sub: cData.available ? `${cData.activeDays} active days · max ${cData.maxDailyCount}/day` : 'Unavailable',
      accent: 'var(--text)',
      bar: 'var(--lvl-2)',
    },
    {
      label: 'LONGEST STREAK',
      value: cData.available ? `${cData.longestStreak.length} ${cData.longestStreak.length === 1 ? 'day' : 'days'}` : 'N/A',
      sub: cData.available ? longestRange : 'Unavailable',
      accent: 'var(--accent)',
      bar: 'var(--accent)',
    },
    {
      label: 'CURRENT STREAK',
      value: cData.available ? `${cData.currentStreak.length} ${cData.currentStreak.length === 1 ? 'day' : 'days'}` : 'N/A',
      sub: cData.currentStreak?.length > 0 ? currentRange : (firstLast || currentRange),
      accent: cData.currentStreak?.length > 0 ? 'var(--green)' : 'var(--text)',
      bar: cData.currentStreak?.length > 0 ? 'var(--green)' : 'var(--lvl-1)',
    },
  ];

  const metricsMarkup = summaryBoxes
    .map((m, i) => {
      const x = 28 + i * (metricW + metricGap);
      return `<g transform="translate(${x.toFixed(1)}, ${metricY})">
        <rect x="0" y="0" width="${metricW.toFixed(1)}" height="${metricH}" rx="9" class="card-alt" />
        <rect x="0" y="10" width="3.5" height="${metricH - 20}" rx="1.75" fill="${m.bar}" />
        <text x="16" y="22" class="mono text-subtle" font-size="10.2" font-weight="700" letter-spacing="0.06em">${escXml(m.label)}</text>
        <text x="16" y="45" class="mono" fill="${m.accent}" font-size="20" font-weight="800">${escXml(m.value)}</text>
        <text x="${(metricW - 14).toFixed(1)}" y="44" text-anchor="end" class="mono text-muted" font-size="10.8">${escXml(m.sub)}</text>
      </g>`;
    })
    .join('\n');

  // ── Historical yearly summary (real fetched years only) ────────────────────
  const historyList = Array.isArray(cData.history) ? cData.history : [];
  const historyText =
    historyList.length > 0
      ? `History: ${historyList
          .map(
            (h) =>
              `${h.year}: ${h.totalContributions} ${h.totalContributions === 1 ? 'contrib' : 'contribs'} (${h.activeDays} active ${h.activeDays === 1 ? 'day' : 'days'})`
          )
          .join('  ·  ')}${cData.allTimeActiveDays ? `  |  Total active days: ${cData.allTimeActiveDays}` : ''}`
      : firstLast
        ? `Window active range: ${firstLast}  ·  Active days = days with ≥ 1 contribution`
        : '';

  const body = `
    <rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="14" class="card-bg" />
    ${sectionHeading({
      x: 28,
      y: 32,
      command: '$ git shortlog --streak',
      subtitle: 'Contribution totals & daily streaks (UTC days) — see GitHub graph below for calendar grid',
    })}
    ${isSample ? sampleBadge(W - 28, 18, 'SAMPLE DATA') : `<text x="${W - 28}" y="32" text-anchor="end" class="mono text-accent" font-size="11" font-weight="600">View GitHub activity ↗</text>`}

    ${metricsMarkup}

    ${historyText ? `<text x="28" y="148" class="mono text-muted" font-size="10.6">${escXml(historyText)}</text>` : ''}
    <text x="28" y="164" class="mono text-subtle" font-size="10">
      Streak rule: consecutive UTC days with ≥ 1 contribution; active days ≠ total contributions.
    </text>
  `;

  return svgDocument({
    width: W,
    height: H,
    title: `${config.identity.fullName} — Contribution Streak`,
    desc: 'Compact GitHub contribution summary displaying total contributions, active days, longest streak, current streak, and historical yearly counts.',
    style: buildSvgStyle(config.theme, '', forceMode),
    body,
  });
}
