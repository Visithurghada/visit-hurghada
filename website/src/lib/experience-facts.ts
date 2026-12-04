import type { Language } from '../i18n/config.ts';

import {
  getExperienceUI
} from '../i18n/experience-ui.ts';

import {
  getMinimumAdults
} from './booking-participants.ts';

interface FactsMetadata {
  destination: string;
  durationMinutes: number | null;
  durationStatus: string;
  durationType?: string;
  durationScope?: string;
  durationOptionsNights: number[];
  activityDurationMinutes?: number;
  inquiryOnly: boolean;
}

interface ModeConfig {
  enabled: boolean;
  maximumGuests?: number | null;
}

interface FactsBookingConfig {
  private: ModeConfig;
  shared: ModeConfig;
  participantRules?: {
    minimumAdults?: number;
  } | null;
}

export interface ExperienceFact {
  id: string;
  label: string;
  value: string;
}

const destinations: Record<
  string,
  Record<Language, string>
> = {
  hurghada: {
    en: 'Hurghada',
    de: 'Hurghada'
  },
  luxor: {
    en: 'Luxor',
    de: 'Luxor'
  },
  cairo: {
    en: 'Cairo',
    de: 'Kairo'
  },
  'el-gouna': {
    en: 'El Gouna',
    de: 'El Gouna'
  },
  'abu-dabbab': {
    en: 'Abu Dabbab',
    de: 'Abu Dabbab'
  },
  'orange-bay': {
    en: 'Orange Bay',
    de: 'Orange Bay'
  },
  'paradise-island': {
    en: 'Paradise Island',
    de: 'Paradise Island'
  },
  'makadi-bay': {
    en: 'Makadi Bay',
    de: 'Makadi Bay'
  },
  'red-sea': {
    en: 'Red Sea',
    de: 'Rotes Meer'
  }
};

function positiveInteger(
  value: unknown
): value is number {
  return typeof value === 'number'
    && Number.isSafeInteger(value)
    && value > 0;
}

export function formatDuration(
  minutes: number,
  language: Language
): string {

  if (!positiveInteger(minutes)) return '';

  const ui = getExperienceUI(language);

  const hours = Math.floor(minutes / 60);
  const remaining = minutes % 60;

  const parts: string[] = [];

  if (hours > 0) {
    parts.push(
      `${hours} ${hours === 1 ? ui.hour : ui.hours}`
    );
  }

  if (remaining > 0) {
    parts.push(`${remaining} ${ui.minutes}`);
  }

  return parts.join(' ');
}

export function getExperienceDuration(
  metadata: FactsMetadata,
  language: Language
): string {

  const ui = getExperienceUI(language);

  if (metadata.durationStatus !== 'confirmed') {
    return ui.durationOnRequest;
  }

  const nights = [
    ...new Set(
      (metadata.durationOptionsNights || [])
        .filter(positiveInteger)
    )
  ].sort((a, b) => a - b);

  if (nights.length) {

    return nights.map(value =>
      `${value} ${value === 1 ? ui.night : ui.nights}`
    ).join(` ${ui.or} `);
  }

  if (metadata.durationType === 'flexible') {
    return ui.flexibleDuration;
  }

  if (positiveInteger(metadata.durationMinutes)) {

    const duration = formatDuration(
      metadata.durationMinutes,
      language
    );

    return metadata.durationScope === 'on-water'
      ? `${duration} ${ui.onWater}`
      : duration;
  }

  return ui.durationOnRequest;
}

export function getExperienceFacts(
  metadata: FactsMetadata,
  config: FactsBookingConfig,
  language: Language
): ExperienceFact[] {

  const ui = getExperienceUI(language);

  const facts: ExperienceFact[] = [];

  facts.push({
    id: 'duration',
    label: ui.duration,
    value: getExperienceDuration(metadata, language)
  });

  const destination =
    destinations[metadata.destination]?.[language];

  if (destination) {
    facts.push({
      id: 'destination',
      label: ui.destination,
      value: destination
    });
  }

  const privateEnabled =
    config.private.enabled === true;

  const sharedEnabled =
    config.shared.enabled === true;

  let tourType: string = ui.inquiryOnly;

  if (!metadata.inquiryOnly) {

    if (privateEnabled && sharedEnabled) {
      tourType = ui.privateOrShared;
    } else if (privateEnabled) {
      tourType = ui.privateTour;
    } else if (sharedEnabled) {
      tourType = ui.sharedTour;
    }
  }

  facts.push({
    id: 'tour-type',
    label: ui.tourType,
    value: tourType
  });

  if (metadata.inquiryOnly) {

    facts.push({
      id: 'capacity',
      label: ui.bookingCapacity,
      value: ui.departureDependent
    });

  } else {

    const privateMaximum =
      privateEnabled
        ? config.private.maximumGuests
        : null;

    const sharedMaximum =
      sharedEnabled
        ? config.shared.maximumGuests
        : null;

    const capacity = (value: number) =>
      `${ui.upTo} ${value} ${ui.participants}`;

    if (
      privateEnabled
      && sharedEnabled
      && positiveInteger(privateMaximum)
      && positiveInteger(sharedMaximum)
      && privateMaximum !== sharedMaximum
    ) {

      facts.push({
        id: 'capacity-private',
        label: `${ui.bookingCapacity} — ${ui.privateTour}`,
        value: capacity(privateMaximum)
      });

      facts.push({
        id: 'capacity-shared',
        label: `${ui.bookingCapacity} — ${ui.sharedTour}`,
        value: capacity(sharedMaximum)
      });

    } else if (
      privateEnabled
      && sharedEnabled
      && positiveInteger(privateMaximum)
      && positiveInteger(sharedMaximum)
    ) {

      facts.push({
        id: 'capacity',
        label: ui.bookingCapacity,
        value: capacity(privateMaximum)
      });

    } else {

      if (positiveInteger(privateMaximum)) {
        facts.push({
          id: 'capacity-private',
          label: privateEnabled && sharedEnabled
            ? `${ui.bookingCapacity} — ${ui.privateTour}`
            : ui.bookingCapacity,
          value: capacity(privateMaximum)
        });
      }

      if (positiveInteger(sharedMaximum)) {
        facts.push({
          id: 'capacity-shared',
          label: privateEnabled && sharedEnabled
            ? `${ui.bookingCapacity} — ${ui.sharedTour}`
            : ui.bookingCapacity,
          value: capacity(sharedMaximum)
        });
      }
    }

    const minimumAdults = getMinimumAdults({
      participantRules:
        config.participantRules || undefined
    });

    if (minimumAdults > 1) {
      facts.push({
        id: 'minimum-adults',
        label: ui.minimumAdults,
        value: String(minimumAdults)
      });
    }
  }

  if (
    metadata.durationStatus === 'confirmed'
    && positiveInteger(metadata.activityDurationMinutes)
  ) {
    facts.push({
      id: 'activity-duration',
      label: ui.activityDuration,
      value: formatDuration(
        metadata.activityDurationMinutes,
        language
      )
    });
  }

  return facts;
}
