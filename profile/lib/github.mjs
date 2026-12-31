/**
 * GitHub REST + GraphQL API client with graceful error, rate-limit, and
 * unauthenticated fallback handling. Never hardcodes or prints tokens.
 */

import {
  parseContributionsHtml,
  normalizeGraphQLCalendar,
  computeStreaks,
  summarizeYear,
} from './contributions.mjs';
import { computeLanguageDistribution } from './languages.mjs';

const REST_BASE = 'https://api.github.com';
const GRAPHQL_URL = 'https://api.github.com/graphql';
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

function buildRestHeaders(token) {
  const headers = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'vishnu-profile-readme-generator/1.0',
    'X-GitHub-Api-Version': '2022-11-28',
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

async function fetchJson(url, options, warnings, label) {
  try {
    const res = await fetchWithTimeout(url, options);
    const remaining = res.headers.get('x-ratelimit-remaining');
    if (res.status === 401) {
      warnings.push(`${label}: authentication failed (HTTP 401). Check GITHUB_TOKEN.`);
      return { ok: false, status: 401, data: null };
    }
    if (res.status === 403 && remaining === '0') {
      const resetAt = res.headers.get('x-ratelimit-reset');
      warnings.push(`${label}: GitHub API rate limit reached (resets ${resetAt ? new Date(Number(resetAt) * 1000).toISOString() : 'later'}).`);
      return { ok: false, status: 403, data: null };
    }
    if (!res.ok) {
      warnings.push(`${label}: HTTP ${res.status} ${res.statusText}`);
      return { ok: false, status: res.status, data: null };
    }
    return { ok: true, status: res.status, data: await res.json() };
  } catch (err) {
    warnings.push(`${label}: network error (${err.name === 'AbortError' ? 'timeout' : err.message})`);
    return { ok: false, status: 0, data: null };
  }
}

async function fetchGraphQLData(username, token, warnings) {
  if (!token) return null;
  const query = `
    query($login: String!) {
      user(login: $login) {
        login
        name
        bio
        location
        company
        websiteUrl
        twitterUsername
        url
        createdAt
        followers { totalCount }
        following { totalCount }
        repositories(first: 100, privacy: PUBLIC, orderBy: {field: UPDATED_AT, direction: DESC}) {
          totalCount
          nodes {
            name
            description
            url
            homepageUrl
            stargazerCount
            forkCount
            isFork
            createdAt
            updatedAt
            primaryLanguage { name color }
            repositoryTopics(first: 6) {
              nodes { topic { name } }
            }
            languages(first: 10, orderBy: {field: SIZE, direction: DESC}) {
              edges {
                size
                node { name }
              }
            }
          }
        }
        contributionsCollection {
          totalCommitContributions
          totalPullRequestContributions
          totalIssueContributions
          totalPullRequestReviewContributions
          restrictedContributionsCount
          contributionCalendar {
            totalContributions
            weeks {
              contributionDays {
                date
                contributionCount
                contributionLevel
              }
            }
          }
        }
        pullRequests(states: [OPEN, CLOSED, MERGED]) { totalCount }
        issues(states: [OPEN, CLOSED]) { totalCount }
      }
    }
  `;

  const result = await fetchJson(
    GRAPHQL_URL,
    {
      method: 'POST',
      headers: {
        ...buildRestHeaders(token),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ query, variables: { login: username } }),
    },
    warnings,
    'GraphQL API'
  );

  if (!result.ok || !result.data) return null;
  if (Array.isArray(result.data.errors) && result.data.errors.length > 0) {
    warnings.push(`GraphQL errors: ${result.data.errors.map((e) => e.message).join('; ')}`);
    if (!result.data.data?.user) return null;
  }
  return result.data.data?.user || null;
}

/**
 * Fetches historical yearly contribution summaries from account creation year
 * through the current UTC year via GitHub's public contribution calendar HTML
 * (or GraphQL when authenticated). Never fabricates older activity.
 */
async function fetchHistoricalContributions(username, createdAt, { token = '', warnings = [] } = {}) {
  const currentYear = new Date().getUTCFullYear();
  const startYear = createdAt ? new Date(createdAt).getUTCFullYear() : currentYear;
  const safeStartYear = Math.max(startYear, currentYear - 4); // cap at 5 years to protect rate limits
  const history = [];
  const allDaysMap = new Map();

  for (let yr = safeStartYear; yr <= currentYear; yr++) {
    const from = `${yr}-01-01`;
    const to = `${yr}-12-31`;
    let days = null;

    if (token) {
      const gqlQuery = `
        query($login: String!, $from: DateTime!, $to: DateTime!) {
          user(login: $login) {
            contributionsCollection(from: $from, to: $to) {
              contributionCalendar {
                weeks {
                  contributionDays { date contributionCount contributionLevel }
                }
              }
            }
          }
        }
      `;
      const res = await fetchJson(
        GRAPHQL_URL,
        {
          method: 'POST',
          headers: { ...buildRestHeaders(token), 'Content-Type': 'application/json' },
          body: JSON.stringify({
            query: gqlQuery,
            variables: { login: username, from: `${from}T00:00:00Z`, to: `${to}T23:59:59Z` },
          }),
        },
        warnings,
        `Historical contributions (${yr})`
      );
      if (res.ok && res.data?.data?.user?.contributionsCollection?.contributionCalendar) {
        days = normalizeGraphQLCalendar(res.data.data.user.contributionsCollection.contributionCalendar);
      }
    }

    if (!days) {
      try {
        const htmlRes = await fetchWithTimeout(
          `https://github.com/users/${encodeURIComponent(username)}/contributions?from=${from}&to=${to}`,
          { headers: { 'User-Agent': 'vishnu-profile-readme-generator/1.0' } }
        );
        if (htmlRes.ok) {
          days = parseContributionsHtml(await htmlRes.text());
        } else {
          warnings.push(`Historical contributions (${yr}): HTTP ${htmlRes.status}`);
        }
      } catch (err) {
        warnings.push(`Historical contributions (${yr}): ${err.message}`);
      }
    }

    if (days && days.length > 0) {
      // Strictly keep dates within this year
      const yearDays = days.filter((d) => d.date.startsWith(`${yr}-`));
      const summary = summarizeYear(yr, yearDays);
      if (summary) history.push(summary);
      for (const d of yearDays) {
        if (!allDaysMap.has(d.date) || (d.count || 0) > (allDaysMap.get(d.date).count || 0)) {
          allDaysMap.set(d.date, d);
        }
      }
    }
  }

  const allDays = [...allDaysMap.values()].sort((a, b) => a.date.localeCompare(b.date));
  const activeAll = allDays.filter((d) => (d.count || 0) > 0);
  return {
    history,
    allTimeTotal: allDays.reduce((s, d) => s + (d.count || 0), 0),
    allTimeActiveDays: activeAll.length,
    allTimeFirstActiveDate: activeAll[0]?.date || null,
    allTimeLastActiveDate: activeAll[activeAll.length - 1]?.date || null,
  };
}

/**
 * Synchronizes explicitly configured featured projects against GitHub using the
 * immutable numeric repository ID (`/repositories/{id}`) first, falling back to
 * `/repos/{owner}/{repo}` (which follows rename redirects).
 *
 * Never overwrites manually curated descriptions, categories, tags, or motifs.
 * Never exposes private repository details when unauthenticated/inaccessible.
 */
export async function syncConfiguredProjects(configProjects, { defaultOwner, token = '', warnings = [] } = {}) {
  const headers = buildRestHeaders(token?.trim() || '');
  const synced = {};

  for (const p of configProjects || []) {
    if (!p?.id || p.enabled === false) continue;
    const owner = p.owner || defaultOwner;
    const isPrivateConfigured = p.visibility === 'private';

    // Never attempt unauthenticated exposure of private repos; only query with token
    if (isPrivateConfigured && !token) {
      synced[p.id] = {
        id: p.id,
        repo_id: p.repo_id ?? null,
        repo: p.repo,
        url: p.repository_url,
        visibility: 'private',
        syncStatus: 'private-unauthenticated',
        renamedFrom: null,
        note: 'Private repository retained from explicit config; set GITHUB_TOKEN with repo read access to sync renames.',
      };
      warnings.push(`Project sync (${p.name}): private repo requires authenticated token to check renames; retaining configured safe metadata.`);
      continue;
    }

    let result = null;
    if (p.repo_id) {
      result = await fetchJson(
        `${REST_BASE}/repositories/${encodeURIComponent(String(p.repo_id))}`,
        { headers },
        warnings,
        `Sync project by ID (${p.id})`
      );
    }
    if ((!result || !result.ok) && owner && p.repo) {
      result = await fetchJson(
        `${REST_BASE}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(p.repo)}`,
        { headers },
        warnings,
        `Sync project by path (${owner}/${p.repo})`
      );
    }

    if (result?.ok && result.data) {
      const r = result.data;
      const renamedFrom = p.repo && r.name && r.name !== p.repo ? p.repo : null;
      synced[p.id] = {
        id: p.id,
        repo_id: r.id ?? p.repo_id ?? null,
        repo: r.name || p.repo,
        url: r.html_url || p.repository_url,
        visibility: r.private ? 'private' : 'public',
        primaryLanguage: r.private ? null : (r.language || null),
        stars: r.private ? null : (typeof r.stargazers_count === 'number' ? r.stargazers_count : null),
        updatedAt: r.private ? null : (r.updated_at || null),
        syncStatus: renamedFrom ? 'renamed' : 'synced',
        renamedFrom,
      };
      if (renamedFrom) {
        warnings.push(`Project sync (${p.id}): detected GitHub rename "${renamedFrom}" -> "${r.name}"`);
      }
    } else {
      synced[p.id] = {
        id: p.id,
        repo_id: p.repo_id ?? null,
        repo: p.repo,
        url: p.repository_url,
        visibility: p.visibility || 'public',
        syncStatus: 'retained-fallback',
        renamedFrom: null,
        note: 'Repository could not be reached; retaining last explicitly configured metadata.',
      };
    }
  }

  return synced;
}

/**
 * Fetches complete GitHub profile data using GraphQL when GITHUB_TOKEN is set,
 * or REST + public contribution calendar HTML when running unauthenticated.
 */
export async function fetchGitHubProfile(
  username,
  { token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN || '', projects = [] } = {}
) {
  const warnings = [];
  const fetchedAt = new Date().toISOString();
  const hasToken = Boolean(token && token.trim());

  // 1. Try GraphQL first when token is available
  if (hasToken) {
    const gql = await fetchGraphQLData(username, token.trim(), warnings);
    if (gql) {
      const repos = (gql.repositories?.nodes || []).map((r) => ({
        name: r.name,
        description: r.description || '',
        url: r.url,
        homepage: r.homepageUrl || null,
        stars: r.stargazerCount || 0,
        forks: r.forkCount || 0,
        isFork: Boolean(r.isFork),
        createdAt: r.createdAt,
        updatedAt: r.updatedAt,
        primaryLanguage: r.primaryLanguage?.name || null,
        topics: (r.repositoryTopics?.nodes || []).map((t) => t.topic?.name).filter(Boolean),
      }));

      const nonForkRepos = repos.filter((r) => !r.isFork);
      const repoLanguagesMap = {};
      for (const r of gql.repositories?.nodes || []) {
        if (r.isFork) continue;
        const langObj = {};
        for (const edge of r.languages?.edges || []) {
          if (edge?.node?.name && edge.size > 0) langObj[edge.node.name] = edge.size;
        }
        repoLanguagesMap[r.name] = langObj;
      }

      const calDays = normalizeGraphQLCalendar(gql.contributionsCollection?.contributionCalendar);
      const contributions = computeStreaks(calDays);
      const hist = await fetchHistoricalContributions(username, gql.createdAt, { token: token.trim(), warnings });
      contributions.history = hist.history;
      contributions.allTimeTotal = Math.max(contributions.totalContributions, hist.allTimeTotal);
      contributions.allTimeActiveDays = Math.max(contributions.activeDays, hist.allTimeActiveDays);
      contributions.allTimeFirstActiveDate = hist.allTimeFirstActiveDate || contributions.firstActiveDate;
      contributions.allTimeLastActiveDate = hist.allTimeLastActiveDate || contributions.lastActiveDate;

      const syncedProjects = await syncConfiguredProjects(projects, {
        defaultOwner: username,
        token: token.trim(),
        warnings,
      });

      const languages = computeLanguageDistribution(repoLanguagesMap);
      const totalStars = nonForkRepos.reduce((s, r) => s + r.stars, 0);
      const cc = gql.contributionsCollection || {};
      const totalCommits =
        typeof cc.totalCommitContributions === 'number'
          ? cc.totalCommitContributions + (cc.restrictedContributionsCount || 0)
          : null;

      return {
        isSample: false,
        source: 'graphql',
        authUsed: true,
        fetchedAt,
        warnings,
        profile: {
          username: gql.login,
          name: gql.name || username,
          bio: gql.bio || '',
          location: gql.location || null,
          company: gql.company || null,
          blog: gql.websiteUrl || null,
          twitter: gql.twitterUsername || null,
          url: gql.url || `https://github.com/${username}`,
          createdAt: gql.createdAt || null,
          followers: gql.followers?.totalCount ?? null,
          following: gql.following?.totalCount ?? null,
          publicRepos: gql.repositories?.totalCount ?? repos.length,
        },
        stats: {
          commits: totalCommits,
          commitsLabel: 'Commits (1y)',
          commitsSource: 'graphql',
          pullRequests: gql.pullRequests?.totalCount ?? cc.totalPullRequestContributions ?? null,
          issues: gql.issues?.totalCount ?? cc.totalIssueContributions ?? null,
          stars: totalStars,
          repos: nonForkRepos.length,
          allPublicRepos: gql.repositories?.totalCount ?? repos.length,
        },
        languages,
        contributions,
        syncedProjects,
        repos,
      };
    }
  }

  // 2. Public REST API + public contributions calendar HTML fallback
  const headers = buildRestHeaders(token?.trim() || '');
  const [userRes, reposRes, prRes, issueRes, commitSearchRes] = await Promise.all([
    fetchJson(`${REST_BASE}/users/${encodeURIComponent(username)}`, { headers }, warnings, 'User profile'),
    fetchJson(`${REST_BASE}/users/${encodeURIComponent(username)}/repos?per_page=100&sort=updated`, { headers }, warnings, 'Repositories'),
    fetchJson(`${REST_BASE}/search/issues?q=author:${encodeURIComponent(username)}+type:pr`, { headers }, warnings, 'Pull requests search'),
    fetchJson(`${REST_BASE}/search/issues?q=author:${encodeURIComponent(username)}+type:issue`, { headers }, warnings, 'Issues search'),
    fetchJson(`${REST_BASE}/search/commits?q=author:${encodeURIComponent(username)}&per_page=1`, { headers }, warnings, 'Commit search'),
  ]);

  if (!userRes.ok && !reposRes.ok) {
    throw new Error(`Unable to fetch GitHub profile for "${username}". ${warnings.join(' | ')}`);
  }

  const user = userRes.data || {};
  const rawRepos = Array.isArray(reposRes.data) ? reposRes.data : [];
  const repos = rawRepos.map((r) => ({
    name: r.name,
    description: r.description || '',
    url: r.html_url,
    homepage: r.homepage || null,
    stars: r.stargazers_count || 0,
    forks: r.forks_count || 0,
    isFork: Boolean(r.fork),
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    primaryLanguage: r.language || null,
    topics: Array.isArray(r.topics) ? r.topics : [],
    languagesUrl: r.languages_url,
  }));

  const nonForkRepos = repos.filter((r) => !r.isFork);
  const totalStars = nonForkRepos.reduce((s, r) => s + r.stars, 0);

  // Fetch per-repo language bytes (skip forks & keep concise)
  const repoLanguagesMap = {};
  await Promise.all(
    nonForkRepos.map(async (r) => {
      if (!r.languagesUrl) return;
      const lr = await fetchJson(r.languagesUrl, { headers }, warnings, `Languages (${r.name})`);
      if (lr.ok && lr.data) repoLanguagesMap[r.name] = lr.data;
    })
  );

  // Fetch public contribution calendar HTML
  let calDays = null;
  try {
    const htmlRes = await fetchWithTimeout(`https://github.com/users/${encodeURIComponent(username)}/contributions`, {
      headers: { 'User-Agent': 'vishnu-profile-readme-generator/1.0' },
    });
    if (htmlRes.ok) {
      calDays = parseContributionsHtml(await htmlRes.text());
    } else {
      warnings.push(`Contributions page: HTTP ${htmlRes.status}`);
    }
  } catch (err) {
    warnings.push(`Contributions page: ${err.message}`);
  }

  const contributions = computeStreaks(calDays);
  const hist = await fetchHistoricalContributions(username, user.created_at, {
    token: token?.trim() || '',
    warnings,
  });
  contributions.history = hist.history;
  contributions.allTimeTotal = Math.max(contributions.totalContributions, hist.allTimeTotal);
  contributions.allTimeActiveDays = Math.max(contributions.activeDays, hist.allTimeActiveDays);
  contributions.allTimeFirstActiveDate = hist.allTimeFirstActiveDate || contributions.firstActiveDate;
  contributions.allTimeLastActiveDate = hist.allTimeLastActiveDate || contributions.lastActiveDate;

  const syncedProjects = await syncConfiguredProjects(projects, {
    defaultOwner: username,
    token: token?.trim() || '',
    warnings,
  });

  const languages = computeLanguageDistribution(repoLanguagesMap);

  const commitCount =
    commitSearchRes.ok && typeof commitSearchRes.data?.total_count === 'number'
      ? commitSearchRes.data.total_count
      : null;

  return {
    isSample: false,
    source: 'rest+calendar',
    authUsed: hasToken,
    fetchedAt,
    warnings,
    profile: {
      username: user.login || username,
      name: user.name || username,
      bio: user.bio || '',
      location: user.location || null,
      company: user.company || null,
      blog: user.blog || null,
      twitter: user.twitter_username || null,
      url: user.html_url || `https://github.com/${username}`,
      createdAt: user.created_at || null,
      followers: typeof user.followers === 'number' ? user.followers : null,
      following: typeof user.following === 'number' ? user.following : null,
      publicRepos: typeof user.public_repos === 'number' ? user.public_repos : repos.length,
    },
    stats: {
      commits: commitCount,
      commitsLabel: commitCount !== null ? 'Commits (public)' : 'Commits',
      commitsSource: commitCount !== null ? 'search' : 'unavailable',
      pullRequests: prRes.ok && typeof prRes.data?.total_count === 'number' ? prRes.data.total_count : null,
      issues: issueRes.ok && typeof issueRes.data?.total_count === 'number' ? issueRes.data.total_count : null,
      stars: totalStars,
      repos: nonForkRepos.length,
      allPublicRepos: typeof user.public_repos === 'number' ? user.public_repos : repos.length,
    },
    languages,
    contributions,
    syncedProjects,
    repos: repos.map(({ languagesUrl: _omit, ...rest }) => rest),
  };
}
