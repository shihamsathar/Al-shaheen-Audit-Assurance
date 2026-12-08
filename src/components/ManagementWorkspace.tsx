import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  Copy,
  Eye,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  GitBranch,
  Image as ImageIcon,
  KeyRound,
  LogOut,
  MessageCircle,
  PauseCircle,
  PlayCircle,
  Search,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  AUDIT_DOCUMENTS,
  DOCUMENT_SECTIONS,
  FINANCIAL_YEARS,
} from '../data/auditDocuments';
import { useLanguage } from '../i18n/LanguageContext';
import { getDocumentText, getSectionText } from '../i18n/translations';
import type {
  AccountRole,
  AuditorReviewStatus,
  AuditSubmission,
  PortalAccount,
  UploadedFileItem,
} from '../types/audit';
import {
  calculateProgress,
  formatFileSize,
  formatSubmissionDate,
} from '../utils/auditLogic';
import { CreateAccountModal, ResetPasswordModal } from './AccountModals';
import { AlShaheenLogo } from './AlShaheenLogo';
import { LanguageSwitcher } from './LanguageSwitcher';

interface ManagementWorkspaceProps {
  currentAccount: PortalAccount;
  accounts: PortalAccount[];
  submissions: AuditSubmission[];
  onCreateAccount: (payload: {
    fullName: string;
    username: string;
    password: string;
    role: Extract<AccountRole, 'user' | 'client'>;
    parentId?: string;
    phone: string;
    crNumber: string;
  }) => Promise<PortalAccount>;
  onUpdateAccount: (
    id: string,
    patch: { active?: boolean; password?: string }
  ) => Promise<PortalAccount>;
  onDeleteAccount: (id: string) => Promise<void>;
  onUpdateDocumentReview: (
    submissionId: string,
    docId: string,
    status: AuditorReviewStatus,
    note?: string
  ) => Promise<void>;
  onPreviewFile: (docTitle: string, file: UploadedFileItem) => void;
  onSignOut: () => void;
}

type WorkspaceTab = 'hierarchy' | 'accounts' | 'submissions';

interface FreshCredentialsBanner {
  fullName: string;
  username: string;
  password: string;
  role: Extract<AccountRole, 'user' | 'client'>;
  phone: string;
}

export const ManagementWorkspace: React.FC<ManagementWorkspaceProps> = ({
  currentAccount,
  accounts,
  submissions,
  onCreateAccount,
  onUpdateAccount,
  onDeleteAccount,
  onUpdateDocumentReview,
  onPreviewFile,
  onSignOut,
}) => {
  const { lang, t, isRtl } = useLanguage();
  const isAdmin = currentAccount.role === 'admin';

  const [activeTab, setActiveTab] = useState<WorkspaceTab>(
    isAdmin ? 'hierarchy' : 'accounts'
  );
  const [selectedSubmissionId, setSelectedSubmissionId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [yearFilter, setYearFilter] = useState('ALL');
  const [clientFilterId, setClientFilterId] = useState<string>('ALL');

  const [createModalState, setCreateModalState] = useState<{
    open: boolean;
    role: Extract<AccountRole, 'user' | 'client'>;
    defaultParentId?: string;
  }>({ open: false, role: isAdmin ? 'user' : 'client' });

  const [resetTarget, setResetTarget] = useState<PortalAccount | null>(null);
  const [freshCreds, setFreshCreds] = useState<FreshCredentialsBanner | null>(null);
  const [copiedCreds, setCopiedCreds] = useState(false);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [actionError, setActionError] = useState('');

  const staffUsers = useMemo(
    () => accounts.filter((a) => a.role === 'user'),
    [accounts]
  );

  const clientAccounts = useMemo(
    () => accounts.filter((a) => a.role === 'client'),
    [accounts]
  );

  const selectedSubmission = useMemo(
    () => submissions.find((s) => s.id === selectedSubmissionId) ?? null,
    [submissions, selectedSubmissionId]
  );

  const filteredSubmissions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return submissions.filter((sub) => {
      if (yearFilter !== 'ALL' && sub.clientInfo.financialYear !== yearFilter) {
        return false;
      }
      if (clientFilterId !== 'ALL' && sub.clientAccountId !== clientFilterId) {
        return false;
      }
      if (!q) return true;
      return (
        sub.clientInfo.companyName.toLowerCase().includes(q) ||
        sub.clientInfo.crNumber.toLowerCase().includes(q) ||
        sub.clientInfo.contactPerson.toLowerCase().includes(q) ||
        sub.referenceId.toLowerCase().includes(q) ||
        (sub.clientAccountName || '').toLowerCase().includes(q) ||
        (sub.assignedUserName || '').toLowerCase().includes(q)
      );
    });
  }, [submissions, searchQuery, yearFilter, clientFilterId]);

  const portalUrl =
    typeof window !== 'undefined' ? window.location.origin : 'https://portal.alshaheenaudit.qa';

  const buildCredentialsShareText = (creds: FreshCredentialsBanner): string => {
    const roleLabel = creds.role === 'user' ? t.roleUser : t.roleClient;
    if (lang === 'ar') {
      return [
        `مرحباً ${creds.fullName}،`,
        `تم إنشاء حسابك (${roleLabel}) في بوابة الشاهين للتدقيق والاستشارات:`,
        '',
        `الرابط: ${portalUrl}`,
        `اسم المستخدم: ${creds.username}`,
        `كلمة المرور: ${creds.password}`,
      ].join('\n');
    }
    return [
      `Hello ${creds.fullName},`,
      `Your ${roleLabel} login for the Al Shaheen Audit & Assurance Portal is ready:`,
      '',
      `Portal Link: ${portalUrl}`,
      `Username: ${creds.username}`,
      `Password: ${creds.password}`,
    ].join('\n');
  };

  const handleCopyFreshCredentials = async () => {
    if (!freshCreds) return;
    const message = buildCredentialsShareText(freshCreds);
    try {
      await navigator.clipboard.writeText(message);
    } catch {
      // ignore
    }
    setCopiedCreds(true);
    setTimeout(() => setCopiedCreds(false), 2500);
  };

  const handleCreateAccountSubmit = async (payload: {
    fullName: string;
    username: string;
    password: string;
    role: Extract<AccountRole, 'user' | 'client'>;
    parentId?: string;
    phone: string;
    crNumber: string;
  }) => {
    const created = await onCreateAccount(payload);
    setCreateModalState((prev) => ({ ...prev, open: false }));
    setFreshCreds({
      fullName: created.fullName,
      username: created.username,
      password: payload.password,
      role: payload.role,
      phone: created.phone,
    });
    setCopiedCreds(false);
    setActionError('');
  };

  const handleResetPasswordConfirm = async (
    account: PortalAccount,
    newPassword: string
  ) => {
    const updated = await onUpdateAccount(account.id, { password: newPassword });
    setFreshCreds({
      fullName: updated.fullName,
      username: updated.username,
      password: newPassword,
      role: updated.role === 'user' ? 'user' : 'client',
      phone: updated.phone,
    });
    setCopiedCreds(false);
  };

  const handleToggleActive = async (account: PortalAccount) => {
    setActionError('');
    try {
      await onUpdateAccount(account.id, { active: !account.active });
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not update account status.');
    }
  };

  const handleConfirmDelete = async (id: string) => {
    setActionError('');
    try {
      await onDeleteAccount(id);
      setDeleteConfirmId(null);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not delete account.');
    }
  };

  const getFileIcon = (file: UploadedFileItem) => {
    const lower = file.name.toLowerCase();
    if (file.type.startsWith('image/') || /\.(png|jpe?g|webp|heic)$/.test(lower)) {
      return <ImageIcon className="w-4 h-4 text-navy-700 shrink-0" aria-hidden="true" />;
    }
    if (/\.(xlsx?|csv)$/.test(lower)) {
      return <FileSpreadsheet className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />;
    }
    return <FileText className="w-4 h-4 text-navy-700 shrink-0" aria-hidden="true" />;
  };

  const BackArrowIcon = isRtl ? ArrowRight : ArrowLeft;

  const yearOptions = useMemo(
    () =>
      Array.from(
        new Set([
          ...submissions
            .map((sub) => sub.clientInfo.financialYear.trim())
            .filter(Boolean),
          ...FINANCIAL_YEARS,
        ])
      ),
    [submissions]
  );

  return (
    <div className="min-h-screen bg-[#F5F7FA] flex flex-col">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 bg-white border-b border-slate-200/90">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 min-h-[76px] sm:min-h-[82px] py-2.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <AlShaheenLogo variant="header" />
            <span className="hidden lg:inline-block h-6 w-px bg-slate-200 shrink-0" />
            <div className="hidden lg:flex flex-col min-w-0">
              <span className="text-xs font-bold text-navy-800 uppercase tracking-wide">
                {isAdmin ? t.roleAdmin : t.roleUser}
              </span>
              <span className="text-sm font-semibold text-slate-800 truncate">
                {currentAccount.fullName}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <div className="hidden sm:flex">
              <LanguageSwitcher />
            </div>
            <button
              type="button"
              onClick={onSignOut}
              data-testid="sign-out-btn"
              className="min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
            >
              <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{t.btnSignOut}</span>
            </button>
          </div>
        </div>

        {/* Mobile Top Row: Role label + 2 Language Buttons */}
        <div className="sm:hidden border-t border-slate-100 bg-slate-50/70 px-4 py-2 flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-navy-800 truncate">
            {isAdmin ? t.roleAdmin : t.roleUser} · {currentAccount.fullName}
          </span>
          <LanguageSwitcher />
        </div>

        {/* Clean Tab Bar */}
        {!selectedSubmission && (
          <div className="border-t border-slate-100 bg-white">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center gap-1 overflow-x-auto">
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => setActiveTab('hierarchy')}
                  data-testid="tab-hierarchy"
                  className={`min-h-[46px] px-4 py-2.5 text-sm font-semibold border-b-2 inline-flex items-center gap-2 whitespace-nowrap transition-colors cursor-pointer ${
                    activeTab === 'hierarchy'
                      ? 'border-navy-900 text-navy-900'
                      : 'border-transparent text-slate-500 hover:text-slate-900'
                  }`}
                >
                  <GitBranch className="w-4 h-4 shrink-0" aria-hidden="true" />
                  {t.tabHierarchy}
                </button>
              )}

              <button
                type="button"
                onClick={() => setActiveTab('accounts')}
                data-testid="tab-accounts"
                className={`min-h-[46px] px-4 py-2.5 text-sm font-semibold border-b-2 inline-flex items-center gap-2 whitespace-nowrap transition-colors cursor-pointer ${
                  activeTab === 'accounts'
                    ? 'border-navy-900 text-navy-900'
                    : 'border-transparent text-slate-500 hover:text-slate-900'
                }`}
              >
                <Users className="w-4 h-4 shrink-0" aria-hidden="true" />
                {isAdmin ? t.tabAccounts : t.tabMyClients}
                <span className="text-xs font-mono text-slate-500 tabular-nums">
                  ({isAdmin ? accounts.length : clientAccounts.length})
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setClientFilterId('ALL');
                  setActiveTab('submissions');
                }}
                data-testid="tab-submissions"
                className={`min-h-[46px] px-4 py-2.5 text-sm font-semibold border-b-2 inline-flex items-center gap-2 whitespace-nowrap transition-colors cursor-pointer ${
                  activeTab === 'submissions'
                    ? 'border-navy-900 text-navy-900'
                    : 'border-transparent text-slate-500 hover:text-slate-900'
                }`}
              >
                <FolderOpen className="w-4 h-4 shrink-0" aria-hidden="true" />
                {t.tabSubmissions}
                <span className="text-xs font-mono text-slate-500 tabular-nums">
                  ({submissions.length})
                </span>
              </button>
            </div>
          </div>
        )}
      </header>

      <main className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 flex-1 space-y-6">
        {/* Freshly Created / Reset Credentials Share Card */}
        {freshCreds && (
          <section
            data-testid="credentials-banner"
            className="bg-emerald-50/90 border border-emerald-200 rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
          >
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" aria-hidden="true" />
                <h2 className="text-sm sm:text-base font-bold text-emerald-950">
                  {t.createdCredentialsBanner}
                </h2>
              </div>
              <p className="text-xs text-emerald-800 mt-1">{t.createdCredentialsHint}</p>
              <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm bg-white border border-emerald-200/80 rounded-xl px-4 py-2.5">
                <div>
                  <span className="text-xs text-slate-500">{t.fieldFullName}: </span>
                  <span className="font-bold text-slate-900">{freshCreds.fullName}</span>
                </div>
                <div>
                  <span className="text-xs text-slate-500">{t.fieldUsername}: </span>
                  <span className="font-mono font-bold text-navy-900" dir="ltr">
                    {freshCreds.username}
                  </span>
                </div>
                <div>
                  <span className="text-xs text-slate-500">{t.fieldPassword}: </span>
                  <span className="font-mono font-bold text-emerald-800" dir="ltr">
                    {freshCreds.password}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0 flex-wrap">
              <button
                type="button"
                onClick={handleCopyFreshCredentials}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-white border border-emerald-300 hover:bg-emerald-100/60 text-emerald-950 text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                {copiedCreds ? (
                  <>
                    <Check className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                    {t.btnCopied}
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" aria-hidden="true" />
                    {t.btnCopyCredentials}
                  </>
                )}
              </button>
              <a
                href={`https://wa.me/${freshCreds.phone.replace(/\D/g, '')}?text=${encodeURIComponent(
                  buildCredentialsShareText(freshCreds)
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[42px] px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5"
              >
                <MessageCircle className="w-4 h-4" aria-hidden="true" />
                {t.btnShareWhatsApp}
              </a>
              <button
                type="button"
                onClick={() => setFreshCreds(null)}
                aria-label={t.adminDismiss}
                className="min-h-[42px] min-w-[42px] rounded-xl flex items-center justify-center text-emerald-800 hover:bg-emerald-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </section>
        )}

        {actionError && (
          <div
            role="alert"
            className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm font-medium text-red-800"
          >
            {actionError}
          </div>
        )}

        {/* =================================================================
            SUBMISSION DETAIL INSPECTION VIEW
            ================================================================= */}
        {selectedSubmission ? (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setSelectedSubmissionId(null)}
                className="min-h-[42px] px-3.5 py-2 rounded-xl bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
              >
                <BackArrowIcon className="w-4 h-4" aria-hidden="true" />
                {t.adminBackAll}
              </button>

              <a
                href={`https://wa.me/${selectedSubmission.clientInfo.mobileNumber.replace(
                  /\D/g,
                  ''
                )}?text=${encodeURIComponent(
                  lang === 'ar'
                    ? `مرحباً ${selectedSubmission.clientInfo.contactPerson}، نحدثكم من الشاهين للتدقيق والاستشارات بخصوص طلبكم رقم ${selectedSubmission.referenceId} لشركة ${selectedSubmission.clientInfo.companyName}.`
                    : `Hello ${selectedSubmission.clientInfo.contactPerson}, this is Al Shaheen Audit & Assurance regarding your audit submission ${selectedSubmission.referenceId} for ${selectedSubmission.clientInfo.companyName}.`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[42px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold inline-flex items-center gap-2"
              >
                <MessageCircle className="w-4 h-4" aria-hidden="true" />
                {t.adminMsgClient}
              </a>
            </div>

            {(() => {
              const prog = calculateProgress(AUDIT_DOCUMENTS, selectedSubmission.documents);
              let verifiedCount = 0;
              let reuploadCount = 0;
              for (const doc of AUDIT_DOCUMENTS) {
                const slot = selectedSubmission.documents[doc.id];
                if (slot?.reviewStatus === 'verified') verifiedCount++;
                if (slot?.reviewStatus === 'reupload_requested') reuploadCount++;
              }

              return (
                <>
                  <section className="bg-white border border-slate-200 rounded-2xl p-6">
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-slate-100">
                      <div>
                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-semibold text-navy-700">
                          <span className="font-mono" dir="ltr">
                            {selectedSubmission.referenceId}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{selectedSubmission.clientInfo.financialYear}</span>
                          <span aria-hidden="true">·</span>
                          <span className="text-slate-500">
                            {t.adminSubmittedPrefix}{' '}
                            {formatSubmissionDate(selectedSubmission.submittedAt, lang)}
                          </span>
                        </div>
                        <h1 className="text-2xl font-extrabold text-slate-900 mt-1">
                          {selectedSubmission.clientInfo.companyName}
                        </h1>
                        <p className="text-sm text-slate-600 mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                          <span>
                            {t.receiptCrLabel}:{' '}
                            <strong className="font-mono text-slate-900" dir="ltr">
                              {selectedSubmission.clientInfo.crNumber}
                            </strong>
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>
                            {t.adminContactPrefix} {selectedSubmission.clientInfo.contactPerson} (
                            <span dir="ltr">{selectedSubmission.clientInfo.mobileNumber}</span>)
                          </span>
                          {selectedSubmission.clientAccountName && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>
                                {t.labelClientAccount}:{' '}
                                <strong className="text-slate-800">
                                  {selectedSubmission.clientAccountName}
                                </strong>
                              </span>
                            </>
                          )}
                          {selectedSubmission.assignedUserName && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>
                                {t.labelAssignedUser}:{' '}
                                <strong className="text-slate-800">
                                  {selectedSubmission.assignedUserName}
                                </strong>
                              </span>
                            </>
                          )}
                        </p>
                      </div>

                      <div className="flex items-center gap-5 shrink-0 tabular-nums">
                        <div>
                          <p className="text-xs text-slate-500">{t.adminKpiCompletion}</p>
                          <p className="text-xl font-bold text-navy-900">{prog.percentage}%</p>
                        </div>
                        <div className="h-8 w-px bg-slate-200" />
                        <div>
                          <p className="text-xs text-slate-500">{t.adminKpiVerified}</p>
                          <p className="text-xl font-bold text-emerald-700">{verifiedCount}</p>
                        </div>
                        <div className="h-8 w-px bg-slate-200" />
                        <div>
                          <p className="text-xs text-slate-500">{t.adminKpiReupload}</p>
                          <p className="text-xl font-bold text-amber-700">{reuploadCount}</p>
                        </div>
                      </div>
                    </div>

                    {selectedSubmission.notes && (
                      <div className="mt-4 bg-slate-50 border border-slate-200/80 rounded-xl p-4">
                        <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                          {t.adminClientRemarks}
                        </p>
                        <p className="text-sm text-slate-800 mt-1">{selectedSubmission.notes}</p>
                      </div>
                    )}
                  </section>

                  <div className="space-y-6">
                    {DOCUMENT_SECTIONS.map((section) => {
                      const docs = AUDIT_DOCUMENTS.filter((d) => d.section === section.id);
                      const secText = getSectionText(lang, section.id);
                      return (
                        <section
                          key={section.id}
                          className="bg-white border border-slate-200 rounded-2xl overflow-hidden"
                        >
                          <div className="px-6 py-4 bg-slate-50/80 border-b border-slate-200">
                            <h2 className="text-base font-bold text-slate-900">
                              {secText.code} — {secText.title}
                            </h2>
                            <p className="text-xs text-slate-500 mt-0.5">{secText.subtitle}</p>
                          </div>

                          <div className="divide-y divide-slate-100">
                            {docs.map((doc) => {
                              const slot = selectedSubmission.documents[doc.id] ?? {
                                files: [],
                                notApplicable: false,
                                reviewStatus: 'pending' as AuditorReviewStatus,
                              };
                              const docText = getDocumentText(lang, doc.id);
                              const docTitle = docText?.title ?? doc.title;
                              return (
                                <div
                                  key={doc.id}
                                  className="p-5 flex flex-col lg:flex-row lg:items-start justify-between gap-4"
                                >
                                  <div className="min-w-0 flex-1">
                                    <div className="flex flex-wrap items-center gap-2">
                                      <span className="text-xs font-mono font-semibold text-slate-400">
                                        {String(doc.number).padStart(2, '0')}
                                      </span>
                                      <h3 className="text-sm sm:text-base font-bold text-slate-900">
                                        {docTitle}
                                      </h3>
                                      {slot.notApplicable && (
                                        <span className="text-xs font-semibold text-slate-500">
                                          {t.adminClientMarkedNA}
                                        </span>
                                      )}
                                    </div>

                                    {slot.files.length > 0 ? (
                                      <ul className="mt-2.5 space-y-1.5">
                                        {slot.files.map((file) => (
                                          <li
                                            key={file.id}
                                            className="flex items-center justify-between gap-3 bg-slate-50 border border-slate-200/80 rounded-xl px-3 py-2 max-w-xl"
                                          >
                                            <div className="flex items-center gap-2 min-w-0">
                                              {getFileIcon(file)}
                                              <span
                                                className="text-xs sm:text-sm font-medium text-slate-800 truncate"
                                                dir="ltr"
                                              >
                                                {file.name}
                                              </span>
                                              <span
                                                className="text-xs text-slate-400 shrink-0 tabular-nums"
                                                dir="ltr"
                                              >
                                                {formatFileSize(file.size)}
                                              </span>
                                            </div>
                                            <button
                                              type="button"
                                              onClick={() => onPreviewFile(docTitle, file)}
                                              className="min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold text-navy-900 hover:bg-navy-50 inline-flex items-center gap-1 shrink-0 cursor-pointer"
                                            >
                                              <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                                              {t.btnView}
                                            </button>
                                          </li>
                                        ))}
                                      </ul>
                                    ) : (
                                      !slot.notApplicable && (
                                        <p className="text-xs text-slate-400 mt-1.5">
                                          {t.adminNoFileYet}
                                        </p>
                                      )
                                    )}

                                    {slot.reviewStatus === 'reupload_requested' && (
                                      <div className="mt-3 max-w-xl">
                                        <label
                                          htmlFor={`note-${doc.id}`}
                                          className="block text-xs font-semibold text-amber-800 mb-1"
                                        >
                                          {t.adminReuploadReasonLabel}
                                        </label>
                                        <input
                                          id={`note-${doc.id}`}
                                          type="text"
                                          value={slot.auditorNote ?? ''}
                                          onChange={(e) =>
                                            void onUpdateDocumentReview(
                                              selectedSubmission.id,
                                              doc.id,
                                              'reupload_requested',
                                              e.target.value
                                            )
                                          }
                                          placeholder={t.adminReuploadPlaceholder}
                                          className="w-full min-h-[38px] px-3 py-1.5 text-xs sm:text-sm rounded-lg border border-amber-300 bg-amber-50/40 text-slate-900 focus:border-amber-600"
                                        />
                                      </div>
                                    )}
                                  </div>

                                  <div className="flex items-center gap-2 shrink-0 flex-wrap">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        void onUpdateDocumentReview(
                                          selectedSubmission.id,
                                          doc.id,
                                          slot.reviewStatus === 'verified' ? 'pending' : 'verified'
                                        )
                                      }
                                      className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 border transition-colors cursor-pointer ${
                                        slot.reviewStatus === 'verified'
                                          ? 'bg-emerald-600 border-emerald-600 text-white'
                                          : 'bg-white border-slate-300 text-slate-700 hover:border-emerald-600 hover:text-emerald-700'
                                      }`}
                                    >
                                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                                      {t.adminBtnVerified}
                                    </button>

                                    <button
                                      type="button"
                                      onClick={() =>
                                        void onUpdateDocumentReview(
                                          selectedSubmission.id,
                                          doc.id,
                                          slot.reviewStatus === 'reupload_requested'
                                            ? 'pending'
                                            : 'reupload_requested',
                                          slot.auditorNote ?? ''
                                        )
                                      }
                                      className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 border transition-colors cursor-pointer ${
                                        slot.reviewStatus === 'reupload_requested'
                                          ? 'bg-amber-600 border-amber-600 text-white'
                                          : 'bg-white border-slate-300 text-slate-700 hover:border-amber-600 hover:text-amber-700'
                                      }`}
                                    >
                                      <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                                      {t.adminBtnReupload}
                                    </button>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </section>
                      );
                    })}
                  </div>
                </>
              );
            })()}
          </div>
        ) : (
          /* =================================================================
             MAIN TAB VIEWS (HIERARCHY / ACCOUNTS / SUBMISSIONS)
             ================================================================= */
          <>
            {/* Top Header Row + Primary Action */}
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-navy-700 mb-1">
                  {t.adminHeroEyebrow}
                </p>
                <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                  {activeTab === 'hierarchy'
                    ? t.hierarchyTitle
                    : activeTab === 'accounts'
                      ? isAdmin
                        ? t.tabAccounts
                        : t.userPortalTitle
                      : t.adminHeroTitle}
                </h1>
                <p className="text-sm text-slate-600 mt-1 max-w-2xl">
                  {activeTab === 'hierarchy'
                    ? t.hierarchySubtitle
                    : activeTab === 'accounts'
                      ? isAdmin
                        ? t.hierarchySubtitle
                        : t.userPortalSubtitle
                      : t.adminHeroSubtitle}
                </p>
              </div>

              <div className="flex items-center gap-2.5 flex-wrap shrink-0">
                {isAdmin && (
                  <button
                    type="button"
                    data-testid="open-add-user-btn"
                    onClick={() =>
                      setCreateModalState({ open: true, role: 'user' })
                    }
                    className="min-h-[44px] px-4 py-2.5 rounded-xl bg-navy-900 hover:bg-navy-800 text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer shadow-xs"
                  >
                    <UserPlus className="w-4 h-4 shrink-0" aria-hidden="true" />
                    {t.btnAddUser}
                  </button>
                )}

                {(!isAdmin || staffUsers.length > 0) && (
                  <button
                    type="button"
                    data-testid="open-create-client-btn"
                    onClick={() =>
                      setCreateModalState({
                        open: true,
                        role: 'client',
                        defaultParentId: isAdmin ? staffUsers[0]?.id : currentAccount.id,
                      })
                    }
                    className={`min-h-[44px] px-4 py-2.5 rounded-xl text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer ${
                      isAdmin
                        ? 'border border-slate-300 bg-white hover:bg-slate-50 text-slate-800'
                        : 'bg-navy-900 hover:bg-navy-800 text-white shadow-xs'
                    }`}
                  >
                    <Building2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                    {t.btnCreateClient}
                  </button>
                )}
              </div>
            </div>

            {/* Clean KPI Summary Row */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {isAdmin && (
                <div className="bg-white border border-slate-200 rounded-2xl p-5">
                  <p className="text-xs font-semibold text-slate-500">{t.statTotalUsers}</p>
                  <p className="text-3xl font-extrabold text-navy-900 mt-1.5 tabular-nums">
                    {staffUsers.length}
                  </p>
                </div>
              )}
              <div className="bg-white border border-slate-200 rounded-2xl p-5">
                <p className="text-xs font-semibold text-slate-500">{t.statTotalClients}</p>
                <p className="text-3xl font-extrabold text-navy-900 mt-1.5 tabular-nums">
                  {clientAccounts.length}
                </p>
              </div>
              <div className="bg-white border border-slate-200 rounded-2xl p-5">
                <p className="text-xs font-semibold text-slate-500">{t.statActiveAccounts}</p>
                <p className="text-3xl font-extrabold text-emerald-700 mt-1.5 tabular-nums">
                  {accounts.filter((a) => a.active).length}
                </p>
              </div>
              <div className="bg-white border border-slate-200 rounded-2xl p-5">
                <p className="text-xs font-semibold text-slate-500">{t.statSubmissions}</p>
                <p className="text-3xl font-extrabold text-slate-900 mt-1.5 tabular-nums">
                  {submissions.length}
                </p>
              </div>
            </div>

            {/* TAB 1: ADMIN HIERARCHY VIEW (Admin -> Users -> Clients / Typing Centres -> Audit Files) */}
            {activeTab === 'hierarchy' && isAdmin && (
              <section className="space-y-6">
                {/* Root Admin Node */}
                <div className="bg-navy-900 text-white rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5">
                    <div className="w-12 h-12 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                      <ShieldCheck className="w-6 h-6 text-white" aria-hidden="true" />
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-slate-300 uppercase tracking-wider">
                        {t.roleAdmin}
                      </p>
                      <h2 className="text-xl font-extrabold">{currentAccount.fullName}</h2>
                      <p className="text-xs font-mono text-slate-300" dir="ltr">
                        @{currentAccount.username}
                      </p>
                    </div>
                  </div>
                  <div className="text-xs sm:text-sm text-slate-200 font-medium tabular-nums">
                    {staffUsers.length} {t.statTotalUsers} · {clientAccounts.length}{' '}
                    {t.statTotalClients} · {submissions.length} {t.statSubmissions}
                  </div>
                </div>

                {/* Branch Grid of Users -> Their Typing Centres / Clients */}
                {staffUsers.length === 0 ? (
                  <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center">
                    <Users className="w-10 h-10 text-slate-300 mx-auto mb-3" aria-hidden="true" />
                    <h3 className="text-base font-bold text-slate-900">{t.noUsersYetTitle}</h3>
                    <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">
                      {t.noUsersYetDesc}
                    </p>
                    <button
                      type="button"
                      onClick={() => setCreateModalState({ open: true, role: 'user' })}
                      className="mt-5 min-h-[44px] px-5 py-2.5 rounded-xl bg-navy-900 hover:bg-navy-800 text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
                    >
                      <UserPlus className="w-4 h-4" aria-hidden="true" />
                      {t.btnAddUser}
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
                    {staffUsers.map((userAcc) => {
                      const userClients = clientAccounts.filter(
                        (c) => c.parentId === userAcc.id
                      );
                      return (
                        <article
                          key={userAcc.id}
                          className="bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col"
                        >
                          {/* User Node Header */}
                          <div className="p-4 sm:p-5 bg-slate-50/90 border-b border-slate-200 flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="text-[11px] font-bold uppercase tracking-wide text-navy-700">
                                  {t.roleUser}
                                </span>
                                <span
                                  className={`text-[11px] font-semibold ${
                                    userAcc.active ? 'text-emerald-700' : 'text-amber-700'
                                  }`}
                                >
                                  · {userAcc.active ? t.statusActive : t.statusSuspended}
                                </span>
                              </div>
                              <h3 className="text-lg font-bold text-slate-900 truncate mt-0.5">
                                {userAcc.fullName}
                              </h3>
                              <p className="text-xs font-mono text-slate-500" dir="ltr">
                                @{userAcc.username}
                              </p>
                            </div>

                            <button
                              type="button"
                              onClick={() =>
                                setCreateModalState({
                                  open: true,
                                  role: 'client',
                                  defaultParentId: userAcc.id,
                                })
                              }
                              className="min-h-[34px] px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-navy-50 hover:border-navy-300 text-xs font-semibold text-navy-900 inline-flex items-center gap-1 shrink-0 cursor-pointer"
                            >
                              <Building2 className="w-3.5 h-3.5" aria-hidden="true" />
                              + {t.roleClient}
                            </button>
                          </div>

                          {/* Clients / Typing Centres Under This User */}
                          <div className="p-4 sm:p-5 flex-1">
                            {userClients.length === 0 ? (
                              <p className="text-xs text-slate-400 py-3">
                                {t.noClientsUnderUser}
                              </p>
                            ) : (
                              <ul className="space-y-2.5 ps-3 border-s-2 border-navy-200">
                                {userClients.map((clientAcc) => {
                                  const clientSubs = submissions.filter(
                                    (s) => s.clientAccountId === clientAcc.id
                                  );
                                  return (
                                    <li
                                      key={clientAcc.id}
                                      className="rounded-xl border border-slate-200/90 bg-slate-50/50 p-3"
                                    >
                                      <div className="flex items-center justify-between gap-2">
                                        <div className="min-w-0">
                                          <p className="text-sm font-bold text-slate-900 truncate">
                                            {clientAcc.fullName}
                                          </p>
                                          <p className="text-xs font-mono text-slate-500" dir="ltr">
                                            @{clientAcc.username}
                                          </p>
                                        </div>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setClientFilterId(clientAcc.id);
                                            setActiveTab('submissions');
                                          }}
                                          className="text-xs font-semibold text-navy-700 hover:underline whitespace-nowrap shrink-0 cursor-pointer tabular-nums"
                                        >
                                          {clientSubs.length} {t.thSubmissionsCount}
                                        </button>
                                      </div>

                                      {clientSubs.length > 0 && (
                                        <div className="mt-2 pt-2 border-t border-slate-200/70 space-y-1">
                                          {clientSubs.slice(0, 3).map((sub) => (
                                            <button
                                              key={sub.id}
                                              type="button"
                                              onClick={() => setSelectedSubmissionId(sub.id)}
                                              className="w-full text-start text-xs text-slate-700 hover:text-navy-900 hover:underline flex items-center justify-between gap-2 cursor-pointer"
                                            >
                                              <span className="truncate">
                                                • {sub.clientInfo.companyName}
                                              </span>
                                              <span className="text-[11px] font-mono text-slate-400 shrink-0">
                                                {sub.clientInfo.financialYear}
                                              </span>
                                            </button>
                                          ))}
                                        </div>
                                      )}
                                    </li>
                                  );
                                })}
                              </ul>
                            )}
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </section>
            )}

            {/* TAB 2: ACCOUNTS MANAGEMENT (Users + Clients for Admin; My Clients for User) */}
            {activeTab === 'accounts' && (
              <section className="space-y-6">
                {/* Admin: Staff Users Table */}
                {isAdmin && (
                  <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
                    <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
                      <h2 className="text-base font-bold text-slate-900">
                        {t.statTotalUsers} ({staffUsers.length})
                      </h2>
                    </div>

                    {staffUsers.length === 0 ? (
                      <div className="p-8 text-center text-sm text-slate-500">
                        {t.noUsersYetDesc}
                      </div>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-start border-collapse">
                          <thead>
                            <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                              <th className="py-3 px-5 text-start">{t.thAccountName}</th>
                              <th className="py-3 px-4 text-start">{t.thClientsCount}</th>
                              <th className="py-3 px-4 text-start">{t.thSubmissionsCount}</th>
                              <th className="py-3 px-4 text-start">{t.thStatus}</th>
                              <th className="py-3 px-5 text-end">{t.thActions}</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 text-sm">
                            {staffUsers.map((acc) => (
                              <tr key={acc.id} className="hover:bg-slate-50/60">
                                <td className="py-3.5 px-5">
                                  <p className="font-bold text-slate-900">{acc.fullName}</p>
                                  <p className="text-xs font-mono text-slate-500" dir="ltr">
                                    @{acc.username}
                                    {acc.phone ? ` · ${acc.phone}` : ''}
                                  </p>
                                </td>
                                <td className="py-3.5 px-4 font-semibold text-slate-700 tabular-nums">
                                  {acc.clientCount ?? 0}
                                </td>
                                <td className="py-3.5 px-4 font-semibold text-slate-700 tabular-nums">
                                  {acc.submissionCount ?? 0}
                                </td>
                                <td className="py-3.5 px-4">
                                  <span
                                    className={`text-xs font-semibold ${
                                      acc.active ? 'text-emerald-700' : 'text-amber-700'
                                    }`}
                                  >
                                    {acc.active ? t.statusActive : t.statusSuspended}
                                  </span>
                                </td>
                                <td className="py-3.5 px-5 text-end">
                                  <div className="inline-flex items-center gap-1.5 flex-wrap justify-end">
                                    <button
                                      type="button"
                                      onClick={() => setResetTarget(acc)}
                                      className="min-h-[34px] px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1 cursor-pointer"
                                    >
                                      <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
                                      {t.btnResetPassword}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => void handleToggleActive(acc)}
                                      className="min-h-[34px] px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1 cursor-pointer"
                                    >
                                      {acc.active ? (
                                        <>
                                          <PauseCircle className="w-3.5 h-3.5" aria-hidden="true" />
                                          {t.btnSuspend}
                                        </>
                                      ) : (
                                        <>
                                          <PlayCircle className="w-3.5 h-3.5" aria-hidden="true" />
                                          {t.btnActivate}
                                        </>
                                      )}
                                    </button>
                                    {deleteConfirmId === acc.id ? (
                                      <button
                                        type="button"
                                        onClick={() => void handleConfirmDelete(acc.id)}
                                        className="min-h-[34px] px-2.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold cursor-pointer"
                                      >
                                        {t.btnDelete}?
                                      </button>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() => setDeleteConfirmId(acc.id)}
                                        aria-label={`${t.btnDelete} ${acc.fullName}`}
                                        className="min-h-[34px] min-w-[34px] rounded-lg border border-slate-200 text-slate-400 hover:text-red-600 hover:border-red-200 inline-flex items-center justify-center cursor-pointer"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}

                {/* Clients / Typing Centres Table (Visible to both Admin and Staff User) */}
                <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
                  <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
                    <h2 className="text-base font-bold text-slate-900">
                      {isAdmin ? t.statTotalClients : t.tabMyClients} ({clientAccounts.length})
                    </h2>
                  </div>

                  {clientAccounts.length === 0 ? (
                    <div className="p-10 text-center">
                      <Building2
                        className="w-10 h-10 text-slate-300 mx-auto mb-3"
                        aria-hidden="true"
                      />
                      <p className="text-base font-bold text-slate-900">{t.noClientsYetTitle}</p>
                      <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">
                        {t.noClientsYetDesc}
                      </p>
                      {(!isAdmin || staffUsers.length > 0) && (
                        <button
                          type="button"
                          onClick={() =>
                            setCreateModalState({
                              open: true,
                              role: 'client',
                              defaultParentId: isAdmin ? staffUsers[0]?.id : currentAccount.id,
                            })
                          }
                          className="mt-5 min-h-[44px] px-5 py-2.5 rounded-xl bg-navy-900 hover:bg-navy-800 text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
                        >
                          <Building2 className="w-4 h-4" aria-hidden="true" />
                          {t.btnCreateClient}
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-start border-collapse">
                        <thead>
                          <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                            <th className="py-3 px-5 text-start">{t.thAccountName}</th>
                            {isAdmin && (
                              <th className="py-3 px-4 text-start">{t.thAssignedUnder}</th>
                            )}
                            <th className="py-3 px-4 text-start">{t.thSubmissionsCount}</th>
                            <th className="py-3 px-4 text-start">{t.thStatus}</th>
                            <th className="py-3 px-5 text-end">{t.thActions}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-sm">
                          {clientAccounts.map((acc) => (
                            <tr key={acc.id} className="hover:bg-slate-50/60">
                              <td className="py-3.5 px-5">
                                <p className="font-bold text-slate-900">{acc.fullName}</p>
                                <p className="text-xs font-mono text-slate-500" dir="ltr">
                                  @{acc.username}
                                  {acc.phone ? ` · ${acc.phone}` : ''}
                                </p>
                              </td>
                              {isAdmin && (
                                <td className="py-3.5 px-4 text-slate-700 font-medium">
                                  {acc.parentName || '—'}
                                </td>
                              )}
                              <td className="py-3.5 px-4">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setClientFilterId(acc.id);
                                    setActiveTab('submissions');
                                  }}
                                  className="font-semibold text-navy-800 hover:underline tabular-nums cursor-pointer"
                                >
                                  {acc.submissionCount ?? 0}
                                </button>
                              </td>
                              <td className="py-3.5 px-4">
                                <span
                                  className={`text-xs font-semibold ${
                                    acc.active ? 'text-emerald-700' : 'text-amber-700'
                                  }`}
                                >
                                  {acc.active ? t.statusActive : t.statusSuspended}
                                </span>
                              </td>
                              <td className="py-3.5 px-5 text-end">
                                <div className="inline-flex items-center gap-1.5 flex-wrap justify-end">
                                  <button
                                    type="button"
                                    onClick={() => setResetTarget(acc)}
                                    className="min-h-[34px] px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1 cursor-pointer"
                                  >
                                    <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
                                    {t.btnResetPassword}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => void handleToggleActive(acc)}
                                    className="min-h-[34px] px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1 cursor-pointer"
                                  >
                                    {acc.active ? (
                                      <>
                                        <PauseCircle className="w-3.5 h-3.5" aria-hidden="true" />
                                        {t.btnSuspend}
                                      </>
                                    ) : (
                                      <>
                                        <PlayCircle className="w-3.5 h-3.5" aria-hidden="true" />
                                        {t.btnActivate}
                                      </>
                                    )}
                                  </button>
                                  {deleteConfirmId === acc.id ? (
                                    <button
                                      type="button"
                                      onClick={() => void handleConfirmDelete(acc.id)}
                                      className="min-h-[34px] px-2.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold cursor-pointer"
                                    >
                                      {t.btnDelete}?
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => setDeleteConfirmId(acc.id)}
                                      aria-label={`${t.btnDelete} ${acc.fullName}`}
                                      className="min-h-[34px] min-w-[34px] rounded-lg border border-slate-200 text-slate-400 hover:text-red-600 hover:border-red-200 inline-flex items-center justify-center cursor-pointer"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </section>
            )}

            {/* TAB 3: AUDIT SUBMISSIONS LIST */}
            {activeTab === 'submissions' && (
              <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
                <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="relative flex-1 max-w-md">
                    <Search
                      className="w-4 h-4 text-slate-400 absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder={t.adminSearchPlaceholder}
                      aria-label={t.adminSearchPlaceholder}
                      className="w-full min-h-[42px] ps-10 pe-3.5 py-2 text-sm rounded-xl border border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 focus:border-navy-900"
                    />
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    {clientFilterId !== 'ALL' && (
                      <button
                        type="button"
                        onClick={() => setClientFilterId('ALL')}
                        className="min-h-[42px] px-3 py-2 rounded-xl border border-navy-200 bg-navy-50 text-navy-900 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <span>
                          {clientAccounts.find((c) => c.id === clientFilterId)?.fullName}
                        </span>
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}

                    <select
                      value={yearFilter}
                      onChange={(e) => setYearFilter(e.target.value)}
                      aria-label={t.adminYearFilterLabel}
                      className="min-h-[42px] px-3.5 py-2 text-sm font-medium rounded-xl border border-slate-300 bg-white text-slate-800 focus:border-navy-900 cursor-pointer"
                    >
                      <option value="ALL">{t.allYearsLabel}</option>
                      {yearOptions.map((yr) => (
                        <option key={yr} value={yr}>
                          {yr}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {filteredSubmissions.length === 0 ? (
                  <div className="p-10 text-center">
                    <p className="text-base font-semibold text-slate-900">
                      {t.adminNoMatchesTitle}
                    </p>
                    <p className="text-sm text-slate-500 mt-1">{t.adminNoMatchesSubtitle}</p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-start border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                          <th className="py-3.5 px-5 text-start">{t.adminThCompany}</th>
                          <th className="py-3.5 px-4 text-start">{t.labelClientAccount}</th>
                          {isAdmin && (
                            <th className="py-3.5 px-4 text-start">{t.labelAssignedUser}</th>
                          )}
                          <th className="py-3.5 px-4 text-start">{t.adminThFy}</th>
                          <th className="py-3.5 px-4 text-start">{t.adminThProgress}</th>
                          <th className="py-3.5 px-5 text-end">{t.adminThAction}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-sm">
                        {filteredSubmissions.map((sub) => {
                          const prog = calculateProgress(AUDIT_DOCUMENTS, sub.documents);
                          return (
                            <tr
                              key={sub.id}
                              className="hover:bg-slate-50/80 transition-colors"
                            >
                              <td className="py-4 px-5">
                                <p className="font-bold text-slate-900">
                                  {sub.clientInfo.companyName}
                                </p>
                                <p className="text-xs text-slate-500 mt-0.5 flex items-center gap-2">
                                  <span className="font-mono" dir="ltr">
                                    {sub.referenceId}
                                  </span>
                                  <span>·</span>
                                  <span className="font-mono" dir="ltr">
                                    CR {sub.clientInfo.crNumber}
                                  </span>
                                </p>
                              </td>
                              <td className="py-4 px-4 text-slate-700 font-medium">
                                {sub.clientAccountName || '—'}
                              </td>
                              {isAdmin && (
                                <td className="py-4 px-4 text-slate-600">
                                  {sub.assignedUserName || '—'}
                                </td>
                              )}
                              <td className="py-4 px-4 font-semibold text-navy-900 whitespace-nowrap">
                                {sub.clientInfo.financialYear}
                              </td>
                              <td className="py-4 px-4 whitespace-nowrap tabular-nums">
                                <span className="text-xs font-semibold text-slate-700">
                                  {t.adminItemsCount(
                                    prog.completedCoreCount,
                                    prog.totalCoreCount
                                  )}{' '}
                                  ({prog.percentage}%)
                                </span>
                              </td>
                              <td className="py-4 px-5 text-end">
                                <button
                                  type="button"
                                  onClick={() => setSelectedSubmissionId(sub.id)}
                                  className="min-h-[38px] px-4 py-1.5 rounded-xl bg-navy-900 hover:bg-navy-800 text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
                                >
                                  {t.adminBtnInspect}
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            )}
          </>
        )}
      </main>

      <CreateAccountModal
        isOpen={createModalState.open}
        targetRole={createModalState.role}
        actorRole={currentAccount.role}
        availableUsers={staffUsers}
        defaultParentId={createModalState.defaultParentId}
        onClose={() => setCreateModalState((prev) => ({ ...prev, open: false }))}
        onSubmit={handleCreateAccountSubmit}
      />

      <ResetPasswordModal
        account={resetTarget}
        onClose={() => setResetTarget(null)}
        onConfirm={handleResetPasswordConfirm}
      />
    </div>
  );
};
