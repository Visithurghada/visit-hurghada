import assert from 'node:assert/strict';
import sharp from 'sharp';

import {
  HERO_SOURCE,
  HERO_ART_DIRECTION_QUALITY,
  HERO_ART_DIRECTION,
  getHeroCrop,
  getHeroWidths
} from '../src/lib/hero-art-direction.mjs';

import {
  readFile,
  stat,
  readdir,
  realpath
} from 'node:fs/promises';

import {
  resolve,
  join,
  sep
} from 'node:path';

import { createHash } from 'node:crypto';

sharp.concurrency(1);

sharp.cache({
  memory: 32,
  files: 0,
  items: 20
});

const publicRoot = await realpath('public');
const imageRoot = await realpath('public/images');

const optimizedRoot = await realpath(
  'public/images/optimized'
);

const manifest = JSON.parse(
  await readFile(
    'src/data/image-manifest.json',
    'utf8'
  )
);

const profiles = {
  experience: [320, 640, 960, 1280, 1920],
  category: [200, 320, 400, 480, 640, 768, 960, 1440],
  hero: [640, 960, 1280, 1600],
  logo: [128, 256, 512]
};

assert.equal(manifest.schemaVersion, 1);
assert.equal(manifest.format, 'webp');

assert.ok(
  manifest.images &&
  typeof manifest.images === 'object' &&
  !Array.isArray(manifest.images)
);

const registeredVariants = new Set();

let sourceCount = 0;
let variantCount = 0;
let artDirectionCount = 0;

const requireArtDirection =
  process.argv.includes('--require-art-direction');
let originalBytes = 0;
let optimizedBytes = 0;

async function resolveAsset(src, allowedRoot) {
  assert.equal(typeof src, 'string');

  assert.ok(
    /^\/images\/[a-zA-Z0-9_./-]+\.(jpg|jpeg|png|webp|avif)$/i
      .test(src),
    `Invalid asset URL: ${src}`
  );

  assert.ok(
    !src.includes('..'),
    `Unsafe asset URL: ${src}`
  );

  const path = await realpath(
    resolve(publicRoot, `.${src}`)
  );

  assert.ok(
    path.startsWith(allowedRoot + sep),
    `Asset outside permitted directory: ${src}`
  );

  return path;
}

async function validateVariants(variants, width, height) {
  for (const variant of variants) {
    assert.ok(
      !registeredVariants.has(variant.src),
      `Duplicate variant: ${variant.src}`
    );

    const path = await resolveAsset(
      variant.src,
      optimizedRoot
    );

    const info = await stat(path);
    const image = await sharp(path).metadata();

    assert.ok(info.isFile());
    assert.ok(info.size > 0);

    assert.equal(image.format, 'webp');
    assert.equal(image.width, variant.width);
    assert.equal(image.height, variant.height);
    assert.equal(info.size, variant.bytes);

    assert.ok(variant.width <= width);
    assert.ok(variant.height <= height);

    const expectedHeight =
      height * variant.width / width;

    assert.ok(
      Math.abs(
        variant.height - expectedHeight
      ) <= 1,
      `Aspect ratio mismatch: ${variant.src}`
    );

    registeredVariants.add(variant.src);

    optimizedBytes += info.size;
    variantCount++;
  }
}

async function validateHeroArtDirection(
  entry,
  width,
  height
) {
  if (!Object.hasOwn(entry, 'artDirection')) {
    assert.ok(
      !requireArtDirection,
      'Required hero art direction is missing'
    );

    console.log(
      'INFO: Legacy hero manifest without crops'
    );

    return;
  }

  assert.ok(Array.isArray(entry.artDirection));

  assert.deepEqual(
    entry.artDirection.map(item => item.name),
    HERO_ART_DIRECTION.map(profile => profile.name),
    'Incorrect hero art direction profiles'
  );

  for (const [index, profile] of
    HERO_ART_DIRECTION.entries()
  ) {
    const item = entry.artDirection[index];

    const crop = getHeroCrop(
      width,
      height,
      profile
    );

    assert.equal(item.media, profile.media);
    assert.deepEqual(item.crop, crop);

    assert.ok(crop.left >= 0);
    assert.ok(crop.top >= 0);
    assert.ok(crop.width > 0);
    assert.ok(crop.height > 0);

    assert.ok(
      crop.left + crop.width <= width
    );

    assert.ok(
      crop.top + crop.height <= height
    );

    const widths = getHeroWidths(
      crop.width,
      profile.widths
    );

    assert.ok(Array.isArray(item.variants));

    assert.deepEqual(
      item.variants.map(variant => variant.width),
      widths,
      `Incorrect ${profile.name} hero widths`
    );

    const variantHash = createHash('sha256')
      .update(JSON.stringify({
        sourceHash: entry.sourceHash,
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

    for (const variant of item.variants) {
      const expectedSrc =
        `/images/optimized/hurghada-hero-` +
        `${profile.name}-${variantHash}-` +
        `${variant.width}w.webp`;

      assert.equal(
        variant.src,
        expectedSrc,
        'Incorrect hero variant URL'
      );
    }

    await validateVariants(
      item.variants,
      crop.width,
      crop.height
    );

    artDirectionCount += item.variants.length;

    console.log(
      `PASS: Hero ${profile.name} | ` +
      `${crop.width}x${crop.height} | ` +
      `${item.variants.length} valid cropped variants`
    );
  }
}

for (const [src, entry] of Object.entries(
  manifest.images
)) {
  const source = await resolveAsset(
    src,
    imageRoot
  );

  assert.ok(
    !source.startsWith(optimizedRoot + sep),
    `Generated image registered as original: ${src}`
  );

  const original = await readFile(source);
  const metadata = await sharp(original).metadata();

  const hash = createHash('sha256')
    .update(original)
    .digest('hex');

  assert.equal(entry.sourceHash, hash, src);
  assert.equal(entry.bytes, original.length, src);

  const rotated = [5, 6, 7, 8].includes(
    metadata.orientation ?? 1
  );

  const width = rotated
    ? metadata.height
    : metadata.width;

  const height = rotated
    ? metadata.width
    : metadata.height;

  assert.ok(width && height);

  assert.equal(entry.width, width, src);
  assert.equal(entry.height, height, src);

  const expectedProfile =
    src.startsWith('/images/tours/')
      ? 'experience'
      : src.startsWith('/images/logo-')
        ? 'logo'
        : src === '/images/hurghada-hero.jpg'
          ? 'hero'
          : 'category';

  assert.equal(
    entry.profile,
    expectedProfile,
    src
  );

  const expectedWidths = [...new Set(
    profiles[entry.profile].map(
      value => Math.min(value, width)
    )
  )].sort((a, b) => a - b);

  assert.ok(Array.isArray(entry.variants));

  assert.deepEqual(
    entry.variants.map(item => item.width),
    expectedWidths,
    `Incorrect responsive widths: ${src}`
  );

  await validateVariants(
    entry.variants,
    width,
    height
  );

  if (src === HERO_SOURCE) {
    await validateHeroArtDirection(
      entry,
      width,
      height
    );
  } else {
    assert.ok(
      !Object.hasOwn(entry, 'artDirection'),
      `Unexpected art direction: ${src}`
    );
  }

  originalBytes += original.length;
  sourceCount++;

  console.log(
    `PASS: ${src} | ` +
    `${entry.variants.length} valid variants`
  );
}

async function scan(directory) {
  const files = [];

  for (const entry of await readdir(directory, {
    withFileTypes: true
  })) {
    const path = join(directory, entry.name);

    if (entry.isDirectory()) {
      files.push(...await scan(path));
    } else if (entry.isFile()) {
      files.push(path);
    }
  }

  return files;
}

const originalFiles = (await scan(imageRoot))
  .filter(path =>
    !path.startsWith(optimizedRoot + sep) &&
    /\.(jpg|jpeg|png|webp|avif)$/i.test(path)
  );

assert.equal(
  originalFiles.length,
  sourceCount,
  'Original image inventory mismatch'
);

for (const path of originalFiles) {
  const src = path
    .slice(publicRoot.length)
    .split(sep)
    .join('/');

  assert.ok(
    Object.hasOwn(manifest.images, src),
    `Unregistered original: ${src}`
  );
}

const generatedFiles = await scan(
  optimizedRoot
);

const orphanedFiles = generatedFiles.filter(
  path => {
    const src = path
      .slice(publicRoot.length)
      .split(sep)
      .join('/');

    return !registeredVariants.has(src);
  }
);

console.log('\n========== MANIFEST VALIDATION ==========');

console.log("Original images:", sourceCount);
console.log("Validated variants:", variantCount);
console.log("Art-directed variants:", artDirectionCount);
console.log(
  "Standard variants:",
  variantCount - artDirectionCount
);
console.log("Orphaned files:", orphanedFiles.length);

console.log(
  "Original storage:",
  (originalBytes / 1024 / 1024).toFixed(2),
  "MiB"
);

console.log(
  "Optimized storage:",
  (optimizedBytes / 1024 / 1024).toFixed(2),
  "MiB"
);

for (const path of orphanedFiles) {
  console.warn("WARNING: Unregistered file:", path);
}

console.log("PASS: Source image hashes");
console.log("PASS: Complete source inventory");
console.log("PASS: Responsive width profiles");
console.log("PASS: Image dimensions");
console.log("PASS: Original aspect ratios");

if (artDirectionCount > 0) {
  console.log("PASS: Hero crop geometry");
  console.log("PASS: Hero crop aspect ratios");
  console.log("PASS: Hero crop asset hashes");
  console.log("PASS: Hero responsive width profiles");
}
console.log("PASS: WebP format");
console.log("PASS: File sizes");
console.log("PASS: No duplicate variants");
console.log("PASS: No image upscaling");
console.log("PASS: Asset path safety");
if (requireArtDirection) {
  assert.ok(
    Object.hasOwn(manifest.images, HERO_SOURCE),
    'Hero source missing'
  );

  assert.ok(
    artDirectionCount > 0,
    'No art-directed variants validated'
  );

  assert.equal(
    orphanedFiles.length,
    0,
    'Unregistered optimized assets detected'
  );
}

console.log("PASS: Responsive image manifest");
