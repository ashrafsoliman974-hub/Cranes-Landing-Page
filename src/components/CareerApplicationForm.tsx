import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  FileText,
  FolderPlus,
  HardDrive,
  Loader2,
  RotateCcw,
  Send,
  Trash2,
  Upload,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { WhatsAppIcon } from './Icons';
import { GoogleSignInButton } from './GoogleSignInButton';
import { useLanguageSwitch } from './LanguageRouter';
import { submitCareerApplication } from '../lib/dataService';
import {
  clearDriveAccessToken,
  getDriveAccessToken,
  signInWithGoogleForDrive,
} from '../lib/googleDriveAuth';
import {
  CAREERS_DRIVE_ROOT_FOLDER,
  DriveApiError,
  uploadApplicantCvToDrive,
  type ApplicantCvUploadResult,
} from '../lib/googleDriveService';
import {
  resolvePublicText,
  type CareerRoleItem,
  type PublicSiteSettings,
} from '../lib/types';

interface CareerApplicationFormProps {
  settings: PublicSiteSettings;
  activeRoles: CareerRoleItem[];
  selectedRoleId: string;
  onSelectedRoleChange: (roleId: string) => void;
}

const MAX_CV_BYTES = 8 * 1024 * 1024; // 8 MB
const ACCEPTED_EXTENSIONS = ['.pdf', '.doc', '.docx'];
const ACCEPTED_MIMES = [
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
];

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function isAllowedCvFile(file: File): boolean {
  const lower = file.name.toLowerCase();
  const hasAllowedExt = ACCEPTED_EXTENSIONS.some((ext) => lower.endsWith(ext));
  const hasAllowedMime = !file.type || ACCEPTED_MIMES.includes(file.type);
  return hasAllowedExt && hasAllowedMime;
}

function buildWhatsappUrl(
  baseHref: string,
  message: string
): string {
  const cleanBase = baseHref.split('?')[0] || 'https://wa.me/201008181125';
  return `${cleanBase}?text=${encodeURIComponent(message)}`;
}

interface SubmittedSnapshot {
  applicationId: string;
  fullName: string;
  email: string;
  phone: string;
  roleTitle: string;
  experienceYears: string;
  city: string;
  portfolioUrl: string;
  coverNote: string;
  cvFileName: string;
  emailSent: boolean;
  driveResult: ApplicantCvUploadResult | null;
}

export const CareerApplicationForm: React.FC<CareerApplicationFormProps> = ({
  settings,
  activeRoles,
  selectedRoleId,
  onSelectedRoleChange,
}) => {
  const { t } = useTranslation();
  const { currentLang } = useLanguageSwitch();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [customRoleTitle, setCustomRoleTitle] = useState('');
  const [experienceYears, setExperienceYears] = useState('');
  const [city, setCity] = useState('');
  const [portfolioUrl, setPortfolioUrl] = useState('');
  const [coverNote, setCoverNote] = useState('');
  const [honeypot, setHoneypot] = useState('');

  const [cvFile, setCvFile] = useState<File | null>(null);
  const [cvError, setCvError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);

  const [driveToken, setDriveToken] = useState<string | null>(() =>
    getDriveAccessToken()
  );
  const [driveUserEmail, setDriveUserEmail] = useState<string | null>(null);
  const [driveConnecting, setDriveConnecting] = useState(false);
  const [driveUploading, setDriveUploading] = useState(false);
  const [driveError, setDriveError] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [submitStep, setSubmitStep] = useState<'idle' | 'uploading' | 'saving'>('idle');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState<SubmittedSnapshot | null>(null);

  useEffect(() => {
    const existing = getDriveAccessToken();
    if (existing && !driveToken) {
      setDriveToken(existing);
    }
  }, [driveToken]);

  const resolvedSelectedRole = activeRoles.find((r) => r.id === selectedRoleId);
  const effectiveRoleTitle =
    selectedRoleId === 'custom'
      ? customRoleTitle.trim()
      : resolvedSelectedRole
        ? resolvePublicText(resolvedSelectedRole.title, currentLang)
        : t('careers.form.generalRoleOption');

  const handleFileSelection = (file: File | null | undefined) => {
    if (!file) return;
    setCvError(null);
    if (!isAllowedCvFile(file)) {
      setCvError(t('careers.form.cvTypeError'));
      return;
    }
    if (file.size > MAX_CV_BYTES) {
      setCvError(t('careers.form.cvSizeError'));
      return;
    }
    setCvFile(file);
  };

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragging(false);
    const file = event.dataTransfer.files?.[0];
    handleFileSelection(file);
  };

  const handleConnectDrive = async (): Promise<string | null> => {
    setDriveError(null);
    setDriveConnecting(true);
    try {
      const { user, accessToken } = await signInWithGoogleForDrive();
      setDriveToken(accessToken);
      setDriveUserEmail(user.email || user.displayName || null);
      return accessToken;
    } catch (err) {
      setDriveError(
        err instanceof Error ? err.message : t('careers.form.driveConnectError')
      );
      return null;
    } finally {
      setDriveConnecting(false);
    }
  };

  const handleDisconnectDrive = () => {
    clearDriveAccessToken();
    setDriveToken(null);
    setDriveUserEmail(null);
    setDriveError(null);
  };

  const buildWhatsappMessage = (snap: SubmittedSnapshot): string => {
    const brandName =
      resolvePublicText(settings.name, currentLang) || t('brand.name');
    const lines = [
      t('careers.whatsapp.header', { brand: brandName }),
      `${t('careers.whatsapp.refLabel')}: ${snap.applicationId || '-'}`,
      `${t('careers.whatsapp.nameLabel')}: ${snap.fullName}`,
      `${t('careers.whatsapp.roleLabel')}: ${snap.roleTitle}`,
      `${t('careers.whatsapp.phoneLabel')}: ${snap.phone}`,
      `${t('careers.whatsapp.emailLabel')}: ${snap.email}`,
    ];
    if (snap.experienceYears) {
      lines.push(
        `${t('careers.whatsapp.experienceLabel')}: ${snap.experienceYears}`
      );
    }
    if (snap.city) {
      lines.push(`${t('careers.whatsapp.cityLabel')}: ${snap.city}`);
    }
    lines.push(`${t('careers.whatsapp.cvFileLabel')}: ${snap.cvFileName}`);
    if (snap.driveResult) {
      lines.push(
        `${t('careers.whatsapp.driveFolderLabel')}: ${snap.driveResult.folderUrl}`
      );
      lines.push(
        `${t('careers.whatsapp.driveFileLabel')}: ${snap.driveResult.fileUrl}`
      );
    } else {
      lines.push(t('careers.whatsapp.attachReminder'));
    }
    if (snap.coverNote) {
      lines.push(`${t('careers.whatsapp.noteLabel')}: ${snap.coverNote}`);
    }
    return lines.join('\n');
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setFormError(null);
    setCvError(null);
    setDriveError(null);

    if (honeypot.trim().length > 0) return;

    const cleanName = fullName.trim();
    const cleanEmail = email.trim();
    const cleanPhone = phone.trim();
    const cleanPortfolio = portfolioUrl.trim();

    if (cleanName.length < 2) {
      setFormError(t('careers.form.nameRequired'));
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setFormError(t('careers.form.emailInvalid'));
      return;
    }
    if (cleanPhone.length < 5) {
      setFormError(t('careers.form.phoneRequired'));
      return;
    }
    if (selectedRoleId === 'custom' && customRoleTitle.trim().length < 2) {
      setFormError(t('careers.form.roleRequired'));
      return;
    }
    if (cleanPortfolio && !/^https?:\/\//i.test(cleanPortfolio)) {
      setFormError(t('careers.form.portfolioInvalid'));
      return;
    }
    if (!cvFile) {
      setCvError(t('careers.form.cvRequired'));
      return;
    }

    setSubmitting(true);
    let driveResult: ApplicantCvUploadResult | null = null;

    try {
      const token = driveToken || getDriveAccessToken();
      if (token) {
        setSubmitStep('uploading');
        try {
          driveResult = await uploadApplicantCvToDrive(
            token,
            cleanName,
            cvFile,
            CAREERS_DRIVE_ROOT_FOLDER
          );
        } catch (err) {
          if (err instanceof DriveApiError && err.status === 401) {
            clearDriveAccessToken();
            setDriveToken(null);
            setDriveUserEmail(null);
            setDriveError(t('careers.form.driveSessionExpired'));
          } else {
            setDriveError(
              err instanceof Error
                ? err.message
                : t('careers.form.driveUploadError')
            );
          }
          setSubmitting(false);
          setSubmitStep('idle');
          return;
        }
      }

      setSubmitStep('saving');
      const result = await submitCareerApplication({
        fullName: cleanName,
        email: cleanEmail,
        phone: cleanPhone,
        roleId: selectedRoleId || 'general',
        roleTitle: effectiveRoleTitle,
        experienceYears: experienceYears.trim(),
        city: city.trim(),
        portfolioUrl: cleanPortfolio,
        coverNote: coverNote.trim(),
        cvFileName: cvFile.name,
        cvFileSize: cvFile.size,
        cvMimeType: cvFile.type || 'application/octet-stream',
        driveFolderId: driveResult?.folderId,
        driveFolderUrl: driveResult?.folderUrl,
        driveFileId: driveResult?.fileId,
        driveFileUrl: driveResult?.fileUrl,
        locale: currentLang,
        honeypot: '',
      });

      setSubmitted({
        applicationId: result.applicationId,
        fullName: cleanName,
        email: cleanEmail,
        phone: cleanPhone,
        roleTitle: effectiveRoleTitle,
        experienceYears: experienceYears.trim(),
        city: city.trim(),
        portfolioUrl: cleanPortfolio,
        coverNote: coverNote.trim(),
        cvFileName: cvFile.name,
        emailSent: result.emailSent,
        driveResult,
      });
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : t('careers.form.submitError')
      );
    } finally {
      setSubmitting(false);
      setSubmitStep('idle');
    }
  };

  const handlePostSubmitDriveUpload = async () => {
    if (!submitted || !cvFile) return;
    setDriveError(null);
    let token = driveToken || getDriveAccessToken();
    if (!token) {
      token = await handleConnectDrive();
      if (!token) return;
    }

    setDriveUploading(true);
    try {
      const uploaded = await uploadApplicantCvToDrive(
        token,
        submitted.fullName,
        cvFile,
        CAREERS_DRIVE_ROOT_FOLDER
      );
      setSubmitted((prev) =>
        prev ? { ...prev, driveResult: uploaded } : prev
      );
    } catch (err) {
      if (err instanceof DriveApiError && err.status === 401) {
        clearDriveAccessToken();
        setDriveToken(null);
        setDriveUserEmail(null);
        setDriveError(t('careers.form.driveSessionExpired'));
      } else {
        setDriveError(
          err instanceof Error ? err.message : t('careers.form.driveUploadError')
        );
      }
    } finally {
      setDriveUploading(false);
    }
  };

  const handleReset = () => {
    setSubmitted(null);
    setFullName('');
    setEmail('');
    setPhone('');
    setCustomRoleTitle('');
    setExperienceYears('');
    setCity('');
    setPortfolioUrl('');
    setCoverNote('');
    setCvFile(null);
    setCvError(null);
    setFormError(null);
    setDriveError(null);
  };

  if (submitted) {
    const whatsappHref = buildWhatsappUrl(
      settings.contact.whatsappHref,
      buildWhatsappMessage(submitted)
    );

    return (
      <div className="border border-[var(--accent-gold)]/50 bg-[var(--black)]/65 p-6 sm:p-8 space-y-6">
        <div className="flex items-start gap-4">
          <div className="w-11 h-11 rounded-xl border border-emerald-500/50 bg-emerald-500/10 flex items-center justify-center shrink-0 text-emerald-400">
            <CheckCircle2 size={22} />
          </div>
          <div className="space-y-1.5 min-w-0">
            <h3 className="text-xl font-bold text-[var(--white)]">
              {t('careers.success.title')}
            </h3>
            <p className="text-sm text-neutral-300 leading-relaxed">
              {t('careers.success.subtitle', {
                name: submitted.fullName,
                role: submitted.roleTitle,
              })}
            </p>
            <p className="text-xs text-neutral-400 tabular-nums" dir="ltr">
              {t('careers.success.refLabel')}: {submitted.applicationId}
            </p>
          </div>
        </div>

        {/* Google Drive Result or 1-Click Upload Option */}
        {submitted.driveResult ? (
          <div className="border border-emerald-500/40 bg-emerald-950/20 p-4 space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-emerald-300">
              <FolderPlus size={15} />
              <span>{t('careers.success.driveUploadedTitle')}</span>
            </div>
            <p className="text-xs text-neutral-300 leading-relaxed">
              {t('careers.success.driveUploadedBody', {
                folder: submitted.fullName,
              })}
            </p>
            <div className="flex flex-wrap gap-3">
              <a
                href={submitted.driveResult.folderUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-3.5 py-2 border border-emerald-500/60 text-xs text-emerald-200 hover:bg-emerald-500/15 transition-colors"
              >
                <HardDrive size={14} />
                <span>{t('careers.success.openDriveFolder')}</span>
                <ExternalLink size={12} />
              </a>
              <a
                href={submitted.driveResult.fileUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-3.5 py-2 border border-[var(--line)]/60 text-xs text-[var(--white)] hover:border-[var(--accent-gold)] hover:text-[var(--accent-gold)] transition-colors"
              >
                <FileText size={14} />
                <span>{t('careers.success.openDriveCv')}</span>
                <ExternalLink size={12} />
              </a>
            </div>
          </div>
        ) : (
          <div className="border border-[var(--line)]/50 bg-[var(--panel-dark)]/70 p-4 space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--accent-gold)]">
              <HardDrive size={15} />
              <span>{t('careers.success.drivePendingTitle')}</span>
            </div>
            <p className="text-xs text-neutral-300 leading-relaxed">
              {t('careers.success.drivePendingBody', {
                folder: submitted.fullName,
              })}
            </p>
            {driveError && (
              <p className="text-xs text-red-300">{driveError}</p>
            )}
            <div className="flex flex-wrap items-center gap-3">
              {driveToken ? (
                <button
                  type="button"
                  onClick={() => void handlePostSubmitDriveUpload()}
                  disabled={driveUploading || !cvFile}
                  className="inline-flex items-center gap-2 px-4 py-2.5 border border-[var(--accent-gold)] bg-[var(--accent-gold)] text-[var(--black)] text-xs font-bold hover:brightness-110 disabled:opacity-60 cursor-pointer transition-all"
                >
                  {driveUploading ? (
                    <Loader2 size={14} className="animate-spin" />
                  ) : (
                    <FolderPlus size={14} />
                  )}
                  <span>
                    {driveUploading
                      ? t('careers.form.uploadingDrive')
                      : t('careers.success.uploadDriveNow')}
                  </span>
                </button>
              ) : (
                <GoogleSignInButton
                  onClick={() => void handlePostSubmitDriveUpload()}
                  disabled={driveConnecting || driveUploading || !cvFile}
                  label={
                    driveConnecting || driveUploading
                      ? t('careers.form.uploadingDrive')
                      : t('careers.success.connectAndUploadDrive')
                  }
                />
              )}
            </div>
          </div>
        )}

        {/* Primary Action: Send Application to Company WhatsApp */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 pt-2 border-t border-[var(--line)]/40">
          <a
            href={whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2.5 px-6 py-3.5 bg-[#25D366] text-[#052e16] text-sm font-bold hover:brightness-105 transition-all"
          >
            <WhatsAppIcon size={18} />
            <span>{t('careers.success.sendWhatsapp')}</span>
            <ExternalLink size={14} />
          </a>

          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center justify-center gap-2 px-5 py-3.5 border border-[var(--line)] text-xs text-[var(--white)] hover:border-[var(--accent-gold)] hover:text-[var(--accent-gold)] transition-colors cursor-pointer"
          >
            <RotateCcw size={14} />
            <span>{t('careers.success.submitAnother')}</span>
          </button>
        </div>

        <p className="text-[11px] text-neutral-400 leading-relaxed">
          {submitted.driveResult
            ? t('careers.success.whatsappWithDriveHint')
            : t('careers.success.whatsappAttachHint')}
        </p>
      </div>
    );
  }

  return (
    <form
      onSubmit={(e) => void handleSubmit(e)}
      className="border border-[var(--line)]/50 bg-[var(--black)]/55 p-6 sm:p-8 space-y-6"
      noValidate
    >
      <div className="space-y-1.5 border-b border-[var(--line)]/40 pb-4">
        <h3 className="text-xl font-bold text-[var(--white)]">
          {t('careers.form.heading')}
        </h3>
        <p className="text-xs sm:text-sm text-neutral-300">
          {t('careers.form.subheading')}
        </p>
      </div>

      {/* Honeypot */}
      <input
        type="text"
        name="companyWebsite"
        tabIndex={-1}
        autoComplete="off"
        value={honeypot}
        onChange={(e) => setHoneypot(e.target.value)}
        className="hidden"
        aria-hidden="true"
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <label className="block space-y-1.5">
          <span className="text-xs text-neutral-300">
            {t('careers.form.fullName')} *
          </span>
          <input
            type="text"
            required
            maxLength={150}
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder={t('careers.form.fullNamePlaceholder')}
            className="w-full px-3.5 py-2.5 bg-[var(--panel-dark)] border border-[var(--line)]/60 text-sm text-[var(--white)] placeholder:text-neutral-500 focus:outline-none focus:border-[var(--accent-gold)]"
          />
        </label>

        <label className="block space-y-1.5">
          <span className="text-xs text-neutral-300">
            {t('careers.form.email')} *
          </span>
          <input
            type="email"
            required
            dir="ltr"
            maxLength={200}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@example.com"
            className="w-full px-3.5 py-2.5 bg-[var(--panel-dark)] border border-[var(--line)]/60 text-sm text-[var(--white)] placeholder:text-neutral-500 focus:outline-none focus:border-[var(--accent-gold)]"
          />
        </label>

        <label className="block space-y-1.5">
          <span className="text-xs text-neutral-300">
            {t('careers.form.phone')} *
          </span>
          <input
            type="tel"
            required
            dir="ltr"
            maxLength={40}
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+20 100 000 0000"
            className="w-full px-3.5 py-2.5 bg-[var(--panel-dark)] border border-[var(--line)]/60 text-sm text-[var(--white)] placeholder:text-neutral-500 focus:outline-none focus:border-[var(--accent-gold)]"
          />
        </label>

        <label className="block space-y-1.5">
          <span className="text-xs text-neutral-300">
            {t('careers.form.position')} *
          </span>
          <select
            value={selectedRoleId}
            onChange={(e) => onSelectedRoleChange(e.target.value)}
            className="w-full px-3.5 py-2.5 bg-[var(--panel-dark)] border border-[var(--line)]/60 text-sm text-[var(--white)] focus:outline-none focus:border-[var(--accent-gold)]"
          >
            <option value="general">{t('careers.form.generalRoleOption')}</option>
            {activeRoles.map((role) => (
              <option key={role.id} value={role.id}>
                {resolvePublicText(role.title, currentLang)}
              </option>
            ))}
            <option value="custom">{t('careers.form.customRoleOption')}</option>
          </select>
        </label>

        {selectedRoleId === 'custom' && (
          <label className="block space-y-1.5 md:col-span-2">
            <span className="text-xs text-neutral-300">
              {t('careers.form.customRoleLabel')} *
            </span>
            <input
              type="text"
              required
              maxLength={200}
              value={customRoleTitle}
              onChange={(e) => setCustomRoleTitle(e.target.value)}
              placeholder={t('careers.form.customRolePlaceholder')}
              className="w-full px-3.5 py-2.5 bg-[var(--panel-dark)] border border-[var(--line)]/60 text-sm text-[var(--white)] placeholder:text-neutral-500 focus:outline-none focus:border-[var(--accent-gold)]"
            />
          </label>
        )}

        <label className="block space-y-1.5">
          <span className="text-xs text-neutral-300">
            {t('careers.form.experienceYears')}
          </span>
          <input
            type="text"
            maxLength={40}
            value={experienceYears}
            onChange={(e) => setExperienceYears(e.target.value)}
            placeholder={t('careers.form.experiencePlaceholder')}
            className="w-full px-3.5 py-2.5 bg-[var(--panel-dark)] border border-[var(--line)]/60 text-sm text-[var(--white)] placeholder:text-neutral-500 focus:outline-none focus:border-[var(--accent-gold)]"
          />
        </label>

        <label className="block space-y-1.5">
          <span className="text-xs text-neutral-300">
            {t('careers.form.city')}
          </span>
          <input
            type="text"
            maxLength={120}
            value={city}
            onChange={(e) => setCity(e.target.value)}
            placeholder={t('careers.form.cityPlaceholder')}
            className="w-full px-3.5 py-2.5 bg-[var(--panel-dark)] border border-[var(--line)]/60 text-sm text-[var(--white)] placeholder:text-neutral-500 focus:outline-none focus:border-[var(--accent-gold)]"
          />
        </label>

        <label className="block space-y-1.5 md:col-span-2">
          <span className="text-xs text-neutral-300">
            {t('careers.form.portfolioUrl')}
          </span>
          <input
            type="url"
            dir="ltr"
            maxLength={500}
            value={portfolioUrl}
            onChange={(e) => setPortfolioUrl(e.target.value)}
            placeholder="https://linkedin.com/in/..."
            className="w-full px-3.5 py-2.5 bg-[var(--panel-dark)] border border-[var(--line)]/60 text-sm text-[var(--white)] placeholder:text-neutral-500 focus:outline-none focus:border-[var(--accent-gold)]"
          />
        </label>

        <label className="block space-y-1.5 md:col-span-2">
          <span className="text-xs text-neutral-300">
            {t('careers.form.coverNote')}
          </span>
          <textarea
            rows={3}
            maxLength={2000}
            value={coverNote}
            onChange={(e) => setCoverNote(e.target.value)}
            placeholder={t('careers.form.coverNotePlaceholder')}
            className="w-full px-3.5 py-2.5 bg-[var(--panel-dark)] border border-[var(--line)]/60 text-sm text-[var(--white)] placeholder:text-neutral-500 focus:outline-none focus:border-[var(--accent-gold)] resize-y"
          />
        </label>
      </div>

      {/* CV Upload Dropzone */}
      <div className="space-y-2">
        <span className="block text-xs text-neutral-300">
          {t('careers.form.cvLabel')} *
        </span>
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          onChange={(e) => handleFileSelection(e.target.files?.[0])}
          className="hidden"
        />

        {cvFile ? (
          <div className="flex items-center justify-between gap-3 border border-[var(--accent-gold)]/50 bg-[var(--accent-gold)]/5 px-4 py-3.5">
            <div className="flex items-center gap-3 min-w-0">
              <FileText size={20} className="text-[var(--accent-gold)] shrink-0" />
              <div className="min-w-0">
                <p className="text-sm text-[var(--white)] font-medium truncate" dir="auto">
                  {cvFile.name}
                </p>
                <p className="text-xs text-neutral-400 tabular-nums">
                  {formatFileSize(cvFile.size)}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-3 py-1.5 border border-[var(--line)] text-xs text-neutral-200 hover:border-[var(--accent-gold)] hover:text-[var(--accent-gold)] cursor-pointer transition-colors"
              >
                {t('careers.form.changeFile')}
              </button>
              <button
                type="button"
                onClick={() => setCvFile(null)}
                aria-label={t('careers.form.removeFile')}
                className="p-1.5 border border-[var(--line)]/60 text-neutral-400 hover:border-red-400 hover:text-red-300 cursor-pointer transition-colors"
              >
                <Trash2 size={14} />
              </button>
            </div>
          </div>
        ) : (
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                fileInputRef.current?.click();
              }
            }}
            className={`border-2 border-dashed px-6 py-8 text-center transition-colors cursor-pointer ${
              dragging
                ? 'border-[var(--accent-gold)] bg-[var(--accent-gold)]/10'
                : 'border-[var(--line)]/70 bg-[var(--panel-dark)]/40 hover:border-[var(--accent-gold)]/70'
            }`}
          >
            <Upload
              size={24}
              className="mx-auto mb-2 text-[var(--accent-gold)]"
            />
            <p className="text-sm text-[var(--white)] font-medium">
              {t('careers.form.cvDropPrompt')}
            </p>
            <p className="text-xs text-neutral-400 mt-1">
              {t('careers.form.cvFormatsHint')}
            </p>
          </div>
        )}

        {cvError && (
          <p className="text-xs text-red-300" role="alert">
            {cvError}
          </p>
        )}
      </div>

      {/* Google Drive Folder Upload Connection */}
      <div className="border border-[var(--line)]/50 bg-[var(--panel-dark)]/60 p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-[var(--accent-gold)]">
            <HardDrive size={15} />
            <span>{t('careers.form.driveTitle')}</span>
          </div>
          {driveToken && (
            <span className="text-[11px] text-emerald-300">
              {driveUserEmail || t('careers.form.driveConnected')}
            </span>
          )}
        </div>

        <p className="text-xs text-neutral-300 leading-relaxed">
          {t('careers.form.driveDescription', {
            folder: fullName.trim() || t('careers.form.applicantFolderSample'),
          })}
        </p>

        {driveError && (
          <p className="text-xs text-red-300" role="alert">
            {driveError}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-3">
          {driveToken ? (
            <>
              <span className="inline-flex items-center gap-1.5 text-xs text-emerald-300">
                <CheckCircle2 size={14} />
                <span>{t('careers.form.driveReadyBadge')}</span>
              </span>
              <button
                type="button"
                onClick={handleDisconnectDrive}
                className="text-xs text-neutral-400 hover:text-[var(--white)] underline underline-offset-4 cursor-pointer"
              >
                {t('careers.form.driveDisconnect')}
              </button>
            </>
          ) : (
            <GoogleSignInButton
              onClick={() => void handleConnectDrive()}
              disabled={driveConnecting}
              label={
                driveConnecting
                  ? t('careers.form.driveConnecting')
                  : t('careers.form.driveConnectButton')
              }
            />
          )}
        </div>
      </div>

      {formError && (
        <div
          role="alert"
          className="border border-red-500/50 bg-red-950/30 px-4 py-3 text-xs text-red-200"
        >
          {formError}
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2 border-t border-[var(--line)]/40">
        <p className="text-[11px] text-neutral-400 max-w-md leading-relaxed">
          {t('careers.form.whatsappFlowNote')}
        </p>
        <button
          type="submit"
          disabled={submitting}
          className="inline-flex items-center justify-center gap-2.5 px-7 py-3.5 bg-[var(--accent-gold)] text-[var(--black)] text-sm font-bold hover:brightness-110 disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer transition-all shrink-0"
        >
          {submitting ? (
            <Loader2 size={16} className="animate-spin" />
          ) : (
            <Send size={15} />
          )}
          <span>
            {submitStep === 'uploading'
              ? t('careers.form.uploadingDrive')
              : submitStep === 'saving'
                ? t('careers.form.submitting')
                : t('careers.form.submit')}
          </span>
        </button>
      </div>
    </form>
  );
};
