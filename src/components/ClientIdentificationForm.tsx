import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Building2,
  Calendar,
  Check,
  ChevronDown,
  FileDigit,
  Phone,
  User,
} from 'lucide-react';
import { FINANCIAL_YEARS } from '../data/auditDocuments';
import { useLanguage } from '../i18n/LanguageContext';
import type { ClientInfo, ClientInfoErrors } from '../types/audit';
import { extractLocalQatarDigits, normalizeQatarPhone } from '../utils/auditLogic';

interface ClientIdentificationFormProps {
  clientInfo: ClientInfo;
  errors: ClientInfoErrors;
  onChange: (next: ClientInfo) => void;
  onClearFieldError: (field: keyof ClientInfo) => void;
}

export const ClientIdentificationForm: React.FC<ClientIdentificationFormProps> = ({
  clientInfo,
  errors,
  onChange,
  onClearFieldError,
}) => {
  const { t, isRtl } = useLanguage();
  const [yearMenuOpen, setYearMenuOpen] = useState(false);
  const [showAllYears, setShowAllYears] = useState(true);
  const yearContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!yearMenuOpen) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (
        yearContainerRef.current &&
        !yearContainerRef.current.contains(event.target as Node)
      ) {
        setYearMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    return () => document.removeEventListener('mousedown', handlePointerDown);
  }, [yearMenuOpen]);

  const filteredYears = useMemo(() => {
    const query = clientInfo.financialYear.trim().toLowerCase();
    if (showAllYears || !query) {
      return FINANCIAL_YEARS;
    }
    return FINANCIAL_YEARS.filter((fy) => {
      const optionLabel = t.financialYearOption(fy).toLowerCase();
      return fy.toLowerCase().includes(query) || optionLabel.includes(query);
    });
  }, [clientInfo.financialYear, showAllYears, t]);

  const trimmedYear = clientInfo.financialYear.trim();
  const isCustomYear =
    Boolean(trimmedYear) &&
    !FINANCIAL_YEARS.some(
      (fy) =>
        fy.toLowerCase() === trimmedYear.toLowerCase() ||
        t.financialYearOption(fy).toLowerCase() === trimmedYear.toLowerCase()
    );

  const handleField = (field: keyof ClientInfo, value: string) => {
    onChange({
      ...clientInfo,
      [field]: value,
    });
    if (errors[field]) {
      onClearFieldError(field);
    }
  };

  const handlePhoneBlur = () => {
    const localDigits = extractLocalQatarDigits(clientInfo.mobileNumber);
    onChange({
      ...clientInfo,
      mobileNumber: localDigits.length > 0 ? normalizeQatarPhone(clientInfo.mobileNumber) : '',
    });
  };

  return (
    <section
      id="client-details"
      aria-labelledby="client-details-heading"
      className="bg-white border border-slate-200/90 rounded-2xl p-5 sm:p-7"
    >
      <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-2 pb-5 border-b border-slate-100">
        <div>
          <p className="text-xs font-semibold text-navy-700 mb-1">{t.step1Eyebrow}</p>
          <h2
            id="client-details-heading"
            className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight"
          >
            {t.step1Title}
          </h2>
        </div>
        <p className="text-sm text-slate-500">
          {t.step1HintBefore}
          <span className="text-red-600 font-semibold">*</span>
          {t.step1HintAfter}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-4 sm:gap-5 pt-5">
        {/* Company Name */}
        <div className="lg:col-span-5">
          <label
            htmlFor="company-name"
            className="block text-sm font-semibold text-slate-800 mb-1.5"
          >
            {t.companyNameLabel} <span className="text-red-600">*</span>
          </label>
          <div className="relative">
            <Building2
              className="w-4 h-4 text-slate-400 absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="company-name"
              name="companyName"
              type="text"
              autoComplete="organization"
              placeholder={t.companyNamePlaceholder}
              value={clientInfo.companyName}
              onChange={(e) => handleField('companyName', e.target.value)}
              aria-invalid={Boolean(errors.companyName)}
              aria-describedby={errors.companyName ? 'company-name-error' : undefined}
              className={`w-full min-h-[46px] ps-10 pe-3.5 py-2.5 text-[15px] rounded-xl border bg-white text-slate-900 placeholder:text-slate-400 transition-colors ${
                errors.companyName
                  ? 'border-red-500 focus:border-red-600 bg-red-50/30'
                  : 'border-slate-300 hover:border-slate-400 focus:border-navy-900'
              }`}
            />
          </div>
          {errors.companyName && (
            <p
              id="company-name-error"
              role="alert"
              className="mt-1.5 text-xs font-medium text-red-700 flex items-center gap-1"
            >
              <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              {errors.companyName}
            </p>
          )}
        </div>

        {/* Qatar CR Number */}
        <div className="lg:col-span-3">
          <label
            htmlFor="cr-number"
            className="block text-sm font-semibold text-slate-800 mb-1.5"
          >
            {t.crNumberLabel} <span className="text-red-600">*</span>
          </label>
          <div className="relative">
            <FileDigit
              className="w-4 h-4 text-slate-400 absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="cr-number"
              name="crNumber"
              type="text"
              inputMode="numeric"
              dir="ltr"
              placeholder={t.crNumberPlaceholder}
              value={clientInfo.crNumber}
              onChange={(e) => handleField('crNumber', e.target.value)}
              aria-invalid={Boolean(errors.crNumber)}
              aria-describedby={errors.crNumber ? 'cr-number-error' : undefined}
              className={`w-full min-h-[46px] ${
                isRtl ? 'pl-3.5 pr-10 text-right' : 'pl-10 pr-3.5 text-left'
              } py-2.5 text-[15px] font-mono tabular-nums rounded-xl border bg-white text-slate-900 placeholder:font-sans placeholder:text-slate-400 transition-colors ${
                errors.crNumber
                  ? 'border-red-500 focus:border-red-600 bg-red-50/30'
                  : 'border-slate-300 hover:border-slate-400 focus:border-navy-900'
              }`}
            />
          </div>
          {errors.crNumber && (
            <p
              id="cr-number-error"
              role="alert"
              className="mt-1.5 text-xs font-medium text-red-700 flex items-center gap-1"
            >
              <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              {errors.crNumber}
            </p>
          )}
        </div>

        {/* Audit Financial Year (Editable Combobox) */}
        <div className="lg:col-span-4" ref={yearContainerRef}>
          <label
            htmlFor="financial-year"
            className="block text-sm font-semibold text-slate-800 mb-1.5"
          >
            {t.financialYearLabel} <span className="text-red-600">*</span>
          </label>
          <div className="relative">
            <Calendar
              className="w-4 h-4 text-slate-400 absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="financial-year"
              name="financialYear"
              type="text"
              role="combobox"
              aria-expanded={yearMenuOpen}
              aria-autocomplete="list"
              aria-controls="financial-year-listbox"
              aria-invalid={Boolean(errors.financialYear)}
              aria-describedby={errors.financialYear ? 'financial-year-error' : undefined}
              placeholder={t.financialYearPlaceholder}
              value={clientInfo.financialYear}
              onFocus={() => {
                setShowAllYears(true);
                setYearMenuOpen(true);
              }}
              onChange={(e) => {
                handleField('financialYear', e.target.value);
                setShowAllYears(false);
                setYearMenuOpen(true);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Escape' || e.key === 'Enter') {
                  if (e.key === 'Enter') e.preventDefault();
                  setYearMenuOpen(false);
                } else if (e.key === 'ArrowDown' && !yearMenuOpen) {
                  setShowAllYears(true);
                  setYearMenuOpen(true);
                }
              }}
              className={`w-full min-h-[46px] ps-10 pe-10 py-2.5 text-[15px] rounded-xl border bg-white text-slate-900 placeholder:text-slate-400 transition-colors ${
                errors.financialYear
                  ? 'border-red-500 focus:border-red-600 bg-red-50/30'
                  : 'border-slate-300 hover:border-slate-400 focus:border-navy-900'
              }`}
            />
            <button
              type="button"
              tabIndex={-1}
              aria-label={t.financialYearToggleLabel}
              aria-expanded={yearMenuOpen}
              onClick={() => {
                setShowAllYears(true);
                setYearMenuOpen((prev) => !prev);
              }}
              className="absolute end-1.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:text-navy-900 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              <ChevronDown
                className={`w-4 h-4 transition-transform duration-150 ${
                  yearMenuOpen ? 'rotate-180' : ''
                }`}
                aria-hidden="true"
              />
            </button>

            {yearMenuOpen && (
              <ul
                id="financial-year-listbox"
                role="listbox"
                aria-label={t.financialYearLabel}
                className="absolute z-30 mt-1.5 w-full max-h-60 overflow-y-auto rounded-xl border border-slate-200 bg-white py-1 shadow-lg"
              >
                {isCustomYear && (
                  <li role="option" aria-selected={true}>
                    <button
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        setYearMenuOpen(false);
                      }}
                      className="w-full px-3.5 py-2.5 text-start text-sm font-semibold text-navy-900 bg-navy-50/70 hover:bg-navy-50 flex items-center justify-between gap-2 cursor-pointer"
                    >
                      <span className="truncate">{t.financialYearUseCustom(trimmedYear)}</span>
                      <Check className="w-4 h-4 text-navy-900 shrink-0" aria-hidden="true" />
                    </button>
                  </li>
                )}

                {filteredYears.map((fy) => {
                  const isSelected =
                    trimmedYear.toLowerCase() === fy.toLowerCase() ||
                    trimmedYear.toLowerCase() === t.financialYearOption(fy).toLowerCase();
                  return (
                    <li key={fy} role="option" aria-selected={isSelected}>
                      <button
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          handleField('financialYear', fy);
                          setYearMenuOpen(false);
                        }}
                        className={`w-full px-3.5 py-2 text-start text-sm flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-navy-50 font-semibold text-navy-900'
                            : 'text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <span className="truncate">{t.financialYearOption(fy)}</span>
                        {isSelected && (
                          <Check className="w-4 h-4 text-navy-900 shrink-0" aria-hidden="true" />
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
          {errors.financialYear && (
            <p
              id="financial-year-error"
              role="alert"
              className="mt-1.5 text-xs font-medium text-red-700 flex items-center gap-1"
            >
              <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              {errors.financialYear}
            </p>
          )}
        </div>

        {/* Contact Person Name */}
        <div className="lg:col-span-6">
          <label
            htmlFor="contact-person"
            className="block text-sm font-semibold text-slate-800 mb-1.5"
          >
            {t.contactPersonLabel} <span className="text-red-600">*</span>
          </label>
          <div className="relative">
            <User
              className="w-4 h-4 text-slate-400 absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="contact-person"
              name="contactPerson"
              type="text"
              autoComplete="name"
              placeholder={t.contactPersonPlaceholder}
              value={clientInfo.contactPerson}
              onChange={(e) => handleField('contactPerson', e.target.value)}
              aria-invalid={Boolean(errors.contactPerson)}
              aria-describedby={errors.contactPerson ? 'contact-person-error' : undefined}
              className={`w-full min-h-[46px] ps-10 pe-3.5 py-2.5 text-[15px] rounded-xl border bg-white text-slate-900 placeholder:text-slate-400 transition-colors ${
                errors.contactPerson
                  ? 'border-red-500 focus:border-red-600 bg-red-50/30'
                  : 'border-slate-300 hover:border-slate-400 focus:border-navy-900'
              }`}
            />
          </div>
          {errors.contactPerson && (
            <p
              id="contact-person-error"
              role="alert"
              className="mt-1.5 text-xs font-medium text-red-700 flex items-center gap-1"
            >
              <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              {errors.contactPerson}
            </p>
          )}
        </div>

        {/* WhatsApp / Mobile Number */}
        <div className="lg:col-span-6">
          <label
            htmlFor="mobile-number"
            className="block text-sm font-semibold text-slate-800 mb-1.5"
          >
            {t.mobileNumberLabel}{' '}
            <span className="text-xs font-normal text-slate-400">({t.statusOptional})</span>
          </label>
          <div className="relative">
            <Phone
              className="w-4 h-4 text-slate-400 absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="mobile-number"
              name="mobileNumber"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              dir="ltr"
              placeholder={t.mobileNumberPlaceholder}
              value={clientInfo.mobileNumber}
              onChange={(e) => handleField('mobileNumber', e.target.value)}
              onBlur={handlePhoneBlur}
              aria-invalid={Boolean(errors.mobileNumber)}
              aria-describedby={errors.mobileNumber ? 'mobile-number-error' : undefined}
              className={`w-full min-h-[46px] ${
                isRtl ? 'pl-3.5 pr-10 text-right' : 'pl-10 pr-3.5 text-left'
              } py-2.5 text-[15px] font-mono tabular-nums rounded-xl border bg-white text-slate-900 placeholder:font-sans placeholder:text-slate-400 transition-colors ${
                errors.mobileNumber
                  ? 'border-red-500 focus:border-red-600 bg-red-50/30'
                  : 'border-slate-300 hover:border-slate-400 focus:border-navy-900'
              }`}
            />
          </div>
          {errors.mobileNumber && (
            <p
              id="mobile-number-error"
              role="alert"
              className="mt-1.5 text-xs font-medium text-red-700 flex items-center gap-1"
            >
              <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              {errors.mobileNumber}
            </p>
          )}
        </div>
      </div>
    </section>
  );
};
