/**
 * CARD 6 — CONTRIBUTION STREAK (1280 × 318)
 * Full-year GitHub contribution calendar with longest streak highlighted
 * and animated day-by-day, total contributions, current/longest streak metrics,
 * month/day labels, and color legend.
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

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function generateStreakSvg({ config, data, forceMode = null }) {
  const W = 1280;
  const H = 370;
  const isSample = Boolean(data?.isSample);
  const cData = data?.contributions || { available: false, weeks: [], longestStreak: { length: 0, dates: [] }, currentStreak: { length: 0, dates: [] } };

  // ── Top 3 Metric Strip ─────────────────────────────────────────────────────
  const metricY = 66;
  const metricH = 56;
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
      sub: cData.available ? `${cData.activeDays} active days · max ${cData.maxDailyCount}/day` : 'Calendar unavailable',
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
        <text x="16" y="21" class="mono text-subtle" font-size="10" font-weight="700" letter-spacing="0.06em">${escXml(m.label)}</text>
        <text x="16" y="42" class="mono" fill="${m.accent}" font-size="19" font-weight="800">${escXml(m.value)}</text>
        <text x="${(metricW - 14).toFixed(1)}" y="41" text-anchor="end" class="mono text-muted" font-size="10.5">${escXml(m.sub)}</text>
      </g>`;
    })
    .join('\n');

  // ── Full-Year Calendar Grid (53 × 7) ───────────────────────────────────────
  const weeks = cData.weeks || [];
  const colCount = Math.max(53, weeks.length);
  const sq = 16.5;
  const gap = 4.0;
  const step = sq + gap; // 20.5
  const calW = colCount * step - gap;
  const calX = 28 + Math.round((W - 56 - 42 - calW) / 2) + 42; // centered nicely with weekday labels on left
  const calY = 152;

  const longestSet = new Map((cData.longestStreak?.dates || []).map((d, idx) => [d, idx]));
  const currentSet = new Set(cData.currentStreak?.dates || []);

  const cells = [];
  const monthLabels = [];
  let prevMonth = -1;
  let lastLabelWeek = -10;

  for (let w = 0; w < colCount; w++) {
    const week = weeks[w] || [];
    // Detect first day of a new month in this week (skip overlapping closely packed labels)
    // Prefer the majority/later day of the week so Dec 28–31 doesn't mask Jan!
    const validDays = week.filter(Boolean);
    const repDay = validDays.length >= 4 ? validDays[validDays.length - 1] : validDays[0];
    if (repDay) {
      const mIdx = new Date(`${repDay.date}T00:00:00Z`).getUTCMonth();
      if (mIdx !== prevMonth && w < colCount - 1) {
        if (w - lastLabelWeek >= 3) {
          const lx = calX + w * step;
          monthLabels.push(
            `<text x="${lx.toFixed(1)}" y="${calY - 9}" class="mono text-subtle" font-size="10.5">${MONTHS[mIdx]}</text>`
          );
          lastLabelWeek = w;
        }
        prevMonth = mIdx;
      }
    }

    for (let d = 0; d < 7; d++) {
      const day = week[d];
      const x = calX + w * step;
      const y = calY + d * step;
      if (!day) {
        cells.push(
          `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${sq}" height="${sq}" rx="3.5" fill="var(--empty)" opacity="0.22" />`
        );
        continue;
      }
      const lvl = Math.max(0, Math.min(4, day.level || 0));
      const inLongest = longestSet.has(day.date);
      const inCurrent = currentSet.has(day.date);
      if (inLongest) {
        const order = longestSet.get(day.date);
        const delay = (0.4 + order * 0.22).toFixed(2);
        cells.push(
          `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${sq}" height="${sq}" rx="3.5" fill="var(--accent)" stroke="var(--text)" stroke-width="1.4" class="streak-cell" style="animation-delay:${delay}s" />`
        );
      } else if (inCurrent) {
        cells.push(
          `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${sq}" height="${sq}" rx="3.5" fill="var(--lvl-${Math.max(2, lvl)})" stroke="var(--green)" stroke-width="1.2" />`
        );
      } else {
        cells.push(
          `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${sq}" height="${sq}" rx="3.5" fill="var(--lvl-${lvl})" />`
        );
      }
    }
  }

  // Weekday labels (Mon, Wed, Fri)
  const dayLabels = [
    { row: 1, label: 'Mon' },
    { row: 3, label: 'Wed' },
    { row: 5, label: 'Fri' },
  ]
    .map(
      (dl) =>
        `<text x="${calX - 10}" y="${(calY + dl.row * step + 12.5).toFixed(1)}" text-anchor="end" class="mono text-subtle" font-size="10">${dl.label}</text>`
    )
    .join('\n');

  // Historical summary row (real fetched years only — never fabricated)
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

  // Legend
  const legY = H - 20;
  const legendMarkup = `<g transform="translate(${W - 220}, ${legY - 9})">
    <text x="0" y="9" class="mono text-subtle" font-size="10">Less</text>
    ${[0, 1, 2, 3, 4]
      .map(
        (lvl, i) =>
          `<rect x="${32 + i * 15}" y="0" width="11" height="11" rx="2.5" fill="var(--lvl-${lvl})" />`
      )
      .join('')}
    <text x="112" y="9" class="mono text-subtle" font-size="10">More</text>
    <rect x="148" y="0" width="11" height="11" rx="2.5" fill="var(--accent)" stroke="var(--text)" stroke-width="1.1" />
    <text x="163" y="9" class="mono text-subtle" font-size="10">Best</text>
  </g>`;

  const extraCss = `
    .streak-cell {
      animation: streakGlow 2.8s ease-in-out infinite;
    }
    @keyframes streakGlow {
      0%, 100% { fill: var(--accent); stroke-opacity: 0.95; }
      50% { fill: var(--accent-bright); stroke-opacity: 0.45; }
    }
  `;

  const body = `
    <rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="14" class="card-bg" />
    ${sectionHeading({
      x: 28,
      y: 32,
      command: '$ git shortlog --streak',
      subtitle: 'Contribution calendar with calculated daily streaks (UTC days)',
    })}
    ${isSample ? sampleBadge(W - 28, 18, 'SAMPLE DATA') : ''}

    ${metricsMarkup}

    <!-- Calendar container -->
    ${monthLabels.join('\n')}
    ${dayLabels}
    ${cells.join('\n')}

    <!-- Historical yearly summary (real fetched years) -->
    ${historyText ? `<text x="28" y="${legY - 22}" class="mono text-muted" font-size="10.6">${escXml(historyText)}</text>` : ''}

    <!-- Footnote & Legend -->
    <text x="28" y="${legY}" class="mono text-subtle" font-size="10">
      Streak rule: consecutive UTC days with ≥ 1 contribution; active days ≠ total contributions.
    </text>
    ${legendMarkup}
  `;

  return svgDocument({
    width: W,
    height: H,
    title: `${config.identity.fullName} — Contribution Streak`,
    desc: 'Full-year GitHub contribution calendar highlighting total contributions, longest streak, and current streak.',
    style: buildSvgStyle(config.theme, extraCss, forceMode),
    body,
  });
}
