/**
 * CLI fetcher: loads optional .env variables, fetches real GitHub data for
 * the configured user, and writes profile/.cache/github-data.json.
 *
 * Usage: node profile/fetch.mjs
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { fetchGitHubProfile } from './lib/github.mjs';
import {
  fetchDetailedContributionsGraphQL,
  fetchDetailedContributionsRest,
  buildDashboardPayload,
} from './lib/contribution-details.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

async function loadDotEnv() {
  const envPath = path.join(ROOT, '.env');
  try {
    const raw = await fs.readFile(envPath, 'utf8');
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eq = trimmed.indexOf('=');
      if (eq === -1) continue;
      const key = trimmed.slice(0, eq).trim();
      const val = trimmed.slice(eq + 1).trim().replace(/^['"]|['"]$/g, '');
      if (key && !(key in process.env)) {
        process.env[key] = val;
      }
    }
  } catch {
    // .env is optional
  }
}

async function main() {
  await loadDotEnv();
  const config = JSON.parse(await fs.readFile(path.join(ROOT, 'profile/config.json'), 'utf8'));
  const username = process.env.GITHUB_USERNAME || config.identity.username;
  const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN || '';

  console.log(`[fetch] Fetching GitHub data for @${username} (auth: ${token ? 'token set' : 'public unauthenticated'})...`);
  const data = await fetchGitHubProfile(username, { token, projects: config.projects || [] });

  const cacheDir = path.join(ROOT, 'profile/.cache');
  await fs.mkdir(cacheDir, { recursive: true });
  const outPath = path.join(cacheDir, 'github-data.json');
  await fs.writeFile(outPath, JSON.stringify(data, null, 2) + '\n', 'utf8');

  // Build public-safe detailed daily/repository breakdown for the contribution dashboard
  const dashboardDir = path.join(ROOT, 'dashboard/data');
  await fs.mkdir(dashboardDir, { recursive: true });
  const dashboardPath = path.join(dashboardDir, 'contributions.json');
  let details = null;
  if (data.contributions?.available) {
    const startDate = data.contributions.startDate;
    const endDate = data.contributions.endDate;
    if (token) {
      details = await fetchDetailedContributionsGraphQL(
        username,
        `${startDate}T00:00:00Z`,
        `${endDate}T23:59:59Z`,
        { token, warnings: data.warnings }
      );
    }
    if (!details) {
      details = await fetchDetailedContributionsRest(username, data.repos, {
        startDate,
        endDate,
        token,
        warnings: data.warnings,
      });
    }
  }

  if (details && data.contributions?.available) {
    const dashboardPayload = buildDashboardPayload({
      username,
      contributions: data.contributions,
      details,
      source: data.source,
      fetchedAt: data.fetchedAt,
      isSample: false,
    });
    await fs.writeFile(dashboardPath, JSON.stringify(dashboardPayload, null, 2) + '\n', 'utf8');
    console.log(`[fetch] Saved -> dashboard/data/contributions.json (coverage: ${dashboardPayload.coverage}, ${dashboardPayload.repositories.length} repos, ${dashboardPayload.days.length} days)`);
  } else {
    console.warn('[fetch] Detailed contribution breakdown unavailable — preserving previous dashboard/data/contributions.json if present.');
  }

  console.log(`[fetch] Saved -> profile/.cache/github-data.json`);
  console.log(`[fetch] Source: ${data.source}`);
  console.log(`[fetch] Repos: ${data.stats.repos} non-fork (${data.stats.allPublicRepos} total), Stars: ${data.stats.stars}`);
  console.log(`[fetch] Commits: ${data.stats.commits ?? 'N/A'} (${data.stats.commitsLabel}), PRs: ${data.stats.pullRequests ?? 'N/A'}, Issues: ${data.stats.issues ?? 'N/A'}`);
  console.log(`[fetch] Contributions (1y): ${data.contributions.available ? `${data.contributions.totalContributions} across ${data.contributions.activeDays} active days` : 'N/A'}, Longest streak: ${data.contributions.longestStreak.length}d, Current streak: ${data.contributions.currentStreak.length}d`);
  if (Array.isArray(data.contributions.history) && data.contributions.history.length > 0) {
    console.log(`[fetch] Historical: ${data.contributions.history.map((h) => `${h.year}: ${h.totalContributions} (${h.activeDays}d)`).join(' · ')}`);
  }
  const syncEntries = Object.values(data.syncedProjects || {});
  if (syncEntries.length > 0) {
    console.log(`[fetch] Project sync: ${syncEntries.map((s) => `${s.id}=${s.repo} (${s.syncStatus})`).join(', ')}`);
  }
  console.log(`[fetch] Languages: ${data.languages.languages.map((l) => `${l.name} ${l.pct}%`).join(', ') || 'N/A'}`);
  if (data.warnings.length > 0) {
    console.warn(`[fetch] Warnings (${data.warnings.length}):`);
    for (const w of data.warnings) console.warn(`  - ${w}`);
  }
}

main().catch((err) => {
  console.error(`[fetch] ERROR: ${err.message}`);
  process.exit(1);
});
