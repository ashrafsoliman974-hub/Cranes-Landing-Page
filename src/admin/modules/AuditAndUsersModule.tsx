import React, { useState } from 'react';
import { History, Plus, Shield, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { AdminUserRecord, AuditLogItem } from '../../lib/types';
import { removeAdminUser, saveAdminUser } from '../adminService';

interface AuditAndUsersModuleProps {
  auditLogs: AuditLogItem[];
  adminUsers: AdminUserRecord[];
  currentUserUid: string;
  onRefresh: () => Promise<void>;
}

export const AuditAndUsersModule: React.FC<AuditAndUsersModuleProps> = ({
  auditLogs,
  adminUsers,
  currentUserUid,
  onRefresh,
}) => {
  const { t } = useTranslation();
  const [subTab, setSubTab] = useState<'logs' | 'admins'>('logs');
  const [moduleFilter, setModuleFilter] = useState<string>('all');
  const [newUid, setNewUid] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newRole, setNewRole] = useState<'admin' | 'editor'>('admin');
  const [saving, setSaving] = useState(false);

  const modulesList = Array.from(new Set(auditLogs.map((l) => l.module))).filter(
    Boolean
  );
  const filteredLogs =
    moduleFilter === 'all'
      ? auditLogs
      : auditLogs.filter((l) => l.module === moduleFilter);

  const handleAddAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUid.trim() || !newEmail.trim()) return;
    setSaving(true);
    try {
      await saveAdminUser({
        uid: newUid.trim(),
        email: newEmail.trim(),
        role: newRole,
      });
      setNewUid('');
      setNewEmail('');
      await onRefresh();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3 border-b border-[var(--line)]/40 pb-4">
        <button
          type="button"
          onClick={() => setSubTab('logs')}
          className={`inline-flex items-center gap-2 px-4 py-2 text-xs border cursor-pointer ${
            subTab === 'logs'
              ? 'border-[var(--accent-gold)] bg-[var(--accent-gold)]/15 text-[var(--accent-gold)]'
              : 'border-[var(--line)]/50 text-neutral-300'
          }`}
        >
          <History size={14} />
          <span>
            {t('admin.audit.logsTab')} ({auditLogs.length})
          </span>
        </button>

        <button
          type="button"
          onClick={() => setSubTab('admins')}
          className={`inline-flex items-center gap-2 px-4 py-2 text-xs border cursor-pointer ${
            subTab === 'admins'
              ? 'border-[var(--accent-gold)] bg-[var(--accent-gold)]/15 text-[var(--accent-gold)]'
              : 'border-[var(--line)]/50 text-neutral-300'
          }`}
        >
          <Shield size={14} />
          <span>
            {t('admin.audit.adminsTab')} ({adminUsers.length})
          </span>
        </button>
      </div>

      {subTab === 'logs' && (
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <select
              value={moduleFilter}
              onChange={(e) => setModuleFilter(e.target.value)}
              className="bg-[var(--panel-dark)] border border-[var(--line)]/60 px-3 py-2 text-xs text-[var(--white)]"
            >
              <option value="all">{t('admin.common.all')}</option>
              {modulesList.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>

          <div className="border border-[var(--line)]/50 bg-[var(--panel-dark)] overflow-x-auto">
            <table className="w-full text-xs text-start border-collapse">
              <thead>
                <tr className="border-b border-[var(--line)]/40 text-neutral-400">
                  <th className="p-3 font-medium text-start">
                    {t('admin.audit.when')}
                  </th>
                  <th className="p-3 font-medium text-start">
                    {t('admin.audit.who')}
                  </th>
                  <th className="p-3 font-medium text-start">
                    {t('admin.audit.action')}
                  </th>
                  <th className="p-3 font-medium text-start">
                    {t('admin.audit.what')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {filteredLogs.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="p-8 text-center text-neutral-400">
                      {t('admin.audit.emptyLogs')}
                    </td>
                  </tr>
                ) : (
                  filteredLogs.map((log) => (
                    <tr
                      key={log.id}
                      className="border-b border-[var(--line)]/25 hover:bg-black/25"
                    >
                      <td className="p-3 whitespace-nowrap text-neutral-400 tabular-nums" dir="ltr">
                        {log.timestampMs
                          ? new Date(log.timestampMs).toLocaleString()
                          : '—'}
                      </td>
                      <td className="p-3 text-neutral-200" dir="ltr">
                        {log.actorEmail}
                      </td>
                      <td className="p-3">
                        <span className="px-2 py-0.5 border border-[var(--line)]/50 text-[10px] uppercase text-[var(--accent-gold)]">
                          {log.action} · {log.module}
                        </span>
                      </td>
                      <td className="p-3 text-neutral-200">{log.summary}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {subTab === 'admins' && (
        <div className="space-y-6">
          <form
            onSubmit={handleAddAdmin}
            className="border border-[var(--line)]/50 bg-[var(--panel-dark)] p-5 grid grid-cols-1 md:grid-cols-4 gap-4 items-end text-xs"
          >
            <label className="space-y-1">
              <span className="text-neutral-400">Firebase User UID</span>
              <input
                type="text"
                required
                dir="ltr"
                value={newUid}
                onChange={(e) => setNewUid(e.target.value)}
                placeholder="Firebase Auth UID"
                className="w-full bg-[var(--black)] border border-[var(--line)]/60 px-3 py-2 text-[var(--white)]"
              />
            </label>

            <label className="space-y-1">
              <span className="text-neutral-400">Email</span>
              <input
                type="email"
                required
                dir="ltr"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder="editor@egyptcranes.com"
                className="w-full bg-[var(--black)] border border-[var(--line)]/60 px-3 py-2 text-[var(--white)]"
              />
            </label>

            <label className="space-y-1">
              <span className="text-neutral-400">Role</span>
              <select
                value={newRole}
                onChange={(e) =>
                  setNewRole(e.target.value as 'admin' | 'editor')
                }
                className="w-full bg-[var(--black)] border border-[var(--line)]/60 px-3 py-2 text-[var(--white)]"
              >
                <option value="admin">admin</option>
                <option value="editor">editor</option>
              </select>
            </label>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center justify-center gap-2 py-2.5 border border-[var(--accent-gold)] bg-[var(--accent-gold)] text-[var(--black)] font-bold cursor-pointer"
            >
              <Plus size={14} />
              <span>{t('admin.audit.addAdmin')}</span>
            </button>
          </form>

          <div className="space-y-3">
            {adminUsers.map((admin) => (
              <div
                key={admin.uid}
                className="border border-[var(--line)]/50 bg-[var(--panel-dark)] p-4 flex flex-wrap items-center justify-between gap-4 text-xs"
              >
                <div>
                  <div className="font-bold text-[var(--white)]" dir="ltr">
                    {admin.email}
                  </div>
                  <div className="text-neutral-400 font-mono" dir="ltr">
                    {admin.uid} · {admin.role}
                  </div>
                </div>
                {admin.uid !== currentUserUid && (
                  <button
                    type="button"
                    onClick={async () => {
                      await removeAdminUser(admin.uid, admin.email);
                      await onRefresh();
                    }}
                    className="p-1.5 border border-red-500/40 text-red-400 cursor-pointer"
                  >
                    <Trash2 size={13} />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
