import React, { useState } from 'react';
import { Check, Languages, Loader2, Sparkles } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { SupportedLanguage } from '../../i18n';
import {
  markTranslationReviewed,
  saveMachineDraftTranslation,
  type TrilingualText,
} from '../../lib/types';
import { requestAiTranslation } from '../adminService';

interface TrilingualFieldProps {
  label: string;
  value: TrilingualText;
  onChange: (next: TrilingualText) => void;
  multiline?: boolean;
  rows?: number;
  contextHint?: string;
}

const LANGS: { code: SupportedLanguage; label: string; dir: 'rtl' | 'ltr' }[] = [
  { code: 'ar', label: 'العربية (AR)', dir: 'rtl' },
  { code: 'en', label: 'English (EN)', dir: 'ltr' },
  { code: 'zh', label: '简体中文 (ZH)', dir: 'ltr' },
];

export const TrilingualField: React.FC<TrilingualFieldProps> = ({
  label,
  value,
  onChange,
  multiline = false,
  rows = 3,
  contextHint,
}) => {
  const { t } = useTranslation();
  const [sourceLang, setSourceLang] = useState<SupportedLanguage>(() => {
    if (value.en?.trim()) return 'en';
    if (value.ar?.trim()) return 'ar';
    if (value.zh?.trim()) return 'zh';
    return 'en';
  });
  const [translating, setTranslating] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const handleTextChange = (lang: SupportedLanguage, text: string) => {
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

  const handleTranslateWithAi = async () => {
    setAiError(null);
    const chosenSource = value[sourceLang]?.trim()
      ? sourceLang
      : value.en?.trim()
      ? 'en'
      : value.ar?.trim()
      ? 'ar'
      : value.zh?.trim()
      ? 'zh'
      : sourceLang;

    if (!value[chosenSource]?.trim()) {
      setAiError(t('admin.translations.emptySourceError'));
      return;
    }

    setTranslating(true);
    try {
      const translated = await requestAiTranslation({
        textByLang: {
          ar: value.ar,
          en: value.en,
          zh: value.zh,
        },
        sourceLang: chosenSource,
        context: contextHint || label,
      });

      let updated: TrilingualText = { ...value };
      (['ar', 'en', 'zh'] as SupportedLanguage[]).forEach((lang) => {
        if (lang !== chosenSource && translated[lang]) {
          // Enforce: AI output ALWAYS creates "draft" status
          updated = saveMachineDraftTranslation(updated, lang, translated[lang]);
        }
      });
      onChange(updated);
    } catch (error) {
      setAiError(
        error instanceof Error ? error.message : t('admin.translations.aiError')
      );
    } finally {
      setTranslating(false);
    }
  };

  return (
    <div className="border border-[var(--line)]/50 bg-[var(--black)]/40 p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--line)]/30 pb-2.5">
        <div className="flex items-center gap-2">
          <Languages size={14} className="text-[var(--accent-gold)]" />
          <span className="text-xs font-semibold text-[var(--white)]">
            {label}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label={t('admin.translations.sourceLang')}
            value={sourceLang}
            onChange={(e) => setSourceLang(e.target.value as SupportedLanguage)}
            className="bg-[var(--panel-dark)] border border-[var(--line)]/60 px-2 py-1 text-[11px] text-[var(--white)] focus:outline-none focus:border-[var(--accent-gold)]"
          >
            <option value="en">EN</option>
            <option value="ar">AR</option>
            <option value="zh">ZH</option>
          </select>

          <button
            type="button"
            disabled={translating}
            onClick={handleTranslateWithAi}
            className="inline-flex items-center gap-1.5 px-3 py-1 border border-[var(--accent-gold)]/80 text-[11px] text-[var(--accent-gold)] hover:bg-[var(--accent-gold)] hover:text-[var(--black)] disabled:opacity-50 transition-colors cursor-pointer"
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

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
        {LANGS.map((lang) => {
          const langStatus = value.status?.[lang.code] ?? 'draft';
          const isReviewed = langStatus === 'reviewed';
          return (
            <div key={lang.code} className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] text-neutral-400">{lang.label}</span>
                <button
                  type="button"
                  onClick={() => toggleStatus(lang.code)}
                  className={`inline-flex items-center gap-1 px-2 py-0.5 text-[10px] border cursor-pointer transition-colors ${
                    isReviewed
                      ? 'border-emerald-500/60 bg-emerald-950/40 text-emerald-300'
                      : 'border-amber-500/60 bg-amber-950/40 text-amber-300'
                  }`}
                >
                  {isReviewed && <Check size={10} />}
                  <span>
                    {isReviewed
                      ? t('admin.translations.reviewed')
                      : t('admin.translations.draft')}
                  </span>
                </button>
              </div>

              {multiline ? (
                <textarea
                  dir={lang.dir}
                  rows={rows}
                  value={value[lang.code] ?? ''}
                  onChange={(e) => handleTextChange(lang.code, e.target.value)}
                  className="w-full bg-[var(--panel-dark)] border border-[var(--line)]/50 px-3 py-2 text-xs text-[var(--white)] focus:outline-none focus:border-[var(--accent-gold)] resize-y"
                />
              ) : (
                <input
                  type="text"
                  dir={lang.dir}
                  value={value[lang.code] ?? ''}
                  onChange={(e) => handleTextChange(lang.code, e.target.value)}
                  className="w-full bg-[var(--panel-dark)] border border-[var(--line)]/50 px-3 py-2 text-xs text-[var(--white)] focus:outline-none focus:border-[var(--accent-gold)]"
                />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
