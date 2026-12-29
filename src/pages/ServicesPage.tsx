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
import {
  useGalleryData,
  useServicesData,
  useSiteSettings,
} from '../lib/usePublicData';

type ServiceTab = 'crane-rental' | 'crane-sales' | 'lift-planning' | 'transport';

const resolveServiceTab = (hash: string): ServiceTab => {
  if (hash === '#crane-sales') return 'crane-sales';
  if (hash === '#lift-planning') return 'lift-planning';
  if (hash === '#transport' || hash === '#transport-surveys') return 'transport';
  return 'crane-rental';
};

export const ServicesPage: React.FC = () => {
  const { t } = useTranslation();
  const { currentLang, localizedPath } = useLanguageSwitch();
  const { services } = useServicesData();
  const { settings } = useSiteSettings();
  const { gallery } = useGalleryData();
  const location = useLocation();
  const navigate = useNavigate();
  const isRtl = currentLang === 'ar';

  const [activeTab, setActiveTab] = useState<ServiceTab>(() =>
    resolveServiceTab(location.hash)
  );

  useEffect(() => {
    setActiveTab(resolveServiceTab(location.hash));
  }, [location.hash]);

  const handleTabChange = (id: string) => {
    const next = resolveServiceTab(`#${id}`);
    setActiveTab(next);
    navigate(`${location.pathname}#${next}`, { replace: true });
  };

  const tabIdMap: ServiceTab[] = [
    'crane-rental',
    'crane-sales',
    'lift-planning',
    'transport',
  ];

  const tabs: TabItem[] = services.map((svc, idx) => ({
    id: tabIdMap[idx] || svc.id,
    label: resolvePublicText(svc.title, currentLang),
  }));

  const activeIdx = Math.max(0, tabIdMap.indexOf(activeTab));
  const currentService = services[activeIdx] || services[0];
  const serviceImage = gallery[activeIdx % Math.max(1, gallery.length)];
  const serviceTitle = resolvePublicText(currentService.title, currentLang);

  return (
    <LayoutShell
      pageKey="services"
      backgroundImage={settings.heroBackground}
      backgroundAlt={t('services.title')}
    >
      <SeoHead title={t('nav.services')} pageKey="services" />

      <div className="relative flex-1 pb-16">
        <PageHero title={t('services.title')} />

        <VerticalTabs
          tabs={tabs}
          activeTab={activeTab}
          onChange={handleTabChange}
        />

        <DarkPanel className="min-h-[520px] py-14 px-6 sm:px-10 lg:px-14">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: MOTION_DURATION.tabCrossfade }}
              className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start"
            >
              <div className="lg:col-span-7 space-y-6">
                <span className="text-xs font-mono text-[var(--accent-gold)] tabular-nums">
                  {String(activeIdx + 1).padStart(2, '0')}
                </span>
                <h2 className="text-2xl sm:text-3xl font-bold text-[var(--white)]">
                  {serviceTitle}
                </h2>
                <p className="text-sm sm:text-base text-neutral-300 leading-relaxed">
                  {resolvePublicText(currentService.description, currentLang)}
                </p>

                <p className="text-xs text-[var(--accent-gold)]">
                  {resolvePublicText(settings.quotationSla, currentLang) ||
                    t('common.quotationSla')}
                </p>

                <div className="pt-2 flex flex-wrap items-center gap-3">
                  <Link
                    to={localizedPath('/contact#book')}
                    className="inline-flex items-center gap-3 px-6 py-3 border border-[var(--white)] text-xs text-[var(--white)] hover:border-[var(--accent-gold)] hover:text-[var(--accent-gold)] transition-colors whitespace-nowrap"
                  >
                    <span>{t('services.requestService')}</span>
                    <ArrowIcon direction="end" isRtl={isRtl} size={14} />
                  </Link>
                  <Link
                    to={localizedPath('/fleet#calculator')}
                    className="inline-flex items-center gap-3 px-6 py-3 border border-[var(--line)]/70 text-xs text-neutral-200 hover:border-[var(--accent-gold)] hover:text-[var(--accent-gold)] transition-colors whitespace-nowrap"
                  >
                    <span>{t('services.openCalculator')}</span>
                    <ArrowIcon direction="end" isRtl={isRtl} size={14} />
                  </Link>
                </div>
              </div>

              <div className="lg:col-span-5">
                <FramedImage
                  src={
                    currentService.imageUrl ||
                    serviceImage?.imageUrl ||
                    settings.heroBackground
                  }
                  alt={serviceTitle}
                  aspectClass="aspect-[4/3]"
                />
              </div>
            </motion.div>
          </AnimatePresence>
        </DarkPanel>
      </div>
    </LayoutShell>
  );
};
