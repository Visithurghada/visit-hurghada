export const HERO_SOURCE =
  '/images/hurghada-hero.jpg';

export const HERO_ART_DIRECTION_QUALITY = 80;

export const HERO_ART_DIRECTION = Object.freeze([
  Object.freeze({
    name: 'mobile',
    media: '(max-width: 480px)',
    aspectRatio: 390 / 604,
    position: 0.75,
    widths: Object.freeze([320, 400, 492])
  }),
  Object.freeze({
    name: 'tablet',
    media: '(max-width: 900px)',
    aspectRatio: 768 / 737,
    position: 0.70,
    widths: Object.freeze([480, 640, 795])
  })
]);

export function getHeroCrop(
  width,
  height,
  profile
) {
  if (
    !Number.isInteger(width) ||
    !Number.isInteger(height) ||
    width <= 0 ||
    height <= 0 ||
    !Number.isFinite(profile?.aspectRatio) ||
    profile.aspectRatio <= 0 ||
    !Number.isFinite(profile?.position) ||
    profile.position < 0 ||
    profile.position > 1
  ) {
    throw new TypeError(
      'Invalid hero crop configuration'
    );
  }

  const cropWidth = Math.max(
    1,
    Math.min(
      width,
      Math.floor(height * profile.aspectRatio)
    )
  );

  const cropHeight = Math.max(
    1,
    Math.min(
      height,
      Math.round(width / profile.aspectRatio)
    )
  );

  return {
    left: Math.round(
      (width - cropWidth) * profile.position
    ),
    top: Math.round(
      (height - cropHeight) / 2
    ),
    width: cropWidth,
    height: cropHeight
  };
}

export function getHeroWidths(
  cropWidth,
  requestedWidths
) {
  if (
    !Number.isInteger(cropWidth) ||
    cropWidth <= 0 ||
    !Array.isArray(requestedWidths) ||
    requestedWidths.length === 0 ||
    requestedWidths.some(
      width =>
        !Number.isInteger(width) ||
        width <= 0
    )
  ) {
    throw new TypeError(
      'Invalid hero responsive widths'
    );
  }

  return [...new Set(
    requestedWidths.map(
      width => Math.min(width, cropWidth)
    )
  )].sort((a, b) => a - b);
}
