# Setup, Customization & Automation Guide

This repository generates nine animated, contribution-square SVG cards for **Vishnu Kumar (`@vishnukumar001`)**'s GitHub Profile README — with zero frontend frameworks, zero paid APIs, and automatic GitHub light/dark mode support.

---

## 1. Quick Start (Local)

```bash
npm install
npm run build        # Fetch live public GitHub data + render all 9 SVGs
npm run validate     # Verify SVGs, README paths, workflow YAML, and secrets
npm run preview      # Open interactive 1280px preview at http://localhost:4173
```

To test offline layout preview with clearly labeled mock data:

```bash
npm run build:sample
```

---

## 2. Connecting a GitHub Token Securely

Without a token, `profile/fetch.mjs` uses GitHub's public REST API (60 req/hr limit) plus the public contribution calendar page.

For higher rate limits (5,000 req/hr) and exact GraphQL commit/PR/issue/contribution counts (including private contribution totals if enabled on your profile):

1. Create a **Fine-grained Personal Access Token** (or classic token with `read:user` scope) in GitHub **Settings → Developer settings → Personal access tokens**.
2. **Locally:** Copy `.env.example` to `.env` and paste your token:
   ```bash
   cp .env.example .env
   # Edit .env: GITHUB_TOKEN=ghp_...
   ```
   `.env` is gitignored — **never commit it**.
3. **In GitHub Actions:** Go to your profile repo **Settings → Secrets and variables → Actions → New repository secret**, name it `PROFILE_GITHUB_TOKEN`, and paste the token.
   - If you skip this secret, the workflow automatically falls back to the built-in `GITHUB_TOKEN`.

---

## 3. Enabling GitHub Actions & Workflow Permissions

1. Open your profile repository (`vishnukumar001/vishnukumar001`) on GitHub.
2. Go to **Settings → Actions → General**.
3. Under **Workflow permissions**, select **Read and write permissions** and click **Save**.
   (The workflow also declares `permissions: contents: write` explicitly.)
4. Go to the **Actions** tab, select **Update Profile Cards**, and click **Run workflow** once to verify.

### How Daily Updates Work
- `.github/workflows/profile-cards.yml` runs automatically once a day (`15 2 * * *` UTC / 07:45 IST) and supports manual runs via `workflow_dispatch`.
- It fetches current GitHub data, regenerates all 9 SVGs, runs `npm run validate`, and commits **only** if files under `profile/assets/generated/` actually changed.
- Commits include `[skip ci]` and a guard condition so the workflow never triggers an infinite loop.

---

## 4. Publishing Your Profile README

> **Back up your existing `README.md` first!**

Your existing `vishnukumar001/vishnukumar001` repository already has a README and docs. Before replacing it:

1. Copy your current README in the profile repo to `README.backup.md`.
2. Copy the generated files from this workspace into your `vishnukumar001/vishnukumar001` repository:
   - `README.md`
   - `profile/`
   - `.github/workflows/profile-cards.yml`
   - `package.json`, `package-lock.json`, `.gitignore`, `.env.example`
3. Commit and push when you are satisfied with the preview.
4. Note: `profile/.cache/` is gitignored and rebuilt automatically on each fetch.

---

## 5. Customizing Your Identity, Photo & Palette

Everything lives in **`profile/config.json`** — no need to touch SVG card logic:

- **Name, role, education, tagline:** edit `identity`.
- **Portrait photo:** replace `profile/avatar.jpg`, then adjust `avatar.crop` (`left`, `top`, `width`, `height` in `0..1`), `contrast`, or `gamma`, and re-run `npm run generate -- --cached`.
- **Colors:** edit `theme.dark` and `theme.light` (7 `portraitShades` + 5 contribution `levels`).
- **About Git Log:** edit `aboutLog.entries` (entries referencing a `repo` auto-pull real GitHub update dates).
- **Tech Stack tiles:** edit `stack` (8 tiles per row; supports `simple-icons` keys like `siPython` or custom symbols like `custom:shield`).
- **Featured Projects:** edit `projects` (`id`, `name`, `repo`, `repository_url`, `visibility`, `category`, `description`, `language`, `tags`, `featured`, `enabled`). Private projects remain displayed without exposing source code or private API data.
- **Social Links:** add your Instagram URL under `links` (currently left blank/unconfigured rather than inventing a handle).

---

## 6. Counting Conventions & Honest Data Notes

- **Language percentages (`languages.svg`):** GitHub's language API measures **detected source-code bytes** across non-fork public repositories — *not* time spent programming or commit count. Squares are rounded with Hamilton's largest-remainder method so the 10×10 grid always sums to exactly 100.
- **Contribution streaks (`streak.svg`):** Calculated from normalized UTC calendar days where `count >= 1`. Longest streak is the longest consecutive active run in the fetched 365-day window. Current streak counts backwards from today, keeping yesterday's streak alive until UTC midnight if today has 0 contributions yet.
- **Statistics towers (`stats.svg`):** Heights use logarithmic scaling (`log10(value + 1)`) with a minimum height of 2 blocks for any non-zero value so small metrics remain legible alongside large ones.
- **Build footer (`footer.svg`):** Visual simulation of the local/CI build sequence, not a live push stream from GitHub.
- **Project selection (`projects.svg`):** Built from verified public repos (`stitch_nexora_code_ai_platform`, `Yashi`, `CertiChain`, `learning-os-520-hour-roadmap`). Candidate names mentioned during planning that do not exist as public repos on `@vishnukumar001` (`HACKMATE AI`, `LAST ZONE`) were intentionally excluded rather than fabricated.
- **GitHub SVG compatibility:** GitHub renders embedded SVG image tags without JavaScript. All cards use CSS `@keyframes`, `@media (prefers-color-scheme: dark)`, and `@media (prefers-reduced-motion: reduce)`, with base SVG attributes matching the final static readable state so every card looks complete even if animations are stripped.
