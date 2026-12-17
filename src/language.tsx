import { useSyncExternalStore } from 'react';
import { Languages } from 'lucide-react';
import messages from './translations.json';

export const locales = { en: 'English', bn: 'বাংলা', hi: 'हिन्दी' };
export type Language = keyof typeof locales;
const key = 'bikram-pdf.language';
const listeners = new Set<() => void>();

export function languageOf(value: string | null): Language {
  return value === 'hi' || value === 'bn' ? value : 'en';
}

function initialLanguage(): Language {
  try { return languageOf(localStorage.getItem(key)); } catch { return 'en'; }
}
let language = initialLanguage();
if (typeof document !== 'undefined') document.documentElement.lang = language;

export function selectLanguage(next: Language) {
  language = next;
  document.documentElement.lang = next;
  try { localStorage.setItem(key, next); } catch { /* Still switch for this visit. */ }
  listeners.forEach(notify => notify());
}

function subscribe(notify: () => void) {
  listeners.add(notify);
  return () => { listeners.delete(notify); };
}
const current = () => language;

// Translate only explicit UI labels. Leave unknown labels, e.g. custom promotions, intact.
export function translate(locale: Language, label: string) {
  if (locale === 'en') return label;
  const amount = label.match(/^(?:Books up to |View Up to |Under |Paid PDFs from )₹(\d+)$/)?.[1];
  const id = amount ? label.replace(amount,'{n}') : label;
  if (!Object.hasOwn(messages, id)) return label;
  const copy = messages[id as keyof typeof messages][locale === 'bn' ? 0 : 1];
  return amount ? copy.replace('{n}', amount) : copy;
}

export function useTranslate() {
  const locale = useSyncExternalStore(subscribe, current, current);
  return (label: string) => translate(locale, label);
}

export function LanguageSelector() {
  const locale = useSyncExternalStore(subscribe, current, current);
  return (
    <label className="flex shrink-0 items-center gap-1 rounded-md border border-slate-600 bg-slate-800 px-2 text-white focus-within:ring-2 focus-within:ring-amber-300">
      <Languages className="h-4 w-4 text-amber-300" aria-hidden="true" />
      <select aria-label="Language / ভাষা / भाषा" value={locale}
        className="min-h-8 cursor-pointer bg-slate-800 text-sm text-white outline-none"
        onChange={event => selectLanguage(languageOf(event.target.value))}>
        {Object.entries(locales).map(([code,name]) =>
          <option key={code} lang={code} value={code}>{name}</option>)}
      </select>
    </label>
  );
}
