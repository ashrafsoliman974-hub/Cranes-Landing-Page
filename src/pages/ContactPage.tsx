import React from 'react';
import { useTranslation } from 'react-i18next';
import { BookingForm } from '../components/BookingForm';
import { GoogleMapView } from '../components/GoogleMapView';
import {
  InteractiveContactLink,
  SocialMediaBar,
} from '../components/InteractiveIcons';
import { useLanguageSwitch } from '../components/LanguageRouter';
import { LayoutShell } from '../components/LayoutShell';
import { SeoHead } from '../components/SeoHead';
import { DarkPanel } from '../components/template/DarkPanel';
import { PageHero } from '../components/template/PageHero';
import { resolvePublicText } from '../lib/types';
import { useSiteSettings } from '../lib/usePublicData';

export const ContactPage: React.FC = () => {
  const { t } = useTranslation();
  const { currentLang } = useLanguageSwitch();
  const { settings } = useSiteSettings();

  const hqAddress =
    resolvePublicText(settings.contact.address, currentLang) ||
    t('common.address');

  const hqPins = [
    {
      id: 'hq-heliopolis',
      title:
        resolvePublicText(settings.name, currentLang) || t('brand.name'),
      subtitle: hqAddress,
      lat: settings.contact.coordinates.lat,
      lng: settings.contact.coordinates.lng,
    },
  ];

  return (
    <LayoutShell
      pageKey="contact"
      backgroundImage={settings.heroBackground}
      backgroundAlt={t('contact.title')}
    >
      <SeoHead title={t('nav.contact')} pageKey="contact" />

      <div className="relative flex-1 pb-16">
        <PageHero title={t('contact.title')} />

        <DarkPanel className="min-h-[560px] py-14 px-6 sm:px-10 lg:px-14 space-y-14">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
            {/* Booking & Inquiry Form */}
            <div id="book" className="lg:col-span-7 scroll-mt-24 space-y-6">
              <div className="space-y-2">
                <h2 className="text-2xl font-bold text-[var(--white)]">
                  {t('contact.formHeading')}
                </h2>
                <p className="text-xs text-[var(--accent-gold)]">
                  {resolvePublicText(settings.quotationSla, currentLang) ||
                    t('common.quotationSla')}
                </p>
              </div>

              <BookingForm />
            </div>

            {/* Direct Contact Details */}
            <div className="lg:col-span-5 space-y-8 border-t lg:border-t-0 lg:border-s border-[var(--line)]/40 pt-8 lg:pt-0 lg:ps-10">
              <h2 className="text-xl font-bold text-[var(--white)]">
                {t('contact.officeHeading')}
              </h2>

              <dl className="space-y-5 text-sm">
                <div>
                  <dt className="text-xs text-neutral-400 mb-1">
                    {t('contact.addressLabel')}
                  </dt>
                  <dd className="text-[var(--white)]">{hqAddress}</dd>
                </div>

                <div>
                  <dt className="text-xs text-neutral-400 mb-2">
                    {t('contact.mobileLabel')}
                  </dt>
                  <dd className="flex flex-wrap items-center gap-3">
                    <InteractiveContactLink
                      href={settings.contact.mobileHref}
                      text={settings.contact.mobile}
                      ariaLabel={`${t('common.call')}: ${settings.contact.mobile}`}
                      icon="phone"
                      accent="gold"
                      dir="ltr"
                    />
                    <InteractiveContactLink
                      href={settings.contact.whatsappHref}
                      text={t('common.whatsapp')}
                      icon="whatsapp"
                      accent="whatsapp"
                      external
                    />
                  </dd>
                </div>

                <div>
                  <dt className="text-xs text-neutral-400 mb-2">
                    {t('contact.landlineLabel')}
                  </dt>
                  <dd>
                    <InteractiveContactLink
                      href={settings.contact.landlineHref}
                      text={settings.contact.landline}
                      icon="phone"
                      accent="gold"
                      dir="ltr"
                    />
                  </dd>
                </div>

                <div>
                  <dt className="text-xs text-neutral-400 mb-2">
                    {t('contact.emailLabel')}
                  </dt>
                  <dd>
                    <InteractiveContactLink
                      href={`mailto:${settings.contact.email}`}
                      text={settings.contact.email}
                      icon="mail"
                      accent="gold"
                      dir="ltr"
                    />
                  </dd>
                </div>

                <div>
                  <dt className="text-xs text-neutral-400 mb-1">
                    {t('contact.hoursLabel')}
                  </dt>
                  <dd className="text-[var(--accent-gold)]">
                    {t('contact.hoursValue')}
                  </dd>
                </div>

                <div className="pt-3 border-t border-[var(--line)]/35">
                  <SocialMediaBar size="md" />
                </div>
              </dl>
            </div>
          </div>

          <div className="pt-4 border-t border-[var(--line)]/40">
            <GoogleMapView
              pins={hqPins}
              defaultCenter={settings.contact.coordinates}
              defaultZoom={15}
              heightClass="h-[380px]"
            />
          </div>
        </DarkPanel>
      </div>
    </LayoutShell>
  );
};
