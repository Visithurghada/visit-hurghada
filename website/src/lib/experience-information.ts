import type {
  ExperienceContent
} from '../i18n/experience-content.ts';

export interface ExperienceFAQItem {
  id: string;
  question: string;
  answer: string;
}

export interface ExperienceInformation {
  importantInformation: string[];
  whatToBring: string[];
  faqs: ExperienceFAQItem[];
}

export function normalizeInformationList(
  items: readonly string[]
): string[] {
  return [...new Set(
    items.map(item => item.trim()).filter(Boolean)
  )];
}

export function getExperienceInformation(
  content: ExperienceContent
): ExperienceInformation {

  return {
    importantInformation: normalizeInformationList(
      content.importantInformation
    ),

    whatToBring: normalizeInformationList(
      content.whatToBring
    ),

    faqs: content.faqs.map(faq => ({
      id: faq.id,
      question: faq.question.trim(),
      answer: faq.answer.trim()
    }))
  };
}
