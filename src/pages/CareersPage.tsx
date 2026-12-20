import React from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowIcon, MailIcon } from '../components/Icons';
import { useLanguageSwitch } from '../components/LanguageRouter';
import { LayoutShell } from '../components/LayoutShell';
import { SeoHead } from '../components/SeoHead';
import { DarkPanel } from '../components/template/DarkPanel';
import { PageHero } from '../components/template/PageHero';
import { resolvePublicText } from '../lib/types';
import { useSiteSettings } from '../lib/usePublicData';

export const CareersPage: React.FC = () => {
  const { t } = useTranslation();
  const { currentLang } = useLanguageSwitch();
  const { settings } = useSiteSettings();
  const isRtl = currentLang === 'ar';

  const heading =
    resolvePublicText(settings.careers?.heading, currentLang) ||
    t('careers.heading');
  const body =
    resolvePublicText(settings.careers?.body, currentLang) || t('careers.body');
  const activeRoles = (settings.careers?.roles ?? []).filter((r) => r.active);

  return (
    <LayoutShell
      pageKey="careers"
      backgroundImage={settings.heroBackground}
      backgroundAlt={t('careers.title')}
    >
      <SeoHead title={t('nav.careers')} pageKey="careers" />

      <div className="relative flex-1 pb-16">
        <PageHero title={t('careers.title')} />

        <DarkPanel className="min-h-[420px] py-14 px-6 sm:px-10 lg:px-14 space-y-12">
          <div className="max-w-2xl space-y-6">
            <h2 className="text-2xl sm:text-3xl font-bold text-[var(--white)]">
              {heading}
            </h2>

            <p className="text-sm sm:text-base text-neutral-300 leading-relaxed whitespace-pre-line">
              {body}
            </p>

            <div className="pt-2">
              <a
                href={`mailto:${settings.contact.email}?subject=${encodeURIComponent(
                  t('careers.emailSubject')
                )}`}
                className="inline-flex items-center gap-3 px-6 py-3 border border-[var(--white)] text-xs text-[var(--white)] hover:border-[var(--accent-gold)] hover:text-[var(--accent-gold)] transition-colors"
              >
                <MailIcon size={15} />
                <span>{t('careers.emailAction')}</span>
                <ArrowIcon direction="end" isRtl={isRtl} size={14} />
              </a>
            </div>
          </div>

          {activeRoles.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-8 border-t border-[var(--line)]/40">
              {activeRoles.map((role, idx) => {
                const roleTitle = resolvePublicText(role.title, currentLang);
                const roleDept = resolvePublicText(role.department, currentLang);
                const roleLoc = resolvePublicText(role.location, currentLang);
                const roleSummary = resolvePublicText(role.summary, currentLang);
                return (
                  <div
                    key={role.id}
                    className="border border-[var(--line)]/50 p-6 space-y-3"
                  >
                    <div className="flex items-center gap-2 text-xs text-neutral-400 tabular-nums">
                      <span className="text-[var(--accent-gold)] font-medium">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      {roleDept && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{roleDept}</span>
                        </>
                      )}
                      {roleLoc && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{roleLoc}</span>
                        </>
                      )}
                    </div>
                    <h3 className="text-lg font-bold text-[var(--white)]">
                      {roleTitle}
                    </h3>
                    {roleSummary && (
                      <p className="text-xs text-neutral-300 leading-relaxed">
                        {roleSummary}
                      </p>
                    )}
                    <div className="pt-2">
                      <a
                        href={`mailto:${settings.contact.email}?subject=${encodeURIComponent(
                          `${t('careers.emailSubject')} — ${roleTitle}`
                        )}`}
                        className="inline-flex items-center gap-2 text-xs text-[var(--accent-gold)] hover:text-[var(--white)] transition-colors"
                      >
                        <span>{t('careers.emailAction')}</span>
                        <ArrowIcon direction="end" isRtl={isRtl} size={13} />
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </DarkPanel>
      </div>
    </LayoutShell>
  );
};
