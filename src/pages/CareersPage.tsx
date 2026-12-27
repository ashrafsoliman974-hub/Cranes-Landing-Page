import React, { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CareerApplicationForm } from '../components/CareerApplicationForm';
import { ArrowIcon, MailIcon, WhatsAppIcon } from '../components/Icons';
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
  const formSectionRef = useRef<HTMLDivElement | null>(null);
  const [selectedRoleId, setSelectedRoleId] = useState<string>('general');

  const heading =
    resolvePublicText(settings.careers?.heading, currentLang) ||
    t('careers.heading');
  const body =
    resolvePublicText(settings.careers?.body, currentLang) || t('careers.body');
  const activeRoles = (settings.careers?.roles ?? []).filter((r) => r.active);
  const brandName =
    resolvePublicText(settings.name, currentLang) || t('brand.name');

  const directWhatsappUrl = `${settings.contact.whatsappHref}?text=${encodeURIComponent(
    t('careers.whatsapp.quickPrefill', { brand: brandName })
  )}`;

  const scrollToFormWithRole = (roleId: string) => {
    setSelectedRoleId(roleId);
    formSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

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
          <div className="max-w-3xl space-y-5">
            <h2 className="text-2xl sm:text-3xl font-bold text-[var(--white)]">
              {heading}
            </h2>

            <p className="text-sm sm:text-base text-neutral-300 leading-relaxed whitespace-pre-line">
              {body}
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => scrollToFormWithRole(selectedRoleId || 'general')}
                className="inline-flex items-center gap-2.5 px-6 py-3 bg-[var(--accent-gold)] text-[var(--black)] text-xs font-bold hover:brightness-110 transition-all cursor-pointer"
              >
                <span>{t('careers.applyNowCta')}</span>
                <ArrowIcon direction="end" isRtl={isRtl} size={14} />
              </button>

              <a
                href={directWhatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2.5 px-5 py-3 border border-[#25D366]/60 text-xs text-[#86efac] hover:bg-[#25D366]/15 transition-colors"
              >
                <WhatsAppIcon size={15} />
                <span>{t('careers.directWhatsappCta')}</span>
              </a>

              <a
                href={`mailto:${settings.contact.email}?subject=${encodeURIComponent(
                  t('careers.emailSubject')
                )}`}
                className="inline-flex items-center gap-2.5 px-5 py-3 border border-[var(--line)] text-xs text-[var(--white)] hover:border-[var(--accent-gold)] hover:text-[var(--accent-gold)] transition-colors"
              >
                <MailIcon size={15} />
                <span>{t('careers.emailAction')}</span>
              </a>
            </div>
          </div>

          {activeRoles.length > 0 && (
            <div className="space-y-5 pt-8 border-t border-[var(--line)]/40">
              <h3 className="text-lg font-bold text-[var(--white)]">
                {t('careers.openRolesHeading')}
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {activeRoles.map((role, idx) => {
                  const roleTitle = resolvePublicText(role.title, currentLang);
                  const roleDept = resolvePublicText(role.department, currentLang);
                  const roleLoc = resolvePublicText(role.location, currentLang);
                  const roleSummary = resolvePublicText(role.summary, currentLang);
                  const isSelected = selectedRoleId === role.id;
                  return (
                    <div
                      key={role.id}
                      className={`border p-6 space-y-3 transition-colors ${
                        isSelected
                          ? 'border-[var(--accent-gold)] bg-[var(--accent-gold)]/5'
                          : 'border-[var(--line)]/50 hover:border-[var(--accent-gold)]/60'
                      }`}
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
                      <h4 className="text-lg font-bold text-[var(--white)]">
                        {roleTitle}
                      </h4>
                      {roleSummary && (
                        <p className="text-xs text-neutral-300 leading-relaxed">
                          {roleSummary}
                        </p>
                      )}
                      <div className="pt-2">
                        <button
                          type="button"
                          onClick={() => scrollToFormWithRole(role.id)}
                          className="inline-flex items-center gap-2 text-xs text-[var(--accent-gold)] hover:text-[var(--white)] transition-colors cursor-pointer"
                        >
                          <span>{t('careers.applyForRole')}</span>
                          <ArrowIcon direction="end" isRtl={isRtl} size={13} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div
            ref={formSectionRef}
            id="apply"
            className="pt-8 border-t border-[var(--line)]/40 scroll-mt-24"
          >
            <CareerApplicationForm
              settings={settings}
              activeRoles={activeRoles}
              selectedRoleId={selectedRoleId}
              onSelectedRoleChange={setSelectedRoleId}
            />
          </div>
        </DarkPanel>
      </div>
    </LayoutShell>
  );
};
