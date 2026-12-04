import type {
  ExperienceContent
} from '../i18n/experience-content.ts';

export interface ServiceGroup {
  included: string[];
  excluded: string[];
}

export interface ModeServiceGroup extends ServiceGroup {
  mode: 'private' | 'shared';
}

export interface ExperienceServices {
  general: ServiceGroup;
  modes: ModeServiceGroup[];
  departureSpecific: boolean;
  hasServices: boolean;
}

export function normalizeServiceList(
  items: readonly string[]
): string[] {
  return [...new Set(
    items
      .map(item => item.trim())
      .filter(Boolean)
  )];
}

export function getExperienceServices(
  content: ExperienceContent,
  inquiryOnly: boolean
): ExperienceServices {

  const general = {
    included: normalizeServiceList(content.included),
    excluded: normalizeServiceList(content.excluded)
  };

  const modes: ModeServiceGroup[] = [];

  for (const mode of ['private', 'shared'] as const) {

    const services = content.modeSpecificServices?.[mode];

    if (!services) continue;

    const included = normalizeServiceList(services.included);
    const excluded = normalizeServiceList(services.excluded);

    if (included.length || excluded.length) {
      modes.push({
        mode,
        included,
        excluded
      });
    }
  }

  return {
    general,
    modes,
    departureSpecific: inquiryOnly,
    hasServices:
      general.included.length > 0
      || general.excluded.length > 0
      || modes.length > 0
      || inquiryOnly
  };
}
