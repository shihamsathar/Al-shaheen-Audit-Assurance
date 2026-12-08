import React from 'react';
import { useLanguage } from '../i18n/LanguageContext';

export const LanguageSwitcher: React.FC = () => {
  const { lang, setLang } = useLanguage();

  return (
    <div
      role="group"
      aria-label="Language"
      data-testid="language-switcher"
      dir="ltr"
      className="inline-flex items-center p-1 rounded-xl bg-slate-100 border border-slate-200/90 shrink-0"
    >
      <button
        type="button"
        onClick={() => setLang('en')}
        aria-pressed={lang === 'en'}
        data-testid="lang-btn-en"
        className={`min-h-[34px] px-3 sm:px-3.5 py-1 rounded-lg text-xs sm:text-sm font-bold transition-colors whitespace-nowrap cursor-pointer ${
          lang === 'en'
            ? 'bg-navy-900 text-white shadow-xs'
            : 'text-slate-700 hover:text-navy-900 hover:bg-white/70'
        }`}
      >
        English
      </button>
      <button
        type="button"
        onClick={() => setLang('ar')}
        aria-pressed={lang === 'ar'}
        data-testid="lang-btn-ar"
        className={`min-h-[34px] px-3 sm:px-3.5 py-1 rounded-lg text-xs sm:text-sm font-bold transition-colors whitespace-nowrap cursor-pointer ${
          lang === 'ar'
            ? 'bg-navy-900 text-white shadow-xs'
            : 'text-slate-700 hover:text-navy-900 hover:bg-white/70'
        }`}
      >
        العربية
      </button>
    </div>
  );
};
