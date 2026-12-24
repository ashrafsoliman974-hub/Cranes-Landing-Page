import React, { useMemo, useState } from 'react';
import { Star, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { SavedLiftConfig } from '../lib/liftStorage';
import type { FleetItem } from '../lib/types';
import { ArrowIcon } from './Icons';
import { useLanguageSwitch } from './LanguageRouter';

interface SavedLiftConfigsProps {
  configs: SavedLiftConfig[];
  favoriteCraneIds: string[];
  fleetItems: FleetItem[];
  activeConfigId: string | null;
  onLoadConfig: (config: SavedLiftConfig) => void;
  onToggleConfigFavorite: (id: string) => void;
  onDeleteConfig: (id: string) => void;
  onPreviewFavoriteCrane: (craneId: string) => void;
  onToggleCraneFavorite: (craneId: string) => void;
}

type SavedFilter = 'all' | 'favorites';

export const SavedLiftConfigs: React.FC<SavedLiftConfigsProps> = ({
  configs,
  favoriteCraneIds,
  fleetItems,
  activeConfigId,
  onLoadConfig,
  onToggleConfigFavorite,
  onDeleteConfig,
  onPreviewFavoriteCrane,
  onToggleCraneFavorite,
}) => {
  const { t } = useTranslation();
  const { currentLang } = useLanguageSwitch();
  const isRtl = currentLang === 'ar';
  const [filter, setFilter] = useState<SavedFilter>('all');

  const favoriteCranes = useMemo(
    () =>
      favoriteCraneIds
        .map((id) => fleetItems.find((item) => item.id === id))
        .filter((item): item is FleetItem => Boolean(item)),
    [favoriteCraneIds, fleetItems]
  );

  const visibleConfigs = useMemo(() => {
    const base =
      filter === 'favorites'
        ? configs.filter((cfg) => cfg.isFavorite)
        : configs;
    return [...base].sort((a, b) => {
      if (a.isFavorite !== b.isFavorite) return a.isFavorite ? -1 : 1;
      return b.createdAtMs - a.createdAtMs;
    });
  }, [configs, filter]);

  const favoriteCount = useMemo(
    () => configs.filter((c) => c.isFavorite).length,
    [configs]
  );

  return (
    <div className="border-t border-[var(--line)]/40 pt-8 space-y-6">
      {/* Header + Filter Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <h3 className="text-base font-bold text-[var(--white)]">
            {t('calculator.saved.title')}
          </h3>
          <span className="text-xs text-neutral-400 tabular-nums">
            {t('calculator.saved.count', { count: configs.length })}
          </span>
        </div>

        {configs.length > 0 && (
          <div className="inline-flex items-center border border-[var(--line)]/50">
            <button
              type="button"
              onClick={() => setFilter('all')}
              className={`px-3 py-1.5 text-xs transition-colors cursor-pointer whitespace-nowrap ${
                filter === 'all'
                  ? 'bg-[var(--accent-gold)] text-[var(--black)] font-semibold'
                  : 'text-neutral-300 hover:text-[var(--white)]'
              }`}
            >
              {t('calculator.saved.filterAll')}
            </button>
            <button
              type="button"
              onClick={() => setFilter('favorites')}
              className={`px-3 py-1.5 text-xs transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
                filter === 'favorites'
                  ? 'bg-[var(--accent-gold)] text-[var(--black)] font-semibold'
                  : 'text-neutral-300 hover:text-[var(--white)]'
              }`}
            >
              {t('calculator.saved.filterFavorites')} ({favoriteCount})
            </button>
          </div>
        )}
      </div>

      {/* Favorite Crane Models Quick Strip */}
      {favoriteCranes.length > 0 && (
        <div className="space-y-2">
          <div className="text-[11px] text-neutral-400">
            {t('calculator.saved.favoriteCranesLabel')}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {favoriteCranes.map((crane) => (
              <div
                key={crane.id}
                className="inline-flex items-center border border-[var(--line)]/55 bg-[var(--black)]/40"
              >
                <button
                  type="button"
                  onClick={() => onPreviewFavoriteCrane(crane.id)}
                  className="inline-flex items-center gap-2 px-3 py-2 text-xs text-[var(--white)] hover:text-[var(--accent-gold)] transition-colors cursor-pointer whitespace-nowrap"
                  dir="ltr"
                >
                  <Star
                    size={12}
                    className="text-[var(--accent-gold)] fill-[var(--accent-gold)] shrink-0"
                    aria-hidden="true"
                  />
                  <span className="font-medium">
                    {crane.brand} {crane.model}
                  </span>
                  <span className="text-neutral-400 font-mono tabular-nums">
                    {crane.capacity}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => onToggleCraneFavorite(crane.id)}
                  aria-label={t('calculator.saved.unfavoriteCrane', {
                    model: `${crane.brand} ${crane.model}`,
                  })}
                  className="px-2 py-2 border-s border-[var(--line)]/40 text-neutral-400 hover:text-red-300 transition-colors cursor-pointer"
                >
                  <Trash2 size={12} />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Saved Lift Configurations Grid */}
      {visibleConfigs.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {visibleConfigs.map((cfg) => {
            const isActive = activeConfigId === cfg.id;
            return (
              <article
                key={cfg.id}
                className={`border p-4 flex flex-col justify-between gap-4 transition-colors ${
                  isActive
                    ? 'border-[var(--accent-gold)] bg-[var(--accent-gold)]/[0.04]'
                    : 'border-[var(--line)]/45 bg-[var(--black)]/35'
                }`}
              >
                <div className="space-y-2 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <h4 className="text-sm font-semibold text-[var(--white)] truncate">
                      {cfg.name}
                    </h4>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => onToggleConfigFavorite(cfg.id)}
                        aria-label={
                          cfg.isFavorite
                            ? t('calculator.saved.removeFavorite')
                            : t('calculator.saved.addFavorite')
                        }
                        title={
                          cfg.isFavorite
                            ? t('calculator.saved.removeFavorite')
                            : t('calculator.saved.addFavorite')
                        }
                        className="inline-flex items-center justify-center w-8 h-8 text-neutral-400 hover:text-[var(--accent-gold)] transition-colors cursor-pointer"
                      >
                        <Star
                          size={14}
                          className={
                            cfg.isFavorite
                              ? 'text-[var(--accent-gold)] fill-[var(--accent-gold)]'
                              : ''
                          }
                        />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteConfig(cfg.id)}
                        aria-label={t('calculator.saved.delete')}
                        title={t('calculator.saved.delete')}
                        className="inline-flex items-center justify-center w-8 h-8 text-neutral-400 hover:text-red-300 transition-colors cursor-pointer"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>

                  <div
                    className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-neutral-300 font-mono tabular-nums"
                    dir="ltr"
                  >
                    <span>{cfg.loadWeightT}t</span>
                    <span aria-hidden="true" className="text-neutral-600">·</span>
                    <span>R {cfg.radiusM}m</span>
                    <span aria-hidden="true" className="text-neutral-600">·</span>
                    <span>H {cfg.boomHeightM}m</span>
                    <span aria-hidden="true" className="text-neutral-600">·</span>
                    <span>+{Math.round(cfg.riggingAllowance * 100)}%</span>
                  </div>

                  {cfg.craneLabel && (
                    <div
                      className="text-xs text-[var(--accent-gold)] truncate"
                      dir="ltr"
                    >
                      {cfg.craneLabel}
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--line)]/25">
                  <button
                    type="button"
                    onClick={() => onLoadConfig(cfg)}
                    className="inline-flex items-center gap-2 text-xs text-[var(--white)] hover:text-[var(--accent-gold)] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <span>
                      {isActive
                        ? t('calculator.saved.loadedLabel')
                        : t('calculator.saved.loadBtn')}
                    </span>
                    <ArrowIcon direction="end" isRtl={isRtl} size={12} />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <p className="text-xs text-neutral-400 leading-relaxed">
          {configs.length > 0 && filter === 'favorites'
            ? t('calculator.saved.emptyFavorites')
            : t('calculator.saved.empty')}
        </p>
      )}
    </div>
  );
};
