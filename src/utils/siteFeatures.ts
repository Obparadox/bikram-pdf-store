/**
 * Admin on/off switches for homepage sections and Smart Tools.
 * Everything is ON by default, so the store never loses a section
 * if the setting is missing or cannot be read.
 */

export const SITE_FEATURE_KEYS = [
  'promoBanners',
  'priceTiers',
  'freeStudyMaterials',
  'browseCategories',
  'cspServices',
  'smartTools',
  'smartToolImage',
  'smartToolPdf',
  'smartToolAge',
  'smartToolChecklist',
] as const;

export type SiteFeatureKey = (typeof SITE_FEATURE_KEYS)[number];

export type SiteFeatureSettings = Record<SiteFeatureKey, boolean>;

export interface SiteFeatureMeta {
  key: SiteFeatureKey;
  label: string;
  description: string;
  group: 'Homepage sections' | 'Smart Tools';
}

export const SITE_FEATURE_META: SiteFeatureMeta[] = [
  { key: 'promoBanners', label: 'Promotional banners', description: 'The banner carousel at the top of the homepage.', group: 'Homepage sections' },
  { key: 'priceTiers', label: 'Price collections', description: 'The Rs 9 / Rs 29 / Rs 49 collections.', group: 'Homepage sections' },
  { key: 'freeStudyMaterials', label: 'Free study materials', description: 'The free PDF section on the homepage.', group: 'Homepage sections' },
  { key: 'browseCategories', label: 'Browse by category', description: 'The category cards grid.', group: 'Homepage sections' },
  { key: 'cspServices', label: 'CSP services', description: 'Digital, PVC printing and banking CSP service cards, and the menu link.', group: 'Homepage sections' },
  { key: 'smartTools', label: 'Smart Tools (whole section)', description: 'Turns off every tool below at once, and the menu link.', group: 'Smart Tools' },
  { key: 'smartToolImage', label: 'Photo & signature resizer', description: 'Resize photos and signatures for exam forms.', group: 'Smart Tools' },
  { key: 'smartToolPdf', label: 'PDF tools', description: 'Merge PDFs, extract pages, images to PDF.', group: 'Smart Tools' },
  { key: 'smartToolAge', label: 'Age calculator', description: 'Age and eligibility calculator.', group: 'Smart Tools' },
  { key: 'smartToolChecklist', label: 'Document checklist', description: 'Exam document checklist with ticks.', group: 'Smart Tools' },
];

export const DEFAULT_SITE_FEATURES: SiteFeatureSettings = SITE_FEATURE_KEYS.reduce(
  (acc, key) => ({ ...acc, [key]: true }),
  {} as SiteFeatureSettings
);

/** Turns whatever came from Firestore into a complete settings object. Only an explicit `false` turns a feature off. */
export function normalizeSiteFeatures(raw: unknown): SiteFeatureSettings {
  const source = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const result = { ...DEFAULT_SITE_FEATURES };
  for (const key of SITE_FEATURE_KEYS) {
    if (source[key] === false) result[key] = false;
  }
  return result;
}

export type SmartToolId = 'image' | 'pdf' | 'age' | 'checklist' | 'qr' | 'cost';

const TOOL_FEATURE: Record<SmartToolId, SiteFeatureKey> = {
  image: 'smartToolImage',
  pdf: 'smartToolPdf',
  age: 'smartToolAge',
  checklist: 'smartToolChecklist',
  qr: 'smartTools',
  cost: 'smartTools',
};

/** Which Smart Tools should be shown. Empty list means the whole section should be hidden. */
export function getEnabledSmartTools(features: SiteFeatureSettings): SmartToolId[] {
  if (!features.smartTools) return [];
  return (Object.keys(TOOL_FEATURE) as SmartToolId[]).filter((id) => features[TOOL_FEATURE[id]]);
}
