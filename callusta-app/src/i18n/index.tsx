import { createContext, useCallback, useContext, useMemo, useState, PropsWithChildren } from 'react';
import en from './en';
import es from './es';
import pa from './pa';
import ar from './ar';
import ru from './ru';
import uk from './uk';

export type LanguageCode = 'en' | 'es' | 'pa' | 'ar' | 'ru' | 'uk';

export type LanguageMeta = { code: LanguageCode; nativeName: string; rtl?: boolean };

// Order here is the order shown in the language picker.
export const languages: LanguageMeta[] = [
  { code: 'en', nativeName: 'English' },
  { code: 'es', nativeName: 'Español' },
  { code: 'pa', nativeName: 'ਪੰਜਾਬੀ' },
  { code: 'ar', nativeName: 'العربية', rtl: true },
  { code: 'ru', nativeName: 'Русский' },
  { code: 'uk', nativeName: 'Українська' },
];

// Every non-English file is typed against `en`'s exact shape, so a
// missing translation key is a compile error, not a silent English
// fallback discovered live during a pitch.
const dictionaries: Record<LanguageCode, typeof en> = { en, es, pa, ar, ru, uk };

type Vars = Record<string, string | number>;

function get(obj: unknown, path: string): unknown {
  return path.split('.').reduce<unknown>((o, k) => (o && typeof o === 'object' ? (o as Record<string, unknown>)[k] : undefined), obj);
}

function interpolate(value: unknown, vars?: Vars): string {
  if (typeof value !== 'string') return String(value ?? '');
  if (!vars) return value;
  return value.replace(/\{(\w+)\}/g, (_, k) => (k in vars ? String(vars[k]) : `{${k}}`));
}

type I18nContextValue = {
  lang: LanguageCode;
  setLang: (l: LanguageCode) => void;
  /** Translate a dot-path key, e.g. t('home.sosLabel'), with optional {var} interpolation. */
  t: (key: string, vars?: Vars) => string;
  /** For keys whose value is a string array (status-step lists), e.g. tList('tracking.steps'). */
  tList: (key: string) => string[];
  isRTL: boolean;
};

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({ children }: PropsWithChildren<{}>) {
  const [lang, setLang] = useState<LanguageCode>('en');

  const t = useCallback(
    (key: string, vars?: Vars) => {
      const dict = dictionaries[lang];
      const value = get(dict, key) ?? get(dictionaries.en, key) ?? key;
      return interpolate(value, vars);
    },
    [lang]
  );

  const tList = useCallback(
    (key: string) => {
      const dict = dictionaries[lang];
      const value = get(dict, key) ?? get(dictionaries.en, key);
      return Array.isArray(value) ? (value as string[]) : [];
    },
    [lang]
  );

  const isRTL = languages.find((l) => l.code === lang)?.rtl ?? false;

  const value = useMemo(() => ({ lang, setLang, t, tList, isRTL }), [lang, t, tList, isRTL]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used within an I18nProvider');
  return ctx;
}
