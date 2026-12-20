import React, { useState } from 'react';
import { Image as ImageIcon, Loader2, MapPin, Plus, Save, Trash2, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type {
  MediaAssetItem,
  ProjectItem,
  ProjectSectorMeta,
} from '../../lib/types';
import {
  deleteProject,
  deleteSector,
  saveProject,
  saveSector,
} from '../adminService';
import { MediaPickerModal } from '../components/MediaPickerModal';
import { TrilingualField } from '../components/TrilingualField';

interface ProjectsModuleProps {
  sectors: ProjectSectorMeta[];
  projects: ProjectItem[];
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

export const ProjectsModule: React.FC<ProjectsModuleProps> = ({
  sectors,
  projects,
  mediaAssets,
  onMediaAssetAdded,
  onRefresh,
}) => {
  const { t } = useTranslation();
  const [subTab, setSubTab] = useState<'projects' | 'sectors'>('projects');
  const [editingProject, setEditingProject] = useState<ProjectItem | null>(null);
  const [isNewProj, setIsNewProj] = useState(false);
  const [editingSector, setEditingSector] = useState<ProjectSectorMeta | null>(
    null
  );
  const [pickerTarget, setPickerTarget] = useState<'cover' | 'gallery' | null>(
    null
  );
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const openNewProject = () => {
    setIsNewProj(true);
    setEditingProject({
      id: `proj-${Date.now()}`,
      sector: sectors[0]?.id || 'power-stations',
      name: emptyTrilingual(),
      summary: emptyTrilingual(),
      location: emptyTrilingual(),
      coordinates: { lat: 30.0444, lng: 31.2357 },
      imageUrl: '',
      galleryUrls: [],
      detailsPending: false,
      order: projects.length + 1,
      translationStatus: 'draft',
    });
  };

  const handleSaveProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProject) return;
    setSaving(true);
    setMsg(null);
    try {
      await saveProject(editingProject, isNewProj);
      setEditingProject(null);
      setMsg(t('admin.common.savedSuccess'));
      await onRefresh();
    } finally {
      setSaving(false);
    }
  };

  const handleSaveSector = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSector) return;
    setSaving(true);
    try {
      await saveSector(
        editingSector,
        editingSector.translationStatus ?? 'reviewed'
      );
      setEditingSector(null);
      setMsg(t('admin.common.savedSuccess'));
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
            onClick={() => setSubTab('projects')}
            className={`px-4 py-2 text-xs border cursor-pointer ${
              subTab === 'projects'
                ? 'border-[var(--accent-gold)] bg-[var(--accent-gold)]/15 text-[var(--accent-gold)]'
                : 'border-[var(--line)]/50 text-neutral-300'
            }`}
          >
            {t('admin.projects.projectsTab')} ({projects.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('sectors')}
            className={`px-4 py-2 text-xs border cursor-pointer ${
              subTab === 'sectors'
                ? 'border-[var(--accent-gold)] bg-[var(--accent-gold)]/15 text-[var(--accent-gold)]'
                : 'border-[var(--line)]/50 text-neutral-300'
            }`}
          >
            {t('admin.projects.sectorsTab')} ({sectors.length})
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            if (subTab === 'projects') openNewProject();
            else
              setEditingSector({
                id: `sector-${Date.now()}`,
                title: emptyTrilingual(),
                order: sectors.length + 1,
                translationStatus: 'draft',
              });
          }}
          className="inline-flex items-center gap-2 px-4 py-2 border border-[var(--accent-gold)] bg-[var(--accent-gold)] text-[var(--black)] text-xs font-semibold cursor-pointer"
        >
          <Plus size={14} />
          <span>
            {subTab === 'projects'
              ? t('admin.projects.addProject')
              : t('admin.projects.addSector')}
          </span>
        </button>
      </div>

      {msg && (
        <div className="text-xs text-emerald-300 border border-emerald-500/40 bg-emerald-950/30 px-4 py-2.5">
          {msg}
        </div>
      )}

      {subTab === 'projects' && (
        <>
          {editingProject && (
            <form
              onSubmit={handleSaveProject}
              className="border border-[var(--accent-gold)]/60 bg-[var(--panel-dark)] p-6 space-y-5"
            >
              <div className="flex items-center justify-between border-b border-[var(--line)]/40 pb-3">
                <h3 className="text-sm font-bold text-[var(--white)]">
                  {isNewProj
                    ? t('admin.projects.addProject')
                    : editingProject.name.en || editingProject.id}
                </h3>
                <button
                  type="button"
                  onClick={() => setEditingProject(null)}
                  className="text-xs text-neutral-400 cursor-pointer"
                >
                  {t('admin.common.cancel')}
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-4 gap-4 text-xs">
                <label className="space-y-1">
                  <span className="text-neutral-400">
                    {t('admin.projects.sector')}
                  </span>
                  <select
                    value={editingProject.sector}
                    onChange={(e) =>
                      setEditingProject({
                        ...editingProject,
                        sector: e.target.value,
                      })
                    }
                    className="w-full bg-[var(--black)] border border-[var(--line)]/60 px-3 py-2 text-[var(--white)]"
                  >
                    {sectors.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.title.en || s.id}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="text-neutral-400">Latitude</span>
                  <input
                    type="number"
                    step="0.0001"
                    dir="ltr"
                    value={editingProject.coordinates.lat}
                    onChange={(e) =>
                      setEditingProject({
                        ...editingProject,
                        coordinates: {
                          ...editingProject.coordinates,
                          lat: Number(e.target.value),
                        },
                      })
                    }
                    className="w-full bg-[var(--black)] border border-[var(--line)]/60 px-3 py-2 text-[var(--white)] tabular-nums"
                  />
                </label>

                <label className="space-y-1">
                  <span className="text-neutral-400">Longitude</span>
                  <input
                    type="number"
                    step="0.0001"
                    dir="ltr"
                    value={editingProject.coordinates.lng}
                    onChange={(e) =>
                      setEditingProject({
                        ...editingProject,
                        coordinates: {
                          ...editingProject.coordinates,
                          lng: Number(e.target.value),
                        },
                      })
                    }
                    className="w-full bg-[var(--black)] border border-[var(--line)]/60 px-3 py-2 text-[var(--white)] tabular-nums"
                  />
                </label>

                <label className="space-y-1">
                  <span className="text-neutral-400">{t('admin.common.order')}</span>
                  <input
                    type="number"
                    min={1}
                    dir="ltr"
                    value={editingProject.order ?? 1}
                    onChange={(e) =>
                      setEditingProject({
                        ...editingProject,
                        order: Number(e.target.value) || 1,
                      })
                    }
                    className="w-full bg-[var(--black)] border border-[var(--line)]/60 px-3 py-2 text-[var(--white)]"
                  />
                </label>
              </div>

              <TrilingualField
                label={t('admin.projects.name')}
                value={editingProject.name}
                onChange={(name) =>
                  setEditingProject({ ...editingProject, name })
                }
              />

              <TrilingualField
                label={t('admin.projects.location')}
                value={editingProject.location ?? emptyTrilingual()}
                onChange={(location) =>
                  setEditingProject({ ...editingProject, location })
                }
              />

              <TrilingualField
                label={t('admin.projects.summary')}
                multiline
                rows={3}
                value={editingProject.summary}
                onChange={(summary) =>
                  setEditingProject({ ...editingProject, summary })
                }
              />

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <span className="text-xs text-neutral-400 block">
                    {t('admin.common.coverImage')}
                  </span>
                  <div className="flex items-center gap-3">
                    {editingProject.imageUrl && (
                      <img
                        src={editingProject.imageUrl}
                        alt="Project cover"
                        className="w-24 h-16 object-cover border border-[var(--line)]/50"
                      />
                    )}
                    <button
                      type="button"
                      onClick={() => setPickerTarget('cover')}
                      className="inline-flex items-center gap-2 px-3 py-2 border border-[var(--line)] text-xs text-[var(--white)] hover:border-[var(--accent-gold)] cursor-pointer"
                    >
                      <ImageIcon size={14} />
                      <span>{t('admin.media.chooseImage')}</span>
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-neutral-400">
                      {t('admin.projects.galleryImages')} (
                      {(editingProject.galleryUrls ?? []).length})
                    </span>
                    <button
                      type="button"
                      onClick={() => setPickerTarget('gallery')}
                      className="text-xs text-[var(--accent-gold)] underline cursor-pointer"
                    >
                      + {t('admin.projects.addGalleryPhoto')}
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {(editingProject.galleryUrls ?? []).map((url, idx) => (
                      <div key={`${url}-${idx}`} className="relative group">
                        <img
                          src={url}
                          alt={`Gallery ${idx + 1}`}
                          className="w-16 h-12 object-cover border border-[var(--line)]/50"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setEditingProject({
                              ...editingProject,
                              galleryUrls: (
                                editingProject.galleryUrls ?? []
                              ).filter((_, i) => i !== idx),
                            })
                          }
                          className="absolute -top-1.5 -end-1.5 w-5 h-5 bg-red-600 text-white flex items-center justify-center rounded-full cursor-pointer"
                        >
                          <X size={11} />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-[var(--line)]/40">
                <label className="inline-flex items-center gap-2 text-xs text-neutral-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(editingProject.detailsPending)}
                    onChange={(e) =>
                      setEditingProject({
                        ...editingProject,
                        detailsPending: e.target.checked,
                      })
                    }
                    className="accent-[var(--accent-gold)]"
                  />
                  <span>{t('admin.projects.detailsPendingToggle')}</span>
                </label>

                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      setEditingProject({
                        ...editingProject,
                        translationStatus:
                          editingProject.translationStatus === 'reviewed'
                            ? 'draft'
                            : 'reviewed',
                      })
                    }
                    className={`px-3 py-2 border text-xs cursor-pointer ${
                      editingProject.translationStatus === 'reviewed'
                        ? 'border-emerald-500/60 text-emerald-300'
                        : 'border-amber-500/60 text-amber-300'
                    }`}
                  >
                    {editingProject.translationStatus === 'reviewed'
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
            {projects.map((p) => (
              <div
                key={p.id}
                className="border border-[var(--line)]/50 bg-[var(--panel-dark)] p-4 flex flex-col justify-between gap-3"
              >
                <div className="space-y-2">
                  {p.imageUrl && (
                    <img
                      src={p.imageUrl}
                      alt={p.name.en}
                      className="w-full h-32 object-cover border border-[var(--line)]/40"
                    />
                  )}
                  <div className="flex items-center justify-between text-[10px]">
                    <span className="text-[var(--accent-gold)]">{p.sector}</span>
                    <span
                      className={
                        p.translationStatus === 'reviewed'
                          ? 'text-emerald-300'
                          : 'text-amber-300'
                      }
                    >
                      {p.translationStatus === 'reviewed'
                        ? t('admin.common.published')
                        : t('admin.common.draft')}
                    </span>
                  </div>
                  <h4 className="text-sm font-bold text-[var(--white)]">
                    {p.name.en || p.name.ar}
                  </h4>
                  <div className="text-[11px] text-neutral-400 flex items-center gap-1.5" dir="ltr">
                    <MapPin size={12} className="text-[var(--accent-gold)]" />
                    <span>
                      {p.coordinates.lat.toFixed(3)}, {p.coordinates.lng.toFixed(3)}
                    </span>
                    {p.detailsPending && (
                      <span className="text-amber-300 ms-auto">
                        · {t('admin.projects.pendingBadge')}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--line)]/30">
                  <button
                    type="button"
                    onClick={() => {
                      setIsNewProj(false);
                      setEditingProject({ ...p });
                    }}
                    className="px-3 py-1 border border-[var(--line)] text-xs text-[var(--white)] hover:border-[var(--accent-gold)] cursor-pointer"
                  >
                    {t('admin.common.edit')}
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await deleteProject(p.id, p.name.en || p.id);
                      await onRefresh();
                    }}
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

      {subTab === 'sectors' && (
        <div className="space-y-4">
          {editingSector && (
            <form
              onSubmit={handleSaveSector}
              className="border border-[var(--accent-gold)]/60 bg-[var(--panel-dark)] p-6 space-y-4"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <label className="space-y-1">
                  <span className="text-neutral-400">Sector ID</span>
                  <input
                    type="text"
                    required
                    dir="ltr"
                    value={editingSector.id}
                    onChange={(e) =>
                      setEditingSector({ ...editingSector, id: e.target.value })
                    }
                    className="w-full bg-[var(--black)] border border-[var(--line)]/60 px-3 py-2 text-[var(--white)]"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-neutral-400">{t('admin.common.order')}</span>
                  <input
                    type="number"
                    dir="ltr"
                    value={editingSector.order ?? 1}
                    onChange={(e) =>
                      setEditingSector({
                        ...editingSector,
                        order: Number(e.target.value) || 1,
                      })
                    }
                    className="w-full bg-[var(--black)] border border-[var(--line)]/60 px-3 py-2 text-[var(--white)]"
                  />
                </label>
              </div>
              <TrilingualField
                label={t('admin.projects.sectorTitle')}
                value={editingSector.title}
                onChange={(title) =>
                  setEditingSector({ ...editingSector, title })
                }
              />
              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setEditingSector(null)}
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

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {sectors.map((sec) => (
              <div
                key={sec.id}
                className="border border-[var(--line)]/50 bg-[var(--panel-dark)] p-4 flex items-center justify-between gap-4"
              >
                <div>
                  <div className="text-xs text-[var(--accent-gold)]">{sec.id}</div>
                  <div className="text-sm font-bold text-[var(--white)]">
                    {sec.title.en} · {sec.title.ar}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingSector({ ...sec })}
                    className="px-3 py-1 border border-[var(--line)] text-xs text-[var(--white)] cursor-pointer"
                  >
                    {t('admin.common.edit')}
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await deleteSector(sec.id);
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

      <MediaPickerModal
        open={Boolean(pickerTarget)}
        assets={mediaAssets}
        onAssetsUpdated={onMediaAssetAdded}
        onClose={() => setPickerTarget(null)}
        onSelect={(url) => {
          if (!editingProject) return;
          if (pickerTarget === 'cover') {
            setEditingProject({ ...editingProject, imageUrl: url });
          } else if (pickerTarget === 'gallery') {
            setEditingProject({
              ...editingProject,
              galleryUrls: [...(editingProject.galleryUrls ?? []), url],
            });
          }
        }}
      />
    </div>
  );
};
