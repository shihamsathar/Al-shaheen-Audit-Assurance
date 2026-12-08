import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileSpreadsheet,
  IdCard,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { ACCEPTED_FILE_TYPES } from '../data/auditDocuments';
import { useLanguage } from '../i18n/LanguageContext';
import { EXPENSE_ARABIC_LABELS, getExpenseDisplayLabel } from '../i18n/translations';
import type { ClientInfo, TrialBalanceRow, TrialBalanceSheetData } from '../types/audit';
import {
  calculateTrialBalanceTotals,
  formatQarAmount,
  generateTrialBalanceExcelFile,
} from '../utils/trialBalanceExcel';

interface TrialBalanceSheetModalProps {
  isOpen: boolean;
  initialData: TrialBalanceSheetData;
  clientInfo: ClientInfo;
  onClose: () => void;
  onSaveAndAttach: (sheetData: TrialBalanceSheetData) => void;
  onUploadExternalFiles: (files: FileList) => void;
}

export const TrialBalanceSheetModal: React.FC<TrialBalanceSheetModalProps> = ({
  isOpen,
  initialData,
  clientInfo,
  onClose,
  onSaveAndAttach,
  onUploadExternalFiles,
}) => {
  const { lang, t, isRtl } = useLanguage();
  const [qatarId, setQatarId] = useState(initialData.qatarId);
  const [rows, setRows] = useState<TrialBalanceRow[]>(initialData.rows);
  const [searchQuery, setSearchQuery] = useState('');
  const [downloadNotice, setDownloadNotice] = useState(false);

  const externalUploadRef = useRef<HTMLInputElement>(null);
  const amountRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const nameRefs = useRef<Record<string, HTMLInputElement | null>>({});

  useEffect(() => {
    if (isOpen) {
      setQatarId(initialData.qatarId);
      setRows(initialData.rows);
      setSearchQuery('');
      setDownloadNotice(false);
    }
  }, [isOpen, initialData]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  const totals = useMemo(() => calculateTrialBalanceTotals(rows), [rows]);

  const visibleRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) => {
      const arLabel = EXPENSE_ARABIC_LABELS[r.expenseName] ?? '';
      return (
        r.expenseName.toLowerCase().includes(q) ||
        arLabel.toLowerCase().includes(q) ||
        r.notes.toLowerCase().includes(q)
      );
    });
  }, [rows, searchQuery]);

  if (!isOpen) return null;

  const updateRow = (
    rowId: string,
    field: 'expenseName' | 'amount' | 'notes',
    value: string
  ) => {
    setRows((prev) =>
      prev.map((row) => (row.id === rowId ? { ...row, [field]: value } : row))
    );
  };

  const handleAddRow = () => {
    const newId = `tb-custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const newRow: TrialBalanceRow = {
      id: newId,
      expenseName: '',
      amount: '',
      notes: '',
      isCustom: true,
    };
    setSearchQuery('');
    setRows((prev) => [...prev, newRow]);
    setTimeout(() => {
      nameRefs.current[newId]?.focus();
      nameRefs.current[newId]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 30);
  };

  const handleDeleteRow = (rowId: string) => {
    setRows((prev) => prev.filter((r) => r.id !== rowId));
  };

  const handleAmountKeyDown = (
    e: React.KeyboardEvent<HTMLInputElement>,
    currentIndex: number
  ) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const nextRow = visibleRows[currentIndex + 1];
      if (nextRow) {
        amountRefs.current[nextRow.id]?.focus();
      }
    }
  };

  const buildCurrentSheet = (): TrialBalanceSheetData => ({
    qatarId: qatarId.trim(),
    rows,
    updatedAt: new Date().toISOString(),
  });

  const handleDownloadExcel = () => {
    const sheet = buildCurrentSheet();
    const { fileName, previewUrl } = generateTrialBalanceExcelFile(sheet, clientInfo);
    const link = document.createElement('a');
    link.href = previewUrl;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(previewUrl), 2000);
    setDownloadNotice(true);
    setTimeout(() => setDownloadNotice(false), 3000);
  };

  const handleSaveAndAttachClick = () => {
    onSaveAndAttach(buildCurrentSheet());
  };

  const handleExternalFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      onUploadExternalFiles(e.target.files);
      e.target.value = '';
      onClose();
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="tb-sheet-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-2 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-5xl bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[94vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Excel Toolbar Header */}
        <div className="px-4 sm:px-6 py-4 border-b border-slate-200 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start sm:items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
              <FileSpreadsheet className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2
                id="tb-sheet-modal-title"
                className="text-base sm:text-lg font-bold text-slate-900 leading-tight"
              >
                {t.tbModalTitle}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5 truncate">
                {clientInfo.companyName.trim() || t.tbModalSubtitleDefault} ·{' '}
                {clientInfo.financialYear || 'FY 2026'} · {t.tbModalSubtitleHint}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            <button
              type="button"
              onClick={handleDownloadExcel}
              className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              {downloadNotice ? t.tbBtnDownloaded : t.tbBtnDownload}
            </button>
            <button
              type="button"
              onClick={() => externalUploadRef.current?.click()}
              className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              {t.tbBtnUploadOwn}
            </button>
            <input
              ref={externalUploadRef}
              type="file"
              multiple
              accept={ACCEPTED_FILE_TYPES}
              onChange={handleExternalFileChange}
              aria-label={t.tbBtnUploadOwn}
              className="sr-only"
            />
            <button
              type="button"
              onClick={onClose}
              aria-label={t.previewBtnClose}
              className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Sheet Header Metadata Bar: Qatar ID + Quick Filter */}
        <div className="px-4 sm:px-6 py-3.5 bg-slate-50 border-b border-slate-200 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
          <div className="sm:col-span-5">
            <label
              htmlFor="tb-qatar-id"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              {t.tbQidLabel}
            </label>
            <div className="relative">
              <IdCard
                className="w-4 h-4 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="tb-qatar-id"
                type="text"
                inputMode="numeric"
                dir="ltr"
                value={qatarId}
                onChange={(e) => setQatarId(e.target.value)}
                placeholder={t.tbQidPlaceholder}
                className={`w-full min-h-[42px] ${
                  isRtl ? 'pl-3 pr-9 text-right' : 'pl-9 pr-3 text-left'
                } py-2 text-sm font-mono tabular-nums rounded-xl border border-slate-300 bg-white text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:border-navy-900`}
              />
            </div>
          </div>

          <div className="sm:col-span-5">
            <label
              htmlFor="tb-search-rows"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              {t.tbSearchLabel}
            </label>
            <div className="relative">
              <Search
                className="w-4 h-4 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="tb-search-rows"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t.tbSearchPlaceholder}
                className="w-full min-h-[42px] ps-9 pe-3 py-2 text-sm rounded-xl border border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 focus:border-navy-900"
              />
            </div>
          </div>

          <div className="sm:col-span-2 flex sm:justify-end">
            <button
              type="button"
              onClick={handleAddRow}
              className="w-full sm:w-auto min-h-[42px] px-3.5 py-2 rounded-xl bg-navy-900 hover:bg-navy-800 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
              {t.tbBtnAddRow}
            </button>
          </div>
        </div>

        {/* Scrollable Spreadsheet Body */}
        <div className="flex-1 overflow-y-auto bg-white">
          {/* Desktop Spreadsheet Column Header */}
          <div className="hidden sm:grid sm:grid-cols-12 gap-3 px-6 py-2.5 bg-slate-100/90 border-b border-slate-200 text-xs font-semibold text-slate-600 sticky top-0 z-10">
            <div className="col-span-1">#</div>
            <div className="col-span-5">{t.tbColExpense}</div>
            <div className="col-span-3 text-end pe-2">{t.tbColAmount}</div>
            <div className="col-span-2">{t.tbColRemarks}</div>
            <div className="col-span-1 text-end">{t.tbColAction}</div>
          </div>

          <div className="divide-y divide-slate-200/80">
            {visibleRows.length === 0 ? (
              <div className="p-8 text-center">
                <p className="text-sm font-semibold text-slate-800">
                  {t.tbNoMatch(searchQuery)}
                </p>
                <button
                  type="button"
                  onClick={handleAddRow}
                  className="mt-3 min-h-[40px] px-4 py-2 rounded-xl border border-navy-900 text-navy-900 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-navy-50 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  {t.tbBtnAddNewMatch}
                </button>
              </div>
            ) : (
              visibleRows.map((row, index) => {
                const displayNumber = rows.findIndex((r) => r.id === row.id) + 1;
                const hasAmount = Number(row.amount.replace(/,/g, '')) > 0;
                const displayName = getExpenseDisplayLabel(lang, row.expenseName);
                return (
                  <div
                    key={row.id}
                    data-testid={`tb-row-${displayNumber}`}
                    className={`px-4 sm:px-6 py-2.5 sm:py-2 transition-colors ${
                      hasAmount ? 'bg-emerald-50/35' : 'hover:bg-slate-50/70'
                    }`}
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 sm:gap-3 items-center">
                      {/* Row Number */}
                      <div className="hidden sm:block sm:col-span-1 text-xs font-mono tabular-nums text-slate-400">
                        {String(displayNumber).padStart(2, '0')}
                      </div>

                      {/* Expense Account Name */}
                      <div className="sm:col-span-5 flex items-center gap-2">
                        <span className="sm:hidden text-xs font-mono tabular-nums text-slate-400 w-6 shrink-0">
                          {String(displayNumber).padStart(2, '0')}
                        </span>
                        <input
                          ref={(el) => {
                            nameRefs.current[row.id] = el;
                          }}
                          type="text"
                          value={displayName}
                          onChange={(e) =>
                            updateRow(row.id, 'expenseName', e.target.value)
                          }
                          placeholder={t.tbPlaceholderExpense}
                          aria-label={`${t.tbColExpense} ${displayNumber}`}
                          className="w-full min-h-[40px] px-2.5 py-1.5 text-sm font-medium text-slate-900 bg-transparent hover:bg-white focus:bg-white rounded-lg border border-transparent hover:border-slate-200 focus:border-navy-900 transition-colors"
                        />
                      </div>

                      {/* Amount (QAR) + Mobile Delete Row */}
                      <div className="sm:col-span-3 flex items-center gap-2">
                        <div className="relative flex-1">
                          <span className="sm:hidden text-[11px] font-mono text-slate-400 absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none">
                            QAR
                          </span>
                          <input
                            ref={(el) => {
                              amountRefs.current[row.id] = el;
                            }}
                            type="text"
                            inputMode="decimal"
                            dir="ltr"
                            value={row.amount}
                            onChange={(e) => {
                              const cleaned = e.target.value.replace(/[^0-9.,]/g, '');
                              updateRow(row.id, 'amount', cleaned);
                            }}
                            onKeyDown={(e) => handleAmountKeyDown(e, index)}
                            placeholder="0.00"
                            aria-label={`${t.tbColAmount} — ${displayName || displayNumber}`}
                            className="w-full min-h-[40px] ps-11 sm:ps-3 pe-3 py-1.5 text-end text-sm font-mono tabular-nums text-slate-900 bg-white rounded-lg border border-slate-200 hover:border-slate-300 focus:border-navy-900 transition-colors"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeleteRow(row.id)}
                          aria-label={`Delete ${displayName || displayNumber}`}
                          className="sm:hidden min-h-[40px] min-w-[40px] rounded-lg flex items-center justify-center text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      {/* Remarks / Notes */}
                      <div className="sm:col-span-2">
                        <input
                          type="text"
                          value={row.notes}
                          onChange={(e) => updateRow(row.id, 'notes', e.target.value)}
                          placeholder={t.tbPlaceholderNote}
                          aria-label={`${t.tbColRemarks} — ${displayName || displayNumber}`}
                          className="w-full min-h-[38px] px-2.5 py-1.5 text-xs text-slate-700 bg-transparent hover:bg-white focus:bg-white rounded-lg border border-transparent hover:border-slate-200 focus:border-navy-900 placeholder:text-slate-400 transition-colors"
                        />
                      </div>

                      {/* Desktop Delete Row */}
                      <div className="hidden sm:flex sm:col-span-1 justify-end">
                        <button
                          type="button"
                          onClick={() => handleDeleteRow(row.id)}
                          aria-label={`Delete ${displayName || displayNumber}`}
                          className="min-h-[36px] min-w-[36px] rounded-lg flex items-center justify-center text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Bottom Add Expense Row CTA inside scroll area */}
          <div className="px-4 sm:px-6 py-4 bg-slate-50/70 border-t border-slate-200">
            <button
              type="button"
              onClick={handleAddRow}
              className="w-full sm:w-auto min-h-[42px] px-4 py-2 rounded-xl border border-dashed border-navy-700/50 bg-white hover:bg-navy-50 text-navy-900 text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              {t.tbBtnAddCustom}
            </button>
          </div>
        </div>

        {/* Sticky Footer: Live Total + Save & Upload Button */}
        <div className="px-4 sm:px-6 py-4 border-t border-slate-200 bg-slate-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-slate-500 tabular-nums">
              {t.tbTotalLabel(totals.filledRowCount, totals.totalRowCount)}
            </p>
            <p
              data-testid="tb-sheet-total"
              dir="ltr"
              className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-navy-900 mt-0.5 text-start"
            >
              {formatQarAmount(totals.totalAmount)}
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[46px] px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
            >
              {t.tbBtnCancel}
            </button>
            <button
              type="button"
              onClick={handleSaveAndAttachClick}
              className="flex-1 sm:flex-initial min-h-[46px] px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors shadow-xs whitespace-nowrap cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              {t.tbBtnSaveUpload}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
