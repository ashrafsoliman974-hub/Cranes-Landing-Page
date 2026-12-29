import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Box, Calculator, X } from 'lucide-react';
import { Crane3DViewerOverlay } from '../components/crane3d/Crane3DViewerOverlay';
import {
  FleetCapacityFilter,
  matchesTonnageRange,
  parseCraneTonnage,
} from '../components/FleetCapacityFilter';
import { ArrowIcon } from '../components/Icons';
import { useLanguageSwitch } from '../components/LanguageRouter';
import { LayoutShell } from '../components/LayoutShell';
import { LiftCalculator } from '../components/LiftCalculator';
import { SeoHead } from '../components/SeoHead';
import { CardCarousel } from '../components/template/CardCarousel';
import { DarkPanel } from '../components/template/DarkPanel';
import { FramedImage } from '../components/template/FramedImage';
import { LightStrip } from '../components/template/LightStrip';
import { PageHero } from '../components/template/PageHero';
import { VerticalTabs, type TabItem } from '../components/template/VerticalTabs';
import { MOTION_DURATION, MOTION_EASE } from '../design-tokens/motion';
import { resolvePublicText, type FleetCategoryId } from '../lib/types';
import { useFleetData, useSiteSettings } from '../lib/usePublicData';

const VALID_CATEGORIES: FleetCategoryId[] = [
  'crawler',
  'all-terrain',
  'lattice-boom',
  'truck-mounted',
  'rough-terrain',
];

const resolveCategory = (hash: string): FleetCategoryId => {
  const clean = hash.replace(/^#/, '') as FleetCategoryId;
  return VALID_CATEGORIES.includes(clean) ? clean : 'crawler';
};

export const FleetPage: React.FC = () => {
  const { t } = useTranslation();
  const { currentLang, localizedPath } = useLanguageSwitch();
  const { categories, items } = useFleetData();
  const { settings } = useSiteSettings();
  const location = useLocation();
  const navigate = useNavigate();
  const isRtl = currentLang === 'ar';

  const [activeCategory, setActiveCategory] = useState<FleetCategoryId>(() =>
    resolveCategory(location.hash)
  );
  const [viewerTarget, setViewerTarget] = useState<{
    category: FleetCategoryId;
    title: string;
    capacityLabel?: string;
    bookingHref?: string;
  } | null>(null);
  const [capacityRange, setCapacityRange] = useState<[number, number] | null>(null);
  const [scopeAllFleet, setScopeAllFleet] = useState(false);
  const [calculatorOpen, setCalculatorOpen] = useState<boolean>(
    () => location.hash === '#calculator'
  );

  useEffect(() => {
    if (location.hash === '#calculator') {
      setCalculatorOpen(true);
      const timer = window.setTimeout(() => {
        document
          .getElementById('calculator')
          ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 90);
      return () => window.clearTimeout(timer);
    }
    setActiveCategory(resolveCategory(location.hash));
  }, [location.hash]);

  const handleTabChange = (id: string) => {
    const next = VALID_CATEGORIES.includes(id as FleetCategoryId)
      ? (id as FleetCategoryId)
      : 'crawler';
    setActiveCategory(next);
    setScopeAllFleet(false);
    navigate(`${location.pathname}#${next}`, { replace: true });
  };

  const tabs: TabItem[] = categories.map((cat) => ({
    id: cat.id,
    label: resolvePublicText(cat.title, currentLang),
  }));

  const currentMeta = useMemo(
    () => categories.find((c) => c.id === activeCategory) || categories[0],
    [categories, activeCategory]
  );

  const currentMetaTitle = resolvePublicText(currentMeta.title, currentLang);

  const tonnageBounds = useMemo(() => {
    let min = Infinity;
    let max = -Infinity;
    for (const item of items) {
      const parsed = parseCraneTonnage(item.capacity);
      if (!parsed) continue;
      if (parsed.min < min) min = parsed.min;
      if (parsed.max > max) max = parsed.max;
    }
    if (!Number.isFinite(min) || !Number.isFinite(max)) {
      return { min: 0, max: 800 };
    }
    return {
      min: Math.max(0, Math.floor(min / 50) * 50),
      max: Math.max(50, Math.ceil(max / 50) * 50),
    };
  }, [items]);

  const filterMin = capacityRange
    ? Math.max(tonnageBounds.min, Math.min(capacityRange[0], tonnageBounds.max))
    : tonnageBounds.min;
  const filterMax = capacityRange
    ? Math.min(tonnageBounds.max, Math.max(capacityRange[1], tonnageBounds.min))
    : tonnageBounds.max;

  const baseItems = useMemo(
    () =>
      (scopeAllFleet
        ? [...items]
        : items.filter((item) => item.category === activeCategory)
      ).sort((a, b) => a.order - b.order),
    [items, activeCategory, scopeAllFleet]
  );

  const filteredItems = useMemo(
    () =>
      baseItems.filter((item) =>
        matchesTonnageRange(item.capacity, filterMin, filterMax)
      ),
    [baseItems, filterMin, filterMax]
  );

  return (
    <LayoutShell
      pageKey="fleet"
      backgroundImage={settings.heroBackground}
      backgroundAlt={t('fleet.title')}
    >
      <SeoHead title={t('nav.equipment')} pageKey="fleet" />

      <div className="relative flex-1 pb-16">
        <PageHero title={t('fleet.title')} />

        <VerticalTabs
          tabs={tabs}
          activeTab={activeCategory}
          onChange={handleTabChange}
        />

        <DarkPanel className="min-h-[520px] pb-14">
          <div className="pt-12 pb-6 px-6 sm:px-10 lg:px-14">
            <div className="flex flex-wrap items-baseline justify-between gap-4">
              <div className="space-y-1">
                <h2 className="text-2xl font-bold text-[var(--white)]">
                  {currentMetaTitle}
                </h2>
                <div className="flex items-center gap-3 text-xs text-neutral-300 tabular-nums">
                  <span className="text-[var(--accent-gold)] font-semibold">
                    {currentMeta.totalCount} {t('fleet.unitsLabel')}
                  </span>
                  {currentMeta.capacityRange && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span dir="ltr">{currentMeta.capacityRange}</span>
                    </>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() =>
                    setViewerTarget({
                      category: currentMeta.id,
                      title: currentMetaTitle,
                      capacityLabel: currentMeta.capacityRange || undefined,
                      bookingHref: localizedPath(
                        `/contact?crane=${currentMeta.id}#book`
                      ),
                    })
                  }
                  className="inline-flex items-center gap-2 px-4 py-2.5 border border-[var(--accent-gold)]/75 text-xs text-[var(--accent-gold)] hover:bg-[var(--accent-gold)] hover:text-[#0D0D0B] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Box size={14} aria-hidden="true" />
                  <span>{t('fleet.inspect3d')}</span>
                </button>
                <button
                  type="button"
                  aria-expanded={calculatorOpen}
                  aria-controls="calculator"
                  onClick={() => {
                    if (calculatorOpen) {
                      setCalculatorOpen(false);
                      navigate(`${location.pathname}#${activeCategory}`, {
                        replace: true,
                      });
                    } else {
                      setCalculatorOpen(true);
                      navigate(`${location.pathname}#calculator`, {
                        replace: true,
                      });
                      window.setTimeout(() => {
                        document
                          .getElementById('calculator')
                          ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                      }, 90);
                    }
                  }}
                  className={`inline-flex items-center gap-2 px-4 py-2.5 border text-xs transition-all duration-300 cursor-pointer whitespace-nowrap ${
                    calculatorOpen
                      ? 'border-[#FDE047] bg-[#DCAC3F]/18 text-[#FDE047] shadow-[0_0_20px_rgba(220,172,63,0.35)]'
                      : 'border-[var(--line)]/70 text-neutral-200 hover:border-[var(--accent-gold)] hover:text-[var(--accent-gold)]'
                  }`}
                >
                  <Calculator size={14} aria-hidden="true" />
                  <span>{t('fleet.openCalculator')}</span>
                </button>
                <Link
                  to={localizedPath(`/contact?crane=${currentMeta.id}#book`)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 border border-[var(--white)] text-xs text-[var(--white)] hover:border-[var(--accent-gold)] hover:text-[var(--accent-gold)] transition-colors whitespace-nowrap"
                >
                  <span>{t('fleet.bookModel')}</span>
                  <ArrowIcon direction="end" isRtl={isRtl} size={14} />
                </Link>
              </div>
            </div>

            <div className="mt-6">
              <FleetCapacityFilter
                boundsMin={tonnageBounds.min}
                boundsMax={tonnageBounds.max}
                valueMin={filterMin}
                valueMax={filterMax}
                onChange={(nextMin, nextMax) => setCapacityRange([nextMin, nextMax])}
                onReset={() => setCapacityRange(null)}
                scopeAll={scopeAllFleet}
                onToggleScopeAll={setScopeAllFleet}
                matchedCount={filteredItems.length}
                totalInScope={baseItems.length}
              />
            </div>
          </div>

          <div className="relative pt-6">
            <LightStrip className="h-[180px] sm:h-[220px]" />
            <div className="relative z-10 px-6 sm:px-10 lg:px-14">
              <AnimatePresence mode="wait">
                <motion.div
                  key={scopeAllFleet ? 'all' : activeCategory}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: MOTION_DURATION.tabCrossfade }}
                >
                {filteredItems.length > 0 ? (
                  <CardCarousel
                    ariaLabel={
                      scopeAllFleet ? t('fleet.capacityFilter.scopeAll') : currentMetaTitle
                    }
                  >
                    {filteredItems.map((item, idx) => (
                      <motion.div
                        key={item.id}
                        initial={{ opacity: 0, y: 18 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{
                          duration: 0.4,
                          delay: idx * 0.05,
                          ease: MOTION_EASE.smooth,
                        }}
                        className="ec-fleet-card-glow group relative shrink-0 w-[80vw] sm:w-[285px] flex flex-col border border-[#DCAC3F]/35 bg-[#12110e]/92 p-3.5 sm:p-4 overflow-hidden transition-[transform,border-color,box-shadow,background-color] duration-500 [transition-timing-function:cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-2.5 hover:border-[#FDE047]/95 hover:bg-[#171610]/96 focus-within:-translate-y-1.5 focus-within:border-[#FDE047]/90"
                      >
                        {/* Always-subtle top gold rim, flares brightly on hover */}
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-x-0 top-0 z-20 h-[2px] origin-center scale-x-[0.38] opacity-75 bg-gradient-to-r from-transparent via-[#FDE047] to-transparent transition-[transform,opacity] duration-500 [transition-timing-function:cubic-bezier(0.22,1,0.36,1)] group-hover:scale-x-100 group-hover:opacity-100 group-focus-within:scale-x-100 group-focus-within:opacity-100"
                          style={{ boxShadow: '0 0 12px rgba(253, 224, 71, 0.7)' }}
                        />

                        {/* Ambient gold spotlight radiating down from card top */}
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0 z-0 opacity-45 transition-opacity duration-500 group-hover:opacity-100"
                          style={{
                            background:
                              'radial-gradient(125% 65% at 50% 0%, rgba(253,224,71,0.16) 0%, rgba(220,172,63,0.06) 45%, rgba(220,172,63,0) 75%)',
                          }}
                        />

                        <div className="relative z-10 flex flex-col space-y-4">
                          <FramedImage
                            src={item.imageUrl}
                            alt={`${item.brand} ${item.model} ${item.capacity}`}
                            aspectClass="aspect-[3/4]"
                            className="border border-white/15 group-hover:border-[#FDE047]/65 transition-colors duration-500 shadow-[0_6px_20px_rgba(0,0,0,0.45)]"
                          />

                          <div className="space-y-2">
                            <div
                              className="flex items-center justify-between gap-2 text-xs text-white/80 tabular-nums"
                              dir="ltr"
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="text-[#FDE047] font-semibold tracking-wide drop-shadow-[0_0_8px_rgba(253,224,71,0.35)]">
                                  {item.brand}
                                </span>
                                <span aria-hidden="true" className="text-white/40">·</span>
                                <span className="text-white font-bold">
                                  {item.capacity}
                                </span>
                              </div>
                              {item.availability && (
                                <span
                                  className={`inline-flex items-center gap-1.5 text-[10px] font-semibold shrink-0 ${
                                    item.availability === 'available'
                                      ? 'text-[#FEF08A]'
                                      : 'text-white/70'
                                  }`}
                                >
                                  {item.availability === 'available' && (
                                    <span
                                      aria-hidden="true"
                                      className="ec-calc-dot-gold inline-block w-1.5 h-1.5 rounded-full bg-[#FDE047]"
                                    />
                                  )}
                                  {t(`fleet.availability.${item.availability}`)}
                                </span>
                              )}
                            </div>

                            <h3
                              className="text-lg font-bold text-white group-hover:text-[#FEF08A] transition-colors duration-300 leading-snug drop-shadow-[0_1px_6px_rgba(0,0,0,0.55)]"
                              dir="ltr"
                            >
                              {item.brand} {item.model}
                            </h3>

                            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 mt-1 border-t border-white/15 group-hover:border-[#FDE047]/45 transition-colors duration-300">
                              <button
                                type="button"
                                onClick={() =>
                                  setViewerTarget({
                                    category: item.category,
                                    title: `${item.brand} ${item.model}`,
                                    capacityLabel: item.capacity,
                                    bookingHref: localizedPath(
                                      `/contact?crane=${item.id}#book`
                                    ),
                                  })
                                }
                                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#FDE047] hover:text-white transition-colors cursor-pointer"
                              >
                                <Box size={13} aria-hidden="true" />
                                <span>{t('fleet.inspect3d')}</span>
                              </button>
                              <Link
                                to={localizedPath(`/contact?crane=${item.id}#book`)}
                                className="inline-flex items-center gap-2 text-xs font-semibold text-white/90 hover:text-[#FDE047] transition-colors"
                              >
                                <span>{t('fleet.bookModel')}</span>
                                <ArrowIcon direction="end" isRtl={isRtl} size={14} />
                              </Link>
                            </div>
                          </div>
                        </div>
                      </motion.div>
                    ))}
                  </CardCarousel>
                ) : baseItems.length > 0 ? (
                  <div className="border border-[var(--line)]/50 p-8 bg-[var(--black)]/40 max-w-xl space-y-4">
                    <p className="text-sm text-neutral-300 leading-relaxed">
                      {t('fleet.capacityFilter.noMatch', {
                        min: filterMin,
                        max: filterMax,
                      })}
                    </p>
                    <button
                      type="button"
                      onClick={() => setCapacityRange(null)}
                      className="inline-flex items-center gap-2 text-xs text-[var(--accent-gold)] border-b border-[var(--accent-gold)] pb-1 hover:text-[var(--white)] hover:border-[var(--white)] transition-colors cursor-pointer"
                    >
                      <span>{t('fleet.capacityFilter.reset')}</span>
                    </button>
                  </div>
                ) : (
                  <div className="border border-[var(--line)]/50 p-8 bg-[var(--black)]/40 max-w-xl space-y-4">
                    <p className="text-sm text-neutral-300 leading-relaxed">
                      {t('fleet.categoryEmptyNote')}
                    </p>
                    <Link
                      to={localizedPath(`/contact?crane=${currentMeta.id}#book`)}
                      className="inline-flex items-center gap-2 text-xs text-[var(--accent-gold)] border-b border-[var(--accent-gold)] pb-1"
                    >
                      <span>{t('fleet.bookModel')}</span>
                      <ArrowIcon direction="end" isRtl={isRtl} size={14} />
                    </Link>
                  </div>
                )}
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
          <AnimatePresence initial={false}>
            {calculatorOpen && (
              <motion.div
                key="fleet-lift-calculator"
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.35, ease: MOTION_EASE.smooth }}
                className="relative mt-12 border-t border-[#DCAC3F]/40"
              >
                <div className="flex justify-end px-6 sm:px-10 lg:px-14 pt-6 -mb-4">
                  <button
                    type="button"
                    onClick={() => {
                      setCalculatorOpen(false);
                      navigate(`${location.pathname}#${activeCategory}`, {
                        replace: true,
                      });
                    }}
                    aria-label={t('common.close')}
                    className="inline-flex items-center justify-center w-9 h-9 border border-[var(--line)]/60 text-neutral-300 hover:border-[#FDE047] hover:text-[#FDE047] transition-colors cursor-pointer"
                  >
                    <X size={16} aria-hidden="true" />
                  </button>
                </div>
                <LiftCalculator fleetItems={items} />
              </motion.div>
            )}
          </AnimatePresence>
        </DarkPanel>
      </div>

      <Crane3DViewerOverlay
        open={viewerTarget !== null}
        onClose={() => setViewerTarget(null)}
        category={viewerTarget?.category ?? activeCategory}
        title={viewerTarget?.title ?? currentMetaTitle}
        capacityLabel={viewerTarget?.capacityLabel}
        bookingHref={viewerTarget?.bookingHref}
      />
    </LayoutShell>
  );
};
