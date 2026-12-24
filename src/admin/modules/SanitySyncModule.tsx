import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock,
  Code2,
  Copy,
  FlaskConical,
  FolderKanban,
  Loader2,
  Radio,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Truck,
  X,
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

interface SyncEventRecord {
  id: string;
  receivedAt: string;
  sanityDocumentId: string;
  sanityType: string;
  sanityRevision?: string;
  entity: SyncEntity;
  operation: SyncOperation;
  targetDocId: string;
  label: string;
  signatureVerified: boolean;
  source: 'webhook' | 'test';
  status: SyncStatus;
  payload: ProjectItem | FleetItem | null;
  syncedAt?: string;
  syncedByEmail?: string;
  error?: string;
}

interface SyncStats {
  total: number;
  pending: number;
  synced: number;
  failed: number;
  dismissed: number;
}

interface EventsResponse {
  ok: boolean;
  configured: boolean;
  projectId: string;
  dataset: string;
  webhookPath: string;
  events: SyncEventRecord[];
  stats: SyncStats;
  error?: string;
}

interface Props {
  onRefreshAll: () => Promise<void>;
  onPendingCountChange?: (count: number) => void;
}

const POLL_INTERVAL_MS = 5000;
const GROQ_FILTER = '_type in ["project", "fleetItem", "fleet", "crane"]';

function formatTime(iso: string | undefined): string {
  if (!iso) return '—';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '—';
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  const hh = String(dt.getHours()).padStart(2, '0');
  const mm = String(dt.getMinutes()).padStart(2, '0');
  const ss = String(dt.getSeconds()).padStart(2, '0');
  return `${y}-${m}-${d} ${hh}:${mm}:${ss}`;
}

export const SanitySyncModule: React.FC<Props> = ({
  onRefreshAll,
  onPendingCountChange,
}) => {
  const { t } = useTranslation();
  const [events, setEvents] = useState<SyncEventRecord[]>([]);
  const [stats, setStats] = useState<SyncStats>({
    total: 0,
    pending: 0,
    synced: 0,
    failed: 0,
    dismissed: 0,
  });
  const [configured, setConfigured] = useState(false);
  const [projectId, setProjectId] = useState('3l3n1035');
  const [dataset, setDataset] = useState('production');
  const [webhookPath, setWebhookPath] = useState('/api/webhooks/sanity');

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [autoPoll, setAutoPoll] = useState(true);
  const [lastUpdated, setLastUpdated] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const [statusFilter, setStatusFilter] = useState<'all' | SyncStatus>('all');
  const [entityFilter, setEntityFilter] = useState<'all' | SyncEntity>('all');
  const [busyEventId, setBusyEventId] = useState<string | null>(null);
  const [bulkSyncing, setBulkSyncing] = useState(false);
  const [simulatingEntity, setSimulatingEntity] = useState<SyncEntity | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [inspectedEvent, setInspectedEvent] = useState<SyncEventRecord | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 3500);
  }, []);

  const authFetch = useCallback(
    async (input: string, init: RequestInit = {}): Promise<Response> => {
      const user = auth.currentUser;
      if (!user) {
        throw new Error('Not signed in');
      }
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

  const fetchEvents = useCallback(
    async (silent = false) => {
      if (!silent) setRefreshing(true);
      setErrorMsg(null);
      try {
        const resp = await authFetch('/api/admin/sanity-sync/events');
        const data = (await resp.json()) as EventsResponse;
        if (!resp.ok || !data.ok) {
          throw new Error(data.error || `Request failed (${resp.status})`);
        }
        setConfigured(Boolean(data.configured));
        setProjectId(data.projectId || '3l3n1035');
        setDataset(data.dataset || 'production');
        setWebhookPath(data.webhookPath || '/api/webhooks/sanity');
        setEvents(Array.isArray(data.events) ? data.events : []);
        const nextStats = data.stats ?? {
          total: 0,
          pending: 0,
          synced: 0,
          failed: 0,
          dismissed: 0,
        };
        setStats(nextStats);
        onPendingCountChange?.(nextStats.pending);
        setLastUpdated(formatTime(new Date().toISOString()));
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
    void fetchEvents(false);
  }, [fetchEvents]);

  useEffect(() => {
    if (!autoPoll) return;
    const id = window.setInterval(() => {
      void fetchEvents(true);
    }, POLL_INTERVAL_MS);
    return () => window.clearInterval(id);
  }, [autoPoll, fetchEvents]);

  const webhookUrl = useMemo(() => {
    if (typeof window === 'undefined') return webhookPath;
    return `${window.location.origin}${webhookPath}`;
  }, [webhookPath]);

  const handleCopy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? null : prev));
      }, 2000);
    } catch {
      showToast(t('admin.sanitySync.copyFailed'));
    }
  };

  const updateEventStatusRemote = useCallback(
    async (id: string, status: SyncStatus, error?: string) => {
      await authFetch(`/api/admin/sanity-sync/events/${encodeURIComponent(id)}/status`, {
        method: 'POST',
        body: JSON.stringify({ status, error }),
      });
    },
    [authFetch]
  );

  const commitSingleEvent = useCallback(
    async (ev: SyncEventRecord): Promise<boolean> => {
      if (ev.operation === 'delete') {
        if (ev.entity === 'fleet') {
          await deleteFleetItem(ev.targetDocId, ev.label);
        } else {
          await deleteProject(ev.targetDocId, ev.label);
        }
        return true;
      }

      if (!ev.payload) {
        throw new Error('Missing normalized payload');
      }

      const isNew = ev.operation === 'create';
      if (ev.entity === 'fleet') {
        await saveFleetItem(ev.payload as FleetItem, isNew);
      } else {
        await saveProject(ev.payload as ProjectItem, isNew);
      }
      return true;
    },
    []
  );

  const handleSyncOne = async (ev: SyncEventRecord) => {
    setBusyEventId(ev.id);
    setErrorMsg(null);
    try {
      await commitSingleEvent(ev);
      await updateEventStatusRemote(ev.id, 'synced');
      await fetchEvents(true);
      await onRefreshAll();
      showToast(t('admin.sanitySync.syncSuccess', { id: ev.targetDocId }));
    } catch (err) {
      const msg = err instanceof Error ? err.message : t('errors.unexpected');
      try {
        await updateEventStatusRemote(ev.id, 'failed', msg);
      } catch {
        // Ignore secondary status update failure
      }
      await fetchEvents(true);
      setErrorMsg(msg);
    } finally {
      setBusyEventId(null);
    }
  };

  const handleSyncAllPending = async () => {
    const pendingList = events.filter(
      (ev) => ev.status === 'pending' || ev.status === 'failed'
    );
    if (pendingList.length === 0) return;

    setBulkSyncing(true);
    setErrorMsg(null);
    let syncedCount = 0;
    let failedCount = 0;

    for (const ev of pendingList) {
      try {
        await commitSingleEvent(ev);
        await updateEventStatusRemote(ev.id, 'synced');
        syncedCount += 1;
      } catch (err) {
        const msg = err instanceof Error ? err.message : t('errors.unexpected');
        try {
          await updateEventStatusRemote(ev.id, 'failed', msg);
        } catch {
          // Ignore secondary status failure
        }
        failedCount += 1;
      }
    }

    await fetchEvents(true);
    await onRefreshAll();
    setBulkSyncing(false);
    showToast(
      t('admin.sanitySync.bulkSyncDone', {
        synced: syncedCount,
        failed: failedCount,
      })
    );
  };

  const handleSimulate = async (entity: SyncEntity) => {
    setSimulatingEntity(entity);
    setErrorMsg(null);
    try {
      const resp = await authFetch('/api/admin/sanity-sync/test', {
        method: 'POST',
        body: JSON.stringify({ entity, operation: 'create' }),
      });
      if (!resp.ok) {
        throw new Error(`Simulation failed (${resp.status})`);
      }
      await fetchEvents(true);
      showToast(t('admin.sanitySync.testQueued'));
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : t('errors.unexpected')
      );
    } finally {
      setSimulatingEntity(null);
    }
  };

  const handleDeleteEvent = async (id: string) => {
    setBusyEventId(id);
    setErrorMsg(null);
    try {
      const resp = await authFetch(
        `/api/admin/sanity-sync/events/${encodeURIComponent(id)}`,
        { method: 'DELETE' }
      );
      if (!resp.ok) {
        throw new Error(`Delete failed (${resp.status})`);
      }
      await fetchEvents(true);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : t('errors.unexpected')
      );
    } finally {
      setBusyEventId(null);
    }
  };

  const handleClearResolved = async () => {
    setErrorMsg(null);
    try {
      const resp = await authFetch('/api/admin/sanity-sync/clear-resolved', {
        method: 'POST',
      });
      if (!resp.ok) {
        throw new Error(`Clear failed (${resp.status})`);
      }
      await fetchEvents(true);
      showToast(t('admin.sanitySync.clearedResolved'));
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : t('errors.unexpected')
      );
    }
  };

  const filteredEvents = useMemo(() => {
    return events.filter((ev) => {
      if (statusFilter !== 'all' && ev.status !== statusFilter) return false;
      if (entityFilter !== 'all' && ev.entity !== entityFilter) return false;
      return true;
    });
  }, [events, statusFilter, entityFilter]);

  const statusBadge = (status: SyncStatus) => {
    if (status === 'synced') {
      return (
        <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-emerald-400">
          <CheckCircle2 size={13} />
          {t('admin.sanitySync.status.synced')}
        </span>
      );
    }
    if (status === 'failed') {
      return (
        <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-red-400">
          <XCircle size={13} />
          {t('admin.sanitySync.status.failed')}
        </span>
      );
    }
    if (status === 'dismissed') {
      return (
        <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-neutral-400">
          <X size={13} />
          {t('admin.sanitySync.status.dismissed')}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[var(--accent-gold)]">
        <Clock size={13} />
        {t('admin.sanitySync.status.pending')}
      </span>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 border-b border-[var(--line)]/50 pb-5">
        <div>
          <h2 className="text-xl font-bold text-[var(--white)] flex items-center gap-2.5">
            <Radio
              size={18}
              className={
                autoPoll
                  ? 'text-emerald-400 animate-pulse'
                  : 'text-[var(--accent-gold)]'
              }
            />
            <span>{t('admin.sanitySync.title')}</span>
          </h2>
          <p className="text-xs text-neutral-400 mt-1">
            {t('admin.sanitySync.subtitle')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {lastUpdated && (
            <span className="text-[11px] font-mono text-neutral-400 me-2 tabular-nums">
              {t('admin.sanitySync.lastUpdated')}: {lastUpdated}
            </span>
          )}
          <button
            type="button"
            onClick={() => setAutoPoll((v) => !v)}
            className={`px-3 py-1.5 text-xs border transition-colors flex items-center gap-1.5 ${
              autoPoll
                ? 'border-emerald-500/60 bg-emerald-500/10 text-emerald-400'
                : 'border-[var(--line)] text-neutral-300 hover:border-[var(--accent-gold)]'
            }`}
          >
            <Radio size={13} />
            <span>
              {autoPoll
                ? t('admin.sanitySync.liveOn')
                : t('admin.sanitySync.liveOff')}
            </span>
          </button>
          <button
            type="button"
            onClick={() => void fetchEvents(false)}
            disabled={refreshing}
            className="px-3 py-1.5 text-xs border border-[var(--line)] text-[var(--white)] hover:border-[var(--accent-gold)] transition-colors flex items-center gap-1.5 disabled:opacity-50"
          >
            <RefreshCw size={13} className={refreshing ? 'animate-spin' : ''} />
            <span>{t('admin.sanitySync.refresh')}</span>
          </button>
        </div>
      </div>

      {/* Feedback Banners */}
      {errorMsg && (
        <div className="p-3 bg-red-950/50 border border-red-700/70 text-red-200 text-xs flex items-center gap-2">
          <AlertTriangle size={14} className="shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}
      {toastMsg && (
        <div className="p-3 bg-emerald-950/40 border border-emerald-700/60 text-emerald-300 text-xs flex items-center gap-2">
          <CheckCircle2 size={14} className="shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 border-y border-[var(--line)]/50 divide-y lg:divide-y-0 lg:divide-x rtl:lg:divide-x-reverse divide-[var(--line)]/50">
        <div className="p-4">
          <div className="text-[11px] text-neutral-400 uppercase tracking-wider">
            {t('admin.sanitySync.stats.total')}
          </div>
          <div className="text-2xl font-bold text-[var(--white)] mt-1 tabular-nums">
            {stats.total}
          </div>
        </div>
        <div className="p-4">
          <div className="text-[11px] text-neutral-400 uppercase tracking-wider">
            {t('admin.sanitySync.stats.pending')}
          </div>
          <div className="text-2xl font-bold text-[var(--accent-gold)] mt-1 tabular-nums">
            {stats.pending}
          </div>
        </div>
        <div className="p-4">
          <div className="text-[11px] text-neutral-400 uppercase tracking-wider">
            {t('admin.sanitySync.stats.synced')}
          </div>
          <div className="text-2xl font-bold text-emerald-400 mt-1 tabular-nums">
            {stats.synced}
          </div>
        </div>
        <div className="p-4">
          <div className="text-[11px] text-neutral-400 uppercase tracking-wider">
            {t('admin.sanitySync.stats.failed')}
          </div>
          <div className="text-2xl font-bold text-red-400 mt-1 tabular-nums">
            {stats.failed}
          </div>
        </div>
      </div>

      {/* Webhook Configuration Panel */}
      <div className="bg-[var(--panel-dark)] border border-[var(--line)]/50 p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <h3 className="text-sm font-semibold text-[var(--white)] flex items-center gap-2">
            <ShieldCheck size={15} className="text-[var(--accent-gold)]" />
            <span>{t('admin.sanitySync.configTitle')}</span>
          </h3>
          <span
            className={`text-[11px] font-medium inline-flex items-center gap-1.5 ${
              configured ? 'text-emerald-400' : 'text-[var(--accent-gold)]'
            }`}
          >
            {configured ? <CheckCircle2 size={13} /> : <AlertTriangle size={13} />}
            {configured
              ? t('admin.sanitySync.secretConfigured')
              : t('admin.sanitySync.secretMissing')}
          </span>
        </div>

        <div className="grid md:grid-cols-2 gap-4 text-xs">
          <div className="space-y-1.5">
            <div className="text-[11px] text-neutral-400 uppercase tracking-wider">
              {t('admin.sanitySync.endpointLabel')}
            </div>
            <div className="flex items-center gap-2 bg-[var(--black)] border border-[var(--line)]/60 px-3 py-2">
              <code className="text-[11px] font-mono text-[var(--white)] truncate flex-1 dir-ltr text-start">
                {webhookUrl}
              </code>
              <button
                type="button"
                onClick={() => void handleCopy('url', webhookUrl)}
                className="text-[var(--accent-gold)] hover:opacity-80 shrink-0"
                title={t('admin.sanitySync.copy')}
                aria-label={t('admin.sanitySync.copy')}
              >
                {copiedKey === 'url' ? <Check size={14} /> : <Copy size={14} />}
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="text-[11px] text-neutral-400 uppercase tracking-wider">
              {t('admin.sanitySync.filterLabel')}
            </div>
            <div className="flex items-center gap-2 bg-[var(--black)] border border-[var(--line)]/60 px-3 py-2">
              <code className="text-[11px] font-mono text-[var(--white)] truncate flex-1 dir-ltr text-start">
                {GROQ_FILTER}
              </code>
              <button
                type="button"
                onClick={() => void handleCopy('groq', GROQ_FILTER)}
                className="text-[var(--accent-gold)] hover:opacity-80 shrink-0"
                title={t('admin.sanitySync.copy')}
                aria-label={t('admin.sanitySync.copy')}
              >
                {copiedKey === 'groq' ? <Check size={14} /> : <Copy size={14} />}
              </button>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-x-6 gap-y-2 text-[11px] text-neutral-400 pt-1">
          <span>
            {t('admin.sanitySync.projectId')}:{' '}
            <strong className="text-[var(--white)] font-mono">{projectId}</strong>
          </span>
          <span>
            {t('admin.sanitySync.dataset')}:{' '}
            <strong className="text-[var(--white)] font-mono">{dataset}</strong>
          </span>
          <span>
            {t('admin.sanitySync.signatureHeader')}:{' '}
            <strong className="text-[var(--white)] font-mono">
              sanity-webhook-signature
            </strong>
          </span>
        </div>

        <p className="text-[11px] text-neutral-400 leading-relaxed border-t border-[var(--line)]/40 pt-3">
          {t('admin.sanitySync.queueNote')}
        </p>
      </div>

      {/* Filter & Action Toolbar */}
      <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {(['all', 'pending', 'synced', 'failed'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-2.5 py-1 text-xs border transition-colors ${
                statusFilter === st
                  ? 'border-[var(--accent-gold)] bg-[var(--accent-gold)]/15 text-[var(--accent-gold)]'
                  : 'border-[var(--line)]/60 text-neutral-300 hover:border-[var(--accent-gold)]/60'
              }`}
            >
              {t(`admin.sanitySync.filters.${st}`)}
            </button>
          ))}
          <span className="h-4 w-px bg-[var(--line)]/60 mx-1" />
          {(['all', 'project', 'fleet'] as const).map((ent) => (
            <button
              key={ent}
              type="button"
              onClick={() => setEntityFilter(ent)}
              className={`px-2.5 py-1 text-xs border transition-colors ${
                entityFilter === ent
                  ? 'border-[var(--accent-gold)] bg-[var(--accent-gold)]/15 text-[var(--accent-gold)]'
                  : 'border-[var(--line)]/60 text-neutral-300 hover:border-[var(--accent-gold)]/60'
              }`}
            >
              {t(`admin.sanitySync.entities.${ent}`)}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleSimulate('project')}
            disabled={simulatingEntity !== null}
            className="px-3 py-1.5 text-xs border border-[var(--line)] text-[var(--white)] hover:border-[var(--accent-gold)] transition-colors flex items-center gap-1.5 disabled:opacity-50"
          >
            {simulatingEntity === 'project' ? (
              <Loader2 size={13} className="animate-spin" />
            ) : (
              <FlaskConical size={13} />
            )}
            <span>{t('admin.sanitySync.simulateProject')}</span>
          </button>
          <button
            type="button"
            onClick={() => void handleSimulate('fleet')}
            disabled={simulatingEntity !== null}
            className="px-3 py-1.5 text-xs border border-[var(--line)] text-[var(--white)] hover:border-[var(--accent-gold)] transition-colors flex items-center gap-1.5 disabled:opacity-50"
          >
            {simulatingEntity === 'fleet' ? (
              <Loader2 size={13} className="animate-spin" />
            ) : (
              <FlaskConical size={13} />
            )}
            <span>{t('admin.sanitySync.simulateFleet')}</span>
          </button>
          <button
            type="button"
            onClick={() => void handleSyncAllPending()}
            disabled={bulkSyncing || stats.pending + stats.failed === 0}
            className="px-3 py-1.5 text-xs bg-[var(--accent-gold)] text-black font-semibold hover:opacity-90 transition-opacity flex items-center gap-1.5 disabled:opacity-40"
          >
            {bulkSyncing ? (
              <Loader2 size={13} className="animate-spin" />
            ) : (
              <CheckCircle2 size={13} />
            )}
            <span>{t('admin.sanitySync.syncAll')}</span>
          </button>
          <button
            type="button"
            onClick={() => void handleClearResolved()}
            disabled={stats.synced + stats.dismissed === 0}
            className="px-3 py-1.5 text-xs border border-[var(--line)]/70 text-neutral-300 hover:text-[var(--white)] hover:border-red-500/70 transition-colors flex items-center gap-1.5 disabled:opacity-40"
          >
            <Trash2 size={13} />
            <span>{t('admin.sanitySync.clearResolved')}</span>
          </button>
        </div>
      </div>

      {/* Sync Events Table */}
      <div className="bg-[var(--panel-dark)] border border-[var(--line)]/50 overflow-x-auto">
        {loading ? (
          <div className="h-44 flex items-center justify-center gap-2 text-xs text-neutral-400">
            <Loader2 size={16} className="animate-spin text-[var(--accent-gold)]" />
            <span>{t('admin.common.loadingData')}</span>
          </div>
        ) : filteredEvents.length === 0 ? (
          <div className="py-12 px-6 text-center space-y-2">
            <Radio size={22} className="mx-auto text-neutral-500" />
            <div className="text-sm font-medium text-[var(--white)]">
              {t('admin.sanitySync.emptyTitle')}
            </div>
            <p className="text-xs text-neutral-400 max-w-md mx-auto">
              {t('admin.sanitySync.emptyHint')}
            </p>
          </div>
        ) : (
          <table className="w-full text-start text-xs">
            <thead>
              <tr className="border-b border-[var(--line)]/50 text-[11px] uppercase tracking-wider text-neutral-400">
                <th className="py-3 px-4 text-start font-medium">
                  {t('admin.sanitySync.columns.time')}
                </th>
                <th className="py-3 px-4 text-start font-medium">
                  {t('admin.sanitySync.columns.entity')}
                </th>
                <th className="py-3 px-4 text-start font-medium">
                  {t('admin.sanitySync.columns.document')}
                </th>
                <th className="py-3 px-4 text-start font-medium">
                  {t('admin.sanitySync.columns.source')}
                </th>
                <th className="py-3 px-4 text-start font-medium">
                  {t('admin.sanitySync.columns.status')}
                </th>
                <th className="py-3 px-4 text-end font-medium">
                  {t('admin.sanitySync.columns.actions')}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--line)]/40">
              {filteredEvents.map((ev) => {
                const isBusy = busyEventId === ev.id || bulkSyncing;
                const canSync = ev.status === 'pending' || ev.status === 'failed';
                return (
                  <tr
                    key={ev.id}
                    className="hover:bg-[var(--black)]/40 transition-colors"
                  >
                    <td className="py-3 px-4 font-mono text-[11px] text-neutral-400 whitespace-nowrap tabular-nums">
                      {formatTime(ev.receivedAt)}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        {ev.entity === 'fleet' ? (
                          <Truck size={14} className="text-[var(--accent-gold)]" />
                        ) : (
                          <FolderKanban
                            size={14}
                            className="text-[var(--accent-gold)]"
                          />
                        )}
                        <span className="text-[var(--white)] font-medium">
                          {t(`admin.sanitySync.entities.${ev.entity}`)}
                        </span>
                        <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 border border-[var(--line)]/70 text-neutral-300">
                          {ev.operation}
                        </span>
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="text-[var(--white)] font-medium">
                        {ev.label}
                      </div>
                      <div className="text-[11px] font-mono text-neutral-400 mt-0.5">
                        {ev.targetDocId}
                      </div>
                      {ev.error && (
                        <div className="text-[11px] text-red-400 mt-1">
                          {ev.error}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5 text-[11px] text-neutral-300">
                        <ShieldCheck
                          size={13}
                          className={
                            ev.source === 'webhook'
                              ? 'text-emerald-400'
                              : 'text-neutral-400'
                          }
                        />
                        {ev.source === 'webhook'
                          ? t('admin.sanitySync.sourceWebhook')
                          : t('admin.sanitySync.sourceTest')}
                      </span>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      {statusBadge(ev.status)}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap text-end">
                      <div className="inline-flex items-center gap-1.5">
                        {canSync && (
                          <button
                            type="button"
                            onClick={() => void handleSyncOne(ev)}
                            disabled={isBusy}
                            className="px-2.5 py-1 text-[11px] bg-[var(--accent-gold)] text-black font-semibold hover:opacity-90 transition-opacity disabled:opacity-40 flex items-center gap-1"
                          >
                            {busyEventId === ev.id && (
                              <Loader2 size={11} className="animate-spin" />
                            )}
                            <span>
                              {ev.status === 'failed'
                                ? t('admin.sanitySync.retry')
                                : t('admin.sanitySync.approveSync')}
                            </span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setInspectedEvent(ev)}
                          className="p-1.5 border border-[var(--line)]/60 text-neutral-300 hover:border-[var(--accent-gold)] hover:text-[var(--white)] transition-colors"
                          title={t('admin.sanitySync.inspect')}
                          aria-label={t('admin.sanitySync.inspect')}
                        >
                          <Code2 size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteEvent(ev.id)}
                          disabled={isBusy}
                          className="p-1.5 border border-[var(--line)]/60 text-neutral-300 hover:border-red-500 hover:text-red-400 transition-colors disabled:opacity-40"
                          title={t('admin.sanitySync.remove')}
                          aria-label={t('admin.sanitySync.remove')}
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Payload Inspector Modal */}
      {inspectedEvent && (
        <div
          className="fixed inset-0 z-[130] bg-black/80 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setInspectedEvent(null)}
        >
          <div
            className="w-full max-w-2xl max-h-[85vh] bg-[var(--panel-dark)] border border-[var(--line)] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 border-b border-[var(--line)]/60 flex items-center justify-between gap-3">
              <div>
                <h4 className="text-sm font-semibold text-[var(--white)]">
                  {t('admin.sanitySync.inspectorTitle')}
                </h4>
                <p className="text-[11px] font-mono text-neutral-400 mt-0.5">
                  {inspectedEvent.sanityDocumentId} ({inspectedEvent.sanityType} ·{' '}
                  {inspectedEvent.operation})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInspectedEvent(null)}
                className="p-1 text-neutral-400 hover:text-[var(--white)]"
                aria-label={t('common.close')}
              >
                <X size={18} />
              </button>
            </div>
            <div className="p-5 overflow-auto flex-1">
              <pre className="text-[11px] font-mono leading-relaxed text-[var(--white)] bg-[var(--black)] border border-[var(--line)]/50 p-4 overflow-x-auto dir-ltr text-start">
                {JSON.stringify(
                  {
                    eventId: inspectedEvent.id,
                    receivedAt: inspectedEvent.receivedAt,
                    sanityDocumentId: inspectedEvent.sanityDocumentId,
                    sanityRevision: inspectedEvent.sanityRevision ?? null,
                    targetDocId: inspectedEvent.targetDocId,
                    entity: inspectedEvent.entity,
                    operation: inspectedEvent.operation,
                    source: inspectedEvent.source,
                    signatureVerified: inspectedEvent.signatureVerified,
                    status: inspectedEvent.status,
                    syncedAt: inspectedEvent.syncedAt ?? null,
                    syncedByEmail: inspectedEvent.syncedByEmail ?? null,
                    payload: inspectedEvent.payload,
                  },
                  null,
                  2
                )}
              </pre>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
