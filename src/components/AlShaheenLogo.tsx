import React from 'react';
import { useLanguage } from '../i18n/LanguageContext';

interface AlShaheenLogoProps {
  variant?: 'header' | 'receipt' | 'compact';
}

export const AlShaheenLogo: React.FC<AlShaheenLogoProps> = ({ variant = 'header' }) => {
  const { t } = useLanguage();
  const isReceipt = variant === 'receipt';
  const iconSize = isReceipt ? 54 : 46;

  return (
    <div className="inline-flex items-center gap-2.5 sm:gap-3.5 min-w-0">
      <svg
        width={iconSize}
        height={iconSize}
        viewBox="0 0 48 48"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className={
          isReceipt
            ? 'w-13 h-13 sm:w-14 sm:h-14 shrink-0'
            : 'w-10 h-10 sm:w-12 sm:h-12 shrink-0'
        }
      >
        {/* Shield emblem base */}
        <path
          d="M24 3L41 10.5V23.5C41 34.2 33.7 42.3 24 45.5C14.3 42.3 7 34.2 7 23.5V10.5L24 3Z"
          fill="#0C2340"
        />
        <path
          d="M24 5.8L38.4 12.1V23.4C38.4 32.5 32.2 39.6 24 42.5C15.8 39.6 9.6 32.5 9.6 23.4V12.1L24 5.8Z"
          stroke="#C89D3C"
          strokeWidth="1.25"
          strokeOpacity="0.85"
        />
        {/* Stylized Peregrine Falcon (Al Shaheen) sweeping wings */}
        <path
          d="M13.5 18.5C17.2 18.2 20.8 20.1 24 23.4C27.2 20.1 30.8 18.2 34.5 18.5C32.7 22.8 29.5 25.8 24 27.6C18.5 25.8 15.3 22.8 13.5 18.5Z"
          fill="#FFFFFF"
        />
        <path
          d="M16.2 25.4C18.9 26.8 21.5 28.4 24 31.2C26.5 28.4 29.1 26.8 31.8 25.4C30.2 29.4 27.6 32.6 24 34.8C20.4 32.6 17.8 29.4 16.2 25.4Z"
          fill="#C89D3C"
        />
        {/* Falcon crest accent */}
        <path d="M24 12.5L26.8 17.4L24 19.6L21.2 17.4L24 12.5Z" fill="#C89D3C" />
      </svg>

      {isReceipt ? (
        <div className="flex flex-col text-start min-w-0">
          <span className="font-display text-xl sm:text-[28px] font-extrabold tracking-tight text-navy-950 leading-tight">
            {t.firmName}
          </span>
          <span className="text-xs sm:text-sm font-medium text-slate-600 mt-0.5">
            {t.firmSubtitleReceipt}
          </span>
        </div>
      ) : (
        <span className="font-display text-[19px] sm:text-2xl lg:text-[28px] font-extrabold tracking-tight text-navy-950 leading-[1.15] sm:whitespace-nowrap text-start">
          {t.firmName}
        </span>
      )}
    </div>
  );
};
