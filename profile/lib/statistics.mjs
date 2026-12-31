/**
 * Computes logarithmic tower heights for the GitHub statistics card.
 * Logarithmic scaling prevents huge commit totals from crushing smaller
 * metrics (stars, PRs, issues) into invisible slivers.
 */

export function computeLogTowerBlocks(metrics, maxBlocks = 12) {
  const validValues = metrics
    .map((m) => (typeof m.value === 'number' && Number.isFinite(m.value) && m.value > 0 ? m.value : 0))
    .filter((v) => v > 0);

  const maxLog = validValues.length > 0 ? Math.max(...validValues.map((v) => Math.log10(v + 1))) : 1;

  return metrics.map((m) => {
    const hasValue = typeof m.value === 'number' && Number.isFinite(m.value);
    if (!hasValue) {
      return { ...m, blocks: 0, available: false };
    }
    if (m.value <= 0) {
      return { ...m, blocks: 0, available: true };
    }
    const ratio = Math.log10(m.value + 1) / Math.max(maxLog, 0.3);
    // Guarantee every non-zero stat renders at least 2 visible stacked squares
    const blocks = Math.max(2, Math.min(maxBlocks, Math.round(ratio * maxBlocks)));
    return { ...m, blocks, available: true };
  });
}
