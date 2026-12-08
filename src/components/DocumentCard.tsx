import React, { useId, useRef } from 'react';
import {
  BadgeCheck,
  Banknote,
  BookOpen,
  Building2,
  Camera,
  Check,
  CreditCard,
  Eye,
  FileCheck2,
  FileSignature,
  FileSpreadsheet,
  FileText,
  FolderPlus,
  IdCard,
  Image as ImageIcon,
  Landmark,
  Package,
  Plus,
  Receipt,
  Scale,
  ScrollText,
  ShoppingCart,
  Table2,
  Trash2,
  Truck,
  Upload,
  Users,
  Wallet,
} from 'lucide-react';
import { ACCEPTED_FILE_TYPES } from '../data/auditDocuments';
import { useLanguage } from '../i18n/LanguageContext';
import { getDocumentText } from '../i18n/translations';
import type {
  DocumentDefinition,
  DocumentIconKey,
  DocumentSlotState,
  UploadedFileItem,
} from '../types/audit';
import { formatFileSize } from '../utils/auditLogic';

interface DocumentCardProps {
  doc: DocumentDefinition;
  state: DocumentSlotState;
  onAddFiles: (docId: string, files: FileList) => void;
  onRemoveFile: (docId: string, fileId: string) => void;
  onToggleNotApplicable: (docId: string) => void;
  onPreviewFile: (docTitle: string, file: UploadedFileItem) => void;
  onOpenExcelSheet?: () => void;
}

const ICON_MAP: Record<DocumentIconKey, React.ComponentType<{ className?: string }>> = {
  building: Building2,
  'badge-check': BadgeCheck,
  'id-card': IdCard,
  'scroll-text': ScrollText,
  users: Users,
  landmark: Landmark,
  table: Table2,
  'book-open': BookOpen,
  wallet: Wallet,
  'shopping-cart': ShoppingCart,
  'file-check': FileCheck2,
  'credit-card': CreditCard,
  scale: Scale,
  truck: Truck,
  package: Package,
  banknote: Banknote,
  'file-signature': FileSignature,
  receipt: Receipt,
  'folder-plus': FolderPlus,
};

function getFileTypeIcon(file: UploadedFileItem) {
  const lower = file.name.toLowerCase();
  if (file.type.startsWith('image/') || /\.(jpg|jpeg|png|webp|heic)$/i.test(lower)) {
    return ImageIcon;
  }
  if (/\.(xlsx|xls|csv)$/i.test(lower)) {
    return FileSpreadsheet;
  }
  return FileText;
}

export const DocumentCard: React.FC<DocumentCardProps> = ({
  doc,
  state,
  onAddFiles,
  onRemoveFile,
  onToggleNotApplicable,
  onPreviewFile,
  onOpenExcelSheet,
}) => {
  const { lang, t } = useLanguage();
  const inputId = useId();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const Icon = ICON_MAP[doc.icon] ?? FileText;

  const localized = getDocumentText(lang, doc.id);
  const docTitle = localized?.title ?? doc.title;
  const docDescription = localized?.description ?? doc.description;
  const docHint = localized?.acceptedHint ?? doc.acceptedHint;

  const hasFiles = state.files.length > 0;
  const isNA = state.notApplicable && !hasFiles;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      onAddFiles(doc.id, e.target.files);
      e.target.value = '';
    }
  };

  const triggerUpload = () => {
    fileInputRef.current?.click();
  };

  const cardSurfaceClasses = hasFiles
    ? 'bg-emerald-50/35 border-emerald-500 shadow-[0_1px_3px_rgba(5,150,105,0.08)]'
    : isNA
      ? 'bg-slate-50/90 border-slate-300 border-dashed'
      : 'bg-white border-slate-200/95 hover:border-slate-300';

  return (
    <article
      data-testid={`doc-card-${doc.id}`}
      data-status={hasFiles ? 'uploaded' : isNA ? 'na' : 'pending'}
      className={`rounded-2xl border p-5 flex flex-col justify-between transition-colors duration-150 ${cardSurfaceClasses}`}
    >
      <div>
        {/* Top Row: Icon + Number/Status */}
        <div className="flex items-start justify-between gap-3 mb-3.5">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                hasFiles
                  ? 'bg-emerald-600 text-white'
                  : isNA
                    ? 'bg-slate-200 text-slate-500'
                    : 'bg-navy-50 text-navy-900'
              }`}
              aria-hidden="true"
            >
              <Icon className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-xs text-slate-500 font-medium">
                <span className="font-mono tabular-nums">
                  {String(doc.number).padStart(2, '0')}
                </span>
                <span aria-hidden="true">·</span>
                <span>{doc.optional ? t.statusOptional : docHint}</span>
              </div>
              <h3 className="text-[16px] font-bold text-slate-900 leading-snug mt-0.5">
                {docTitle}
              </h3>
            </div>
          </div>

          {/* Explicit text + icon status indicator (never color alone) */}
          {hasFiles ? (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-100 text-emerald-900 border border-emerald-300 text-xs font-bold whitespace-nowrap shrink-0">
              <Check className="w-3.5 h-3.5 stroke-[2.5]" aria-hidden="true" />
              {t.statusUploaded}
            </span>
          ) : isNA ? (
            <span className="text-xs font-semibold text-slate-600 whitespace-nowrap shrink-0 pt-0.5">
              {t.statusMarkedNA}
            </span>
          ) : (
            <span className="text-xs font-semibold text-amber-800 whitespace-nowrap shrink-0 pt-0.5">
              {doc.optional ? t.statusOptional : t.statusPending}
            </span>
          )}
        </div>

        {/* 1-line Description */}
        <p className={`text-sm leading-relaxed mb-4 ${isNA ? 'text-slate-500' : 'text-slate-600'}`}>
          {docDescription}
        </p>

        {/* Uploaded File List */}
        {hasFiles && (
          <ul className="space-y-2 mb-4" aria-label={docTitle}>
            {state.files.map((file) => {
              const FileIcon = getFileTypeIcon(file);
              return (
                <li
                  key={file.id}
                  className="flex items-center justify-between gap-2 bg-white border border-emerald-200/90 rounded-xl px-3 py-2"
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <FileIcon
                      className="w-4 h-4 text-emerald-700 shrink-0"
                      aria-hidden="true"
                    />
                    <div className="min-w-0 flex-1">
                      <p
                        dir="ltr"
                        className="text-sm font-medium text-slate-900 truncate text-start"
                        title={file.name}
                      >
                        {file.name}
                      </p>
                      <p className="text-xs text-slate-500 font-mono tabular-nums">
                        {formatFileSize(file.size)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onPreviewFile(docTitle, file)}
                      aria-label={`Preview ${file.name}`}
                      className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-600 hover:text-navy-900 hover:bg-slate-100 transition-colors cursor-pointer"
                    >
                      <Eye className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemoveFile(doc.id, file.id)}
                      aria-label={`Remove ${file.name}`}
                      className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-500 hover:text-red-700 hover:bg-red-50 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Hidden real file input with camera & document support */}
      <input
        ref={fileInputRef}
        id={inputId}
        type="file"
        multiple
        accept={ACCEPTED_FILE_TYPES}
        onChange={handleFileChange}
        aria-label={`${t.btnUploadDoc} — ${docTitle}`}
        className="sr-only"
      />

      {/* Action Area */}
      <div className="space-y-2.5 pt-1">
        {hasFiles ? (
          <div className="flex items-center gap-2">
            {onOpenExcelSheet && (
              <button
                type="button"
                onClick={onOpenExcelSheet}
                className="flex-1 min-h-[44px] px-3.5 py-2.5 rounded-xl bg-navy-900 text-white hover:bg-navy-800 text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
              >
                <FileSpreadsheet className="w-4 h-4 shrink-0" aria-hidden="true" />
                {t.btnEditExcelSheet}
              </button>
            )}
            <button
              type="button"
              onClick={triggerUpload}
              className="flex-1 min-h-[44px] px-3.5 py-2.5 rounded-xl border border-emerald-600 bg-white text-emerald-800 hover:bg-emerald-50 text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
              {onOpenExcelSheet ? t.btnAddFile : t.btnAddMoreFiles}
            </button>
          </div>
        ) : onOpenExcelSheet ? (
          <div className="space-y-2">
            <button
              type="button"
              onClick={onOpenExcelSheet}
              disabled={isNA}
              aria-label={`${t.btnOpenTrialBalance} — ${docTitle}`}
              className={`w-full min-h-[48px] px-4 py-3 rounded-xl text-[15px] font-semibold inline-flex items-center justify-center gap-2.5 transition-colors whitespace-nowrap ${
                isNA
                  ? 'bg-slate-200 text-slate-500 cursor-not-allowed'
                  : 'bg-navy-900 text-white hover:bg-navy-800 active:scale-[0.99] cursor-pointer shadow-xs'
              }`}
            >
              <FileSpreadsheet className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{t.btnOpenTrialBalance}</span>
            </button>
            {!isNA && (
              <button
                type="button"
                onClick={triggerUpload}
                aria-label={`${t.btnOrUploadExisting} — ${docTitle}`}
                className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{t.btnOrUploadExisting}</span>
              </button>
            )}
          </div>
        ) : (
          <button
            type="button"
            onClick={triggerUpload}
            disabled={isNA}
            aria-label={`${t.btnUploadDoc} — ${docTitle}`}
            className={`w-full min-h-[48px] px-4 py-3 rounded-xl text-[15px] font-semibold inline-flex items-center justify-center gap-2.5 transition-colors whitespace-nowrap ${
              isNA
                ? 'bg-slate-200 text-slate-500 cursor-not-allowed'
                : 'bg-navy-900 text-white hover:bg-navy-800 active:scale-[0.99] cursor-pointer shadow-xs'
            }`}
          >
            <Upload className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{t.btnUploadDoc}</span>
            <Camera className="w-4 h-4 opacity-75 shrink-0 sm:hidden" aria-hidden="true" />
          </button>
        )}

        {/* Not Applicable (N/A) Toggle */}
        {!hasFiles && (
          <div className="flex items-center justify-between gap-2 pt-1">
            <label className="inline-flex items-center gap-2.5 min-h-[40px] cursor-pointer select-none text-xs font-medium text-slate-600 hover:text-slate-900">
              <input
                type="checkbox"
                checked={isNA}
                onChange={() => onToggleNotApplicable(doc.id)}
                aria-label={`${t.checkboxNA} — ${docTitle}`}
                className="w-4 h-4 rounded border-slate-300 text-navy-900 focus:ring-navy-900 cursor-pointer accent-[#0C2340]"
              />
              <span>{t.checkboxNA}</span>
            </label>
            <span className="text-[11px] text-slate-400">
              {onOpenExcelSheet ? t.hintExcelOrPdf : t.hintAllFormats}
            </span>
          </div>
        )}
      </div>
    </article>
  );
};
