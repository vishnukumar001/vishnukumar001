/**
 * Zero-dependency local preview server for Vishnu Kumar's animated GitHub profile.
 *
 * Serves:
 *   /                     -> Interactive 1280px README preview with Light/Dark & Live/Sample toggles
 *   /svg/:name?theme=...&mode=... -> Generated SVG rendered with optional forced theme override
 *
 * Usage: npm run preview  (default http://localhost:4173)
 */

import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { imageToPixelGrid } from '../profile/lib/image-to-pixels.mjs';
import { buildSampleData } from '../profile/lib/sample-data.mjs';
import { generateAllCards } from '../profile/generate.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const PORT = Number(process.env.PORT || 4173);

const cache = new Map();

async function getConfig() {
  return JSON.parse(await fs.readFile(path.join(ROOT, 'profile/config.json'), 'utf8'));
}

async function getData(config, mode) {
  if (mode === 'sample') return buildSampleData(config);
  try {
    return JSON.parse(await fs.readFile(path.join(ROOT, 'profile/.cache/github-data.json'), 'utf8'));
  } catch {
    return buildSampleData(config);
  }
}

async function getCards(mode, theme) {
  const key = `${mode}:${theme}`;
  if (cache.has(key)) return cache.get(key);
  const config = await getConfig();
  const data = await getData(config, mode);
  const portrait = await imageToPixelGrid(config.avatar, ROOT);
  const forceMode = theme === 'dark' || theme === 'light' ? theme : null;
  const cards = await generateAllCards({ config, data, portrait, forceMode });
  cache.set(key, { cards, isSample: Boolean(data.isSample), source: data.source, fetchedAt: data.fetchedAt });
  return cache.get(key);
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url || '/', `http://localhost:${PORT}`);
    if (url.pathname === '/favicon.ico') {
      res.writeHead(204);
      res.end();
      return;
    }

    if (url.pathname === '/' || url.pathname === '/index.html') {
      const html = await fs.readFile(path.join(__dirname, 'index.html'), 'utf8');
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(html);
      return;
    }

    if (url.pathname === '/api/meta') {
      const mode = url.searchParams.get('mode') === 'sample' ? 'sample' : 'live';
      const theme = url.searchParams.get('theme') || 'dark';
      const { isSample, source, fetchedAt } = await getCards(mode, theme);
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ isSample, source, fetchedAt, mode, theme }));
      return;
    }

    if (url.pathname === '/api/reload') {
      cache.clear();
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: true }));
      return;
    }

    const svgMatch = url.pathname.match(/^\/svg\/([a-z0-9-]+\.svg)$/);
    if (svgMatch) {
      const mode = url.searchParams.get('mode') === 'sample' ? 'sample' : 'live';
      const theme = url.searchParams.get('theme') || 'dark';
      const { cards } = await getCards(mode, theme);
      const svg = cards[svgMatch[1]];
      if (!svg) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }
      res.writeHead(200, {
        'Content-Type': 'image/svg+xml; charset=utf-8',
        'Cache-Control': 'no-store',
      });
      res.end(svg);
      return;
    }

    res.writeHead(404);
    res.end('Not found');
  } catch (err) {
    res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end(`Preview error: ${err.message}`);
  }
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`[preview] Vishnu Kumar GitHub Profile Preview running at http://localhost:${PORT}`);
});
