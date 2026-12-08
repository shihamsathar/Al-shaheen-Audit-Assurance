import React from 'react';
import { CheckCircle2 } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { getSectionText } from '../i18n/translations';
import type { ProgressSummary, SectionId } from '../types/audit';

interface StickyProgressBarProps {
  progress: ProgressSummary;
  onJumpToSection: (section: SectionId) => void;
}

const SECTION_IDS: SectionId[] = ['A', 'B', 'C'];

export const StickyProgressBar: React.FC<StickyProgressBarProps> = ({
  progress,
  onJumpToSection,
}) => {
  const { lang, isRtl, t } = useLanguage();
  const isAllComplete = progress.percentage === 100;

  return (
    <div
      role="region"
      aria-label={t.progressRegionAria}
      className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200/90 shadow-[0_1px_2px_rgba(12,35,64,0.04)]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5 sm:py-3">
        <div className="flex items-center justify-between gap-4">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 mb-1.5">
              <div className="flex items-center gap-2 min-w-0">
                {isAllComplete && (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />
                )}
                <p
                  data-testid="progress-headline"
                  className="text-sm sm:text-[15px] font-semibold text-slate-900 truncate tabular-nums"
                >
                  {t.docsUploadedOf(progress.uploadedCoreCount, progress.totalCoreCount)}
                  {progress.notApplicableCoreCount > 0 && (
                    <span className="font-normal text-slate-500">
                      {' '}
                      · {t.naCount(progress.notApplicableCoreCount)}
                    </span>
                  )}{' '}
                  <span className="text-slate-400" aria-hidden="true">
                    —
                  </span>{' '}
                  <span className={isAllComplete ? 'text-emerald-700' : 'text-navy-900'}>
                    {t.percentComplete(progress.percentage)}
                  </span>
                </p>
              </div>
              <span className="hidden sm:inline text-xs font-mono tabular-nums text-slate-500 whitespace-nowrap shrink-0">
                {t.filesAttached(progress.totalFilesCount)}
              </span>
            </div>

            {/* Smooth GPU-composited progress bar */}
            <div
              role="progressbar"
              aria-valuenow={progress.percentage}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label={t.progressBarAria}
              className="w-full h-2 bg-slate-200/90 rounded-full overflow-hidden"
            >
              <div
                className={`h-full transition-transform duration-200 ease-out rounded-full ${
                  isRtl ? 'origin-right' : 'origin-left'
                } ${isAllComplete ? 'bg-emerald-600' : 'bg-navy-900'}`}
                style={{ transform: `scaleX(${Math.max(progress.percentage / 100, 0)})` }}
              />
            </div>
          </div>

          {/* Desktop quick-jump section indicators */}
          <nav
            aria-label={t.jumpNavAria}
            className="hidden lg:flex items-center gap-1.5 ps-4 border-s border-slate-200 shrink-0"
          >
            {SECTION_IDS.map((sectionId) => {
              const sec = progress.bySection[sectionId];
              const done = sec.total > 0 && sec.completed === sec.total;
              const secText = getSectionText(lang, sectionId);
              return (
                <button
                  key={sectionId}
                  type="button"
                  onClick={() => onJumpToSection(sectionId)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    done
                      ? 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                      : 'text-slate-600 hover:text-navy-900 hover:bg-slate-100'
                  }`}
                >
                  {secText.shortLabel}{' '}
                  <span className="font-mono tabular-nums text-[11px] opacity-80">
                    {sec.completed}/{sec.total}
                  </span>
                </button>
              );
            })}
          </nav>
        </div>
      </div>
    </div>
  );
};
