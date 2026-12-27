import React, { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation } from 'react-router-dom';
import { DEFAULT_LANGUAGE, SUPPORTED_LANGUAGES } from '../i18n';
import { resolvePublicText } from '../lib/types';
import { useSiteSettings } from '../lib/usePublicData';
import { useLanguageSwitch } from './LanguageRouter';

interface SeoHeadProps {
  title: string;
  description?: string;
  pageKey?:
    | 'home'
    | 'about'
    | 'fleet'
    | 'services'
    | 'projects'
    | 'sheq'
    | 'media'
    | 'blog'
    | 'careers'
    | 'contact';
}

export const SeoHead: React.FC<SeoHeadProps> = ({
  title,
  description,
  pageKey,
}) => {
  const { t } = useTranslation();
  const { currentLang } = useLanguageSwitch();
  const { settings } = useSiteSettings();
  const location = useLocation();

  const seoOverride = pageKey ? settings.seoPages?.[pageKey] : undefined;
  const overrideTitle = resolvePublicText(seoOverride?.title, currentLang);
  const overrideDesc = resolvePublicText(seoOverride?.description, currentLang);

  const pageDesc = pageKey ? t(`seo.pages.${pageKey}.description`) : '';
  const finalTitle = overrideTitle || title;
  const finalDesc = description || overrideDesc || pageDesc || t('seo.defaultDescription');
  const brandTitle =
    resolvePublicText(settings.name, currentLang) || t('brand.name');
  const fullTitle = `${finalTitle} | ${brandTitle}`;
  const ogLocale = t('seo.ogLocale');
  const jsonLdDesc = t('seo.jsonLdDescription');

  useEffect(() => {
    document.title = fullTitle;

    const setMeta = (selector: string, content: string, attr = 'name') => {
      let el = document.head.querySelector<HTMLMetaElement>(selector);
      if (!el) {
        el = document.createElement('meta');
        const key = selector.match(/="([^"]+)"/)?.[1] || '';
        if (key) el.setAttribute(attr, key);
        document.head.appendChild(el);
      }
      el.setAttribute('content', content);
    };

    const origin = window.location.origin;
    const subPath = location.pathname.replace(/^\/(ar|en|zh)/, '') || '';
    const canonicalUrl = `${origin}${location.pathname}`;

    setMeta('meta[name="description"]', finalDesc);
    setMeta('meta[property="og:title"]', fullTitle, 'property');
    setMeta('meta[property="og:description"]', finalDesc, 'property');
    setMeta('meta[property="og:url"]', canonicalUrl, 'property');
    setMeta('meta[property="og:locale"]', ogLocale, 'property');
    setMeta('meta[property="og:site_name"]', brandTitle, 'property');
    setMeta('meta[name="twitter:card"]', 'summary_large_image');
    setMeta('meta[name="twitter:title"]', fullTitle);
    setMeta('meta[name="twitter:description"]', finalDesc);

    let canonical = document.head.querySelector<HTMLLinkElement>(
      'link[rel="canonical"]'
    );
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.rel = 'canonical';
      document.head.appendChild(canonical);
    }
    canonical.href = canonicalUrl;

    SUPPORTED_LANGUAGES.forEach((code) => {
      let link = document.head.querySelector<HTMLLinkElement>(
        `link[rel="alternate"][hreflang="${code}"]`
      );
      if (!link) {
        link = document.createElement('link');
        link.rel = 'alternate';
        link.hreflang = code;
        document.head.appendChild(link);
      }
      link.href = `${origin}/${code}${subPath}`;
    });

    let xDefault = document.head.querySelector<HTMLLinkElement>(
      'link[rel="alternate"][hreflang="x-default"]'
    );
    if (!xDefault) {
      xDefault = document.createElement('link');
      xDefault.rel = 'alternate';
      xDefault.hreflang = 'x-default';
      document.head.appendChild(xDefault);
    }
    xDefault.href = `${origin}/${DEFAULT_LANGUAGE}${subPath}`;

    // Organization / LocalBusiness JSON-LD
    const ldId = 'egypt-cranes-jsonld';
    let script = document.getElementById(ldId) as HTMLScriptElement | null;
    if (!script) {
      script = document.createElement('script');
      script.id = ldId;
      script.type = 'application/ld+json';
      document.head.appendChild(script);
    }

    script.textContent = JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'LocalBusiness',
      name: 'The Specialized Contracting Company "CRANES" — المقاولات التخصصية - كرينز',
      alternateName: 'المقاولات التخصصية - كرينز',
      inLanguage: currentLang,
      foundingDate: String(settings.foundedYear),
      description: jsonLdDesc,
      telephone: settings.contact.mobile,
      email: settings.contact.email,
      address: {
        '@type': 'PostalAddress',
        streetAddress: '41 El Nozha St., Heliopolis',
        addressLocality: 'Cairo',
        addressCountry: 'EG',
      },
      openingHours: 'Mo-Su 00:00-23:59',
      sameAs: [
        settings.social.facebook,
        settings.social.linkedin,
        settings.social.youtube,
        settings.social.instagram,
      ],
    });
  }, [
    fullTitle,
    finalDesc,
    ogLocale,
    brandTitle,
    jsonLdDesc,
    currentLang,
    location.pathname,
    settings,
  ]);

  return null;
};
