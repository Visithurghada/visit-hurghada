import type { Language } from './config.ts';

export type ExperienceContentStatus =
  | 'draft'
  | 'reviewed'
  | 'published';

export interface ExperienceItineraryItem {
  id: string;
  title: string;
  description: string;
}

export interface ExperienceFAQ {
  id: string;
  question: string;
  answer: string;
}

export interface ExperienceSEO {
  title: string;
  description: string;
}

export interface ExperienceContent {
  schemaVersion: 1;
  experienceId: string;
  language: Language;
  version: string;
  status: ExperienceContentStatus;

  title: string;
  shortDescription: string;
  overview: string[];

  highlights: string[];

  itinerary: ExperienceItineraryItem[];

  included: string[];
  excluded: string[];

  modeSpecificServices?: {
    private?: {
      included: string[];
      excluded: string[];
    };
    shared?: {
      included: string[];
      excluded: string[];
    };
  };

  importantInformation: string[];
  whatToBring: string[];

  faqs: ExperienceFAQ[];

  imageAlt: string;

  seo: ExperienceSEO;
}
