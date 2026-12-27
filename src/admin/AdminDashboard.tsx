import React, { useCallback, useEffect, useState } from 'react';
import {
  Clock,
  Eye,
  FileText,
  FolderKanban,
  HardDrive,
  History,
  Image as ImageIcon,
  Inbox,
  LayoutDashboard,
  Loader2,
  LogOut,
  Menu,
  Sliders,
  Truck,
  UserPlus,
  Webhook,
  X,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { BrandLogo } from '../components/BrandLogo';
import { RichTextView } from '../components/RichTextView';
import { resolvePublicText, type AdminUserRecord, type ArticleItem, type AuditLogItem, type BookingRecord, type CareerApplicationRecord, type FaqItem, type FleetCategoryMeta, type FleetItem, type GalleryItem, type MediaAssetItem, type ProjectItem, type ProjectSectorMeta, type PublicSiteSettings, type ServiceItem, type TestimonialItem } from '../lib/types';
import { getDefaultSiteSettings } from '../lib/dataService';
import { invalidatePublicDataCache } from '../lib/usePublicData';
import type { AdminContextValue } from './AdminGuard';
import {
  fetchAdminSiteSettings,
  fetchAdminUsers,
  fetchAllArticles,
  fetchAllBookings,
  fetchAllCareerApplications,
  fetchAllFaqs,
  fetchAllFleet,
  fetchAllFleetCategories,
  fetchAllGallery,
  fetchAllMediaAssets,
  fetchAllProjects,
  fetchAllSectors,
  fetchAllServices,
  fetchAllTestimonials,
  fetchAuditLogs,
} from './adminService';
import { ArticlesModule } from './modules/ArticlesModule';
import { AuditAndUsersModule } from './modules/AuditAndUsersModule';
import { BookingsInboxModule } from './modules/BookingsInboxModule';
import { CareersApplicationsModule } from './modules/CareersApplicationsModule';
import { ContentSectionsModule } from './modules/ContentSectionsModule';
import { FleetModule } from './modules/FleetModule';
import { MediaAndGalleryModule } from './modules/MediaAndGalleryModule';
import { OverviewAndQueueModule } from './modules/OverviewAndQueueModule';
import { ProjectsModule } from './modules/ProjectsModule';
import { GoogleDriveModule } from './modules/GoogleDriveModule';
import { SanitySyncModule } from './modules/SanitySyncModule';

type AdminTab =
  | 'overview'
  | 'bookings'
  | 'careerApps'
  | 'fleet'
  | 'projects'
  | 'media'
  | 'googleDrive'
  | 'articles'
  | 'content'
  | 'sanitySync'
  | 'audit';

export const AdminDashboard: React.FC<{ ctx: AdminContextValue }> = ({ ctx }) => {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewLang, setPreviewLang] = useState<'ar' | 'en' | 'zh'>('ar');

  const [settings, setSettings] = useState<PublicSiteSettings>(() =>
    getDefaultSiteSettings()
  );
  const [fleetCategories, setFleetCategories] = useState<FleetCategoryMeta[]>([]);
  const [fleet, setFleet] = useState<FleetItem[]>([]);
  const [sectors, setSectors] = useState<ProjectSectorMeta[]>([]);
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [gallery, setGallery] = useState<GalleryItem[]>([]);
  const [articles, setArticles] = useState<ArticleItem[]>([]);
  const [testimonials, setTestimonials] = useState<TestimonialItem[]>([]);
  const [faqs, setFaqs] = useState<FaqItem[]>([]);
  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [careerApps, setCareerApps] = useState<CareerApplicationRecord[]>([]);
  const [mediaAssets, setMediaAssets] = useState<MediaAssetItem[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([]);
  const [adminUsers, setAdminUsers] = useState<AdminUserRecord[]>([]);
  const [sanityPendingCount, setSanityPendingCount] = useState<number>(0);

  const loadAll = useCallback(async () => {
    setLoadError(null);
    try {
      invalidatePublicDataCache();
      const [
        nextSettings,
        nextCats,
        nextFleet,
        nextSectors,
        nextProjects,
        nextServices,
        nextGallery,
        nextArticles,
        nextTestimonials,
        nextFaqs,
        nextBookings,
        nextCareerApps,
        nextMedia,
        nextLogs,
        nextAdmins,
      ] = await Promise.all([
        fetchAdminSiteSettings(),
        fetchAllFleetCategories(),
        fetchAllFleet(),
        fetchAllSectors(),
        fetchAllProjects(),
        fetchAllServices(),
        fetchAllGallery(),
        fetchAllArticles(),
        fetchAllTestimonials(),
        fetchAllFaqs(),
        fetchAllBookings(),
        fetchAllCareerApplications().catch(() => [] as CareerApplicationRecord[]),
        fetchAllMediaAssets(),
        fetchAuditLogs(),
        fetchAdminUsers(),
      ]);

      setSettings(nextSettings);
      setFleetCategories(nextCats);
      setFleet(nextFleet);
      setSectors(nextSectors);
      setProjects(nextProjects);
      setServices(nextServices);
      setGallery(nextGallery);
      setArticles(nextArticles);
      setTestimonials(nextTestimonials);
      setFaqs(nextFaqs);
      setBookings(nextBookings);
      setCareerApps(nextCareerApps);
      setMediaAssets(nextMedia);
      setAuditLogs(nextLogs);
      setAdminUsers(nextAdmins);
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : t('errors.unexpected')
      );
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleMediaAdded = (asset: MediaAssetItem) => {
    setMediaAssets((prev) => [asset, ...prev.filter((a) => a.id !== asset.id)]);
  };

  const navItems: { id: AdminTab; label: string; icon: React.ReactNode; badge?: number }[] = [
    {
      id: 'overview',
      label: t('admin.nav.overview'),
      icon: <LayoutDashboard size={15} />,
    },
    {
      id: 'bookings',
      label: t('admin.nav.bookings'),
      icon: <Inbox size={15} />,
      badge: bookings.filter((b) => b.status === 'new').length || undefined,
    },
    {
      id: 'careerApps',
      label: t('admin.nav.careerApps'),
      icon: <UserPlus size={15} />,
      badge: careerApps.filter((a) => a.status === 'new').length || undefined,
    },
    {
      id: 'fleet',
      label: t('admin.nav.fleet'),
      icon: <Truck size={15} />,
    },
    {
      id: 'projects',
      label: t('admin.nav.projects'),
      icon: <FolderKanban size={15} />,
    },
    {
      id: 'media',
      label: t('admin.nav.media'),
      icon: <ImageIcon size={15} />,
    },
    {
      id: 'googleDrive',
      label: t('admin.nav.googleDrive'),
      icon: <HardDrive size={15} />,
    },
    {
      id: 'articles',
      label: t('admin.nav.articles'),
      icon: <FileText size={15} />,
    },
    {
      id: 'content',
      label: t('admin.nav.content'),
      icon: <Sliders size={15} />,
    },
    {
      id: 'sanitySync',
      label: t('admin.nav.sanitySync'),
      icon: <Webhook size={15} />,
      badge: sanityPendingCount || undefined,
    },
    {
      id: 'audit',
      label: t('admin.nav.audit'),
      icon: <History size={15} />,
    },
  ];

  const idleMins = Math.floor(ctx.idleRemainingSec / 60);
  const idleSecs = ctx.idleRemainingSec % 60;

  return (
    <div
      dir={ctx.adminLang === 'ar' ? 'rtl' : 'ltr'}
      className="min-h-screen bg-[var(--black)] text-[var(--white)] flex flex-col"
    >
      {/* Top Admin Bar */}
      <header className="sticky top-0 z-40 h-16 bg-[var(--panel-dark)] border-b border-[var(--line)]/50 px-4 lg:px-6 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileNavOpen((v) => !v)}
            className="lg:hidden p-2 border border-[var(--line)]/50 text-[var(--white)] cursor-pointer"
            aria-label={t('nav.openMenu')}
          >
            <Menu size={16} />
          </button>
          <BrandLogo className="h-11" />
          <span className="hidden sm:inline text-xs text-[var(--accent-gold)] border-s border-[var(--line)]/50 ps-3">
            {t('admin.title')}
          </span>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 text-xs">
          <span
            dir="ltr"
            className="hidden md:inline-flex items-center gap-1.5 text-[11px] text-neutral-400 tabular-nums border border-[var(--line)]/40 px-2.5 py-1"
            title={t('admin.auth.sessionTimer')}
          >
            <Clock size={12} className="text-[var(--accent-gold)]" />
            <span>
              {String(idleMins).padStart(2, '0')}:
              {String(idleSecs).padStart(2, '0')}
            </span>
          </span>

          <button
            type="button"
            onClick={() => setPreviewOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[var(--line)] text-xs text-[var(--white)] hover:border-[var(--accent-gold)] hover:text-[var(--accent-gold)] cursor-pointer"
          >
            <Eye size={13} />
            <span className="hidden sm:inline">{t('admin.livePreviewBtn')}</span>
          </button>

          <div className="flex items-center border border-[var(--line)]/50">
            <button
              type="button"
              onClick={() => ctx.setAdminLang('ar')}
              className={`px-2 py-1 text-[11px] cursor-pointer ${
                ctx.adminLang === 'ar'
                  ? 'bg-[var(--accent-gold)] text-[var(--black)] font-bold'
                  : 'text-neutral-300'
              }`}
            >
              AR
            </button>
            <button
              type="button"
              onClick={() => ctx.setAdminLang('en')}
              className={`px-2 py-1 text-[11px] cursor-pointer ${
                ctx.adminLang === 'en'
                  ? 'bg-[var(--accent-gold)] text-[var(--black)] font-bold'
                  : 'text-neutral-300'
              }`}
            >
              EN
            </button>
          </div>

          <span className="hidden xl:inline text-[11px] text-neutral-400" dir="ltr">
            {ctx.user.email}
          </span>

          <button
            type="button"
            onClick={() => void ctx.onSignOut()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[var(--line)]/60 text-neutral-200 hover:border-red-400 hover:text-red-300 cursor-pointer"
          >
            <LogOut size={13} />
            <span className="hidden sm:inline">{t('admin.auth.signOut')}</span>
          </button>
        </div>
      </header>

      <div className="flex-1 flex relative">
        {/* Sidebar */}
        <aside
          className={`${
            mobileNavOpen ? 'fixed inset-y-16 start-0 z-30 block' : 'hidden'
          } lg:block w-64 shrink-0 bg-[var(--panel-dark)] border-e border-[var(--line)]/40 p-4 space-y-1`}
        >
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  setMobileNavOpen(false);
                }}
                className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 text-xs border-s-2 transition-colors cursor-pointer ${
                  active
                    ? 'border-[var(--accent-gold)] bg-black/50 text-[var(--accent-gold)] font-semibold'
                    : 'border-transparent text-neutral-300 hover:bg-black/30 hover:text-[var(--white)]'
                }`}
              >
                <span className="inline-flex items-center gap-2.5">
                  {item.icon}
                  <span>{item.label}</span>
                </span>
                {item.badge && (
                  <span className="px-1.5 py-0.5 text-[10px] bg-[var(--accent-gold)] text-[var(--black)] font-bold tabular-nums">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </aside>

        {/* Main Content Workspace */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 min-w-0">
          {loadError && (
            <div className="mb-6 border border-red-500/50 bg-red-950/30 p-4 text-xs text-red-200">
              {loadError}
            </div>
          )}

          {loading ? (
            <div className="h-64 flex items-center justify-center gap-2 text-xs text-neutral-400">
              <Loader2 size={16} className="animate-spin text-[var(--accent-gold)]" />
              <span>{t('admin.common.loadingData')}</span>
            </div>
          ) : (
            <>
              {activeTab === 'overview' && (
                <OverviewAndQueueModule
                  settings={settings}
                  fleetCategories={fleetCategories}
                  fleet={fleet}
                  sectors={sectors}
                  projects={projects}
                  services={services}
                  gallery={gallery}
                  articles={articles}
                  testimonials={testimonials}
                  faqs={faqs}
                  bookings={bookings}
                  mediaAssets={mediaAssets}
                  onRefreshAll={loadAll}
                  onNavigateTab={(tabName) => setActiveTab(tabName as AdminTab)}
                  onSanityPendingChange={setSanityPendingCount}
                />
              )}

              {activeTab === 'bookings' && (
                <BookingsInboxModule bookings={bookings} onRefresh={loadAll} />
              )}

              {activeTab === 'careerApps' && (
                <CareersApplicationsModule
                  applications={careerApps}
                  onRefresh={loadAll}
                />
              )}

              {activeTab === 'fleet' && (
                <FleetModule
                  categories={fleetCategories}
                  items={fleet}
                  mediaAssets={mediaAssets}
                  onMediaAssetAdded={handleMediaAdded}
                  onRefresh={loadAll}
                />
              )}

              {activeTab === 'projects' && (
                <ProjectsModule
                  sectors={sectors}
                  projects={projects}
                  mediaAssets={mediaAssets}
                  onMediaAssetAdded={handleMediaAdded}
                  onRefresh={loadAll}
                />
              )}

              {activeTab === 'media' && (
                <MediaAndGalleryModule
                  gallery={gallery}
                  mediaAssets={mediaAssets}
                  settings={settings}
                  fleet={fleet}
                  projects={projects}
                  articles={articles}
                  onMediaAssetAdded={handleMediaAdded}
                  onRefresh={loadAll}
                />
              )}

              {activeTab === 'googleDrive' && (
                <GoogleDriveModule adminEmail={ctx.user.email} />
              )}

              {activeTab === 'articles' && (
                <ArticlesModule
                  articles={articles}
                  mediaAssets={mediaAssets}
                  onMediaAssetAdded={handleMediaAdded}
                  onRefresh={loadAll}
                />
              )}

              {activeTab === 'content' && (
                <ContentSectionsModule
                  settings={settings}
                  services={services}
                  testimonials={testimonials}
                  faqs={faqs}
                  mediaAssets={mediaAssets}
                  onMediaAssetAdded={handleMediaAdded}
                  onRefresh={loadAll}
                />
              )}

              {activeTab === 'sanitySync' && (
                <SanitySyncModule
                  onRefreshAll={loadAll}
                  onPendingCountChange={setSanityPendingCount}
                />
              )}

              {activeTab === 'audit' && (
                <AuditAndUsersModule
                  auditLogs={auditLogs}
                  adminUsers={adminUsers}
                  currentUserUid={ctx.user.uid}
                  onRefresh={loadAll}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* Live Preview Drawer (Drafts Included Before Publishing) */}
      {previewOpen && (
        <div
          className="fixed inset-0 z-[120] bg-black/85 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-5xl max-h-[90vh] overflow-y-auto bg-[var(--panel-dark)] border border-[var(--line)] p-6 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--line)]/40 pb-3">
              <div>
                <h3 className="text-sm font-bold text-[var(--white)]">
                  {t('admin.livePreviewTitle')}
                </h3>
                <p className="text-[11px] text-amber-300">
                  {t('admin.livePreviewHint')}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {(['ar', 'en', 'zh'] as const).map((lang) => (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => setPreviewLang(lang)}
                    className={`px-2.5 py-1 text-xs border cursor-pointer ${
                      previewLang === lang
                        ? 'border-[var(--accent-gold)] text-[var(--accent-gold)]'
                        : 'border-[var(--line)]/50 text-neutral-300'
                    }`}
                  >
                    {lang.toUpperCase()}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setPreviewOpen(false)}
                  className="ms-2 p-1 text-neutral-400 hover:text-[var(--white)] cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            <div
              dir={previewLang === 'ar' ? 'rtl' : 'ltr'}
              className="space-y-8 bg-[var(--black)] border border-[var(--line)]/40 p-6"
            >
              {/* Hero Preview */}
              <div className="space-y-2 border-b border-[var(--line)]/30 pb-4">
                <div className="text-xs text-[var(--accent-gold)]">
                  {t('admin.content.heroSlides')}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {settings.heroSlides.map((s) => (
                    <div key={s.id} className="space-y-1">
                      <img
                        src={s.imageUrl}
                        alt={s.alt[previewLang]}
                        className="w-full h-24 object-cover border border-[var(--line)]/40"
                      />
                      <div className="text-[11px] text-neutral-300">
                        {resolvePublicText(s.alt, previewLang, true) || '—'}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Fleet & Projects Draft Preview */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <div className="text-xs text-[var(--accent-gold)]">
                    {t('admin.nav.fleet')} ({fleet.length})
                  </div>
                  {fleet.slice(0, 5).map((item) => (
                    <div
                      key={item.id}
                      className="flex justify-between text-xs border-b border-[var(--line)]/20 py-1.5"
                    >
                      <span>
                        {item.brand} {item.model} ({item.capacity})
                      </span>
                      <span
                        className={
                          item.translationStatus === 'reviewed'
                            ? 'text-emerald-300'
                            : 'text-amber-300'
                        }
                      >
                        {item.translationStatus}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="space-y-2">
                  <div className="text-xs text-[var(--accent-gold)]">
                    {t('admin.nav.projects')} ({projects.length})
                  </div>
                  {projects.slice(0, 5).map((proj) => (
                    <div
                      key={proj.id}
                      className="flex justify-between gap-2 text-xs border-b border-[var(--line)]/20 py-1.5"
                    >
                      <span>{resolvePublicText(proj.name, previewLang, true)}</span>
                      <span
                        className={
                          proj.translationStatus === 'reviewed'
                            ? 'text-emerald-300'
                            : 'text-amber-300'
                        }
                      >
                        {proj.translationStatus}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Articles Draft Preview */}
              <div className="space-y-3">
                <div className="text-xs text-[var(--accent-gold)]">
                  {t('admin.nav.articles')} ({articles.length})
                </div>
                {articles.slice(0, 3).map((art) => (
                  <div
                    key={art.slug}
                    className="border border-[var(--line)]/30 p-4 space-y-2"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-[var(--white)]">
                        {resolvePublicText(art.title, previewLang, true)}
                      </span>
                      <span className="text-[var(--accent-gold)]">
                        {art.published
                          ? t('admin.common.published')
                          : t('admin.common.draft')}
                      </span>
                    </div>
                    <RichTextView
                      content={
                        resolvePublicText(art.excerpt, previewLang, true) ||
                        resolvePublicText(art.body, previewLang, true).slice(0, 260)
                      }
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
