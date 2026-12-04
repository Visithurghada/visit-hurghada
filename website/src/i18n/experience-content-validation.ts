import { isValidExperienceId } from '../lib/experience-id.ts';

import { isSupportedLanguage } from './config.ts';

export interface ContentValidationResult {
  valid: boolean;
  complete: boolean;
  publishable: boolean;
  errors: string[];
  missingContent: string[];
}

function isRecord(
  value: unknown
): value is Record<string, unknown> {
  return typeof value === 'object'
    && value !== null
    && !Array.isArray(value);
}

function isText(value: unknown): value is string {
  return typeof value === 'string';
}

function isNonEmptyText(
  value: unknown
): value is string {
  return isText(value) && value.trim().length > 0;
}

function isTextArray(value: unknown): boolean {
  return Array.isArray(value)
    && value.every(isNonEmptyText);
}

function validateStructuredItems(
  value: unknown,
  fields: string[]
): boolean {
  if (!Array.isArray(value)) return false;

  const ids = new Set<string>();

  for (const item of value) {
    if (!isRecord(item)) return false;

    if (!isNonEmptyText(item.id)) return false;

    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(item.id)) {
      return false;
    }

    if (ids.has(item.id)) return false;

    ids.add(item.id);

    if (!fields.every(field =>
      isNonEmptyText(item[field])
    )) {
      return false;
    }
  }

  return true;
}

export function validateExperienceContent(
  input: unknown,
  expectedId: string,
  expectedLanguage: string,
  publicationApproved = false
): ContentValidationResult {

  const errors: string[] = [];
  const missingContent: string[] = [];

  if (!isRecord(input)) {
    return {
      valid: false,
      complete: false,
      publishable: false,
      errors: ['invalid_content_object'],
      missingContent: []
    };
  }

  if (input.schemaVersion !== 1) {
    errors.push('invalid_schema_version');
  }

  if (
    input.experienceId !== expectedId
    || !isValidExperienceId(expectedId)
  ) {
    errors.push('invalid_experience_id');
  }

  if (
    !isSupportedLanguage(input.language)
    || input.language !== expectedLanguage
  ) {
    errors.push('invalid_language');
  }

  if (
    !isText(input.version)
    || !/^\d+\.\d+\.\d+$/.test(input.version)
  ) {
    errors.push('invalid_version');
  }

  if (
    typeof input.status !== 'string'
    || !['draft', 'reviewed', 'published']
      .includes(input.status)
  ) {
    errors.push('invalid_status');
  }

  if (!isNonEmptyText(input.title)) {
    errors.push('invalid_title');
  }

  for (const field of [
    'shortDescription',
    'imageAlt'
  ]) {
    if (!isText(input[field])) {
      errors.push(`invalid_${field}`);
    } else if (!isNonEmptyText(input[field])) {
      missingContent.push(field);
    }
  }

  for (const field of [
    'overview',
    'highlights',
    'included',
    'excluded',
    'importantInformation',
    'whatToBring'
  ]) {
    if (!isTextArray(input[field])) {
      errors.push(`invalid_${field}`);
    }
  }

  for (const field of [
    'overview',
    'highlights',
    'importantInformation'
  ]) {
    const value = input[field];

    if (Array.isArray(value) && value.length === 0) {
      missingContent.push(field);
    }
  }

  if (!validateStructuredItems(
    input.itinerary,
    ['title', 'description']
  )) {
    errors.push('invalid_itinerary');
  }

  if (!validateStructuredItems(
    input.faqs,
    ['question', 'answer']
  )) {
    errors.push('invalid_faqs');
  }

  if (!isRecord(input.seo)) {
    errors.push('invalid_seo');
  } else {
    for (const field of ['title', 'description']) {
      if (!isText(input.seo[field])) {
        errors.push(`invalid_seo_${field}`);
      } else if (!isNonEmptyText(input.seo[field])) {
        missingContent.push(`seo.${field}`);
      }
    }
  }

  if (input.modeSpecificServices !== undefined) {

    const services = input.modeSpecificServices;

    if (!isRecord(services)) {
      errors.push('invalid_mode_specific_services');
    } else {

      for (const [mode, details] of Object.entries(services)) {

        if (!['private', 'shared'].includes(mode)) {
          errors.push('invalid_service_booking_mode');
          continue;
        }

        if (!isRecord(details)) {
          errors.push(`invalid_${mode}_services`);
          continue;
        }

        if (!isTextArray(details.included)) {
          errors.push(`invalid_${mode}_included`);
        }

        if (!isTextArray(details.excluded)) {
          errors.push(`invalid_${mode}_excluded`);
        }
      }
    }
  }

  const valid = errors.length === 0;

  const complete =
    valid && missingContent.length === 0;

  const publishable =
    complete
    && input.status === 'published'
    && publicationApproved === true;

  return {
    valid,
    complete,
    publishable,
    errors,
    missingContent
  };
}
