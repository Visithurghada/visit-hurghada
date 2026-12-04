import sharp from 'sharp';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

sharp.concurrency(1);

sharp.cache({
  memory: 32,
  files: 0,
  items: 20
});

const manifest = JSON.parse(
  await readFile(
    'src/data/image-manifest.json',
    'utf8'
  )
);

const publicRoot = resolve('public');

const scenarios = [
  { name: 'Small mobile', width: 320 },
  { name: 'Mobile / card', width: 640 },
  { name: 'Tablet', width: 960 },
  { name: 'Desktop', width: 1280 }
];

const totals = scenarios.map(scenario => ({
  ...scenario,
  original: 0,
  optimized: 0
}));

let decodedOriginals = 0;
let decodedVariants = 0;
let decodedArtDirectionVariants = 0;

const heroCompression = [];

function kib(bytes) {
  return (bytes / 1024).toFixed(1);
}

function savings(original, optimized) {
  return (
    (1 - optimized / original) * 100
  ).toFixed(1);
}

async function decodeVariants(
  variants,
  width,
  height,
  artDirected = false
) {
  for (const variant of variants) {
    const path = resolve(
      publicRoot,
      `.${variant.src}`
    );

    const decoded = await sharp(path, {
      failOn: 'warning'
    })
      .raw()
      .toBuffer({ resolveWithObject: true });

    assert.equal(
      decoded.info.width,
      variant.width
    );

    assert.equal(
      decoded.info.height,
      variant.height
    );

    assert.ok(decoded.data.length > 0);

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

    const encoded = await readFile(path);

    assert.equal(
      encoded.length,
      variant.bytes,
      `File size mismatch: ${variant.src}`
    );

    const metadata = await sharp(encoded).metadata();

    assert.equal(metadata.format, 'webp');

    decodedVariants++;

    if (artDirected) {
      decodedArtDirectionVariants++;
    }
  }
}

console.log(
  "========== FULL IMAGE DECODING =========="
);

for (const [src, entry] of Object.entries(
  manifest.images
)) {
  const originalPath = resolve(
    publicRoot,
    `.${src}`
  );

  const original = await sharp(originalPath, {
    failOn: 'warning'
  })
    .rotate()
    .raw()
    .toBuffer({ resolveWithObject: true });

  assert.equal(original.info.width, entry.width);
  assert.equal(original.info.height, entry.height);

  decodedOriginals++;

  await decodeVariants(
    entry.variants,
    entry.width,
    entry.height
  );

  for (const item of entry.artDirection ?? []) {
    await decodeVariants(
      item.variants,
      item.crop.width,
      item.crop.height,
      true
    );

    const baseline = entry.variants.at(-1);

    for (const variant of item.variants) {
      heroCompression.push({
        profile: item.name,
        width: variant.width,
        height: variant.height,
        bytes: variant.bytes,
        baselineBytes: baseline.bytes
      });
    }

    console.log(
      `PASS: Hero ${item.name} | ` +
      `${item.variants.length} decoded cropped variants`
    );
  }

  console.log(
    `PASS: ${src} | ` +
    `${entry.variants.length} decoded variants`
  );

  if (entry.profile === 'logo') continue;

  for (const scenario of totals) {
    const selected =
      entry.variants.find(
        item => item.width >= scenario.width
      ) ?? entry.variants.at(-1);

    scenario.original += entry.bytes;
    scenario.optimized += selected.bytes;
  }
}

console.log(
  "\n========== INDIVIDUAL IMAGE SAVINGS =========="
);

for (const [src, entry] of Object.entries(
  manifest.images
)) {
  const selected =
    entry.variants.find(
      item => item.width >= 640
    ) ?? entry.variants.at(-1);

  console.log(
    `${src.padEnd(38)} ` +
    `${kib(entry.bytes).padStart(7)} KiB -> ` +
    `${kib(selected.bytes).padStart(7)} KiB | ` +
    `${savings(entry.bytes, selected.bytes)}%`
  );
}

console.log(
  "\n========== RESPONSIVE TRANSFER ESTIMATES =========="
);

for (const scenario of totals) {
  console.log(
    `${scenario.name.padEnd(20)} ` +
    `${kib(scenario.original)} KiB -> ` +
    `${kib(scenario.optimized)} KiB | ` +
    `${savings(
      scenario.original,
      scenario.optimized
    )}% savings`
  );
}

console.log(
  "\n========== HERO ART DIRECTION COMPRESSION =========="
);

if (heroCompression.length === 0) {
  console.log(
    "INFO: No art-directed variants registered yet"
  );
} else {
  console.table(
    heroCompression.map(item => ({
      profile: item.profile,
      dimensions: `${item.width}x${item.height}`,
      payloadKiB: kib(item.bytes),
      desktopBaselineKiB: kib(item.baselineBytes),
      savings: `${savings(
        item.baselineBytes,
        item.bytes
      )}%`
    }))
  );
}

console.log(
  "\n========== FINAL INTEGRITY SUMMARY =========="
);

console.log("Decoded originals:", decodedOriginals);
console.log("Decoded variants:", decodedVariants);

console.log(
  "Decoded standard variants:",
  decodedVariants - decodedArtDirectionVariants
);

console.log(
  "Decoded art-directed variants:",
  decodedArtDirectionVariants
);

console.log("PASS: Full original image decoding");
console.log("PASS: Full optimized image decoding");
console.log("PASS: Pixel dimensions verified");
console.log("PASS: Aspect ratios verified");
console.log("PASS: Encoded file sizes verified");
console.log("PASS: WebP format verified");
console.log("PASS: No image upscaling");
console.log("PASS: Compression analysis completed");
