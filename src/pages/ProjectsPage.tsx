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

  const [focusedPinId, setFocusedPinId] = useState<string | null>(null);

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
    if (next === 'list') {
      setFocusedPinId(null);
    }
    setActiveTab(next);
    const search = searchParams.toString();
    navigate(`${location.pathname}${search ? `?${search}` : ''}#${next}`, {
      replace: true,
    });
  };

  const handleViewOnMap = (projectId: string) => {
    setFocusedPinId(projectId);
    setActiveTab('map');
    const search = searchParams.toString();
    navigate(`${location.pathname}${search ? `?${search}` : ''}#map`, {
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
                      tabIndex={0}
                      className="group relative overflow-hidden border border-[var(--line)]/60 hover:border-[#DCAC3F] focus-within:border-[#DCAC3F] transition-[border-color,box-shadow,transform] duration-500 [transition-timing-function:cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-1 hover:shadow-[0_18px_40px_-14px_rgba(220,172,63,0.38)] min-h-[320px] sm:min-h-[340px] flex flex-col justify-between p-5 sm:p-6 bg-[#0d0d0b] outline-none"
                    >
                      {/* Top gold accent bar sweeping in on hover */}
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-x-0 top-0 z-20 h-[2px] origin-center scale-x-0 bg-gradient-to-r from-transparent via-[#FDE047] to-transparent transition-transform duration-500 [transition-timing-function:cubic-bezier(0.22,1,0.36,1)] group-hover:scale-x-100 group-focus-within:scale-x-100"
                      />

                      {/* Full-bleed project image with smooth zoom & subtle clarity boost */}
                      {project.imageUrl && (
                        <>
                          <img
                            src={project.imageUrl}
                            alt={title}
                            loading="lazy"
                            decoding="async"
                            referrerPolicy="no-referrer"
                            className="absolute inset-0 w-full h-full object-cover object-center will-change-transform transition-[transform,filter] duration-700 [transition-timing-function:cubic-bezier(0.22,1,0.36,1)] group-hover:scale-110 group-focus-within:scale-110 group-hover:brightness-105 group-hover:saturate-110"
                          />
                          {/* Resting scrim keeps the crane & CRANES logo vivid */}
                          <div
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-0 transition-opacity duration-500 group-hover:opacity-60"
                            style={{
                              background:
                                'linear-gradient(180deg, rgba(8,10,12,0.5) 0%, rgba(8,10,12,0.12) 38%, rgba(8,10,12,0.68) 72%, rgba(8,10,12,0.92) 100%)',
                            }}
                          />
                          {/* Hover scrim deepens bottom area so revealed summary & coordinates stay razor sharp */}
                          <div
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-500 [transition-timing-function:cubic-bezier(0.22,1,0.36,1)] group-hover:opacity-100 group-focus-within:opacity-100"
                            style={{
                              background:
                                'linear-gradient(180deg, rgba(8,10,12,0.52) 0%, rgba(8,10,12,0.14) 30%, rgba(8,10,12,0.8) 58%, rgba(8,10,12,0.96) 100%)',
                            }}
                          />
                        </>
                      )}

                      {/* Top index & sector bar */}
                      <div className="relative z-10 flex items-center justify-between gap-2 text-xs text-neutral-100 tabular-nums">
                        <div className="flex items-center gap-2 drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)]">
                          <span className="text-[#FDE047] font-bold transition-transform duration-300 group-hover:scale-105">
                            {String(idx + 1).padStart(2, '0')}
                          </span>
                          <span aria-hidden="true" className="text-white/60">·</span>
                          <span className="font-medium text-white/95 group-hover:text-white transition-colors duration-300">
                            {sectorTitleMap[project.sector]}
                          </span>
                        </div>
                      </div>

                      {/* Bottom content overlay: always shows title & location, smoothly reveals extra details on hover */}
                      <div className="relative z-10 mt-auto pt-24 transition-transform duration-500 [transition-timing-function:cubic-bezier(0.22,1,0.36,1)] md:translate-y-1 md:group-hover:translate-y-0 md:group-focus-within:translate-y-0">
                        <h2 className="text-base sm:text-lg font-bold text-white drop-shadow-[0_2px_8px_rgba(0,0,0,0.95)] leading-snug transition-colors duration-300 group-hover:text-[#FDE047]">
                          {title}
                        </h2>

                        {locationText && (
                          <p className="mt-1 text-xs font-medium text-[#FDE047] drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)]">
                            {locationText}
                          </p>
                        )}

                        {/* Expanding details drawer: always visible on small touch screens, smoothly revealed on hover/focus on md+ */}
                        <div className="grid grid-rows-[1fr] md:grid-rows-[0fr] md:group-hover:grid-rows-[1fr] md:group-focus-within:grid-rows-[1fr] transition-[grid-template-rows] duration-500 [transition-timing-function:cubic-bezier(0.22,1,0.36,1)]">
                          <div className="overflow-hidden">
                            <div className="pt-2.5 space-y-3 opacity-100 md:opacity-0 md:translate-y-2 md:group-hover:opacity-100 md:group-hover:translate-y-0 md:group-focus-within:opacity-100 md:group-focus-within:translate-y-0 transition-[opacity,transform] duration-500 [transition-timing-function:cubic-bezier(0.22,1,0.36,1)] delay-75">
                              {summary && (
                                <p className="text-xs text-neutral-100/95 leading-relaxed drop-shadow-[0_1px_6px_rgba(0,0,0,0.95)]">
                                  {summary}
                                </p>
                              )}

                              {project.galleryUrls && project.galleryUrls.length > 0 && (
                                <div className="grid grid-cols-4 gap-1.5">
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
                                      className="w-full h-11 object-cover border border-white/25 transition-transform duration-300 hover:scale-105"
                                    />
                                  ))}
                                </div>
                              )}

                              <div className="pt-2.5 border-t border-white/25 flex flex-wrap items-center justify-between gap-2 text-[11px] text-neutral-200 tabular-nums">
                                <div className="flex items-center gap-2">
                                  <span className="text-neutral-300">
                                    {t('projects.coordinatesLabel')}
                                  </span>
                                  <span dir="ltr" className="font-mono text-white/95">
                                    {project.coordinates.lat.toFixed(3)},{' '}
                                    {project.coordinates.lng.toFixed(3)}
                                  </span>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => handleViewOnMap(project.id)}
                                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#FDE047] hover:text-white transition-colors cursor-pointer whitespace-nowrap"
                                >
                                  <span>{t('projects.viewOnMap')}</span>
                                  <span aria-hidden="true" className="rtl:rotate-180">→</span>
                                </button>
                              </div>
                            </div>
                          </div>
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
                  focusedPinId={focusedPinId}
                />
              </motion.div>
            )}
          </AnimatePresence>
        </DarkPanel>
      </div>
    </LayoutShell>
  );
};
