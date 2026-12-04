import {
  getImageEntry,
  getResponsiveImage,
  isSafeImagePath
} from './responsive-images.ts';

export interface FullscreenImage {
  src: string;
  srcset: string | null;
  width: number | null;
  height: number | null;
}

export function getFullscreenImage(
  src: string
): FullscreenImage | null {

  if (!isSafeImagePath(src)) {
    return null;
  }

  const responsive = getResponsiveImage(
    src,
    1280
  );

  if (!responsive) {
    return null;
  }

  const entry = getImageEntry(src);

  if (!entry || !responsive.optimized) {
    return {
      src,
      srcset: null,
      width: responsive.width,
      height: responsive.height
    };
  }

  const candidates = entry.variants.map(
    variant => ({
      src: variant.src,
      width: variant.width
    })
  );

  const largest = candidates.at(-1);

  if (largest && entry.width > largest.width) {
    candidates.push({
      src,
      width: entry.width
    });
  }

  return {
    src: responsive.src,
    srcset: candidates
      .map(item => `${item.src} ${item.width}w`)
      .join(', '),
    width: entry.width,
    height: entry.height
  };
}
