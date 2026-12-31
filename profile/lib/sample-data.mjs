/**
 * Explicit SAMPLE DATA generator for offline preview testing ONLY.
 * Every card rendered with this dataset MUST display a visible "SAMPLE DATA" label.
 */

import { computeStreaks } from './contributions.mjs';
import { computeLanguageDistribution } from './languages.mjs';
import { createRng } from './svg-utils.mjs';

export function buildSampleData(config) {
  const rng = createRng(424242);
  const days = [];
  const end = new Date('2026-12-27T00:00:00Z');
  for (let i = 364; i >= 0; i--) {
    const d = new Date(end);
    d.setUTCDate(end.getUTCDate() - i);
    const iso = d.toISOString().slice(0, 10);
    // Deterministic fake streak + scattered activity purely for visual layout preview
    let count = 0;
    if (i >= 180 && i < 198) {
      count = 2 + Math.floor(rng() * 8);
    } else if (i < 6) {
      count = 1 + Math.floor(rng() * 5);
    } else if (rng() > 0.72) {
      count = 1 + Math.floor(rng() * 6);
    }
    const level = count === 0 ? 0 : count <= 2 ? 1 : count <= 4 ? 2 : count <= 7 ? 3 : 4;
    days.push({ date: iso, count, level });
  }

  const contributions = computeStreaks(days, '2026-12-27');
  const languages = computeLanguageDistribution({
    sample: {
      TypeScript: 42000,
      Python: 27000,
      HTML: 14000,
      JavaScript: 9000,
      CSS: 4000,
      Shell: 2500,
      Go: 1500,
    },
  });

  return {
    isSample: true,
    source: 'sample',
    authUsed: false,
    fetchedAt: '2026-12-27T00:00:00.000Z',
    warnings: ['Running in --sample mode. Replace with live GitHub data via `npm run build`.'],
    profile: {
      username: config.identity.username,
      name: config.identity.fullName,
      bio: config.identity.tagline,
      location: null,
      company: null,
      blog: null,
      twitter: null,
      url: `https://github.com/${config.identity.username}`,
      createdAt: '2025-06-28T04:12:56Z',
      followers: 12,
      following: 10,
      publicRepos: 8,
    },
    stats: {
      commits: 342,
      commitsLabel: 'Commits (sample)',
      commitsSource: 'sample',
      pullRequests: 14,
      issues: 9,
      stars: 18,
      repos: 8,
      allPublicRepos: 8,
    },
    languages,
    contributions,
    repos: (config.projects || config.featuredProjects || [])
      .filter((p) => p.visibility !== 'private')
      .map((p) => ({
        name: p.repo,
        description: p.description || p.shortDescription || '',
        url: p.repository_url || `https://github.com/${config.identity.username}/${p.repo}`,
        homepage: null,
        stars: 0,
        forks: 0,
        isFork: false,
        isPrivate: false,
        createdAt: '2026-10-01T00:00:00Z',
        updatedAt: '2026-12-27T00:00:00Z',
        primaryLanguage: p.language || 'TypeScript',
        topics: (p.tags || []).map((t) => t.toLowerCase()),
      })),
  };
}
