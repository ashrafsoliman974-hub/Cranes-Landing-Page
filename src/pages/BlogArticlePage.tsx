import React from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router-dom';
import { ArrowIcon } from '../components/Icons';
import { useLanguageSwitch } from '../components/LanguageRouter';
import { LayoutShell } from '../components/LayoutShell';
import { RichTextView } from '../components/RichTextView';
import { SeoHead } from '../components/SeoHead';
import { DarkPanel } from '../components/template/DarkPanel';
import { FramedImage } from '../components/template/FramedImage';
import { PageHero } from '../components/template/PageHero';
import { resolvePublicText } from '../lib/types';
import {
  useArticleBySlug,
  useGalleryData,
  useSiteSettings,
} from '../lib/usePublicData';

export const BlogArticlePage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const { t } = useTranslation();
  const { currentLang, localizedPath } = useLanguageSwitch();
  const { article, index: articleIdx, loading } = useArticleBySlug(slug);
  const { gallery } = useGalleryData();
  const { settings } = useSiteSettings();
  const isRtl = currentLang === 'ar';

  if (!article && !loading) {
    return (
      <LayoutShell
        pageKey="blog"
        backgroundImage={settings.heroBackground}
        backgroundAlt={t('nav.blog')}
      >
        <SeoHead title={t('nav.blog')} pageKey="blog" />
        <div className="relative flex-1 pb-16">
          <PageHero title={t('nav.blog')} />
          <DarkPanel className="min-h-[360px] py-14 px-6 sm:px-10 lg:px-14 space-y-6">
            <p className="text-sm text-neutral-300">
              {t('common.detailsPending')}
            </p>
            <Link
              to={localizedPath('/blog')}
              className="inline-flex items-center gap-2 text-xs text-[var(--accent-gold)] border-b border-[var(--accent-gold)] pb-1"
            >
              <ArrowIcon direction="start" isRtl={isRtl} size={14} />
              <span>{t('media.backToArticles')}</span>
            </Link>
          </DarkPanel>
        </div>
      </LayoutShell>
    );
  }

  if (!article) {
    return (
      <LayoutShell
        pageKey="blog"
        backgroundImage={settings.heroBackground}
        backgroundAlt={t('nav.blog')}
      >
        <SeoHead title={t('nav.blog')} pageKey="blog" />
        <div className="relative flex-1 pb-16">
          <PageHero title={t('nav.blog')} />
          <DarkPanel className="min-h-[360px] py-14 px-6 sm:px-10 lg:px-14">
            <div className="h-6 w-48 bg-[var(--line)]/20 animate-pulse" />
          </DarkPanel>
        </div>
      </LayoutShell>
    );
  }

  const title = resolvePublicText(article.title, currentLang);
  const category = resolvePublicText(article.category, currentLang);
  const body = resolvePublicText(article.body, currentLang);
  const seoTitle = resolvePublicText(article.seoTitle, currentLang) || title;
  const seoDescription =
    resolvePublicText(article.seoDescription, currentLang) ||
    resolvePublicText(article.excerpt, currentLang);
  const thumb = gallery[articleIdx % Math.max(1, gallery.length)];

  return (
    <LayoutShell
      pageKey="blog"
      backgroundImage={settings.heroBackground}
      backgroundAlt={title}
    >
      <SeoHead title={seoTitle} description={seoDescription} />

      <div className="relative flex-1 pb-16">
        <PageHero title={t('nav.blog')} />

        <DarkPanel className="min-h-[480px] py-14 px-6 sm:px-10 lg:px-14">
          <div className="max-w-3xl space-y-8">
            <Link
              to={localizedPath('/media#articles')}
              className="inline-flex items-center gap-2 text-xs text-neutral-300 hover:text-[var(--accent-gold)] transition-colors"
            >
              <ArrowIcon direction="start" isRtl={isRtl} size={14} />
              <span>{t('media.backToArticles')}</span>
            </Link>

            <div className="space-y-4">
              <div className="flex items-center gap-2 text-xs text-neutral-400 tabular-nums">
                <span className="text-[var(--accent-gold)] font-medium">
                  {String(articleIdx + 1).padStart(2, '0')}
                </span>
                <span aria-hidden="true">·</span>
                <span>{category}</span>
                <span aria-hidden="true">·</span>
                <span>
                  {t('media.readTime', { count: article.readTimeMinutes })}
                </span>
              </div>

              <h2 className="text-2xl sm:text-3xl font-bold text-[var(--white)] leading-snug">
                {title}
              </h2>
            </div>

            <FramedImage
              src={
                article.imageUrl || thumb?.imageUrl || settings.heroBackground
              }
              alt={title}
              aspectClass="aspect-[16/9]"
            />

            {body ? (
              <RichTextView content={body} />
            ) : (
              <div className="border border-[var(--line)]/50 p-6 text-sm text-neutral-300">
                {t('media.articleBodyPending')}
              </div>
            )}
          </div>
        </DarkPanel>
      </div>
    </LayoutShell>
  );
};
