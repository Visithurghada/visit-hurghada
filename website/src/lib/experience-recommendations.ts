import configuration from '../data/experience-recommendations.json' with { type: 'json' };

export type RecommendationType =
  'similar' | 'complementary';

export interface RecommendationCandidate {
  id: string;
  language: 'en' | 'de';
  published: boolean;
  metadata: {
    category: string;
    destination: string;
    inquiryOnly: boolean;
  };
}

export interface Recommendation {
  experienceId: string;
  type: RecommendationType;
  score: number;
  editorial: boolean;
}

export interface RecommendationResult {
  similar: Recommendation[];
  complementary: Recommendation[];
}

export type RecommendationConfig = typeof configuration;

interface RecommendationOptions {
  preview?: boolean;
  config?: RecommendationConfig;
}

export function getExperienceRecommendations(
  source: RecommendationCandidate,
  candidates: RecommendationCandidate[],
  options: RecommendationOptions = {}
): RecommendationResult {

  const result: RecommendationResult = {
    similar: [],
    complementary: []
  };

  const config = options.config ?? configuration;

  if (
    !config.enabled ||
    config.schemaVersion !== 1 ||
    !source ||
    !['en', 'de'].includes(source.language) ||
    !Object.hasOwn(config.experiences, source.id)
  ) {
    return result;
  }

  const preview =
    options.preview === true &&
    config.publication.allowDevelopmentPreviews === true;

  if (!source.published && !preview) {
    return result;
  }

  const entries = config.experiences as Record<
    string,
    {
      similar: string[];
      complementary: string[];
    }
  >;

  const groups = Object.values(config.groups);

  const sourceGroup = groups.find(
    group => group.includes(source.id)
  ) ?? [];

  const editorial = entries[source.id];

  const used = new Set<string>([source.id]);

  const eligible = new Map<
    string,
    RecommendationCandidate
  >();

  for (const candidate of candidates) {

    if (
      !candidate ||
      candidate.id === source.id ||
      candidate.language !== source.language ||
      !Object.hasOwn(entries, candidate.id) ||
      (!candidate.published && !preview) ||
      eligible.has(candidate.id)
    ) {
      continue;
    }

    eligible.set(candidate.id, candidate);
  }

  function contextualScore(
    candidate: RecommendationCandidate
  ): number {

    let score = 0;

    if (
      candidate.metadata.category ===
      source.metadata.category
    ) {
      score += config.ranking.sameCategory;
    }

    if (sourceGroup.includes(candidate.id)) {
      score += config.ranking.sameGroup;
    }

    if (
      candidate.metadata.destination ===
      source.metadata.destination
    ) {
      score += config.ranking.sameDestination;
    }

    return score;
  }

  function add(
    candidate: RecommendationCandidate,
    type: RecommendationType,
    isEditorial: boolean
  ) {

    if (
      used.has(candidate.id) ||
      result[type].length >= config.limits[type] ||
      used.size - 1 >= config.limits.maximumTotal
    ) {
      return;
    }

    result[type].push({
      experienceId: candidate.id,
      type,
      score:
        contextualScore(candidate) +
        (isEditorial
          ? config.ranking.editorialPriority
          : 0),
      editorial: isEditorial
    });

    used.add(candidate.id);
  }

  const types = [
    'similar',
    'complementary'
  ] as const;

  // Reserve editorial recommendations first.
  // This prevents fallback recommendations from
  // consuming the other section's editorial targets.

  for (const type of types) {

    for (const id of editorial[type]) {

      const candidate = eligible.get(id);

      if (candidate) {
        add(candidate, type, true);
      }
    }
  }

  // Fill missing positions using contextual relevance.

  for (const type of types) {

    const ranked = [...eligible.values()]
      .filter(candidate => !used.has(candidate.id))
      .filter(candidate => {

        const sameCategory =
          candidate.metadata.category ===
          source.metadata.category;

        const sameGroup =
          sourceGroup.includes(candidate.id);

        if (type === 'similar') {
          return sameCategory || sameGroup;
        }

        return !sameCategory && !sameGroup;
      })
      .map(candidate => ({
        candidate,
        score: contextualScore(candidate)
      }))
      .sort((a, b) => {

        const difference = b.score - a.score;

        if (difference !== 0) {
          return difference;
        }

        return a.candidate.id < b.candidate.id
          ? -1
          : a.candidate.id > b.candidate.id
            ? 1
            : 0;
      });

    for (const item of ranked) {
      add(item.candidate, type, false);
    }
  }

  return result;
}
