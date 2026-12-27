import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { submitBookingRequest } from '../lib/dataService';
import { resolvePublicText } from '../lib/types';
import { useFleetData } from '../lib/usePublicData';
import { ArrowIcon } from './Icons';
import { useLanguageSwitch } from './LanguageRouter';

interface BookingFormProps {
  defaultCraneId?: string;
}

const LAST_SUBMIT_KEY = 'egypt_cranes_last_booking_ts';

export const BookingForm: React.FC<BookingFormProps> = ({
  defaultCraneId = '',
}) => {
  const { t } = useTranslation();
  const { currentLang } = useLanguageSwitch();
  const [searchParams] = useSearchParams();
  const { items: fleetItems, categories: fleetCategories } = useFleetData();
  const isRtl = currentLang === 'ar';

  const initialCrane = searchParams.get('crane') || defaultCraneId;
  const initialWeight = searchParams.get('weight') || '';
  const initialHeight = searchParams.get('height') || '';
  const initialRadius = searchParams.get('radius') || '';
  const initialDuration = searchParams.get('duration') || '';

  const buildInitialDetails = (radius: string) => {
    const parts: string[] = [];
    if (radius) parts.push(`Working radius: ${radius} m`);
    return parts.join('\n');
  };

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [company, setCompany] = useState('');
  const [craneId, setCraneId] = useState(initialCrane);
  const [projectLocation, setProjectLocation] = useState('');
  const [startDate, setStartDate] = useState('');
  const [rentalDuration, setRentalDuration] = useState(initialDuration);
  const [maxLiftWeight, setMaxLiftWeight] = useState(initialWeight);
  const [maxLiftHeight, setMaxLiftHeight] = useState(initialHeight);
  const [additionalDetails, setAdditionalDetails] = useState(
    buildInitialDetails(initialRadius)
  );
  const [honeypot, setHoneypot] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const [submittedOnce, setSubmittedOnce] = useState(false);

  useEffect(() => {
    const paramCrane = searchParams.get('crane');
    const paramWeight = searchParams.get('weight');
    const paramHeight = searchParams.get('height');
    const paramRadius = searchParams.get('radius');
    const paramDuration = searchParams.get('duration');
    if (paramCrane) setCraneId(paramCrane);
    if (paramWeight) setMaxLiftWeight(paramWeight);
    if (paramHeight) setMaxLiftHeight(paramHeight);
    if (paramDuration) setRentalDuration(paramDuration);
    if (paramRadius) {
      const nextDetails = buildInitialDetails(paramRadius);
      setAdditionalDetails((prev) => (prev.trim() ? prev : nextDetails));
    }
  }, [searchParams]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittedOnce(true);
    setErrorMsg('');
    setSuccessMsg('');

    if (honeypot.trim().length > 0) {
      return;
    }

    if (
      !fullName.trim() ||
      !email.trim() ||
      !phone.trim() ||
      !craneId.trim() ||
      !projectLocation.trim() ||
      !startDate.trim()
    ) {
      setErrorMsg(t('booking.required'));
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setErrorMsg(t('booking.invalidEmail'));
      return;
    }

    try {
      const lastTs = Number(window.sessionStorage.getItem(LAST_SUBMIT_KEY) || 0);
      if (Date.now() - lastTs < 60_000) {
        setErrorMsg(t('booking.rateLimit'));
        return;
      }
    } catch {
      // Ignore sessionStorage errors
    }

    const matchedItem = fleetItems.find((item) => item.id === craneId);
    const matchedCat = fleetCategories.find((cat) => cat.id === craneId);
    const craneLabel = matchedItem
      ? `${matchedItem.brand} ${matchedItem.model} (${matchedItem.capacity})`
      : matchedCat
        ? resolvePublicText(matchedCat.title, currentLang)
        : craneId;

    setSubmitting(true);
    try {
      await submitBookingRequest({
        fullName,
        email,
        phone,
        company,
        craneId,
        craneLabel,
        projectLocation,
        startDate,
        rentalDuration,
        maxLiftWeight,
        maxLiftHeight,
        additionalDetails,
        locale: currentLang,
        honeypot,
      });
      try {
        window.sessionStorage.setItem(LAST_SUBMIT_KEY, String(Date.now()));
      } catch {
        // Ignore
      }
      setSuccessMsg(t('booking.success'));
      setSubmittedOnce(false);
      setFullName('');
      setEmail('');
      setPhone('');
      setCompany('');
      setProjectLocation('');
      setStartDate('');
      setRentalDuration('');
      setMaxLiftWeight('');
      setMaxLiftHeight('');
      setAdditionalDetails('');
    } catch {
      setErrorMsg(t('booking.error'));
    } finally {
      setSubmitting(false);
    }
  };

  const inputClass =
    'w-full bg-transparent border-b border-[var(--line)] py-3 text-sm text-[var(--white)] placeholder:text-neutral-400 focus:border-[var(--accent-gold)] focus-visible:outline-none transition-colors';

  const emailInvalid =
    submittedOnce &&
    (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()));

  return (
    <form onSubmit={handleSubmit} className="space-y-6" noValidate>
      {/* Honeypot field */}
      <div className="sr-only" aria-hidden="true">
        <label htmlFor="website_url">Website</label>
        <input
          id="website_url"
          name="website_url"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={honeypot}
          onChange={(e) => setHoneypot(e.target.value)}
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div>
          <label htmlFor="booking-fullName" className="block text-xs text-neutral-300 mb-1">
            {t('booking.fullName')} *
          </label>
          <input
            id="booking-fullName"
            type="text"
            required
            aria-invalid={submittedOnce && !fullName.trim()}
            maxLength={150}
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className={inputClass}
          />
        </div>

        <div>
          <label htmlFor="booking-email" className="block text-xs text-neutral-300 mb-1">
            {t('booking.email')} *
          </label>
          <input
            id="booking-email"
            type="email"
            required
            aria-invalid={emailInvalid}
            dir="ltr"
            maxLength={200}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={inputClass}
          />
        </div>

        <div>
          <label htmlFor="booking-phone" className="block text-xs text-neutral-300 mb-1">
            {t('booking.phone')} *
          </label>
          <input
            id="booking-phone"
            type="tel"
            required
            aria-invalid={submittedOnce && !phone.trim()}
            dir="ltr"
            maxLength={40}
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className={inputClass}
          />
        </div>

        <div>
          <label htmlFor="booking-company" className="block text-xs text-neutral-300 mb-1">
            {t('booking.company')}
          </label>
          <input
            id="booking-company"
            type="text"
            maxLength={150}
            value={company}
            onChange={(e) => setCompany(e.target.value)}
            className={inputClass}
          />
        </div>

        <div>
          <label htmlFor="booking-craneId" className="block text-xs text-neutral-300 mb-1">
            {t('booking.selectCrane')} *
          </label>
          <select
            id="booking-craneId"
            required
            aria-invalid={submittedOnce && !craneId.trim()}
            value={craneId}
            onChange={(e) => setCraneId(e.target.value)}
            className={`${inputClass} bg-[var(--panel-dark)]`}
          >
            <option value="">{t('booking.selectCranePlaceholder')}</option>
            {fleetItems.map((item) => (
              <option key={item.id} value={item.id}>
                {item.brand} {item.model} ({item.capacity})
              </option>
            ))}
            {fleetCategories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {resolvePublicText(cat.title, currentLang)}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="booking-projectLocation" className="block text-xs text-neutral-300 mb-1">
            {t('booking.projectLocation')} *
          </label>
          <input
            id="booking-projectLocation"
            type="text"
            required
            aria-invalid={submittedOnce && !projectLocation.trim()}
            maxLength={250}
            value={projectLocation}
            onChange={(e) => setProjectLocation(e.target.value)}
            className={inputClass}
          />
        </div>

        <div>
          <label htmlFor="booking-startDate" className="block text-xs text-neutral-300 mb-1">
            {t('booking.startDate')} *
          </label>
          <input
            id="booking-startDate"
            type="date"
            required
            aria-invalid={submittedOnce && !startDate.trim()}
            dir="ltr"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className={inputClass}
          />
        </div>

        <div>
          <label htmlFor="booking-rentalDuration" className="block text-xs text-neutral-300 mb-1">
            {t('booking.rentalDuration')}
          </label>
          <input
            id="booking-rentalDuration"
            type="text"
            maxLength={80}
            value={rentalDuration}
            onChange={(e) => setRentalDuration(e.target.value)}
            className={inputClass}
          />
        </div>

        <div>
          <label htmlFor="booking-maxLiftWeight" className="block text-xs text-neutral-300 mb-1">
            {t('booking.maxLiftWeight')}
          </label>
          <input
            id="booking-maxLiftWeight"
            type="text"
            dir="ltr"
            maxLength={40}
            value={maxLiftWeight}
            onChange={(e) => setMaxLiftWeight(e.target.value)}
            className={inputClass}
          />
        </div>

        <div>
          <label htmlFor="booking-maxLiftHeight" className="block text-xs text-neutral-300 mb-1">
            {t('booking.maxLiftHeight')}
          </label>
          <input
            id="booking-maxLiftHeight"
            type="text"
            dir="ltr"
            maxLength={40}
            value={maxLiftHeight}
            onChange={(e) => setMaxLiftHeight(e.target.value)}
            className={inputClass}
          />
        </div>
      </div>

      <div>
        <label htmlFor="booking-additionalDetails" className="block text-xs text-neutral-300 mb-1">
          {t('booking.additionalDetails')}
        </label>
        <textarea
          id="booking-additionalDetails"
          rows={3}
          maxLength={2000}
          value={additionalDetails}
          onChange={(e) => setAdditionalDetails(e.target.value)}
          className={inputClass}
        />
      </div>

      {errorMsg && (
        <p role="alert" className="text-xs text-red-400">
          {errorMsg}
        </p>
      )}

      {successMsg && (
        <p role="status" className="text-xs text-[var(--accent-gold)]">
          {successMsg}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
        <button
          type="submit"
          disabled={submitting}
          className="inline-flex items-center gap-3 px-6 py-3 border border-[var(--white)] text-xs text-[var(--white)] hover:border-[var(--accent-gold)] hover:text-[var(--accent-gold)] disabled:opacity-50 transition-colors cursor-pointer"
        >
          <span>{submitting ? t('booking.submitting') : t('booking.submit')}</span>
          <ArrowIcon direction="end" isRtl={isRtl} size={14} />
        </button>

        <span className="text-xs text-neutral-400">
          {t('common.quotationSla')}
        </span>
      </div>
    </form>
  );
};
