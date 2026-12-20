import React, { useRef, useState } from 'react';
import {
  Bold,
  Eye,
  Heading2,
  Heading3,
  Italic,
  Link as LinkIcon,
  List,
  ListOrdered,
  Quote,
  Sparkles,
  Loader2,
  Check,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { RichTextView } from '../../components/RichTextView';
import type { SupportedLanguage } from '../../i18n';
import {
  markTranslationReviewed,
  saveMachineDraftTranslation,
  type TrilingualText,
} from '../../lib/types';
import { requestAiTranslation } from '../adminService';

interface RichTextEditorProps {
  label: string;
  value: TrilingualText;
  onChange: (next: TrilingualText) => void;
  contextHint?: string;
}

const LANG_TABS: { code: SupportedLanguage; label: string; dir: 'rtl' | 'ltr' }[] =
  [
    { code: 'ar', label: 'العربية (AR)', dir: 'rtl' },
    { code: 'en', label: 'English (EN)', dir: 'ltr' },
    { code: 'zh', label: '简体中文 (ZH)', dir: 'ltr' },
  ];

export const RichTextEditor: React.FC<RichTextEditorProps> = ({
  label,
  value,
  onChange,
  contextHint,
}) => {
  const { t } = useTranslation();
  const [activeLang, setActiveLang] = useState<SupportedLanguage>('en');
  const [previewMode, setPreviewMode] = useState(false);
  const [translating, setTranslating] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const currentText = value[activeLang] ?? '';
  const currentStatus = value.status?.[activeLang] ?? 'draft';

  const setTextForLang = (lang: SupportedLanguage, text: string) => {
    onChange({
      ...value,
      [lang]: text,
      status: {
        ...value.status,
        [lang]: value.status?.[lang] ?? 'draft',
      },
    });
  };

  const toggleStatus = (lang: SupportedLanguage) => {
    const curr = value.status?.[lang] ?? 'draft';
    if (curr === 'draft') {
      onChange(markTranslationReviewed(value, lang));
    } else {
      onChange({
        ...value,
        status: {
          ...value.status,
          [lang]: 'draft',
        },
      });
    }
  };

  const applyWrap = (prefix: string, suffix = '', placeholder = '') => {
    const el = textareaRef.current;
    if (!el) return;
    const start = el.selectionStart ?? currentText.length;
    const end = el.selectionEnd ?? currentText.length;
    const selected = currentText.slice(start, end) || placeholder;
    const next =
      currentText.slice(0, start) +
      prefix +
      selected +
      suffix +
      currentText.slice(end);
    setTextForLang(activeLang, next);
    window.requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(
        start + prefix.length,
        start + prefix.length + selected.length
      );
    });
  };

  const applyLinePrefix = (prefix: string) => {
    const el = textareaRef.current;
    if (!el) return;
    const start = el.selectionStart ?? 0;
    const lineStart = currentText.lastIndexOf('\n', start - 1) + 1;
    const next =
      currentText.slice(0, lineStart) + prefix + currentText.slice(lineStart);
    setTextForLang(activeLang, next);
    window.requestAnimationFrame(() => {
      el.focus();
    });
  };

  const handleAiTranslate = async () => {
    setAiError(null);
    const chosenSource = currentText.trim()
      ? activeLang
      : value.en?.trim()
      ? 'en'
      : value.ar?.trim()
      ? 'ar'
      : 'zh';
    if (!value[chosenSource]?.trim()) {
      setAiError(t('admin.translations.emptySourceError'));
      return;
    }
    setTranslating(true);
    try {
      const res = await requestAiTranslation({
        textByLang: { ar: value.ar, en: value.en, zh: value.zh },
        sourceLang: chosenSource,
        context: contextHint || label,
      });
      let updated: TrilingualText = { ...value };
      (['ar', 'en', 'zh'] as SupportedLanguage[]).forEach((lang) => {
        if (lang !== chosenSource && res[lang]) {
          updated = saveMachineDraftTranslation(updated, lang, res[lang]);
        }
      });
      onChange(updated);
    } catch (err) {
      setAiError(
        err instanceof Error ? err.message : t('admin.translations.aiError')
      );
    } finally {
      setTranslating(false);
    }
  };

  return (
    <div className="border border-[var(--line)]/50 bg-[var(--black)]/40 p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--line)]/30 pb-2.5">
        <span className="text-xs font-semibold text-[var(--white)]">{label}</span>

        <div className="flex flex-wrap items-center gap-2">
          {LANG_TABS.map((tab) => {
            const st = value.status?.[tab.code] ?? 'draft';
            const active = activeLang === tab.code;
            return (
              <button
                key={tab.code}
                type="button"
                onClick={() => setActiveLang(tab.code)}
                className={`px-2.5 py-1 text-[11px] border cursor-pointer transition-colors ${
                  active
                    ? 'border-[var(--accent-gold)] bg-[var(--accent-gold)]/15 text-[var(--accent-gold)]'
                    : 'border-[var(--line)]/40 text-neutral-300 hover:text-[var(--white)]'
                }`}
              >
                {tab.label} · {st === 'reviewed' ? '✓' : '•'}
              </button>
            );
          })}

          <button
            type="button"
            disabled={translating}
            onClick={handleAiTranslate}
            className="inline-flex items-center gap-1.5 px-3 py-1 border border-[var(--accent-gold)]/80 text-[11px] text-[var(--accent-gold)] hover:bg-[var(--accent-gold)] hover:text-[var(--black)] disabled:opacity-50 cursor-pointer"
          >
            {translating ? (
              <Loader2 size={12} className="animate-spin" />
            ) : (
              <Sparkles size={12} />
            )}
            <span>{t('admin.translations.translateAi')}</span>
          </button>
        </div>
      </div>

      {aiError && (
        <div className="text-[11px] text-red-400 border border-red-500/40 bg-red-950/30 px-2.5 py-1.5">
          {aiError}
        </div>
      )}

      {/* Formatting Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-[var(--panel-dark)] border border-[var(--line)]/40 px-2.5 py-1.5">
        <div className="flex flex-wrap items-center gap-1">
          <button
            type="button"
            title="H2"
            onClick={() => applyLinePrefix('## ')}
            className="p-1.5 text-neutral-300 hover:text-[var(--accent-gold)] cursor-pointer"
          >
            <Heading2 size={14} />
          </button>
          <button
            type="button"
            title="H3"
            onClick={() => applyLinePrefix('### ')}
            className="p-1.5 text-neutral-300 hover:text-[var(--accent-gold)] cursor-pointer"
          >
            <Heading3 size={14} />
          </button>
          <button
            type="button"
            title="Bold"
            onClick={() => applyWrap('**', '**', 'text')}
            className="p-1.5 text-neutral-300 hover:text-[var(--accent-gold)] cursor-pointer"
          >
            <Bold size={14} />
          </button>
          <button
            type="button"
            title="Italic"
            onClick={() => applyWrap('*', '*', 'text')}
            className="p-1.5 text-neutral-300 hover:text-[var(--accent-gold)] cursor-pointer"
          >
            <Italic size={14} />
          </button>
          <button
            type="button"
            title="Bullet list"
            onClick={() => applyLinePrefix('- ')}
            className="p-1.5 text-neutral-300 hover:text-[var(--accent-gold)] cursor-pointer"
          >
            <List size={14} />
          </button>
          <button
            type="button"
            title="Ordered list"
            onClick={() => applyLinePrefix('1. ')}
            className="p-1.5 text-neutral-300 hover:text-[var(--accent-gold)] cursor-pointer"
          >
            <ListOrdered size={14} />
          </button>
          <button
            type="button"
            title="Quote"
            onClick={() => applyLinePrefix('> ')}
            className="p-1.5 text-neutral-300 hover:text-[var(--accent-gold)] cursor-pointer"
          >
            <Quote size={14} />
          </button>
          <button
            type="button"
            title="Link"
            onClick={() => applyWrap('[', '](https://egyptcranes.com)', 'link')}
            className="p-1.5 text-neutral-300 hover:text-[var(--accent-gold)] cursor-pointer"
          >
            <LinkIcon size={14} />
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => toggleStatus(activeLang)}
            className={`inline-flex items-center gap-1 px-2 py-0.5 text-[10px] border cursor-pointer ${
              currentStatus === 'reviewed'
                ? 'border-emerald-500/60 bg-emerald-950/40 text-emerald-300'
                : 'border-amber-500/60 bg-amber-950/40 text-amber-300'
            }`}
          >
            {currentStatus === 'reviewed' && <Check size={10} />}
            <span>
              {currentStatus === 'reviewed'
                ? t('admin.translations.reviewed')
                : t('admin.translations.draft')}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setPreviewMode((v) => !v)}
            className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] border cursor-pointer ${
              previewMode
                ? 'border-[var(--accent-gold)] text-[var(--accent-gold)]'
                : 'border-[var(--line)]/50 text-neutral-300'
            }`}
          >
            <Eye size={12} />
            <span>{t('admin.common.preview')}</span>
          </button>
        </div>
      </div>

      {previewMode ? (
        <div
          dir={activeLang === 'ar' ? 'rtl' : 'ltr'}
          className="min-h-[220px] border border-[var(--line)]/40 bg-[var(--panel-dark)] p-4"
        >
          {currentText.trim() ? (
            <RichTextView content={currentText} />
          ) : (
            <p className="text-xs text-neutral-400">{t('admin.common.emptyPreview')}</p>
          )}
        </div>
      ) : (
        <textarea
          ref={textareaRef}
          dir={activeLang === 'ar' ? 'rtl' : 'ltr'}
          rows={10}
          value={currentText}
          onChange={(e) => setTextForLang(activeLang, e.target.value)}
          className="w-full bg-[var(--panel-dark)] border border-[var(--line)]/50 px-3 py-2.5 text-xs text-[var(--white)] font-mono focus:outline-none focus:border-[var(--accent-gold)] resize-y"
        />
      )}
    </div>
  );
};
