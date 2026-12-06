import type { Language } from './config.ts';

export type CategoryId =
  | 'activities'
  | 'tours'
  | 'hotels'
  | 'transfers'
  | 'diving'
  | 'guide';

export interface CategoryPublicationState {
  contentStatus: 'draft' | 'published';
  publicationApproved: boolean;
  routeImplemented: boolean;
  enabled: boolean;
}

export interface CategoryRouteIdentity {
  readonly id: CategoryId;
  readonly language: Language;
  readonly pathname: string;
}

export interface PublicCategoryRoute
  extends CategoryRouteIdentity {
  readonly absoluteUrl: string;
}

export function isCategoryId(
  value: unknown
): value is CategoryId;

export function normalizeCategoryPath(
  pathname: unknown
): string | null;

export function getCategoryIds(): CategoryId[];

export function getPlannedCategoryPath(
  id: CategoryId,
  language: Language
): string;

export function getPlannedCategoryUrl(
  id: CategoryId,
  language: Language
): string;

export function identifyCategoryRoute(
  pathname: unknown
): CategoryRouteIdentity | null;

export function canPublishCategory(
  state: unknown
): boolean;

export function resolveCategoryDestination(
  id: CategoryId,
  language: Language,
  state: CategoryPublicationState
): PublicCategoryRoute | null;

export function getPublicCategoryRoute(
  id: CategoryId,
  language: Language
): PublicCategoryRoute | null;

export function getPublicCategoryPath(
  id: CategoryId,
  language: Language
): string | null;

export function getCategoryLabel(
  id: CategoryId,
  language: Language
): string;

export function getCategoryExperienceIds(id: CategoryId): string[];

export function getCategorySearchAliases(
  id: CategoryId,
  language: Language
): string[];

export function getCategoryImage(
  id: CategoryId
): string;

export function getAvailableCategoryRoutes(
  language: Language
): PublicCategoryRoute[];

export function getPublicCategoryRedirects(): (CategoryRouteIdentity & { source: string })[];
