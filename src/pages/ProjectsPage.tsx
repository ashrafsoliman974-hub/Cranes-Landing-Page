import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { GoogleMapView, type MapPinItem } from '../components/GoogleMapView';
import { useLanguageSwitch } from '../components/LanguageRouter';
import { LayoutShell } from '../components/LayoutShell';
import { SeoHead } from '../components/SeoHead';
import { DarkPanel } from '../components/template/DarkPanel';
import { PageHero } from '../components/template/PageHero';
import { VerticalTabs, type TabItem } from '../components/template/VerticalTabs';
import { MOTION_DURATION } from '../design-tokens/motion';
import { resolvePublicText } from '../lib/types';
import { useProjectsData, useSiteSettings } from '../lib/usePublicData';

type ProjectsViewTab = 'list' | 'map';

export const ProjectsPage: React.FC = () => {
  const { t } = useTranslation();
  const { currentLang } = useLanguageSwitch();
  const { sectors, projects } = useProjectsData();
  const { settings } = useSiteSettings();
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialTab: ProjectsViewTab = location.hash === '#map' ? 'map' : 'list';
  const [activeTab, setActiveTab] = useState<ProjectsViewTab>(initialTab);
  const [selectedSector, setSelectedSector] = useState<string>(
    () => searchParams.get('sector') || 'all'
  );

  useEffect(() => {
    if (location.hash === '#map') {
      setActiveTab('map');
    } else if (location.hash === '#list') {
      setActiveTab('list');
    }
  }, [location.hash]);

  useEffect(() => {
    const paramSector = searchParams.get('sector');
    if (paramSector) setSelectedSector(paramSector);
  }, [searchParams]);

  const handleTabChange = (id: string) => {
    const next: ProjectsViewTab = id === 'map' ? 'map' : 'list';
    setActiveTab(next);
    const search = searchParams.toString();
    navigate(`${location.pathname}${search ? `?${search}` : ''}#${next}`, {
      replace: true,
    });
  };

  const handleSectorSelect = (sectorId: string) => {
    setSelectedSector(sectorId);
    const nextParams = new URLSearchParams(searchParams);
    if (sectorId === 'all') {
      nextParams.delete('sector');
    } else {
      nextParams.set('sector', sectorId);
    }
    setSearchParams(nextParams, { replace: true });
  };

  const tabs: TabItem[] = [
    { id: 'list', label: t('projects.tabs.list') },
    { id: 'map', label: t('projects.tabs.map') },
  ];

  const sectorTitleMap = useMemo(() => {
    const record: Record<string, string> = {};
    sectors.forEach((sec) => {
      record[sec.id] = resolvePublicText(sec.title, currentLang);
    });
    return record;
  }, [sectors, currentLang]);

  const filteredProjects = useMemo(() => {
    if (selectedSector === 'all') return projects;
    return projects.filter((p) => p.sector === selectedSector);
  }, [projects, selectedSector]);

  const mapPins: MapPinItem[] = useMemo(
    () =>
      filteredProjects.map((project) => ({
        id: project.id,
        title: resolvePublicText(project.name, currentLang),
        subtitle: sectorTitleMap[project.sector] || project.sector,
        lat: project.coordinates.lat,
        lng: project.coordinates.lng,
      })),
    [filteredProjects, currentLang, sectorTitleMap]
  );

  return (
    <LayoutShell
      pageKey="projects"
      backgroundImage={settings.heroBackground}
      backgroundAlt={t('projects.title')}
    >
      <SeoHead title={t('nav.projects')} pageKey="projects" />

      <div className="relative flex-1 pb-16">
        <PageHero title={t('projects.title')} />

        <VerticalTabs
          tabs={tabs}
          activeTab={activeTab}
          onChange={handleTabChange}
        />

        <DarkPanel className="min-h-[540px] py-14 px-6 sm:px-10 lg:px-14 space-y-8">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3 border-b border-[var(--line)]/40 pb-4">
            <button
              type="button"
              onClick={() => handleSectorSelect('all')}
              className={`text-xs pb-1 border-b transition-colors cursor-pointer whitespace-nowrap ${
                selectedSector === 'all'
                  ? 'text-[var(--accent-gold)] border-[var(--accent-gold)]'
                  : 'text-neutral-300 border-transparent hover:text-[var(--white)]'
              }`}
            >
              {t('projects.allSectors')}
            </button>
            {sectors.map((sector) => {
              const active = selectedSector === sector.id;
              return (
                <button
                  key={sector.id}
                  type="button"
                  onClick={() => handleSectorSelect(sector.id)}
                  className={`text-xs pb-1 border-b transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'text-[var(--accent-gold)] border-[var(--accent-gold)]'
                      : 'text-neutral-300 border-transparent hover:text-[var(--white)]'
                  }`}
                >
                  {resolvePublicText(sector.title, currentLang)}
                </button>
              );
            })}
          </div>

          <AnimatePresence mode="wait">
            {activeTab === 'list' ? (
              <motion.div
                key="projects-list"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: MOTION_DURATION.tabCrossfade }}
                className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
              >
                {filteredProjects.map((project, idx) => {
                  const title = resolvePublicText(project.name, currentLang);
                  const summary = resolvePublicText(
                    project.summary,
                    currentLang
                  );
                  const locationText = resolvePublicText(
                    project.location,
                    currentLang
                  );
                  return (
                    <article
                      key={project.id}
                      className="group relative overflow-hidden border border-[var(--line)]/60 hover:border-[#DCAC3F]/80 transition-colors min-h-[310px] sm:min-h-[330px] flex flex-col justify-between p-5 sm:p-6 bg-[#0d0d0b]"
                    >
                      {/* Full-bleed project image as the card background */}
                      {project.imageUrl && (
                        <>
                          <img
                            src={project.imageUrl}
                            alt={title}
                            loading="lazy"
                            decoding="async"
                            referrerPolicy="no-referrer"
                            className="absolute inset-0 w-full h-full object-cover object-center transition-transform duration-700 ease-out group-hover:scale-105"
                          />
                          {/* Balanced scrim: keeps upper/center crane & CRANES logo vivid while ensuring crisp text contrast below */}
                          <div
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-0"
                            style={{
                              background:
                                'linear-gradient(180deg, rgba(8,10,12,0.52) 0%, rgba(8,10,12,0.16) 36%, rgba(8,10,12,0.72) 66%, rgba(8,10,12,0.94) 100%)',
                            }}
                          />
                        </>
                      )}

                      {/* Top index & sector bar */}
                      <div className="relative z-10 flex items-center justify-between gap-2 text-xs text-neutral-100 tabular-nums">
                        <div className="flex items-center gap-2 drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)]">
                          <span className="text-[#FDE047] font-bold">
                            {String(idx + 1).padStart(2, '0')}
                          </span>
                          <span aria-hidden="true" className="text-white/60">·</span>
                          <span className="font-medium text-white/95">
                            {sectorTitleMap[project.sector]}
                          </span>
                        </div>
                      </div>

                      {/* Bottom content overlay: title, location, description, gallery & coordinates */}
                      <div className="relative z-10 mt-auto pt-20 space-y-2.5">
                        <h2 className="text-base sm:text-lg font-bold text-white drop-shadow-[0_2px_8px_rgba(0,0,0,0.95)] leading-snug">
                          {title}
                        </h2>

                        {locationText && (
                          <p className="text-xs font-medium text-[#FDE047] drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)]">
                            {locationText}
                          </p>
                        )}

                        {summary && (
                          <p className="text-xs text-neutral-100/95 leading-relaxed drop-shadow-[0_1px_6px_rgba(0,0,0,0.95)]">
                            {summary}
                          </p>
                        )}

                        {project.galleryUrls && project.galleryUrls.length > 0 && (
                          <div className="grid grid-cols-4 gap-1.5 pt-1">
                            {project.galleryUrls.slice(0, 4).map((url, gIdx) => (
                              <img
                                key={`${project.id}-gal-${gIdx}`}
                                src={url}
                                alt={`${title} ${gIdx + 1}`}
                                width={160}
                                height={88}
                                loading="lazy"
                                decoding="async"
                                referrerPolicy="no-referrer"
                                className="w-full h-11 object-cover border border-white/25"
                              />
                            ))}
                          </div>
                        )}

                        <div className="pt-3 border-t border-white/20 flex items-center justify-between gap-2 text-[11px] text-neutral-200 tabular-nums">
                          <span>{t('projects.coordinatesLabel')}</span>
                          <span dir="ltr" className="font-mono text-white/90">
                            {project.coordinates.lat.toFixed(3)},{' '}
                            {project.coordinates.lng.toFixed(3)}
                          </span>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </motion.div>
            ) : (
              <motion.div
                key="projects-map"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: MOTION_DURATION.tabCrossfade }}
                className="space-y-4"
              >
                <GoogleMapView
                  pins={mapPins}
                  defaultCenter={{ lat: 30.0444, lng: 31.2357 }}
                  defaultZoom={6}
                  heightClass="h-[480px]"
                />
              </motion.div>
            )}
          </AnimatePresence>
        </DarkPanel>
      </div>
    </LayoutShell>
  );
};
