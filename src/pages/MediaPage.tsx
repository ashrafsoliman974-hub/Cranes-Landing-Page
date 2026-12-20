import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowIcon } from '../components/Icons';
import { useLanguageSwitch } from '../components/LanguageRouter';
import { LayoutShell } from '../components/LayoutShell';
import { SeoHead } from '../components/SeoHead';
import { CardCarousel } from '../components/template/CardCarousel';
import { DarkPanel } from '../components/template/DarkPanel';
import { FramedImage } from '../components/template/FramedImage';
import { Lightbox, type LightboxSlide } from '../components/template/Lightbox';
import { LightStrip } from '../components/template/LightStrip';
import { PageHero } from '../components/template/PageHero';
import { VerticalTabs, type TabItem } from '../components/template/VerticalTabs';
import { type GalleryCategoryFilter } from '../data/media.seed';
import { MOTION_DURATION, MOTION_EASE } from '../design-tokens/motion';
import { resolvePublicText } from '../lib/types';
import {
  useArticlesData,
  useGalleryData,
  useSiteSettings,
} from '../lib/usePublicData';

type MediaTab = 'gallery' | 'articles';

export const MediaPage: React.FC = () => {
  const { t } = useTranslation();
  const { currentLang, localizedPath } = useLanguageSwitch();
  const { gallery } = useGalleryData();
  const { articles } = useArticlesData();
  const { settings } = useSiteSettings();
  const location = useLocation();
  const navigate = useNavigate();
  const isRtl = currentLang === 'ar';

  const initialTab: MediaTab =
    location.hash === '#articles' ? 'articles' : 'gallery';
  const [activeTab, setActiveTab] = useState<MediaTab>(initialTab);
  const [galleryFilter, setGalleryFilter] =
    useState<GalleryCategoryFilter>('all');
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  useEffect(() => {
    if (location.hash === '#articles') {
      setActiveTab('articles');
    } else if (location.hash === '#gallery') {
      setActiveTab('gallery');
    }
  }, [location.hash]);

  const handleTabChange = (id: string) => {
    const next: MediaTab = id === 'articles' ? 'articles' : 'gallery';
    setActiveTab(next);
    navigate(`${location.pathname}#${next}`, { replace: true });
  };

  const tabs: TabItem[] = [
    { id: 'articles', label: t('media.tabs.articles') },
    { id: 'gallery', label: t('media.tabs.gallery') },
  ];

  const filteredGallery = useMemo(() => {
    if (galleryFilter === 'all') return gallery;
    return gallery.filter((item) => item.category === galleryFilter);
  }, [gallery, galleryFilter]);

  const lightboxSlides: LightboxSlide[] = useMemo(
    () =>
      filteredGallery.map((item) => ({
        id: item.id,
        imageUrl: item.imageUrl,
        caption:
          (item.altKey ? t(item.altKey) : '') ||
          resolvePublicText(item.alt, currentLang),
      })),
    [filteredGallery, currentLang, t]
  );

  const filterOptions: { id: GalleryCategoryFilter; label: string }[] = [
    { id: 'all', label: t('media.filters.all') },
    { id: 'crawler', label: t('media.filters.crawler') },
    { id: 'all-terrain', label: t('media.filters.allTerrain') },
    { id: 'lattice', label: t('media.filters.lattice') },
    { id: 'truck-mounted', label: t('media.filters.truckMounted') },
    { id: 'rough-terrain', label: t('media.filters.roughTerrain') },
    { id: 'projects', label: t('media.filters.projects') },
  ];

  return (
    <LayoutShell
      pageKey="media"
      backgroundImage={settings.heroBackground}
      backgroundAlt={t('media.title')}
    >
      <SeoHead title={t('nav.media')} pageKey="media" />

      <div className="relative flex-1 pb-16">
        <PageHero title={t('media.title')} />

        <VerticalTabs
          tabs={tabs}
          activeTab={activeTab}
          onChange={handleTabChange}
        />

        <DarkPanel className="min-h-[520px] pb-12">
          <div className="relative z-10 pt-12 lg:pt-14">
            <AnimatePresence mode="wait">
              {activeTab === 'gallery' ? (
                <motion.div
                  key="tab-gallery"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: MOTION_DURATION.tabCrossfade }}
                >
                  <div className="flex flex-wrap items-center gap-5 px-6 sm:px-10 lg:px-14 pb-6">
                    {filterOptions.map((opt) => {
                      const active = galleryFilter === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setGalleryFilter(opt.id)}
                          className={`text-xs pb-1 border-b transition-colors cursor-pointer whitespace-nowrap ${
                            active
                              ? 'text-[var(--accent-gold)] border-[var(--accent-gold)]'
                              : 'text-neutral-300 border-transparent hover:text-[var(--white)]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>

                  {filteredGallery.length > 0 ? (
                    <div className="relative pt-6">
                      <LightStrip className="h-[160px] sm:h-[200px]" />
                      <div className="relative z-10">
                        <CardCarousel ariaLabel={t('media.tabs.gallery')}>
                      {filteredGallery.map((item, idx) => {
                        const altText =
                          (item.altKey ? t(item.altKey) : '') ||
                          resolvePublicText(item.alt, currentLang);
                        return (
                          <motion.button
                            key={item.id}
                            type="button"
                            onClick={() => setLightboxIndex(idx)}
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{
                              duration: 0.45,
                              delay: idx * 0.08,
                              ease: MOTION_EASE.smooth,
                            }}
                            style={{ ['--card-w' as string]: `${item.widthPx}px` }}
                            className="shrink-0 w-[80vw] sm:w-[var(--card-w)] text-start cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--accent-gold)]"
                            aria-label={`${t('media.zoomImage')}: ${altText}`}
                          >
                            <FramedImage
                              src={item.imageUrl}
                              alt={altText}
                              aspectClass={item.aspectClass}
                              showZoomHint
                            />
                            <div className="mt-3 text-xs text-neutral-300 leading-relaxed line-clamp-2">
                              {altText}
                            </div>
                          </motion.button>
                        );
                      })}
                    </CardCarousel>
                      </div>
                    </div>
                  ) : (
                    <div className="px-4 lg:ps-[36px] py-12">
                      <div className="border border-[var(--line)]/50 bg-[var(--black)]/50 p-6 max-w-md space-y-3">
                        <p className="text-xs text-neutral-300">
                          {t('common.detailsPending')}
                        </p>
                        <button
                          type="button"
                          onClick={() => setGalleryFilter('all')}
                          className="text-xs text-[var(--accent-gold)] border-b border-[var(--accent-gold)] pb-0.5 cursor-pointer"
                        >
                          {t('media.filters.all')}
                        </button>
                      </div>
                    </div>
                  )}
                </motion.div>
              ) : (
                <motion.div
                  key="tab-articles"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: MOTION_DURATION.tabCrossfade }}
                >
                  <div className="relative pt-6">
                    <LightStrip className="h-[180px] sm:h-[220px]" />
                    <div className="relative z-10">
                      <CardCarousel ariaLabel={t('media.tabs.articles')}>
                    {articles.map((article, idx) => {
                      const thumb = gallery[idx % Math.max(1, gallery.length)];
                      const title = resolvePublicText(article.title, currentLang);
                      const category = resolvePublicText(
                        article.category,
                        currentLang
                      );

                      return (
                        <motion.article
                          key={article.slug}
                          initial={{ opacity: 0, y: 20 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{
                            duration: 0.45,
                            delay: idx * 0.08,
                            ease: MOTION_EASE.smooth,
                          }}
                          className="shrink-0 w-[80vw] sm:w-[288px]"
                        >
                          <Link
                            to={localizedPath(`/blog/${article.slug}`)}
                            className="group block focus-visible:outline-2 focus-visible:outline-[var(--accent-gold)]"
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

                            <div className="mt-4 space-y-2">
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

                              <h2 className="text-base font-semibold text-[var(--white)] group-hover:text-[var(--accent-gold)] transition-colors leading-snug">
                                {title}
                              </h2>

                              <span className="inline-flex items-center gap-2 text-xs text-neutral-300 group-hover:text-[var(--accent-gold)] transition-colors pt-1">
                                <span>{t('media.readArticle')}</span>
                                <ArrowIcon
                                  direction="end"
                                  isRtl={isRtl}
                                  size={14}
                                />
                              </span>
                            </div>
                          </Link>
                        </motion.article>
                      );
                    })}
                      </CardCarousel>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </DarkPanel>
      </div>

      <Lightbox
        slides={lightboxSlides}
        activeIndex={lightboxIndex}
        onClose={() => setLightboxIndex(null)}
        onChangeIndex={setLightboxIndex}
      />
    </LayoutShell>
  );
};
