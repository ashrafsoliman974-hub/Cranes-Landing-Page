import React, { useMemo, useRef, useState } from 'react';
import {
  ExternalLink,
  Eye,
  FileText,
  FolderPlus,
  HardDrive,
  Loader2,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { WhatsAppIcon } from '../../components/Icons';
import { GoogleSignInButton } from '../../components/GoogleSignInButton';
import {
  clearDriveAccessToken,
  getDriveAccessToken,
  signInWithGoogleForDrive,
} from '../../lib/googleDriveAuth';
import {
  CAREERS_DRIVE_ROOT_FOLDER,
  DriveApiError,
  uploadApplicantCvToDrive,
} from '../../lib/googleDriveService';
import type {
  CareerApplicationRecord,
  CareerApplicationStatus,
} from '../../lib/types';
import {
  deleteCareerApplicationRecord,
  updateCareerApplicationRecord,
} from '../adminService';

interface CareersApplicationsModuleProps {
  applications: CareerApplicationRecord[];
  onRefresh: () => Promise<void>;
}

const STATUS_FILTERS: ('all' | CareerApplicationStatus)[] = [
  'all',
  'new',
  'reviewing',
  'interview',
  'hired',
  'rejected',
];

const EDITABLE_STATUSES: CareerApplicationStatus[] = [
  'new',
  'reviewing',
  'interview',
  'hired',
  'rejected',
];

function formatFileSize(bytes: number): string {
  if (!bytes) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function buildApplicantWhatsappHref(phone: string): string {
  const digits = phone.replace(/[^\d]/g, '');
  if (!digits) return '';
  return `https://wa.me/${digits}`;
}

export const CareersApplicationsModule: React.FC<
  CareersApplicationsModuleProps
> = ({ applications, onRefresh }) => {
  const { t } = useTranslation();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<
    'all' | CareerApplicationStatus
  >('all');
  const [selected, setSelected] = useState<CareerApplicationRecord | null>(null);
  const [notesDraft, setNotesDraft] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [driveUploading, setDriveUploading] = useState(false);
  const [driveError, setDriveError] = useState<string | null>(null);
  const [driveSuccess, setDriveSuccess] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return applications.filter((a) => {
      if (statusFilter !== 'all' && a.status !== statusFilter) return false;
      if (!q) return true;
      return (
        a.fullName.toLowerCase().includes(q) ||
        a.email.toLowerCase().includes(q) ||
        a.phone.toLowerCase().includes(q) ||
        a.roleTitle.toLowerCase().includes(q) ||
        a.city.toLowerCase().includes(q)
      );
    });
  }, [applications, search, statusFilter]);

  const statusBadgeColor = (st: CareerApplicationStatus) => {
    if (st === 'new') return 'border-amber-500/60 text-amber-300 bg-amber-950/40';
    if (st === 'reviewing')
      return 'border-sky-500/60 text-sky-300 bg-sky-950/30';
    if (st === 'interview')
      return 'border-[var(--accent-gold)]/70 text-[var(--accent-gold)] bg-[var(--accent-gold)]/10';
    if (st === 'hired')
      return 'border-emerald-500/60 text-emerald-300 bg-emerald-950/30';
    return 'border-red-500/60 text-red-300 bg-red-950/30';
  };

  const handleStatusChange = async (
    id: string,
    nextStatus: CareerApplicationStatus
  ) => {
    setBusyId(id);
    try {
      await updateCareerApplicationRecord(id, { status: nextStatus });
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
      await updateCareerApplicationRecord(selected.id, { notes: notesDraft });
      setSelected({ ...selected, notes: notesDraft });
      await onRefresh();
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: string) => {
    setBusyId(id);
    try {
      await deleteCareerApplicationRecord(id);
      setConfirmDeleteId(null);
      if (selected?.id === id) {
        setSelected(null);
      }
      await onRefresh();
    } finally {
      setBusyId(null);
    }
  };

  const handleAdminUploadCvToDrive = async (file: File | undefined) => {
    if (!file || !selected) return;
    setDriveError(null);
    setDriveSuccess(null);

    let token = getDriveAccessToken();
    if (!token) {
      try {
        const res = await signInWithGoogleForDrive();
        token = res.accessToken;
      } catch (err) {
        setDriveError(
          err instanceof Error
            ? err.message
            : t('admin.careers.driveConnectError')
        );
        return;
      }
    }

    setDriveUploading(true);
    try {
      const uploaded = await uploadApplicantCvToDrive(
        token,
        selected.fullName,
        file,
        CAREERS_DRIVE_ROOT_FOLDER
      );
      await updateCareerApplicationRecord(selected.id, {
        driveFolderId: uploaded.folderId,
        driveFolderUrl: uploaded.folderUrl,
        driveFileId: uploaded.fileId,
        driveFileUrl: uploaded.fileUrl,
      });
      setSelected({
        ...selected,
        driveFolderId: uploaded.folderId,
        driveFolderUrl: uploaded.folderUrl,
        driveFileId: uploaded.fileId,
        driveFileUrl: uploaded.fileUrl,
      });
      setDriveSuccess(t('admin.careers.driveUploadSuccess'));
      await onRefresh();
    } catch (err) {
      if (err instanceof DriveApiError && err.status === 401) {
        clearDriveAccessToken();
        setDriveError(t('admin.careers.driveSessionExpired'));
      } else {
        setDriveError(
          err instanceof Error
            ? err.message
            : t('admin.careers.driveUploadError')
        );
      }
    } finally {
      setDriveUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--line)]/40 pb-4">
        <div>
          <h2 className="text-base font-bold text-[var(--white)]">
            {t('admin.careers.title')} ({filtered.length})
          </h2>
          <p className="text-xs text-neutral-400 mt-1">
            {t('admin.careers.subtitle')}
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="md:col-span-2 relative">
          <Search
            size={14}
            className="absolute start-3 top-1/2 -translate-y-1/2 text-neutral-400"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('admin.careers.searchPlaceholder')}
            className="w-full bg-[var(--panel-dark)] border border-[var(--line)]/60 ps-9 pe-3 py-2 text-xs text-[var(--white)] focus:outline-none focus:border-[var(--accent-gold)]"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) =>
            setStatusFilter(e.target.value as 'all' | CareerApplicationStatus)
          }
          className="bg-[var(--panel-dark)] border border-[var(--line)]/60 px-3 py-2 text-xs text-[var(--white)] focus:outline-none focus:border-[var(--accent-gold)]"
        >
          {STATUS_FILTERS.map((st) => (
            <option key={st} value={st}>
              {st === 'all'
                ? t('admin.careers.filterAll')
                : t(`admin.careers.status.${st}`)}
            </option>
          ))}
        </select>
      </div>

      {/* Applications Table */}
      <div className="overflow-x-auto border border-[var(--line)]/40">
        <table className="w-full text-xs">
          <thead className="bg-[var(--panel-dark)] text-neutral-400 border-b border-[var(--line)]/40">
            <tr>
              <th className="text-start px-3 py-2.5 font-medium">
                {t('admin.careers.colApplicant')}
              </th>
              <th className="text-start px-3 py-2.5 font-medium">
                {t('admin.careers.colRole')}
              </th>
              <th className="text-start px-3 py-2.5 font-medium">
                {t('admin.careers.colCvDrive')}
              </th>
              <th className="text-start px-3 py-2.5 font-medium">
                {t('admin.careers.colStatus')}
              </th>
              <th className="text-start px-3 py-2.5 font-medium">
                {t('admin.careers.colDate')}
              </th>
              <th className="text-end px-3 py-2.5 font-medium">
                {t('admin.careers.colActions')}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--line)]/30">
            {filtered.length === 0 ? (
              <tr>
                <td
                  colSpan={6}
                  className="px-4 py-10 text-center text-neutral-400"
                >
                  {t('admin.careers.empty')}
                </td>
              </tr>
            ) : (
              filtered.map((app) => (
                <tr
                  key={app.id}
                  className="hover:bg-[var(--panel-dark)]/50 transition-colors"
                >
                  <td className="px-3 py-3">
                    <div className="font-semibold text-[var(--white)]">
                      {app.fullName}
                    </div>
                    <div className="text-[11px] text-neutral-400" dir="ltr">
                      {app.phone}
                    </div>
                  </td>
                  <td className="px-3 py-3 text-neutral-200">{app.roleTitle}</td>
                  <td className="px-3 py-3">
                    {app.driveFileUrl || app.driveFolderUrl ? (
                      <div className="flex flex-wrap items-center gap-2">
                        {app.driveFolderUrl && (
                          <a
                            href={app.driveFolderUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2 py-0.5 border border-emerald-500/50 text-emerald-300 hover:bg-emerald-500/15"
                          >
                            <HardDrive size={11} />
                            <span>{t('admin.careers.folder')}</span>
                          </a>
                        )}
                        {app.driveFileUrl && (
                          <a
                            href={app.driveFileUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2 py-0.5 border border-[var(--line)]/60 text-neutral-200 hover:border-[var(--accent-gold)] hover:text-[var(--accent-gold)]"
                          >
                            <FileText size={11} />
                            <span>CV</span>
                          </a>
                        )}
                      </div>
                    ) : (
                      <span className="text-neutral-400">
                        {app.cvFileName || t('admin.careers.notArchived')}
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-3">
                    <span
                      className={`inline-block px-2 py-0.5 border text-[11px] ${statusBadgeColor(
                        app.status
                      )}`}
                    >
                      {t(`admin.careers.status.${app.status}`)}
                    </span>
                  </td>
                  <td className="px-3 py-3 text-neutral-400 tabular-nums">
                    {app.createdAtMs
                      ? new Date(app.createdAtMs).toLocaleDateString()
                      : '—'}
                  </td>
                  <td className="px-3 py-3">
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setSelected(app);
                          setNotesDraft(app.notes || '');
                          setDriveError(null);
                          setDriveSuccess(null);
                        }}
                        className="p-1.5 border border-[var(--line)]/60 text-neutral-200 hover:border-[var(--accent-gold)] hover:text-[var(--accent-gold)] cursor-pointer"
                        aria-label={t('admin.careers.viewDetails')}
                      >
                        <Eye size={13} />
                      </button>

                      {confirmDeleteId === app.id ? (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            disabled={busyId === app.id}
                            onClick={() => void handleDelete(app.id)}
                            className="px-2 py-1 bg-red-600 text-white text-[11px] font-bold cursor-pointer"
                          >
                            {t('admin.careers.confirmDelete')}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="p-1 border border-[var(--line)]/60 text-neutral-300 cursor-pointer"
                          >
                            <X size={12} />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(app.id)}
                          className="p-1.5 border border-[var(--line)]/60 text-neutral-400 hover:border-red-400 hover:text-red-300 cursor-pointer"
                          aria-label={t('admin.careers.delete')}
                        >
                          <Trash2 size={13} />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Details Modal */}
      {selected && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-[var(--panel-dark)] border border-[var(--accent-gold)]/50 p-6 space-y-5">
            <div className="flex items-start justify-between gap-4 border-b border-[var(--line)]/40 pb-4">
              <div>
                <h3 className="text-lg font-bold text-[var(--white)]">
                  {selected.fullName}
                </h3>
                <p className="text-xs text-[var(--accent-gold)] mt-0.5">
                  {selected.roleTitle}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="p-1.5 border border-[var(--line)]/60 text-neutral-300 hover:text-[var(--white)] cursor-pointer"
                aria-label={t('common.close')}
              >
                <X size={16} />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <span className="text-neutral-400 block">
                  {t('careers.form.email')}
                </span>
                <a
                  href={`mailto:${selected.email}`}
                  className="text-[var(--white)] hover:text-[var(--accent-gold)]"
                  dir="ltr"
                >
                  {selected.email}
                </a>
              </div>
              <div>
                <span className="text-neutral-400 block">
                  {t('careers.form.phone')}
                </span>
                <div className="flex items-center gap-2 mt-0.5">
                  <span className="text-[var(--white)]" dir="ltr">
                    {selected.phone}
                  </span>
                  {buildApplicantWhatsappHref(selected.phone) && (
                    <a
                      href={buildApplicantWhatsappHref(selected.phone)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-2 py-0.5 bg-[#25D366]/15 border border-[#25D366]/50 text-[#86efac]"
                    >
                      <WhatsAppIcon size={12} />
                      <span>{t('common.whatsapp')}</span>
                    </a>
                  )}
                </div>
              </div>
              <div>
                <span className="text-neutral-400 block">
                  {t('careers.form.experienceYears')}
                </span>
                <span className="text-[var(--white)]">
                  {selected.experienceYears || '—'}
                </span>
              </div>
              <div>
                <span className="text-neutral-400 block">
                  {t('careers.form.city')}
                </span>
                <span className="text-[var(--white)]">
                  {selected.city || '—'}
                </span>
              </div>
              <div className="sm:col-span-2">
                <span className="text-neutral-400 block">
                  {t('careers.form.cvLabel')}
                </span>
                <span className="text-[var(--white)]">
                  {selected.cvFileName} ({formatFileSize(selected.cvFileSize)})
                </span>
              </div>
              {selected.portfolioUrl && (
                <div className="sm:col-span-2">
                  <span className="text-neutral-400 block">
                    {t('careers.form.portfolioUrl')}
                  </span>
                  <a
                    href={selected.portfolioUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[var(--accent-gold)] hover:underline"
                    dir="ltr"
                  >
                    <span>{selected.portfolioUrl}</span>
                    <ExternalLink size={12} />
                  </a>
                </div>
              )}
              {selected.coverNote && (
                <div className="sm:col-span-2">
                  <span className="text-neutral-400 block mb-1">
                    {t('careers.form.coverNote')}
                  </span>
                  <p className="text-neutral-200 whitespace-pre-wrap border border-[var(--line)]/40 bg-black/30 p-3">
                    {selected.coverNote}
                  </p>
                </div>
              )}
            </div>

            {/* Google Drive Archive Panel */}
            <div className="border border-[var(--line)]/50 bg-black/35 p-4 space-y-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-[var(--accent-gold)]">
                <HardDrive size={14} />
                <span>{t('admin.careers.driveArchiveTitle')}</span>
              </div>

              {(selected.driveFolderUrl || selected.driveFileUrl) && (
                <div className="flex flex-wrap gap-2">
                  {selected.driveFolderUrl && (
                    <a
                      href={selected.driveFolderUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-emerald-500/60 text-xs text-emerald-300 hover:bg-emerald-500/15"
                    >
                      <FolderPlus size={13} />
                      <span>{t('careers.success.openDriveFolder')}</span>
                      <ExternalLink size={11} />
                    </a>
                  )}
                  {selected.driveFileUrl && (
                    <a
                      href={selected.driveFileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[var(--line)]/60 text-xs text-[var(--white)] hover:border-[var(--accent-gold)]"
                    >
                      <FileText size={13} />
                      <span>{t('careers.success.openDriveCv')}</span>
                      <ExternalLink size={11} />
                    </a>
                  )}
                </div>
              )}

              <p className="text-[11px] text-neutral-400">
                {t('admin.careers.driveArchiveHint', {
                  folder: selected.fullName,
                })}
              </p>

              {driveError && (
                <p className="text-xs text-red-300">{driveError}</p>
              )}
              {driveSuccess && (
                <p className="text-xs text-emerald-300">{driveSuccess}</p>
              )}

              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.doc,.docx"
                onChange={(e) =>
                  void handleAdminUploadCvToDrive(e.target.files?.[0])
                }
                className="hidden"
              />

              <div className="flex flex-wrap items-center gap-3">
                {getDriveAccessToken() ? (
                  <button
                    type="button"
                    disabled={driveUploading}
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-2 px-4 py-2 bg-[var(--accent-gold)] text-[var(--black)] text-xs font-bold hover:brightness-110 disabled:opacity-60 cursor-pointer"
                  >
                    {driveUploading ? (
                      <Loader2 size={14} className="animate-spin" />
                    ) : (
                      <Upload size={14} />
                    )}
                    <span>
                      {driveUploading
                        ? t('careers.form.uploadingDrive')
                        : t('admin.careers.uploadCvToDrive')}
                    </span>
                  </button>
                ) : (
                  <GoogleSignInButton
                    onClick={() => fileInputRef.current?.click()}
                    disabled={driveUploading}
                    label={t('admin.careers.connectAndArchive')}
                  />
                )}
              </div>
            </div>

            {/* Status & Notes */}
            <div className="space-y-3 border-t border-[var(--line)]/40 pt-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-neutral-400 me-1">
                  {t('admin.careers.colStatus')}:
                </span>
                {EDITABLE_STATUSES.map((st) => (
                  <button
                    key={st}
                    type="button"
                    disabled={busyId === selected.id}
                    onClick={() => void handleStatusChange(selected.id, st)}
                    className={`px-3 py-1 text-[11px] border cursor-pointer transition-colors ${
                      selected.status === st
                        ? 'border-[var(--accent-gold)] bg-[var(--accent-gold)] text-[var(--black)] font-bold'
                        : 'border-[var(--line)]/60 text-neutral-300 hover:border-[var(--accent-gold)]'
                    }`}
                  >
                    {t(`admin.careers.status.${st}`)}
                  </button>
                ))}
              </div>

              <label className="block space-y-1.5">
                <span className="text-xs text-neutral-400">
                  {t('admin.careers.notesLabel')}
                </span>
                <textarea
                  rows={3}
                  value={notesDraft}
                  onChange={(e) => setNotesDraft(e.target.value)}
                  className="w-full bg-black/40 border border-[var(--line)]/60 px-3 py-2 text-xs text-[var(--white)] focus:outline-none focus:border-[var(--accent-gold)]"
                />
              </label>

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  disabled={busyId === selected.id}
                  onClick={() => void handleSaveNotes()}
                  className="px-4 py-2 bg-[var(--accent-gold)] text-[var(--black)] text-xs font-bold hover:brightness-110 disabled:opacity-60 cursor-pointer"
                >
                  {t('admin.careers.saveNotes')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
