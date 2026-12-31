/**
 * Generates all 9 animated SVG profile cards into profile/assets/generated/.
 *
 * Flags:
 *   --sample   Use explicit sample data (every affected card shows SAMPLE DATA badge)
 *   --cached   Use profile/.cache/github-data.json (default if present)
 *   --theme    Optional force mode: "dark" | "light" (default: auto prefers-color-scheme)
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { imageToPixelGrid } from './lib/image-to-pixels.mjs';
import { buildSampleData } from './lib/sample-data.mjs';
import { generateHeaderSvg } from './cards/header.svg.mjs';
import { generateAboutSvg } from './cards/about.svg.mjs';
import { generateStackSvg } from './cards/stack.svg.mjs';
import { generateStatsSvg } from './cards/stats.svg.mjs';
import { generateLanguagesSvg } from './cards/languages.svg.mjs';
import { generateStreakSvg } from './cards/streak.svg.mjs';
import {
  resolveConfiguredProjects,
  generateProjectsHeaderSvg,
  generateProjectCardSvg,
  generateProjectsSvg,
} from './cards/projects.svg.mjs';
import {
  generateLinksHeaderSvg,
  generateLinkCardSvg,
  generateLinksSvg,
} from './cards/links.svg.mjs';
import { syncReadme } from './lib/sync-readme.mjs';
import { generateFooterSvg } from './cards/footer.svg.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

function parseArgs(argv) {
  const args = { sample: false, cached: false, theme: null, outDir: null };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--sample') args.sample = true;
    else if (a === '--cached') args.cached = true;
    else if (a === '--theme' && argv[i + 1]) args.theme = argv[++i];
    else if (a === '--out' && argv[i + 1]) args.outDir = argv[++i];
  }
  return args;
}

export async function generateAllCards({
  config,
  data,
  portrait,
  forceMode = null,
}) {
  const cards = {
    'header.svg': generateHeaderSvg({ config, data, portrait, forceMode }),
    'about.svg': generateAboutSvg({ config, data, forceMode }),
    'stack.svg': generateStackSvg({ config, forceMode }),
    'stats.svg': generateStatsSvg({ config, data, forceMode }),
    'languages.svg': generateLanguagesSvg({ config, data, forceMode }),
    'streak.svg': generateStreakSvg({ config, data, forceMode }),
    'streak-summary.svg': generateStreakSvg({ config, data, forceMode }),
    'projects-header.svg': generateProjectsHeaderSvg({ config, data, forceMode }),
    'projects.svg': generateProjectsSvg({ config, data, forceMode }),
    'links-header.svg': generateLinksHeaderSvg({ config, forceMode }),
    'links.svg': generateLinksSvg({ config, forceMode }),
    'footer.svg': generateFooterSvg({ config, data, forceMode }),
  };

  // Emit each configured featured project as an independently clickable SVG card
  const featured = resolveConfiguredProjects(config, data);
  featured.forEach((project, idx) => {
    cards[`project-${project.id}.svg`] = generateProjectCardSvg({
      project,
      index: idx,
      config,
      data,
      forceMode,
    });
  });

  // Emit each social link as an independently clickable SVG card
  const allLinks = config.links || [];
  const configuredCount = Math.max(1, allLinks.filter((l) => l.url && l.url.trim()).length);
  allLinks.forEach((link, idx) => {
    cards[`link-${link.id}.svg`] = generateLinkCardSvg({
      link,
      index: idx,
      count: link.url && link.url.trim() ? configuredCount : allLinks.length,
      config,
      forceMode,
    });
  });

  return cards;
}

async function loadData(config, args) {
  if (args.sample) {
    console.log('[generate] Using explicit SAMPLE DATA mode.');
    return buildSampleData(config);
  }
  const cachePath = path.join(ROOT, 'profile/.cache/github-data.json');
  try {
    const raw = await fs.readFile(cachePath, 'utf8');
    console.log('[generate] Loaded live GitHub snapshot from profile/.cache/github-data.json');
    return JSON.parse(raw);
  } catch {
    console.warn('[generate] No cached GitHub data found. Falling back to SAMPLE DATA mode (labeled).');
    return buildSampleData(config);
  }
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const config = JSON.parse(await fs.readFile(path.join(ROOT, 'profile/config.json'), 'utf8'));
  const data = await loadData(config, args);

  console.log(`[generate] Processing portrait ${config.avatar.path} -> ${config.avatar.gridSize}×${config.avatar.gridSize} matrix...`);
  const portrait = await imageToPixelGrid(config.avatar, ROOT);
  const fgCount = portrait.grid.flat().filter((v) => v > 0).length;
  console.log(`[generate] Portrait active squares: ${fgCount}/${portrait.size * portrait.size} (crop: ${portrait.cropBox.width}×${portrait.cropBox.height} @ ${portrait.cropBox.left},${portrait.cropBox.top})`);

  const cards = await generateAllCards({
    config,
    data,
    portrait,
    forceMode: args.theme === 'dark' || args.theme === 'light' ? args.theme : null,
  });

  const outDir = args.outDir
    ? path.resolve(ROOT, args.outDir)
    : path.join(ROOT, 'profile/assets/generated');
  await fs.mkdir(outDir, { recursive: true });

  let totalBytes = 0;
  for (const [name, svg] of Object.entries(cards)) {
    const outPath = path.join(outDir, name);
    await fs.writeFile(outPath, svg, 'utf8');
    const bytes = Buffer.byteLength(svg, 'utf8');
    totalBytes += bytes;
    console.log(`  ✓ ${name.padEnd(15)} ${(bytes / 1024).toFixed(1).padStart(5)} KB`);
  }
  console.log(`[generate] Done! ${Object.keys(cards).length} cards generated (${(totalBytes / 1024).toFixed(1)} KB total) -> ${path.relative(ROOT, outDir)}`);

  // Keep README.md clickable links synced to config & canonical GitHub URLs on normal live builds
  if (!args.sample && !args.outDir) {
    const changed = await syncReadme({
      config,
      data,
      readmePath: path.join(ROOT, 'README.md'),
    });
    console.log(`[generate] README.md links sync: ${changed ? 'updated' : 'already up-to-date'}`);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((err) => {
    console.error(`[generate] ERROR: ${err.message}`);
    process.exit(1);
  });
}
