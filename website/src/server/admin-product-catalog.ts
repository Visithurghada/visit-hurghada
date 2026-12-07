import { getCategoryExperienceIds } from "../i18n/category-routes.mjs";
import { getLocalizedExperience } from "../i18n/experience-registry";
import { isSafeImagePath } from "../lib/responsive-images";

export const productCategories = ["activities", "tours", "diving"] as const;
export type ProductCategory = typeof productCategories[number];
export const productLanguages = ["en", "de"] as const;

export interface ProductCopy {
  title: string;
  description: string;
  highlights: string;
  itinerary: string;
  included: string;
  excluded: string;
  requirements: string;
  pickup: string;
}

export interface ProductDraft {
  category: ProductCategory;
  status: "draft" | "review";
  durationMinutes: number | null;
  image: string | null;
  locales: Record<typeof productLanguages[number], ProductCopy>;
}

const ids = productCategories.flatMap(category => getCategoryExperienceIds(category));
export const catalogProductIds = [...new Set(ids)];

function emptyCopy(): ProductCopy {
  return { title: "", description: "", highlights: "", itinerary: "", included: "", excluded: "", requirements: "", pickup: "" };
}

export function emptyProductDraft(): ProductDraft {
  return { category: "activities", status: "draft", durationMinutes: null, image: null, locales: { en: emptyCopy(), de: emptyCopy() } };
}

export function catalogProduct(id: string) {
  const category = productCategories.find(value => getCategoryExperienceIds(value).includes(id));
  if (!category) return null;
  const en = getLocalizedExperience(id, "en", { preview: true });
  const de = getLocalizedExperience(id, "de", { preview: true });
  if (!en || !de) return null;

  function copy({ content }: typeof en & object): ProductCopy {
    return {
      title: content.title,
      description: [content.shortDescription, ...content.overview].join("\n\n"),
      highlights: content.highlights.join("\n"),
      itinerary: content.itinerary.map(stop => `${stop.title} | ${stop.description}`).join("\n"),
      included: content.included.join("\n"),
      excluded: content.excluded.join("\n"),
      requirements: content.importantInformation.join("\n"),
      pickup: ""
    };
  }
  const images = [...new Set([en.metadata.image, ...en.metadata.gallery].filter(isSafeImagePath))];
  const draft: ProductDraft = {
    category, status: "draft", durationMinutes: en.metadata.durationMinutes ?? null,
    image: images[0] ?? null, locales: { en: copy(en), de: copy(de) }
  };
  return { draft, images, seoPath: en.publicPathname ?? en.pathname };
}

export function validateProductDraft(form: URLSearchParams, images: string[]) {
  const category = productCategories.find(value => value === form.get("category"));
  const status = form.get("status");
  const duration = form.get("duration")?.trim() ?? "";
  const image = form.get("image") || null;
  if (!category || (status !== "draft" && status !== "review")
    || (duration && (!/^\d{1,5}$/.test(duration) || Number(duration) < 1))
    || (image && !images.includes(image))
    || (status === "review" && form.get("confirm") !== "yes")) return null;

  const locales = { en: emptyCopy(), de: emptyCopy() };
  for (const language of productLanguages) {
    for (const field of Object.keys(locales[language]) as (keyof ProductCopy)[]) {
      const value = form.get(`${language}-${field}`)?.trim() ?? "";
      const maximum = field === "title" ? 160 : 3000;
      if (value.length > maximum || ((field === "title" || field === "description") && !value)) return null;
      locales[language][field] = value;
    }
  }

  return { category, status, durationMinutes: duration ? Number(duration) : null, image, locales } satisfies ProductDraft;
}
