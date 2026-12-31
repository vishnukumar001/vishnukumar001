/**
 * Validation suite for generated SVG cards, README image paths, config integrity,
 * secret-leak checks, and GitHub Actions YAML sanity checks.
 *
 * Usage: node profile/validate.mjs
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const EXPECTED_CARDS = [
  'header.svg',
  'about.svg',
  'stack.svg',
  'stats.svg',
  'languages.svg',
  'streak.svg',
  'streak-summary.svg',
  'projects-header.svg',
  'projects.svg',
  'project-last-zone.svg',
  'project-hackmate-ai.svg',
  'project-stitch-innovation.svg',
  'project-yashi-ai.svg',
  'links-header.svg',
  'links.svg',
  'link-github.svg',
  'link-linkedin.svg',
  'link-instagram.svg',
  'link-email.svg',
  'footer.svg',
];

const PRIVATE_LEAK_PATTERNS = [
  /hackmate\.db/i,
  /Phase\s+3/i,
  /\/Users\/vishnukumar/i,
];

const UNWANTED_PROJECTS = ['CertiChain', 'learning-os-520-hour-roadmap', 'Learning OS'];

const SECRET_PATTERNS = [
  /ghp_[A-Za-z0-9]{20,}/,
  /github_pat_[A-Za-z0-9_]{20,}/,
  /gho_[A-Za-z0-9]{20,}/,
  /ghs_[A-Za-z0-9]{20,}/,
  /sk-[A-Za-z0-9]{20,}/,
];

let passed = 0;
let failed = 0;

function check(condition, message) {
  if (condition) {
    console.log(`  PASS  ${message}`);
    passed++;
  } else {
    console.error(`  FAIL  ${message}`);
    failed++;
  }
}

async function validate() {
  console.log('[validate] Running profile README QA checks...\n');

  // 1. Validate config.json
  let config;
  try {
    config = JSON.parse(await fs.readFile(path.join(ROOT, 'profile/config.json'), 'utf8'));
    check(Boolean(config.identity?.username), 'config.json has verified GitHub username');
    check(Boolean(config.avatar?.path), 'config.json specifies avatar path');
    check(config.theme?.dark?.portraitShades?.length === 7, 'Dark theme portrait palette has 7 shades');
    check(config.theme?.light?.portraitShades?.length === 7, 'Light theme portrait palette has 7 shades');
    check(config.theme?.dark?.levels?.length === 5, 'Dark theme contribution palette has 5 levels');
    check(config.theme?.light?.levels?.length === 5, 'Light theme contribution palette has 5 levels');
  } catch (err) {
    check(false, `config.json readable and valid JSON (${err.message})`);
  }

  // 2. Validate avatar exists
  try {
    const stat = await fs.stat(path.join(ROOT, config?.avatar?.path || 'profile/avatar.jpg'));
    check(stat.size > 1000, `Avatar photo present (${(stat.size / 1024).toFixed(1)} KB)`);
  } catch {
    check(false, 'Avatar photo exists');
  }

  // 3. Validate all 9 SVG files
  const genDir = path.join(ROOT, 'profile/assets/generated');
  for (const name of EXPECTED_CARDS) {
    const full = path.join(genDir, name);
    try {
      const svg = await fs.readFile(full, 'utf8');
      check(svg.trimStart().startsWith('<svg ') && svg.trimEnd().endsWith('</svg>'), `${name} has valid SVG root wrapper`);
      check(svg.includes('viewBox='), `${name} defines viewBox`);
      check(svg.includes('prefers-color-scheme: dark'), `${name} supports automatic light/dark mode`);
      check(svg.includes('prefers-reduced-motion'), `${name} respects prefers-reduced-motion`);
      check(!/<script\b/i.test(svg), `${name} contains no JavaScript (<script>)`);
      check(!/NaN|undefined/.test(svg), `${name} has no NaN or undefined artifacts`);
      // Check balanced open/close tags for key containers
      const openG = (svg.match(/<g\b/g) || []).length;
      const closeG = (svg.match(/<\/g>/g) || []).length;
      check(openG === closeG, `${name} has balanced <g> tags (${openG}/${closeG})`);
      // Secret & private-data leak check
      const leaked = SECRET_PATTERNS.some((re) => re.test(svg));
      check(!leaked, `${name} leaks no API tokens`);
      const privLeaked = PRIVATE_LEAK_PATTERNS.some((re) => re.test(svg));
      check(!privLeaked, `${name} leaks no private internal paths or details`);
      if (name === 'projects.svg' || name.startsWith('project-')) {
        const hasUnwanted = UNWANTED_PROJECTS.some((u) => svg.includes(u));
        check(!hasUnwanted, `${name} excludes unwanted repositories`);
      }
    } catch (err) {
      check(false, `${name} exists and is readable (${err.message})`);
    }
  }

  // 4. Validate README.md references all active cards, clickable project links, and no broken local paths
  try {
    const readme = await fs.readFile(path.join(ROOT, 'README.md'), 'utf8');
    const readmeCards = EXPECTED_CARDS.filter((n) => n !== 'projects.svg' && n !== 'links.svg' && n !== 'streak.svg');
    for (const name of readmeCards) {
      check(readme.includes(`profile/assets/generated/${name}`), `README.md references ${name}`);
    }
    // Verify each configured social link card is independently clickable & unconfigured links stay omitted
    for (const link of config?.links || []) {
      const cardName = `link-${link.id}.svg`;
      if (link.url && link.url.trim()) {
        const escapedUrl = link.url.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const linkRe = new RegExp(`<a\\s+href="${escapedUrl}"[^>]*>[\\s\\S]*?profile/assets/generated/${cardName}[\\s\\S]*?</a>`);
        check(linkRe.test(readme), `README.md wraps ${cardName} in clickable link -> ${link.url}`);
      } else {
        check(!readme.includes(cardName), `README.md omits unconfigured placeholder card ${cardName}`);
      }
    }
    check(!/href="https?:\/\/(www\.)?instagram\.com\/?"/i.test(readme), 'README.md does not link to generic Instagram homepage');
    check(readme.includes('https://www.linkedin.com/in/vishnu-kumar-218245380/'), 'README.md includes verified LinkedIn URL');
    // Verify each configured featured project card is independently wrapped in its own <a> link
    const activeProjects = (config?.projects || []).filter((p) => p.enabled !== false && p.featured !== false);
    check(activeProjects.length === 4, `config.projects defines exactly 4 active featured projects (${activeProjects.length})`);
    for (const p of activeProjects) {
      const cardName = `project-${p.id}.svg`;
      const pairRe = new RegExp(`<a\\s+href="${p.repository_url.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"[^>]*>[\\s\\S]*?profile/assets/generated/${cardName}[\\s\\S]*?</a>`);
      check(pairRe.test(readme), `README.md wraps ${cardName} in clickable link -> ${p.repository_url}`);
    }
    const unwantedInReadme = UNWANTED_PROJECTS.some((u) => readme.includes(u));
    check(!unwantedInReadme, 'README.md contains no unwanted featured projects');
    const privInReadme = PRIVATE_LEAK_PATTERNS.some((re) => re.test(readme));
    check(!privInReadme, 'README.md leaks no private internal paths or details');
    const imgMatches = [...readme.matchAll(/src="\.?\/?([^"#?]+)"/g)].map((m) => m[1]);
    for (const rel of imgMatches) {
      if (rel.startsWith('http://') || rel.startsWith('https://')) continue;
      try {
        await fs.access(path.join(ROOT, rel));
        check(true, `README image path exists: ${rel}`);
      } catch {
        check(false, `README image path missing: ${rel}`);
      }
    }
    const readmeLeaked = SECRET_PATTERNS.some((re) => re.test(readme));
    check(!readmeLeaked, 'README.md leaks no API tokens');
  } catch (err) {
    check(false, `README.md exists (${err.message})`);
  }

  // 5. Validate workflow YAML existence & required keys
  try {
    const wf = await fs.readFile(path.join(ROOT, '.github/workflows/profile-cards.yml'), 'utf8');
    check(wf.includes('workflow_dispatch:'), 'Workflow allows manual dispatch');
    check(!wf.includes('schedule:'), 'Workflow has no automatic daily schedule trigger');
    check(wf.includes('contents: write'), 'Workflow specifies contents: write permission');
    check(wf.includes('GITHUB_TOKEN'), 'Workflow passes GITHUB_TOKEN securely via env');
    check(!SECRET_PATTERNS.some((re) => re.test(wf)), 'Workflow contains no hardcoded tokens');
  } catch (err) {
    check(false, `Workflow file exists (${err.message})`);
  }

  // 6. Check source tree for hardcoded secrets
  const srcFiles = [
    'profile/fetch.mjs',
    'profile/generate.mjs',
    'profile/config.json',
    '.env.example',
  ];
  for (const rel of srcFiles) {
    try {
      const content = await fs.readFile(path.join(ROOT, rel), 'utf8');
      check(!SECRET_PATTERNS.some((re) => re.test(content)), `${rel} leaks no tokens`);
    } catch {
      // ignore
    }
  }

  console.log(`\n[validate] Summary: ${passed} passed, ${failed} failed.`);
  if (failed > 0) process.exit(1);
}

validate().catch((err) => {
  console.error(`[validate] Fatal error: ${err.message}`);
  process.exit(1);
});
