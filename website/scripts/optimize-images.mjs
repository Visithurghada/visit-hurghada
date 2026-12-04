import sharp from 'sharp';

import {
  HERO_SOURCE,
  HERO_ART_DIRECTION_QUALITY,
  HERO_ART_DIRECTION,
  getHeroCrop,
  getHeroWidths
} from '../src/lib/hero-art-direction.mjs';

import {
  readdir,
  mkdir,
  readFile,
  writeFile,
  rename,
  stat
} from 'node:fs/promises';

import {
  join,
  relative,
  dirname,
  extname,
  resolve
} from 'node:path';

import { createHash } from 'node:crypto';

const root = resolve('public/images');
const output = join(root, 'optimized');

const manifestPath = resolve(
  'src/data/image-manifest.json'
);

const extensions = /\.(jpg|jpeg|png|webp|avif)$/i;

sharp.concurrency(1);

sharp.cache({
  memory: 32,
  files: 0,
  items: 20
});

const profiles = {
  experience: {
    widths: [320, 640, 960, 1280, 1920],
    quality: 82
  },
  category: {
    widths: [200, 320, 400, 480, 640, 768, 960, 1440],
    quality: 82
  },
  hero: {
    widths: [640, 960, 1280, 1600],
    quality: 85
  },
  logo: {
    widths: [128, 256, 512],
    quality: 92
  }
};

function getProfile(path) {
  if (path.startsWith('tours/')) {
    return 'experience';
  }

  if (path.startsWith('logo-')) {
    return 'logo';
  }

  if (path === 'hurghada-hero.jpg') {
    return 'hero';
  }

  return 'category';
}

async function scan(directory) {
  const files = [];

  const entries = await readdir(directory, {
    withFileTypes: true
  });

  for (const entry of entries.sort(
    (a, b) => a.name.localeCompare(b.name)
  )) {
    const path = join(directory, entry.name);

    if (path === output) continue;

    if (entry.isDirectory()) {
      files.push(...await scan(path));
    } else if (
      entry.isFile() &&
      extensions.test(entry.name)
    ) {
      files.push(path);
    }
  }

  return files;
}

async function generateHeroArtDirection({
  original,
  sourceHash,
  width,
  height,
  stem
}) {
  const artDirection = [];

  for (const profile of HERO_ART_DIRECTION) {
    const crop = getHeroCrop(
      width,
      height,
      profile
    );

    const widths = getHeroWidths(
      crop.width,
      profile.widths
    );

    const variantHash = createHash('sha256')
      .update(JSON.stringify({
        sourceHash,
        name: profile.name,
        crop,
        widths,
        quality: HERO_ART_DIRECTION_QUALITY,
        effort: 4,
        sharp: sharp.versions.sharp,
        vips: sharp.versions.vips,
        webp: sharp.versions.webp,
        schemaVersion: 1
      }))
      .digest('hex')
      .slice(0, 16);

    const cropped = await sharp(original)
      .rotate()
      .extract(crop)
      .png()
      .toBuffer();

    const variants = [];

    for (const targetWidth of widths) {
      const filename =
        `${stem}-${profile.name}-` +
        `${variantHash}-${targetWidth}w.webp`;

      const destination = join(output, filename);

      await mkdir(dirname(destination), {
        recursive: true
      });

      const temporary = `${destination}.tmp`;

      const info = await sharp(cropped)
        .resize({
          width: targetWidth,
          withoutEnlargement: true
        })
        .webp({
          quality: HERO_ART_DIRECTION_QUALITY,
          effort: 4
        })
        .toFile(temporary);

      const expectedHeight =
        crop.height * targetWidth / crop.width;

      if (
        info.width !== targetWidth ||
        info.width > crop.width ||
        info.height > crop.height ||
        Math.abs(info.height - expectedHeight) > 1 ||
        info.format !== 'webp'
      ) {
        throw new Error(
          `Invalid hero crop variant: ${filename}`
        );
      }

      await rename(temporary, destination);

      const file = await stat(destination);

      variants.push({
        src: `/images/optimized/${filename}`,
        width: info.width,
        height: info.height,
        bytes: file.size
      });

      optimizedBytes += file.size;
      variantCount++;
    }

    artDirection.push({
      name: profile.name,
      media: profile.media,
      crop,
      variants
    });

    console.log(
      `PASS: Hero ${profile.name} | ` +
      `${crop.width}x${crop.height} | ` +
      `${variants.length} cropped variants`
    );
  }

  return artDirection;
}

const manifest = {
  schemaVersion: 1,
  format: 'webp',
  images: {}
};

let originalBytes = 0;
let optimizedBytes = 0;
let variantCount = 0;

const files = await scan(root);

for (const source of files) {
  const relativePath = relative(root, source);

  const profileName = getProfile(relativePath);
  const profile = profiles[profileName];

  const original = await readFile(source);
  const metadata = await sharp(original).metadata();

  const rotated = [5, 6, 7, 8].includes(
    metadata.orientation ?? 1
  );

  const width = rotated
    ? metadata.height
    : metadata.width;

  const height = rotated
    ? metadata.width
    : metadata.height;

  if (!width || !height) {
    throw new Error(
      `Invalid dimensions: ${relativePath}`
    );
  }

  const sourceHash = createHash('sha256')
    .update(original)
    .digest('hex');

  const variantHash = createHash('sha256')
    .update(JSON.stringify({
      sourceHash,
      profile,
      sharp: sharp.versions.sharp,
      vips: sharp.versions.vips,
      webp: sharp.versions.webp,
      schemaVersion: 1
    }))
    .digest('hex')
    .slice(0, 16);

  const widths = [...new Set(
    profile.widths.map(
      requested => Math.min(requested, width)
    )
  )].sort((a, b) => a - b);

  const variants = [];

  const stem = relativePath.slice(
    0,
    -extname(relativePath).length
  );

  originalBytes += original.length;

  for (const targetWidth of widths) {
    const filename =
      `${stem}-${extname(relativePath).slice(1)}` +
      `-${variantHash}-${targetWidth}w.webp`;

    const destination = join(output, filename);

    await mkdir(dirname(destination), {
      recursive: true
    });

    const temporary = `${destination}.tmp`;

    const info = await sharp(original)
      .rotate()
      .resize({
        width: targetWidth,
        withoutEnlargement: true
      })
      .webp({
        quality: profile.quality,
        effort: 4
      })
      .toFile(temporary);

    if (
      info.width !== targetWidth ||
      info.width > width ||
      info.height > height ||
      info.format !== 'webp'
    ) {
      throw new Error(
        `Invalid variant: ${filename}`
      );
    }

    await rename(temporary, destination);

    const file = await stat(destination);

    variants.push({
      src: `/images/optimized/${filename}`,
      width: info.width,
      height: info.height,
      bytes: file.size
    });

    optimizedBytes += file.size;
    variantCount++;
  }

  manifest.images[`/images/${relativePath}`] = {
    profile: profileName,
    sourceHash,
    width,
    height,
    bytes: original.length,
    variants
  };

  if (`/images/${relativePath}` === HERO_SOURCE) {
    manifest.images[HERO_SOURCE].artDirection =
      await generateHeroArtDirection({
        original,
        sourceHash,
        width,
        height,
        stem
      });
  }

  console.log(
    `PASS: ${relativePath} | ` +
    `${width}x${height} | ` +
    `${variants.length} variants`
  );
}

await mkdir(dirname(manifestPath), {
  recursive: true
});

const temporaryManifest = `${manifestPath}.tmp`;

await writeFile(
  temporaryManifest,
  JSON.stringify(manifest, null, 2) + '\n'
);

await rename(temporaryManifest, manifestPath);

console.log('\n========== OPTIMIZATION SUMMARY ==========');

console.log("Original images:", files.length);
console.log("Generated variants:", variantCount);

console.log(
  "Original storage:",
  (originalBytes / 1024 / 1024).toFixed(2),
  "MiB"
);

console.log(
  "Generated variant storage:",
  (optimizedBytes / 1024 / 1024).toFixed(2),
  "MiB"
);

console.log("PASS: Image manifest generated");
console.log("PASS: Original images preserved");
console.log("PASS: No image upscaling");
