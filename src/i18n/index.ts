import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import ar from './locales/ar.json';
import en from './locales/en.json';
import zh from './locales/zh.json';

export const SUPPORTED_LANGUAGES = ['ar', 'en', 'zh'] as const;
export type SupportedLanguage = (typeof SUPPORTED_LANGUAGES)[number];

export const DEFAULT_LANGUAGE: SupportedLanguage = 'ar';
export const LANGUAGE_STORAGE_KEY = 'egypt_cranes_lang';

export function isSupportedLanguage(lang: string | undefined): lang is SupportedLanguage {
  return lang === 'ar' || lang === 'en' || lang === 'zh';
}

export function getDirection(lang: SupportedLanguage): 'rtl' | 'ltr' {
  return lang === 'ar' ? 'rtl' : 'ltr';
}

function getInitialLanguage(): SupportedLanguage {
  if (typeof window !== 'undefined') {
    const pathSeg = window.location.pathname.split('/')[1];
    if (isSupportedLanguage(pathSeg)) {
      return pathSeg;
    }
    try {
      const saved = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
      if (saved && isSupportedLanguage(saved)) {
        return saved;
      }
    } catch {
      // Ignore storage read errors in restricted contexts
    }
  }
  return DEFAULT_LANGUAGE;
}

i18n.use(initReactI18next).init({
  resources: {
    ar: { translation: ar },
    en: { translation: en },
    zh: { translation: zh },
  },
  lng: getInitialLanguage(),
  fallbackLng: 'en',
  interpolation: {
    escapeValue: false,
  },
});

export default i18n;
