'use client';

import { useLocale } from '@/components/providers/locale-provider';
import { t as translate, alertTypeLabel, type TranslationKey } from '@/lib/i18n';

export function useTranslation() {
  const { locale, setLocale } = useLocale();

  return {
    locale,
    setLocale,
    t: (key: TranslationKey) => translate(locale, key),
    alertType: (type: string) => alertTypeLabel(locale, type),
  };
}
