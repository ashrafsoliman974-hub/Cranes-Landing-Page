export interface SavedLiftConfig {
  id: string;
  name: string;
  loadWeightT: number;
  radiusM: number;
  boomHeightM: number;
  riggingAllowance: number;
  craneId?: string;
  craneLabel?: string;
  isFavorite: boolean;
  createdAtMs: number;
}

export interface PersistedLiftInputs {
  loadWeightT: number;
  radiusM: number;
  boomHeightM: number;
  riggingAllowance: number;
}

const SAVED_CONFIGS_KEY = 'egypt_cranes_saved_lifts_v1';
const FAVORITE_CRANES_KEY = 'egypt_cranes_favorite_models_v1';
const LAST_INPUTS_KEY = 'egypt_cranes_last_lift_inputs_v1';

const MAX_SAVED_CONFIGS = 30;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function isValidNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function sanitizeAllowance(value: unknown): number {
  if (value === 0 || value === 0.1 || value === 0.2 || value === 0.15) {
    return value;
  }
  return 0.1;
}

export function generateSavedConfigId(): string {
  return `lift-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function loadSavedConfigs(): SavedLiftConfig[] {
  try {
    const raw = window.localStorage.getItem(SAVED_CONFIGS_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    return parsed
      .filter((entry): entry is Record<string, unknown> => {
        return (
          Boolean(entry) &&
          typeof entry === 'object' &&
          typeof (entry as Record<string, unknown>).id === 'string' &&
          typeof (entry as Record<string, unknown>).name === 'string' &&
          isValidNumber((entry as Record<string, unknown>).loadWeightT) &&
          isValidNumber((entry as Record<string, unknown>).radiusM) &&
          isValidNumber((entry as Record<string, unknown>).boomHeightM)
        );
      })
      .map((entry) => ({
        id: String(entry.id),
        name: String(entry.name).trim().slice(0, 80) || 'Saved Lift',
        loadWeightT: clamp(Number(entry.loadWeightT), 1, 800),
        radiusM: clamp(Number(entry.radiusM), 4, 85),
        boomHeightM: clamp(Number(entry.boomHeightM), 8, 120),
        riggingAllowance: sanitizeAllowance(entry.riggingAllowance),
        craneId:
          typeof entry.craneId === 'string' && entry.craneId.trim()
            ? entry.craneId.trim()
            : undefined,
        craneLabel:
          typeof entry.craneLabel === 'string' && entry.craneLabel.trim()
            ? entry.craneLabel.trim()
            : undefined,
        isFavorite: Boolean(entry.isFavorite),
        createdAtMs: isValidNumber(entry.createdAtMs)
          ? Number(entry.createdAtMs)
          : Date.now(),
      }))
      .slice(0, MAX_SAVED_CONFIGS);
  } catch {
    return [];
  }
}

export function persistSavedConfigs(configs: SavedLiftConfig[]): void {
  try {
    window.localStorage.setItem(
      SAVED_CONFIGS_KEY,
      JSON.stringify(configs.slice(0, MAX_SAVED_CONFIGS))
    );
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

export function loadFavoriteCraneIds(): string[] {
  try {
    const raw = window.localStorage.getItem(FAVORITE_CRANES_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return Array.from(
      new Set(
        parsed.filter(
          (id): id is string => typeof id === 'string' && id.trim().length > 0
        )
      )
    );
  } catch {
    return [];
  }
}

export function persistFavoriteCraneIds(ids: string[]): void {
  try {
    window.localStorage.setItem(
      FAVORITE_CRANES_KEY,
      JSON.stringify(Array.from(new Set(ids)))
    );
  } catch {
    // Ignore storage errors
  }
}

export function loadLastInputs(): PersistedLiftInputs | null {
  try {
    const raw = window.localStorage.getItem(LAST_INPUTS_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    const obj = parsed as Record<string, unknown>;
    if (
      !isValidNumber(obj.loadWeightT) ||
      !isValidNumber(obj.radiusM) ||
      !isValidNumber(obj.boomHeightM)
    ) {
      return null;
    }
    return {
      loadWeightT: clamp(Number(obj.loadWeightT), 1, 800),
      radiusM: clamp(Number(obj.radiusM), 4, 85),
      boomHeightM: clamp(Number(obj.boomHeightM), 8, 120),
      riggingAllowance: sanitizeAllowance(obj.riggingAllowance),
    };
  } catch {
    return null;
  }
}

export function persistLastInputs(inputs: PersistedLiftInputs): void {
  try {
    window.localStorage.setItem(LAST_INPUTS_KEY, JSON.stringify(inputs));
  } catch {
    // Ignore storage errors
  }
}
