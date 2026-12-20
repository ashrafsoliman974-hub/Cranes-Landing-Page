import React, { useEffect, useState } from 'react';
import { Image as ImageIcon, Loader2, Plus, Save, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { MAIN_NAV_ITEMS } from '../../data/navigation';
import type {
  CareerRoleItem,
  FaqItem,
  MediaAssetItem,
  MenuNavConfigItem,
  PageKey,
  PublicSiteSettings,
  ServiceItem,
  TestimonialItem,
  TrilingualText,
} from '../../lib/types';
import {
  deleteFaq,
  deleteService,
  deleteTestimonial,
  saveAdminSiteSettings,
  saveFaq,
  saveService,
  saveTestimonial,
} from '../adminService';
import { MediaPickerModal } from '../components/MediaPickerModal';
import { TrilingualField } from '../components/TrilingualField';

interface ContentSectionsModuleProps {
  settings: PublicSiteSettings;
  services: ServiceItem[];
  testimonials: TestimonialItem[];
  faqs: FaqItem[];
  mediaAssets: MediaAssetItem[];
  onMediaAssetAdded: (asset: MediaAssetItem) => void;
  onRefresh: () => Promise<void>;
}

type SectionTab =
  | 'hero'
  | 'services'
  | 'sheq'
  | 'testimonials'
  | 'faqs'
  | 'careers'
  | 'contact'
  | 'menu'
  | 'seo';

const PAGE_KEYS: PageKey[] = [
  'home',
  'about',
  'fleet',
  'services',
  'projects',
  'sheq',
  'media',
  'blog',
  'careers',
  'contact',
];

const emptyTri = (enFallback = ''): TrilingualText => ({
  ar: '',
  en: enFallback,
  zh: '',
  status: { ar: 'draft', en: enFallback ? 'reviewed' : 'draft', zh: 'draft' },
});

export const ContentSectionsModule: React.FC<ContentSectionsModuleProps> = ({
  settings,
  services,
  testimonials,
  faqs,
  mediaAssets,
  onMediaAssetAdded,
  onRefresh,
}) => {
  const { t } = useTranslation();
  const [tab, setTab] = useState<SectionTab>('hero');
  const [draftSettings, setDraftSettings] =
    useState<PublicSiteSettings>(settings);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const [editingSvc, setEditingSvc] = useState<ServiceItem | null>(null);
  const [editingTm, setEditingTm] = useState<TestimonialItem | null>(null);
  const [editingFaq, setEditingFaq] = useState<FaqItem | null>(null);
  const [pickerCb, setPickerCb] = useState<((url: string) => void) | null>(
    null
  );

  useEffect(() => {
    setDraftSettings(settings);
  }, [settings]);

  const saveSettingsSection = async (summary: string) => {
    setSaving(true);
    setMsg(null);
    try {
      await saveAdminSiteSettings(draftSettings, summary);
      setMsg(t('admin.common.savedSuccess'));
      await onRefresh();
    } finally {
      setSaving(false);
    }
  };

  const tabsList: { id: SectionTab; label: string }[] = [
    { id: 'hero', label: t('admin.content.heroBgTab') },
    { id: 'services', label: t('admin.content.servicesTab') },
    { id: 'sheq', label: t('admin.content.sheqStatsTab') },
    { id: 'testimonials', label: t('admin.content.testimonialsTab') },
    { id: 'faqs', label: t('admin.content.faqTab') },
    { id: 'careers', label: t('admin.content.careersTab') },
    { id: 'contact', label: t('admin.content.contactTab') },
    { id: 'menu', label: t('admin.content.menuTab') },
    { id: 'seo', label: t('admin.content.seoTab') },
  ];

  const ensureMenuItems = (): MenuNavConfigItem[] => {
    if (draftSettings.menuItems && draftSettings.menuItems.length > 0) {
      return draftSettings.menuItems;
    }
    return MAIN_NAV_ITEMS.map((m, idx) => ({
      id: m.id,
      path: m.path,
      labelKey: m.labelKey,
      label: emptyTri(t(m.labelKey)),
      visible: true,
      order: idx + 1,
      children: m.children?.map((sub) => ({
        id: sub.id,
        path: sub.path,
        labelKey: sub.labelKey,
      })),
    }));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2 border-b border-[var(--line)]/40 pb-4">
        {tabsList.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => {
              setTab(item.id);
              setMsg(null);
            }}
            className={`px-3.5 py-2 text-xs border cursor-pointer transition-colors ${
              tab === item.id
                ? 'border-[var(--accent-gold)] bg-[var(--accent-gold)]/15 text-[var(--accent-gold)]'
                : 'border-[var(--line)]/50 text-neutral-300 hover:text-[var(--white)]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {msg && (
        <div className="text-xs text-emerald-300 border border-emerald-500/40 bg-emerald-950/30 px-4 py-2.5">
          {msg}
        </div>
      )}

      {/* 1. HERO SLIDES & PAGE BACKGROUNDS */}
      {tab === 'hero' && (
        <div className="space-y-6">
          <div className="border border-[var(--line)]/50 bg-[var(--panel-dark)] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[var(--white)]">
                {t('admin.content.heroSlides')}
              </h3>
              <button
                type="button"
                onClick={() =>
                  setDraftSettings({
                    ...draftSettings,
                    heroSlides: [
                      ...draftSettings.heroSlides,
                      {
                        id: `hero-${Date.now()}`,
                        imageUrl: draftSettings.heroBackground,
                        alt: emptyTri(),
                      },
                    ],
                  })
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[var(--accent-gold)] text-xs text-[var(--accent-gold)] cursor-pointer"
              >
                <Plus size={13} />
                <span>{t('admin.content.addSlide')}</span>
              </button>
            </div>

            {draftSettings.heroSlides.map((slide, idx) => (
              <div
                key={slide.id}
                className="border border-[var(--line)]/40 p-4 space-y-4 bg-[var(--black)]/40"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <img
                      src={slide.imageUrl}
                      alt={`Slide ${idx + 1}`}
                      className="w-24 h-14 object-cover border border-[var(--line)]/40"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setPickerCb(() => (url: string) => {
                          setDraftSettings((prev) => ({
                            ...prev,
                            heroSlides: prev.heroSlides.map((s) =>
                              s.id === slide.id ? { ...s, imageUrl: url } : s
                            ),
                          }));
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[var(--line)] text-xs text-[var(--white)] cursor-pointer"
                    >
                      <ImageIcon size={13} />
                      <span>{t('admin.media.chooseImage')}</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    disabled={draftSettings.heroSlides.length <= 1}
                    onClick={() =>
                      setDraftSettings({
                        ...draftSettings,
                        heroSlides: draftSettings.heroSlides.filter(
                          (s) => s.id !== slide.id
                        ),
                      })
                    }
                    className="p-1.5 border border-red-500/40 text-red-400 disabled:opacity-30 cursor-pointer"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>

                <TrilingualField
                  label={`Slide #${idx + 1} Alt Text`}
                  value={slide.alt}
                  onChange={(alt) =>
                    setDraftSettings({
                      ...draftSettings,
                      heroSlides: draftSettings.heroSlides.map((s) =>
                        s.id === slide.id ? { ...s, alt } : s
                      ),
                    })
                  }
                />
              </div>
            ))}
          </div>

          <div className="border border-[var(--line)]/50 bg-[var(--panel-dark)] p-6 space-y-4">
            <h3 className="text-sm font-bold text-[var(--white)]">
              {t('admin.content.pageBackgrounds')}
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {PAGE_KEYS.map((pk) => {
                const bg =
                  draftSettings.pageBackgrounds?.[pk] ||
                  draftSettings.heroBackground;
                return (
                  <div
                    key={pk}
                    className="border border-[var(--line)]/40 p-3 flex items-center justify-between gap-3 bg-[var(--black)]/40"
                  >
                    <div className="flex items-center gap-3">
                      <img
                        src={bg}
                        alt={pk}
                        className="w-16 h-12 object-cover border border-[var(--line)]/40"
                      />
                      <span className="text-xs font-semibold uppercase text-[var(--white)]">
                        {pk}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setPickerCb(() => (url: string) => {
                          setDraftSettings((prev) => ({
                            ...prev,
                            ...(pk === 'home' ? { heroBackground: url } : {}),
                            pageBackgrounds: {
                              ...(prev.pageBackgrounds ?? {}),
                              [pk]: url,
                            },
                          }));
                        })
                      }
                      className="px-2.5 py-1.5 border border-[var(--line)] text-[11px] text-[var(--white)] hover:border-[var(--accent-gold)] cursor-pointer"
                    >
                      {t('admin.media.chooseImage')}
                    </button>
                  </div>
                );
              })}
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                disabled={saving}
                onClick={() =>
                  void saveSettingsSection('Updated hero slides & page backgrounds')
                }
                className="inline-flex items-center gap-2 px-5 py-2 border border-[var(--accent-gold)] bg-[var(--accent-gold)] text-[var(--black)] text-xs font-bold cursor-pointer"
              >
                {saving ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <Save size={14} />
                )}
                <span>{t('admin.common.save')}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 2. SERVICES */}
      {tab === 'services' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() =>
                setEditingSvc({
                  id: `svc-${Date.now()}`,
                  title: emptyTri(),
                  description: emptyTri(),
                  order: services.length + 1,
                  translationStatus: 'draft',
                })
              }
              className="inline-flex items-center gap-2 px-4 py-2 border border-[var(--accent-gold)] bg-[var(--accent-gold)] text-[var(--black)] text-xs font-bold cursor-pointer"
            >
              <Plus size={14} />
              <span>{t('admin.content.addService')}</span>
            </button>
          </div>

          {editingSvc && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setSaving(true);
                await saveService(
                  editingSvc,
                  !services.some((s) => s.id === editingSvc.id)
                );
                setEditingSvc(null);
                setSaving(false);
                setMsg(t('admin.common.savedSuccess'));
                await onRefresh();
              }}
              className="border border-[var(--accent-gold)]/60 bg-[var(--panel-dark)] p-6 space-y-4"
            >
              <TrilingualField
                label={t('admin.content.serviceTitle')}
                value={editingSvc.title}
                onChange={(title) => setEditingSvc({ ...editingSvc, title })}
              />
              <TrilingualField
                label={t('admin.content.serviceDescription')}
                multiline
                rows={3}
                value={editingSvc.description}
                onChange={(description) =>
                  setEditingSvc({ ...editingSvc, description })
                }
              />
              <div className="flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() =>
                    setEditingSvc({
                      ...editingSvc,
                      translationStatus:
                        editingSvc.translationStatus === 'reviewed'
                          ? 'draft'
                          : 'reviewed',
                    })
                  }
                  className={`px-3 py-1.5 border text-xs cursor-pointer ${
                    editingSvc.translationStatus === 'reviewed'
                      ? 'border-emerald-500/60 text-emerald-300'
                      : 'border-amber-500/60 text-amber-300'
                  }`}
                >
                  {editingSvc.translationStatus === 'reviewed'
                    ? t('admin.common.published')
                    : t('admin.common.draft')}
                </button>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingSvc(null)}
                    className="px-4 py-2 border border-[var(--line)] text-xs text-neutral-300 cursor-pointer"
                  >
                    {t('admin.common.cancel')}
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 border border-[var(--accent-gold)] bg-[var(--accent-gold)] text-[var(--black)] text-xs font-bold cursor-pointer"
                  >
                    {t('admin.common.save')}
                  </button>
                </div>
              </div>
            </form>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {services.map((svc) => (
              <div
                key={svc.id}
                className="border border-[var(--line)]/50 bg-[var(--panel-dark)] p-4 flex flex-col justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex justify-between text-[10px]">
                    <span className="text-[var(--accent-gold)]">{svc.id}</span>
                    <span
                      className={
                        svc.translationStatus === 'reviewed'
                          ? 'text-emerald-300'
                          : 'text-amber-300'
                      }
                    >
                      {svc.translationStatus === 'reviewed'
                        ? t('admin.common.published')
                        : t('admin.common.draft')}
                    </span>
                  </div>
                  <h4 className="text-sm font-bold text-[var(--white)]">
                    {svc.title.en || svc.title.ar}
                  </h4>
                  <p className="text-xs text-neutral-400 line-clamp-2">
                    {svc.description.en || svc.description.ar}
                  </p>
                </div>
                <div className="flex justify-end gap-2 pt-2 border-t border-[var(--line)]/30">
                  <button
                    type="button"
                    onClick={() => setEditingSvc({ ...svc })}
                    className="px-3 py-1 border border-[var(--line)] text-xs text-[var(--white)] cursor-pointer"
                  >
                    {t('admin.common.edit')}
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await deleteService(svc.id, svc.title.en || svc.id);
                      await onRefresh();
                    }}
                    className="p-1.5 border border-red-500/40 text-red-400 cursor-pointer"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 3. STATS, BRANDS, SHEQ & CERTIFICATIONS */}
      {tab === 'sheq' && (
        <div className="border border-[var(--line)]/50 bg-[var(--panel-dark)] p-6 space-y-6">
          <h3 className="text-sm font-bold text-[var(--white)]">
            {t('admin.content.statsTitle')}
          </h3>
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3 text-xs">
            {(
              [
                ['cranes', 'Cranes (100+)'],
                ['projects', 'Projects (250+)'],
                ['maxCapacity', 'Max Capacity (800T)'],
                ['years', 'Years (35+)'],
                ['availability', 'Support (24/7)'],
              ] as const
            ).map(([k, lbl]) => (
              <label key={k} className="space-y-1">
                <span className="text-neutral-400">{lbl}</span>
                <input
                  type="text"
                  dir="ltr"
                  value={draftSettings.stats[k]}
                  onChange={(e) =>
                    setDraftSettings({
                      ...draftSettings,
                      stats: { ...draftSettings.stats, [k]: e.target.value },
                    })
                  }
                  className="w-full bg-[var(--black)] border border-[var(--line)]/60 px-3 py-2 text-[var(--white)]"
                />
              </label>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <label className="space-y-1">
              <span className="text-neutral-400">
                {t('admin.content.certificationsLabel')}
              </span>
              <input
                type="text"
                dir="ltr"
                value={draftSettings.certifications.join(', ')}
                onChange={(e) =>
                  setDraftSettings({
                    ...draftSettings,
                    certifications: e.target.value
                      .split(',')
                      .map((x) => x.trim())
                      .filter(Boolean),
                  })
                }
                className="w-full bg-[var(--black)] border border-[var(--line)]/60 px-3 py-2 text-[var(--white)]"
              />
            </label>

            <label className="space-y-1">
              <span className="text-neutral-400">
                {t('admin.content.brandsLabel')}
              </span>
              <input
                type="text"
                dir="ltr"
                value={draftSettings.brands.join(', ')}
                onChange={(e) =>
                  setDraftSettings({
                    ...draftSettings,
                    brands: e.target.value
                      .split(',')
                      .map((x) => x.trim())
                      .filter(Boolean),
                  })
                }
                className="w-full bg-[var(--black)] border border-[var(--line)]/60 px-3 py-2 text-[var(--white)]"
              />
            </label>
          </div>

          <div className="space-y-4 pt-3 border-t border-[var(--line)]/40">
            <h4 className="text-xs font-bold text-[var(--accent-gold)] uppercase">
              SHEQ Content
            </h4>
            <TrilingualField
              label={t('sheq.tabs.iso')}
              multiline
              rows={2}
              value={draftSettings.sheq?.isoBody ?? emptyTri()}
              onChange={(isoBody) =>
                setDraftSettings({
                  ...draftSettings,
                  sheq: {
                    isoBody,
                    inspectionsBody:
                      draftSettings.sheq?.inspectionsBody ?? emptyTri(),
                    policyBody: draftSettings.sheq?.policyBody ?? emptyTri(),
                  },
                })
              }
            />
            <TrilingualField
              label={t('sheq.tabs.inspections')}
              multiline
              rows={2}
              value={draftSettings.sheq?.inspectionsBody ?? emptyTri()}
              onChange={(inspectionsBody) =>
                setDraftSettings({
                  ...draftSettings,
                  sheq: {
                    isoBody: draftSettings.sheq?.isoBody ?? emptyTri(),
                    inspectionsBody,
                    policyBody: draftSettings.sheq?.policyBody ?? emptyTri(),
                  },
                })
              }
            />
            <TrilingualField
              label={t('sheq.tabs.policy')}
              multiline
              rows={2}
              value={draftSettings.sheq?.policyBody ?? emptyTri()}
              onChange={(policyBody) =>
                setDraftSettings({
                  ...draftSettings,
                  sheq: {
                    isoBody: draftSettings.sheq?.isoBody ?? emptyTri(),
                    inspectionsBody:
                      draftSettings.sheq?.inspectionsBody ?? emptyTri(),
                    policyBody,
                  },
                })
              }
            />
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              disabled={saving}
              onClick={() =>
                void saveSettingsSection('Updated stats, brands, and SHEQ')
              }
              className="inline-flex items-center gap-2 px-5 py-2 border border-[var(--accent-gold)] bg-[var(--accent-gold)] text-[var(--black)] text-xs font-bold cursor-pointer"
            >
              <Save size={14} />
              <span>{t('admin.common.save')}</span>
            </button>
          </div>
        </div>
      )}

      {/* 4. TESTIMONIALS */}
      {tab === 'testimonials' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() =>
                setEditingTm({
                  id: `tm-${Date.now()}`,
                  author: '',
                  role: emptyTri(),
                  quote: emptyTri(),
                  order: testimonials.length + 1,
                  translationStatus: 'draft',
                })
              }
              className="inline-flex items-center gap-2 px-4 py-2 border border-[var(--accent-gold)] bg-[var(--accent-gold)] text-[var(--black)] text-xs font-bold cursor-pointer"
            >
              <Plus size={14} />
              <span>{t('admin.content.addTestimonial')}</span>
            </button>
          </div>

          {editingTm && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await saveTestimonial(
                  editingTm,
                  !testimonials.some((tm) => tm.id === editingTm.id)
                );
                setEditingTm(null);
                setMsg(t('admin.common.savedSuccess'));
                await onRefresh();
              }}
              className="border border-[var(--accent-gold)]/60 bg-[var(--panel-dark)] p-6 space-y-4"
            >
              <label className="block space-y-1 text-xs">
                <span className="text-neutral-400">
                  {t('admin.content.authorName')}
                </span>
                <input
                  type="text"
                  required
                  value={editingTm.author}
                  onChange={(e) =>
                    setEditingTm({ ...editingTm, author: e.target.value })
                  }
                  className="w-full bg-[var(--black)] border border-[var(--line)]/60 px-3 py-2 text-[var(--white)]"
                />
              </label>
              <TrilingualField
                label={t('admin.content.authorRole')}
                value={editingTm.role}
                onChange={(role) => setEditingTm({ ...editingTm, role })}
              />
              <TrilingualField
                label={t('admin.content.quoteField')}
                multiline
                rows={3}
                value={editingTm.quote}
                onChange={(quote) => setEditingTm({ ...editingTm, quote })}
              />
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() =>
                    setEditingTm({
                      ...editingTm,
                      translationStatus:
                        editingTm.translationStatus === 'reviewed'
                          ? 'draft'
                          : 'reviewed',
                    })
                  }
                  className="px-3 py-1.5 border border-[var(--line)] text-xs text-neutral-200 cursor-pointer"
                >
                  {editingTm.translationStatus === 'reviewed'
                    ? t('admin.common.published')
                    : t('admin.common.draft')}
                </button>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingTm(null)}
                    className="px-4 py-2 border border-[var(--line)] text-xs text-neutral-300 cursor-pointer"
                  >
                    {t('admin.common.cancel')}
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 border border-[var(--accent-gold)] bg-[var(--accent-gold)] text-[var(--black)] text-xs font-bold cursor-pointer"
                  >
                    {t('admin.common.save')}
                  </button>
                </div>
              </div>
            </form>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {testimonials.map((tm) => (
              <div
                key={tm.id}
                className="border border-[var(--line)]/50 bg-[var(--panel-dark)] p-4 flex flex-col justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="text-sm font-bold text-[var(--white)]">
                    {tm.author}
                  </div>
                  <div className="text-xs text-[var(--accent-gold)]">
                    {tm.role.en || tm.role.ar}
                  </div>
                  <p className="text-xs text-neutral-300 line-clamp-3">
                    {tm.quote.en || tm.quote.ar}
                  </p>
                </div>
                <div className="flex justify-end gap-2 pt-2 border-t border-[var(--line)]/30">
                  <button
                    type="button"
                    onClick={() => setEditingTm({ ...tm })}
                    className="px-3 py-1 border border-[var(--line)] text-xs text-[var(--white)] cursor-pointer"
                  >
                    {t('admin.common.edit')}
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await deleteTestimonial(tm.id);
                      await onRefresh();
                    }}
                    className="p-1.5 border border-red-500/40 text-red-400 cursor-pointer"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 5. FAQS */}
      {tab === 'faqs' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() =>
                setEditingFaq({
                  id: `faq-${Date.now()}`,
                  question: emptyTri(),
                  answer: emptyTri(),
                  order: faqs.length + 1,
                  translationStatus: 'draft',
                })
              }
              className="inline-flex items-center gap-2 px-4 py-2 border border-[var(--accent-gold)] bg-[var(--accent-gold)] text-[var(--black)] text-xs font-bold cursor-pointer"
            >
              <Plus size={14} />
              <span>{t('admin.content.addFaq')}</span>
            </button>
          </div>

          {editingFaq && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await saveFaq(
                  editingFaq,
                  !faqs.some((f) => f.id === editingFaq.id)
                );
                setEditingFaq(null);
                setMsg(t('admin.common.savedSuccess'));
                await onRefresh();
              }}
              className="border border-[var(--accent-gold)]/60 bg-[var(--panel-dark)] p-6 space-y-4"
            >
              <TrilingualField
                label={t('admin.content.questionField')}
                value={editingFaq.question}
                onChange={(question) =>
                  setEditingFaq({ ...editingFaq, question })
                }
              />
              <TrilingualField
                label={t('admin.content.answerField')}
                multiline
                rows={3}
                value={editingFaq.answer}
                onChange={(answer) => setEditingFaq({ ...editingFaq, answer })}
              />
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() =>
                    setEditingFaq({
                      ...editingFaq,
                      translationStatus:
                        editingFaq.translationStatus === 'reviewed'
                          ? 'draft'
                          : 'reviewed',
                    })
                  }
                  className="px-3 py-1.5 border border-[var(--line)] text-xs text-neutral-200 cursor-pointer"
                >
                  {editingFaq.translationStatus === 'reviewed'
                    ? t('admin.common.published')
                    : t('admin.common.draft')}
                </button>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingFaq(null)}
                    className="px-4 py-2 border border-[var(--line)] text-xs text-neutral-300 cursor-pointer"
                  >
                    {t('admin.common.cancel')}
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 border border-[var(--accent-gold)] bg-[var(--accent-gold)] text-[var(--black)] text-xs font-bold cursor-pointer"
                  >
                    {t('admin.common.save')}
                  </button>
                </div>
              </div>
            </form>
          )}

          <div className="space-y-3">
            {faqs.map((faq) => (
              <div
                key={faq.id}
                className="border border-[var(--line)]/50 bg-[var(--panel-dark)] p-4 flex items-center justify-between gap-4"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="text-sm font-bold text-[var(--white)]">
                    {faq.question.en || faq.question.ar}
                  </div>
                  <p className="text-xs text-neutral-400 line-clamp-2">
                    {faq.answer.en || faq.answer.ar}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingFaq({ ...faq })}
                    className="px-3 py-1 border border-[var(--line)] text-xs text-[var(--white)] cursor-pointer"
                  >
                    {t('admin.common.edit')}
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await deleteFaq(faq.id);
                      await onRefresh();
                    }}
                    className="p-1.5 border border-red-500/40 text-red-400 cursor-pointer"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 6. CAREERS */}
      {tab === 'careers' && (
        <div className="border border-[var(--line)]/50 bg-[var(--panel-dark)] p-6 space-y-5">
          <TrilingualField
            label={t('admin.content.careersHeading')}
            value={draftSettings.careers?.heading ?? emptyTri()}
            onChange={(heading) =>
              setDraftSettings({
                ...draftSettings,
                careers: {
                  heading,
                  body: draftSettings.careers?.body ?? emptyTri(),
                  roles: draftSettings.careers?.roles ?? [],
                },
              })
            }
          />
          <TrilingualField
            label={t('admin.content.careersBody')}
            multiline
            rows={3}
            value={draftSettings.careers?.body ?? emptyTri()}
            onChange={(body) =>
              setDraftSettings({
                ...draftSettings,
                careers: {
                  heading: draftSettings.careers?.heading ?? emptyTri(),
                  body,
                  roles: draftSettings.careers?.roles ?? [],
                },
              })
            }
          />

          <div className="flex items-center justify-between pt-2 border-t border-[var(--line)]/40">
            <h4 className="text-xs font-bold text-[var(--accent-gold)]">
              {t('admin.content.openRoles')} (
              {(draftSettings.careers?.roles ?? []).length})
            </h4>
            <button
              type="button"
              onClick={() => {
                const newRole: CareerRoleItem = {
                  id: `role-${Date.now()}`,
                  title: emptyTri(),
                  department: emptyTri(),
                  location: emptyTri('Cairo, Egypt'),
                  summary: emptyTri(),
                  active: true,
                };
                setDraftSettings({
                  ...draftSettings,
                  careers: {
                    heading: draftSettings.careers?.heading ?? emptyTri(),
                    body: draftSettings.careers?.body ?? emptyTri(),
                    roles: [...(draftSettings.careers?.roles ?? []), newRole],
                  },
                });
              }}
              className="inline-flex items-center gap-1 px-3 py-1.5 border border-[var(--accent-gold)] text-xs text-[var(--accent-gold)] cursor-pointer"
            >
              <Plus size={12} />
              <span>{t('admin.content.addRole')}</span>
            </button>
          </div>

          {(draftSettings.careers?.roles ?? []).map((role, rIdx) => (
            <div
              key={role.id}
              className="border border-[var(--line)]/40 p-4 space-y-3 bg-[var(--black)]/40"
            >
              <div className="flex items-center justify-between">
                <label className="inline-flex items-center gap-2 text-xs text-neutral-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={role.active}
                    onChange={(e) => {
                      const roles = [...(draftSettings.careers?.roles ?? [])];
                      roles[rIdx] = { ...role, active: e.target.checked };
                      setDraftSettings({
                        ...draftSettings,
                        careers: { ...draftSettings.careers!, roles },
                      });
                    }}
                    className="accent-[var(--accent-gold)]"
                  />
                  <span>Active Listing</span>
                </label>
                <button
                  type="button"
                  onClick={() => {
                    const roles = (draftSettings.careers?.roles ?? []).filter(
                      (r) => r.id !== role.id
                    );
                    setDraftSettings({
                      ...draftSettings,
                      careers: { ...draftSettings.careers!, roles },
                    });
                  }}
                  className="p-1 border border-red-500/40 text-red-400 cursor-pointer"
                >
                  <Trash2 size={12} />
                </button>
              </div>
              <TrilingualField
                label="Role Title"
                value={role.title}
                onChange={(title) => {
                  const roles = [...(draftSettings.careers?.roles ?? [])];
                  roles[rIdx] = { ...role, title };
                  setDraftSettings({
                    ...draftSettings,
                    careers: { ...draftSettings.careers!, roles },
                  });
                }}
              />
              <TrilingualField
                label="Role Summary"
                multiline
                rows={2}
                value={role.summary}
                onChange={(summary) => {
                  const roles = [...(draftSettings.careers?.roles ?? [])];
                  roles[rIdx] = { ...role, summary };
                  setDraftSettings({
                    ...draftSettings,
                    careers: { ...draftSettings.careers!, roles },
                  });
                }}
              />
            </div>
          ))}

          <div className="flex justify-end">
            <button
              type="button"
              disabled={saving}
              onClick={() => void saveSettingsSection('Updated careers settings')}
              className="inline-flex items-center gap-2 px-5 py-2 border border-[var(--accent-gold)] bg-[var(--accent-gold)] text-[var(--black)] text-xs font-bold cursor-pointer"
            >
              <Save size={14} />
              <span>{t('admin.common.save')}</span>
            </button>
          </div>
        </div>
      )}

      {/* 7. CONTACT INFO & SOCIAL LINKS */}
      {tab === 'contact' && (
        <div className="border border-[var(--line)]/50 bg-[var(--panel-dark)] p-6 space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <label className="space-y-1">
              <span className="text-neutral-400">Mobile / WhatsApp</span>
              <input
                type="text"
                dir="ltr"
                value={draftSettings.contact.mobile}
                onChange={(e) =>
                  setDraftSettings({
                    ...draftSettings,
                    contact: { ...draftSettings.contact, mobile: e.target.value },
                  })
                }
                className="w-full bg-[var(--black)] border border-[var(--line)]/60 px-3 py-2 text-[var(--white)]"
              />
            </label>
            <label className="space-y-1">
              <span className="text-neutral-400">Landline</span>
              <input
                type="text"
                dir="ltr"
                value={draftSettings.contact.landline}
                onChange={(e) =>
                  setDraftSettings({
                    ...draftSettings,
                    contact: {
                      ...draftSettings.contact,
                      landline: e.target.value,
                    },
                  })
                }
                className="w-full bg-[var(--black)] border border-[var(--line)]/60 px-3 py-2 text-[var(--white)]"
              />
            </label>
            <label className="space-y-1">
              <span className="text-neutral-400">Email</span>
              <input
                type="email"
                dir="ltr"
                value={draftSettings.contact.email}
                onChange={(e) =>
                  setDraftSettings({
                    ...draftSettings,
                    contact: { ...draftSettings.contact, email: e.target.value },
                  })
                }
                className="w-full bg-[var(--black)] border border-[var(--line)]/60 px-3 py-2 text-[var(--white)]"
              />
            </label>
          </div>

          <TrilingualField
            label="HQ Address"
            value={draftSettings.contact.address}
            onChange={(address) =>
              setDraftSettings({
                ...draftSettings,
                contact: { ...draftSettings.contact, address },
              })
            }
          />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            {(['facebook', 'linkedin', 'youtube', 'instagram'] as const).map(
              (sn) => (
                <label key={sn} className="space-y-1">
                  <span className="text-neutral-400 capitalize">{sn} URL</span>
                  <input
                    type="url"
                    dir="ltr"
                    value={draftSettings.social[sn]}
                    onChange={(e) =>
                      setDraftSettings({
                        ...draftSettings,
                        social: { ...draftSettings.social, [sn]: e.target.value },
                      })
                    }
                    className="w-full bg-[var(--black)] border border-[var(--line)]/60 px-3 py-2 text-[var(--white)]"
                  />
                </label>
              )
            )}
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              disabled={saving}
              onClick={() =>
                void saveSettingsSection('Updated contact & social links')
              }
              className="inline-flex items-center gap-2 px-5 py-2 border border-[var(--accent-gold)] bg-[var(--accent-gold)] text-[var(--black)] text-xs font-bold cursor-pointer"
            >
              <Save size={14} />
              <span>{t('admin.common.save')}</span>
            </button>
          </div>
        </div>
      )}

      {/* 8. MENU ITEMS */}
      {tab === 'menu' && (
        <div className="border border-[var(--line)]/50 bg-[var(--panel-dark)] p-6 space-y-4">
          <p className="text-xs text-neutral-400">
            {t('admin.content.menuHint')}
          </p>
          {ensureMenuItems().map((item, idx, arr) => (
            <div
              key={item.id}
              className="border border-[var(--line)]/40 p-4 space-y-3 bg-[var(--black)]/40"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
                <span className="font-bold text-[var(--accent-gold)]">
                  {item.id} ({item.path})
                </span>
                <div className="flex items-center gap-4">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={item.visible !== false}
                      onChange={(e) => {
                        const next = arr.map((m, i) =>
                          i === idx ? { ...m, visible: e.target.checked } : m
                        );
                        setDraftSettings({ ...draftSettings, menuItems: next });
                      }}
                      className="accent-[var(--accent-gold)]"
                    />
                    <span>{t('admin.content.visibleInMenu')}</span>
                  </label>
                  <label className="flex items-center gap-1.5">
                    <span className="text-neutral-400">{t('admin.common.order')}</span>
                    <input
                      type="number"
                      value={item.order}
                      onChange={(e) => {
                        const next = arr.map((m, i) =>
                          i === idx
                            ? { ...m, order: Number(e.target.value) || 1 }
                            : m
                        );
                        setDraftSettings({ ...draftSettings, menuItems: next });
                      }}
                      className="w-16 bg-[var(--panel-dark)] border border-[var(--line)]/60 px-2 py-1 text-xs"
                    />
                  </label>
                </div>
              </div>
              <TrilingualField
                label={`${item.id} Label`}
                value={item.label}
                onChange={(label) => {
                  const next = arr.map((m, i) =>
                    i === idx ? { ...m, label } : m
                  );
                  setDraftSettings({ ...draftSettings, menuItems: next });
                }}
              />
            </div>
          ))}

          <div className="flex justify-end">
            <button
              type="button"
              disabled={saving}
              onClick={() => void saveSettingsSection('Updated navigation menu')}
              className="inline-flex items-center gap-2 px-5 py-2 border border-[var(--accent-gold)] bg-[var(--accent-gold)] text-[var(--black)] text-xs font-bold cursor-pointer"
            >
              <Save size={14} />
              <span>{t('admin.common.save')}</span>
            </button>
          </div>
        </div>
      )}

      {/* 9. SEO PER PAGE */}
      {tab === 'seo' && (
        <div className="space-y-4">
          {PAGE_KEYS.map((pk) => {
            const currentEntry = draftSettings.seoPages?.[pk] ?? {
              title: emptyTri(),
              description: emptyTri(),
            };
            return (
              <div
                key={pk}
                className="border border-[var(--line)]/50 bg-[var(--panel-dark)] p-5 space-y-4"
              >
                <h4 className="text-xs font-bold uppercase text-[var(--accent-gold)]">
                  /{pk === 'home' ? '' : pk} SEO
                </h4>
                <TrilingualField
                  label={`${pk} Title`}
                  value={currentEntry.title}
                  onChange={(title) =>
                    setDraftSettings({
                      ...draftSettings,
                      seoPages: {
                        ...(draftSettings.seoPages ?? {}),
                        [pk]: { ...currentEntry, title },
                      },
                    })
                  }
                />
                <TrilingualField
                  label={`${pk} Meta Description`}
                  multiline
                  rows={2}
                  value={currentEntry.description}
                  onChange={(description) =>
                    setDraftSettings({
                      ...draftSettings,
                      seoPages: {
                        ...(draftSettings.seoPages ?? {}),
                        [pk]: { ...currentEntry, description },
                      },
                    })
                  }
                />
              </div>
            );
          })}

          <div className="flex justify-end">
            <button
              type="button"
              disabled={saving}
              onClick={() => void saveSettingsSection('Updated SEO metadata')}
              className="inline-flex items-center gap-2 px-5 py-2 border border-[var(--accent-gold)] bg-[var(--accent-gold)] text-[var(--black)] text-xs font-bold cursor-pointer"
            >
              <Save size={14} />
              <span>{t('admin.common.save')}</span>
            </button>
          </div>
        </div>
      )}

      <MediaPickerModal
        open={Boolean(pickerCb)}
        assets={mediaAssets}
        onAssetsUpdated={onMediaAssetAdded}
        onClose={() => setPickerCb(null)}
        onSelect={(url) => {
          if (pickerCb) pickerCb(url);
        }}
      />
    </div>
  );
};
