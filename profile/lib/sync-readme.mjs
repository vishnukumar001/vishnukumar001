/**
 * Keeps clickable project & social link blocks inside README.md synchronized
 * with `profile/config.json` and canonical GitHub repository names/URLs
 * returned by `syncConfiguredProjects` (zero duplicated URLs).
 */

import fs from 'node:fs/promises';
import { resolveConfiguredProjects } from '../cards/projects.svg.mjs';

function escAttr(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}

export function buildProjectsReadmeBlock(config, data) {
  const projects = resolveConfiguredProjects(config, data);
  const rows = [];
  for (let i = 0; i < projects.length; i += 2) {
    const left = projects[i];
    const right = projects[i + 1];
    const topPad = i === 0 ? '10px' : '12px';
    const cells = [left, right]
      .filter(Boolean)
      .map((p, cIdx) => {
        const pad = cIdx === 0 ? `${topPad} 6px 0 0` : `${topPad} 0 0 6px`;
        const visLabel = p.isPrivate ? 'Private repository — requires authorized GitHub access' : 'Public repository';
        const alt = `${p.name} — ${p.description} (${visLabel})`;
        return `    <td width="50%" valign="top" style="padding:${pad}; border:none;">
      <a href="${escAttr(p.url)}">
        <img src="./profile/assets/generated/project-${p.id}.svg" width="100%" alt="${escAttr(alt)}" />
      </a>
    </td>`;
      })
      .join('\n');
    rows.push(`  <tr>\n${cells}\n  </tr>`);
  }

  return `<!-- PROJECTS:START -->
<img src="./profile/assets/generated/projects-header.svg" width="100%" alt="${escAttr(`Featured Projects — ${projects.map((p) => p.name).join(', ')}`)}" />

<table width="100%" cellspacing="0" cellpadding="0" border="0">
${rows.join('\n')}
</table>
<!-- PROJECTS:END -->`;
}

export function buildLinksReadmeBlock(config) {
  const configured = (config.links || []).filter((l) => l.url && l.url.trim());
  const pct = (100 / Math.max(1, configured.length)).toFixed(2);
  const cells = configured
    .map((l, idx) => {
      const leftPad = idx === 0 ? '0' : '6px';
      const rightPad = idx === configured.length - 1 ? '0' : '6px';
      return `    <td width="${pct}%" valign="top" style="padding:10px ${rightPad} 0 ${leftPad}; border:none;">
      <a href="${escAttr(l.url)}">
        <img src="./profile/assets/generated/link-${l.id}.svg" width="100%" alt="${escAttr(`${l.label} — ${l.value}`)}" />
      </a>
    </td>`;
    })
    .join('\n');

  const extraLinks = [];
  if (config.readme?.extraVerifiedLinks?.website) {
    extraLinks.push(`<a href="${escAttr(config.readme.extraVerifiedLinks.website)}">Website</a>`);
  }
  if (config.readme?.extraVerifiedLinks?.x) {
    extraLinks.push(`<a href="${escAttr(config.readme.extraVerifiedLinks.x)}">X</a>`);
  }
  const extraRow = extraLinks.length
    ? `\n<p>\n  <sub>${extraLinks.join('&nbsp;·&nbsp;')}</sub>\n</p>`
    : '';

  return `<!-- LINKS:START -->
<img src="./profile/assets/generated/links-header.svg" width="100%" alt="Social and contact links" />

<table width="100%" cellspacing="0" cellpadding="0" border="0">
  <tr>
${cells}
  </tr>
</table>${extraRow}
<!-- LINKS:END -->`;
}

function replaceBlock(content, startMarker, endMarker, replacement) {
  const s = content.indexOf(startMarker);
  const e = content.indexOf(endMarker);
  if (s === -1 || e === -1 || e < s) return content;
  return `${content.slice(0, s)}${replacement}${content.slice(e + endMarker.length)}`;
}

export async function syncReadme({ config, data, readmePath }) {
  const original = await fs.readFile(readmePath, 'utf8');
  let updated = replaceBlock(
    original,
    '<!-- PROJECTS:START -->',
    '<!-- PROJECTS:END -->',
    buildProjectsReadmeBlock(config, data)
  );
  updated = replaceBlock(
    updated,
    '<!-- LINKS:START -->',
    '<!-- LINKS:END -->',
    buildLinksReadmeBlock(config)
  );
  if (updated !== original) {
    await fs.writeFile(readmePath, updated, 'utf8');
    return true;
  }
  return false;
}
