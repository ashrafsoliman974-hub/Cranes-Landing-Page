import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Crop,
  GripVertical,
  Loader2,
  RefreshCw,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type {
  ArticleItem,
  FleetItem,
  GalleryItem,
  MediaAssetItem,
  ProjectItem,
  PublicSiteSettings,
} from '../../lib/types';
import {
  computeMediaUsageMap,
  deleteGalleryItem,
  deleteMediaAsset,
  reorderGalleryItems,
  saveGalleryItem,
  uploadMediaWebp,
} from '../adminService';
import { MediaCropUploadModal } from '../components/MediaCropUploadModal';
import { TrilingualField } from '../components/TrilingualField';

interface MediaAndGalleryModuleProps {
  gallery: GalleryItem[];
  mediaAssets: MediaAssetItem[];
  settings: PublicSiteSettings;
  fleet: FleetItem[];
  projects: ProjectItem[];
  articles: ArticleItem[];
  onMediaAssetAdded: (asset: MediaAssetItem) => void;
  onRefresh: () => Promise<void>;
}

const GALLERY_CATEGORIES: GalleryItem['category'][] = [
  'crawler',
  'all-terrain',
  'lattice',
  'truck-mounted',
  'rough-terrain',
  'projects',
];

export const MediaAndGalleryModule: React.FC<MediaAndGalleryModuleProps> = ({
  gallery,
  mediaAssets,
  settings,
  fleet,
  projects,
  articles,
  onMediaAssetAdded,
  onRefresh,
}) => {
  const { t } = useTranslation();
  const [subTab, setSubTab] = useState<'gallery' | 'library'>('gallery');
  const [orderedGallery, setOrderedGallery] = useState<GalleryItem[]>(gallery);
  const [orderDirty, setOrderDirty] = useState(false);
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [editingItem, setEditingItem] = useState<GalleryItem | null>(null);
  const [bulkCategory, setBulkCategory] =
    useState<GalleryItem['category']>('projects');
  const [bulkProgress, setBulkProgress] = useState<string | null>(null);
  const [cropModalOpen, setCropModalOpen] = useState(false);
  const [replaceAsset, setReplaceAsset] = useState<MediaAssetItem | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setOrderedGallery(gallery);
    setOrderDirty(false);
  }, [gallery]);

  const usageMap = useMemo(
    () =>
      computeMediaUsageMap({
        settings,
        fleet,
        projects,
        gallery,
        articles,
      }),
    [settings, fleet, projects, gallery, articles]
  );

  const moveItem = (fromIdx: number, toIdx: number) => {
    if (toIdx < 0 || toIdx >= orderedGallery.length || fromIdx === toIdx) return;
    const copy = [...orderedGallery];
    const [moved] = copy.splice(fromIdx, 1);
    copy.splice(toIdx, 0, moved);
    setOrderedGallery(copy);
    setOrderDirty(true);
  };

  const handleBulkUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setSaving(true);
    try {
      const list = Array.from(files);
      for (let i = 0; i < list.length; i += 1) {
        setBulkProgress(`${i + 1} / ${list.length}`);
        const asset = await uploadMediaWebp({ file: list[i] });
        onMediaAssetAdded(asset);
        const newGalleryItem: GalleryItem = {
          id: `gal-${Date.now()}-${i}`,
          category: bulkCategory,
          imageUrl: asset.url,
          aspectClass: 'aspect-[3/4]',
          widthPx: 276,
          alt: {
            ar: list[i].name.replace(/\.[^.]+$/, ''),
            en: list[i].name.replace(/\.[^.]+$/, ''),
            zh: list[i].name.replace(/\.[^.]+$/, ''),
            status: { ar: 'draft', en: 'draft', zh: 'draft' },
          },
          order: orderedGallery.length + i + 1,
          translationStatus: 'draft',
        };
        await saveGalleryItem(newGalleryItem, true);
      }
      setBulkProgress(null);
      await onRefresh();
    } finally {
      setSaving(false);
      setBulkProgress(null);
    }
  };

  const handleSaveOrder = async () => {
    setSaving(true);
    try {
      await reorderGalleryItems(orderedGallery);
      setOrderDirty(false);
      await onRefresh();
    } finally {
      setSaving(false);
    }
  };

  const handleSaveEdited = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem) return;
    setSaving(true);
    try {
      await saveGalleryItem(editingItem, false);
      setEditingItem(null);
      await onRefresh();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--line)]/40 pb-4">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSubTab('gallery')}
            className={`px-4 py-2 text-xs border cursor-pointer ${
              subTab === 'gallery'
                ? 'border-[var(--accent-gold)] bg-[var(--accent-gold)]/15 text-[var(--accent-gold)]'
                : 'border-[var(--line)]/50 text-neutral-300'
            }`}
          >
            {t('admin.media.galleryTab')} ({gallery.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('library')}
            className={`px-4 py-2 text-xs border cursor-pointer ${
              subTab === 'library'
                ? 'border-[var(--accent-gold)] bg-[var(--accent-gold)]/15 text-[var(--accent-gold)]'
                : 'border-[var(--line)]/50 text-neutral-300'
            }`}
          >
            {t('admin.media.libraryTab')} ({mediaAssets.length})
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            setReplaceAsset(null);
            setCropModalOpen(true);
          }}
          className="inline-flex items-center gap-2 px-4 py-2 border border-[var(--accent-gold)] bg-[var(--accent-gold)] text-[var(--black)] text-xs font-semibold cursor-pointer"
        >
          <Crop size={14} />
          <span>{t('admin.media.uploadWebp')}</span>
        </button>
      </div>

      {subTab === 'gallery' && (
        <div className="space-y-5">
          {/* Bulk Upload + Save Drag Order */}
          <div className="border border-[var(--line)]/50 bg-[var(--panel-dark)] p-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <select
                value={bulkCategory}
                onChange={(e) =>
                  setBulkCategory(e.target.value as GalleryItem['category'])
                }
                className="bg-[var(--black)] border border-[var(--line)]/60 px-3 py-2 text-xs text-[var(--white)]"
              >
                {GALLERY_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>

              <label className="inline-flex items-center gap-2 px-4 py-2 border border-[var(--white)] text-xs text-[var(--white)] hover:border-[var(--accent-gold)] hover:text-[var(--accent-gold)] cursor-pointer">
                {saving && bulkProgress ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <Upload size={14} />
                )}
                <span>
                  {bulkProgress
                    ? `${t('admin.media.uploading')} (${bulkProgress})`
                    : t('admin.media.bulkUploadWebp')}
                </span>
                <input
                  type="file"
                  multiple
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => void handleBulkUpload(e.target.files)}
                />
              </label>
            </div>

            {orderDirty && (
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSaveOrder()}
                className="inline-flex items-center gap-2 px-4 py-2 border border-[var(--accent-gold)] bg-[var(--accent-gold)] text-[var(--black)] text-xs font-bold cursor-pointer"
              >
                <Save size={14} />
                <span>{t('admin.media.saveDragOrder')}</span>
              </button>
            )}
          </div>

          {editingItem && (
            <form
              onSubmit={handleSaveEdited}
              className="border border-[var(--accent-gold)]/60 bg-[var(--panel-dark)] p-6 space-y-4"
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                <label className="space-y-1">
                  <span className="text-neutral-400">
                    {t('admin.fleet.category')}
                  </span>
                  <select
                    value={editingItem.category}
                    onChange={(e) =>
                      setEditingItem({
                        ...editingItem,
                        category: e.target.value as GalleryItem['category'],
                      })
                    }
                    className="w-full bg-[var(--black)] border border-[var(--line)]/60 px-3 py-2 text-[var(--white)]"
                  >
                    {GALLERY_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="text-neutral-400">Aspect Class</span>
                  <select
                    value={editingItem.aspectClass}
                    onChange={(e) =>
                      setEditingItem({
                        ...editingItem,
                        aspectClass: e.target.value,
                      })
                    }
                    className="w-full bg-[var(--black)] border border-[var(--line)]/60 px-3 py-2 text-[var(--white)]"
                  >
                    <option value="aspect-[3/4]">aspect-[3/4] (Portrait)</option>
                    <option value="aspect-[4/3]">aspect-[4/3] (Landscape)</option>
                    <option value="aspect-[16/9]">aspect-[16/9] (Wide)</option>
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="text-neutral-400">Publish Status</span>
                  <button
                    type="button"
                    onClick={() =>
                      setEditingItem({
                        ...editingItem,
                        translationStatus:
                          editingItem.translationStatus === 'reviewed'
                            ? 'draft'
                            : 'reviewed',
                      })
                    }
                    className={`w-full py-2 border text-xs cursor-pointer ${
                      editingItem.translationStatus === 'reviewed'
                        ? 'border-emerald-500/60 text-emerald-300'
                        : 'border-amber-500/60 text-amber-300'
                    }`}
                  >
                    {editingItem.translationStatus === 'reviewed'
                      ? t('admin.common.published')
                      : t('admin.common.draft')}
                  </button>
                </label>
              </div>

              <TrilingualField
                label={t('admin.media.altText')}
                value={editingItem.alt}
                onChange={(alt) => setEditingItem({ ...editingItem, alt })}
              />

              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setEditingItem(null)}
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
            </form>
          )}

          {/* Drag-and-drop sortable grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {orderedGallery.map((item, idx) => (
              <div
                key={item.id}
                draggable
                onDragStart={() => setDragIdx(idx)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (dragIdx !== null) {
                    moveItem(dragIdx, idx);
                    setDragIdx(null);
                  }
                }}
                className={`border bg-[var(--panel-dark)] p-3 space-y-3 transition-colors ${
                  dragIdx === idx
                    ? 'border-[var(--accent-gold)] opacity-70'
                    : 'border-[var(--line)]/50'
                }`}
              >
                <div className="flex items-center justify-between text-[11px] text-neutral-400">
                  <span className="inline-flex items-center gap-1 cursor-grab">
                    <GripVertical size={14} className="text-[var(--accent-gold)]" />
                    <span>
                      #{idx + 1} · {item.category}
                    </span>
                  </span>
                  <span
                    className={
                      item.translationStatus === 'reviewed'
                        ? 'text-emerald-300'
                        : 'text-amber-300'
                    }
                  >
                    {item.translationStatus === 'reviewed'
                      ? t('admin.common.published')
                      : t('admin.common.draft')}
                  </span>
                </div>

                <img
                  src={item.imageUrl}
                  alt={item.alt.en || item.id}
                  className="w-full h-40 object-cover border border-[var(--line)]/40"
                />

                <p className="text-xs text-neutral-200 line-clamp-1">
                  {item.alt.en || item.alt.ar || item.id}
                </p>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--line)]/30">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveItem(idx, idx - 1)}
                      className="p-1 border border-[var(--line)]/50 text-neutral-300 disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowUp size={12} />
                    </button>
                    <button
                      type="button"
                      disabled={idx === orderedGallery.length - 1}
                      onClick={() => moveItem(idx, idx + 1)}
                      className="p-1 border border-[var(--line)]/50 text-neutral-300 disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowDown size={12} />
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingItem({ ...item })}
                      className="px-2.5 py-1 border border-[var(--line)] text-xs text-[var(--white)] cursor-pointer"
                    >
                      {t('admin.common.edit')}
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await deleteGalleryItem(item.id);
                        await onRefresh();
                      }}
                      className="p-1.5 border border-red-500/40 text-red-400 cursor-pointer"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {subTab === 'library' && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {mediaAssets.length === 0 ? (
            <div className="col-span-full border border-[var(--line)]/50 bg-[var(--panel-dark)] p-8 text-center text-xs text-neutral-400">
              {t('admin.media.noAssetsYet')}
            </div>
          ) : (
            mediaAssets.map((asset) => {
              const baseUrl = asset.url.split('?')[0];
              const usedIn = usageMap[asset.url] || usageMap[baseUrl] || [];
              return (
                <div
                  key={asset.id}
                  className="border border-[var(--line)]/50 bg-[var(--panel-dark)] p-4 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-2.5">
                    <img
                      src={asset.url}
                      alt={asset.fileName}
                      className="w-full h-40 object-cover border border-[var(--line)]/40 bg-black"
                    />
                    <div className="text-xs font-semibold text-[var(--white)] truncate" dir="ltr">
                      {asset.fileName}
                    </div>
                    <div className="text-[11px] text-neutral-400 tabular-nums" dir="ltr">
                      {asset.width}x{asset.height} ·{' '}
                      {Math.round(asset.sizeBytes / 1024)} KB · WebP
                    </div>

                    <div className="space-y-1 pt-1">
                      <div className="text-[10px] text-[var(--accent-gold)] uppercase tracking-wider">
                        {t('admin.media.whereUsed')} ({usedIn.length})
                      </div>
                      {usedIn.length > 0 ? (
                        <ul className="text-[11px] text-neutral-300 space-y-0.5 max-h-20 overflow-y-auto">
                          {usedIn.map((u) => (
                            <li key={u}>· {u}</li>
                          ))}
                        </ul>
                      ) : (
                        <span className="text-[11px] text-neutral-400">
                          {t('admin.media.unusedAsset')}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--line)]/30">
                    <button
                      type="button"
                      onClick={() => {
                        setReplaceAsset(asset);
                        setCropModalOpen(true);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 border border-[var(--line)] text-xs text-[var(--white)] hover:border-[var(--accent-gold)] cursor-pointer"
                    >
                      <RefreshCw size={11} />
                      <span>{t('admin.media.replaceBtn')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await deleteMediaAsset(asset);
                        await onRefresh();
                      }}
                      className="p-1.5 border border-red-500/40 text-red-400 hover:bg-red-950/50 cursor-pointer"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      <MediaCropUploadModal
        open={cropModalOpen}
        existingAsset={replaceAsset}
        onClose={() => {
          setCropModalOpen(false);
          setReplaceAsset(null);
        }}
        onUploaded={(asset) => {
          onMediaAssetAdded(asset);
          void onRefresh();
        }}
      />
    </div>
  );
};
