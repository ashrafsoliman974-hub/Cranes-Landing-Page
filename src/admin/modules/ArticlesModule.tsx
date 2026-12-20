import React, { useState } from 'react';
import {
  Eye,
  Image as ImageIcon,
  Loader2,
  Plus,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { RichTextView } from '../../components/RichTextView';
import type { ArticleItem, MediaAssetItem } from '../../lib/types';
import { deleteArticle, saveArticle } from '../adminService';
import { MediaPickerModal } from '../components/MediaPickerModal';
import { RichTextEditor } from '../components/RichTextEditor';
import { TrilingualField } from '../components/TrilingualField';

interface ArticlesModuleProps {
  articles: ArticleItem[];
  mediaAssets: MediaAssetItem[];
  onMediaAssetAdded: (asset: MediaAssetItem) => void;
  onRefresh: () => Promise<void>;
}

const emptyTrilingual = () => ({
  ar: '',
  en: '',
  zh: '',
  status: { ar: 'draft' as const, en: 'draft' as const, zh: 'draft' as const },
});

export const ArticlesModule: React.FC<ArticlesModuleProps> = ({
  articles,
  mediaAssets,
  onMediaAssetAdded,
  onRefresh,
}) => {
  const { t } = useTranslation();
  const [editing, setEditing] = useState<ArticleItem | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [previewLang, setPreviewLang] = useState<'ar' | 'en' | 'zh' | null>(null);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const openNew = () => {
    setIsNew(true);
    setEditing({
      slug: `article-${Date.now()}`,
      category: emptyTrilingual(),
      readTimeMinutes: 4,
      imageUrl: '',
      title: emptyTrilingual(),
      excerpt: emptyTrilingual(),
      body: emptyTrilingual(),
      seoTitle: emptyTrilingual(),
      seoDescription: emptyTrilingual(),
      published: false,
      order: articles.length + 1,
      translationStatus: 'draft',
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    setMsg(null);
    try {
      await saveArticle(editing, isNew);
      setEditing(null);
      setMsg(t('admin.common.savedSuccess'));
      await onRefresh();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--line)]/40 pb-4">
        <h2 className="text-base font-bold text-[var(--white)]">
          {t('admin.articles.title')} ({articles.length})
        </h2>
        <button
          type="button"
          onClick={openNew}
          className="inline-flex items-center gap-2 px-4 py-2 border border-[var(--accent-gold)] bg-[var(--accent-gold)] text-[var(--black)] text-xs font-semibold cursor-pointer"
        >
          <Plus size={14} />
          <span>{t('admin.articles.addArticle')}</span>
        </button>
      </div>

      {msg && (
        <div className="text-xs text-emerald-300 border border-emerald-500/40 bg-emerald-950/30 px-4 py-2.5">
          {msg}
        </div>
      )}

      {editing && (
        <form
          onSubmit={handleSave}
          className="border border-[var(--accent-gold)]/60 bg-[var(--panel-dark)] p-6 space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--line)]/40 pb-3">
            <h3 className="text-sm font-bold text-[var(--white)]">
              {isNew
                ? t('admin.articles.addArticle')
                : editing.title.en || editing.slug}
            </h3>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setPreviewLang('ar')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[var(--line)] text-xs text-[var(--white)] hover:border-[var(--accent-gold)] cursor-pointer"
              >
                <Eye size={13} />
                <span>{t('admin.articles.livePreview')}</span>
              </button>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="text-xs text-neutral-400 cursor-pointer"
              >
                {t('admin.common.cancel')}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 text-xs">
            <label className="space-y-1 md:col-span-2">
              <span className="text-neutral-400">Slug</span>
              <input
                type="text"
                required
                disabled={!isNew}
                dir="ltr"
                value={editing.slug}
                onChange={(e) =>
                  setEditing({
                    ...editing,
                    slug: e.target.value.toLowerCase().replace(/[^a-z0-9\-]/g, '-'),
                  })
                }
                className="w-full bg-[var(--black)] border border-[var(--line)]/60 px-3 py-2 text-[var(--white)] disabled:opacity-60"
              />
            </label>

            <label className="space-y-1">
              <span className="text-neutral-400">
                {t('admin.articles.readTime')}
              </span>
              <input
                type="number"
                min={1}
                dir="ltr"
                value={editing.readTimeMinutes}
                onChange={(e) =>
                  setEditing({
                    ...editing,
                    readTimeMinutes: Number(e.target.value) || 4,
                  })
                }
                className="w-full bg-[var(--black)] border border-[var(--line)]/60 px-3 py-2 text-[var(--white)]"
              />
            </label>

            <label className="space-y-1">
              <span className="text-neutral-400">{t('admin.common.order')}</span>
              <input
                type="number"
                min={1}
                dir="ltr"
                value={editing.order ?? 1}
                onChange={(e) =>
                  setEditing({
                    ...editing,
                    order: Number(e.target.value) || 1,
                  })
                }
                className="w-full bg-[var(--black)] border border-[var(--line)]/60 px-3 py-2 text-[var(--white)]"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            {editing.imageUrl && (
              <img
                src={editing.imageUrl}
                alt="Cover"
                className="w-28 h-16 object-cover border border-[var(--line)]/50"
              />
            )}
            <button
              type="button"
              onClick={() => setPickerOpen(true)}
              className="inline-flex items-center gap-2 px-3 py-2 border border-[var(--line)] text-xs text-[var(--white)] hover:border-[var(--accent-gold)] cursor-pointer"
            >
              <ImageIcon size={14} />
              <span>{t('admin.media.chooseCover')}</span>
            </button>
          </div>

          <TrilingualField
            label={t('admin.articles.categoryField')}
            value={editing.category}
            onChange={(category) => setEditing({ ...editing, category })}
          />

          <TrilingualField
            label={t('admin.articles.titleField')}
            value={editing.title}
            onChange={(title) => setEditing({ ...editing, title })}
          />

          <TrilingualField
            label={t('admin.articles.excerptField')}
            multiline
            rows={2}
            value={editing.excerpt}
            onChange={(excerpt) => setEditing({ ...editing, excerpt })}
          />

          <RichTextEditor
            label={t('admin.articles.bodyField')}
            value={editing.body}
            onChange={(body) => setEditing({ ...editing, body })}
            contextHint={`Article body: ${editing.title.en || editing.slug}`}
          />

          <div className="border-t border-[var(--line)]/40 pt-4 space-y-4">
            <h4 className="text-xs font-bold text-[var(--accent-gold)] uppercase tracking-wider">
              {t('admin.articles.seoFields')}
            </h4>
            <TrilingualField
              label="SEO Title"
              value={editing.seoTitle ?? emptyTrilingual()}
              onChange={(seoTitle) => setEditing({ ...editing, seoTitle })}
            />
            <TrilingualField
              label="SEO Meta Description"
              multiline
              rows={2}
              value={editing.seoDescription ?? emptyTrilingual()}
              onChange={(seoDescription) =>
                setEditing({ ...editing, seoDescription })
              }
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-[var(--line)]/40">
            <div className="flex items-center gap-3">
              <label className="inline-flex items-center gap-2 text-xs text-neutral-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(editing.published)}
                  onChange={(e) =>
                    setEditing({ ...editing, published: e.target.checked })
                  }
                  className="accent-[var(--accent-gold)]"
                />
                <span>{t('admin.articles.publishedFlag')}</span>
              </label>

              <button
                type="button"
                onClick={() =>
                  setEditing({
                    ...editing,
                    translationStatus:
                      editing.translationStatus === 'reviewed'
                        ? 'draft'
                        : 'reviewed',
                  })
                }
                className={`px-3 py-1.5 border text-xs cursor-pointer ${
                  editing.translationStatus === 'reviewed'
                    ? 'border-emerald-500/60 text-emerald-300'
                    : 'border-amber-500/60 text-amber-300'
                }`}
              >
                {editing.translationStatus === 'reviewed'
                  ? t('admin.common.published')
                  : t('admin.common.draft')}
              </button>
            </div>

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
        </form>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {articles.map((art) => (
          <div
            key={art.slug}
            className="border border-[var(--line)]/50 bg-[var(--panel-dark)] p-4 flex flex-col justify-between gap-3"
          >
            <div className="flex gap-4">
              {art.imageUrl && (
                <img
                  src={art.imageUrl}
                  alt={art.title.en}
                  className="w-24 h-20 object-cover border border-[var(--line)]/40 shrink-0"
                />
              )}
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center gap-2 text-[10px]">
                  <span
                    className={
                      art.published && art.translationStatus === 'reviewed'
                        ? 'text-emerald-300'
                        : 'text-amber-300'
                    }
                  >
                    {art.published
                      ? t('admin.common.published')
                      : t('admin.common.draft')}
                  </span>
                  <span className="text-neutral-400">·</span>
                  <span className="text-[var(--accent-gold)]">
                    {art.readTimeMinutes} min
                  </span>
                </div>
                <h4 className="text-sm font-bold text-[var(--white)] line-clamp-1">
                  {art.title.en || art.title.ar}
                </h4>
                <p className="text-xs text-neutral-400 line-clamp-2">
                  {art.excerpt.en || art.excerpt.ar}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--line)]/30">
              <button
                type="button"
                onClick={() => {
                  setIsNew(false);
                  setEditing({ ...art });
                }}
                className="px-3 py-1 border border-[var(--line)] text-xs text-[var(--white)] hover:border-[var(--accent-gold)] cursor-pointer"
              >
                {t('admin.common.edit')}
              </button>
              <button
                type="button"
                onClick={async () => {
                  await deleteArticle(art.slug);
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

      {/* Live Article Preview Modal */}
      {previewLang && editing && (
        <div
          className="fixed inset-0 z-[120] bg-black/85 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-3xl max-h-[90vh] overflow-y-auto bg-[var(--panel-dark)] border border-[var(--line)] p-6 space-y-6">
            <div className="flex items-center justify-between border-b border-[var(--line)]/40 pb-3">
              <div className="flex items-center gap-2">
                {(['ar', 'en', 'zh'] as const).map((l) => (
                  <button
                    key={l}
                    type="button"
                    onClick={() => setPreviewLang(l)}
                    className={`px-2.5 py-1 text-xs border cursor-pointer ${
                      previewLang === l
                        ? 'border-[var(--accent-gold)] text-[var(--accent-gold)]'
                        : 'border-[var(--line)]/50 text-neutral-300'
                    }`}
                  >
                    {l.toUpperCase()}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setPreviewLang(null)}
                className="text-neutral-400 hover:text-[var(--white)] cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div dir={previewLang === 'ar' ? 'rtl' : 'ltr'} className="space-y-5">
              <div className="text-xs text-[var(--accent-gold)]">
                {editing.category[previewLang] || '—'} · {editing.readTimeMinutes} min
              </div>
              <h2 className="text-2xl font-bold text-[var(--white)]">
                {editing.title[previewLang] || editing.title.en}
              </h2>
              {editing.imageUrl && (
                <img
                  src={editing.imageUrl}
                  alt={editing.title[previewLang]}
                  className="w-full aspect-[16/9] object-cover border border-[var(--line)]/40"
                />
              )}
              <RichTextView
                content={
                  editing.body[previewLang] ||
                  editing.excerpt[previewLang] ||
                  ''
                }
              />
            </div>
          </div>
        </div>
      )}

      <MediaPickerModal
        open={pickerOpen}
        assets={mediaAssets}
        onAssetsUpdated={onMediaAssetAdded}
        onClose={() => setPickerOpen(false)}
        onSelect={(url) => {
          if (editing) setEditing({ ...editing, imageUrl: url });
        }}
      />
    </div>
  );
};
