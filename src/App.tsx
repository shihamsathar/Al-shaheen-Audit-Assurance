import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  FolderOpen,
  LogOut,
  MessageCircle,
  PlusCircle,
  Send,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import {
  AUDIT_DOCUMENTS,
  DOCUMENT_SECTIONS,
  FIRM_WHATSAPP_NUMBER,
  createEmptyDocumentMap,
} from './data/auditDocuments';
import { useLanguage } from './i18n/LanguageContext';
import { getSectionText } from './i18n/translations';
import type {
  AccountRole,
  AuditorReviewStatus,
  AuditSubmission,
  ClientInfo,
  ClientInfoErrors,
  DocumentSlotState,
  PortalAccount,
  SectionId,
  TrialBalanceSheetData,
  UploadedFileItem,
} from './types/audit';
import { ApiClientError, portalApi } from './utils/api';
import {
  calculateProgress,
  formatSubmissionDate,
  generateReferenceId,
  hasValidationErrors,
  normalizeQatarPhone,
  validateClientInfo,
} from './utils/auditLogic';
import {
  DEFAULT_CLIENT_INFO,
  clearDraft,
  loadDraft,
  saveDraft,
} from './utils/storage';
import {
  buildTrialBalanceSummary,
  createDefaultTrialBalanceSheet,
  generateTrialBalanceExcelFile,
} from './utils/trialBalanceExcel';
import { AlShaheenLogo } from './components/AlShaheenLogo';
import { ClientIdentificationForm } from './components/ClientIdentificationForm';
import { DocumentCard } from './components/DocumentCard';
import { FilePreviewModal } from './components/FilePreviewModal';
import { LanguageSwitcher } from './components/LanguageSwitcher';
import { LoginPage } from './components/LoginPage';
import { ManagementWorkspace } from './components/ManagementWorkspace';
import { StickyProgressBar } from './components/StickyProgressBar';
import { SubmissionReceipt } from './components/SubmissionReceipt';
import { TrialBalanceSheetModal } from './components/TrialBalanceSheetModal';

type ClientView = 'portal' | 'receipt' | 'history';

export default function App() {
  const { lang, t } = useLanguage();

  // Server-verified session kept strictly in React memory (never localStorage/sessionStorage)
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [currentAccount, setCurrentAccount] = useState<PortalAccount | null>(null);
  const [adminConfigured, setAdminConfigured] = useState<boolean>(true);
  const [statusLoading, setStatusLoading] = useState<boolean>(true);

  // Managed accounts (for Admin / Staff User) and scoped submissions (for all roles)
  const [accounts, setAccounts] = useState<PortalAccount[]>([]);
  const [submissions, setSubmissions] = useState<AuditSubmission[]>([]);

  // Client portal state
  const initialDraft = useMemo(() => loadDraft(), []);
  const [clientView, setClientView] = useState<ClientView>('portal');
  const [clientInfo, setClientInfo] = useState<ClientInfo>(initialDraft.clientInfo);
  const [documents, setDocuments] = useState<Record<string, DocumentSlotState>>(
    initialDraft.documents
  );
  const [notes, setNotes] = useState<string>(initialDraft.notes);
  const [trialBalanceSheet, setTrialBalanceSheet] = useState<TrialBalanceSheetData>(
    initialDraft.trialBalanceSheet
  );
  const [isTrialBalanceModalOpen, setIsTrialBalanceModalOpen] = useState(false);
  const [errors, setErrors] = useState<ClientInfoErrors>({});
  const [submitBannerError, setSubmitBannerError] = useState<string>('');
  const [isSubmittingDocs, setIsSubmittingDocs] = useState(false);
  const [activeReceipt, setActiveReceipt] = useState<AuditSubmission | null>(null);

  const [previewTarget, setPreviewTarget] = useState<{
    docTitle: string;
    file: UploadedFileItem;
  } | null>(null);

  const refreshAuthStatus = useCallback(async () => {
    try {
      const status = await portalApi.getAuthStatus();
      setAdminConfigured(status.adminConfigured);
    } catch {
      setAdminConfigured(true);
    } finally {
      setStatusLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshAuthStatus();
  }, [refreshAuthStatus]);

  const loadWorkspaceData = useCallback(
    async (token: string, account: PortalAccount) => {
      try {
        const subRes = await portalApi.listSubmissions(token);
        setSubmissions(subRes.submissions);

        if (account.role === 'admin' || account.role === 'user') {
          const accRes = await portalApi.listAccounts(token);
          setAccounts(accRes.accounts);
        } else {
          setAccounts([]);
        }
      } catch (err) {
        if (err instanceof ApiClientError && err.status === 401) {
          setAuthToken(null);
          setCurrentAccount(null);
          setAccounts([]);
          setSubmissions([]);
        }
      }
    },
    []
  );

  // Persist client draft locally so mobile users do not lose in-progress form entries
  useEffect(() => {
    if (currentAccount?.role === 'client') {
      saveDraft({ clientInfo, documents, notes, trialBalanceSheet });
    }
  }, [currentAccount, clientInfo, documents, notes, trialBalanceSheet]);

  const handleAuthenticated = (token: string, account: PortalAccount) => {
    setAuthToken(token);
    setCurrentAccount(account);
    setAdminConfigured(true);
    setClientView('portal');
    setActiveReceipt(null);
    setSubmitBannerError('');
    setErrors({});

    if (account.role === 'client') {
      setClientInfo((prev) => ({
        ...prev,
        crNumber: prev.crNumber || account.crNumber || '',
        mobileNumber:
          prev.mobileNumber.trim() === '+974' && account.phone
            ? account.phone
            : prev.mobileNumber,
      }));
    }

    void loadWorkspaceData(token, account);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSignOut = () => {
    const tokenToRevoke = authToken;
    setAuthToken(null);
    setCurrentAccount(null);
    setAccounts([]);
    setSubmissions([]);
    setActiveReceipt(null);
    setClientView('portal');
    if (tokenToRevoke) {
      void portalApi.logout(tokenToRevoke).catch(() => {});
    }
    void refreshAuthStatus();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const progress = useMemo(
    () => calculateProgress(AUDIT_DOCUMENTS, documents),
    [documents]
  );

  const handleAddFiles = (docId: string, fileList: FileList) => {
    const incoming: UploadedFileItem[] = Array.from(fileList).map((file, idx) => ({
      id: `file-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 7)}`,
      name: file.name,
      size: file.size,
      type: file.type || 'application/octet-stream',
      uploadedAt: new Date().toISOString(),
      previewUrl: URL.createObjectURL(file),
    }));

    setDocuments((prev) => {
      const current = prev[docId] ?? {
        files: [],
        notApplicable: false,
        reviewStatus: 'pending' as AuditorReviewStatus,
      };
      return {
        ...prev,
        [docId]: {
          ...current,
          notApplicable: false,
          files: [...current.files, ...incoming],
        },
      };
    });
    if (submitBannerError) setSubmitBannerError('');
  };

  const handleSaveTrialBalanceSheet = (sheetData: TrialBalanceSheetData) => {
    setTrialBalanceSheet(sheetData);
    const { fileName, size, previewUrl } = generateTrialBalanceExcelFile(
      sheetData,
      clientInfo
    );
    const summary = buildTrialBalanceSummary(sheetData, clientInfo);
    const generatedItem: UploadedFileItem = {
      id: 'tb-generated-excel',
      name: fileName,
      size,
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      uploadedAt: new Date().toISOString(),
      previewUrl,
      sampleSummary: summary,
    };

    setDocuments((prev) => {
      const current = prev['trial-balance'] ?? {
        files: [],
        notApplicable: false,
        reviewStatus: 'pending' as AuditorReviewStatus,
      };
      const existingGenerated = current.files.find((f) => f.id === 'tb-generated-excel');
      if (existingGenerated?.previewUrl?.startsWith('blob:')) {
        URL.revokeObjectURL(existingGenerated.previewUrl);
      }
      const otherFiles = current.files.filter((f) => f.id !== 'tb-generated-excel');
      return {
        ...prev,
        'trial-balance': {
          ...current,
          notApplicable: false,
          files: [generatedItem, ...otherFiles],
        },
      };
    });

    if (submitBannerError) setSubmitBannerError('');
    setIsTrialBalanceModalOpen(false);
  };

  const handleRemoveFile = (docId: string, fileId: string) => {
    setDocuments((prev) => {
      const current = prev[docId];
      if (!current) return prev;
      const target = current.files.find((f) => f.id === fileId);
      if (target?.previewUrl && target.previewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(target.previewUrl);
      }
      return {
        ...prev,
        [docId]: {
          ...current,
          files: current.files.filter((f) => f.id !== fileId),
        },
      };
    });
  };

  const handleToggleNotApplicable = (docId: string) => {
    setDocuments((prev) => {
      const current = prev[docId] ?? {
        files: [],
        notApplicable: false,
        reviewStatus: 'pending' as AuditorReviewStatus,
      };
      return {
        ...prev,
        [docId]: {
          ...current,
          notApplicable: !current.notApplicable,
        },
      };
    });
  };

  const handleClearFieldError = (field: keyof ClientInfo) => {
    setErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const handleJumpToSection = (sectionId: SectionId) => {
    const el = document.getElementById(`section-${sectionId}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleSubmitAuditDocuments = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authToken || !currentAccount) return;

    const normalizedInfo: ClientInfo = {
      ...clientInfo,
      companyName: clientInfo.companyName.trim(),
      crNumber: clientInfo.crNumber.trim(),
      contactPerson: clientInfo.contactPerson.trim(),
      mobileNumber: normalizeQatarPhone(clientInfo.mobileNumber),
      financialYear: clientInfo.financialYear.trim(),
    };

    const validationErrors = validateClientInfo(normalizedInfo, lang);
    if (hasValidationErrors(validationErrors)) {
      setErrors(validationErrors);
      setSubmitBannerError(t.errStep1Banner);
      const topForm = document.getElementById('client-details');
      topForm?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }

    if (progress.totalFilesCount === 0 && progress.notApplicableCoreCount === 0) {
      setSubmitBannerError(t.errNoFilesBanner);
      return;
    }

    setIsSubmittingDocs(true);
    setSubmitBannerError('');
    try {
      const res = await portalApi.createSubmission(authToken, {
        referenceId: generateReferenceId(normalizedInfo.financialYear),
        submittedAt: new Date().toISOString(),
        clientInfo: normalizedInfo,
        notes: notes.trim(),
        documents,
      });

      setSubmissions((prev) => [res.submission, ...prev]);
      setActiveReceipt(res.submission);
      setErrors({});
      clearDraft();
      setClientView('receipt');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setSubmitBannerError(
        err instanceof Error ? err.message : 'Could not submit audit documents.'
      );
    } finally {
      setIsSubmittingDocs(false);
    }
  };

  const handleStartNewSubmission = () => {
    setClientInfo({
      ...DEFAULT_CLIENT_INFO,
      crNumber: currentAccount?.crNumber || '',
      mobileNumber: currentAccount?.phone || '+974 ',
    });
    setDocuments(createEmptyDocumentMap());
    setNotes('');
    setTrialBalanceSheet(createDefaultTrialBalanceSheet());
    setErrors({});
    setSubmitBannerError('');
    setActiveReceipt(null);
    clearDraft();
    setClientView('portal');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Management Workspace mutations (Admin / Staff User)
  const handleCreateAccount = async (payload: {
    fullName: string;
    username: string;
    password: string;
    role: Extract<AccountRole, 'user' | 'client'>;
    parentId?: string;
    phone: string;
    crNumber: string;
  }) => {
    if (!authToken || !currentAccount) {
      throw new Error('Authentication required.');
    }
    const res = await portalApi.createAccount(authToken, payload);
    await loadWorkspaceData(authToken, currentAccount);
    return res.account;
  };

  const handleUpdateAccount = async (
    id: string,
    patch: { active?: boolean; password?: string }
  ) => {
    if (!authToken || !currentAccount) {
      throw new Error('Authentication required.');
    }
    const res = await portalApi.updateAccount(authToken, id, patch);
    await loadWorkspaceData(authToken, currentAccount);
    return res.account;
  };

  const handleDeleteAccount = async (id: string) => {
    if (!authToken || !currentAccount) {
      throw new Error('Authentication required.');
    }
    await portalApi.deleteAccount(authToken, id);
    await loadWorkspaceData(authToken, currentAccount);
  };

  const handleUpdateDocumentReview = async (
    submissionId: string,
    docId: string,
    status: AuditorReviewStatus,
    note?: string
  ) => {
    if (!authToken) return;
    const res = await portalApi.updateDocumentReview(
      authToken,
      submissionId,
      docId,
      status,
      note
    );
    setSubmissions((prev) =>
      prev.map((sub) => (sub.id === submissionId ? res.submission : sub))
    );
  };

  // Loading initial auth status
  if (statusLoading) {
    return (
      <div className="min-h-screen bg-[#F5F7FA] flex items-center justify-center p-6">
        <div className="text-center space-y-3">
          <AlShaheenLogo variant="header" />
          <p className="text-sm text-slate-500">...</p>
        </div>
      </div>
    );
  }

  // Unauthenticated -> Unified Login / First-Run Admin Setup
  if (!authToken || !currentAccount) {
    return (
      <LoginPage
        adminConfigured={adminConfigured}
        onAuthenticated={handleAuthenticated}
      />
    );
  }

  // Admin or Staff User -> 3-Tier Hierarchy & Management Workspace
  if (currentAccount.role === 'admin' || currentAccount.role === 'user') {
    return (
      <>
        <ManagementWorkspace
          currentAccount={currentAccount}
          accounts={accounts}
          submissions={submissions}
          onCreateAccount={handleCreateAccount}
          onUpdateAccount={handleUpdateAccount}
          onDeleteAccount={handleDeleteAccount}
          onUpdateDocumentReview={handleUpdateDocumentReview}
          onPreviewFile={(docTitle, file) => setPreviewTarget({ docTitle, file })}
          onSignOut={handleSignOut}
        />
        <FilePreviewModal
          docTitle={previewTarget?.docTitle ?? ''}
          file={previewTarget?.file ?? null}
          onClose={() => setPreviewTarget(null)}
        />
      </>
    );
  }

  // Client (Typing Centre / Company Portal User) -> Document Collection Portal
  return (
    <div className="min-h-screen bg-[#F5F7FA] flex flex-col">
      {/* Top Navigation Bar */}
      <header className="bg-white border-b border-slate-200/90 no-print">
        <div className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 min-h-[76px] sm:min-h-[84px] py-2.5 flex items-center justify-between gap-3 sm:gap-5">
          {/* Zone 1: Prominent Brand Wordmark + Emblem */}
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setClientView('portal');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            aria-label={t.firmName}
            className="min-w-0 shrink-0"
          >
            <AlShaheenLogo variant="header" />
          </a>

          {/* Zone 2: 2 Language Buttons + WhatsApp Help + Sign Out */}
          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            <div className="hidden sm:flex">
              <LanguageSwitcher />
            </div>
            <a
              href={`https://wa.me/${FIRM_WHATSAPP_NUMBER}?text=${encodeURIComponent(
                t.whatsappHelpPrefill
              )}`}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={t.whatsappHelp}
              className="min-h-[42px] px-3 sm:px-3.5 py-2 rounded-xl bg-navy-900 hover:bg-navy-800 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
            >
              <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="hidden md:inline">{t.whatsappHelp}</span>
              <span className="md:hidden">{t.helpShort}</span>
            </a>
            <button
              type="button"
              onClick={handleSignOut}
              data-testid="sign-out-btn"
              aria-label={t.btnSignOut}
              className="min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">{t.btnSignOut}</span>
            </button>
          </div>
        </div>

        {/* Client Sub-Bar: Navigation Tabs + Logged-in Client Account + Mobile Language Switcher */}
        <div className="border-t border-slate-100 bg-slate-50/70 px-3.5 sm:px-6 lg:px-8">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2 py-1.5 sm:py-0">
            <nav
              aria-label={t.navAria}
              className="flex items-center gap-1"
            >
              <button
                type="button"
                onClick={() => setClientView('portal')}
                className={`min-h-[42px] px-3 py-2 text-xs sm:text-sm font-semibold border-b-2 inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                  clientView !== 'history'
                    ? 'border-navy-900 text-navy-900'
                    : 'border-transparent text-slate-600 hover:text-navy-900'
                }`}
              >
                <Upload className="w-4 h-4 shrink-0" aria-hidden="true" />
                {t.clientTabUpload}
              </button>
              <button
                type="button"
                onClick={() => setClientView('history')}
                data-testid="client-my-submissions-btn"
                className={`min-h-[42px] px-3 py-2 text-xs sm:text-sm font-semibold border-b-2 inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                  clientView === 'history'
                    ? 'border-navy-900 text-navy-900'
                    : 'border-transparent text-slate-600 hover:text-navy-900'
                }`}
              >
                <FolderOpen className="w-4 h-4 shrink-0" aria-hidden="true" />
                {t.clientTabMySubmissions} ({submissions.length})
              </button>
            </nav>

            <div className="flex items-center gap-2 py-1">
              <div className="text-xs text-slate-600 flex items-center gap-2 min-w-0">
                <span className="font-bold text-navy-900 truncate">
                  {currentAccount.fullName}
                </span>
                <span className="font-mono text-slate-400" dir="ltr">
                  @{currentAccount.username}
                </span>
                {currentAccount.parentName && (
                  <span className="hidden md:inline text-slate-500">
                    · {t.labelAssignedUser}: {currentAccount.parentName}
                  </span>
                )}
              </div>
              <div className="sm:hidden">
                <LanguageSwitcher />
              </div>
            </div>
          </div>
        </div>
      </header>

      {clientView === 'history' ? (
        <main className="max-w-5xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 flex-1 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                {t.clientMySubmissionsTitle}
              </h1>
              <p className="text-sm text-slate-600 mt-1">{t.clientMySubmissionsSubtitle}</p>
            </div>
            <button
              type="button"
              onClick={handleStartNewSubmission}
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-navy-900 hover:bg-navy-800 text-white text-sm font-semibold inline-flex items-center gap-2 shrink-0 cursor-pointer"
            >
              <PlusCircle className="w-4 h-4" aria-hidden="true" />
              {t.clientBtnNewUpload}
            </button>
          </div>

          {submissions.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center">
              <FolderOpen className="w-10 h-10 text-slate-300 mx-auto mb-3" aria-hidden="true" />
              <p className="text-base font-semibold text-slate-900">
                {t.clientNoSubmissionsYet}
              </p>
              <button
                type="button"
                onClick={handleStartNewSubmission}
                className="mt-4 min-h-[44px] px-5 py-2.5 rounded-xl bg-navy-900 hover:bg-navy-800 text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
              >
                <Upload className="w-4 h-4" aria-hidden="true" />
                {t.clientBtnNewUpload}
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {submissions.map((sub) => {
                const prog = calculateProgress(AUDIT_DOCUMENTS, sub.documents);
                let verified = 0;
                let reupload = 0;
                for (const doc of AUDIT_DOCUMENTS) {
                  const s = sub.documents[doc.id];
                  if (s?.reviewStatus === 'verified') verified++;
                  if (s?.reviewStatus === 'reupload_requested') reupload++;
                }
                return (
                  <article
                    key={sub.id}
                    className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        <span className="font-mono font-bold text-navy-900" dir="ltr">
                          {sub.referenceId}
                        </span>
                        <span>·</span>
                        <span className="font-semibold text-slate-700">
                          {sub.clientInfo.financialYear}
                        </span>
                        <span>·</span>
                        <span>{formatSubmissionDate(sub.submittedAt, lang)}</span>
                      </div>
                      <h2 className="text-lg font-bold text-slate-900 mt-1">
                        {sub.clientInfo.companyName}
                      </h2>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {t.receiptCrLabel}:{' '}
                        <span className="font-mono text-slate-700" dir="ltr">
                          {sub.clientInfo.crNumber}
                        </span>{' '}
                        · {t.adminItemsCount(prog.completedCoreCount, prog.totalCoreCount)} (
                        {prog.percentage}%)
                      </p>
                    </div>

                    <div className="flex items-center gap-4 shrink-0 text-xs font-semibold tabular-nums">
                      {verified > 0 && (
                        <span className="text-emerald-700">
                          {verified} {t.adminKpiVerified}
                        </span>
                      )}
                      {reupload > 0 && (
                        <span className="text-amber-700">
                          {reupload} {t.adminKpiReupload}
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setActiveReceipt(sub);
                          setClientView('receipt');
                        }}
                        className="min-h-[38px] px-3.5 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 cursor-pointer"
                      >
                        {t.btnView}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </main>
      ) : clientView === 'receipt' && activeReceipt ? (
        <div className="flex-1">
          <SubmissionReceipt
            submission={activeReceipt}
            onStartNewSubmission={handleStartNewSubmission}
          />
        </div>
      ) : (
        <>
          {/* Sticky Live Progress Tracker */}
          <StickyProgressBar
            progress={progress}
            onJumpToSection={handleJumpToSection}
          />

          <main
            id="top"
            className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-9 flex-1"
          >
            {/* Concise Page Intro Header */}
            <div className="mb-6 sm:mb-8 max-w-3xl">
              <p className="text-xs sm:text-sm font-semibold text-navy-700 mb-1.5">
                {t.heroEyebrow}
              </p>
              <h1 className="text-2xl sm:text-4xl font-extrabold text-slate-900 tracking-tight leading-tight">
                {t.heroTitle}
              </h1>
              <p className="text-[15px] sm:text-base text-slate-600 leading-relaxed mt-2.5 max-w-2xl">
                {t.heroDescBefore}
                <strong className="font-semibold text-slate-800">{t.heroDescNA}</strong>
                {t.heroDescAfter}
              </p>
            </div>

            <form
              onSubmit={(e) => void handleSubmitAuditDocuments(e)}
              noValidate
              className="space-y-8 sm:space-y-10"
            >
              {/* Step 1: Client Identification Bar */}
              <ClientIdentificationForm
                clientInfo={clientInfo}
                errors={errors}
                onChange={setClientInfo}
                onClearFieldError={handleClearFieldError}
              />

              {/* Step 2: Categorized Document Upload Columns (Sections A–C) */}
              <div className="space-y-10 sm:space-y-12">
                {DOCUMENT_SECTIONS.map((section) => {
                  const sectionDocs = AUDIT_DOCUMENTS.filter(
                    (d) => d.section === section.id
                  );
                  const secStats = progress.bySection[section.id];
                  const secDone =
                    secStats.total > 0 && secStats.completed === secStats.total;
                  const secText = getSectionText(lang, section.id);

                  return (
                    <section
                      key={section.id}
                      id={`section-${section.id}`}
                      aria-labelledby={`heading-section-${section.id}`}
                      className="scroll-mt-24"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 pb-4 mb-5 border-b border-slate-200/90">
                        <div>
                          <p className="text-xs font-semibold text-navy-700 mb-1">
                            {secText.code}
                          </p>
                          <h2
                            id={`heading-section-${section.id}`}
                            className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight"
                          >
                            {secText.title}
                          </h2>
                          <p className="text-sm text-slate-600 mt-1">{secText.subtitle}</p>
                        </div>

                        <div className="flex items-center gap-2 text-sm font-semibold whitespace-nowrap shrink-0 tabular-nums">
                          {secDone && (
                            <CheckCircle2
                              className="w-4 h-4 text-emerald-600"
                              aria-hidden="true"
                            />
                          )}
                          <span
                            className={secDone ? 'text-emerald-700' : 'text-slate-700'}
                          >
                            {t.sectionCompleted(secStats.completed, secStats.total)}
                          </span>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
                        {sectionDocs.map((doc) => (
                          <DocumentCard
                            key={doc.id}
                            doc={doc}
                            state={
                              documents[doc.id] ?? {
                                files: [],
                                notApplicable: false,
                                reviewStatus: 'pending',
                              }
                            }
                            onAddFiles={handleAddFiles}
                            onRemoveFile={handleRemoveFile}
                            onToggleNotApplicable={handleToggleNotApplicable}
                            onPreviewFile={(docTitle, file) =>
                              setPreviewTarget({ docTitle, file })
                            }
                            onOpenExcelSheet={
                              doc.id === 'trial-balance'
                                ? () => setIsTrialBalanceModalOpen(true)
                                : undefined
                            }
                          />
                        ))}
                      </div>
                    </section>
                  );
                })}
              </div>

              {/* Step 3: General Notes & Final Submission */}
              <section
                aria-labelledby="submit-section-heading"
                className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-8"
              >
                <div className="pb-5 border-b border-slate-100">
                  <p className="text-xs font-semibold text-navy-700 mb-1">
                    {t.step3Eyebrow}
                  </p>
                  <h2
                    id="submit-section-heading"
                    className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight"
                  >
                    {t.step3Title}
                  </h2>
                  <p className="text-sm text-slate-600 mt-1">{t.step3Subtitle}</p>
                </div>

                <div className="mt-5 space-y-5">
                  <div>
                    <label
                      htmlFor="general-notes"
                      className="block text-sm font-semibold text-slate-800 mb-1.5"
                    >
                      {t.notesLabel}
                    </label>
                    <textarea
                      id="general-notes"
                      rows={4}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder={t.notesPlaceholder}
                      className="w-full px-4 py-3 text-[15px] rounded-xl border border-slate-300 hover:border-slate-400 focus:border-navy-900 bg-white text-slate-900 placeholder:text-slate-400 transition-colors"
                    />
                  </div>

                  {submitBannerError && (
                    <div
                      role="alert"
                      className="rounded-xl bg-red-50 border border-red-200 px-4 py-3.5 text-sm font-medium text-red-800 flex items-start gap-2.5"
                    >
                      <AlertCircle
                        className="w-5 h-5 text-red-600 shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <span>{submitBannerError}</span>
                    </div>
                  )}

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2">
                    <div className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-600">
                      <ShieldCheck
                        className="w-5 h-5 text-navy-700 shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <div>
                        <p className="font-semibold text-slate-800 tabular-nums">
                          {t.readyToSubmit(
                            progress.totalFilesCount,
                            progress.completedCoreCount,
                            progress.totalCoreCount,
                            progress.percentage
                          )}
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {t.receiptAssurance}
                        </p>
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={isSubmittingDocs}
                      className="w-full sm:w-auto min-h-[54px] px-7 py-3.5 rounded-xl bg-navy-900 hover:bg-navy-800 disabled:opacity-60 active:scale-[0.99] text-white text-base font-bold inline-flex items-center justify-center gap-2.5 transition-all shadow-sm whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Send className="w-5 h-5 shrink-0" aria-hidden="true" />
                      {isSubmittingDocs ? t.btnSaving : t.btnSubmitAll}
                    </button>
                  </div>
                </div>
              </section>
            </form>
          </main>
        </>
      )}

      {/* Quiet Corporate Footer */}
      <footer className="bg-white border-t border-slate-200 mt-12 no-print">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <div className="text-center sm:text-start">
            <p className="font-semibold text-slate-700">
              {t.firmName} · {t.firmLocation}
            </p>
            <p className="mt-0.5">{t.footerSubline}</p>
          </div>
          <p className="text-xs text-slate-400">
            {currentAccount.fullName} · @{currentAccount.username}
          </p>
        </div>
      </footer>

      <FilePreviewModal
        docTitle={previewTarget?.docTitle ?? ''}
        file={previewTarget?.file ?? null}
        onClose={() => setPreviewTarget(null)}
      />

      <TrialBalanceSheetModal
        isOpen={isTrialBalanceModalOpen}
        initialData={trialBalanceSheet}
        clientInfo={clientInfo}
        onClose={() => setIsTrialBalanceModalOpen(false)}
        onSaveAndAttach={handleSaveTrialBalanceSheet}
        onUploadExternalFiles={(files) => handleAddFiles('trial-balance', files)}
      />
    </div>
  );
}
