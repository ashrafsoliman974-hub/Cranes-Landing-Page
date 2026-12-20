import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowIcon } from '../components/Icons';
import { useLanguageSwitch } from '../components/LanguageRouter';
import { LayoutShell } from '../components/LayoutShell';
import { SeoHead } from '../components/SeoHead';
import { DarkPanel } from '../components/template/DarkPanel';
import { FramedImage } from '../components/template/FramedImage';
import { PageHero } from '../components/template/PageHero';
import { VerticalTabs, type TabItem } from '../components/template/VerticalTabs';
import { MOTION_DURATION } from '../design-tokens/motion';
import { resolvePublicText } from '../lib/types';
import { useGalleryData, useSiteSettings } from '../lib/usePublicData';

type AboutTab = 'history' | 'team' | 'certificates';

const resolveTabFromHash = (hash: string): AboutTab => {
  if (hash === '#team') return 'team';
  if (hash === '#certificates') return 'certificates';
  return 'history';
};

export const AboutPage: React.FC = () => {
  const { t } = useTranslation();
  const { currentLang, localizedPath } = useLanguageSwitch();
  const { settings } = useSiteSettings();
  const { gallery } = useGalleryData();
  const location = useLocation();
  const navigate = useNavigate();
  const isRtl = currentLang === 'ar';
  const isLatin = currentLang === 'en';

  const [activeTab, setActiveTab] = useState<AboutTab>(() =>
    resolveTabFromHash(location.hash)
  );

  useEffect(() => {
    setActiveTab(resolveTabFromHash(location.hash));
  }, [location.hash]);

  const handleTabChange = (id: string) => {
    const next: AboutTab =
      id === 'team' ? 'team' : id === 'certificates' ? 'certificates' : 'history';
    setActiveTab(next);
    navigate(`${location.pathname}#${next}`, { replace: true });
  };

  const tabs: TabItem[] = [
    { id: 'history', label: t('about.tabs.history') },
    { id: 'team', label: t('about.tabs.team') },
    { id: 'certificates', label: t('about.tabs.certificates') },
  ];

  return (
    <LayoutShell
      pageKey="about"
      backgroundImage={settings.heroBackground}
      backgroundAlt={t('about.title')}
    >
      <SeoHead title={t('nav.about')} pageKey="about" />

      <div className="relative flex-1 pb-16">
        <PageHero title={t('about.title')} />

        <VerticalTabs
          tabs={tabs}
          activeTab={activeTab}
          onChange={handleTabChange}
        />

        <DarkPanel className="min-h-[520px] py-14 px-6 sm:px-10 lg:px-14">
          <AnimatePresence mode="wait">
            {activeTab === 'history' && (
              <motion.div
                key="about-history"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: MOTION_DURATION.tabCrossfade }}
                className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start"
              >
                <div className="lg:col-span-7 space-y-6">
                  <div
                    className={`text-xs text-[var(--accent-gold)] ${
                      isLatin ? 'tracking-[0.2em] uppercase' : 'tracking-normal'
                    }`}
                  >
                    {resolvePublicText(settings.companyType, currentLang)} ·{' '}
                    {settings.foundedYear}
                  </div>
                  <h2 className="text-2xl sm:text-3xl font-bold text-[var(--white)]">
                    {t('about.historyHeading')}
                  </h2>
                  <p className="text-sm sm:text-base text-neutral-300 leading-relaxed">
                    {t('about.historyBody')}
                  </p>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4 border-t border-[var(--line)]/40 tabular-nums">
                    <div>
                      <div className="text-lg font-bold text-[var(--accent-gold)]">
                        {settings.stats.cranes}
                      </div>
                      <div className="text-xs text-neutral-400">
                        {t('stats.cranes')}
                      </div>
                    </div>
                    <div>
                      <div className="text-lg font-bold text-[var(--accent-gold)]">
                        {settings.stats.projects}
                      </div>
                      <div className="text-xs text-neutral-400">
                        {t('stats.projects')}
                      </div>
                    </div>
                    <div>
                      <div className="text-lg font-bold text-[var(--accent-gold)]">
                        {settings.stats.maxCapacity}
                      </div>
                      <div className="text-xs text-neutral-400">
                        {t('stats.capacity')}
                      </div>
                    </div>
                    <div>
                      <div className="text-lg font-bold text-[var(--accent-gold)]">
                        {settings.stats.years}
                      </div>
                      <div className="text-xs text-neutral-400">
                        {t('stats.years')}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="lg:col-span-5">
                  <FramedImage
                    src={gallery[0]?.imageUrl || settings.heroBackground}
                    alt={t('about.historyHeading')}
                    aspectClass="aspect-[4/3]"
                  />
                </div>
              </motion.div>
            )}

            {activeTab === 'team' && (
              <motion.div
                key="about-team"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: MOTION_DURATION.tabCrossfade }}
                className="max-w-2xl space-y-6"
              >
                <h2 className="text-2xl font-bold text-[var(--white)]">
                  {t('nav.ourTeam')}
                </h2>
                <p className="text-sm text-neutral-300 leading-relaxed">
                  {t('about.teamNote')}
                </p>
                <Link
                  to={localizedPath('/contact')}
                  className="inline-flex items-center gap-2 text-xs text-[var(--accent-gold)] border-b border-[var(--accent-gold)] pb-1"
                >
                  <span>{t('nav.contact')}</span>
                  <ArrowIcon direction="end" isRtl={isRtl} size={14} />
                </Link>
              </motion.div>
            )}

            {activeTab === 'certificates' && (
              <motion.div
                key="about-certificates"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: MOTION_DURATION.tabCrossfade }}
                className="space-y-8"
              >
                <div className="max-w-2xl space-y-3">
                  <h2 className="text-2xl font-bold text-[var(--white)]">
                    {t('nav.certificates')}
                  </h2>
                  <p className="text-sm text-neutral-300 leading-relaxed">
                    {t('about.certificatesIntro')}
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  {settings.certifications.map((cert, idx) => (
                    <div
                      key={cert}
                      className="border border-[var(--line)]/50 p-6 space-y-3"
                    >
                      <span className="text-xs text-[var(--accent-gold)] tabular-nums">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <div className="text-xl font-bold text-[var(--white)]" dir="ltr">
                        {cert}
                      </div>
                    </div>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </DarkPanel>
      </div>
    </LayoutShell>
  );
};
