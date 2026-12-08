export const editorialReviewCategories = ["activities", "tours", "diving", "guide", "transfers", "hotels"] as const;
export type EditorialReviewCategory = typeof editorialReviewCategories[number];
