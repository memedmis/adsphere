'use client';

import { createContext, useContext, useEffect, useState } from 'react';
import { DEFAULT_LOCALE, type Locale } from '@/lib/i18n';

const LocaleContext = createContext<{ locale: Locale; setLocale: (locale: Locale) => void }>({
  locale: DEFAULT_LOCALE,
  setLocale: () => undefined,
});

export function LocaleProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(DEFAULT_LOCALE);

  useEffect(() => {
    const stored = localStorage.getItem('adsphere_locale') as Locale | null;
    if (stored === 'tr' || stored === 'en') {
      setLocaleState(stored);
    } else {
      localStorage.setItem('adsphere_locale', DEFAULT_LOCALE);
    }
  }, []);

  function setLocale(next: Locale) {
    setLocaleState(next);
    localStorage.setItem('adsphere_locale', next);
    document.documentElement.lang = next;
  }

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  return (
    <LocaleContext.Provider value={{ locale, setLocale }}>{children}</LocaleContext.Provider>
  );
}

export function useLocale() {
  return useContext(LocaleContext);
}
