import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { BookingForm } from '../components/BookingForm';
import { ArrowIcon, ChevronIcon } from '../components/Icons';
import { InteractiveContactLink, SocialMediaBar } from '../components/InteractiveIcons';
import { useLanguageSwitch } from '../components/LanguageRouter';
import { LayoutShell } from '../components/LayoutShell';
import { SeoHead } from '../components/SeoHead';
import { CardCarousel } from '../components/template/CardCarousel';
import { DarkPanel } from '../components/template/DarkPanel';
import { FramedImage } from '../components/template/FramedImage';
import { LightStrip } from '../components/template/LightStrip';
import { MOTION_EASE } from '../design-tokens/motion';
import { resolvePublicText } from '../lib/types';
import {
  useArticlesData,
  useFaqsData,
  useFleetData,
  useGalleryData,
  useProjectsData,
  useServicesData,
  useSiteSettings,
  useTestimonialsData,
} from '../lib/usePublicData';

export const HomePage: React.FC = () => {
  const { t } = useTranslation();
  const { currentLang, localizedPath } = useLanguageSwitch();
  const isRtl = currentLang === 'ar';
  const isLatin = currentLang === 'en';
  const shouldReduceMotion = useReducedMotion();

  const { settings } = useSiteSettings();
  const { categories: fleetCategories } = useFleetData();
  const { sectors } = useProjectsData();
  const { services } = useServicesData();
  const { gallery } = useGalleryData();
  const { articles } = useArticlesData();
  const { testimonials } = useTestimonialsData();
  const { faqs } = useFaqsData();

  const [heroIdx, setHeroIdx] = useState(0);
  const [openFaqId, setOpenFaqId] = useState<string | null>(
    faqs[0]?.id ?? null
  );
  const faqInitializedRef = useRef(Boolean(faqs[0]?.id));

  useEffect(() => {
    if (!faqInitializedRef.current && faqs.length > 0) {
      faqInitializedRef.current = true;
      setOpenFaqId(faqs[0].id);
    }
  }, [faqs]);

  const heroSlides = settings.heroSlides;

  useEffect(() => {
    if (shouldReduceMotion || heroSlides.length <= 1) return;
    const timer = window.setInterval(() => {
      setHeroIdx((prev) => (prev + 1) % heroSlides.length);
    }, 6000);
    return () => window.clearInterval(timer);
  }, [shouldReduceMotion, heroSlides.length]);

  useEffect(() => {
    const firstImg = heroSlides[0]?.imageUrl;
    if (!firstImg) return;
    const link = document.createElement('link');
    link.rel = 'preload';
    link.as = 'image';
    link.href = firstImg;
    document.head.appendChild(link);
    return () => {
      link.remove();
    };
  }, [heroSlides]);

  const currentSlide = heroSlides[heroIdx] || heroSlides[0];
  const currentSlideAlt =
    (currentSlide.altKey ? t(currentSlide.altKey) : '') ||
    resolvePublicText(currentSlide.alt, currentLang);

  const statsRow = [
    t('stats.cranes'),
    t('stats.projects'),
    t('stats.capacity'),
    t('stats.years'),
    t('stats.availability'),
  ];

  const serviceHashes = [
    'crane-rental',
    'crane-sales',
    'lift-planning',
    'transport',
  ];

  return (
    <LayoutShell
      pageKey="home"
      backgroundImage={currentSlide.imageUrl}
      backgroundAlt={currentSlideAlt}
    >
      <SeoHead title={t('nav.home')} pageKey="home" />

      {/* 1. Full-Screen Hero Slideshow */}
      <section className="relative min-h-screen flex flex-col justify-between pt-28 pb-12 px-4 sm:px-8 lg:px-[var(--page-title-inset)] overflow-hidden">
        <div className="absolute inset-0 -z-10 overflow-hidden pointer-events-none">
          <AnimatePresence mode="sync">
            <motion.img
              key={currentSlide.id}
              src={currentSlide.imageUrl}
              alt={currentSlideAlt}
              width={1376}
              height={768}
              loading="eager"
              fetchPriority="high"
              decoding="async"
              initial={
                shouldReduceMotion
                  ? { opacity: 0 }
                  : { opacity: 0, scale: 1.06 }
              }
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{
                opacity: { duration: 1.1, ease: MOTION_EASE.smooth },
                scale: { duration: 6.5, ease: 'linear' },
              }}
              className="absolute inset-0 w-full h-full object-cover object-center brightness-[1.08] contrast-[1.05] saturate-[1.1]"
            />
          </AnimatePresence>
          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(180deg, rgba(0,0,0,0.34) 0%, rgba(0,0,0,0.12) 48%, rgba(0,0,0,0.58) 84%, var(--black) 100%)',
            }}
            aria-hidden="true"
          />
          {/* Subtle Hero Golden Volumetric Aura */}
          <div
            aria-hidden="true"
            className="ec-ambient-breathe absolute top-1/4 start-0 w-[62vw] h-[48vh] rounded-full blur-3xl pointer-events-none"
            style={{
              background:
                'radial-gradient(ellipse at center, rgba(253,224,71,0.22) 0%, rgba(220,172,63,0.08) 45%, transparent 72%)',
            }}
          />
        </div>

        <div className="my-auto max-w-4xl space-y-6">
          <div
            className={`text-xs font-semibold text-[#FDE047] drop-shadow-[0_1px_8px_rgba(0,0,0,0.85)] ${
              isLatin ? 'tracking-[0.22em] uppercase' : 'tracking-normal'
            }`}
          >
            {resolvePublicText(settings.legalName, currentLang)}
          </div>

          <h1
            className={`ec-hero-title-glow font-bold text-white leading-[1.1] text-balance ${
              isLatin ? 'uppercase' : ''
            }`}
            style={{
              fontSize: 'clamp(2.25rem, 5.2vw, 4rem)',
              letterSpacing: isLatin
                ? '0.18em'
                : currentLang === 'zh'
                  ? '0.06em'
                  : '0em',
            }}
          >
            {t('brand.tagline')}
          </h1>

          <p className="text-base sm:text-xl text-white/95 font-normal max-w-2xl drop-shadow-[0_2px_10px_rgba(0,0,0,0.8)]">
            {t('brand.subTagline')}
          </p>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-2 text-xs sm:text-sm text-white/90 tabular-nums drop-shadow-[0_1px_8px_rgba(0,0,0,0.85)]">
            {statsRow.map((stat, idx) => (
              <React.Fragment key={stat}>
                <span className="font-semibold text-white">{stat}</span>
                {idx < statsRow.length - 1 && (
                  <span className="text-[#FDE047]" aria-hidden="true">
                    ·
                  </span>
                )}
              </React.Fragment>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-6 pt-4">
            <a
              href="#home-book"
              className={`inline-flex items-center gap-3 px-6 py-3.5 border border-[#FDE047]/90 bg-black/45 backdrop-blur-sm text-xs font-semibold text-white shadow-[0_0_24px_rgba(220,172,63,0.3)] hover:bg-[#DCAC3F] hover:text-[#0D0D0B] hover:shadow-[0_0_32px_rgba(253,224,71,0.55)] transition-all duration-300 ${
                isLatin ? 'uppercase tracking-[0.14em]' : 'tracking-normal'
              }`}
            >
              <span>{t('nav.bookCrane')}</span>
              <ArrowIcon direction="end" isRtl={isRtl} size={15} />
            </a>

            <Link
              to={localizedPath('/fleet')}
              className={`inline-flex items-center gap-2 text-xs font-medium text-neutral-100 drop-shadow-[0_1px_6px_rgba(0,0,0,0.85)] hover:text-[#FDE047] transition-colors ${
                isLatin ? 'uppercase tracking-[0.14em]' : 'tracking-normal'
              }`}
            >
              <span>{t('nav.equipment')}</span>
              <ArrowIcon direction="end" isRtl={isRtl} size={14} />
            </Link>
          </div>
        </div>

        <div className="flex items-center justify-between gap-4 pt-8 border-t border-[var(--line)]/30">
          <div className="flex items-center gap-3">
            {heroSlides.map((slide, idx) => {
              const active = idx === heroIdx;
              return (
                <button
                  key={slide.id}
                  type="button"
                  onClick={() => setHeroIdx(idx)}
                  aria-label={`${idx + 1} / ${heroSlides.length}`}
                  aria-current={active ? 'true' : undefined}
                  className="py-2 cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--accent-gold)]"
                >
                  <span
                    className={`block h-[2px] transition-all duration-300 ${
                      active
                        ? 'w-10 bg-[var(--accent-gold)]'
                        : 'w-5 bg-[var(--white)]/40 hover:bg-[var(--white)]/80'
                    }`}
                  />
                </button>
              );
            })}
          </div>

          <span className="text-xs text-neutral-400 tabular-nums" dir="ltr">
            {String(heroIdx + 1).padStart(2, '0')} /{' '}
            {String(heroSlides.length).padStart(2, '0')}
          </span>
        </div>
      </section>

      {/* 2. Brand Marquee + About Teaser */}
      <DarkPanel className="mt-0 py-14 px-6 sm:px-10 lg:px-14 space-y-16">
        <div className="space-y-4">
          <div
            className={`text-xs text-neutral-400 ${
              isLatin ? 'tracking-[0.2em] uppercase' : 'tracking-normal'
            }`}
          >
            {t('home.brandsTitle')}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-6 py-5 border-y border-[var(--line)]/40">
            {settings.brands.map((brand) => (
              <span
                key={brand}
                className="text-sm sm:text-base font-bold tracking-[0.22em] text-[var(--white)]/85 hover:text-[var(--accent-gold)] transition-colors"
                dir="ltr"
              >
                {brand}
              </span>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-5">
            <h2 className="text-2xl sm:text-3xl font-bold text-[var(--white)] text-balance">
              {t('home.aboutTeaserTitle')}
            </h2>
            <p className="text-sm sm:text-base text-neutral-300 leading-relaxed">
              {t('home.aboutTeaserBody')}
            </p>
            <div className="flex flex-wrap items-center gap-4 text-xs text-neutral-400">
              {settings.certifications.map((cert, idx) => (
                <React.Fragment key={cert}>
                  <span className="text-[var(--white)]" dir="ltr">
                    {cert}
                  </span>
                  {idx < settings.certifications.length - 1 && (
                    <span className="text-[var(--accent-gold)]" aria-hidden="true">
                      ·
                    </span>
                  )}
                </React.Fragment>
              ))}
            </div>
            <div className="pt-2">
              <Link
                to={localizedPath('/about')}
                className="inline-flex items-center gap-2 text-xs text-[var(--accent-gold)] border-b border-[var(--accent-gold)] pb-1 hover:opacity-80 transition-opacity"
              >
                <span>{t('common.learnMore')}</span>
                <ArrowIcon direction="end" isRtl={isRtl} size={14} />
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5">
            {gallery[0] && (
              <FramedImage
                src={gallery[0].imageUrl}
                alt={
                  (gallery[0].altKey ? t(gallery[0].altKey) : '') ||
                  resolvePublicText(gallery[0].alt, currentLang)
                }
                aspectClass="aspect-[4/3]"
              />
            )}
          </div>
        </div>
      </DarkPanel>

      {/* 3. Fleet Categories */}
      <DarkPanel className="mt-12 pb-14">
        <div className="relative z-10 pt-12 pb-6 px-6 sm:px-10 lg:px-14 flex items-end justify-between gap-4">
          <h2 className="text-xl sm:text-2xl font-bold text-[var(--white)]">
            {t('home.fleetSectionTitle')}
          </h2>
          <Link
            to={localizedPath('/fleet')}
            className="inline-flex items-center gap-2 text-xs text-[var(--accent-gold)] hover:underline whitespace-nowrap"
          >
            <span>{t('common.viewAll')}</span>
            <ArrowIcon direction="end" isRtl={isRtl} size={14} />
          </Link>
        </div>

        <div className="relative pt-6">
          <LightStrip />
          <div className="relative z-10">
            <CardCarousel ariaLabel={t('home.fleetSectionTitle')}>
            {fleetCategories.map((cat, idx) => {
              const catImg = gallery[idx % Math.max(1, gallery.length)];
              const catTitle = resolvePublicText(cat.title, currentLang);
              return (
                <Link
                  key={cat.id}
                  to={localizedPath(`/fleet#${cat.id}`)}
                  className="group shrink-0 w-[78vw] sm:w-[273px] block focus-visible:outline-2 focus-visible:outline-[var(--accent-gold)]"
                >
                  <FramedImage
                    src={catImg?.imageUrl || currentSlide.imageUrl}
                    alt={catTitle}
                    aspectClass="aspect-[4/3]"
                  />
                  <div className="mt-4 space-y-1.5">
                    <div className="flex items-center gap-2 text-xs text-neutral-400 tabular-nums">
                      <span className="text-[var(--accent-gold)] font-semibold">
                        {cat.totalCount} {t('fleet.unitsLabel')}
                      </span>
                      {cat.capacityRange && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span dir="ltr">{cat.capacityRange}</span>
                        </>
                      )}
                    </div>
                    <h3 className="text-base font-semibold text-[var(--white)] group-hover:text-[var(--accent-gold)] transition-colors">
                      {catTitle}
                    </h3>
                  </div>
                </Link>
              );
            })}
            </CardCarousel>
          </div>
        </div>
      </DarkPanel>

      {/* 4. Services + Project Sectors */}
      <DarkPanel className="mt-12 py-14 px-6 sm:px-10 lg:px-14 space-y-16">
        <div className="space-y-6">
          <div className="flex items-end justify-between gap-4">
            <h2 className="text-xl sm:text-2xl font-bold text-[var(--white)]">
              {t('home.servicesSectionTitle')}
            </h2>
            <Link
              to={localizedPath('/services')}
              className="inline-flex items-center gap-2 text-xs text-[var(--accent-gold)] hover:underline whitespace-nowrap"
            >
              <span>{t('common.viewAll')}</span>
              <ArrowIcon direction="end" isRtl={isRtl} size={14} />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {services.map((svc, idx) => (
              <Link
                key={svc.id}
                to={localizedPath(
                  `/services#${serviceHashes[idx] || svc.id}`
                )}
                className="group relative overflow-hidden border border-[#DCAC3F]/30 bg-[var(--black)]/40 p-6 hover:-translate-y-1.5 hover:border-[#FDE047]/85 hover:shadow-[0_18px_36px_-12px_rgba(220,172,63,0.38),inset_0_1px_0_rgba(253,224,71,0.35)] transition-all duration-500 flex flex-col justify-between gap-4"
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-0 h-[2px] origin-center scale-x-0 bg-gradient-to-r from-transparent via-[#FDE047] to-transparent transition-transform duration-500 group-hover:scale-x-100"
                />
                <div className="space-y-3">
                  <span className="text-xs font-mono font-semibold text-[#FDE047] tabular-nums">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <h3 className="text-base font-semibold text-[var(--white)] group-hover:text-[#FDE047] transition-colors">
                    {resolvePublicText(svc.title, currentLang)}
                  </h3>
                  <p className="text-xs text-neutral-300 leading-relaxed">
                    {resolvePublicText(svc.description, currentLang)}
                  </p>
                </div>
                <span className="inline-flex items-center gap-2 text-xs text-neutral-300 group-hover:text-[#FDE047] transition-colors">
                  <span>{t('services.requestService')}</span>
                  <ArrowIcon direction="end" isRtl={isRtl} size={13} />
                </span>
              </Link>
            ))}
          </div>
        </div>

        <div className="space-y-6">
          <div className="flex items-end justify-between gap-4">
            <h2 className="text-xl sm:text-2xl font-bold text-[var(--white)]">
              {t('home.sectorsSectionTitle')}
            </h2>
            <Link
              to={localizedPath('/projects#list')}
              className="inline-flex items-center gap-2 text-xs text-[var(--accent-gold)] hover:underline whitespace-nowrap"
            >
              <span>{t('common.viewAll')}</span>
              <ArrowIcon direction="end" isRtl={isRtl} size={14} />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {sectors.map((sector, idx) => (
              <Link
                key={sector.id}
                to={localizedPath(`/projects?sector=${sector.id}#list`)}
                className="group border-b border-[var(--line)]/50 py-4 px-2 hover:border-[var(--accent-gold)] transition-colors flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3">
                  <span className="text-xs text-[var(--accent-gold)] tabular-nums">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <span className="text-sm text-[var(--white)] group-hover:text-[var(--accent-gold)] transition-colors">
                    {resolvePublicText(sector.title, currentLang)}
                  </span>
                </div>
                <ArrowIcon
                  direction="end"
                  isRtl={isRtl}
                  size={14}
                  className="text-neutral-400 group-hover:text-[var(--accent-gold)] shrink-0"
                />
              </Link>
            ))}
          </div>
        </div>
      </DarkPanel>

      {/* 5. Client Testimonials (Reviewed Only) & Blog Teaser */}
      <DarkPanel className="mt-12 py-14 px-6 sm:px-10 lg:px-14 space-y-16">
        {testimonials.length > 0 && (
          <div className="space-y-6">
            <h2 className="text-xl sm:text-2xl font-bold text-[var(--white)]">
              {t('home.testimonialsTitle')}
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {testimonials.map((item) => (
                <blockquote
                  key={item.id}
                  className="border border-[var(--line)]/50 p-6 sm:p-8 flex flex-col justify-between gap-6"
                >
                  <p className="text-sm text-neutral-200 leading-relaxed">
                    “{resolvePublicText(item.quote, currentLang)}”
                  </p>
                  <footer className="text-xs text-neutral-400">
                    <span className="font-semibold text-[var(--white)]">
                      {item.author}
                    </span>{' '}
                    <span className="text-[var(--accent-gold)]" aria-hidden="true">
                      ·
                    </span>{' '}
                    <span>{resolvePublicText(item.role, currentLang)}</span>
                  </footer>
                </blockquote>
              ))}
            </div>
          </div>
        )}

        <div className="space-y-6">
          <div className="flex items-end justify-between gap-4">
            <h2 className="text-xl sm:text-2xl font-bold text-[var(--white)]">
              {t('home.blogTeaserTitle')}
            </h2>
            <Link
              to={localizedPath('/blog')}
              className="inline-flex items-center gap-2 text-xs text-[var(--accent-gold)] hover:underline whitespace-nowrap"
            >
              <span>{t('common.viewAll')}</span>
              <ArrowIcon direction="end" isRtl={isRtl} size={14} />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {articles.map((article, idx) => {
              const thumb = gallery[idx % Math.max(1, gallery.length)];
              const title = resolvePublicText(article.title, currentLang);
              const category = resolvePublicText(article.category, currentLang);

              return (
                <Link
                  key={article.slug}
                  to={localizedPath(`/blog/${article.slug}`)}
                  className="group block space-y-4"
                >
                  <FramedImage
                    src={
                      article.imageUrl || thumb?.imageUrl || currentSlide.imageUrl
                    }
                    alt={title}
                    aspectClass="aspect-[4/3]"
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
                        {t('media.readTime', { count: article.readTimeMinutes })}
                      </span>
                    </div>
                    <h3 className="text-base font-semibold text-[var(--white)] group-hover:text-[var(--accent-gold)] transition-colors">
                      {title}
                    </h3>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </DarkPanel>

      {/* 6. Booking Form & FAQ Accordion */}
      <DarkPanel className="mt-12 py-14 px-6 sm:px-10 lg:px-14 space-y-16">
        <div id="home-book" className="scroll-mt-24 space-y-6">
          <div className="space-y-2">
            <h2 className="text-xl sm:text-2xl font-bold text-[var(--white)]">
              {t('booking.title')}
            </h2>
            <p className="text-xs text-[var(--accent-gold)]">
              {resolvePublicText(settings.quotationSla, currentLang) ||
                t('common.quotationSla')}
            </p>
          </div>
          <BookingForm />
        </div>

        <div className="space-y-6 pt-8 border-t border-[var(--line)]/40">
          <h2 className="text-xl sm:text-2xl font-bold text-[var(--white)]">
            {t('home.faqTitle')}
          </h2>
          <div className="divide-y divide-[var(--line)]/40 border-y border-[var(--line)]/40">
            {faqs.map((faq) => {
              const isOpen = openFaqId === faq.id;
              return (
                <div key={faq.id}>
                  <button
                    id={`faq-btn-${faq.id}`}
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={`faq-panel-${faq.id}`}
                    onClick={() => setOpenFaqId(isOpen ? null : faq.id)}
                    className="w-full py-5 flex items-center justify-between gap-4 text-start cursor-pointer hover:text-[var(--accent-gold)] transition-colors focus-visible:outline-2 focus-visible:outline-[var(--accent-gold)]"
                  >
                    <span className="text-sm sm:text-base font-medium text-[var(--white)]">
                      {resolvePublicText(faq.question, currentLang)}
                    </span>
                    <ChevronIcon
                      direction={isOpen ? 'up' : 'down'}
                      size={18}
                      className="text-[var(--accent-gold)] shrink-0"
                    />
                  </button>
                  {isOpen && (
                    <div
                      id={`faq-panel-${faq.id}`}
                      role="region"
                      aria-labelledby={`faq-btn-${faq.id}`}
                      className="pb-5 text-xs sm:text-sm text-neutral-300 leading-relaxed max-w-3xl"
                    >
                      {resolvePublicText(faq.answer, currentLang)}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div className="pt-4 flex flex-col lg:flex-row lg:items-center justify-between gap-6 border-t border-[var(--line)]/40">
          <div className="space-y-1">
            <h3 className="text-base font-semibold text-[var(--white)]">
              {t('home.contactStripTitle')}
            </h3>
            <p className="text-xs text-neutral-400">
              {resolvePublicText(settings.contact.address, currentLang) ||
                t('common.address')}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs text-neutral-200">
            <InteractiveContactLink
              href={settings.contact.mobileHref}
              text={settings.contact.mobile}
              icon="phone"
              accent="gold"
              dir="ltr"
              compact
            />
            <InteractiveContactLink
              href={settings.contact.landlineHref}
              text={settings.contact.landline}
              icon="phone"
              accent="gold"
              dir="ltr"
              compact
            />
            <InteractiveContactLink
              href={`mailto:${settings.contact.email}`}
              text={settings.contact.email}
              icon="mail"
              accent="gold"
              dir="ltr"
              compact
            />
            <SocialMediaBar size="sm" />
          </div>
        </div>
      </DarkPanel>
    </LayoutShell>
  );
};
