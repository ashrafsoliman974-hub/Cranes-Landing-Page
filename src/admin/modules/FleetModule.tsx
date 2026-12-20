import React, { useState } from 'react';
import {
  Check,
  Image as ImageIcon,
  Loader2,
  Plus,
  Save,
  Trash2,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type {
  FleetAvailability,
  FleetCategoryId,
  FleetCategoryMeta,
  FleetItem,
  MediaAssetItem,
} from '../../lib/types';
import {
  deleteFleetItem,
  saveFleetCategory,
  saveFleetItem,
} from '../adminService';
import { MediaPickerModal } from '../components/MediaPickerModal';
import { TrilingualField } from '../components/TrilingualField';

interface FleetModuleProps {
  categories: FleetCategoryMeta[];
  items: FleetItem[];
  mediaAssets: MediaAssetItem[];
  onMediaAssetAdded: (asset: MediaAssetItem) => void;
  onRefresh: () => Promise<void>;
}

const CATEGORY_IDS: FleetCategoryId[] = [
  'crawler',
  'all-terrain',
  'lattice-boom',
  'truck-mounted',
  'rough-terrain',
];

const AVAILABILITY_OPTIONS: FleetAvailability[] = [
  'available',
  'on-project',
  'maintenance',
];

export const FleetModule: React.FC<FleetModuleProps> = ({
  categories,
  items,
  mediaAssets,
  onMediaAssetAdded,
  onRefresh,
}) => {
  const { t } = useTranslation();
  const [subTab, setSubTab] = useState<'cranes' | 'categories'>('cranes');
  const [filterCat, setFilterCat] = useState<string>('all');
  const [editingCrane, setEditingCrane] = useState<FleetItem | null>(null);
  const [isNewCrane, setIsNewCrane] = useState(false);
  const [editingCat, setEditingCat] = useState<FleetCategoryMeta | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const filteredItems =
    filterCat === 'all'
      ? items
      : items.filter((item) => item.category === filterCat);

  const openNewCrane = () => {
    setIsNewCrane(true);
    setEditingCrane({
      id: `crane-${Date.now()}`,
      category: 'crawler',
      brand: '',
      model: '',
      capacity: '',
      imageUrl: '',
      availability: 'available',
      order: items.length + 1,
      status: { ar: 'reviewed', en: 'reviewed', zh: 'reviewed' },
      translationStatus: 'draft',
    });
  };

  const handleSaveCrane = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCrane) return;
    setSaving(true);
    setStatusMsg(null);
    try {
      await saveFleetItem(editingCrane, isNewCrane);
      setEditingCrane(null);
      setStatusMsg(t('admin.common.savedSuccess'));
      await onRefresh();
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteCrane = async (item: FleetItem) => {
    setSaving(true);
    try {
      await deleteFleetItem(item.id, `${item.brand} ${item.model}`);
      await onRefresh();
    } finally {
      setSaving(false);
    }
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCat) return;
    setSaving(true);
    try {
      const hasDraft =
        editingCat.title.status.ar !== 'reviewed' ||
        editingCat.title.status.en !== 'reviewed' ||
        editingCat.title.status.zh !== 'reviewed';
      await saveFleetCategory(
        editingCat,
        editingCat.translationStatus ?? (hasDraft ? 'draft' : 'reviewed')
      );
      setEditingCat(null);
      setStatusMsg(t('admin.common.savedSuccess'));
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
            onClick={() => setSubTab('cranes')}
            className={`px-4 py-2 text-xs border cursor-pointer ${
              subTab === 'cranes'
                ? 'border-[var(--accent-gold)] bg-[var(--accent-gold)]/15 text-[var(--accent-gold)]'
                : 'border-[var(--line)]/50 text-neutral-300'
            }`}
          >
            {t('admin.fleet.cranesTab')} ({items.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('categories')}
            className={`px-4 py-2 text-xs border cursor-pointer ${
              subTab === 'categories'
                ? 'border-[var(--accent-gold)] bg-[var(--accent-gold)]/15 text-[var(--accent-gold)]'
                : 'border-[var(--line)]/50 text-neutral-300'
            }`}
          >
            {t('admin.fleet.categoriesTab')} ({categories.length})
          </button>
        </div>

        {subTab === 'cranes' && (
          <button
            type="button"
            onClick={openNewCrane}
            className="inline-flex items-center gap-2 px-4 py-2 border border-[var(--accent-gold)] bg-[var(--accent-gold)] text-[var(--black)] text-xs font-semibold cursor-pointer"
          >
            <Plus size={14} />
            <span>{t('admin.fleet.addCrane')}</span>
          </button>
        )}
      </div>

      {statusMsg && (
        <div className="text-xs text-emerald-300 border border-emerald-500/40 bg-emerald-950/30 px-4 py-2.5">
          {statusMsg}
        </div>
      )}

      {subTab === 'cranes' && (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setFilterCat('all')}
              className={`px-3 py-1 text-xs border cursor-pointer ${
                filterCat === 'all'
                  ? 'border-[var(--accent-gold)] text-[var(--accent-gold)]'
                  : 'border-[var(--line)]/40 text-neutral-400'
              }`}
            >
              {t('admin.common.all')}
            </button>
            {CATEGORY_IDS.map((catId) => (
              <button
                key={catId}
                type="button"
                onClick={() => setFilterCat(catId)}
                className={`px-3 py-1 text-xs border cursor-pointer ${
                  filterCat === catId
                    ? 'border-[var(--accent-gold)] text-[var(--accent-gold)]'
                    : 'border-[var(--line)]/40 text-neutral-400'
                }`}
              >
                {catId}
              </button>
            ))}
          </div>

          {editingCrane && (
            <form
              onSubmit={handleSaveCrane}
              className="border border-[var(--accent-gold)]/60 bg-[var(--panel-dark)] p-6 space-y-5"
            >
              <div className="flex items-center justify-between border-b border-[var(--line)]/40 pb-3">
                <h3 className="text-sm font-bold text-[var(--white)]">
                  {isNewCrane ? t('admin.fleet.addCrane') : `${editingCrane.brand} ${editingCrane.model}`}
                </h3>
                <button
                  type="button"
                  onClick={() => setEditingCrane(null)}
                  className="text-xs text-neutral-400 hover:text-[var(--white)] cursor-pointer"
                >
                  {t('admin.common.cancel')}
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                <label className="space-y-1">
                  <span className="text-neutral-400">{t('admin.fleet.category')}</span>
                  <select
                    value={editingCrane.category}
                    onChange={(e) =>
                      setEditingCrane({
                        ...editingCrane,
                        category: e.target.value as FleetCategoryId,
                      })
                    }
                    className="w-full bg-[var(--black)] border border-[var(--line)]/60 px-3 py-2 text-[var(--white)]"
                  >
                    {CATEGORY_IDS.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="text-neutral-400">{t('admin.fleet.brand')}</span>
                  <input
                    type="text"
                    required
                    dir="ltr"
                    value={editingCrane.brand}
                    onChange={(e) =>
                      setEditingCrane({ ...editingCrane, brand: e.target.value })
                    }
                    placeholder="LIEBHERR / DEMAG / GROVE"
                    className="w-full bg-[var(--black)] border border-[var(--line)]/60 px-3 py-2 text-[var(--white)]"
                  />
                </label>

                <label className="space-y-1">
                  <span className="text-neutral-400">{t('admin.fleet.model')}</span>
                  <input
                    type="text"
                    required
                    dir="ltr"
                    value={editingCrane.model}
                    onChange={(e) =>
                      setEditingCrane({ ...editingCrane, model: e.target.value })
                    }
                    placeholder="LTM 1500-8.1"
                    className="w-full bg-[var(--black)] border border-[var(--line)]/60 px-3 py-2 text-[var(--white)]"
                  />
                </label>

                <label className="space-y-1">
                  <span className="text-neutral-400">{t('admin.fleet.capacity')}</span>
                  <input
                    type="text"
                    required
                    dir="ltr"
                    value={editingCrane.capacity}
                    onChange={(e) =>
                      setEditingCrane({
                        ...editingCrane,
                        capacity: e.target.value,
                      })
                    }
                    placeholder="500T"
                    className="w-full bg-[var(--black)] border border-[var(--line)]/60 px-3 py-2 text-[var(--white)]"
                  />
                </label>

                <label className="space-y-1">
                  <span className="text-neutral-400">
                    {t('admin.fleet.availability')}
                  </span>
                  <select
                    value={editingCrane.availability ?? 'available'}
                    onChange={(e) =>
                      setEditingCrane({
                        ...editingCrane,
                        availability: e.target.value as FleetAvailability,
                      })
                    }
                    className="w-full bg-[var(--black)] border border-[var(--line)]/60 px-3 py-2 text-[var(--white)]"
                  >
                    {AVAILABILITY_OPTIONS.map((av) => (
                      <option key={av} value={av}>
                        {t(`fleet.availability.${av}`)}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="text-neutral-400">{t('admin.common.order')}</span>
                  <input
                    type="number"
                    min={1}
                    dir="ltr"
                    value={editingCrane.order}
                    onChange={(e) =>
                      setEditingCrane({
                        ...editingCrane,
                        order: Number(e.target.value) || 1,
                      })
                    }
                    className="w-full bg-[var(--black)] border border-[var(--line)]/60 px-3 py-2 text-[var(--white)] tabular-nums"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
                <div className="space-y-2">
                  <span className="text-xs text-neutral-400 block">
                    {t('admin.common.image')}
                  </span>
                  <div className="flex items-center gap-3">
                    {editingCrane.imageUrl && (
                      <img
                        src={editingCrane.imageUrl}
                        alt={editingCrane.model}
                        className="w-20 h-16 object-cover border border-[var(--line)]/50"
                      />
                    )}
                    <button
                      type="button"
                      onClick={() => setPickerOpen(true)}
                      className="inline-flex items-center gap-2 px-3 py-2 border border-[var(--line)] text-xs text-[var(--white)] hover:border-[var(--accent-gold)] cursor-pointer"
                    >
                      <ImageIcon size={14} />
                      <span>{t('admin.media.chooseImage')}</span>
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      setEditingCrane({
                        ...editingCrane,
                        translationStatus:
                          editingCrane.translationStatus === 'reviewed'
                            ? 'draft'
                            : 'reviewed',
                      })
                    }
                    className={`px-3 py-2 border text-xs cursor-pointer ${
                      editingCrane.translationStatus === 'reviewed'
                        ? 'border-emerald-500/60 bg-emerald-950/40 text-emerald-300'
                        : 'border-amber-500/60 bg-amber-950/40 text-amber-300'
                    }`}
                  >
                    {editingCrane.translationStatus === 'reviewed'
                      ? t('admin.common.published')
                      : t('admin.common.draft')}
                  </button>

                  <button
                    type="submit"
                    disabled={saving}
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
            </form>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filteredItems.map((item) => (
              <div
                key={item.id}
                className="border border-[var(--line)]/50 bg-[var(--panel-dark)] p-4 flex flex-col justify-between gap-4"
              >
                <div className="flex gap-4">
                  <img
                    src={item.imageUrl}
                    alt={`${item.brand} ${item.model}`}
                    className="w-20 h-24 object-cover border border-[var(--line)]/40 shrink-0 bg-black"
                  />
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center justify-between gap-2 text-[10px]">
                      <span className="text-[var(--accent-gold)] uppercase">
                        {item.category}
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
                    <h4 className="text-sm font-bold text-[var(--white)] truncate" dir="ltr">
                      {item.brand} {item.model}
                    </h4>
                    <div className="text-xs text-neutral-300 tabular-nums" dir="ltr">
                      {item.capacity} · #{item.order}
                    </div>
                    <div className="text-[11px] text-neutral-400">
                      {t(`fleet.availability.${item.availability ?? 'available'}`)}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--line)]/30">
                  <button
                    type="button"
                    onClick={() => {
                      setIsNewCrane(false);
                      setEditingCrane({ ...item });
                    }}
                    className="px-3 py-1 border border-[var(--line)] text-xs text-[var(--white)] hover:border-[var(--accent-gold)] cursor-pointer"
                  >
                    {t('admin.common.edit')}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDeleteCrane(item)}
                    className="p-1.5 border border-red-500/40 text-red-400 hover:bg-red-950/50 cursor-pointer"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {subTab === 'categories' && (
        <div className="space-y-4">
          {editingCat && (
            <form
              onSubmit={handleSaveCategory}
              className="border border-[var(--accent-gold)]/60 bg-[var(--panel-dark)] p-6 space-y-4"
            >
              <div className="flex items-center justify-between border-b border-[var(--line)]/40 pb-2">
                <h3 className="text-sm font-bold text-[var(--white)]">
                  {editingCat.id}
                </h3>
                <button
                  type="button"
                  onClick={() => setEditingCat(null)}
                  className="text-xs text-neutral-400 cursor-pointer"
                >
                  {t('admin.common.cancel')}
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                <label className="space-y-1">
                  <span className="text-neutral-400">
                    {t('admin.fleet.totalCount')}
                  </span>
                  <input
                    type="number"
                    dir="ltr"
                    value={editingCat.totalCount}
                    onChange={(e) =>
                      setEditingCat({
                        ...editingCat,
                        totalCount: Number(e.target.value) || 0,
                      })
                    }
                    className="w-full bg-[var(--black)] border border-[var(--line)]/60 px-3 py-2 text-[var(--white)]"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-neutral-400">
                    {t('admin.fleet.capacityRange')}
                  </span>
                  <input
                    type="text"
                    dir="ltr"
                    value={editingCat.capacityRange}
                    onChange={(e) =>
                      setEditingCat({
                        ...editingCat,
                        capacityRange: e.target.value,
                      })
                    }
                    className="w-full bg-[var(--black)] border border-[var(--line)]/60 px-3 py-2 text-[var(--white)]"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-neutral-400">{t('admin.common.order')}</span>
                  <input
                    type="number"
                    dir="ltr"
                    value={editingCat.order ?? 1}
                    onChange={(e) =>
                      setEditingCat({
                        ...editingCat,
                        order: Number(e.target.value) || 1,
                      })
                    }
                    className="w-full bg-[var(--black)] border border-[var(--line)]/60 px-3 py-2 text-[var(--white)]"
                  />
                </label>
              </div>

              <TrilingualField
                label={t('admin.fleet.categoryTitle')}
                value={editingCat.title}
                onChange={(title) => setEditingCat({ ...editingCat, title })}
              />

              <div className="flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() =>
                    setEditingCat({
                      ...editingCat,
                      translationStatus:
                        editingCat.translationStatus === 'reviewed'
                          ? 'draft'
                          : 'reviewed',
                    })
                  }
                  className={`inline-flex items-center gap-1 px-3 py-2 border text-xs cursor-pointer ${
                    editingCat.translationStatus === 'reviewed'
                      ? 'border-emerald-500/60 text-emerald-300'
                      : 'border-amber-500/60 text-amber-300'
                  }`}
                >
                  <Check size={12} />
                  <span>
                    {editingCat.translationStatus === 'reviewed'
                      ? t('admin.common.published')
                      : t('admin.common.draft')}
                  </span>
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 px-5 py-2 border border-[var(--accent-gold)] bg-[var(--accent-gold)] text-[var(--black)] text-xs font-bold cursor-pointer"
                >
                  <Save size={14} />
                  <span>{t('admin.common.save')}</span>
                </button>
              </div>
            </form>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {categories.map((cat) => (
              <div
                key={cat.id}
                className="border border-[var(--line)]/50 bg-[var(--panel-dark)] p-4 flex items-center justify-between gap-4"
              >
                <div>
                  <div className="text-xs text-[var(--accent-gold)]">{cat.id}</div>
                  <div className="text-sm font-bold text-[var(--white)]">
                    {cat.title.en} · {cat.title.ar}
                  </div>
                  <div className="text-xs text-neutral-400 tabular-nums">
                    {cat.totalCount} units · {cat.capacityRange}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setEditingCat({ ...cat })}
                  className="px-3 py-1.5 border border-[var(--line)] text-xs text-[var(--white)] hover:border-[var(--accent-gold)] cursor-pointer"
                >
                  {t('admin.common.edit')}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      <MediaPickerModal
        open={pickerOpen}
        assets={mediaAssets}
        onAssetsUpdated={onMediaAssetAdded}
        onClose={() => setPickerOpen(false)}
        onSelect={(url) => {
          if (editingCrane) {
            setEditingCrane({ ...editingCrane, imageUrl: url });
          }
        }}
      />
    </div>
  );
};
