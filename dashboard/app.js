const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const state = {
  data: null,
  dayMap: new Map(),
  selectedDate: null,
  repoQuery: '',
};

const el = (id) => document.getElementById(id);

function esc(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function fmtDate(iso) {
  if (!iso) return '—';
  const d = new Date(`${iso}T00:00:00Z`);
  return d.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

function fmtShort(iso) {
  if (!iso) return '—';
  const d = new Date(`${iso}T00:00:00Z`);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
}

function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  localStorage.setItem('contrib-theme', theme);
  el('btn-theme').textContent = theme === 'dark' ? 'Light Mode' : 'Dark Mode';
}

function initTheme() {
  const qp = new URLSearchParams(location.search).get('theme');
  const saved = localStorage.getItem('contrib-theme');
  const sysDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  applyTheme(qp === 'light' || qp === 'dark' ? qp : (saved || (sysDark ? 'dark' : 'light')));
  el('btn-theme').addEventListener('click', () => {
    applyTheme(document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark');
  });
}

function renderSummary(data) {
  const s = data.summary;
  const bt = s.breakdownTotals || {};
  const longestSub = s.longestStreak.startDate
    ? `${fmtShort(s.longestStreak.startDate)} – ${fmtShort(s.longestStreak.endDate)}`
    : 'No streak yet';
  const currentSub = s.currentStreak.length > 0
    ? `${fmtShort(s.currentStreak.startDate)} – ${fmtShort(s.currentStreak.endDate)}`
    : (s.firstActiveDate ? `First: ${fmtShort(s.firstActiveDate)} · Last: ${fmtShort(s.lastActiveDate)}` : 'No active streak');

  const cards = [
    {
      label: 'Total Contributions (1y)',
      value: s.totalContributions,
      sub: `${s.activeDays} active days · ${bt.commits || 0} commits · ${bt.reposCreated || 0} new repos`,
      cls: 'neutral',
    },
    {
      label: 'Longest Streak',
      value: `${s.longestStreak.length} ${s.longestStreak.length === 1 ? 'day' : 'days'}`,
      sub: longestSub,
      cls: 'accent',
    },
    {
      label: 'Current Streak',
      value: `${s.currentStreak.length} ${s.currentStreak.length === 1 ? 'day' : 'days'}`,
      sub: currentSub,
      cls: s.currentStreak.length > 0 ? 'green' : 'neutral',
    },
    {
      label: 'Peak Single Day',
      value: s.maxDailyCount,
      sub: `${bt.pullRequests || 0} PRs · ${bt.issues || 0} issues · ${bt.reviews || 0} reviews`,
      cls: 'neutral',
    },
  ];

  el('summary-grid').innerHTML = cards
    .map(
      (c) => `<article class="stat-card ${c.cls}">
        <div class="stat-label">${esc(c.label)}</div>
        <div class="stat-val">${esc(c.value)}</div>
        <div class="stat-sub">${esc(c.sub)}</div>
      </article>`
    )
    .join('');

  if (Array.isArray(s.history) && s.history.length > 0) {
    el('history-strip').textContent =
      'History: ' +
      s.history
        .map(
          (h) =>
            `${h.year}: ${h.totalContributions} ${h.totalContributions === 1 ? 'contrib' : 'contribs'} (${h.activeDays} active ${h.activeDays === 1 ? 'day' : 'days'})`
        )
        .join(' · ');
  }
}

function showTooltip(btn, d) {
  const tip = el('tooltip');
  const label = d.total === 1 ? '1 contribution' : `${d.total} contributions`;
  tip.innerHTML = `<strong>${esc(d.date)}</strong> · ${esc(label)}`;
  tip.hidden = false;
  const r = btn.getBoundingClientRect();
  const tw = tip.offsetWidth;
  const left = Math.min(window.innerWidth - tw - 12, Math.max(12, r.left + r.width / 2 - tw / 2));
  const top = Math.max(8, r.top - tip.offsetHeight - 8);
  tip.style.left = `${left}px`;
  tip.style.top = `${top}px`;
}

function hideTooltip() {
  el('tooltip').hidden = true;
}

function renderCalendar(data) {
  const days = data.days || [];
  if (days.length === 0) return;
  const longestSet = new Set(data.summary.longestStreak?.dates || []);

  const firstDow = new Date(`${days[0].date}T00:00:00Z`).getUTCDay();
  const padded = [...Array(firstDow).fill(null), ...days];
  while (padded.length % 7 !== 0) padded.push(null);
  const weekCount = padded.length / 7;

  // Month labels
  const monthRow = el('month-row');
  monthRow.style.gridTemplateColumns = `repeat(${weekCount}, 15px)`;
  const mCells = [];
  let prevM = -1;
  let lastW = -10;
  for (let w = 0; w < weekCount; w++) {
    const slice = padded.slice(w * 7, w * 7 + 7).filter(Boolean);
    const rep = slice.length >= 4 ? slice[slice.length - 1] : slice[0];
    let text = '';
    if (rep) {
      const mIdx = new Date(`${rep.date}T00:00:00Z`).getUTCMonth();
      if (mIdx !== prevM && w < weekCount - 1) {
        if (w - lastW >= 3) {
          text = MONTHS[mIdx];
          lastW = w;
        }
        prevM = mIdx;
      }
    }
    mCells.push(`<span>${text}</span>`);
  }
  monthRow.innerHTML = mCells.join('');

  // Day squares
  const grid = el('cal-grid');
  grid.innerHTML = '';
  for (const d of padded) {
    const btn = document.createElement('button');
    btn.type = 'button';
    if (!d) {
      btn.className = 'day-btn pad';
      btn.tabIndex = -1;
      btn.setAttribute('aria-hidden', 'true');
      grid.appendChild(btn);
      continue;
    }
    const lvl = Math.max(0, Math.min(4, d.level || 0));
    btn.className = `day-btn lvl-${lvl}${longestSet.has(d.date) ? ' best' : ''}`;
    btn.dataset.date = d.date;
    btn.setAttribute(
      'aria-label',
      `${d.date}: ${d.total} ${d.total === 1 ? 'contribution' : 'contributions'}`
    );
    btn.addEventListener('mouseenter', () => showTooltip(btn, d));
    btn.addEventListener('focus', () => showTooltip(btn, d));
    btn.addEventListener('mouseleave', hideTooltip);
    btn.addEventListener('blur', hideTooltip);
    btn.addEventListener('click', () => selectDate(d.date, true));
    grid.appendChild(btn);
  }
}

function repoBreakdownRow(r) {
  const parts = [];
  if (r.commits) parts.push(`${r.commits} ${r.commits === 1 ? 'commit' : 'commits'}`);
  if (r.pullRequests) parts.push(`${r.pullRequests} PR${r.pullRequests === 1 ? '' : 's'}`);
  if (r.issues) parts.push(`${r.issues} issue${r.issues === 1 ? '' : 's'}`);
  if (r.reviews) parts.push(`${r.reviews} review${r.reviews === 1 ? '' : 's'}`);
  if (r.reposCreated) parts.push(`${r.reposCreated} new repo`);
  const titleHtml =
    !r.isPrivate && r.url
      ? `<a class="repo-name" href="${esc(r.url)}" target="_blank" rel="noreferrer">${esc(r.name)} ↗</a>`
      : `<span class="repo-name">${esc(r.name)}</span>`;
  return `<div class="repo-item">
    <div>
      ${titleHtml}
      <div class="repo-meta">${esc(parts.join(' · ') || 'Activity recorded')}</div>
    </div>
    <div class="repo-count">${r.total}</div>
  </div>`;
}

function selectDate(date, updateUrl = false) {
  const d = state.dayMap.get(date);
  if (!d) return;
  state.selectedDate = date;
  el('date-picker').value = date;
  el('selected-date-label').textContent = fmtDate(date);

  document.querySelectorAll('.day-btn.selected').forEach((b) => b.classList.remove('selected'));
  const activeBtn = document.querySelector(`.day-btn[data-date="${date}"]`);
  if (activeBtn) activeBtn.classList.add('selected');

  if (updateUrl) {
    const url = new URL(location.href);
    url.searchParams.set('date', date);
    history.replaceState(null, '', url);
  }

  const ghOverviewUrl = `https://github.com/${encodeURIComponent(state.data.username)}?tab=overview&from=${date}&to=${date}`;

  if (d.total === 0) {
    el('day-detail-body').innerHTML = `
      <div class="day-hero">
        <div>
          <div class="stat-label">Total Daily Contributions</div>
          <div class="day-total zero">0</div>
        </div>
        <span class="metric-pill">Level 0 · Inactive day</span>
      </div>
      <div class="empty-state">
        No GitHub contributions were recorded on <strong>${esc(date)}</strong>.
        <br />
        <a class="gh-date-link" href="${esc(ghOverviewUrl)}" target="_blank" rel="noreferrer">View this date on GitHub ↗</a>
      </div>`;
    return;
  }

  const unattribPill =
    d.unattributed > 0
      ? `<span class="metric-pill">Unattributed / private: <strong>${d.unattributed}</strong></span>`
      : '';

  const reposHtml =
    d.repositories.length > 0
      ? `<div class="repo-list">${d.repositories.map(repoBreakdownRow).join('')}</div>`
      : `<div class="empty-state">Detailed repository attribution unavailable for this date (${esc(state.data.coverage)}).</div>`;

  el('day-detail-body').innerHTML = `
    <div class="day-hero">
      <div>
        <div class="stat-label">Total Daily Contributions</div>
        <div class="day-total">${d.total}</div>
      </div>
      <span class="metric-pill">Intensity level <strong>${d.level}/4</strong></span>
    </div>
    <div class="pill-row">
      <span class="metric-pill">Commits: <strong>${d.commits}</strong></span>
      <span class="metric-pill">PRs: <strong>${d.pullRequests}</strong></span>
      <span class="metric-pill">Issues: <strong>${d.issues}</strong></span>
      <span class="metric-pill">Reviews: <strong>${d.reviews}</strong></span>
      <span class="metric-pill">New repos: <strong>${d.reposCreated}</strong></span>
      ${unattribPill}
    </div>
    ${reposHtml}
    <a class="gh-date-link" href="${esc(ghOverviewUrl)}" target="_blank" rel="noreferrer">Open ${esc(date)} activity on GitHub ↗</a>
  `;
}

function renderRepoList() {
  const q = state.repoQuery.trim().toLowerCase();
  const repos = (state.data?.repositories || []).filter((r) => !q || r.name.toLowerCase().includes(q));
  if (repos.length === 0) {
    el('repo-summary-list').innerHTML = `<div class="empty-state">No repositories match "${esc(state.repoQuery)}".</div>`;
    return;
  }
  el('repo-summary-list').innerHTML = repos.map(repoBreakdownRow).join('');
}

async function main() {
  initTheme();
  try {
    const res = await fetch('./data/contributions.json', { cache: 'no-store' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    state.data = data;
    state.dayMap = new Map((data.days || []).map((d) => [d.date, d]));

    el('coverage-badge').textContent = `source: ${data.coverage} · ${data.days.length} days tracked`;
    el('convention-note').textContent = `Counting rule: ${data.convention}`;
    el('privacy-note').textContent = data.privacyNote;
    el('updated-note').textContent = `Last refreshed: ${data.fetchedAt}`;

    if (data.summary.startDate && data.summary.endDate) {
      el('date-picker').min = data.summary.startDate;
      el('date-picker').max = data.summary.endDate;
    }

    renderSummary(data);
    renderCalendar(data);
    renderRepoList();

    el('date-picker').addEventListener('change', (e) => {
      if (state.dayMap.has(e.target.value)) selectDate(e.target.value, true);
    });
    el('repo-filter').addEventListener('input', (e) => {
      state.repoQuery = e.target.value;
      renderRepoList();
    });
    el('btn-peak-day').addEventListener('click', () => {
      const peak = [...data.days].sort((a, b) => b.total - a.total || b.date.localeCompare(a.date))[0];
      if (peak) selectDate(peak.date, true);
    });
    el('btn-latest-day').addEventListener('click', () => {
      const latest = data.summary.lastActiveDate || data.summary.endDate;
      if (latest) selectDate(latest, true);
    });
    el('btn-today').addEventListener('click', () => {
      if (data.summary.endDate) selectDate(data.summary.endDate, true);
    });

    const qpDate = new URLSearchParams(location.search).get('date');
    const initialDate =
      qpDate && state.dayMap.has(qpDate)
        ? qpDate
        : (data.summary.lastActiveDate || data.summary.endDate);
    if (initialDate) selectDate(initialDate, false);
  } catch (err) {
    el('coverage-badge').textContent = 'Failed to load contribution data';
    el('day-detail-body').innerHTML = `<div class="empty-state">Unable to load <code>./data/contributions.json</code> (${esc(err.message)}). Run <code>npm run fetch</code> to generate it.</div>`;
  }
}

main();
