import React from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { ArrowIcon } from '../components/Icons';
import { useLanguageSwitch } from '../components/LanguageRouter';
import { LayoutShell } from '../components/LayoutShell';
import { SeoHead } from '../components/SeoHead';
import { DarkPanel } from '../components/template/DarkPanel';
import { FramedImage } from '../components/template/FramedImage';
import { PageHero } from '../components/template/PageHero';
import { resolvePublicText } from '../lib/types';
import {
  useArticlesData,
  useGalleryData,
  useSiteSettings,
} from '../lib/usePublicData';

export const BlogPage: React.FC = () => {
  const { t } = useTranslation();
  const { currentLang, localizedPath } = useLanguageSwitch();
  const { articles } = useArticlesData();
  const { gallery } = useGalleryData();
  const { settings } = useSiteSettings();
  const isRtl = currentLang === 'ar';

  return (
    <LayoutShell
      pageKey="blog"
      backgroundImage={settings.heroBackground}
      backgroundAlt={t('nav.blog')}
    >
      <SeoHead title={t('nav.blog')} pageKey="blog" />

      <div className="relative flex-1 pb-16">
        <PageHero title={t('nav.blog')} />

        <DarkPanel className="min-h-[480px] py-14 px-6 sm:px-10 lg:px-14">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {articles.map((article, idx) => {
              const thumb = gallery[idx % Math.max(1, gallery.length)];
              const title = resolvePublicText(article.title, currentLang);
              const category = resolvePublicText(article.category, currentLang);
              const excerpt = resolvePublicText(article.excerpt, currentLang);

              return (
                <article key={article.slug} className="space-y-4">
                  <Link
                    to={localizedPath(`/blog/${article.slug}`)}
                    className="group block space-y-4"
                  >
                    <FramedImage
                      src={
                        article.imageUrl ||
                        thumb?.imageUrl ||
                        settings.heroBackground
                      }
                      alt={title}
                      aspectClass="aspect-[3/4]"
                    />
                    <div className="space-y-2">
                      <div className="flex items-center gap-2 text-xs text-neutral-400 tabular-nums">
                        <span className="text-[var(--accent-gold)] font-medium">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{category}</span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {t('media.readTime', {
                            count: article.readTimeMinutes,
                          })}
                        </span>
                      </div>

                      <h2 className="text-lg font-bold text-[var(--white)] group-hover:text-[var(--accent-gold)] transition-colors">
                        {title}
                      </h2>

                      {excerpt && (
                        <p className="text-xs text-neutral-300 leading-relaxed">
                          {excerpt}
                        </p>
                      )}

                      <span className="inline-flex items-center gap-2 text-xs text-neutral-300 group-hover:text-[var(--accent-gold)] transition-colors pt-1">
                        <span>{t('media.readArticle')}</span>
                        <ArrowIcon direction="end" isRtl={isRtl} size={14} />
                      </span>
                    </div>
                  </Link>
                </article>
              );
            })}
          </div>
        </DarkPanel>
      </div>
    </LayoutShell>
  );
};
