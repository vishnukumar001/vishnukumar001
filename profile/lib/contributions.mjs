/**
 * Contribution calendar parser and streak calculator.
 *
 * Counting convention (documented in README & docs):
 * - Dates are normalized UTC calendar days (`YYYY-MM-DD`).
 * - A day counts as active if `count >= 1`.
 * - Longest streak: longest consecutive run of active days inside the window.
 * - Current streak: consecutive active days ending today; if today has 0
 *   contributions, the streak stays alive through yesterday (common GitHub
 *   streak convention) until midnight UTC passes without a contribution.
 */

export function parseContributionsHtml(html) {
  const idMap = new Map();
  const tdRe = /<td\b[^>]*>/g;
  let m;
  while ((m = tdRe.exec(html))) {
    const tag = m[0];
    if (!tag.includes('ContributionCalendar-day')) continue;
    const dateMatch = tag.match(/data-date="(\d{4}-\d{2}-\d{2})"/);
    const idMatch = tag.match(/id="([^"]+)"/);
    const levelMatch = tag.match(/data-level="([0-4])"/);
    if (!dateMatch || !idMatch) continue;
    idMap.set(idMatch[1], {
      date: dateMatch[1],
      level: levelMatch ? Number(levelMatch[1]) : 0,
      count: 0,
    });
  }

  const tipRe = /<tool-tip\b[^>]*for="([^"]+)"[^>]*>([\s\S]*?)<\/tool-tip>/g;
  while ((m = tipRe.exec(html))) {
    const entry = idMap.get(m[1]);
    if (!entry) continue;
    const text = m[2].replace(/<[^>]+>/g, '').trim();
    const countMatch = text.match(/(\d[\d,]*)\s+contribution/i);
    entry.count = countMatch ? Number(countMatch[1].replaceAll(',', '')) : 0;
  }

  const days = [...idMap.values()].sort((a, b) => a.date.localeCompare(b.date));
  if (days.length === 0) return null;
  return days;
}

export function normalizeGraphQLCalendar(calendar) {
  if (!calendar?.weeks) return null;
  const levelMap = {
    NONE: 0,
    FIRST_QUARTILE: 1,
    SECOND_QUARTILE: 2,
    THIRD_QUARTILE: 3,
    FOURTH_QUARTILE: 4,
  };
  const days = [];
  for (const week of calendar.weeks) {
    for (const day of week.contributionDays || []) {
      days.push({
        date: day.date,
        count: Number(day.contributionCount || 0),
        level:
          typeof day.contributionLevel === 'string'
            ? (levelMap[day.contributionLevel] ?? 0)
            : Number(day.contributionCount > 0 ? Math.min(4, Math.ceil(day.contributionCount / 3)) : 0),
      });
    }
  }
  days.sort((a, b) => a.date.localeCompare(b.date));
  return days;
}

function addDaysUtc(isoDate, delta) {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}

/**
 * Computes full streak metrics and 7-row calendar weeks matrix.
 */
export function computeStreaks(days, referenceDate = null) {
  if (!Array.isArray(days) || days.length === 0) {
    return {
      available: false,
      totalContributions: 0,
      totalCalendarDays: 0,
      activeDays: 0,
      maxDailyCount: 0,
      startDate: null,
      endDate: null,
      firstActiveDate: null,
      lastActiveDate: null,
      currentStreak: { length: 0, startDate: null, endDate: null, dates: [] },
      longestStreak: { length: 0, startDate: null, endDate: null, dates: [] },
      weeks: [],
      days: [],
      history: [],
      allTimeTotal: 0,
      allTimeActiveDays: 0,
      convention: 'UTC calendar days with >= 1 contribution; current streak allows today to remain open.',
    };
  }

  const sorted = [...days].sort((a, b) => a.date.localeCompare(b.date));
  const map = new Map(sorted.map((d) => [d.date, d]));
  const totalContributions = sorted.reduce((s, d) => s + (d.count || 0), 0);
  const activeList = sorted.filter((d) => (d.count || 0) > 0);
  const activeDays = activeList.length;
  const firstActiveDate = activeList[0]?.date || null;
  const lastActiveDate = activeList[activeList.length - 1]?.date || null;
  const maxDailyCount = sorted.reduce((m, d) => Math.max(m, d.count || 0), 0);

  // Longest streak
  let longest = { length: 0, startDate: null, endDate: null, dates: [] };
  let run = [];
  for (let i = 0; i < sorted.length; i++) {
    const day = sorted[i];
    if (day.count > 0) {
      if (run.length === 0 || addDaysUtc(run[run.length - 1], 1) === day.date) {
        run.push(day.date);
      } else {
        run = [day.date];
      }
      if (run.length >= longest.length) {
        longest = {
          length: run.length,
          startDate: run[0],
          endDate: run[run.length - 1],
          dates: [...run],
        };
      }
    } else {
      run = [];
    }
  }

  // Current streak (anchored at latest date in window / referenceDate)
  const lastDate = referenceDate && map.has(referenceDate) ? referenceDate : sorted[sorted.length - 1].date;
  let cursor = lastDate;
  if ((map.get(cursor)?.count || 0) === 0) {
    const yesterday = addDaysUtc(cursor, -1);
    if ((map.get(yesterday)?.count || 0) > 0) {
      cursor = yesterday;
    }
  }

  const currentDates = [];
  while (map.has(cursor) && (map.get(cursor).count || 0) > 0) {
    currentDates.push(cursor);
    cursor = addDaysUtc(cursor, -1);
  }
  currentDates.reverse();

  const currentStreak = {
    length: currentDates.length,
    startDate: currentDates[0] || null,
    endDate: currentDates[currentDates.length - 1] || null,
    dates: currentDates,
  };

  // Group into Sunday-indexed calendar weeks (53 columns max)
  const firstDow = new Date(`${sorted[0].date}T00:00:00Z`).getUTCDay();
  const padded = [
    ...Array.from({ length: firstDow }, () => null),
    ...sorted,
  ];
  const weeks = [];
  for (let i = 0; i < padded.length; i += 7) {
    const week = padded.slice(i, i + 7);
    while (week.length < 7) week.push(null);
    weeks.push(week);
  }

  return {
    available: true,
    totalContributions,
    totalCalendarDays: sorted.length,
    activeDays,
    maxDailyCount,
    startDate: sorted[0].date,
    endDate: sorted[sorted.length - 1].date,
    firstActiveDate,
    lastActiveDate,
    currentStreak,
    longestStreak: longest,
    weeks,
    days: sorted,
    history: [],
    allTimeTotal: totalContributions,
    allTimeActiveDays: activeDays,
    convention: 'UTC calendar days with >= 1 contribution; current streak allows today to remain open.',
  };
}

/**
 * Summarizes one calendar year's fetched daily contribution records.
 */
export function summarizeYear(year, days) {
  if (!Array.isArray(days) || days.length === 0) return null;
  const s = computeStreaks(days);
  return {
    year,
    totalContributions: s.totalContributions,
    activeDays: s.activeDays,
    firstActiveDate: s.firstActiveDate,
    lastActiveDate: s.lastActiveDate,
    longestStreak: s.longestStreak.length,
  };
}
