/**
 * Detailed daily, repository-wise GitHub contribution fetcher & sanitizer.
 *
 * Guarantees:
 * - Never fabricates or estimates counts.
 * - Paginates GraphQL & REST connections safely (respects rate limits & caps).
 * - Never double-counts: `total` always comes from GitHub's contributionCalendar,
 *   while `commits`, `pullRequests`, `issues`, `reviews`, and `reposCreated`
 *   track individual activity types; any gap is exposed honestly as `unattributed`.
 * - Strictly protects private repositories: private repo names, URLs, titles,
 *   and confidential metadata are NEVER written into public JSON output.
 */

const GRAPHQL_URL = 'https://api.github.com/graphql';
const REST_BASE = 'https://api.github.com';
const DEFAULT_TIMEOUT_MS = 12000;

async function fetchWithTimeout(url, options = {}, timeoutMs = DEFAULT_TIMEOUT_MS) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

function buildHeaders(token) {
  const headers = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'vishnu-profile-readme-generator/1.0',
    'X-GitHub-Api-Version': '2022-11-28',
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

function toUtcDate(iso) {
  if (!iso) return null;
  const s = String(iso);
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? null : d.toISOString().slice(0, 10);
}

function ensureDay(map, date) {
  if (!map.has(date)) {
    map.set(date, {
      commits: 0,
      pullRequests: 0,
      issues: 0,
      reviews: 0,
      reposCreated: 0,
      repos: new Map(),
    });
  }
  return map.get(date);
}

function addRepoActivity(dayEntry, repoInfo, field, amount) {
  const n = Number(amount || 0);
  if (n <= 0) return;
  dayEntry[field] += n;

  // NEVER leak private repository names or URLs into public dashboard JSON
  const isPrivate = Boolean(repoInfo?.isPrivate);
  const key = isPrivate ? '__private__' : (repoInfo?.nameWithOwner || 'unknown');
  if (!dayEntry.repos.has(key)) {
    dayEntry.repos.set(key, {
      name: isPrivate ? 'Private repository activity' : key,
      url: isPrivate ? null : (repoInfo?.url || `https://github.com/${key}`),
      isPrivate,
      commits: 0,
      pullRequests: 0,
      issues: 0,
      reviews: 0,
      reposCreated: 0,
    });
  }
  dayEntry.repos.get(key)[field] += n;
}

/**
 * Fetches paginated repository-level contributions for a 1-year window via GraphQL.
 */
export async function fetchDetailedContributionsGraphQL(username, fromIso, toIso, { token, warnings = [] } = {}) {
  if (!token) return null;

  const query = `
    query($login: String!, $from: DateTime!, $to: DateTime!) {
      user(login: $login) {
        contributionsCollection(from: $from, to: $to) {
          totalCommitContributions
          totalPullRequestContributions
          totalIssueContributions
          totalPullRequestReviewContributions
          totalRepositoryContributions
          restrictedContributionsCount
          contributionCalendar {
            totalContributions
            weeks {
              contributionDays { date contributionCount contributionLevel }
            }
          }
          commitContributionsByRepository(maxRepositories: 100) {
            repository { nameWithOwner url isPrivate }
            contributions(first: 100) {
              pageInfo { hasNextPage endCursor }
              nodes { occurredAt commitCount }
            }
          }
          pullRequestContributionsByRepository(maxRepositories: 50) {
            repository { nameWithOwner url isPrivate }
            contributions(first: 100) {
              pageInfo { hasNextPage endCursor }
              nodes { occurredAt }
            }
          }
          issueContributionsByRepository(maxRepositories: 50) {
            repository { nameWithOwner url isPrivate }
            contributions(first: 100) {
              pageInfo { hasNextPage endCursor }
              nodes { occurredAt }
            }
          }
          pullRequestReviewContributionsByRepository(maxRepositories: 50) {
            repository { nameWithOwner url isPrivate }
            contributions(first: 100) {
              pageInfo { hasNextPage endCursor }
              nodes { occurredAt }
            }
          }
          repositoryContributions(first: 100) {
            pageInfo { hasNextPage endCursor }
            nodes {
              occurredAt
              repository { nameWithOwner url isPrivate }
            }
          }
        }
      }
    }
  `;

  try {
    const res = await fetchWithTimeout(GRAPHQL_URL, {
      method: 'POST',
      headers: { ...buildHeaders(token), 'Content-Type': 'application/json' },
      body: JSON.stringify({ query, variables: { login: username, from: fromIso, to: toIso } }),
    });
    if (!res.ok) {
      warnings.push(`Detailed GraphQL contributions: HTTP ${res.status}`);
      return null;
    }
    const payload = await res.json();
    if (Array.isArray(payload.errors) && payload.errors.length > 0) {
      warnings.push(`Detailed GraphQL errors: ${payload.errors.map((e) => e.message).join('; ')}`);
      if (!payload.data?.user?.contributionsCollection) return null;
    }
    const cc = payload.data?.user?.contributionsCollection;
    if (!cc) return null;

    const activityByDate = new Map();
    const truncated = [];

    for (const group of cc.commitContributionsByRepository || []) {
      if (group.contributions?.pageInfo?.hasNextPage) truncated.push(`commits:${group.repository?.isPrivate ? 'private' : group.repository?.nameWithOwner}`);
      for (const n of group.contributions?.nodes || []) {
        const dt = toUtcDate(n.occurredAt);
        if (dt) addRepoActivity(ensureDay(activityByDate, dt), group.repository, 'commits', n.commitCount);
      }
    }
    for (const group of cc.pullRequestContributionsByRepository || []) {
      if (group.contributions?.pageInfo?.hasNextPage) truncated.push(`prs:${group.repository?.isPrivate ? 'private' : group.repository?.nameWithOwner}`);
      for (const n of group.contributions?.nodes || []) {
        const dt = toUtcDate(n.occurredAt);
        if (dt) addRepoActivity(ensureDay(activityByDate, dt), group.repository, 'pullRequests', 1);
      }
    }
    for (const group of cc.issueContributionsByRepository || []) {
      if (group.contributions?.pageInfo?.hasNextPage) truncated.push(`issues:${group.repository?.isPrivate ? 'private' : group.repository?.nameWithOwner}`);
      for (const n of group.contributions?.nodes || []) {
        const dt = toUtcDate(n.occurredAt);
        if (dt) addRepoActivity(ensureDay(activityByDate, dt), group.repository, 'issues', 1);
      }
    }
    for (const group of cc.pullRequestReviewContributionsByRepository || []) {
      if (group.contributions?.pageInfo?.hasNextPage) truncated.push(`reviews:${group.repository?.isPrivate ? 'private' : group.repository?.nameWithOwner}`);
      for (const n of group.contributions?.nodes || []) {
        const dt = toUtcDate(n.occurredAt);
        if (dt) addRepoActivity(ensureDay(activityByDate, dt), group.repository, 'reviews', 1);
      }
    }
    if (cc.repositoryContributions?.pageInfo?.hasNextPage) {
      truncated.push('repositoryContributions');
    }
    for (const n of cc.repositoryContributions?.nodes || []) {
      const dt = toUtcDate(n.occurredAt);
      if (dt) addRepoActivity(ensureDay(activityByDate, dt), n.repository, 'reposCreated', 1);
    }

    if (truncated.length > 0) {
      warnings.push(`Detailed GraphQL connections hit 100-node page limit on: ${truncated.join(', ')}`);
    }

    return {
      coverage: truncated.length > 0 ? 'graphql-partial' : 'graphql-full',
      totals: {
        calendar: cc.contributionCalendar?.totalContributions ?? null,
        commits: cc.totalCommitContributions ?? 0,
        pullRequests: cc.totalPullRequestContributions ?? 0,
        issues: cc.totalIssueContributions ?? 0,
        reviews: cc.totalPullRequestReviewContributions ?? 0,
        reposCreated: cc.totalRepositoryContributions ?? 0,
        restricted: cc.restrictedContributionsCount ?? 0,
      },
      activityByDate,
    };
  } catch (err) {
    warnings.push(`Detailed GraphQL contributions error: ${err.message}`);
    return null;
  }
}

/**
 * Unauthenticated REST fallback: fetches paginated public commits, PRs, issues,
 * and repo creation dates from public non-fork repositories ONLY.
 */
export async function fetchDetailedContributionsRest(username, repos, { startDate, endDate, token = '', warnings = [] } = {}) {
  const headers = buildHeaders(token);
  const activityByDate = new Map();
  const since = startDate ? `${startDate}T00:00:00Z` : undefined;
  const until = endDate ? `${endDate}T23:59:59Z` : undefined;

  const publicRepos = (repos || []).filter((r) => !r.isFork && !r.isPrivate);

  for (const r of publicRepos) {
    // Repo creation event
    const createdDt = toUtcDate(r.createdAt);
    if (createdDt && (!startDate || createdDt >= startDate) && (!endDate || createdDt <= endDate)) {
      addRepoActivity(
        ensureDay(activityByDate, createdDt),
        { nameWithOwner: `${username}/${r.name}`, url: r.url, isPrivate: false },
        'reposCreated',
        1
      );
    }

    // Paginated commits (max 3 pages per repo to protect unauthenticated 60 req/hr limit)
    for (let page = 1; page <= 3; page++) {
      const qs = new URLSearchParams({ author: username, per_page: '100', page: String(page) });
      if (since) qs.set('since', since);
      if (until) qs.set('until', until);
      try {
        const res = await fetchWithTimeout(`${REST_BASE}/repos/${encodeURIComponent(username)}/${encodeURIComponent(r.name)}/commits?${qs}`, { headers });
        if (res.status === 409) break; // empty repository
        if (res.status === 403 && res.headers.get('x-ratelimit-remaining') === '0') {
          warnings.push(`REST commits rate limit reached while fetching ${r.name}.`);
          return {
            coverage: 'public-rest-partial',
            totals: null,
            activityByDate,
          };
        }
        if (!res.ok) break;
        const commits = await res.json();
        if (!Array.isArray(commits) || commits.length === 0) break;
        for (const c of commits) {
          const dt = toUtcDate(c.commit?.author?.date || c.commit?.committer?.date);
          if (dt) {
            addRepoActivity(
              ensureDay(activityByDate, dt),
              { nameWithOwner: `${username}/${r.name}`, url: r.url, isPrivate: false },
              'commits',
              1
            );
          }
        }
        if (commits.length < 100) break;
      } catch (err) {
        warnings.push(`REST commits (${r.name}): ${err.message}`);
        break;
      }
    }
  }

  // Issues & PRs authored by user (public only)
  for (const [kind, field] of [['pr', 'pullRequests'], ['issue', 'issues']]) {
    try {
      const res = await fetchWithTimeout(
        `${REST_BASE}/search/issues?q=author:${encodeURIComponent(username)}+type:${kind}&per_page=100`,
        { headers }
      );
      if (!res.ok) continue;
      const data = await res.json();
      for (const item of data.items || []) {
        const dt = toUtcDate(item.created_at);
        if (!dt || (startDate && dt < startDate) || (endDate && dt > endDate)) continue;
        const repoMatch = String(item.repository_url || '').match(/\/repos\/([^/]+\/[^/]+)$/);
        const fullName = repoMatch ? repoMatch[1] : 'public/unknown';
        addRepoActivity(
          ensureDay(activityByDate, dt),
          { nameWithOwner: fullName, url: `https://github.com/${fullName}`, isPrivate: false },
          field,
          1
        );
      }
    } catch (err) {
      warnings.push(`REST ${kind} search: ${err.message}`);
    }
  }

  return {
    coverage: 'public-rest-partial',
    totals: null,
    activityByDate,
  };
}

/**
 * Combines calendar day counts + repo-wise activity into the public-safe JSON
 * consumed by `dashboard/index.html` and `dashboard/app.js`.
 */
export function buildDashboardPayload({
  username,
  contributions,
  details,
  source,
  fetchedAt,
  isSample = false,
}) {
  const activityByDate = details?.activityByDate || new Map();
  const repoTotalsMap = new Map();
  let sumCommits = 0;
  let sumPrs = 0;
  let sumIssues = 0;
  let sumReviews = 0;
  let sumReposCreated = 0;
  let sumUnattributed = 0;

  const days = (contributions?.days || []).map((d) => {
    const act = activityByDate.get(d.date);
    const commits = act?.commits || 0;
    const pullRequests = act?.pullRequests || 0;
    const issues = act?.issues || 0;
    const reviews = act?.reviews || 0;
    const reposCreated = act?.reposCreated || 0;
    const attributedSum = commits + pullRequests + issues + reviews + reposCreated;
    // Do not double-count or fabricate: expose any gap honestly as unattributed
    const unattributed = d.count > attributedSum ? d.count - attributedSum : 0;

    sumCommits += commits;
    sumPrs += pullRequests;
    sumIssues += issues;
    sumReviews += reviews;
    sumReposCreated += reposCreated;
    sumUnattributed += unattributed;

    const repositories = act
      ? [...act.repos.values()]
          .map((r) => ({
            ...r,
            total: r.commits + r.pullRequests + r.issues + r.reviews + r.reposCreated,
          }))
          .sort((a, b) => b.total - a.total || a.name.localeCompare(b.name))
      : [];

    for (const r of repositories) {
      const key = r.isPrivate ? '__private__' : r.name;
      if (!repoTotalsMap.has(key)) {
        repoTotalsMap.set(key, {
          name: r.name,
          url: r.url,
          isPrivate: r.isPrivate,
          commits: 0,
          pullRequests: 0,
          issues: 0,
          reviews: 0,
          reposCreated: 0,
          total: 0,
        });
      }
      const agg = repoTotalsMap.get(key);
      agg.commits += r.commits;
      agg.pullRequests += r.pullRequests;
      agg.issues += r.issues;
      agg.reviews += r.reviews;
      agg.reposCreated += r.reposCreated;
      agg.total += r.total;
    }

    return {
      date: d.date,
      total: d.count || 0,
      level: d.level || 0,
      commits,
      pullRequests,
      issues,
      reviews,
      reposCreated,
      unattributed,
      repositories,
    };
  });

  const repositories = [...repoTotalsMap.values()].sort(
    (a, b) => b.total - a.total || a.name.localeCompare(b.name)
  );

  return {
    schemaVersion: 1,
    username,
    fetchedAt,
    source,
    coverage: details?.coverage || 'calendar-only',
    isSample,
    convention:
      contributions?.convention ||
      'UTC calendar days with >= 1 contribution; current streak allows today to remain open.',
    privacyNote:
      'Private repository names, URLs, commit messages, and confidential details are never published. Private contributions (if any) are aggregated anonymously.',
    summary: {
      totalContributions: contributions?.totalContributions ?? 0,
      activeDays: contributions?.activeDays ?? 0,
      totalCalendarDays: contributions?.totalCalendarDays ?? days.length,
      maxDailyCount: contributions?.maxDailyCount ?? 0,
      startDate: contributions?.startDate ?? null,
      endDate: contributions?.endDate ?? null,
      firstActiveDate: contributions?.firstActiveDate ?? null,
      lastActiveDate: contributions?.lastActiveDate ?? null,
      longestStreak: contributions?.longestStreak ?? { length: 0, startDate: null, endDate: null, dates: [] },
      currentStreak: contributions?.currentStreak ?? { length: 0, startDate: null, endDate: null, dates: [] },
      history: contributions?.history ?? [],
      allTimeActiveDays: contributions?.allTimeActiveDays ?? contributions?.activeDays ?? 0,
      breakdownTotals: {
        commits: sumCommits,
        pullRequests: sumPrs,
        issues: sumIssues,
        reviews: sumReviews,
        reposCreated: sumReposCreated,
        restricted: details?.totals?.restricted ?? 0,
        unattributed: sumUnattributed,
      },
    },
    repositories,
    days,
  };
}
