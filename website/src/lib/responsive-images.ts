import manifest from '../data/image-manifest.json' with { type: 'json' };

export interface ImageVariant {
  src: string;
  width: number;
  height: number;
  bytes: number;
}

export interface ImageCrop {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface ImageArtDirection {
  name: 'mobile' | 'tablet';
  media: string;
  crop: ImageCrop;
  variants: ImageVariant[];
}

export interface ImageManifestEntry {
  profile: string;
  sourceHash: string;
  width: number;
  height: number;
  bytes: number;
  variants: ImageVariant[];
  artDirection?: ImageArtDirection[];
}

export interface ResponsiveImage {
  src: string;
  srcset: string | null;
  width: number | null;
  height: number | null;
  optimized: boolean;
}

const images = manifest.images as Record<
  string,
  ImageManifestEntry
>;

export function isSafeImagePath(
  src: unknown
): src is string {
  return (
    typeof src === 'string' &&
    /^\/images\/[a-zA-Z0-9_./-]+\.(jpg|jpeg|png|webp|avif)$/i
      .test(src) &&
    !src.includes('..') &&
    !src.includes('//')
  );
}

export function getImageEntry(
  src: string
): ImageManifestEntry | null {
  if (
    !isSafeImagePath(src) ||
    !Object.hasOwn(images, src)
  ) {
    return null;
  }

  return images[src];
}

export function getImageVariant(
  src: string,
  requestedWidth: number
): ImageVariant | null {
  if (
    !Number.isFinite(requestedWidth) ||
    requestedWidth <= 0
  ) {
    return null;
  }

  const entry = getImageEntry(src);

  if (!entry?.variants.length) {
    return null;
  }

  return (
    entry.variants.find(
      variant => variant.width >= requestedWidth
    ) ??
    entry.variants.at(-1) ??
    null
  );
}

export function getResponsiveImage(
  src: string,
  fallbackWidth = 640
): ResponsiveImage | null {
  if (!isSafeImagePath(src)) {
    return null;
  }

  const entry = getImageEntry(src);

  if (!entry) {
    return {
      src,
      srcset: null,
      width: null,
      height: null,
      optimized: false
    };
  }

  const fallback = getImageVariant(
    src,
    fallbackWidth
  );

  if (!fallback) {
    return {
      src,
      srcset: null,
      width: entry.width,
      height: entry.height,
      optimized: false
    };
  }

  return {
    src: fallback.src,
    srcset: entry.variants
      .map(
        variant =>
          `${variant.src} ${variant.width}w`
      )
      .join(', '),
    width: fallback.width,
    height: fallback.height,
    optimized: true
  };
}
