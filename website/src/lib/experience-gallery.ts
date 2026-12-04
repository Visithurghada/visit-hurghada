import { existsSync, statSync } from 'node:fs';
import { resolve, sep } from 'node:path';

interface GalleryMetadata {
  image: string | null;
  gallery: string[];
}

const publicRoot = resolve(process.cwd(), 'public');

export function isUsableGalleryImage(
  value: unknown
): value is string {

  if (typeof value !== 'string') return false;

  if (!/^\/images\/[a-zA-Z0-9_./-]+\.(jpg|jpeg|png|webp|avif)$/i.test(value)) {
    return false;
  }

  if (value.includes('..')) return false;

  const path = resolve(
    publicRoot,
    value.slice(1)
  );

  if (!path.startsWith(publicRoot + sep)) {
    return false;
  }

  try {
    return existsSync(path)
      && statSync(path).isFile()
      && statSync(path).size > 0;
  } catch {
    return false;
  }
}

export function resolveExperienceGallery(
  metadata: GalleryMetadata
): string[] {

  const candidates = [
    metadata.image,
    ...(Array.isArray(metadata.gallery)
      ? metadata.gallery
      : [])
  ];

  return [
    ...new Set(
      candidates.filter(isUsableGalleryImage)
    )
  ];
}
