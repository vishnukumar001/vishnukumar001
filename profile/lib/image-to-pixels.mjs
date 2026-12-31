/**
 * Converts a real photograph into a 40×40 (configurable) contribution-square
 * portrait matrix with 7 shades (0 = empty background, 1..6 = active squares).
 *
 * Uses smart edge-seeded flood fill to cleanly remove the smooth studio wall
 * background so Vishnu's head, hair, glasses, face, ears, neck, and blazer
 * silhouette emerge naturally from empty rounded squares while keeping natural
 * light/dark facial polarity (never a photo-negative).
 */

import path from 'node:path';
import sharp from 'sharp';

/**
 * Computes perceptual luminance (0..1) from RGB 0..255.
 */
function luminance(r, g, b) {
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}

/**
 * Computes RGB Euclidean distance (0..~441).
 */
function colorDist(r1, g1, b1, r2, g2, b2) {
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

/**
 * Converts the configured avatar image into { size, grid, cropBox }.
 * `grid` is a 2D array [row][col] of integers in 0..6.
 */
export async function imageToPixelGrid(avatarConfig, rootDir = process.cwd()) {
  const imgPath = path.resolve(rootDir, avatarConfig.path || 'profile/avatar.jpg');
  const size = avatarConfig.gridSize || 40;
  const meta = await sharp(imgPath).metadata();
  const imgW = meta.width || 1000;
  const imgH = meta.height || 1000;

  const crop = avatarConfig.crop || { left: 0.25, top: 0.0, width: 0.5, height: 0.5 };
  const extractLeft = Math.max(0, Math.round(imgW * crop.left));
  const extractTop = Math.max(0, Math.round(imgH * crop.top));
  const extractWidth = Math.min(imgW - extractLeft, Math.round(imgW * crop.width));
  const extractHeight = Math.min(imgH - extractTop, Math.round(imgH * crop.height));

  // Sample slightly sharpened RGB pixels at target grid resolution
  const { data } = await sharp(imgPath)
    .extract({
      left: extractLeft,
      top: extractTop,
      width: extractWidth,
      height: extractHeight,
    })
    .resize(size, size, {
      fit: 'cover',
      position: 'center',
      kernel: sharp.kernel.lanczos3,
    })
    .sharpen({ sigma: 0.85, m1: 0.9, m2: 1.5 })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const pixels = [];
  for (let y = 0; y < size; y++) {
    const row = [];
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 3;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      row.push({ r, g, b, lum: luminance(r, g, b) });
    }
    pixels.push(row);
  }

  // Border-seeded background detection (removes smooth studio wall while keeping white shirt collar)
  const isBg = Array.from({ length: size }, () => Array(size).fill(false));
  const autoBg = avatarConfig.autoDetectFaceBg !== false;

  if (autoBg) {
    // Average top-left & top-right corner patches to estimate background color
    const samples = [];
    for (let y = 0; y < Math.max(3, Math.floor(size * 0.18)); y++) {
      for (const x of [0, 1, 2, size - 3, size - 2, size - 1]) {
        if (x >= 0 && x < size) samples.push(pixels[y][x]);
      }
    }
    const bgR = samples.reduce((s, p) => s + p.r, 0) / samples.length;
    const bgG = samples.reduce((s, p) => s + p.g, 0) / samples.length;
    const bgB = samples.reduce((s, p) => s + p.b, 0) / samples.length;
    const bgLum = luminance(bgR, bgG, bgB);

    const queue = [];
    const visited = Array.from({ length: size }, () => Array(size).fill(false));

    const tryEnqueue = (x, y) => {
      if (x < 0 || x >= size || y < 0 || y >= size || visited[y][x]) return;
      visited[y][x] = true;
      const p = pixels[y][x];
      const distToBg = colorDist(p.r, p.g, p.b, bgR, bgG, bgB);
      // Warm beige/grey studio wall stays bright and close to corner hue (never dark hair or navy blazer)
      const looksLikeWall =
        p.lum > Math.max(0.56, bgLum - 0.24) &&
        distToBg < 68;
      if (looksLikeWall) {
        isBg[y][x] = true;
        queue.push([x, y]);
      }
    };

    // Seed from top, left, and right edges (NOT bottom edge so shirt collar stays intact)
    for (let x = 0; x < size; x++) tryEnqueue(x, 0);
    for (let y = 0; y < Math.floor(size * 0.85); y++) {
      tryEnqueue(0, y);
      tryEnqueue(size - 1, y);
    }

    while (queue.length > 0) {
      const [cx, cy] = queue.shift();
      const cp = pixels[cy][cx];
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = cx + dx;
        const ny = cy + dy;
        if (nx < 0 || nx >= size || ny < 0 || ny >= size || visited[ny][nx]) continue;
        // Don't flood inside the bottom-center shirt collar area
        if (ny > size * 0.82 && nx > size * 0.28 && nx < size * 0.72) continue;
        const np = pixels[ny][nx];
        const stepDist = colorDist(np.r, np.g, np.b, cp.r, cp.g, cp.b);
        const wallDist = colorDist(np.r, np.g, np.b, bgR, bgG, bgB);
        if (np.lum > 0.56 && (stepDist < 26 || wallDist < 54)) {
          visited[ny][nx] = true;
          isBg[ny][nx] = true;
          queue.push([nx, ny]);
        }
      }
    }
  }

  // Compute robust percentile range over foreground pixels for crisp contrast
  const fgLums = [];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (!isBg[y][x]) fgLums.push(pixels[y][x].lum);
    }
  }
  fgLums.sort((a, b) => a - b);
  const low = fgLums.length > 10 ? fgLums[Math.floor(fgLums.length * 0.04)] : 0.08;
  const high = fgLums.length > 10 ? fgLums[Math.floor(fgLums.length * 0.96)] : 0.92;
  const span = Math.max(0.25, high - low);

  const contrast = avatarConfig.contrast ?? 1.18;
  const gamma = avatarConfig.gamma ?? 1.0;

  // Shades:
  //   0 = empty background square
  //   1..6 = active subject squares mapped with natural luminance polarity:
  //          In portraitShades[0..6], shade 0 is empty/card-subtle,
  //          shade 1 is dark shadow (hair, glasses, pupils, blazer),
  //          shade 6 is brightest highlight (skin forehead/cheeks/nose/shirt)!
  //   For light mode, config.theme.light.portraitShades is ordered bright->dark so
  //   we map shade indexes carefully via CSS variables --p-0..--p-6 OR directly
  //   with semantic naming (0 = empty, 1 = deepest shadow, 6 = highlight).
  //
  // Check config:
  //   dark.portraitShades:  [empty #21262D, #3E191E, #612026, #8B262E, #B8333A, #E0484D, #FF7B72]
  //                         (1 = dark hair/eyes, 6 = bright skin highlights ✓)
  //   light.portraitShades: [#F3E6E7, #F8C6C8, #F09499, #E26269, #CC3740, #A1222A, #64141B]
  //   WAIT! In light mode, hair should be DARK crimson (#64141B) and skin highlights LIGHT pink (#F8C6C8)!
  //   So let's keep light.portraitShades reversed (1 = dark hair #64141B .. 6 = light skin #F8C6C8)
  //   right here in theme or config so index 1..6 always matches natural human polarity!
  const grid = Array.from({ length: size }, (_, y) =>
    Array.from({ length: size }, (_, x) => {
      if (isBg[y][x]) return 0;
      let t = (pixels[y][x].lum - low) / span;
      t = Math.max(0, Math.min(1, t));
      // Mild S-curve contrast boost around midtones
      t = (t - 0.5) * contrast + 0.5;
      t = Math.max(0, Math.min(1, t));
      t = Math.pow(t, gamma);
      // Map 0..1 -> integer 1..6 (0 reserved strictly for background)
      return 1 + Math.min(5, Math.floor(t * 6));
    })
  );

  return {
    size,
    grid,
    cropBox: { left: extractLeft, top: extractTop, width: extractWidth, height: extractHeight },
  };
}
