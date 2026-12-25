import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  FolderKanban,
  Loader2,
  Radio,
  RefreshCw,
  Truck,
  XCircle,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { auth } from '../../lib/firebase';
import type { FleetItem, ProjectItem } from '../../lib/types';
import {
  deleteFleetItem,
  deleteProject,
  saveFleetItem,
  saveProject,
} from '../adminService';

type SyncEntity = 'project' | 'fleet';
type SyncOperation = 'create' | 'update' | 'delete';
type SyncStatus = 'pending' | 'synced' | 'failed' | 'dismissed';

interface WidgetEventRecord {
  id: string;
  receivedAt: string;
  entity: SyncEntity;
  operation: SyncOperation;
  targetDocId: string;
  label: string;
  source: 'webhook' | 'test';
  status: SyncStatus;
  payload: ProjectItem | FleetItem | null;
  error?: string;
}

interface WidgetStats {
  total: number;
  pending: number;
  synced: number;
  failed: number;
  dismissed: number;
}

interface WidgetResponse {
  ok: boolean;
  configured: boolean;
  projectId: string;
  dataset: string;
  events: WidgetEventRecord[];
  stats: WidgetStats;
  error?: string;
}

export interface SanitySyncWidgetProps {
  onOpenMonitor: () => void;
  onRefreshAll: () => Promise<void>;
  onPendingCountChange?: (count: number) => void;
}

const POLL_MS = 8000;

function formatShortTime(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '—';
  const hh = String(dt.getHours()).padStart(2, '0');
  const mm = String(dt.getMinutes()).padStart(2, '0');
  const ss = String(dt.getSeconds()).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

export const SanitySyncWidget: React.FC<SanitySyncWidgetProps> = ({
  onOpenMonitor,
  onRefreshAll,
  onPendingCountChange,
}) => {
  const { t } = useTranslation();
  const [configured, setConfigured] = useState(false);
  const [projectId, setProjectId] = useState('3l3n1035');
  const [dataset, setDataset] = useState('production');
  const [events, setEvents] = useState<WidgetEventRecord[]>([]);
  const [stats, setStats] = useState<WidgetStats>({
    total: 0,
    pending: 0,
    synced: 0,
    failed: 0,
    dismissed: 0,
  });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [liveOn, setLiveOn] = useState(true);
  const [lastUpdated, setLastUpdated] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [syncingId, setSyncingId] = useState<string | null>(null);

  const authFetch = useCallback(
    async (input: string, init: RequestInit = {}): Promise<Response> => {
      const user = auth.currentUser;
      if (!user) throw new Error('Not signed in');
      const token = await user.getIdToken();
      const headers = new Headers(init.headers);
      headers.set('Authorization', `Bearer ${token}`);
      if (init.body && !headers.has('Content-Type')) {
        headers.set('Content-Type', 'application/json');
      }
      return fetch(input, { ...init, headers });
    },
    []
  );

  const fetchStatus = useCallback(
    async (silent = false) => {
      if (!silent) setRefreshing(true);
      setErrorMsg(null);
      try {
        const resp = await authFetch('/api/admin/sanity-sync/events');
        const data = (await resp.json()) as WidgetResponse;
        if (!resp.ok || !data.ok) {
          throw new Error(data.error || `HTTP ${resp.status}`);
        }
        setConfigured(Boolean(data.configured));
        setProjectId(data.projectId || '3l3n1035');
        setDataset(data.dataset || 'production');
        setEvents(Array.isArray(data.events) ? data.events.slice(0, 4) : []);
        const nextStats = data.stats ?? {
          total: 0,
          pending: 0,
          synced: 0,
          failed: 0,
          dismissed: 0,
        };
        setStats(nextStats);
        onPendingCountChange?.(nextStats.pending);
        setLastUpdated(formatShortTime(new Date().toISOString()));
      } catch (err) {
        setErrorMsg(
          err instanceof Error ? err.message : t('errors.unexpected')
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [authFetch, onPendingCountChange, t]
  );

  useEffect(() => {
    void fetchStatus(false);
  }, [fetchStatus]);

  useEffect(() => {
    if (!liveOn) return;
    const id = window.setInterval(() => {
      void fetchStatus(true);
    }, POLL_MS);
    return () => window.clearInterval(id);
  }, [liveOn, fetchStatus]);

  const handleQuickSync = async (ev: WidgetEventRecord) => {
    setSyncingId(ev.id);
    setErrorMsg(null);
    try {
      if (ev.operation === 'delete') {
        if (ev.entity === 'fleet') {
          await deleteFleetItem(ev.targetDocId, ev.label);
        } else {
          await deleteProject(ev.targetDocId, ev.label);
        }
      } else {
        if (!ev.payload) throw new Error('Missing payload');
        const isNew = ev.operation === 'create';
        if (ev.entity === 'fleet') {
          await saveFleetItem(ev.payload as FleetItem, isNew);
        } else {
          await saveProject(ev.payload as ProjectItem, isNew);
        }
      }

      await authFetch(
        `/api/admin/sanity-sync/events/${encodeURIComponent(ev.id)}/status`,
        {
          method: 'POST',
          body: JSON.stringify({ status: 'synced' }),
        }
      );
      await fetchStatus(true);
      await onRefreshAll();
    } catch (err) {
      const msg = err instanceof Error ? err.message : t('errors.unexpected');
      try {
        await authFetch(
          `/api/admin/sanity-sync/events/${encodeURIComponent(ev.id)}/status`,
          {
            method: 'POST',
            body: JSON.stringify({ status: 'failed', error: msg }),
          }
        );
      } catch {
        // Ignore secondary status update failure
      }
      await fetchStatus(true);
      setErrorMsg(msg);
    } finally {
      setSyncingId(null);
    }
  };

  return (
    <section
      aria-label={t('admin.sanitySync.widget.title')}
      className="border border-[var(--line)]/50 bg-[var(--panel-dark)]"
    >
      {/* Widget Header */}
      <div className="px-5 py-4 border-b border-[var(--line)]/40 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <span
            className={`w-2.5 h-2.5 rounded-full shrink-0 ${
              stats.failed > 0
                ? 'bg-red-400 shadow-[0_0_8px_rgba(248,113,113,0.75)]'
                : stats.pending > 0
                ? 'bg-[var(--accent-gold)] shadow-[0_0_8px_rgba(220,172,63,0.75)] animate-pulse'
                : liveOn
                ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.75)] animate-pulse'
                : 'bg-neutral-500'
            }`}
          />
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-[var(--white)] flex flex-wrap items-center gap-2">
              <span>{t('admin.sanitySync.widget.title')}</span>
              <span className="text-[10px] font-mono font-normal text-neutral-400">
                {projectId} / {dataset}
              </span>
            </h2>
            <p className="text-[11px] text-neutral-400 mt-0.5">
              {configured
                ? t('admin.sanitySync.secretConfigured')
                : t('admin.sanitySync.secretMissing')}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setLiveOn((v) => !v)}
            className={`px-2.5 py-1 text-[11px] border transition-colors flex items-center gap-1.5 cursor-pointer ${
              liveOn
                ? 'border-emerald-500/50 bg-emerald-500/10 text-emerald-400'
                : 'border-[var(--line)]/60 text-neutral-400 hover:text-[var(--white)]'
            }`}
          >
            <Radio size={12} />
            <span>
              {liveOn
                ? t('admin.sanitySync.widget.live')
                : t('admin.sanitySync.widget.paused')}
            </span>
          </button>
          <button
            type="button"
            onClick={() => void fetchStatus(false)}
            disabled={refreshing}
            className="p-1.5 border border-[var(--line)]/60 text-neutral-300 hover:border-[var(--accent-gold)] hover:text-[var(--white)] transition-colors disabled:opacity-50 cursor-pointer"
            aria-label={t('admin.sanitySync.refresh')}
            title={t('admin.sanitySync.refresh')}
          >
            <RefreshCw size={13} className={refreshing ? 'animate-spin' : ''} />
          </button>
          <button
            type="button"
            onClick={onOpenMonitor}
            className="px-3 py-1.5 text-[11px] font-semibold bg-[var(--accent-gold)] text-black hover:opacity-90 transition-opacity flex items-center gap-1.5 cursor-pointer"
          >
            <span>{t('admin.sanitySync.widget.openMonitor')}</span>
            <ArrowRight size={12} className="rtl:rotate-180" />
          </button>
        </div>
      </div>

      {/* Inline Error Banner */}
      {errorMsg && (
        <div className="px-5 py-2 bg-red-950/40 border-b border-red-800/50 text-red-300 text-[11px] flex items-center gap-2">
          <AlertTriangle size={13} className="shrink-0" />
          <span className="truncate">{errorMsg}</span>
        </div>
      )}

      {/* Compact Metrics Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 border-b border-[var(--line)]/40 divide-y sm:divide-y-0 sm:divide-x rtl:sm:divide-x-reverse divide-[var(--line)]/40">
        <div className="px-5 py-3">
          <div className="text-[10px] uppercase tracking-wider text-neutral-400">
            {t('admin.sanitySync.stats.total')}
          </div>
          <div className="text-lg font-bold text-[var(--white)] tabular-nums mt-0.5">
            {stats.total}
          </div>
        </div>
        <div className="px-5 py-3">
          <div className="text-[10px] uppercase tracking-wider text-neutral-400">
            {t('admin.sanitySync.stats.pending')}
          </div>
          <div className="text-lg font-bold text-[var(--accent-gold)] tabular-nums mt-0.5">
            {stats.pending}
          </div>
        </div>
        <div className="px-5 py-3">
          <div className="text-[10px] uppercase tracking-wider text-neutral-400">
            {t('admin.sanitySync.stats.synced')}
          </div>
          <div className="text-lg font-bold text-emerald-400 tabular-nums mt-0.5">
            {stats.synced}
          </div>
        </div>
        <div className="px-5 py-3">
          <div className="text-[10px] uppercase tracking-wider text-neutral-400">
            {t('admin.sanitySync.stats.failed')}
          </div>
          <div className="text-lg font-bold text-red-400 tabular-nums mt-0.5">
            {stats.failed}
          </div>
        </div>
      </div>

      {/* Latest 4 Events Feed */}
      <div className="px-5 py-3">
        {loading ? (
          <div className="py-5 flex items-center justify-center gap-2 text-xs text-neutral-400">
            <Loader2 size={14} className="animate-spin text-[var(--accent-gold)]" />
            <span>{t('admin.common.loadingData')}</span>
          </div>
        ) : events.length === 0 ? (
          <div className="py-4 flex flex-wrap items-center justify-between gap-2 text-xs text-neutral-400">
            <span>{t('admin.sanitySync.widget.empty')}</span>
            {lastUpdated && (
              <span className="text-[11px] font-mono tabular-nums">
                {t('admin.sanitySync.lastUpdated')}: {lastUpdated}
              </span>
            )}
          </div>
        ) : (
          <div className="divide-y divide-[var(--line)]/30">
            {events.map((ev) => {
              const isPending = ev.status === 'pending' || ev.status === 'failed';
              return (
                <div
                  key={ev.id}
                  className="py-2.5 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {ev.entity === 'fleet' ? (
                      <Truck size={14} className="text-[var(--accent-gold)] shrink-0" />
                    ) : (
                      <FolderKanban
                        size={14}
                        className="text-[var(--accent-gold)] shrink-0"
                      />
                    )}
                    <span className="font-medium text-[var(--white)] truncate">
                      {ev.label}
                    </span>
                    <span className="hidden sm:inline text-[10px] font-mono uppercase px-1.5 py-0.5 border border-[var(--line)]/60 text-neutral-400 shrink-0">
                      {ev.operation}
                    </span>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <span className="hidden md:inline text-[11px] font-mono text-neutral-400 tabular-nums">
                      {formatShortTime(ev.receivedAt)}
                    </span>
                    {ev.status === 'synced' ? (
                      <CheckCircle2 size={14} className="text-emerald-400" />
                    ) : ev.status === 'failed' ? (
                      <XCircle size={14} className="text-red-400" />
                    ) : (
                      <Clock size={14} className="text-[var(--accent-gold)]" />
                    )}
                    {isPending && (
                      <button
                        type="button"
                        onClick={() => void handleQuickSync(ev)}
                        disabled={syncingId !== null}
                        className="px-2 py-0.5 text-[11px] font-semibold bg-[var(--accent-gold)] text-black hover:opacity-90 disabled:opacity-40 flex items-center gap-1 cursor-pointer"
                      >
                        {syncingId === ev.id && (
                          <Loader2 size={10} className="animate-spin" />
                        )}
                        <span>{t('admin.sanitySync.widget.quickSync')}</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
            {lastUpdated && (
              <div className="pt-2 flex items-center justify-between text-[10px] text-neutral-400">
                <span>{t('admin.sanitySync.widget.showingRecent')}</span>
                <span className="font-mono tabular-nums">
                  {t('admin.sanitySync.lastUpdated')}: {lastUpdated}
                </span>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
};
