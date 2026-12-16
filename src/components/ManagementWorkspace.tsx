import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Edit3,
  Eye,
  FileText,
  KeyRound,
  LogOut,
  MessageCircle,
  PauseCircle,
  PlayCircle,
  Search,
  ShieldAlert,
  Trash2,
  UserCog,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  AUDIT_DOCUMENTS,
  DOCUMENT_SECTIONS,
  FINANCIAL_YEARS,
} from '../data/auditDocuments';
import { useLanguage } from '../i18n/LanguageContext';
import { getDocumentText, getSectionText } from '../i18n/translations';
import type {
  AuditorReviewStatus,
  AuditSubmission,
  PortalAccount,
  UploadedFileItem,
} from '../types/audit';
import type { ApiBulkResetItem } from '../utils/api';
import {
  calculateProgress,
  formatFileSize,
  formatSubmissionDate,
  getSubmissionReviewCounts,
} from '../utils/auditLogic';
import { AlShaheenLogo } from './AlShaheenLogo';
import { LanguageSwitcher } from './LanguageSwitcher';
import {
  BulkResetPasswordsModal,
  ChangeOwnPasswordModal,
  CreateAccountModal,
  CredentialsHandoverModal,
  DeleteAccountModal,
  EditAccountModal,
  EditAdminProfileModal,
  ResetPasswordModal,
  copyText,
  type CredentialHandoverData,
} from './AccountModals';

type WorkspaceTab = 'hierarchy' | 'clients' | 'submissions';

interface ManagementWorkspaceProps {
  currentUser: PortalAccount;
  accounts: PortalAccount[];
  submissions: AuditSubmission[];
  signingOut: boolean;
  onCreateAccount: (input: {
    fullName: string;
    username: string;
    password: string;
    role: 'user' | 'client';
    parentId?: string;
    phone?: string;
    crNumber?: string;
  }) => Promise<PortalAccount>;
  onUpdateAccount: (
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
  ) => Promise<PortalAccount>;
  onDeleteAccount: (id: string) => Promise<void>;
  onChangeOwnPassword: (currentPassword: string, newPassword: string) => Promise<void>;
  onUpdateOwnProfile: (input: {
    currentPassword: string;
    fullName: string;
    username: string;
    phone: string;
  }) => Promise<void>;
  onBulkResetPasswords: (currentPassword: string) => Promise<ApiBulkResetItem[]>;
  onUpdateDocumentReview: (
    submissionId: string,
    docId: string,
    status: AuditorReviewStatus,
    note?: string
  ) => Promise<void>;
  onPreviewFile: (docTitle: string, file: UploadedFileItem) => void;
  onSignOut: () => void;
}

export const ManagementWorkspace: React.FC<ManagementWorkspaceProps> = ({
  currentUser,
  accounts,
  submissions,
  signingOut,
  onCreateAccount,
  onUpdateAccount,
  onDeleteAccount,
  onChangeOwnPassword,
  onUpdateOwnProfile,
  onBulkResetPasswords,
  onUpdateDocumentReview,
  onPreviewFile,
  onSignOut,
}) => {
  const { lang, isRtl, t } = useLanguage();
  const isAdmin = currentUser.role === 'admin';

  const [activeTab, setActiveTab] = useState<WorkspaceTab>(isAdmin ? 'hierarchy' : 'clients');
  const [accountSearch, setAccountSearch] = useState('');
  const [parentFilter, setParentFilter] = useState<string>('ALL');

  // Submission review state
  const [selectedSubmissionId, setSelectedSubmissionId] = useState<string | null>(null);
  const [submissionSearch, setSubmissionSearch] = useState('');
  const [yearFilter, setYearFilter] = useState('ALL');
  const [reuploadDraftNotes, setReuploadDraftNotes] = useState<Record<string, string>>({});

  // Modal state
  const [createModal, setCreateModal] = useState<{
    open: boolean;
    role: 'user' | 'client';
    defaultParentId?: string;
  }>({ open: false, role: isAdmin ? 'user' : 'client' });
  const [editTarget, setEditTarget] = useState<PortalAccount | null>(null);
  const [resetTarget, setResetTarget] = useState<PortalAccount | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<PortalAccount | null>(null);
  const [handoverData, setHandoverData] = useState<CredentialHandoverData | null>(null);
  const [changePassOpen, setChangePassOpen] = useState(false);
  const [adminProfileOpen, setAdminProfileOpen] = useState(false);
  const [bulkResetOpen, setBulkResetOpen] = useState(false);
  const [copiedUserId, setCopiedUserId] = useState<string | null>(null);

  const staffUsers = useMemo(
    () => accounts.filter((a) => a.role === 'user'),
    [accounts]
  );

  const allClients = useMemo(
    () => accounts.filter((a) => a.role === 'client'),
    [accounts]
  );

  const clientsByParent = useMemo(() => {
    const map = new Map<string, PortalAccount[]>();
    for (const client of allClients) {
      const key = client.parentId ?? currentUser.id;
      const list = map.get(key) ?? [];
      list.push(client);
      map.set(key, list);
    }
    return map;
  }, [allClients, currentUser.id]);

  const directAdminClients = useMemo(
    () =>
      isAdmin
        ? allClients.filter((c) => !c.parentId || c.parentId === currentUser.id)
        : [],
    [isAdmin, allClients, currentUser.id]
  );

  const filteredClients = useMemo(() => {
    const q = accountSearch.trim().toLowerCase();
    return allClients.filter((client) => {
      if (isAdmin && parentFilter !== 'ALL') {
        if (parentFilter === 'DIRECT') {
          if (client.parentId && client.parentId !== currentUser.id) return false;
        } else if (client.parentId !== parentFilter) {
          return false;
        }
      }
      if (!q) return true;
      return (
        client.fullName.toLowerCase().includes(q) ||
        client.username.toLowerCase().includes(q) ||
        (client.crNumber ?? '').toLowerCase().includes(q) ||
        (client.parentName ?? '').toLowerCase().includes(q)
      );
    });
  }, [allClients, accountSearch, parentFilter, isAdmin, currentUser.id]);

  const filteredStaffUsers = useMemo(() => {
    const q = accountSearch.trim().toLowerCase();
    if (!q) return staffUsers;
    return staffUsers.filter((u) => {
      if (
        u.fullName.toLowerCase().includes(q) ||
        u.username.toLowerCase().includes(q) ||
        (u.phone ?? '').toLowerCase().includes(q)
      ) {
        return true;
      }
      const children = clientsByParent.get(u.id) ?? [];
      return children.some(
        (c) =>
          c.fullName.toLowerCase().includes(q) ||
          c.username.toLowerCase().includes(q)
      );
    });
  }, [staffUsers, accountSearch, clientsByParent]);

  const selectedSubmission = useMemo(
    () => submissions.find((s) => s.id === selectedSubmissionId) ?? null,
    [submissions, selectedSubmissionId]
  );

  const filteredSubmissions = useMemo(() => {
    const q = submissionSearch.trim().toLowerCase();
    return submissions.filter((sub) => {
      if (yearFilter !== 'ALL' && sub.clientInfo.financialYear !== yearFilter) {
        return false;
      }
      if (!q) return true;
      return (
        sub.clientInfo.companyName.toLowerCase().includes(q) ||
        sub.clientInfo.crNumber.toLowerCase().includes(q) ||
        sub.referenceId.toLowerCase().includes(q) ||
        sub.clientInfo.contactPerson.toLowerCase().includes(q) ||
        (sub.clientAccountName ?? '').toLowerCase().includes(q) ||
        (sub.assignedUserName ?? '').toLowerCase().includes(q)
      );
    });
  }, [submissions, submissionSearch, yearFilter]);

  const handleCopyUsername = async (account: PortalAccount) => {
    await copyText(account.username);
    setCopiedUserId(account.id);
    setTimeout(() => {
      setCopiedUserId((prev) => (prev === account.id ? null : prev));
    }, 1800);
  };

  const handleCreateSubmit = async (input: {
    fullName: string;
    username: string;
    password: string;
    role: 'user' | 'client';
    parentId?: string;
    phone?: string;
    crNumber?: string;
  }) => {
    const created = await onCreateAccount(input);
    setCreateModal((prev) => ({ ...prev, open: false }));
    setHandoverData({
      fullName: created.fullName,
      username: created.username,
      password: input.password,
      role: created.role,
      phone: created.phone,
      parentName: created.parentName,
    });
  };

  const handleEditSubmit = async (
    account: PortalAccount,
    patch: {
      fullName: string;
      username?: string;
      password?: string;
      phone?: string;
      crNumber?: string;
      parentId?: string | null;
    }
  ) => {
    const updated = await onUpdateAccount(account.id, patch);
    setEditTarget(null);
    if (patch.password) {
      setHandoverData({
        fullName: updated.fullName,
        username: updated.username,
        password: patch.password,
        role: updated.role,
        phone: updated.phone,
        parentName: updated.parentName,
      });
    }
  };

  const handleResetSubmit = async (account: PortalAccount, newPassword: string) => {
    const updated = await onUpdateAccount(account.id, { password: newPassword });
    setResetTarget(null);
    setHandoverData({
      fullName: updated.fullName,
      username: updated.username,
      password: newPassword,
      role: updated.role,
      phone: updated.phone,
      parentName: updated.parentName,
    });
  };

  const formatLastLogin = (acc: PortalAccount) => {
    if (!acc.lastLoginAt) return t.mgmtNeverSignedIn;
    return formatSubmissionDate(acc.lastLoginAt, lang);
  };

  return (
    <div className="min-h-screen bg-[#F5F7FA] flex flex-col">
      {/* Top Bar */}
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 min-h-[76px] py-2.5 flex items-center justify-between gap-4">
          <div className="min-w-0 shrink">
            <AlShaheenLogo variant="header" />
          </div>

          <div className="hidden lg:flex items-center gap-2 text-sm text-slate-500 whitespace-nowrap shrink-0">
            <span className="font-semibold text-navy-900">
              {isAdmin ? t.mgmtAdminWorkspace : t.mgmtUserWorkspace}
            </span>
            <span aria-hidden="true">/</span>
            <span className="text-slate-700 font-medium">{currentUser.fullName}</span>
            <span dir="ltr" className="font-mono text-xs text-slate-400">
              @{currentUser.username}
            </span>
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            <div className="hidden sm:flex">
              <LanguageSwitcher />
            </div>
            <button
              type="button"
              disabled={signingOut}
              onClick={onSignOut}
              className="min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-60 text-slate-800 text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{signingOut ? t.mgmtBtnSigningOut : t.mgmtBtnSignOut}</span>
            </button>
          </div>
        </div>

        {/* Mobile sub-row */}
        <div className="sm:hidden border-t border-slate-100 bg-slate-50/70 px-4 py-2 flex items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-slate-700 truncate">
            {currentUser.fullName} (@{currentUser.username})
          </span>
          <LanguageSwitcher />
        </div>
      </header>

      <main className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-7 sm:py-9 flex-1 space-y-6">
        {/* Workspace Header + Primary Actions */}
        {!selectedSubmission && (
          <>
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-navy-700">
                  {isAdmin ? t.roleAdmin : t.roleUser} · {currentUser.fullName} (
                  <span dir="ltr" className="font-mono">
                    @{currentUser.username}
                  </span>
                  )
                </p>
                <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight mt-1">
                  {isAdmin ? t.mgmtAdminWorkspace : t.mgmtUserWorkspace}
                </h1>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => setCreateModal({ open: true, role: 'user' })}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-navy-900 hover:bg-navy-800 text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <UserPlus className="w-4 h-4" />
                    {t.mgmtBtnAddUser}
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setCreateModal({ open: true, role: 'client' })}
                  className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer ${
                    isAdmin
                      ? 'border border-navy-900 bg-white hover:bg-navy-50 text-navy-900'
                      : 'bg-navy-900 hover:bg-navy-800 text-white'
                  }`}
                >
                  <Building2 className="w-4 h-4" />
                  {t.mgmtBtnAddClient}
                </button>

                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => setAdminProfileOpen(true)}
                    className="min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                  >
                    <UserCog className="w-4 h-4" />
                    {t.mgmtBtnAdminProfile}
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setChangePassOpen(true)}
                  className="min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <KeyRound className="w-4 h-4" />
                  {t.mgmtBtnChangePassword}
                </button>

                {isAdmin && accounts.some((a) => a.role !== 'admin') && (
                  <button
                    type="button"
                    onClick={() => setBulkResetOpen(true)}
                    className="min-h-[44px] px-3.5 py-2 rounded-xl border border-amber-300 bg-amber-50/70 hover:bg-amber-100/70 text-amber-900 text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                  >
                    <ShieldAlert className="w-4 h-4" />
                    {t.mgmtBtnBulkReset}
                  </button>
                )}
              </div>
            </div>

            {/* KPI Strip — Single-elevation divided grid */}
            <div className="bg-white border border-slate-200 rounded-2xl grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
              {isAdmin ? (
                <>
                  <div className="p-5">
                    <p className="text-xs font-medium text-slate-500">{t.mgmtStatUsers}</p>
                    <p className="text-2xl font-bold font-mono tabular-nums text-navy-900 mt-1">
                      {staffUsers.length}
                    </p>
                  </div>
                  <div className="p-5">
                    <p className="text-xs font-medium text-slate-500">{t.mgmtStatClients}</p>
                    <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
                      {allClients.length}
                    </p>
                  </div>
                  <div className="p-5">
                    <p className="text-xs font-medium text-slate-500">{t.mgmtStatActiveAccounts}</p>
                    <p className="text-2xl font-bold font-mono tabular-nums text-emerald-700 mt-1">
                      {accounts.filter((a) => a.role !== 'admin' && a.active).length}
                    </p>
                  </div>
                  <div className="p-5">
                    <p className="text-xs font-medium text-slate-500">{t.mgmtStatSubmissions}</p>
                    <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
                      {submissions.length}
                    </p>
                  </div>
                </>
              ) : (
                <>
                  <div className="p-5">
                    <p className="text-xs font-medium text-slate-500">{t.mgmtTabMyClients}</p>
                    <p className="text-2xl font-bold font-mono tabular-nums text-navy-900 mt-1">
                      {allClients.length}
                    </p>
                  </div>
                  <div className="p-5">
                    <p className="text-xs font-medium text-slate-500">{t.mgmtStatActiveAccounts}</p>
                    <p className="text-2xl font-bold font-mono tabular-nums text-emerald-700 mt-1">
                      {allClients.filter((c) => c.active).length}
                    </p>
                  </div>
                  <div className="p-5">
                    <p className="text-xs font-medium text-slate-500">{t.mgmtStatSubmissions}</p>
                    <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
                      {submissions.length}
                    </p>
                  </div>
                  <div className="p-5">
                    <p className="text-xs font-medium text-slate-500">{t.adminStatVerified}</p>
                    <p className="text-2xl font-bold font-mono tabular-nums text-emerald-700 mt-1">
                      {submissions.reduce(
                        (sum, s) => sum + getSubmissionReviewCounts(s).verified,
                        0
                      )}
                    </p>
                  </div>
                </>
              )}
            </div>

            {/* Interactive Workspace Tab Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
              <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-xl">
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => setActiveTab('hierarchy')}
                    className={`min-h-[40px] px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                      activeTab === 'hierarchy'
                        ? 'bg-white text-navy-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {t.mgmtTabHierarchy} ({staffUsers.length})
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setActiveTab('clients')}
                  className={`min-h-[40px] px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                    activeTab === 'clients'
                      ? 'bg-white text-navy-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {isAdmin ? t.mgmtTabClients : t.mgmtTabMyClients} ({allClients.length})
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('submissions')}
                  className={`min-h-[40px] px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                    activeTab === 'submissions'
                      ? 'bg-white text-navy-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {t.mgmtTabSubmissions} ({submissions.length})
                </button>
              </div>
            </div>
          </>
        )}

        {/* ================= TAB 1: ADMIN HIERARCHY & STAFF USERS ================= */}
        {!selectedSubmission && isAdmin && activeTab === 'hierarchy' && (
          <div className="space-y-5">
            <div className="relative max-w-md">
              <Search
                className="w-4 h-4 text-slate-400 absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={accountSearch}
                onChange={(e) => setAccountSearch(e.target.value)}
                placeholder={t.mgmtSearchAccounts}
                aria-label={t.mgmtSearchAccounts}
                className="w-full min-h-[44px] ps-10 pe-3.5 py-2 text-sm rounded-xl border border-slate-300 focus:border-navy-900 bg-white text-slate-900"
              />
            </div>

            {filteredStaffUsers.length === 0 && directAdminClients.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center">
                <Users className="w-10 h-10 text-slate-300 mx-auto mb-3" />
                <h2 className="text-base font-bold text-slate-900">{t.mgmtNoUsersTitle}</h2>
                <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">
                  {t.mgmtNoUsersSubtitle}
                </p>
                <button
                  type="button"
                  onClick={() => setCreateModal({ open: true, role: 'user' })}
                  className="mt-5 min-h-[44px] px-5 py-2.5 rounded-xl bg-navy-900 hover:bg-navy-800 text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
                >
                  <UserPlus className="w-4 h-4" />
                  {t.mgmtBtnAddUser}
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                {filteredStaffUsers.map((staff) => {
                  const assignedClients = clientsByParent.get(staff.id) ?? [];
                  return (
                    <section
                      key={staff.id}
                      className="bg-white border border-slate-200 rounded-2xl overflow-hidden"
                    >
                      {/* Staff User Header Row */}
                      <div className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-100">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500">
                            <span className="font-semibold text-navy-700">{t.roleUser}</span>
                            <span aria-hidden="true">·</span>
                            <button
                              type="button"
                              onClick={() => handleCopyUsername(staff)}
                              title={t.mgmtCopyUsername}
                              className="font-mono font-semibold text-slate-800 hover:text-navy-900 inline-flex items-center gap-1 cursor-pointer"
                            >
                              <span dir="ltr">@{staff.username}</span>
                              {copiedUserId === staff.id ? (
                                <Check className="w-3.5 h-3.5 text-emerald-600" />
                              ) : (
                                <Copy className="w-3 h-3 text-slate-400" />
                              )}
                            </button>
                            <span aria-hidden="true">·</span>
                            <span
                              className={
                                staff.active
                                  ? 'text-emerald-700 font-semibold'
                                  : 'text-red-700 font-semibold'
                              }
                            >
                              {staff.active ? t.mgmtStatusActive : t.mgmtStatusSuspended}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="tabular-nums">
                              {t.mgmtClientsCount(assignedClients.length)}
                            </span>
                          </div>

                          <h2 className="text-lg font-bold text-slate-900 mt-1">
                            {staff.fullName}
                          </h2>

                          <p className="text-xs text-slate-500 mt-1 tabular-nums">
                            {staff.phone && (
                              <>
                                <span dir="ltr" className="font-mono">
                                  {staff.phone}
                                </span>
                                {' · '}
                              </>
                            )}
                            {t.mgmtLastSignIn}: {formatLastLogin(staff)}
                            {(staff.loginCount ?? 0) > 0 && (
                              <> · {t.mgmtSignInsCount(staff.loginCount ?? 0)}</>
                            )}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              setCreateModal({
                                open: true,
                                role: 'client',
                                defaultParentId: staff.id,
                              })
                            }
                            className="min-h-[38px] px-3 py-1.5 rounded-lg bg-navy-50 hover:bg-navy-100 text-navy-900 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                          >
                            <UserPlus className="w-3.5 h-3.5" />
                            {t.mgmtBtnAddClient}
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditTarget(staff)}
                            className="min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            {t.mgmtBtnEdit}
                          </button>
                          <button
                            type="button"
                            onClick={() => setResetTarget(staff)}
                            className="min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                          >
                            <KeyRound className="w-3.5 h-3.5" />
                            {t.mgmtBtnResetPass}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void onUpdateAccount(staff.id, { active: !staff.active })
                            }
                            className="min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                          >
                            {staff.active ? (
                              <>
                                <PauseCircle className="w-3.5 h-3.5 text-amber-600" />
                                {t.mgmtBtnSuspend}
                              </>
                            ) : (
                              <>
                                <PlayCircle className="w-3.5 h-3.5 text-emerald-600" />
                                {t.mgmtBtnActivate}
                              </>
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(staff)}
                            aria-label={`${t.mgmtBtnDelete} ${staff.fullName}`}
                            className="min-h-[38px] px-2.5 py-1.5 rounded-lg border border-red-200 bg-white hover:bg-red-50 text-red-700 text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            {t.mgmtBtnDelete}
                          </button>
                        </div>
                      </div>

                      {/* Nested Clients under this Staff User */}
                      {assignedClients.length > 0 ? (
                        <div className="divide-y divide-slate-100 bg-slate-50/40">
                          {assignedClients.map((client) => (
                            <div
                              key={client.id}
                              className="px-5 py-3.5 ps-8 sm:ps-10 flex flex-col md:flex-row md:items-center justify-between gap-3 hover:bg-slate-50 transition-colors"
                            >
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm">
                                  <span className="font-semibold text-slate-900">
                                    {client.fullName}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => handleCopyUsername(client)}
                                    className="font-mono text-xs text-navy-700 hover:text-navy-900 inline-flex items-center gap-1 cursor-pointer"
                                  >
                                    <span dir="ltr">@{client.username}</span>
                                    {copiedUserId === client.id ? (
                                      <Check className="w-3 h-3 text-emerald-600" />
                                    ) : (
                                      <Copy className="w-3 h-3 text-slate-400" />
                                    )}
                                  </button>
                                  <span
                                    className={`text-xs font-semibold ${
                                      client.active ? 'text-emerald-700' : 'text-red-700'
                                    }`}
                                  >
                                    · {client.active ? t.mgmtStatusActive : t.mgmtStatusSuspended}
                                  </span>
                                </div>
                                <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                                  {client.crNumber && (
                                    <>
                                      <span dir="ltr">CR #{client.crNumber}</span> ·{' '}
                                    </>
                                  )}
                                  {client.phone && (
                                    <>
                                      <span dir="ltr" className="font-mono">
                                        {client.phone}
                                      </span>{' '}
                                      ·{' '}
                                    </>
                                  )}
                                  {t.mgmtLastSignIn}: {formatLastLogin(client)}
                                </p>
                              </div>

                              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => setEditTarget(client)}
                                  className="min-h-[34px] px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-xs font-medium cursor-pointer"
                                >
                                  {t.mgmtBtnEdit}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setResetTarget(client)}
                                  className="min-h-[34px] px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-xs font-medium cursor-pointer"
                                >
                                  {t.mgmtBtnResetPass}
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    void onUpdateAccount(client.id, { active: !client.active })
                                  }
                                  className="min-h-[34px] px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-xs font-medium cursor-pointer"
                                >
                                  {client.active ? t.mgmtBtnSuspend : t.mgmtBtnActivate}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setDeleteTarget(client)}
                                  className="min-h-[34px] px-2.5 py-1 rounded-lg border border-red-200 bg-white hover:bg-red-50 text-red-700 text-xs font-medium cursor-pointer"
                                >
                                  {t.mgmtBtnDelete}
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="px-5 py-3.5 ps-8 sm:ps-10 bg-slate-50/40 text-xs text-slate-500">
                          {t.mgmtNoClientsTitle}
                        </div>
                      )}
                    </section>
                  );
                })}

                {/* Direct Admin Clients (if any) */}
                {directAdminClients.length > 0 && (
                  <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
                    <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
                      <div>
                        <p className="text-xs font-semibold text-navy-700">
                          {t.mgmtDirectAdminLabel}
                        </p>
                        <h2 className="text-base font-bold text-slate-900">
                          {t.mgmtStatDirectClients} ({directAdminClients.length})
                        </h2>
                      </div>
                    </div>
                    <div className="divide-y divide-slate-100">
                      {directAdminClients.map((client) => (
                        <div
                          key={client.id}
                          className="px-5 py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3"
                        >
                          <div>
                            <p className="text-sm font-semibold text-slate-900">
                              {client.fullName}{' '}
                              <span dir="ltr" className="font-mono text-xs text-navy-700">
                                @{client.username}
                              </span>
                            </p>
                            <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                              {client.active ? t.mgmtStatusActive : t.mgmtStatusSuspended} ·{' '}
                              {t.mgmtLastSignIn}: {formatLastLogin(client)}
                            </p>
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setEditTarget(client)}
                              className="min-h-[34px] px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-xs font-medium cursor-pointer"
                            >
                              {t.mgmtBtnEdit}
                            </button>
                            <button
                              type="button"
                              onClick={() => setResetTarget(client)}
                              className="min-h-[34px] px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-xs font-medium cursor-pointer"
                            >
                              {t.mgmtBtnResetPass}
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(client)}
                              className="min-h-[34px] px-2.5 py-1 rounded-lg border border-red-200 bg-white hover:bg-red-50 text-red-700 text-xs font-medium cursor-pointer"
                            >
                              {t.mgmtBtnDelete}
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>
                )}
              </div>
            )}
          </div>
        )}

        {/* ================= TAB 2: CLIENTS DIRECTORY (ADMIN ALL / STAFF MY CLIENTS) ================= */}
        {!selectedSubmission && activeTab === 'clients' && (
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="relative flex-1 max-w-md">
                <Search
                  className="w-4 h-4 text-slate-400 absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={accountSearch}
                  onChange={(e) => setAccountSearch(e.target.value)}
                  placeholder={t.mgmtSearchAccounts}
                  aria-label={t.mgmtSearchAccounts}
                  className="w-full min-h-[42px] ps-10 pe-3.5 py-2 text-sm rounded-xl border border-slate-300 focus:border-navy-900 bg-white text-slate-900"
                />
              </div>

              {isAdmin && (
                <select
                  value={parentFilter}
                  onChange={(e) => setParentFilter(e.target.value)}
                  aria-label={t.mgmtFilterAllUsers}
                  className="min-h-[42px] px-3.5 py-2 text-sm font-medium rounded-xl border border-slate-300 bg-white text-slate-800 focus:border-navy-900 cursor-pointer"
                >
                  <option value="ALL">{t.mgmtFilterAllUsers}</option>
                  <option value="DIRECT">{t.mgmtDirectAdminLabel}</option>
                  {staffUsers.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.fullName} (@{u.username})
                    </option>
                  ))}
                </select>
              )}
            </div>

            {filteredClients.length === 0 ? (
              <div className="p-10 text-center">
                <Building2 className="w-10 h-10 text-slate-300 mx-auto mb-3" />
                <p className="text-base font-bold text-slate-900">{t.mgmtNoClientsTitle}</p>
                <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">
                  {t.mgmtNoClientsSubtitle}
                </p>
                <button
                  type="button"
                  onClick={() => setCreateModal({ open: true, role: 'client' })}
                  className="mt-5 min-h-[44px] px-5 py-2.5 rounded-xl bg-navy-900 hover:bg-navy-800 text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
                >
                  <UserPlus className="w-4 h-4" />
                  {t.mgmtBtnAddClient}
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-start border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                      <th className="py-3.5 px-5 text-start">{t.modalFullNameLabelClient}</th>
                      <th className="py-3.5 px-4 text-start">{t.loginUsernameLabel}</th>
                      {isAdmin && (
                        <th className="py-3.5 px-4 text-start">{t.mgmtAssignedTo}</th>
                      )}
                      <th className="py-3.5 px-4 text-start">{t.mgmtLastSignIn}</th>
                      <th className="py-3.5 px-5 text-end">{t.adminThAction}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {filteredClients.map((client) => (
                      <tr key={client.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-4 px-5">
                          <p className="font-bold text-slate-900">{client.fullName}</p>
                          <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                            <span
                              className={
                                client.active
                                  ? 'text-emerald-700 font-semibold'
                                  : 'text-red-700 font-semibold'
                              }
                            >
                              {client.active ? t.mgmtStatusActive : t.mgmtStatusSuspended}
                            </span>
                            {client.crNumber && (
                              <>
                                {' · '}
                                <span dir="ltr">CR #{client.crNumber}</span>
                              </>
                            )}
                            {client.phone && (
                              <>
                                {' · '}
                                <span dir="ltr" className="font-mono">
                                  {client.phone}
                                </span>
                              </>
                            )}
                          </p>
                        </td>
                        <td className="py-4 px-4 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => handleCopyUsername(client)}
                            className="font-mono text-xs font-semibold text-navy-900 hover:underline inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <span dir="ltr">@{client.username}</span>
                            {copiedUserId === client.id ? (
                              <Check className="w-3.5 h-3.5 text-emerald-600" />
                            ) : (
                              <Copy className="w-3.5 h-3.5 text-slate-400" />
                            )}
                          </button>
                        </td>
                        {isAdmin && (
                          <td className="py-4 px-4 text-xs text-slate-700 whitespace-nowrap">
                            {client.parentId && client.parentId !== currentUser.id
                              ? client.parentName ?? '—'
                              : t.mgmtDirectAdminLabel}
                          </td>
                        )}
                        <td className="py-4 px-4 text-xs text-slate-600 whitespace-nowrap tabular-nums">
                          <div>{formatLastLogin(client)}</div>
                          {(client.loginCount ?? 0) > 0 && (
                            <div className="text-slate-400">
                              {t.mgmtSignInsCount(client.loginCount ?? 0)}
                            </div>
                          )}
                        </td>
                        <td className="py-4 px-5 text-end whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setEditTarget(client)}
                              className="min-h-[34px] px-2.5 py-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer"
                            >
                              {t.mgmtBtnEdit}
                            </button>
                            <button
                              type="button"
                              onClick={() => setResetTarget(client)}
                              className="min-h-[34px] px-2.5 py-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer"
                            >
                              {t.mgmtBtnResetPass}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                void onUpdateAccount(client.id, { active: !client.active })
                              }
                              className="min-h-[34px] px-2.5 py-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer"
                            >
                              {client.active ? t.mgmtBtnSuspend : t.mgmtBtnActivate}
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(client)}
                              className="min-h-[34px] px-2.5 py-1 rounded-lg border border-red-200 bg-white hover:bg-red-50 text-red-700 text-xs font-semibold cursor-pointer"
                            >
                              {t.mgmtBtnDelete}
                            </button>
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

        {/* ================= TAB 3: AUDIT SUBMISSIONS LIST ================= */}
        {!selectedSubmission && activeTab === 'submissions' && (
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="relative flex-1 max-w-md">
                <Search
                  className="w-4 h-4 text-slate-400 absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={submissionSearch}
                  onChange={(e) => setSubmissionSearch(e.target.value)}
                  placeholder={t.adminSearchPlaceholder}
                  aria-label={t.adminSearchPlaceholder}
                  className="w-full min-h-[42px] ps-10 pe-3.5 py-2 text-sm rounded-xl border border-slate-300 focus:border-navy-900 bg-white text-slate-900"
                />
              </div>

              <div className="flex items-center gap-2">
                <label
                  htmlFor="mgmt-year-filter"
                  className="text-xs font-semibold text-slate-600 whitespace-nowrap"
                >
                  {t.adminYearFilterLabel}
                </label>
                <select
                  id="mgmt-year-filter"
                  value={yearFilter}
                  onChange={(e) => setYearFilter(e.target.value)}
                  className="min-h-[42px] px-3.5 py-2 text-sm font-medium rounded-xl border border-slate-300 bg-white text-slate-800 focus:border-navy-900 cursor-pointer"
                >
                  <option value="ALL">{t.adminAllYears}</option>
                  {Array.from(
                    new Set([
                      ...submissions
                        .map((sub) => sub.clientInfo.financialYear.trim())
                        .filter(Boolean),
                      ...FINANCIAL_YEARS,
                    ])
                  ).map((yr) => (
                    <option key={yr} value={yr}>
                      {yr}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {filteredSubmissions.length === 0 ? (
              <div className="p-10 text-center">
                <p className="text-base font-semibold text-slate-900">{t.adminNoMatchesTitle}</p>
                <p className="text-sm text-slate-500 mt-1">{t.adminNoMatchesSubtitle}</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-start border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                      <th className="py-3.5 px-5 text-start">{t.adminThCompany}</th>
                      <th className="py-3.5 px-4 text-start">{t.adminThCr}</th>
                      <th className="py-3.5 px-4 text-start">{t.adminThFy}</th>
                      <th className="py-3.5 px-4 text-start">{t.adminThProgress}</th>
                      <th className="py-3.5 px-4 text-start">{t.adminThReview}</th>
                      <th className="py-3.5 px-4 text-start">{t.adminThSubmitted}</th>
                      <th className="py-3.5 px-5 text-end">{t.adminThAction}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {filteredSubmissions.map((sub) => {
                      const progress = calculateProgress(AUDIT_DOCUMENTS, sub.documents);
                      const review = getSubmissionReviewCounts(sub);
                      return (
                        <tr key={sub.id} className="hover:bg-slate-50/90 transition-colors">
                          <td className="py-4 px-5">
                            <button
                              type="button"
                              onClick={() => setSelectedSubmissionId(sub.id)}
                              className="text-start group cursor-pointer"
                            >
                              <p className="font-bold text-slate-900 group-hover:text-navy-700 transition-colors">
                                {sub.clientInfo.companyName}
                              </p>
                              <p className="text-xs text-slate-500 mt-0.5">
                                <span dir="ltr" className="font-mono text-slate-700">
                                  {sub.referenceId}
                                </span>
                                {sub.clientAccountName && <> · {sub.clientAccountName}</>}
                                {isAdmin && sub.assignedUserName && (
                                  <> · {sub.assignedUserName}</>
                                )}
                              </p>
                            </button>
                          </td>
                          <td className="py-4 px-4 font-mono tabular-nums text-slate-800 whitespace-nowrap">
                            {sub.clientInfo.crNumber}
                          </td>
                          <td className="py-4 px-4 font-medium text-slate-800 whitespace-nowrap">
                            {sub.clientInfo.financialYear}
                          </td>
                          <td className="py-4 px-4 min-w-[160px]">
                            <div className="flex items-center justify-between text-xs mb-1 tabular-nums">
                              <span className="font-semibold text-slate-800">
                                {t.adminItemsCount(
                                  progress.completedCoreCount,
                                  progress.totalCoreCount
                                )}
                              </span>
                              <span className="font-mono text-slate-600">
                                {progress.percentage}%
                              </span>
                            </div>
                            <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
                              <div
                                className={`h-full rounded-full ${
                                  isRtl ? 'origin-right' : 'origin-left'
                                } ${
                                  progress.percentage === 100 ? 'bg-emerald-600' : 'bg-navy-900'
                                }`}
                                style={{ transform: `scaleX(${progress.percentage / 100})` }}
                              />
                            </div>
                          </td>
                          <td className="py-4 px-4 whitespace-nowrap text-xs">
                            <div className="flex items-center gap-2.5 text-slate-600 tabular-nums">
                              <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                {review.verified}
                              </span>
                              {review.reuploadRequested > 0 && (
                                <span className="inline-flex items-center gap-1 text-amber-700 font-semibold">
                                  <AlertTriangle className="w-3.5 h-3.5" />
                                  {review.reuploadRequested}
                                </span>
                              )}
                              {review.pending > 0 && (
                                <span className="inline-flex items-center gap-1 text-slate-500">
                                  <Clock className="w-3.5 h-3.5" />
                                  {review.pending}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-4 px-4 text-xs text-slate-600 whitespace-nowrap tabular-nums">
                            {formatSubmissionDate(sub.submittedAt, lang)}
                          </td>
                          <td className="py-4 px-5 text-end whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => setSelectedSubmissionId(sub.id)}
                              className="min-h-[38px] px-3.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-navy-900 hover:text-white hover:border-navy-900 text-slate-800 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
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
          </div>
        )}

        {/* ================= SUBMISSION INSPECTION DETAIL VIEW ================= */}
        {selectedSubmission && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <button
                type="button"
                onClick={() => setSelectedSubmissionId(null)}
                className="self-start min-h-[42px] px-3.5 py-2 rounded-xl text-sm font-semibold text-navy-900 hover:bg-white border border-transparent hover:border-slate-200 inline-flex items-center gap-2 transition-colors cursor-pointer"
              >
                {isRtl ? <ArrowRight className="w-4 h-4" /> : <ArrowLeft className="w-4 h-4" />}
                {t.adminBackAll}
              </button>

              {selectedSubmission.clientInfo.mobileNumber.replace(/\D/g, '').length >= 8 && (
                <a
                  href={`https://wa.me/${selectedSubmission.clientInfo.mobileNumber.replace(
                    /\D/g,
                    ''
                  )}?text=${encodeURIComponent(
                    lang === 'ar'
                      ? `مرحباً ${selectedSubmission.clientInfo.contactPerson}، بخصوص ملف التدقيق (${selectedSubmission.referenceId}) لشركة ${selectedSubmission.clientInfo.companyName}:`
                      : `Hello ${selectedSubmission.clientInfo.contactPerson}, regarding your Al Shaheen Audit submission (${selectedSubmission.referenceId}) for ${selectedSubmission.clientInfo.companyName}:`
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[44px] px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap transition-colors"
                >
                  <MessageCircle className="w-4 h-4" />
                  {t.adminMsgClient}
                </a>
              )}
            </div>

            {(() => {
              const progress = calculateProgress(AUDIT_DOCUMENTS, selectedSubmission.documents);
              const counts = getSubmissionReviewCounts(selectedSubmission);
              return (
                <section className="bg-white border border-slate-200 rounded-2xl p-6">
                  <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-5 pb-5 border-b border-slate-100">
                    <div>
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500 font-medium">
                        <span dir="ltr" className="font-mono font-semibold text-navy-900">
                          {selectedSubmission.referenceId}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span dir="ltr">CR #{selectedSubmission.clientInfo.crNumber}</span>
                        <span aria-hidden="true">·</span>
                        <span>{selectedSubmission.clientInfo.financialYear}</span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {t.adminSubmittedPrefix}{' '}
                          {formatSubmissionDate(selectedSubmission.submittedAt, lang)}
                        </span>
                      </div>
                      <h1 className="text-2xl font-bold text-slate-900 mt-1.5">
                        {selectedSubmission.clientInfo.companyName}
                      </h1>
                      <p className="text-sm text-slate-600 mt-1">
                        {t.adminContactPrefix}{' '}
                        <strong className="text-slate-900">
                          {selectedSubmission.clientInfo.contactPerson}
                        </strong>
                        {selectedSubmission.clientInfo.mobileNumber && (
                          <>
                            {' · '}
                            <span dir="ltr" className="font-mono tabular-nums inline-block">
                              {selectedSubmission.clientInfo.mobileNumber}
                            </span>
                          </>
                        )}
                      </p>
                      {(selectedSubmission.clientAccountName ||
                        selectedSubmission.assignedUserName) && (
                        <p className="text-xs text-slate-500 mt-1">
                          {selectedSubmission.clientAccountName && (
                            <>
                              {t.clientSubmittedByLabel}:{' '}
                              <strong className="text-slate-700">
                                {selectedSubmission.clientAccountName}
                              </strong>
                            </>
                          )}
                          {selectedSubmission.assignedUserName && (
                            <>
                              {' · '}
                              {t.clientAssignedToLabel}:{' '}
                              <strong className="text-slate-700">
                                {selectedSubmission.assignedUserName}
                              </strong>
                            </>
                          )}
                        </p>
                      )}
                    </div>

                    <div className="grid grid-cols-3 gap-6 text-start lg:text-end">
                      <div>
                        <p className="text-xs text-slate-500">{t.adminKpiCompletion}</p>
                        <p className="text-xl font-bold font-mono tabular-nums text-navy-900 mt-0.5">
                          {progress.percentage}%
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-slate-500">{t.adminKpiVerified}</p>
                        <p className="text-xl font-bold font-mono tabular-nums text-emerald-700 mt-0.5">
                          {counts.verified}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-slate-500">{t.adminKpiReupload}</p>
                        <p className="text-xl font-bold font-mono tabular-nums text-amber-700 mt-0.5">
                          {counts.reuploadRequested}
                        </p>
                      </div>
                    </div>
                  </div>

                  {selectedSubmission.notes.trim() && (
                    <div className="pt-4">
                      <p className="text-xs font-semibold text-slate-500 mb-1">
                        {t.adminClientRemarks}
                      </p>
                      <p className="text-sm text-slate-800">{selectedSubmission.notes}</p>
                    </div>
                  )}
                </section>
              );
            })()}

            <div className="space-y-6">
              {DOCUMENT_SECTIONS.map((section) => {
                const secDocs = AUDIT_DOCUMENTS.filter((d) => d.section === section.id);
                const secText = getSectionText(lang, section.id);
                return (
                  <section
                    key={section.id}
                    className="bg-white border border-slate-200 rounded-2xl overflow-hidden"
                  >
                    <div className="px-5 sm:px-6 py-4 bg-slate-50/80 border-b border-slate-200">
                      <p className="text-xs font-semibold text-navy-700">{secText.code}</p>
                      <h2 className="text-base sm:text-lg font-bold text-slate-900 mt-0.5">
                        {secText.title}
                      </h2>
                    </div>

                    <div className="divide-y divide-slate-100">
                      {secDocs.map((doc) => {
                        const slot = selectedSubmission.documents[doc.id] ?? {
                          files: [],
                          notApplicable: false,
                          reviewStatus: 'pending' as AuditorReviewStatus,
                        };
                        const docTitle = getDocumentText(lang, doc.id)?.title ?? doc.title;
                        const hasFiles = slot.files.length > 0;
                        const isNA = slot.notApplicable && !hasFiles;
                        const noteKey = `${selectedSubmission.id}:${doc.id}`;
                        const currentNote =
                          reuploadDraftNotes[noteKey] ?? slot.auditorNote ?? '';

                        return (
                          <div
                            key={doc.id}
                            className="px-5 sm:px-6 py-4 flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-mono text-xs text-slate-400 tabular-nums">
                                  {String(doc.number).padStart(2, '0')}
                                </span>
                                <h3 className="text-[15px] font-bold text-slate-900">
                                  {docTitle}
                                </h3>
                                {slot.reviewStatus === 'verified' && (
                                  <span className="text-xs font-bold text-emerald-700">
                                    · {t.adminBtnVerified}
                                  </span>
                                )}
                                {slot.reviewStatus === 'reupload_requested' && (
                                  <span className="text-xs font-bold text-amber-800">
                                    · {t.adminBtnReupload}
                                  </span>
                                )}
                                {isNA && (
                                  <span className="text-xs font-medium text-slate-500">
                                    {t.adminClientMarkedNA}
                                  </span>
                                )}
                              </div>

                              {hasFiles ? (
                                <div className="mt-2.5 flex flex-wrap gap-2">
                                  {slot.files.map((file) => (
                                    <button
                                      key={file.id}
                                      type="button"
                                      onClick={() => onPreviewFile(docTitle, file)}
                                      className="min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-navy-50 hover:border-navy-200 text-xs font-medium text-slate-800 inline-flex items-center gap-2 transition-colors cursor-pointer"
                                    >
                                      <FileText className="w-3.5 h-3.5 text-navy-700 shrink-0" />
                                      <span dir="ltr" className="truncate max-w-[220px]">
                                        {file.name}
                                      </span>
                                      <span className="font-mono text-slate-500 tabular-nums">
                                        {formatFileSize(file.size)}
                                      </span>
                                      <Eye className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                                    </button>
                                  ))}
                                </div>
                              ) : (
                                !isNA && (
                                  <p className="mt-1.5 text-xs text-slate-500">
                                    {t.adminNoFileYet}
                                  </p>
                                )
                              )}

                              {slot.reviewStatus === 'reupload_requested' && (
                                <div className="mt-3 max-w-xl">
                                  <label
                                    htmlFor={`note-${doc.id}`}
                                    className="block text-xs font-medium text-amber-900 mb-1"
                                  >
                                    {t.adminReuploadReasonLabel}
                                  </label>
                                  <input
                                    id={`note-${doc.id}`}
                                    type="text"
                                    value={currentNote}
                                    placeholder={t.adminReuploadPlaceholder}
                                    onChange={(e) =>
                                      setReuploadDraftNotes((prev) => ({
                                        ...prev,
                                        [noteKey]: e.target.value,
                                      }))
                                    }
                                    onBlur={() =>
                                      void onUpdateDocumentReview(
                                        selectedSubmission.id,
                                        doc.id,
                                        'reupload_requested',
                                        currentNote
                                      )
                                    }
                                    className="w-full min-h-[38px] px-3 py-1.5 text-xs rounded-lg border border-amber-300 bg-amber-50/40 text-slate-900"
                                  />
                                </div>
                              )}
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                type="button"
                                onClick={() =>
                                  void onUpdateDocumentReview(
                                    selectedSubmission.id,
                                    doc.id,
                                    slot.reviewStatus === 'verified' ? 'pending' : 'verified'
                                  )
                                }
                                className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 border transition-colors whitespace-nowrap cursor-pointer ${
                                  slot.reviewStatus === 'verified'
                                    ? 'bg-emerald-600 text-white border-emerald-600 hover:bg-emerald-700'
                                    : 'bg-white text-slate-700 border-slate-300 hover:border-emerald-500 hover:text-emerald-800'
                                }`}
                              >
                                <Check className="w-3.5 h-3.5" />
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
                                    currentNote
                                  )
                                }
                                className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 border transition-colors whitespace-nowrap cursor-pointer ${
                                  slot.reviewStatus === 'reupload_requested'
                                    ? 'bg-amber-600 text-white border-amber-600 hover:bg-amber-700'
                                    : 'bg-white text-slate-700 border-slate-300 hover:border-amber-500 hover:text-amber-800'
                                }`}
                              >
                                <AlertTriangle className="w-3.5 h-3.5" />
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
          </div>
        )}
      </main>

      {/* Modals */}
      <CreateAccountModal
        isOpen={createModal.open}
        targetRole={createModal.role}
        isAdmin={isAdmin}
        staffUsers={staffUsers}
        defaultParentId={createModal.defaultParentId}
        onClose={() => setCreateModal((prev) => ({ ...prev, open: false }))}
        onSubmit={handleCreateSubmit}
      />

      <EditAccountModal
        account={editTarget}
        isAdmin={isAdmin}
        staffUsers={staffUsers}
        onClose={() => setEditTarget(null)}
        onSubmit={handleEditSubmit}
      />

      <ResetPasswordModal
        account={resetTarget}
        onClose={() => setResetTarget(null)}
        onSubmit={handleResetSubmit}
      />

      <DeleteAccountModal
        account={deleteTarget}
        childClientCount={
          deleteTarget?.role === 'user'
            ? (clientsByParent.get(deleteTarget.id) ?? []).length
            : 0
        }
        onClose={() => setDeleteTarget(null)}
        onConfirm={async (acc) => {
          await onDeleteAccount(acc.id);
        }}
      />

      <CredentialsHandoverModal
        data={handoverData}
        onClose={() => setHandoverData(null)}
      />

      <ChangeOwnPasswordModal
        isOpen={changePassOpen}
        onClose={() => setChangePassOpen(false)}
        onSubmit={onChangeOwnPassword}
      />

      {isAdmin && (
        <EditAdminProfileModal
          isOpen={adminProfileOpen}
          admin={currentUser}
          onClose={() => setAdminProfileOpen(false)}
          onSubmit={onUpdateOwnProfile}
        />
      )}

      {isAdmin && (
        <BulkResetPasswordsModal
          isOpen={bulkResetOpen}
          onClose={() => setBulkResetOpen(false)}
          onSubmit={onBulkResetPasswords}
        />
      )}
    </div>
  );
};
