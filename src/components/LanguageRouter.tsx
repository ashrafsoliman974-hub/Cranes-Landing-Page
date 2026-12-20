import React, { useEffect } from 'react';
import { MotionConfig } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import {
  Navigate,
  Outlet,
  useLocation,
  useNavigate,
  useParams,
} from 'react-router-dom';
import {
  DEFAULT_LANGUAGE,
  getDirection,
  isSupportedLanguage,
  LANGUAGE_STORAGE_KEY,
  type SupportedLanguage,
} from '../i18n';

/**
 * Syncs URL prefix (/ar, /en, /zh), i18next active language,
 * <html lang="...">, <html dir="rtl|ltr">, and persisted storage.
 */
export const LanguageShell: React.FC = () => {
  const { lang } = useParams<{ lang: string }>();
  const { i18n } = useTranslation();

  const validLang: SupportedLanguage = isSupportedLanguage(lang)
    ? lang
    : DEFAULT_LANGUAGE;

  useEffect(() => {
    const dir = getDirection(validLang);
    document.documentElement.lang = validLang;
    document.documentElement.dir = dir;

    if (i18n.language !== validLang) {
      void i18n.changeLanguage(validLang);
    }

    try {
      window.localStorage.setItem(LANGUAGE_STORAGE_KEY, validLang);
    } catch {
      // Ignore storage errors
    }
  }, [validLang, i18n]);

  if (!isSupportedLanguage(lang)) {
    return <Navigate to={`/${DEFAULT_LANGUAGE}`} replace />;
  }

  return (
    <MotionConfig reducedMotion="user">
      <div
        dir={getDirection(validLang)}
        className="min-h-screen bg-[var(--black)] text-[var(--white)]"
        style={{ fontFamily: 'var(--font-active)' }}
      >
        <Outlet />
      </div>
    </MotionConfig>
  );
};

export const RootLanguageRedirect: React.FC = () => {
  let target: SupportedLanguage = DEFAULT_LANGUAGE;
  try {
    const saved = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
    if (saved && isSupportedLanguage(saved)) {
      target = saved;
    }
  } catch {
    // Use default Arabic RTL
  }
  return <Navigate to={`/${target}`} replace />;
};

export function useLanguageSwitch() {
  const { lang } = useParams<{ lang: string }>();
  const location = useLocation();
  const navigate = useNavigate();

  const currentLang: SupportedLanguage = isSupportedLanguage(lang)
    ? lang
    : DEFAULT_LANGUAGE;

  const switchLanguage = (nextLang: SupportedLanguage) => {
    const segments = location.pathname.split('/');
    if (isSupportedLanguage(segments[1])) {
      segments[1] = nextLang;
      navigate(`${segments.join('/')}${location.search}${location.hash}`);
    } else {
      navigate(`/${nextLang}${location.pathname}`);
    }
  };

  const localizedPath = (subPath: string) => {
    const clean = subPath.startsWith('/') ? subPath : `/${subPath}`;
    return `/${currentLang}${clean === '/' ? '' : clean}`;
  };

  return { currentLang, switchLanguage, localizedPath };
}
