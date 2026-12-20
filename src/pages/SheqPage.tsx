import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate } from 'react-router-dom';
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

type SheqTab = 'iso' | 'inspections' | 'policy';

const resolveSheqTab = (hash: string): SheqTab => {
  if (hash === '#inspections') return 'inspections';
  if (hash === '#policy') return 'policy';
  return 'iso';
};

export const SheqPage: React.FC = () => {
  const { t } = useTranslation();
  const { currentLang } = useLanguageSwitch();
  const { settings } = useSiteSettings();
  const { gallery } = useGalleryData();
  const location = useLocation();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState<SheqTab>(() =>
    resolveSheqTab(location.hash)
  );

  useEffect(() => {
    setActiveTab(resolveSheqTab(location.hash));
  }, [location.hash]);

  const handleTabChange = (id: string) => {
    const next = resolveSheqTab(`#${id}`);
    setActiveTab(next);
    navigate(`${location.pathname}#${next}`, { replace: true });
  };

  const tabs: TabItem[] = [
    { id: 'iso', label: t('sheq.tabs.iso') },
    { id: 'inspections', label: t('sheq.tabs.inspections') },
    { id: 'policy', label: t('sheq.tabs.policy') },
  ];

  const isoCopy =
    resolvePublicText(settings.sheq?.isoBody, currentLang) || t('sheq.isoBody');
  const inspectionsCopy =
    resolvePublicText(settings.sheq?.inspectionsBody, currentLang) ||
    t('sheq.inspectionsBody');
  const policyCopy =
    resolvePublicText(settings.sheq?.policyBody, currentLang) ||
    t('sheq.policyBody');

  return (
    <LayoutShell
      pageKey="sheq"
      backgroundImage={settings.heroBackground}
      backgroundAlt={t('sheq.title')}
    >
      <SeoHead title={t('nav.sheq')} pageKey="sheq" />

      <div className="relative flex-1 pb-16">
        <PageHero title={t('sheq.title')} />

        <VerticalTabs
          tabs={tabs}
          activeTab={activeTab}
          onChange={handleTabChange}
        />

        <DarkPanel className="min-h-[520px] py-14 px-6 sm:px-10 lg:px-14">
          <AnimatePresence mode="wait">
            {activeTab === 'iso' && (
              <motion.div
                key="sheq-iso"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: MOTION_DURATION.tabCrossfade }}
                className="space-y-8"
              >
                <div className="max-w-2xl space-y-4">
                  <h2 className="text-2xl font-bold text-[var(--white)]">
                    {t('sheq.tabs.iso')}
                  </h2>
                  <p className="text-sm sm:text-base text-neutral-300 leading-relaxed whitespace-pre-line">
                    {isoCopy}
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

            {activeTab === 'inspections' && (
              <motion.div
                key="sheq-inspections"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: MOTION_DURATION.tabCrossfade }}
                className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start"
              >
                <div className="lg:col-span-7 space-y-4">
                  <h2 className="text-2xl font-bold text-[var(--white)]">
                    {t('sheq.tabs.inspections')}
                  </h2>
                  <p className="text-sm sm:text-base text-neutral-300 leading-relaxed whitespace-pre-line">
                    {inspectionsCopy}
                  </p>
                </div>
                <div className="lg:col-span-5">
                  <FramedImage
                    src={
                      gallery[2]?.imageUrl ||
                      gallery[0]?.imageUrl ||
                      settings.heroBackground
                    }
                    alt={t('sheq.tabs.inspections')}
                    aspectClass="aspect-[4/3]"
                  />
                </div>
              </motion.div>
            )}

            {activeTab === 'policy' && (
              <motion.div
                key="sheq-policy"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: MOTION_DURATION.tabCrossfade }}
                className="max-w-2xl space-y-4"
              >
                <h2 className="text-2xl font-bold text-[var(--white)]">
                  {t('sheq.tabs.policy')}
                </h2>
                <p className="text-sm sm:text-base text-neutral-300 leading-relaxed whitespace-pre-line">
                  {policyCopy}
                </p>
              </motion.div>
            )}
          </AnimatePresence>
        </DarkPanel>
      </div>
    </LayoutShell>
  );
};
