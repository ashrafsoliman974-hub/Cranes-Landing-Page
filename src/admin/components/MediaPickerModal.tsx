import React, { useMemo, useState } from 'react';
import { Image as ImageIcon, Plus, Search, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { MEDIA_GALLERY_ITEMS, MEDIA_HERO_BG } from '../../data/media.seed';
import type { MediaAssetItem } from '../../lib/types';
import { MediaCropUploadModal } from './MediaCropUploadModal';

interface MediaPickerModalProps {
  open: boolean;
  assets: MediaAssetItem[];
  onAssetsUpdated: (nextAsset: MediaAssetItem) => void;
  onSelect: (url: string) => void;
  onClose: () => void;
}

export const MediaPickerModal: React.FC<MediaPickerModalProps> = ({
  open,
  assets,
  onAssetsUpdated,
  onSelect,
  onClose,
}) => {
  const { t } = useTranslation();
  const [search, setSearch] = useState('');
  const [uploadOpen, setUploadOpen] = useState(false);

  const combinedItems = useMemo(() => {
    const uploaded = assets.map((a) => ({
      id: a.id,
      name: a.fileName,
      url: a.url,
      source: 'uploaded' as const,
    }));
    const seeded = [
      { id: 'seed-hero', name: 'hero-crane.webp', url: MEDIA_HERO_BG, source: 'seed' as const },
      ...MEDIA_GALLERY_ITEMS.map((g) => ({
        id: g.id,
        name: g.alt.en || g.id,
        url: g.imageUrl,
        source: 'seed' as const,
      })),
    ];
    const all = [...uploaded, ...seeded];
    const q = search.trim().toLowerCase();
    if (!q) return all;
    return all.filter(
      (i) => i.name.toLowerCase().includes(q) || i.url.toLowerCase().includes(q)
    );
  }, [assets, search]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[110] bg-black/80 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-4xl bg-[var(--panel-dark)] border border-[var(--line)] p-6 space-y-5 max-h-[90vh] flex flex-col">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--line)]/40 pb-3">
          <div className="flex items-center gap-2">
            <ImageIcon size={16} className="text-[var(--accent-gold)]" />
            <h3 className="text-sm font-bold text-[var(--white)]">
              {t('admin.media.pickerTitle')}
            </h3>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setUploadOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[var(--accent-gold)] text-xs text-[var(--accent-gold)] hover:bg-[var(--accent-gold)] hover:text-[var(--black)] cursor-pointer transition-colors"
            >
              <Plus size={13} />
              <span>{t('admin.media.uploadWebp')}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="text-neutral-400 hover:text-[var(--white)] p-1 cursor-pointer"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="relative">
          <Search
            size={14}
            className="absolute start-3 top-1/2 -translate-y-1/2 text-neutral-400"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('admin.media.searchPlaceholder')}
            className="w-full bg-[var(--black)] border border-[var(--line)]/60 ps-9 pe-3 py-2 text-xs text-[var(--white)] focus:outline-none focus:border-[var(--accent-gold)]"
          />
        </div>

        <div className="flex-1 overflow-y-auto grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 pe-1">
          {combinedItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelect(item.url);
                onClose();
              }}
              className="group border border-[var(--line)]/40 bg-[var(--black)] text-start hover:border-[var(--accent-gold)] transition-colors cursor-pointer overflow-hidden"
            >
              <div className="aspect-[4/3] overflow-hidden bg-neutral-900">
                <img
                  src={item.url}
                  alt={item.name}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
              </div>
              <div className="p-2 space-y-0.5">
                <div className="text-[11px] text-[var(--white)] truncate">
                  {item.name}
                </div>
                <div className="text-[10px] text-[var(--accent-gold)]">
                  {item.source === 'uploaded'
                    ? t('admin.media.uploadedTag')
                    : t('admin.media.seedTag')}
                </div>
              </div>
            </button>
          ))}
        </div>
      </div>

      <MediaCropUploadModal
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        onUploaded={(asset) => {
          onAssetsUpdated(asset);
          onSelect(asset.url);
          onClose();
        }}
      />
    </div>
  );
};
