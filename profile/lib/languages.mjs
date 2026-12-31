/**
 * Aggregates GitHub repository language bytes into exact 100-square distributions
 * using Hamilton's largest-remainder apportionment so the 10×10 grid always sums to 100.
 *
 * NOTE: GitHub language statistics measure detected source-code bytes across
 * public non-fork repositories — NOT time spent programming or commit volume.
 */

import { getLanguageColor } from './theme.mjs';

export function computeLanguageDistribution(repoLanguagesMap, { maxNamed = 7 } = {}) {
  const totals = new Map();
  for (const [, langObj] of Object.entries(repoLanguagesMap || {})) {
    if (!langObj || typeof langObj !== 'object') continue;
    for (const [lang, bytes] of Object.entries(langObj)) {
      const n = Number(bytes || 0);
      if (n <= 0) continue;
      totals.set(lang, (totals.get(lang) || 0) + n);
    }
  }

  const grandTotal = [...totals.values()].reduce((s, v) => s + v, 0);
  if (grandTotal <= 0) {
    return {
      available: false,
      totalBytes: 0,
      basis: 'detected code bytes',
      languages: [],
      squares: Array(100).fill(null),
    };
  }

  const sorted = [...totals.entries()].sort((a, b) => b[1] - a[1]);
  let buckets = sorted.slice(0, maxNamed).map(([name, bytes]) => ({ name, bytes }));
  const remainder = sorted.slice(maxNamed);
  if (remainder.length > 0) {
    const otherBytes = remainder.reduce((s, [, b]) => s + b, 0);
    if (otherBytes > 0) buckets.push({ name: 'Other', bytes: otherBytes });
  }

  // Exact percentages + Hamilton apportionment to 100 integer squares
  const exact = buckets.map((b, idx) => {
    const pct = (b.bytes / grandTotal) * 100;
    const base = Math.floor(pct);
    return {
      ...b,
      pct,
      squares: base,
      frac: pct - base,
      color: getLanguageColor(b.name, idx),
    };
  });

  let assigned = exact.reduce((s, b) => s + b.squares, 0);
  const byFrac = [...exact].sort((a, b) => b.frac - a.frac);
  let i = 0;
  while (assigned < 100 && byFrac.length > 0) {
    byFrac[i % byFrac.length].squares += 1;
    assigned += 1;
    i += 1;
  }

  // Build ordered 100-square array (grouped neatly by language share)
  const squares = [];
  for (const lang of exact) {
    for (let k = 0; k < lang.squares; k++) {
      squares.push({ name: lang.name, color: lang.color });
    }
  }
  while (squares.length < 100) squares.push({ name: 'Other', color: '#8B949E' });

  return {
    available: true,
    totalBytes: grandTotal,
    basis: 'detected code bytes',
    languages: exact.map(({ name, bytes, pct, squares: count, color }) => ({
      name,
      bytes,
      pct: Number(pct.toFixed(1)),
      squares: count,
      color,
    })),
    squares: squares.slice(0, 100),
  };
}
