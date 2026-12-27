import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ChevronRight,
  Copy,
  Download,
  ExternalLink,
  File as FileIcon,
  FileSpreadsheet,
  FileText,
  Folder,
  FolderPlus,
  HardDrive,
  Image as ImageIcon,
  Loader2,
  LogOut,
  Pencil,
  RefreshCw,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { GoogleSignInButton } from '../../components/GoogleSignInButton';
import {
  clearDriveAccessToken,
  getDriveAccessToken,
  initDriveAuth,
  signInWithGoogleForDrive,
} from '../../lib/googleDriveAuth';
import {
  createDriveFolder,
  deleteDriveFilePermanently,
  downloadDriveFile,
  DRIVE_FOLDER_MIME,
  DriveApiError,
  getDriveAbout,
  listDriveFiles,
  moveDriveFileToTrash,
  renameDriveFile,
  uploadFileToDrive,
  type DriveFileItem,
  type DriveMimeFilter,
  type DriveQuotaInfo,
} from '../../lib/googleDriveService';

interface GoogleDriveModuleProps {
  adminEmail?: string | null;
}

interface FolderCrumb {
  id: string;
  name: string;
}

function formatBytes(raw?: string): string {
  if (!raw) return '—';
  const bytes = Number(raw);
  if (!Number.isFinite(bytes) || bytes < 0) return '—';
  if (bytes === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const exp = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${(bytes / Math.pow(1024, exp)).toFixed(exp === 0 ? 0 : 1)} ${units[exp]}`;
}

function renderFileIcon(mimeType: string) {
  if (mimeType === DRIVE_FOLDER_MIME) {
    return <Folder size={18} className="text-[var(--accent-gold)] shrink-0" />;
  }
  if (mimeType.startsWith('image/')) {
    return <ImageIcon size={18} className="text-sky-400 shrink-0" />;
  }
  if (mimeType.includes('spreadsheet') || mimeType.includes('excel')) {
    return <FileSpreadsheet size={18} className="text-emerald-400 shrink-0" />;
  }
  if (mimeType.includes('document') || mimeType === 'application/pdf' || mimeType.includes('word')) {
    return <FileText size={18} className="text-amber-300 shrink-0" />;
  }
  return <FileIcon size={18} className="text-neutral-400 shrink-0" />;
}

export const GoogleDriveModule: React.FC<GoogleDriveModuleProps> = ({
  adminEmail,
}) => {
  const { t, i18n } = useTranslation();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [token, setToken] = useState<string | null>(() => getDriveAccessToken());
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  const [about, setAbout] = useState<DriveQuotaInfo | null>(null);
  const [breadcrumbs, setBreadcrumbs] = useState<FolderCrumb[]>([
    { id: 'root', name: '' },
  ]);
  const currentFolderId = breadcrumbs[breadcrumbs.length - 1].id;

  const [searchInput, setSearchInput] = useState('');
  const [activeSearch, setActiveSearch] = useState('');
  const [mimeFilter, setMimeFilter] = useState<DriveMimeFilter>('all');

  const [files, setFiles] = useState<DriveFileItem[]>([]);
  const [nextPageToken, setNextPageToken] = useState<string | undefined>(undefined);
  const [loadingFiles, setLoadingFiles] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [statusToast, setStatusToast] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState(false);

  // Dialog states (explicit confirmation before any mutating/destructive action)
  const [newFolderOpen, setNewFolderOpen] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [renameTarget, setRenameTarget] = useState<DriveFileItem | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<{
    file: DriveFileItem;
    permanent: boolean;
  } | null>(null);

  const showToast = useCallback((msg: string) => {
    setStatusToast(msg);
    window.setTimeout(() => {
      setStatusToast((prev) => (prev === msg ? null : prev));
    }, 3500);
  }, []);

  const handleUnauthorized = useCallback(() => {
    clearDriveAccessToken();
    setToken(null);
    setAbout(null);
    setFiles([]);
    setNeedsAuth(true);
    setAuthNotice(t('admin.drive.sessionExpired'));
  }, [t]);

  useEffect(() => {
    const existing = getDriveAccessToken();
    if (existing) {
      setToken(existing);
      setNeedsAuth(false);
      setIsCheckingAuth(false);
    }
    const unsub = initDriveAuth(
      (_user, accessToken) => {
        setToken(accessToken);
        setNeedsAuth(false);
        setIsCheckingAuth(false);
      },
      () => {
        setToken(null);
        setNeedsAuth(true);
        setIsCheckingAuth(false);
      }
    );
    return unsub;
  }, []);

  const fetchAbout = useCallback(
    async (activeToken: string) => {
      try {
        const info = await getDriveAbout(activeToken);
        setAbout(info);
      } catch (err) {
        if (err instanceof DriveApiError && err.status === 401) {
          handleUnauthorized();
        }
      }
    },
    [handleUnauthorized]
  );

  const fetchFiles = useCallback(
    async (activeToken: string, opts?: { append?: boolean; pageToken?: string }) => {
      const append = Boolean(opts?.append);
      if (append) {
        setLoadingMore(true);
      } else {
        setLoadingFiles(true);
      }
      setApiError(null);
      try {
        const res = await listDriveFiles(activeToken, {
          folderId: currentFolderId,
          search: activeSearch,
          mimeFilter,
          pageToken: opts?.pageToken,
        });
        setFiles((prev) => (append ? [...prev, ...res.files] : res.files));
        setNextPageToken(res.nextPageToken);
      } catch (err) {
        if (err instanceof DriveApiError && err.status === 401) {
          handleUnauthorized();
          return;
        }
        setApiError(
          err instanceof Error ? err.message : t('admin.drive.loadFailed')
        );
      } finally {
        setLoadingFiles(false);
        setLoadingMore(false);
      }
    },
    [activeSearch, currentFolderId, handleUnauthorized, mimeFilter, t]
  );

  useEffect(() => {
    if (!token || needsAuth) return;
    void fetchAbout(token);
  }, [token, needsAuth, fetchAbout]);

  useEffect(() => {
    if (!token || needsAuth) return;
    void fetchFiles(token);
  }, [token, needsAuth, fetchFiles]);

  const handleConnect = async () => {
    setIsSigningIn(true);
    setAuthNotice(null);
    setApiError(null);
    try {
      const result = await signInWithGoogleForDrive(adminEmail);
      setToken(result.accessToken);
      setNeedsAuth(false);
      setBreadcrumbs([{ id: 'root', name: '' }]);
    } catch (err) {
      console.error('Google Drive sign-in failed:', err);
      setAuthNotice(t('admin.drive.signInFailed'));
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleDisconnect = () => {
    clearDriveAccessToken();
    setToken(null);
    setAbout(null);
    setFiles([]);
    setNextPageToken(undefined);
    setNeedsAuth(true);
    setBreadcrumbs([{ id: 'root', name: '' }]);
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setActiveSearch(searchInput.trim());
  };

  const handleOpenFolder = (folder: DriveFileItem) => {
    setActiveSearch('');
    setSearchInput('');
    setBreadcrumbs((prev) => [...prev, { id: folder.id, name: folder.name }]);
  };

  const handleCrumbClick = (index: number) => {
    setActiveSearch('');
    setSearchInput('');
    setBreadcrumbs((prev) => prev.slice(0, index + 1));
  };

  const handleUploadSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0 || !token) return;
    setBusyAction(true);
    setApiError(null);
    try {
      for (const file of Array.from(fileList)) {
        await uploadFileToDrive(token, file, currentFolderId);
      }
      showToast(t('admin.drive.uploadSuccess', { count: fileList.length }));
      await fetchFiles(token);
      await fetchAbout(token);
    } catch (err) {
      if (err instanceof DriveApiError && err.status === 401) {
        handleUnauthorized();
      } else {
        setApiError(
          err instanceof Error ? err.message : t('admin.drive.uploadFailed')
        );
      }
    } finally {
      setBusyAction(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleCreateFolderSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !newFolderName.trim()) return;
    setBusyAction(true);
    setApiError(null);
    try {
      await createDriveFolder(token, newFolderName.trim(), currentFolderId);
      setNewFolderOpen(false);
      setNewFolderName('');
      showToast(t('admin.drive.folderCreated'));
      await fetchFiles(token);
    } catch (err) {
      if (err instanceof DriveApiError && err.status === 401) {
        handleUnauthorized();
      } else {
        setApiError(
          err instanceof Error ? err.message : t('admin.drive.actionFailed')
        );
      }
    } finally {
      setBusyAction(false);
    }
  };

  const handleConfirmRename = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !renameTarget || !renameDraft.trim()) return;
    setBusyAction(true);
    setApiError(null);
    try {
      await renameDriveFile(token, renameTarget.id, renameDraft.trim());
      setRenameTarget(null);
      setRenameDraft('');
      showToast(t('admin.drive.renamedSuccess'));
      await fetchFiles(token);
    } catch (err) {
      if (err instanceof DriveApiError && err.status === 401) {
        handleUnauthorized();
      } else {
        setApiError(
          err instanceof Error ? err.message : t('admin.drive.actionFailed')
        );
      }
    } finally {
      setBusyAction(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!token || !deleteTarget) return;
    setBusyAction(true);
    setApiError(null);
    try {
      if (deleteTarget.permanent) {
        await deleteDriveFilePermanently(token, deleteTarget.file.id);
        showToast(t('admin.drive.deletedSuccess'));
      } else {
        await moveDriveFileToTrash(token, deleteTarget.file.id);
        showToast(t('admin.drive.trashedSuccess'));
      }
      setDeleteTarget(null);
      await fetchFiles(token);
      await fetchAbout(token);
    } catch (err) {
      if (err instanceof DriveApiError && err.status === 401) {
        handleUnauthorized();
      } else {
        setApiError(
          err instanceof Error ? err.message : t('admin.drive.actionFailed')
        );
      }
    } finally {
      setBusyAction(false);
    }
  };

  const handleDownload = async (file: DriveFileItem) => {
    if (!token) return;
    setBusyAction(true);
    setApiError(null);
    try {
      await downloadDriveFile(token, file);
    } catch (err) {
      if (err instanceof DriveApiError && err.status === 401) {
        handleUnauthorized();
      } else {
        setApiError(
          err instanceof Error ? err.message : t('admin.drive.actionFailed')
        );
      }
    } finally {
      setBusyAction(false);
    }
  };

  const handleCopyLink = async (file: DriveFileItem) => {
    const link = file.webViewLink || file.webContentLink;
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link);
      showToast(t('admin.drive.linkCopied'));
    } catch {
      setApiError(link);
    }
  };

  if (isCheckingAuth) {
    return (
      <div className="h-64 flex items-center justify-center gap-2 text-xs text-neutral-400">
        <Loader2 size={16} className="animate-spin text-[var(--accent-gold)]" />
        <span>{t('admin.drive.checkingAuth')}</span>
      </div>
    );
  }

  if (needsAuth || !token) {
    return (
      <div className="max-w-xl mx-auto mt-8 border border-[var(--line)]/60 bg-[var(--panel-dark)] p-8 sm:p-10 space-y-6 text-center">
        <div className="mx-auto w-14 h-14 border border-[var(--accent-gold)]/50 bg-black/40 flex items-center justify-center text-[var(--accent-gold)]">
          <HardDrive size={26} />
        </div>
        <div className="space-y-2">
          <h2 className="text-lg font-bold text-[var(--white)]">
            {t('admin.drive.connectTitle')}
          </h2>
          <p className="text-xs text-neutral-300 leading-relaxed max-w-md mx-auto">
            {t('admin.drive.connectDesc')}
          </p>
        </div>
        {authNotice && (
          <div className="border border-amber-500/50 bg-amber-950/30 p-3 text-xs text-amber-200">
            {authNotice}
          </div>
        )}
        <div className="pt-2 flex justify-center">
          <GoogleSignInButton
            onClick={() => void handleConnect()}
            disabled={isSigningIn}
            label={
              isSigningIn
                ? t('admin.drive.connecting')
                : t('admin.drive.signInButton')
            }
          />
        </div>
      </div>
    );
  }

  const quotaUsed = Number(about?.storageQuota?.usage ?? 0);
  const quotaLimit = Number(about?.storageQuota?.limit ?? 0);
  const quotaPct =
    quotaLimit > 0 ? Math.min(100, Math.round((quotaUsed / quotaLimit) * 100)) : 0;

  return (
    <div className="space-y-6">
      {/* Header & Storage Bar */}
      <div className="border border-[var(--line)]/50 bg-[var(--panel-dark)] p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 border border-[var(--accent-gold)]/50 bg-black/40 flex items-center justify-center text-[var(--accent-gold)] shrink-0">
            <HardDrive size={18} />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-[var(--white)]">
              {t('admin.drive.title')}
            </h2>
            <div className="text-[11px] text-neutral-400 truncate" dir="ltr">
              {about?.user?.emailAddress || adminEmail || ''}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          {quotaLimit > 0 && (
            <div className="w-48 space-y-1">
              <div className="flex justify-between text-[10px] text-neutral-300 tabular-nums" dir="ltr">
                <span>{formatBytes(about?.storageQuota?.usage)}</span>
                <span>{formatBytes(about?.storageQuota?.limit)}</span>
              </div>
              <div className="h-1.5 bg-black/60 border border-[var(--line)]/40 overflow-hidden">
                <div
                  className="h-full bg-[var(--accent-gold)] transition-all"
                  style={{ width: `${quotaPct}%` }}
                />
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={handleDisconnect}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[var(--line)]/60 text-xs text-neutral-200 hover:border-red-400 hover:text-red-300 cursor-pointer"
          >
            <LogOut size={13} />
            <span>{t('admin.drive.disconnect')}</span>
          </button>
        </div>
      </div>

      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            multiple
            className="hidden"
            onChange={(e) => void handleUploadSelected(e)}
          />
          <button
            type="button"
            disabled={busyAction}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-[var(--accent-gold)] bg-[var(--accent-gold)] text-[var(--black)] text-xs font-bold disabled:opacity-50 cursor-pointer"
          >
            <Upload size={14} />
            <span>{t('admin.drive.uploadBtn')}</span>
          </button>
          <button
            type="button"
            disabled={busyAction}
            onClick={() => {
              setNewFolderName('');
              setNewFolderOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-[var(--line)] text-xs text-[var(--white)] hover:border-[var(--accent-gold)] hover:text-[var(--accent-gold)] disabled:opacity-50 cursor-pointer"
          >
            <FolderPlus size={14} />
            <span>{t('admin.drive.newFolderBtn')}</span>
          </button>
          <button
            type="button"
            disabled={loadingFiles || busyAction}
            onClick={() => void fetchFiles(token)}
            className="inline-flex items-center gap-1.5 px-3 py-2 border border-[var(--line)]/60 text-xs text-neutral-200 hover:border-[var(--accent-gold)] hover:text-[var(--accent-gold)] disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw size={13} className={loadingFiles ? 'animate-spin' : ''} />
            <span>{t('admin.drive.refreshBtn')}</span>
          </button>
        </div>

        <form onSubmit={handleSearchSubmit} className="flex items-center gap-2">
          <div className="relative">
            <Search
              size={13}
              className="absolute start-2.5 top-1/2 -translate-y-1/2 text-neutral-400"
            />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder={t('admin.drive.searchPlaceholder')}
              className="bg-black/40 border border-[var(--line)]/60 ps-8 pe-3 py-1.5 text-xs text-[var(--white)] placeholder:text-neutral-500 focus:outline-none focus:border-[var(--accent-gold)] w-48 sm:w-64"
            />
          </div>
          {activeSearch && (
            <button
              type="button"
              onClick={() => {
                setSearchInput('');
                setActiveSearch('');
              }}
              className="p-1.5 border border-[var(--line)]/50 text-neutral-300 hover:text-[var(--white)] cursor-pointer"
              aria-label={t('admin.drive.clearSearch')}
            >
              <X size={13} />
            </button>
          )}
        </form>
      </div>

      {/* Filters & Breadcrumbs */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--line)]/40 pb-3">
        <nav className="flex flex-wrap items-center gap-1 text-xs" aria-label="Breadcrumb">
          {breadcrumbs.map((crumb, idx) => {
            const isLast = idx === breadcrumbs.length - 1;
            const label = idx === 0 ? t('admin.drive.myDrive') : crumb.name;
            return (
              <React.Fragment key={`${crumb.id}-${idx}`}>
                {idx > 0 && (
                  <ChevronRight size={13} className="text-neutral-500 rtl:rotate-180" />
                )}
                <button
                  type="button"
                  onClick={() => handleCrumbClick(idx)}
                  className={`cursor-pointer truncate max-w-[180px] ${
                    isLast
                      ? 'text-[var(--accent-gold)] font-semibold'
                      : 'text-neutral-300 hover:text-[var(--white)]'
                  }`}
                >
                  {label}
                </button>
              </React.Fragment>
            );
          })}
        </nav>

        <div className="flex flex-wrap items-center gap-1.5">
          {(['all', 'folders', 'images', 'pdf', 'docs', 'sheets'] as DriveMimeFilter[]).map(
            (key) => (
              <button
                key={key}
                type="button"
                onClick={() => setMimeFilter(key)}
                className={`px-2.5 py-1 text-[11px] border cursor-pointer transition-colors ${
                  mimeFilter === key
                    ? 'border-[var(--accent-gold)] bg-[var(--accent-gold)]/15 text-[var(--accent-gold)]'
                    : 'border-[var(--line)]/40 text-neutral-300 hover:border-[var(--line)]'
                }`}
              >
                {t(`admin.drive.filters.${key}`)}
              </button>
            )
          )}
        </div>
      </div>

      {statusToast && (
        <div className="border border-emerald-500/50 bg-emerald-950/30 px-4 py-2.5 text-xs text-emerald-200">
          {statusToast}
        </div>
      )}

      {apiError && (
        <div className="border border-red-500/50 bg-red-950/30 p-3.5 text-xs text-red-200 flex items-center justify-between gap-3">
          <span>{apiError}</span>
          <button
            type="button"
            onClick={() => void fetchFiles(token)}
            className="underline text-[var(--accent-gold)] shrink-0 cursor-pointer"
          >
            {t('admin.drive.retryBtn')}
          </button>
        </div>
      )}

      {/* Files Table */}
      <div className="border border-[var(--line)]/50 bg-[var(--panel-dark)] overflow-x-auto">
        {loadingFiles ? (
          <div className="p-6 space-y-3">
            {[0, 1, 2, 3, 4].map((row) => (
              <div
                key={row}
                className="h-10 bg-white/5 animate-pulse border border-white/5"
              />
            ))}
          </div>
        ) : files.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <Folder size={28} className="mx-auto text-neutral-500" />
            <p className="text-xs text-neutral-300">
              {activeSearch
                ? t('admin.drive.emptySearch')
                : t('admin.drive.emptyFolder')}
            </p>
          </div>
        ) : (
          <table className="w-full text-xs">
            <thead className="bg-black/40 border-b border-[var(--line)]/40 text-neutral-400">
              <tr>
                <th className="text-start font-medium px-4 py-3">
                  {t('admin.drive.colName')}
                </th>
                <th className="text-start font-medium px-4 py-3 hidden sm:table-cell">
                  {t('admin.drive.colSize')}
                </th>
                <th className="text-start font-medium px-4 py-3 hidden md:table-cell">
                  {t('admin.drive.colModified')}
                </th>
                <th className="text-end font-medium px-4 py-3">
                  {t('admin.drive.colActions')}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--line)]/25">
              {files.map((file) => {
                const isFolder = file.mimeType === DRIVE_FOLDER_MIME;
                const modified = file.modifiedTime
                  ? new Date(file.modifiedTime).toLocaleDateString(
                      i18n.language === 'ar' ? 'ar-EG' : i18n.language === 'zh' ? 'zh-CN' : 'en-GB'
                    )
                  : '—';
                return (
                  <tr key={file.id} className="hover:bg-white/[0.03] transition-colors">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3 min-w-0">
                        {renderFileIcon(file.mimeType)}
                        {isFolder ? (
                          <button
                            type="button"
                            onClick={() => handleOpenFolder(file)}
                            className="text-start font-medium text-[var(--white)] hover:text-[var(--accent-gold)] truncate max-w-[260px] sm:max-w-sm cursor-pointer"
                          >
                            {file.name}
                          </button>
                        ) : (
                          <span className="text-[var(--white)] truncate max-w-[260px] sm:max-w-sm">
                            {file.name}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-neutral-300 tabular-nums hidden sm:table-cell" dir="ltr">
                      {isFolder ? '—' : formatBytes(file.size)}
                    </td>
                    <td className="px-4 py-3 text-neutral-400 tabular-nums hidden md:table-cell">
                      {modified}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        {!isFolder && (
                          <button
                            type="button"
                            title={t('admin.drive.download')}
                            onClick={() => void handleDownload(file)}
                            className="p-1.5 text-neutral-300 hover:text-[var(--accent-gold)] cursor-pointer"
                          >
                            <Download size={14} />
                          </button>
                        )}
                        {file.webViewLink && (
                          <>
                            <button
                              type="button"
                              title={t('admin.drive.copyLink')}
                              onClick={() => void handleCopyLink(file)}
                              className="p-1.5 text-neutral-300 hover:text-[var(--accent-gold)] cursor-pointer"
                            >
                              <Copy size={14} />
                            </button>
                            <a
                              href={file.webViewLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              title={t('admin.drive.openInDrive')}
                              className="p-1.5 text-neutral-300 hover:text-[var(--accent-gold)]"
                            >
                              <ExternalLink size={14} />
                            </a>
                          </>
                        )}
                        <button
                          type="button"
                          title={t('admin.drive.rename')}
                          onClick={() => {
                            setRenameTarget(file);
                            setRenameDraft(file.name);
                          }}
                          className="p-1.5 text-neutral-300 hover:text-[var(--accent-gold)] cursor-pointer"
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          type="button"
                          title={t('admin.drive.delete')}
                          onClick={() =>
                            setDeleteTarget({ file, permanent: false })
                          }
                          className="p-1.5 text-neutral-300 hover:text-red-400 cursor-pointer"
                        >
                          <Trash2 size={14} />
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

      {nextPageToken && (
        <div className="flex justify-center">
          <button
            type="button"
            disabled={loadingMore}
            onClick={() =>
              void fetchFiles(token, { append: true, pageToken: nextPageToken })
            }
            className="inline-flex items-center gap-2 px-5 py-2 border border-[var(--line)] text-xs text-[var(--white)] hover:border-[var(--accent-gold)] hover:text-[var(--accent-gold)] disabled:opacity-50 cursor-pointer"
          >
            {loadingMore && <Loader2 size={13} className="animate-spin" />}
            <span>{t('admin.drive.loadMore')}</span>
          </button>
        </div>
      )}

      {/* New Folder Dialog */}
      {newFolderOpen && (
        <div
          className="fixed inset-0 z-[130] bg-black/80 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleCreateFolderSubmit}
            className="w-full max-w-sm bg-[var(--panel-dark)] border border-[var(--line)] p-6 space-y-4"
          >
            <h3 className="text-sm font-bold text-[var(--white)]">
              {t('admin.drive.newFolderTitle')}
            </h3>
            <input
              type="text"
              required
              autoFocus
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              placeholder={t('admin.drive.folderNamePlaceholder')}
              className="w-full bg-black/40 border border-[var(--line)] px-3 py-2 text-xs text-[var(--white)] focus:outline-none focus:border-[var(--accent-gold)]"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setNewFolderOpen(false)}
                className="px-4 py-2 border border-[var(--line)]/60 text-xs text-neutral-300 cursor-pointer"
              >
                {t('admin.drive.cancel')}
              </button>
              <button
                type="submit"
                disabled={busyAction}
                className="px-4 py-2 border border-[var(--accent-gold)] bg-[var(--accent-gold)] text-[var(--black)] text-xs font-bold disabled:opacity-50 cursor-pointer"
              >
                {t('admin.drive.create')}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Rename Confirmation Dialog */}
      {renameTarget && (
        <div
          className="fixed inset-0 z-[130] bg-black/80 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleConfirmRename}
            className="w-full max-w-sm bg-[var(--panel-dark)] border border-[var(--line)] p-6 space-y-4"
          >
            <h3 className="text-sm font-bold text-[var(--white)]">
              {t('admin.drive.renameConfirmTitle')}
            </h3>
            <p className="text-xs text-neutral-300">
              {t('admin.drive.renameConfirmDesc', { name: renameTarget.name })}
            </p>
            <input
              type="text"
              required
              autoFocus
              value={renameDraft}
              onChange={(e) => setRenameDraft(e.target.value)}
              className="w-full bg-black/40 border border-[var(--line)] px-3 py-2 text-xs text-[var(--white)] focus:outline-none focus:border-[var(--accent-gold)]"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRenameTarget(null)}
                className="px-4 py-2 border border-[var(--line)]/60 text-xs text-neutral-300 cursor-pointer"
              >
                {t('admin.drive.cancel')}
              </button>
              <button
                type="submit"
                disabled={busyAction}
                className="px-4 py-2 border border-[var(--accent-gold)] bg-[var(--accent-gold)] text-[var(--black)] text-xs font-bold disabled:opacity-50 cursor-pointer"
              >
                {t('admin.drive.confirmRename')}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete / Move to Trash Explicit Confirmation Dialog */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-[130] bg-black/80 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md bg-[var(--panel-dark)] border border-red-500/50 p-6 space-y-4">
            <h3 className="text-sm font-bold text-[var(--white)]">
              {deleteTarget.permanent
                ? t('admin.drive.deletePermanentTitle')
                : t('admin.drive.trashConfirmTitle')}
            </h3>
            <p className="text-xs text-neutral-300 leading-relaxed">
              {deleteTarget.permanent
                ? t('admin.drive.deletePermanentDesc', {
                    name: deleteTarget.file.name,
                  })
                : t('admin.drive.trashConfirmDesc', {
                    name: deleteTarget.file.name,
                  })}
            </p>
            <label className="flex items-center gap-2 text-xs text-neutral-300 cursor-pointer">
              <input
                type="checkbox"
                checked={deleteTarget.permanent}
                onChange={(e) =>
                  setDeleteTarget((prev) =>
                    prev ? { ...prev, permanent: e.target.checked } : prev
                  )
                }
              />
              <span>{t('admin.drive.deletePermanentlyToggle')}</span>
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 border border-[var(--line)]/60 text-xs text-neutral-300 cursor-pointer"
              >
                {t('admin.drive.cancel')}
              </button>
              <button
                type="button"
                disabled={busyAction}
                onClick={() => void handleConfirmDelete()}
                className="px-4 py-2 border border-red-500 bg-red-600 text-white text-xs font-bold hover:bg-red-500 disabled:opacity-50 cursor-pointer"
              >
                {deleteTarget.permanent
                  ? t('admin.drive.confirmDeletePermanent')
                  : t('admin.drive.confirmTrash')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
