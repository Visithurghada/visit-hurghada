import type { Language } from './config.ts';

export type SeoExperienceSection =
  | 'tours'
  | 'activities'
  | 'diving';

export type SeoRouteKind =
  | 'seo-target'
  | 'previous-localized'
  | 'wordpress-legacy';

export interface SeoExperienceRoute {
  readonly experienceId: string;
  readonly language: Language | null;
  readonly kind: SeoRouteKind;
  readonly pathname: string;
}

export interface SeoLanguageAlternative {
  language: Language;
  pathname: string;
  absoluteUrl: string;
}

export function normalizeSeoPath(
  pathname: unknown
): string | null;

export function getSeoExperienceIds(): string[];

export function getPlannedExperiencePath(
  experienceId: string | number,
  language: Language
): string;

export function getPlannedExperienceUrl(
  experienceId: string | number,
  language: Language
): string;

export function getPreviousExperiencePath(
  experienceId: string | number,
  language: Language
): string;

export function getLegacyExperiencePath(
  experienceId: string | number
): string | null;

export function getSeoExperienceSection(
  experienceId: string | number
): SeoExperienceSection;

export function identifySeoExperienceRoute(
  pathname: unknown
): SeoExperienceRoute | null;

export function getPlannedExperienceAlternatives(
  experienceId: string | number
): SeoLanguageAlternative[];

export function getSeoMigrationInventory():
  SeoExperienceRoute[];

export function isSeoMigrationActive(): boolean;
