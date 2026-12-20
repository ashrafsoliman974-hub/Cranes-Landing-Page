import React, { useEffect, useState } from 'react';
import { Crop, Loader2, Upload, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { MediaAssetItem } from '../../lib/types';
import {
  replaceMediaWebp,
  uploadMediaWebp,
  type CropRectNormalized,
} from '../adminService';

interface MediaCropUploadModalProps {
  open: boolean;
  existingAsset?: MediaAssetItem | null;
  onClose: () => void;
  onUploaded: (asset: MediaAssetItem) => void;
}

type AspectPreset = 'free' | '16:9' | '4:3' | '3:4' | '1:1';

export const MediaCropUploadModal: React.FC<MediaCropUploadModalProps> = ({
  open,
  existingAsset,
  onClose,
  onUploaded,
}) => {
  const { t } = useTranslation();
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [naturalSize, setNaturalSize] = useState<{ w: number; h: number }>({
    w: 0,
    h: 0,
  });
  const [aspect, setAspect] = useState<AspectPreset>('free');
  const [crop, setCrop] = useState<CropRectNormalized>({
    x: 0,
    y: 0,
    width: 1,
    height: 1,
  });
  const [quality, setQuality] = useState<number>(84);
  const [maxWidth, setMaxWidth] = useState<number>(1920);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!file) {
      setPreviewUrl('');
      setNaturalSize({ w: 0, h: 0 });
      return;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  if (!open) return null;

  const applyAspectPreset = (preset: AspectPreset) => {
    setAspect(preset);
    if (preset === 'free' || !naturalSize.w || !naturalSize.h) {
      setCrop({ x: 0, y: 0, width: 1, height: 1 });
      return;
    }
    const [rw, rh] = preset.split(':').map(Number);
    const targetRatio = rw / rh;
    const imgRatio = naturalSize.w / naturalSize.h;
    if (imgRatio > targetRatio) {
      const wNorm = targetRatio / imgRatio;
      setCrop({ x: (1 - wNorm) / 2, y: 0, width: wNorm, height: 1 });
    } else {
      const hNorm = imgRatio / targetRatio;
      setCrop({ x: 0, y: (1 - hNorm) / 2, width: 1, height: hNorm });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) return;
    setError(null);
    setUploading(true);
    try {
      const asset = existingAsset
        ? await replaceMediaWebp({ existing: existingAsset, file, crop })
        : await uploadMediaWebp({
            file,
            crop,
            maxWidth,
            quality: quality / 100,
          });
      setFile(null);
      onUploaded(asset);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : t('admin.media.uploadFailed')
      );
    } finally {
      setUploading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[120] bg-black/80 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-2xl bg-[var(--panel-dark)] border border-[var(--line)] p-6 space-y-5 max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-[var(--line)]/40 pb-3">
          <div className="flex items-center gap-2">
            <Crop size={16} className="text-[var(--accent-gold)]" />
            <h3 className="text-sm font-bold text-[var(--white)]">
              {existingAsset
                ? t('admin.media.replaceTitle')
                : t('admin.media.uploadCropTitle')}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-neutral-400 hover:text-[var(--white)] cursor-pointer p-1"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <label className="block border border-dashed border-[var(--line)] p-5 text-center cursor-pointer hover:border-[var(--accent-gold)] transition-colors">
            <Upload size={20} className="mx-auto mb-2 text-[var(--accent-gold)]" />
            <span className="text-xs text-neutral-300">
              {file ? file.name : t('admin.media.selectFilePrompt')}
            </span>
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const picked = e.target.files?.[0] || null;
                setFile(picked);
                setCrop({ x: 0, y: 0, width: 1, height: 1 });
                setAspect('free');
              }}
            />
          </label>

          {previewUrl && (
            <>
              <div className="relative bg-black border border-[var(--line)]/50 overflow-hidden max-h-[300px] flex items-center justify-center">
                <div className="relative inline-block">
                  <img
                    src={previewUrl}
                    alt="Crop preview"
                    onLoad={(e) =>
                      setNaturalSize({
                        w: e.currentTarget.naturalWidth,
                        h: e.currentTarget.naturalHeight,
                      })
                    }
                    className="max-h-[280px] w-auto object-contain block"
                  />
                  {/* Crop Box Overlay */}
                  <div
                    style={{
                      left: `${crop.x * 100}%`,
                      top: `${crop.y * 100}%`,
                      width: `${crop.width * 100}%`,
                      height: `${crop.height * 100}%`,
                    }}
                    className="absolute border-2 border-[var(--accent-gold)] bg-[var(--accent-gold)]/10 pointer-events-none"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] text-neutral-400">
                  {t('admin.media.aspectLabel')}:
                </span>
                {(['free', '16:9', '4:3', '3:4', '1:1'] as AspectPreset[]).map(
                  (preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => applyAspectPreset(preset)}
                      className={`px-2.5 py-1 text-[11px] border cursor-pointer ${
                        aspect === preset
                          ? 'border-[var(--accent-gold)] text-[var(--accent-gold)]'
                          : 'border-[var(--line)]/50 text-neutral-300'
                      }`}
                    >
                      {preset}
                    </button>
                  )
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-[11px]">
                <label className="space-y-1">
                  <span className="text-neutral-400">X (%)</span>
                  <input
                    type="range"
                    min={0}
                    max={Math.round((1 - crop.width) * 100)}
                    value={Math.round(crop.x * 100)}
                    onChange={(e) =>
                      setCrop((prev) => ({
                        ...prev,
                        x: Number(e.target.value) / 100,
                      }))
                    }
                    className="w-full accent-[var(--accent-gold)]"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-neutral-400">Y (%)</span>
                  <input
                    type="range"
                    min={0}
                    max={Math.round((1 - crop.height) * 100)}
                    value={Math.round(crop.y * 100)}
                    onChange={(e) =>
                      setCrop((prev) => ({
                        ...prev,
                        y: Number(e.target.value) / 100,
                      }))
                    }
                    className="w-full accent-[var(--accent-gold)]"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-neutral-400">W (%)</span>
                  <input
                    type="range"
                    min={15}
                    max={Math.round((1 - crop.x) * 100)}
                    value={Math.round(crop.width * 100)}
                    onChange={(e) =>
                      setCrop((prev) => ({
                        ...prev,
                        width: Number(e.target.value) / 100,
                      }))
                    }
                    className="w-full accent-[var(--accent-gold)]"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-neutral-400">H (%)</span>
                  <input
                    type="range"
                    min={15}
                    max={Math.round((1 - crop.y) * 100)}
                    value={Math.round(crop.height * 100)}
                    onChange={(e) =>
                      setCrop((prev) => ({
                        ...prev,
                        height: Number(e.target.value) / 100,
                      }))
                    }
                    className="w-full accent-[var(--accent-gold)]"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <label className="space-y-1">
                  <span className="text-neutral-400">
                    WebP {t('admin.media.qualityLabel')} ({quality}%)
                  </span>
                  <input
                    type="range"
                    min={50}
                    max={98}
                    value={quality}
                    onChange={(e) => setQuality(Number(e.target.value))}
                    className="w-full accent-[var(--accent-gold)]"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-neutral-400">
                    {t('admin.media.maxWidthLabel')}
                  </span>
                  <select
                    value={maxWidth}
                    onChange={(e) => setMaxWidth(Number(e.target.value))}
                    className="w-full bg-[var(--black)] border border-[var(--line)]/60 px-2.5 py-1.5 text-xs text-[var(--white)]"
                  >
                    <option value={1280}>1280 px</option>
                    <option value={1600}>1600 px</option>
                    <option value={1920}>1920 px (HD)</option>
                    <option value={2560}>2560 px</option>
                  </select>
                </label>
              </div>
            </>
          )}

          {error && (
            <div className="text-xs text-red-400 border border-red-500/40 bg-red-950/30 p-2.5">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-[var(--line)]/40">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border border-[var(--line)] text-xs text-neutral-300 hover:text-[var(--white)] cursor-pointer"
            >
              {t('admin.common.cancel')}
            </button>
            <button
              type="submit"
              disabled={!file || uploading}
              className="inline-flex items-center gap-2 px-5 py-2 border border-[var(--accent-gold)] bg-[var(--accent-gold)] text-[var(--black)] text-xs font-semibold disabled:opacity-50 cursor-pointer"
            >
              {uploading && <Loader2 size={13} className="animate-spin" />}
              <span>{t('admin.media.convertUploadWebp')}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
