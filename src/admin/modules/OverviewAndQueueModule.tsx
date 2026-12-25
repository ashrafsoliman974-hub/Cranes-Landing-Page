import React, { useMemo, useState } from 'react';
import {
  Check,
  Database,
  ExternalLink,
  Loader2,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { db } from '../../lib/firebase';
import { seedFirestoreDatabase } from '../../lib/seedContent';
import {
  markTranslationReviewed,
  saveMachineDraftTranslation,
  type ArticleItem,
  type BookingRecord,
  type FaqItem,
  type FleetCategoryMeta,
  type FleetItem,
  type GalleryItem,
  type MediaAssetItem,
  type ProjectItem,
  type ProjectSectorMeta,
  type PublicSiteSettings,
  type ServiceItem,
  type TestimonialItem,
  type TrilingualText,
} from '../../lib/types';
import type { SupportedLanguage } from '../../i18n';
import {
  logAdminAction,
  requestAiTranslation,
  saveAdminSiteSettings,
  saveArticle,
  saveFaq,
  saveFleetCategory,
  saveGalleryItem,
  saveProject,
  saveSector,
  saveService,
  saveTestimonial,
} from '../adminService';
import { SanitySyncWidget } from './SanitySyncWidget';

export interface OverviewAndQueueProps {
  settings: PublicSiteSettings;
  fleetCategories: FleetCategoryMeta[];
  fleet: FleetItem[];
  sectors: ProjectSectorMeta[];
  projects: ProjectItem[];
  services: ServiceItem[];
  gallery: GalleryItem[];
  articles: ArticleItem[];
  testimonials: TestimonialItem[];
  faqs: FaqItem[];
  bookings: BookingRecord[];
  mediaAssets: MediaAssetItem[];
  onRefreshAll: () => Promise<void>;
  onNavigateTab: (tab: string) => void;
  onSanityPendingChange?: (count: number) => void;
}

interface DraftQueueEntry {
  key: string;
  module: string;
  itemLabel: string;
  fieldLabel: string;
  text: TrilingualText;
  onSaveField: (updated: TrilingualText) => Promise<void>;
}

function hasAnyDraft(t?: TrilingualText): boolean {
  if (!t) return false;
  return (
    t.status?.ar !== 'reviewed' ||
    t.status?.en !== 'reviewed' ||
    t.status?.zh !== 'reviewed'
  );
}

export const OverviewAndQueueModule: React.FC<OverviewAndQueueProps> = ({
  settings,
  fleetCategories,
  fleet,
  sectors,
  projects,
  services,
  gallery,
  articles,
  testimonials,
  faqs,
  bookings,
  mediaAssets,
  onRefreshAll,
  onNavigateTab,
  onSanityPendingChange,
}) => {
  const { t } = useTranslation();
  const [seeding, setSeeding] = useState(false);
  const [seedResult, setSeedResult] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const draftQueue = useMemo<DraftQueueEntry[]>(() => {
    const items: DraftQueueEntry[] = [];

    fleetCategories.forEach((c) => {
      if (hasAnyDraft(c.title) || c.translationStatus === 'draft') {
        items.push({
          key: `fcat-${c.id}`,
          module: 'Fleet Categories',
          itemLabel: c.id,
          fieldLabel: 'title',
          text: c.title,
          onSaveField: async (next) => {
            const allRev = !hasAnyDraft(next);
            await saveFleetCategory(
              { ...c, title: next },
              allRev ? 'reviewed' : 'draft'
            );
          },
        });
      }
    });

    sectors.forEach((s) => {
      if (hasAnyDraft(s.title) || s.translationStatus === 'draft') {
        items.push({
          key: `sec-${s.id}`,
          module: 'Sectors',
          itemLabel: s.id,
          fieldLabel: 'title',
          text: s.title,
          onSaveField: async (next) => {
            await saveSector(
              { ...s, title: next },
              hasAnyDraft(next) ? 'draft' : 'reviewed'
            );
          },
        });
      }
    });

    projects.forEach((p) => {
      (['name', 'summary', 'location'] as const).forEach((field) => {
        const val = p[field];
        if (val && hasAnyDraft(val)) {
          items.push({
            key: `proj-${p.id}-${field}`,
            module: 'Projects',
            itemLabel: p.name.en || p.id,
            fieldLabel: field,
            text: val,
            onSaveField: async (next) => {
              const updated = { ...p, [field]: next };
              const stillDraft =
                hasAnyDraft(updated.name) || hasAnyDraft(updated.summary);
              await saveProject({
                ...updated,
                translationStatus: stillDraft ? 'draft' : 'reviewed',
              });
            },
          });
        }
      });
    });

    services.forEach((svc) => {
      (['title', 'description'] as const).forEach((field) => {
        if (hasAnyDraft(svc[field])) {
          items.push({
            key: `svc-${svc.id}-${field}`,
            module: 'Services',
            itemLabel: svc.title.en || svc.id,
            fieldLabel: field,
            text: svc[field],
            onSaveField: async (next) => {
              const updated = { ...svc, [field]: next };
              const stillDraft =
                hasAnyDraft(updated.title) || hasAnyDraft(updated.description);
              await saveService({
                ...updated,
                translationStatus: stillDraft ? 'draft' : 'reviewed',
              });
            },
          });
        }
      });
    });

    gallery.forEach((g) => {
      if (hasAnyDraft(g.alt) || g.translationStatus === 'draft') {
        items.push({
          key: `gal-${g.id}`,
          module: 'Gallery',
          itemLabel: g.id,
          fieldLabel: 'alt',
          text: g.alt,
          onSaveField: async (next) => {
            await saveGalleryItem({
              ...g,
              alt: next,
              translationStatus: hasAnyDraft(next) ? 'draft' : 'reviewed',
            });
          },
        });
      }
    });

    articles.forEach((a) => {
      (['title', 'category', 'excerpt', 'body', 'seoTitle', 'seoDescription'] as const).forEach(
        (field) => {
          const val = a[field];
          if (val && hasAnyDraft(val)) {
            items.push({
              key: `art-${a.slug}-${field}`,
              module: 'Articles',
              itemLabel: a.title.en || a.slug,
              fieldLabel: field,
              text: val,
              onSaveField: async (next) => {
                const updated = { ...a, [field]: next };
                const coreDraft =
                  hasAnyDraft(updated.title) ||
                  hasAnyDraft(updated.excerpt) ||
                  hasAnyDraft(updated.body);
                await saveArticle({
                  ...updated,
                  translationStatus: coreDraft ? 'draft' : 'reviewed',
                });
              },
            });
          }
        }
      );
    });

    testimonials.forEach((tm) => {
      (['role', 'quote'] as const).forEach((field) => {
        if (hasAnyDraft(tm[field])) {
          items.push({
            key: `tm-${tm.id}-${field}`,
            module: 'Testimonials',
            itemLabel: tm.author || tm.id,
            fieldLabel: field,
            text: tm[field],
            onSaveField: async (next) => {
              const updated = { ...tm, [field]: next };
              await saveTestimonial({
                ...updated,
                translationStatus:
                  hasAnyDraft(updated.role) || hasAnyDraft(updated.quote)
                    ? 'draft'
                    : 'reviewed',
              });
            },
          });
        }
      });
    });

    faqs.forEach((f) => {
      (['question', 'answer'] as const).forEach((field) => {
        if (hasAnyDraft(f[field])) {
          items.push({
            key: `faq-${f.id}-${field}`,
            module: 'FAQ',
            itemLabel: f.question.en.slice(0, 40) || f.id,
            fieldLabel: field,
            text: f[field],
            onSaveField: async (next) => {
              const updated = { ...f, [field]: next };
              await saveFaq({
                ...updated,
                translationStatus:
                  hasAnyDraft(updated.question) || hasAnyDraft(updated.answer)
                    ? 'draft'
                    : 'reviewed',
              });
            },
          });
        }
      });
    });

    settings.heroSlides.forEach((slide, idx) => {
      if (hasAnyDraft(slide.alt)) {
        items.push({
          key: `slide-${slide.id}`,
          module: 'Hero Slides',
          itemLabel: `Slide #${idx + 1}`,
          fieldLabel: 'alt',
          text: slide.alt,
          onSaveField: async (next) => {
            const nextSlides = settings.heroSlides.map((s) =>
              s.id === slide.id ? { ...s, alt: next } : s
            );
            await saveAdminSiteSettings(
              { ...settings, heroSlides: nextSlides },
              `Updated translation review on hero slide #${idx + 1}`
            );
          },
        });
      }
    });

    return items;
  }, [
    fleetCategories,
    sectors,
    projects,
    services,
    gallery,
    articles,
    testimonials,
    faqs,
    settings,
  ]);

  const handleSeed = async () => {
    setSeeding(true);
    setSeedResult(null);
    try {
      const res = await seedFirestoreDatabase(db, { overwrite: false });
      await logAdminAction({
        action: 'seed',
        module: 'system',
        targetId: 'all',
        summary: `Seeded missing collections (created ${res.created}, skipped ${res.skipped})`,
      });
      setSeedResult(
        t('admin.overview.seedDone', {
          created: res.created,
          skipped: res.skipped,
        })
      );
      await onRefreshAll();
    } catch (err) {
      setSeedResult(err instanceof Error ? err.message : 'Seed failed');
    } finally {
      setSeeding(false);
    }
  };

  const approveLanguage = async (
    entry: DraftQueueEntry,
    lang: SupportedLanguage
  ) => {
    setBusyKey(`${entry.key}-${lang}`);
    try {
      const updated = markTranslationReviewed(entry.text, lang);
      await entry.onSaveField(updated);
      await onRefreshAll();
    } finally {
      setBusyKey(null);
    }
  };

  const approveAllLanguages = async (entry: DraftQueueEntry) => {
    setBusyKey(`${entry.key}-all`);
    try {
      let updated = entry.text;
      (['ar', 'en', 'zh'] as SupportedLanguage[]).forEach((lang) => {
        updated = markTranslationReviewed(updated, lang);
      });
      await entry.onSaveField(updated);
      await onRefreshAll();
    } finally {
      setBusyKey(null);
    }
  };

  const aiFillDraft = async (entry: DraftQueueEntry) => {
    setBusyKey(`${entry.key}-ai`);
    try {
      const src: SupportedLanguage = entry.text.en?.trim()
        ? 'en'
        : entry.text.ar?.trim()
        ? 'ar'
        : 'zh';
      if (!entry.text[src]?.trim()) return;
      const res = await requestAiTranslation({
        textByLang: {
          ar: entry.text.ar,
          en: entry.text.en,
          zh: entry.text.zh,
        },
        sourceLang: src,
        context: `${entry.module} - ${entry.fieldLabel}`,
      });
      let updated = { ...entry.text };
      (['ar', 'en', 'zh'] as SupportedLanguage[]).forEach((lang) => {
        if (lang !== src && res[lang]) {
          updated = saveMachineDraftTranslation(updated, lang, res[lang]);
        }
      });
      await entry.onSaveField(updated);
      await onRefreshAll();
    } finally {
      setBusyKey(null);
    }
  };

  const newBookingsCount = bookings.filter((b) => b.status === 'new').length;
  const publishedArticlesCount = articles.filter((a) => a.published).length;

  return (
    <div className="space-y-8">
      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
        <button
          type="button"
          onClick={() => onNavigateTab('bookings')}
          className="text-start border border-[var(--line)]/50 bg-[var(--panel-dark)] p-4 hover:border-[var(--accent-gold)] transition-colors cursor-pointer"
        >
          <div className="text-[11px] text-neutral-400">
            {t('admin.overview.kpiBookings')}
          </div>
          <div className="text-2xl font-bold text-[var(--accent-gold)] tabular-nums mt-1">
            {newBookingsCount} / {bookings.length}
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('fleet')}
          className="text-start border border-[var(--line)]/50 bg-[var(--panel-dark)] p-4 hover:border-[var(--accent-gold)] transition-colors cursor-pointer"
        >
          <div className="text-[11px] text-neutral-400">
            {t('admin.overview.kpiFleet')}
          </div>
          <div className="text-2xl font-bold text-[var(--white)] tabular-nums mt-1">
            {fleet.length}
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('projects')}
          className="text-start border border-[var(--line)]/50 bg-[var(--panel-dark)] p-4 hover:border-[var(--accent-gold)] transition-colors cursor-pointer"
        >
          <div className="text-[11px] text-neutral-400">
            {t('admin.overview.kpiProjects')}
          </div>
          <div className="text-2xl font-bold text-[var(--white)] tabular-nums mt-1">
            {projects.length}
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('articles')}
          className="text-start border border-[var(--line)]/50 bg-[var(--panel-dark)] p-4 hover:border-[var(--accent-gold)] transition-colors cursor-pointer"
        >
          <div className="text-[11px] text-neutral-400">
            {t('admin.overview.kpiArticles')}
          </div>
          <div className="text-2xl font-bold text-[var(--white)] tabular-nums mt-1">
            {publishedArticlesCount} / {articles.length}
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('media')}
          className="text-start border border-[var(--line)]/50 bg-[var(--panel-dark)] p-4 hover:border-[var(--accent-gold)] transition-colors cursor-pointer"
        >
          <div className="text-[11px] text-neutral-400">
            {t('admin.overview.kpiMedia')}
          </div>
          <div className="text-2xl font-bold text-[var(--white)] tabular-nums mt-1">
            {mediaAssets.length + gallery.length}
          </div>
        </button>

        <div className="border border-[var(--line)]/50 bg-[var(--panel-dark)] p-4">
          <div className="text-[11px] text-neutral-400">
            {t('admin.overview.kpiDrafts')}
          </div>
          <div className="text-2xl font-bold text-amber-300 tabular-nums mt-1">
            {draftQueue.length}
          </div>
        </div>
      </div>

      {/* Real-Time Sanity Sync Status Widget */}
      <SanitySyncWidget
        onOpenMonitor={() => onNavigateTab('sanitySync')}
        onRefreshAll={onRefreshAll}
        onPendingCountChange={onSanityPendingChange}
      />

      {/* Sync / Seed Toolbar */}
      <div className="border border-[var(--line)]/50 bg-[var(--panel-dark)] p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-sm font-bold text-[var(--white)]">
            {t('admin.overview.syncTitle')}
          </h2>
          <p className="text-xs text-neutral-400">
            {t('admin.overview.syncDesc')}
          </p>
          {seedResult && (
            <p className="text-xs text-[var(--accent-gold)] pt-1">{seedResult}</p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={seeding}
            onClick={handleSeed}
            className="inline-flex items-center gap-2 px-4 py-2 border border-[var(--accent-gold)] text-xs text-[var(--accent-gold)] hover:bg-[var(--accent-gold)] hover:text-[var(--black)] disabled:opacity-50 cursor-pointer"
          >
            {seeding ? (
              <Loader2 size={14} className="animate-spin" />
            ) : (
              <Database size={14} />
            )}
            <span>{t('admin.overview.seedMissing')}</span>
          </button>

          <button
            type="button"
            onClick={() => void onRefreshAll()}
            className="inline-flex items-center gap-2 px-4 py-2 border border-[var(--line)] text-xs text-[var(--white)] hover:border-[var(--accent-gold)] cursor-pointer"
          >
            <RefreshCw size={14} />
            <span>{t('admin.common.refresh')}</span>
          </button>

          <a
            href="/ar"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-4 py-2 border border-[var(--line)] text-xs text-neutral-300 hover:text-[var(--accent-gold)]"
          >
            <span>{t('admin.overview.openPublicSite')}</span>
            <ExternalLink size={13} />
          </a>
        </div>
      </div>

      {/* Translation Review Queue */}
      <div className="border border-[var(--line)]/50 bg-[var(--panel-dark)] p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--line)]/40 pb-3">
          <div>
            <h2 className="text-base font-bold text-[var(--white)]">
              {t('admin.translations.queueTitle')} ({draftQueue.length})
            </h2>
            <p className="text-xs text-neutral-400 mt-0.5">
              {t('admin.translations.queueSubtitle')}
            </p>
          </div>
        </div>

        {draftQueue.length === 0 ? (
          <div className="py-8 text-center text-xs text-emerald-300 border border-emerald-500/30 bg-emerald-950/20">
            {t('admin.translations.queueEmpty')}
          </div>
        ) : (
          <div className="space-y-4">
            {draftQueue.map((entry) => (
              <div
                key={entry.key}
                className="border border-[var(--line)]/40 bg-[var(--black)]/50 p-4 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="text-xs">
                    <span className="text-[var(--accent-gold)] font-semibold">
                      {entry.module}
                    </span>{' '}
                    · <span className="text-[var(--white)]">{entry.itemLabel}</span>{' '}
                    · <span className="text-neutral-400">{entry.fieldLabel}</span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={busyKey === `${entry.key}-ai`}
                      onClick={() => void aiFillDraft(entry)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 border border-[var(--accent-gold)]/70 text-[11px] text-[var(--accent-gold)] hover:bg-[var(--accent-gold)] hover:text-[var(--black)] cursor-pointer"
                    >
                      <Sparkles size={11} />
                      <span>{t('admin.translations.translateAi')}</span>
                    </button>

                    <button
                      type="button"
                      disabled={busyKey === `${entry.key}-all`}
                      onClick={() => void approveAllLanguages(entry)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 border border-emerald-500/70 text-[11px] text-emerald-300 hover:bg-emerald-500 hover:text-[var(--black)] cursor-pointer"
                    >
                      <Check size={11} />
                      <span>{t('admin.translations.approveAll')}</span>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                  {(['ar', 'en', 'zh'] as SupportedLanguage[]).map((lang) => {
                    const isRev = entry.text.status?.[lang] === 'reviewed';
                    return (
                      <div
                        key={lang}
                        className="border border-[var(--line)]/30 p-3 space-y-2 bg-[var(--panel-dark)]/70"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] uppercase text-neutral-400">
                            {lang}
                          </span>
                          {isRev ? (
                            <span className="text-[10px] text-emerald-300">
                              ✓ {t('admin.translations.reviewed')}
                            </span>
                          ) : (
                            <button
                              type="button"
                              disabled={busyKey === `${entry.key}-${lang}`}
                              onClick={() => void approveLanguage(entry, lang)}
                              className="px-2 py-0.5 text-[10px] border border-amber-500/60 bg-amber-950/40 text-amber-300 hover:border-emerald-400 hover:text-emerald-300 cursor-pointer"
                            >
                              {t('admin.translations.markReviewed')}
                            </button>
                          )}
                        </div>
                        <p
                          dir={lang === 'ar' ? 'rtl' : 'ltr'}
                          className="text-neutral-200 line-clamp-3 leading-relaxed"
                        >
                          {entry.text[lang] || '—'}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
