import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Clock,
  KeyRound,
  LogOut,
  MessageCircle,
  Send,
  ShieldCheck,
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
import { ApiError, portalApi, type ApiBulkResetItem } from './utils/api';
import {
  calculateProgress,
  formatSubmissionDate,
  generateReferenceId,
  getSubmissionReviewCounts,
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
import { ChangeOwnPasswordModal } from './components/AccountModals';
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

type ClientView = 'upload' | 'receipt' | 'history';

export default function App() {
  const { lang, t } = useLanguage();

  // Auth & Session State (Bearer token held strictly in React memory — never localStorage)
  const [authBooting, setAuthBooting] = useState(true);
  const [adminConfigured, setAdminConfigured] = useState(true);
  const [sessionToken, setSessionToken] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<PortalAccount | null>(null);
  const [lastRole, setLastRole] = useState<AccountRole>('admin');
  const [signingOut, setSigningOut] = useState(false);

  // Scoped workspace data from server
  const [accounts, setAccounts] = useState<PortalAccount[]>([]);
  const [submissions, setSubmissions] = useState<AuditSubmission[]>([]);

  // Client portal state (isolated per Client accountId)
  const [clientView, setClientView] = useState<ClientView>('upload');
  const [clientInfo, setClientInfo] = useState<ClientInfo>({ ...DEFAULT_CLIENT_INFO });
  const [documents, setDocuments] = useState<Record<string, DocumentSlotState>>(() =>
    createEmptyDocumentMap()
  );
  const [notes, setNotes] = useState<string>('');
  const [trialBalanceSheet, setTrialBalanceSheet] = useState<TrialBalanceSheetData>(() =>
    createDefaultTrialBalanceSheet()
  );
  const [draftHydratedForId, setDraftHydratedForId] = useState<string | null>(null);

  const [isTrialBalanceModalOpen, setIsTrialBalanceModalOpen] = useState(false);
  const [isClientChangePassOpen, setIsClientChangePassOpen] = useState(false);
  const [errors, setErrors] = useState<ClientInfoErrors>({});
  const [submitBannerError, setSubmitBannerError] = useState<string>('');
  const [submittingAudit, setSubmittingAudit] = useState(false);
  const [activeReceipt, setActiveReceipt] = useState<AuditSubmission | null>(null);

  const [previewTarget, setPreviewTarget] = useState<{
    docTitle: string;
    file: UploadedFileItem;
  } | null>(null);

  const mapApiErrorMessage = useCallback(
    (err: unknown): string => {
      if (err instanceof ApiError) {
        switch (err.code) {
          case 'INVALID_CREDENTIALS':
            return t.authErrInvalidCredentials;
          case 'WEAK_PASSWORD':
            return t.authErrWeakPassword;
          case 'USERNAME_TAKEN':
            return t.authErrUsernameTaken;
          case 'INVALID_USERNAME':
            return t.authErrInvalidUsername;
          case 'CURRENT_PASSWORD_INVALID':
            return t.authErrCurrentPasswordInvalid;
          case 'ENV_ADMIN_LOCKED':
            return t.authErrEnvAdminLocked;
          case 'RATE_LIMITED':
            return t.authErrRateLimited(err.retryAfterSeconds ?? 60);
          default:
            return err.message || t.authErrGeneric;
        }
      }
      return err instanceof Error ? err.message : t.authErrGeneric;
    },
    [t]
  );

  // Check whether initial Admin account is configured on mount
  useEffect(() => {
    let active = true;
    portalApi
      .getAuthStatus()
      .then((status) => {
        if (!active) return;
        setAdminConfigured(status.adminConfigured);
      })
      .catch(() => {
        if (!active) return;
        setAdminConfigured(true);
      })
      .finally(() => {
        if (active) setAuthBooting(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Load scoped accounts & submissions whenever session changes
  const refreshWorkspaceData = useCallback(
    async (token: string, actor: PortalAccount) => {
      if (actor.role === 'admin' || actor.role === 'user') {
        const [accRes, subRes] = await Promise.all([
          portalApi.listAccounts(token),
          portalApi.listSubmissions(token),
        ]);
        setAccounts(accRes.accounts);
        setSubmissions(subRes.submissions);
      } else {
        setAccounts([]);
        const subRes = await portalApi.listSubmissions(token);
        setSubmissions(subRes.submissions);
      }
    },
    []
  );

  // Hydrate per-client isolated draft whenever a Client logs in
  useEffect(() => {
    if (currentUser?.role === 'client') {
      const prefill: Partial<ClientInfo> = {
        crNumber: currentUser.crNumber || '',
        mobileNumber: currentUser.phone || '+974 ',
      };
      const draft = loadDraft(currentUser.id, prefill);
      setClientInfo(draft.clientInfo);
      setDocuments(draft.documents);
      setNotes(draft.notes);
      setTrialBalanceSheet(draft.trialBalanceSheet);
      setDraftHydratedForId(currentUser.id);
      setClientView('upload');
      setActiveReceipt(null);
      setErrors({});
      setSubmitBannerError('');
    } else {
      setDraftHydratedForId(null);
    }
  }, [currentUser?.id, currentUser?.role, currentUser?.crNumber, currentUser?.phone]);

  // Auto-save client draft scoped strictly to that client's accountId
  useEffect(() => {
    if (currentUser?.role === 'client' && draftHydratedForId === currentUser.id) {
      saveDraft({ clientInfo, documents, notes, trialBalanceSheet }, currentUser.id);
    }
  }, [currentUser, draftHydratedForId, clientInfo, documents, notes, trialBalanceSheet]);

  const progress = useMemo(
    () => calculateProgress(AUDIT_DOCUMENTS, documents),
    [documents]
  );

  // -------------------------------------------------------------------------
  // Auth Handlers
  // -------------------------------------------------------------------------

  const handleLogin = async (username: string, password: string) => {
    try {
      const session = await portalApi.login(username, password);
      setSessionToken(session.token);
      setCurrentUser(session.account);
      setLastRole(session.account.role);
      setAdminConfigured(true);
      await refreshWorkspaceData(session.token, session.account);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      throw new Error(mapApiErrorMessage(err));
    }
  };

  const handleSetupAdmin = async (input: {
    fullName: string;
    username: string;
    password: string;
    phone?: string;
  }) => {
    try {
      const session = await portalApi.setupAdmin(input);
      setSessionToken(session.token);
      setCurrentUser(session.account);
      setLastRole('admin');
      setAdminConfigured(true);
      await refreshWorkspaceData(session.token, session.account);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      throw new Error(mapApiErrorMessage(err));
    }
  };

  const handleSignOut = async () => {
    if (signingOut) return;
    setSigningOut(true);
    const tokenToRevoke = sessionToken;
    const roleBeforeLogout = currentUser?.role ?? lastRole;

    try {
      if (tokenToRevoke) {
        await Promise.race([
          portalApi.logout(tokenToRevoke).catch(() => undefined),
          new Promise((resolve) => setTimeout(resolve, 1500)),
        ]);
      }
    } finally {
      setLastRole(roleBeforeLogout);
      setSessionToken(null);
      setCurrentUser(null);
      setAccounts([]);
      setSubmissions([]);
      setActiveReceipt(null);
      setSigningOut(false);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleChangeOwnPassword = async (currentPassword: string, newPassword: string) => {
    if (!sessionToken) return;
    try {
      const updated = await portalApi.changeOwnPassword(
        sessionToken,
        currentPassword,
        newPassword
      );
      setSessionToken(updated.token);
      setCurrentUser(updated.account);
    } catch (err) {
      throw new Error(mapApiErrorMessage(err));
    }
  };

  const handleUpdateOwnProfile = async (input: {
    currentPassword: string;
    fullName: string;
    username: string;
    phone: string;
  }) => {
    if (!sessionToken) return;
    try {
      const updated = await portalApi.updateOwnProfile(sessionToken, input);
      setSessionToken(updated.token);
      setCurrentUser(updated.account);
      await refreshWorkspaceData(updated.token, updated.account);
    } catch (err) {
      throw new Error(mapApiErrorMessage(err));
    }
  };

  const handleBulkResetPasswords = async (
    currentPassword: string
  ): Promise<ApiBulkResetItem[]> => {
    if (!sessionToken) return [];
    try {
      const res = await portalApi.resetAllManagedPasswords(sessionToken, currentPassword);
      if (currentUser) {
        await refreshWorkspaceData(sessionToken, currentUser);
      }
      return res.accounts;
    } catch (err) {
      throw new Error(mapApiErrorMessage(err));
    }
  };

  // -------------------------------------------------------------------------
  // Account Hierarchy CRUD Handlers
  // -------------------------------------------------------------------------

  const handleCreateAccount = async (input: {
    fullName: string;
    username: string;
    password: string;
    role: 'user' | 'client';
    parentId?: string;
    phone?: string;
    crNumber?: string;
  }): Promise<PortalAccount> => {
    if (!sessionToken || !currentUser) {
      throw new Error(t.authErrGeneric);
    }
    try {
      const { account } = await portalApi.createAccount(sessionToken, input);
      await refreshWorkspaceData(sessionToken, currentUser);
      return account;
    } catch (err) {
      throw new Error(mapApiErrorMessage(err));
    }
  };

  const handleUpdateAccount = async (
    id: string,
    patch: {
      fullName?: string;
      username?: string;
      password?: string;
      phone?: string;
      crNumber?: string;
      active?: boolean;
      parentId?: string | null;
    }
  ): Promise<PortalAccount> => {
    if (!sessionToken || !currentUser) {
      throw new Error(t.authErrGeneric);
    }
    try {
      const { account } = await portalApi.updateAccount(sessionToken, id, patch);
      await refreshWorkspaceData(sessionToken, currentUser);
      return account;
    } catch (err) {
      throw new Error(mapApiErrorMessage(err));
    }
  };

  const handleDeleteAccount = async (id: string): Promise<void> => {
    if (!sessionToken || !currentUser) return;
    try {
      await portalApi.deleteAccount(sessionToken, id);
      await refreshWorkspaceData(sessionToken, currentUser);
    } catch (err) {
      throw new Error(mapApiErrorMessage(err));
    }
  };

  const handleUpdateDocumentReview = async (
    submissionId: string,
    docId: string,
    status: AuditorReviewStatus,
    note?: string
  ) => {
    if (!sessionToken) return;
    const { submission } = await portalApi.updateDocumentReview(
      sessionToken,
      submissionId,
      docId,
      status,
      note
    );
    setSubmissions((prev) => prev.map((s) => (s.id === submission.id ? submission : s)));
  };

  // -------------------------------------------------------------------------
  // Client Portal Document Handlers
  // -------------------------------------------------------------------------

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
    if (!sessionToken || !currentUser || submittingAudit) return;

    const normalizedInfo: ClientInfo = {
      ...clientInfo,
      companyName: clientInfo.companyName.trim(),
      crNumber: clientInfo.crNumber.trim(),
      contactPerson: clientInfo.contactPerson.trim(),
      mobileNumber: normalizeQatarPhone(clientInfo.mobileNumber),
    };

    const validationErrors = validateClientInfo(normalizedInfo, lang);
    if (hasValidationErrors(validationErrors)) {
      setErrors(validationErrors);
      setSubmitBannerError(t.errStep1Banner);
      document
        .getElementById('client-details')
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }

    if (progress.totalFilesCount === 0 && progress.notApplicableCoreCount === 0) {
      setSubmitBannerError(t.errNoFilesBanner);
      return;
    }

    setSubmittingAudit(true);
    setSubmitBannerError('');
    try {
      const referenceId = generateReferenceId(normalizedInfo.financialYear);
      const { submission } = await portalApi.createSubmission(sessionToken, {
        referenceId,
        clientInfo: normalizedInfo,
        notes: notes.trim(),
        documents,
      });
      setSubmissions((prev) => [submission, ...prev]);
      setActiveReceipt(submission);
      setErrors({});
      clearDraft(currentUser.id);
      setClientView('receipt');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setSubmitBannerError(mapApiErrorMessage(err));
    } finally {
      setSubmittingAudit(false);
    }
  };

  const handleStartNewSubmission = () => {
    if (currentUser) {
      clearDraft(currentUser.id);
    }
    setClientInfo({
      ...DEFAULT_CLIENT_INFO,
      crNumber: currentUser?.crNumber || '',
      mobileNumber: currentUser?.phone || '+974 ',
    });
    setDocuments(createEmptyDocumentMap());
    setNotes('');
    setTrialBalanceSheet(createDefaultTrialBalanceSheet());
    setErrors({});
    setSubmitBannerError('');
    setActiveReceipt(null);
    setClientView('upload');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // -------------------------------------------------------------------------
  // Render Gate: Loading -> Login -> Admin/User Workspace -> Client Portal
  // -------------------------------------------------------------------------

  if (authBooting) {
    return (
      <div className="min-h-screen bg-[#F5F7FA] flex items-center justify-center p-6">
        <div className="w-full max-w-sm bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
          <div className="h-8 w-44 bg-slate-200 rounded-lg animate-pulse" />
          <div className="h-4 w-full bg-slate-100 rounded animate-pulse" />
          <div className="h-11 w-full bg-slate-100 rounded-xl animate-pulse" />
          <div className="h-11 w-full bg-slate-100 rounded-xl animate-pulse" />
        </div>
      </div>
    );
  }

  if (!currentUser || !sessionToken) {
    return (
      <LoginPage
        adminConfigured={adminConfigured}
        initialRole={lastRole}
        onLogin={handleLogin}
        onSetupAdmin={handleSetupAdmin}
      />
    );
  }

  if (currentUser.role === 'admin' || currentUser.role === 'user') {
    return (
      <>
        <ManagementWorkspace
          currentUser={currentUser}
          accounts={accounts}
          submissions={submissions}
          signingOut={signingOut}
          onCreateAccount={handleCreateAccount}
          onUpdateAccount={handleUpdateAccount}
          onDeleteAccount={handleDeleteAccount}
          onChangeOwnPassword={handleChangeOwnPassword}
          onUpdateOwnProfile={handleUpdateOwnProfile}
          onBulkResetPasswords={handleBulkResetPasswords}
          onUpdateDocumentReview={handleUpdateDocumentReview}
          onPreviewFile={(docTitle, file) => setPreviewTarget({ docTitle, file })}
          onSignOut={() => void handleSignOut()}
        />
        <FilePreviewModal
          docTitle={previewTarget?.docTitle ?? ''}
          file={previewTarget?.file ?? null}
          onClose={() => setPreviewTarget(null)}
        />
      </>
    );
  }

  // Signed-in Client (Typing Centre) Portal
  return (
    <div className="min-h-screen bg-[#F5F7FA] flex flex-col">
      <header className="bg-white border-b border-slate-200/90 no-print">
        <div className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 min-h-[76px] sm:min-h-[84px] py-2.5 flex items-center justify-between gap-3 sm:gap-5">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setClientView('upload');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            aria-label={t.firmName}
            className="min-w-0 shrink"
          >
            <AlShaheenLogo variant="header" />
          </a>

          {/* Client view switcher */}
          <div className="hidden md:inline-flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
            <button
              type="button"
              onClick={() => setClientView('upload')}
              className={`min-h-[38px] px-3.5 py-1.5 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                clientView === 'upload' || clientView === 'receipt'
                  ? 'bg-white text-navy-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.clientTabUpload}
            </button>
            <button
              type="button"
              onClick={() => setClientView('history')}
              className={`min-h-[38px] px-3.5 py-1.5 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                clientView === 'history'
                  ? 'bg-white text-navy-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.clientTabHistory} ({submissions.length})
            </button>
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            <div className="hidden sm:flex">
              <LanguageSwitcher />
            </div>
            <button
              type="button"
              onClick={() => setIsClientChangePassOpen(true)}
              aria-label={t.mgmtBtnChangePassword}
              title={t.mgmtBtnChangePassword}
              className="min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <KeyRound className="w-4 h-4 shrink-0" />
              <span className="hidden lg:inline">{t.mgmtBtnChangePassword}</span>
            </button>
            <button
              type="button"
              disabled={signingOut}
              onClick={() => void handleSignOut()}
              className="min-h-[42px] px-3.5 py-2 rounded-xl bg-navy-900 hover:bg-navy-800 disabled:opacity-60 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{signingOut ? t.mgmtBtnSigningOut : t.mgmtBtnSignOut}</span>
            </button>
          </div>
        </div>

        {/* Signed-in Client context bar */}
        <div className="border-t border-slate-100 bg-slate-50/70 px-3.5 sm:px-6 lg:px-8 py-2">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <span>
                {t.mgmtSignedInAs}:{' '}
                <strong className="text-slate-900">{currentUser.fullName}</strong> (
                <span dir="ltr" className="font-mono">
                  @{currentUser.username}
                </span>
                )
              </span>
              {currentUser.parentName && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>
                    {t.mgmtAssignedAuditor}:{' '}
                    <strong className="text-navy-900">{currentUser.parentName}</strong>
                  </span>
                </>
              )}
            </div>

            <div className="flex items-center gap-3">
              <div className="md:hidden inline-flex items-center gap-2 font-semibold">
                <button
                  type="button"
                  onClick={() => setClientView('upload')}
                  className={clientView !== 'history' ? 'text-navy-900 underline' : 'text-slate-500'}
                >
                  {t.clientTabUpload}
                </button>
                <span aria-hidden="true">/</span>
                <button
                  type="button"
                  onClick={() => setClientView('history')}
                  className={clientView === 'history' ? 'text-navy-900 underline' : 'text-slate-500'}
                >
                  {t.clientTabHistory} ({submissions.length})
                </button>
              </div>
              <div className="sm:hidden">
                <LanguageSwitcher />
              </div>
            </div>
          </div>
        </div>
      </header>

      {clientView === 'receipt' && activeReceipt ? (
        <div className="flex-1">
          <SubmissionReceipt
            submission={activeReceipt}
            onStartNewSubmission={handleStartNewSubmission}
          />
        </div>
      ) : clientView === 'history' ? (
        <main className="max-w-5xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 flex-1 space-y-5">
          <div className="flex items-center justify-between gap-4">
            <h1 className="text-2xl font-bold text-slate-900">{t.clientTabHistory}</h1>
            <button
              type="button"
              onClick={() => setClientView('upload')}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-navy-900 hover:bg-navy-800 text-white text-sm font-semibold cursor-pointer"
            >
              {t.clientTabUpload}
            </button>
          </div>

          {submissions.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center">
              <p className="text-base font-bold text-slate-900">{t.clientNoHistoryTitle}</p>
              <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">
                {t.clientNoHistorySubtitle}
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {submissions.map((sub) => {
                const subProgress = calculateProgress(AUDIT_DOCUMENTS, sub.documents);
                const review = getSubmissionReviewCounts(sub);
                const reuploadDocs = AUDIT_DOCUMENTS.filter(
                  (d) => sub.documents[d.id]?.reviewStatus === 'reupload_requested'
                );
                return (
                  <article
                    key={sub.id}
                    className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <p className="text-xs text-slate-500 font-medium">
                          <span dir="ltr" className="font-mono font-semibold text-navy-900">
                            {sub.referenceId}
                          </span>{' '}
                          · <span dir="ltr">CR #{sub.clientInfo.crNumber}</span> ·{' '}
                          {sub.clientInfo.financialYear} ·{' '}
                          {formatSubmissionDate(sub.submittedAt, lang)}
                        </p>
                        <h2 className="text-lg font-bold text-slate-900 mt-0.5">
                          {sub.clientInfo.companyName}
                        </h2>
                      </div>
                      <div className="flex items-center gap-3 text-xs font-semibold tabular-nums">
                        <span className="text-navy-900">{subProgress.percentage}%</span>
                        <span className="inline-flex items-center gap-1 text-emerald-700">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          {review.verified}
                        </span>
                        {review.reuploadRequested > 0 && (
                          <span className="inline-flex items-center gap-1 text-amber-700">
                            <AlertTriangle className="w-3.5 h-3.5" />
                            {review.reuploadRequested}
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1 text-slate-500">
                          <Clock className="w-3.5 h-3.5" />
                          {review.pending}
                        </span>
                      </div>
                    </div>

                    {reuploadDocs.length > 0 && (
                      <div className="rounded-xl bg-amber-50 border border-amber-200 p-3.5 space-y-1.5 text-xs">
                        <p className="font-bold text-amber-900">{t.adminBtnReupload}:</p>
                        {reuploadDocs.map((d) => (
                          <p key={d.id} className="text-amber-900">
                            • {d.title}
                            {sub.documents[d.id]?.auditorNote
                              ? ` — ${sub.documents[d.id].auditorNote}`
                              : ''}
                          </p>
                        ))}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </main>
      ) : (
        <>
          <StickyProgressBar
            progress={progress}
            onJumpToSection={handleJumpToSection}
          />

          <main
            id="top"
            className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-9 flex-1"
          >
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
              <ClientIdentificationForm
                clientInfo={clientInfo}
                errors={errors}
                onChange={setClientInfo}
                onClearFieldError={handleClearFieldError}
              />

              <div className="space-y-10 sm:space-y-12">
                {DOCUMENT_SECTIONS.map((section) => {
                  const sectionDocs = AUDIT_DOCUMENTS.filter((d) => d.section === section.id);
                  const secStats = progress.bySection[section.id];
                  const secDone = secStats.total > 0 && secStats.completed === secStats.total;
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
                          <span className={secDone ? 'text-emerald-700' : 'text-slate-700'}>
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

              <section
                aria-labelledby="submit-section-heading"
                className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-8"
              >
                <div className="pb-5 border-b border-slate-100">
                  <p className="text-xs font-semibold text-navy-700 mb-1">{t.step3Eyebrow}</p>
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
                        <p className="text-xs text-slate-500 mt-0.5">{t.receiptAssurance}</p>
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={submittingAudit}
                      className="w-full sm:w-auto min-h-[54px] px-7 py-3.5 rounded-xl bg-navy-900 hover:bg-navy-800 disabled:opacity-60 active:scale-[0.99] text-white text-base font-bold inline-flex items-center justify-center gap-2.5 transition-all shadow-sm whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Send className="w-5 h-5 shrink-0" aria-hidden="true" />
                      {submittingAudit ? t.clientSubmittingBtn : t.btnSubmitAll}
                    </button>
                  </div>
                </div>
              </section>
            </form>
          </main>
        </>
      )}

      <footer className="bg-white border-t border-slate-200 mt-12 no-print">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <div className="text-center sm:text-start">
            <p className="font-semibold text-slate-700">
              {t.firmName} · {t.firmLocation}
            </p>
            <p className="mt-0.5">{t.footerSubline}</p>
          </div>

          <a
            href={`https://wa.me/${FIRM_WHATSAPP_NUMBER}?text=${encodeURIComponent(
              t.whatsappHelpPrefill
            )}`}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-semibold text-navy-900 hover:bg-navy-50 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
            {t.whatsappHelp}
          </a>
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

      <ChangeOwnPasswordModal
        isOpen={isClientChangePassOpen}
        onClose={() => setIsClientChangePassOpen(false)}
        onSubmit={handleChangeOwnPassword}
      />
    </div>
  );
}
