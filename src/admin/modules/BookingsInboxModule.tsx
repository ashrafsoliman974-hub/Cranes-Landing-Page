import React, { useMemo, useState } from 'react';
import { Download, Eye, Search, Trash2, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { BookingRecord, BookingStatus } from '../../lib/types';
import {
  deleteBookingRecord,
  exportBookingsCsv,
  updateBookingRecord,
} from '../adminService';

interface BookingsInboxModuleProps {
  bookings: BookingRecord[];
  onRefresh: () => Promise<void>;
}

const STATUS_FILTERS: ('all' | BookingStatus)[] = [
  'all',
  'new',
  'contacted',
  'closed',
  'quoted',
  'archived',
];

const EDITABLE_STATUSES: BookingStatus[] = ['new', 'contacted', 'closed'];

export const BookingsInboxModule: React.FC<BookingsInboxModuleProps> = ({
  bookings,
  onRefresh,
}) => {
  const { t } = useTranslation();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | BookingStatus>('all');
  const [localeFilter, setLocaleFilter] = useState<string>('all');
  const [selected, setSelected] = useState<BookingRecord | null>(null);
  const [notesDraft, setNotesDraft] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return bookings.filter((b) => {
      if (statusFilter !== 'all' && b.status !== statusFilter) return false;
      if (localeFilter !== 'all' && b.locale !== localeFilter) return false;
      if (!q) return true;
      return (
        b.fullName.toLowerCase().includes(q) ||
        b.email.toLowerCase().includes(q) ||
        b.phone.toLowerCase().includes(q) ||
        b.company.toLowerCase().includes(q) ||
        b.projectLocation.toLowerCase().includes(q) ||
        b.craneId.toLowerCase().includes(q)
      );
    });
  }, [bookings, search, statusFilter, localeFilter]);

  const handleStatusChange = async (id: string, nextStatus: BookingStatus) => {
    setBusyId(id);
    try {
      await updateBookingRecord(id, { status: nextStatus });
      if (selected?.id === id) {
        setSelected({ ...selected, status: nextStatus });
      }
      await onRefresh();
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveNotes = async () => {
    if (!selected) return;
    setBusyId(selected.id);
    try {
      await updateBookingRecord(selected.id, { notes: notesDraft });
      setSelected({ ...selected, notes: notesDraft });
      await onRefresh();
    } finally {
      setBusyId(null);
    }
  };

  const statusBadgeColor = (st: BookingStatus) => {
    if (st === 'new') return 'border-amber-500/60 text-amber-300 bg-amber-950/40';
    if (st === 'contacted' || st === 'quoted')
      return 'border-[var(--accent-gold)]/70 text-[var(--accent-gold)] bg-[var(--accent-gold)]/10';
    return 'border-emerald-500/60 text-emerald-300 bg-emerald-950/30';
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--line)]/40 pb-4">
        <h2 className="text-base font-bold text-[var(--white)]">
          {t('admin.bookings.title')} ({filtered.length})
        </h2>

        <button
          type="button"
          onClick={() => exportBookingsCsv(filtered)}
          className="inline-flex items-center gap-2 px-4 py-2 border border-[var(--accent-gold)] text-xs text-[var(--accent-gold)] hover:bg-[var(--accent-gold)] hover:text-[var(--black)] cursor-pointer transition-colors"
        >
          <Download size={14} />
          <span>{t('admin.bookings.exportCsv')}</span>
        </button>
      </div>

      {/* Filters & Search */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
        <div className="md:col-span-2 relative">
          <Search
            size={14}
            className="absolute start-3 top-1/2 -translate-y-1/2 text-neutral-400"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('admin.bookings.searchPlaceholder')}
            className="w-full bg-[var(--panel-dark)] border border-[var(--line)]/60 ps-9 pe-3 py-2 text-xs text-[var(--white)] focus:outline-none focus:border-[var(--accent-gold)]"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) =>
            setStatusFilter(e.target.value as 'all' | BookingStatus)
          }
          className="bg-[var(--panel-dark)] border border-[var(--line)]/60 px-3 py-2 text-xs text-[var(--white)]"
        >
          {STATUS_FILTERS.map((s) => (
            <option key={s} value={s}>
              {t(`admin.bookings.statuses.${s}`)}
            </option>
          ))}
        </select>

        <select
          value={localeFilter}
          onChange={(e) => setLocaleFilter(e.target.value)}
          className="bg-[var(--panel-dark)] border border-[var(--line)]/60 px-3 py-2 text-xs text-[var(--white)]"
        >
          <option value="all">{t('admin.bookings.allLocales')}</option>
          <option value="ar">AR</option>
          <option value="en">EN</option>
          <option value="zh">ZH</option>
        </select>
      </div>

      {/* Table */}
      <div className="border border-[var(--line)]/50 bg-[var(--panel-dark)] overflow-x-auto">
        <table className="w-full text-xs text-start border-collapse">
          <thead>
            <tr className="border-b border-[var(--line)]/40 text-neutral-400">
              <th className="p-3 font-medium text-start">
                {t('admin.bookings.colClient')}
              </th>
              <th className="p-3 font-medium text-start">
                {t('admin.bookings.colCraneLocation')}
              </th>
              <th className="p-3 font-medium text-start">
                {t('admin.bookings.colDates')}
              </th>
              <th className="p-3 font-medium text-start">
                {t('admin.bookings.colStatus')}
              </th>
              <th className="p-3 font-medium text-end">
                {t('admin.bookings.colActions')}
              </th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={5} className="p-8 text-center text-neutral-400">
                  {t('admin.bookings.empty')}
                </td>
              </tr>
            ) : (
              filtered.map((row) => (
                <tr
                  key={row.id}
                  className="border-b border-[var(--line)]/25 hover:bg-black/30"
                >
                  <td className="p-3 align-top space-y-0.5">
                    <div className="font-bold text-[var(--white)]">
                      {row.fullName}
                    </div>
                    {row.company && (
                      <div className="text-neutral-300">{row.company}</div>
                    )}
                    <div className="text-neutral-400 tabular-nums" dir="ltr">
                      {row.phone} · {row.email}
                    </div>
                  </td>

                  <td className="p-3 align-top space-y-0.5">
                    <div className="text-[var(--accent-gold)] font-medium" dir="ltr">
                      {row.craneId}
                    </div>
                    <div className="text-neutral-300">{row.projectLocation}</div>
                  </td>

                  <td className="p-3 align-top tabular-nums" dir="ltr">
                    <div>{row.startDate}</div>
                    {row.rentalDuration && (
                      <div className="text-neutral-400">{row.rentalDuration}</div>
                    )}
                  </td>

                  <td className="p-3 align-top">
                    <select
                      disabled={busyId === row.id}
                      value={row.status}
                      onChange={(e) =>
                        void handleStatusChange(
                          row.id,
                          e.target.value as BookingStatus
                        )
                      }
                      className={`px-2 py-1 border text-[11px] bg-black ${statusBadgeColor(
                        row.status
                      )}`}
                    >
                      {EDITABLE_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {t(`admin.bookings.statuses.${st}`)}
                        </option>
                      ))}
                    </select>
                  </td>

                  <td className="p-3 align-top text-end">
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setSelected(row);
                          setNotesDraft(row.notes ?? '');
                        }}
                        className="p-1.5 border border-[var(--line)] text-neutral-200 hover:border-[var(--accent-gold)] cursor-pointer"
                      >
                        <Eye size={13} />
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await deleteBookingRecord(row.id);
                          if (selected?.id === row.id) setSelected(null);
                          await onRefresh();
                        }}
                        className="p-1.5 border border-red-500/40 text-red-400 cursor-pointer"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Booking Details Modal */}
      {selected && (
        <div
          className="fixed inset-0 z-[120] bg-black/80 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-xl bg-[var(--panel-dark)] border border-[var(--line)] p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[var(--line)]/40 pb-3">
              <h3 className="text-sm font-bold text-[var(--white)]">
                {selected.fullName}
              </h3>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="text-neutral-400 hover:text-[var(--white)] cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <span className="text-neutral-400 block">Email</span>
                <span dir="ltr">{selected.email}</span>
              </div>
              <div>
                <span className="text-neutral-400 block">Phone</span>
                <span dir="ltr">{selected.phone}</span>
              </div>
              <div>
                <span className="text-neutral-400 block">Crane</span>
                <span className="text-[var(--accent-gold)]" dir="ltr">
                  {selected.craneId}
                </span>
              </div>
              <div>
                <span className="text-neutral-400 block">Start Date</span>
                <span dir="ltr">{selected.startDate}</span>
              </div>
              <div>
                <span className="text-neutral-400 block">Max Lift Weight</span>
                <span dir="ltr">{selected.maxLiftWeight || '—'}</span>
              </div>
              <div>
                <span className="text-neutral-400 block">Max Lift Height</span>
                <span dir="ltr">{selected.maxLiftHeight || '—'}</span>
              </div>
            </div>

            <div className="text-xs space-y-1">
              <span className="text-neutral-400 block">Additional Details</span>
              <p className="border border-[var(--line)]/40 bg-[var(--black)] p-3 text-neutral-200 whitespace-pre-wrap">
                {selected.additionalDetails || '—'}
              </p>
            </div>

            <div className="space-y-2 text-xs">
              <span className="text-neutral-400 block">
                {t('admin.bookings.internalNotes')}
              </span>
              <textarea
                rows={3}
                value={notesDraft}
                onChange={(e) => setNotesDraft(e.target.value)}
                className="w-full bg-[var(--black)] border border-[var(--line)]/60 p-3 text-xs text-[var(--white)]"
              />
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => void handleSaveNotes()}
                  className="px-4 py-2 border border-[var(--accent-gold)] bg-[var(--accent-gold)] text-[var(--black)] font-bold cursor-pointer"
                >
                  {t('admin.common.save')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
