import React from 'react';
import {
  CheckCircle2,
  FileText,
  MessageCircle,
  Printer,
  RotateCcw,
} from 'lucide-react';
import { AUDIT_DOCUMENTS, DOCUMENT_SECTIONS, FIRM_WHATSAPP_NUMBER } from '../data/auditDocuments';
import { useLanguage } from '../i18n/LanguageContext';
import { getDocumentText, getSectionText } from '../i18n/translations';
import type { AuditSubmission } from '../types/audit';
import {
  buildWhatsAppConfirmationUrl,
  calculateProgress,
  formatFileSize,
  formatSubmissionDate,
} from '../utils/auditLogic';
import { AlShaheenLogo } from './AlShaheenLogo';

interface SubmissionReceiptProps {
  submission: AuditSubmission;
  onStartNewSubmission: () => void;
}

export const SubmissionReceipt: React.FC<SubmissionReceiptProps> = ({
  submission,
  onStartNewSubmission,
}) => {
  const { lang, t } = useLanguage();
  const progress = calculateProgress(AUDIT_DOCUMENTS, submission.documents);
  const whatsappUrl = buildWhatsAppConfirmationUrl(submission, FIRM_WHATSAPP_NUMBER, lang);

  const uploadedDocuments = AUDIT_DOCUMENTS.filter(
    (doc) => (submission.documents[doc.id]?.files.length ?? 0) > 0
  );
  const naDocuments = AUDIT_DOCUMENTS.filter(
    (doc) =>
      submission.documents[doc.id]?.notApplicable &&
      (submission.documents[doc.id]?.files.length ?? 0) === 0
  );

  return (
    <main className="max-w-3xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
        {/* Official Branded Header */}
        <div className="px-6 sm:px-8 py-6 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-slate-50/70">
          <AlShaheenLogo variant="receipt" />
          <div className="sm:text-end">
            <p className="text-xs font-medium text-slate-500">{t.receiptRefLabel}</p>
            <p
              data-testid="receipt-reference-id"
              dir="ltr"
              className="text-xl font-mono font-bold tracking-tight text-navy-900 tabular-nums mt-0.5 inline-block"
            >
              {submission.referenceId}
            </p>
          </div>
        </div>

        {/* Success Banner */}
        <div className="px-6 sm:px-8 py-7 border-b border-slate-100">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-7 h-7" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
                {t.receiptTitle}
              </h1>
              <p className="text-slate-600 text-[15px] leading-relaxed mt-1.5">
                {t.receiptThankYou(
                  submission.clientInfo.contactPerson,
                  submission.clientInfo.companyName
                )}
              </p>
            </div>
          </div>

          {/* Primary WhatsApp Confirmation CTA */}
          <div className="mt-6 pt-6 border-t border-slate-100 flex flex-col sm:flex-row gap-3 no-print">
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 min-h-[52px] px-6 py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-base inline-flex items-center justify-center gap-2.5 transition-colors shadow-xs whitespace-nowrap"
            >
              <MessageCircle className="w-5 h-5 shrink-0" aria-hidden="true" />
              {t.receiptBtnWhatsApp}
            </a>
            <button
              type="button"
              onClick={() => window.print()}
              className="min-h-[52px] px-5 py-3.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Printer className="w-4 h-4 shrink-0" aria-hidden="true" />
              {t.receiptBtnPrint}
            </button>
          </div>
          <p className="mt-2.5 text-xs text-slate-500 no-print">
            {t.receiptWhatsAppNote}
          </p>
        </div>

        {/* Client Details Grid */}
        <div className="px-6 sm:px-8 py-6 border-b border-slate-100">
          <h2 className="text-sm font-bold text-slate-900 mb-4">{t.receiptSummaryHeading}</h2>
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-4 text-sm">
            <div>
              <dt className="text-slate-500 text-xs">{t.companyNameLabel}</dt>
              <dd className="font-semibold text-slate-900 mt-0.5">
                {submission.clientInfo.companyName}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500 text-xs">{t.crNumberLabel}</dt>
              <dd dir="ltr" className="font-mono font-semibold text-slate-900 tabular-nums mt-0.5 text-start">
                {submission.clientInfo.crNumber}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500 text-xs">{t.receiptContactWhatsApp}</dt>
              <dd className="font-medium text-slate-900 mt-0.5">
                {submission.clientInfo.contactPerson}
                {submission.clientInfo.mobileNumber.trim() && (
                  <>
                    {' '}
                    <span className="text-slate-400" aria-hidden="true">
                      ·
                    </span>{' '}
                    <span dir="ltr" className="font-mono tabular-nums inline-block">
                      {submission.clientInfo.mobileNumber}
                    </span>
                  </>
                )}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500 text-xs">{t.receiptFyDate}</dt>
              <dd className="font-medium text-slate-900 mt-0.5">
                {submission.clientInfo.financialYear}{' '}
                <span className="text-slate-400" aria-hidden="true">
                  ·
                </span>{' '}
                {formatSubmissionDate(submission.submittedAt, lang)}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500 text-xs">{t.receiptCompletion}</dt>
              <dd className="font-semibold text-emerald-700 tabular-nums mt-0.5">
                {t.receiptItemsAddressed(
                  progress.completedCoreCount,
                  progress.totalCoreCount,
                  progress.percentage
                )}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500 text-xs">{t.receiptTotalFiles}</dt>
              <dd className="font-mono font-semibold text-slate-900 tabular-nums mt-0.5">
                {t.receiptFileCount(progress.totalFilesCount)}
              </dd>
            </div>
          </dl>

          {submission.notes.trim() && (
            <div className="mt-5 pt-4 border-t border-slate-100">
              <p className="text-xs text-slate-500 mb-1">{t.receiptClientNotes}</p>
              <p className="text-sm text-slate-800 whitespace-pre-wrap">{submission.notes}</p>
            </div>
          )}
        </div>

        {/* Categorized Uploaded Files List */}
        <div className="px-6 sm:px-8 py-6">
          <h2 className="text-sm font-bold text-slate-900 mb-4">
            {t.receiptUploadedHeading(uploadedDocuments.length, progress.totalFilesCount)}
          </h2>

          {uploadedDocuments.length === 0 ? (
            <p className="text-sm text-slate-500 py-3">{t.receiptNoFiles}</p>
          ) : (
            <div className="space-y-5">
              {DOCUMENT_SECTIONS.map((section) => {
                const secDocs = uploadedDocuments.filter((d) => d.section === section.id);
                if (secDocs.length === 0) return null;
                const secText = getSectionText(lang, section.id);
                return (
                  <div key={section.id}>
                    <p className="text-xs font-semibold text-navy-700 mb-2">
                      {secText.code} · {secText.title}
                    </p>
                    <ul className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                      {secDocs.map((doc) => {
                        const files = submission.documents[doc.id]?.files ?? [];
                        const docTitle = getDocumentText(lang, doc.id)?.title ?? doc.title;
                        return (
                          <li key={doc.id} className="px-4 py-3 bg-white">
                            <p className="text-sm font-semibold text-slate-900">
                              {String(doc.number).padStart(2, '0')}. {docTitle}
                            </p>
                            <div className="mt-1.5 space-y-1">
                              {files.map((file) => (
                                <div
                                  key={file.id}
                                  className="flex items-center justify-between gap-2 text-xs text-slate-600"
                                >
                                  <span className="inline-flex items-center gap-1.5 min-w-0 truncate">
                                    <FileText className="w-3.5 h-3.5 text-emerald-600 shrink-0" aria-hidden="true" />
                                    <span dir="ltr" className="truncate">
                                      {file.name}
                                    </span>
                                  </span>
                                  <span className="font-mono tabular-nums text-slate-500 shrink-0">
                                    {formatFileSize(file.size)}
                                  </span>
                                </div>
                              ))}
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                );
              })}
            </div>
          )}

          {naDocuments.length > 0 && (
            <div className="mt-5 pt-4 border-t border-slate-100">
              <p className="text-xs font-semibold text-slate-600 mb-1.5">
                {t.receiptMarkedNA(naDocuments.length)}
              </p>
              <p className="text-xs text-slate-500 leading-relaxed">
                {naDocuments.map((d) => getDocumentText(lang, d.id)?.title ?? d.title).join(' · ')}
              </p>
            </div>
          )}

          <div className="mt-8 pt-6 border-t border-slate-200 flex items-center justify-between flex-wrap gap-3 no-print">
            <p className="text-xs text-slate-500">
              {t.receiptKeepRefBefore}
              <strong dir="ltr" className="font-mono text-slate-800 inline-block">
                {submission.referenceId}
              </strong>
              {t.receiptKeepRefAfter}
            </p>
            <button
              type="button"
              onClick={onStartNewSubmission}
              className="min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold text-navy-900 hover:bg-navy-50 inline-flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              {t.receiptBtnSubmitAnother}
            </button>
          </div>
        </div>
      </div>
    </main>
  );
};
