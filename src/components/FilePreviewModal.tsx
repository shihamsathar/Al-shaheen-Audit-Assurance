import React, { useEffect } from 'react';
import { Download, FileSpreadsheet, FileText, Image as ImageIcon, X } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import type { UploadedFileItem } from '../types/audit';
import { formatFileSize, formatSubmissionDate } from '../utils/auditLogic';

interface FilePreviewModalProps {
  docTitle: string;
  file: UploadedFileItem | null;
  onClose: () => void;
}

export const FilePreviewModal: React.FC<FilePreviewModalProps> = ({
  docTitle,
  file,
  onClose,
}) => {
  const { lang, t } = useLanguage();

  useEffect(() => {
    if (!file) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [file, onClose]);

  if (!file) return null;

  const isImage =
    file.type.startsWith('image/') || /\.(jpg|jpeg|png|webp|gif)$/i.test(file.name);
  const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
  const isSpreadsheet = /\.(xlsx|xls|csv)$/i.test(file.name);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="file-preview-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-white rounded-2xl border border-slate-200 shadow-xl overflow-hidden flex flex-col max-h-[88vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs font-medium text-slate-500 truncate">{docTitle}</p>
            <h2
              id="file-preview-title"
              dir="ltr"
              className="text-base font-bold text-slate-900 truncate mt-0.5 text-start"
            >
              {file.name}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
              {formatFileSize(file.size)} · {t.previewUploadedPrefix}{' '}
              {formatSubmissionDate(file.uploadedAt, lang)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.previewBtnClose}
            className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-6 overflow-y-auto flex-1 bg-slate-50">
          {file.previewUrl && isImage ? (
            <div className="bg-white border border-slate-200 rounded-xl p-3 flex items-center justify-center">
              <img
                src={file.previewUrl}
                alt={file.name}
                referrerPolicy="no-referrer"
                className="max-h-[55vh] w-auto object-contain rounded-lg"
              />
            </div>
          ) : file.previewUrl && isPdf ? (
            <iframe
              src={file.previewUrl}
              title={file.name}
              className="w-full h-[55vh] rounded-xl border border-slate-200 bg-white"
            />
          ) : (
            <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 text-center">
              <div className="w-14 h-14 rounded-2xl bg-navy-50 text-navy-900 flex items-center justify-center mx-auto mb-4">
                {isImage ? (
                  <ImageIcon className="w-7 h-7" aria-hidden="true" />
                ) : isSpreadsheet ? (
                  <FileSpreadsheet className="w-7 h-7" aria-hidden="true" />
                ) : (
                  <FileText className="w-7 h-7" aria-hidden="true" />
                )}
              </div>
              <h3 dir="ltr" className="text-base font-bold text-slate-900 break-all">
                {file.name}
              </h3>
              <p className="text-xs font-mono text-slate-500 mt-1">
                {file.type || docTitle} · {formatFileSize(file.size)}
              </p>

              {file.sampleSummary ? (
                <div className="mt-5 text-start bg-slate-50 border border-slate-200 rounded-xl p-4">
                  <p className="text-xs font-semibold text-navy-800 mb-1.5">
                    {t.previewExtractTitle}
                  </p>
                  <p className="text-sm text-slate-700 leading-relaxed">{file.sampleSummary}</p>
                </div>
              ) : (
                <p className="mt-4 text-sm text-slate-600 max-w-md mx-auto">
                  {t.previewReadyText}
                </p>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-slate-200 bg-white flex items-center justify-end gap-3">
          {file.previewUrl && (
            <a
              href={file.previewUrl}
              download={file.name}
              className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-300 text-sm font-semibold text-slate-800 hover:bg-slate-50 inline-flex items-center gap-2 whitespace-nowrap transition-colors"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              {t.previewBtnDownload}
            </a>
          )}
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] px-5 py-2 rounded-xl bg-navy-900 text-white text-sm font-semibold hover:bg-navy-800 transition-colors whitespace-nowrap cursor-pointer"
          >
            {t.previewBtnClose}
          </button>
        </div>
      </div>
    </div>
  );
};
