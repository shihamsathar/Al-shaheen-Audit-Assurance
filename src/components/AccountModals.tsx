import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Check,
  Copy,
  Download,
  Eye,
  EyeOff,
  KeyRound,
  RefreshCw,
  Share2,
  ShieldAlert,
  Trash2,
  UserCog,
  UserPlus,
  X,
} from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import type { AccountRole, PortalAccount } from '../types/audit';
import type { ApiBulkResetItem } from '../utils/api';

// ---------------------------------------------------------------------------
// Password Generator, Strength Meter & Login Card Helpers
// ---------------------------------------------------------------------------

export function generateReadablePassword(): string {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghjkmnpqrstuvwxyz';
  const digits = '23456789';
  const all = upper + lower + digits;

  const rand = (max: number): number => {
    const arr = new Uint32Array(1);
    window.crypto.getRandomValues(arr);
    return arr[0] % max;
  };

  const chars = [
    upper[rand(upper.length)],
    upper[rand(upper.length)],
    lower[rand(lower.length)],
    lower[rand(lower.length)],
    digits[rand(digits.length)],
    digits[rand(digits.length)],
  ];
  while (chars.length < 12) {
    chars.push(all[rand(all.length)]);
  }
  for (let i = chars.length - 1; i > 0; i--) {
    const j = rand(i + 1);
    const tmp = chars[i];
    chars[i] = chars[j];
    chars[j] = tmp;
  }
  return `${chars.slice(0, 4).join('')}-${chars.slice(4, 8).join('')}-${chars.slice(8, 12).join('')}`;
}

export interface PasswordStrengthInfo {
  score: 0 | 1 | 2 | 3 | 4;
  hasLength: boolean;
  hasAlphaNum: boolean;
  hasMixed: boolean;
  isValid: boolean;
}

export function evaluatePasswordStrength(password: string): PasswordStrengthInfo {
  const hasLength = password.length >= 8;
  const hasLetter = /[A-Za-z]/.test(password);
  const hasDigit = /[0-9]/.test(password);
  const hasAlphaNum = hasLetter && hasDigit;
  const hasMixed =
    (/[A-Z]/.test(password) && /[a-z]/.test(password)) || /[^A-Za-z0-9]/.test(password);
  const isValid = hasLength && hasAlphaNum;

  let score: 0 | 1 | 2 | 3 | 4 = 0;
  if (password.length > 0) score = 1;
  if (hasLength && (hasLetter || hasDigit)) score = 2;
  if (isValid && (password.length >= 10 || hasMixed)) score = 3;
  if (isValid && password.length >= 12 && hasMixed) score = 4;

  return { score, hasLength, hasAlphaNum, hasMixed, isValid };
}

export const PasswordStrengthMeter: React.FC<{ password: string }> = ({ password }) => {
  const { t } = useLanguage();
  if (!password) return null;

  const info = evaluatePasswordStrength(password);
  const label =
    info.score <= 1
      ? t.strengthLabelWeak
      : info.score === 2
      ? t.strengthLabelFair
      : info.score === 3
      ? t.strengthLabelStrong
      : t.strengthLabelVeryStrong;

  const barColor =
    info.score <= 1
      ? 'bg-red-500'
      : info.score === 2
      ? 'bg-amber-500'
      : info.score === 3
      ? 'bg-emerald-500'
      : 'bg-emerald-700';

  const textColor =
    info.score <= 1
      ? 'text-red-700'
      : info.score === 2
      ? 'text-amber-700'
      : 'text-emerald-700';

  return (
    <div className="mt-2 space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <div className="flex items-center gap-1 flex-1 me-3">
          {[1, 2, 3, 4].map((step) => (
            <div
              key={step}
              className={`h-1.5 flex-1 rounded-full transition-colors ${
                info.score >= step ? barColor : 'bg-slate-200'
              }`}
            />
          ))}
        </div>
        <span className={`font-semibold whitespace-nowrap ${textColor}`}>{label}</span>
      </div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500">
        <span className={info.hasLength ? 'text-emerald-700 font-medium' : ''}>
          {info.hasLength ? '✓' : '·'} {t.strengthRuleLength}
        </span>
        <span className={info.hasAlphaNum ? 'text-emerald-700 font-medium' : ''}>
          {info.hasAlphaNum ? '✓' : '·'} {t.strengthRuleAlphaNum}
        </span>
        <span className={info.hasMixed ? 'text-emerald-700 font-medium' : ''}>
          {info.hasMixed ? '✓' : '·'} {t.strengthRuleMixed}
        </span>
      </div>
    </div>
  );
};

export function downloadTextFile(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function copyText(text: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const area = document.createElement('textarea');
    area.value = text;
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    document.execCommand('copy');
    document.body.removeChild(area);
  }
}

export interface CredentialHandoverData {
  fullName: string;
  username: string;
  password: string;
  role: AccountRole;
  phone?: string;
  parentName?: string | null;
}

// ---------------------------------------------------------------------------
// 1. Credentials Handover Modal (Shown right after create or password reset)
// ---------------------------------------------------------------------------

export const CredentialsHandoverModal: React.FC<{
  data: CredentialHandoverData | null;
  onClose: () => void;
}> = ({ data, onClose }) => {
  const { lang, t } = useLanguage();
  const [copied, setCopied] = useState(false);

  if (!data) return null;

  const portalUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}`
      : 'https://portal.alshaheenaudit.qa';

  const roleLabel =
    data.role === 'admin'
      ? t.roleAdmin
      : data.role === 'user'
      ? t.roleUser
      : t.roleClient;

  const shareText =
    lang === 'ar'
      ? [
          `${t.firmName} — بطاقة الدخول للبوابة`,
          `الاسم: ${data.fullName}`,
          `الصفة: ${roleLabel}`,
          data.parentName ? `الموظف المسؤول: ${data.parentName}` : '',
          `رابط البوابة: ${portalUrl}`,
          `اسم المستخدم: ${data.username}`,
          `كلمة المرور: ${data.password}`,
        ]
          .filter(Boolean)
          .join('\n')
      : [
          `${t.firmName} — Portal Login Card`,
          `Account Name: ${data.fullName}`,
          `Role: ${roleLabel}`,
          data.parentName ? `Assigned Staff User: ${data.parentName}` : '',
          `Portal URL: ${portalUrl}`,
          `Username: ${data.username}`,
          `Password: ${data.password}`,
        ]
          .filter(Boolean)
          .join('\n');

  const cleanPhone = (data.phone ?? '').replace(/\D/g, '');
  const waUrl = cleanPhone
    ? `https://wa.me/${cleanPhone}?text=${encodeURIComponent(shareText)}`
    : `https://wa.me/?text=${encodeURIComponent(shareText)}`;

  const handleCopy = async () => {
    await copyText(shareText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const handleDownload = () => {
    downloadTextFile(`login-card-${data.username}.txt`, shareText);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-[1px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cred-ready-title"
    >
      <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-lg overflow-hidden shadow-xl">
        <div className="px-6 py-5 border-b border-slate-100 flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-emerald-700">{roleLabel}</p>
            <h2 id="cred-ready-title" className="text-lg font-bold text-slate-900 mt-0.5">
              {t.credReadyTitle}
            </h2>
            <p className="text-xs text-slate-600 mt-1">{t.credReadySubtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.previewBtnClose}
            className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3 text-sm">
            <div className="flex items-center justify-between gap-3">
              <span className="text-slate-500">{data.role === 'user' ? t.modalFullNameLabelUser : t.modalFullNameLabelClient}</span>
              <span className="font-semibold text-slate-900 text-end">{data.fullName}</span>
            </div>
            {data.parentName && (
              <div className="flex items-center justify-between gap-3">
                <span className="text-slate-500">{t.mgmtAssignedTo}</span>
                <span className="font-medium text-slate-800 text-end">{data.parentName}</span>
              </div>
            )}
            <div className="pt-2 border-t border-slate-200 flex items-center justify-between gap-3">
              <span className="text-slate-500">{t.loginUsernameLabel}</span>
              <span dir="ltr" className="font-mono font-bold text-navy-900 select-all">
                {data.username}
              </span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-slate-500">{t.loginPasswordLabel}</span>
              <span
                dir="ltr"
                className="font-mono font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-lg select-all"
              >
                {data.password}
              </span>
            </div>
            <div className="pt-2 border-t border-slate-200 flex items-center justify-between gap-3 text-xs">
              <span className="text-slate-500">{t.credPortalLinkLabel}</span>
              <span dir="ltr" className="font-mono text-slate-600 truncate max-w-[260px]">
                {portalUrl}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handleCopy}
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-navy-900 hover:bg-navy-800 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              {copied ? <Check className="w-4 h-4 text-emerald-300" /> : <Copy className="w-4 h-4" />}
              {copied ? t.credBtnCopied : t.credBtnCopy}
            </button>
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[44px] px-4 py-2.5 rounded-xl border border-emerald-600 bg-white hover:bg-emerald-50 text-emerald-800 text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
            >
              <Share2 className="w-4 h-4" />
              {t.credBtnWhatsApp}
            </a>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 pt-1">
            <button
              type="button"
              onClick={handleDownload}
              className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4" />
              {t.credBtnDownloadCard}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] px-5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-900 text-sm font-semibold transition-colors cursor-pointer"
            >
              {t.credBtnDone}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// 2. Create Account Modal (Admin -> Staff User or Client; Staff User -> Client)
// ---------------------------------------------------------------------------

export const CreateAccountModal: React.FC<{
  isOpen: boolean;
  targetRole: 'user' | 'client';
  isAdmin: boolean;
  staffUsers: PortalAccount[];
  defaultParentId?: string;
  onClose: () => void;
  onSubmit: (input: {
    fullName: string;
    username: string;
    password: string;
    role: 'user' | 'client';
    parentId?: string;
    phone?: string;
    crNumber?: string;
  }) => Promise<void>;
}> = ({ isOpen, targetRole, isAdmin, staffUsers, defaultParentId, onClose, onSubmit }) => {
  const { t } = useLanguage();
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(true);
  const [phone, setPhone] = useState('');
  const [crNumber, setCrNumber] = useState('');
  const [parentId, setParentId] = useState(defaultParentId ?? '');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setFullName('');
      setUsername('');
      setPassword(generateReadablePassword());
      setShowPassword(true);
      setPhone('');
      setCrNumber('');
      setParentId(defaultParentId ?? '');
      setError('');
      setSubmitting(false);
    }
  }, [isOpen, targetRole, defaultParentId]);

  if (!isOpen) return null;

  const isUser = targetRole === 'user';

  const handleNameChange = (val: string) => {
    const prevSuggested = fullName
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 24);
    setFullName(val);
    // Auto-suggest clean username only if user hasn't customized it yet
    if (!username || username === prevSuggested) {
      const nextSuggested = val
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '')
        .slice(0, 24);
      setUsername(nextSuggested);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (fullName.trim().length < 2) {
      setError(t.authErrGeneric);
      return;
    }
    if (!/^[a-z0-9][a-z0-9._-]{2,31}$/i.test(username.trim())) {
      setError(t.authErrInvalidUsername);
      return;
    }
    if (!evaluatePasswordStrength(password).isValid) {
      setError(t.authErrWeakPassword);
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit({
        fullName: fullName.trim(),
        username: username.trim().toLowerCase(),
        password,
        role: targetRole,
        parentId: isAdmin && !isUser ? parentId || undefined : undefined,
        phone: phone.trim(),
        crNumber: !isUser ? crNumber.trim() : '',
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : t.authErrGeneric);
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-[1px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-account-title"
    >
      <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-lg max-h-[92vh] overflow-y-auto shadow-xl">
        <div className="px-6 py-5 border-b border-slate-100 flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-navy-50 text-navy-900 flex items-center justify-center shrink-0">
              <UserPlus className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h2 id="create-account-title" className="text-lg font-bold text-slate-900">
                {isUser ? t.modalCreateUserTitle : t.modalCreateClientTitle}
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                {isUser ? t.modalCreateUserSubtitle : t.modalCreateClientSubtitle}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.previewBtnClose}
            className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label htmlFor="create-fullname" className="block text-sm font-semibold text-slate-800 mb-1.5">
              {isUser ? t.modalFullNameLabelUser : t.modalFullNameLabelClient} *
            </label>
            <input
              id="create-fullname"
              type="text"
              required
              autoFocus
              value={fullName}
              onChange={(e) => handleNameChange(e.target.value)}
              placeholder={isUser ? t.modalFullNamePlaceholderUser : t.modalFullNamePlaceholderClient}
              className="w-full min-h-[44px] px-3.5 py-2 text-sm rounded-xl border border-slate-300 focus:border-navy-900 bg-white text-slate-900"
            />
          </div>

          {isAdmin && !isUser && (
            <div>
              <label htmlFor="create-parent" className="block text-sm font-semibold text-slate-800 mb-1.5">
                {t.modalAssignUserLabel}
              </label>
              <select
                id="create-parent"
                value={parentId}
                onChange={(e) => setParentId(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2 text-sm rounded-xl border border-slate-300 focus:border-navy-900 bg-white text-slate-900"
              >
                <option value="">{t.mgmtDirectAdminLabel}</option>
                {staffUsers.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.fullName} (@{u.username})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label htmlFor="create-username" className="block text-sm font-semibold text-slate-800 mb-1.5">
              {t.modalUsernameLabel} *
            </label>
            <input
              id="create-username"
              type="text"
              required
              dir="ltr"
              autoCapitalize="none"
              autoCorrect="off"
              value={username}
              onChange={(e) => setUsername(e.target.value.replace(/\s+/g, ''))}
              placeholder={isUser ? t.modalUsernamePlaceholderUser : t.modalUsernamePlaceholderClient}
              className="w-full min-h-[44px] px-3.5 py-2 text-sm font-mono rounded-xl border border-slate-300 focus:border-navy-900 bg-white text-slate-900"
            />
          </div>

          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label htmlFor="create-password" className="text-sm font-semibold text-slate-800">
                {t.modalPasswordLabel} *
              </label>
              <button
                type="button"
                onClick={() => setPassword(generateReadablePassword())}
                className="text-xs font-semibold text-navy-700 hover:text-navy-900 inline-flex items-center gap-1 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                {t.modalBtnGenerate}
              </button>
            </div>
            <div className="relative">
              <input
                id="create-password"
                type={showPassword ? 'text' : 'password'}
                required
                dir="ltr"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full min-h-[44px] ps-3.5 pe-11 py-2 text-sm font-mono rounded-xl border border-slate-300 focus:border-navy-900 bg-white text-slate-900"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? t.loginHidePassword : t.loginShowPassword}
                className="absolute end-2 top-1/2 -translate-y-1/2 p-2 text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            <PasswordStrengthMeter password={password} />
          </div>

          <div className={`grid grid-cols-1 ${!isUser ? 'sm:grid-cols-2' : ''} gap-3.5`}>
            <div>
              <label htmlFor="create-phone" className="block text-sm font-semibold text-slate-800 mb-1.5">
                {t.modalPhoneLabel}
              </label>
              <input
                id="create-phone"
                type="tel"
                dir="ltr"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder={t.modalPhonePlaceholder}
                className="w-full min-h-[44px] px-3.5 py-2 text-sm rounded-xl border border-slate-300 focus:border-navy-900 bg-white text-slate-900"
              />
            </div>
            {!isUser && (
              <div>
                <label htmlFor="create-cr" className="block text-sm font-semibold text-slate-800 mb-1.5">
                  {t.modalCrLabel}
                </label>
                <input
                  id="create-cr"
                  type="text"
                  dir="ltr"
                  value={crNumber}
                  onChange={(e) => setCrNumber(e.target.value)}
                  placeholder={t.modalCrPlaceholder}
                  className="w-full min-h-[44px] px-3.5 py-2 text-sm font-mono rounded-xl border border-slate-300 focus:border-navy-900 bg-white text-slate-900"
                />
              </div>
            )}
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs font-medium text-red-800 flex items-start gap-2"
            >
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-sm font-semibold cursor-pointer"
            >
              {t.tbBtnCancel}
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="min-h-[44px] px-5 py-2 rounded-xl bg-navy-900 hover:bg-navy-800 disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
            >
              {submitting ? t.modalBtnCreating : t.modalBtnCreateAccount}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// 3. Edit Account Modal (Admin edits full profile/username/parent/password; User edits own client details)
// ---------------------------------------------------------------------------

export const EditAccountModal: React.FC<{
  account: PortalAccount | null;
  isAdmin: boolean;
  staffUsers: PortalAccount[];
  onClose: () => void;
  onSubmit: (
    account: PortalAccount,
    patch: {
      fullName: string;
      username?: string;
      password?: string;
      phone?: string;
      crNumber?: string;
      parentId?: string | null;
    }
  ) => Promise<void>;
}> = ({ account, isAdmin, staffUsers, onClose, onSubmit }) => {
  const { t } = useLanguage();
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(true);
  const [phone, setPhone] = useState('');
  const [crNumber, setCrNumber] = useState('');
  const [parentId, setParentId] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (account) {
      setFullName(account.fullName);
      setUsername(account.username);
      setPassword('');
      setShowPassword(true);
      setPhone(account.phone ?? '');
      setCrNumber(account.crNumber ?? '');
      const parentIsUser = staffUsers.some((u) => u.id === account.parentId);
      setParentId(parentIsUser ? account.parentId ?? '' : '');
      setError('');
      setSaving(false);
    }
  }, [account, staffUsers]);

  if (!account) return null;

  const isClient = account.role === 'client';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (fullName.trim().length < 2) {
      setError(t.authErrGeneric);
      return;
    }
    if (isAdmin && !/^[a-z0-9][a-z0-9._-]{2,31}$/i.test(username.trim())) {
      setError(t.authErrInvalidUsername);
      return;
    }
    if (password && !evaluatePasswordStrength(password).isValid) {
      setError(t.authErrWeakPassword);
      return;
    }

    setSaving(true);
    try {
      await onSubmit(account, {
        fullName: fullName.trim(),
        username: isAdmin ? username.trim().toLowerCase() : undefined,
        password: password || undefined,
        phone: phone.trim(),
        crNumber: isClient ? crNumber.trim() : undefined,
        parentId: isAdmin && isClient ? parentId || null : undefined,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : t.authErrGeneric);
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-[1px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-account-title"
    >
      <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-lg max-h-[92vh] overflow-y-auto shadow-xl">
        <div className="px-6 py-5 border-b border-slate-100 flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-navy-50 text-navy-900 flex items-center justify-center shrink-0">
              <UserCog className="w-5 h-5" />
            </div>
            <div>
              <h2 id="edit-account-title" className="text-lg font-bold text-slate-900">
                {t.modalEditAccountTitle}
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">{t.modalEditAccountSubtitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.previewBtnClose}
            className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label htmlFor="edit-fullname" className="block text-sm font-semibold text-slate-800 mb-1.5">
              {isClient ? t.modalFullNameLabelClient : t.modalFullNameLabelUser} *
            </label>
            <input
              id="edit-fullname"
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2 text-sm rounded-xl border border-slate-300 focus:border-navy-900 bg-white text-slate-900"
            />
          </div>

          {isAdmin && (
            <div>
              <label htmlFor="edit-username" className="block text-sm font-semibold text-slate-800 mb-1.5">
                {t.modalUsernameLabel} *
              </label>
              <input
                id="edit-username"
                type="text"
                required
                dir="ltr"
                value={username}
                onChange={(e) => setUsername(e.target.value.replace(/\s+/g, ''))}
                className="w-full min-h-[44px] px-3.5 py-2 text-sm font-mono rounded-xl border border-slate-300 focus:border-navy-900 bg-white text-slate-900"
              />
            </div>
          )}

          {isAdmin && isClient && (
            <div>
              <label htmlFor="edit-parent" className="block text-sm font-semibold text-slate-800 mb-1.5">
                {t.modalAssignUserLabel}
              </label>
              <select
                id="edit-parent"
                value={parentId}
                onChange={(e) => setParentId(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2 text-sm rounded-xl border border-slate-300 focus:border-navy-900 bg-white text-slate-900"
              >
                <option value="">{t.mgmtDirectAdminLabel}</option>
                {staffUsers.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.fullName} (@{u.username})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className={`grid grid-cols-1 ${isClient ? 'sm:grid-cols-2' : ''} gap-3.5`}>
            <div>
              <label htmlFor="edit-phone" className="block text-sm font-semibold text-slate-800 mb-1.5">
                {t.modalPhoneLabel}
              </label>
              <input
                id="edit-phone"
                type="tel"
                dir="ltr"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2 text-sm rounded-xl border border-slate-300 focus:border-navy-900 bg-white text-slate-900"
              />
            </div>
            {isClient && (
              <div>
                <label htmlFor="edit-cr" className="block text-sm font-semibold text-slate-800 mb-1.5">
                  {t.modalCrLabel}
                </label>
                <input
                  id="edit-cr"
                  type="text"
                  dir="ltr"
                  value={crNumber}
                  onChange={(e) => setCrNumber(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2 text-sm font-mono rounded-xl border border-slate-300 focus:border-navy-900 bg-white text-slate-900"
                />
              </div>
            )}
          </div>

          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label htmlFor="edit-password" className="text-sm font-semibold text-slate-800">
                {t.modalNewPasswordOptionalLabel}
              </label>
              <button
                type="button"
                onClick={() => setPassword(generateReadablePassword())}
                className="text-xs font-semibold text-navy-700 hover:text-navy-900 inline-flex items-center gap-1 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                {t.modalBtnGenerate}
              </button>
            </div>
            <div className="relative">
              <input
                id="edit-password"
                type={showPassword ? 'text' : 'password'}
                dir="ltr"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                className="w-full min-h-[44px] ps-3.5 pe-11 py-2 text-sm font-mono rounded-xl border border-slate-300 focus:border-navy-900 bg-white text-slate-900"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? t.loginHidePassword : t.loginShowPassword}
                className="absolute end-2 top-1/2 -translate-y-1/2 p-2 text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            <PasswordStrengthMeter password={password} />
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs font-medium text-red-800 flex items-start gap-2"
            >
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-sm font-semibold cursor-pointer"
            >
              {t.tbBtnCancel}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[44px] px-5 py-2 rounded-xl bg-navy-900 hover:bg-navy-800 disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
            >
              {saving ? t.modalBtnSaving : t.modalBtnSaveChanges}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// 4. Reset Account Password Modal
// ---------------------------------------------------------------------------

export const ResetPasswordModal: React.FC<{
  account: PortalAccount | null;
  onClose: () => void;
  onSubmit: (account: PortalAccount, newPassword: string) => Promise<void>;
}> = ({ account, onClose, onSubmit }) => {
  const { t } = useLanguage();
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (account) {
      setPassword(generateReadablePassword());
      setShowPassword(true);
      setError('');
      setSaving(false);
    }
  }, [account]);

  if (!account) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!evaluatePasswordStrength(password).isValid) {
      setError(t.authErrWeakPassword);
      return;
    }
    setSaving(true);
    try {
      await onSubmit(account, password);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.authErrGeneric);
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-[1px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reset-pass-title"
    >
      <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-md shadow-xl overflow-hidden">
        <div className="px-6 py-5 border-b border-slate-100 flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-800 flex items-center justify-center shrink-0">
              <KeyRound className="w-5 h-5" />
            </div>
            <div>
              <h2 id="reset-pass-title" className="text-lg font-bold text-slate-900">
                {t.modalResetPassTitle}
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                {t.modalResetPassSubtitle(account.fullName, account.username)}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.previewBtnClose}
            className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label htmlFor="reset-password-input" className="text-sm font-semibold text-slate-800">
                {t.modalNewPassLabel}
              </label>
              <button
                type="button"
                onClick={() => setPassword(generateReadablePassword())}
                className="text-xs font-semibold text-navy-700 hover:text-navy-900 inline-flex items-center gap-1 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                {t.modalBtnGenerate}
              </button>
            </div>
            <div className="relative">
              <input
                id="reset-password-input"
                type={showPassword ? 'text' : 'password'}
                required
                dir="ltr"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full min-h-[44px] ps-3.5 pe-11 py-2 text-sm font-mono rounded-xl border border-slate-300 focus:border-navy-900 bg-white text-slate-900"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? t.loginHidePassword : t.loginShowPassword}
                className="absolute end-2 top-1/2 -translate-y-1/2 p-2 text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            <PasswordStrengthMeter password={password} />
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs font-medium text-red-800 flex items-start gap-2"
            >
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-sm font-semibold cursor-pointer"
            >
              {t.tbBtnCancel}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[44px] px-5 py-2 rounded-xl bg-navy-900 hover:bg-navy-800 disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
            >
              {saving ? t.modalBtnSaving : t.modalBtnApplyReset}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// 5. Change Own Password Modal
// ---------------------------------------------------------------------------

export const ChangeOwnPasswordModal: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (currentPassword: string, newPassword: string) => Promise<void>;
}> = ({ isOpen, onClose, onSubmit }) => {
  const { t } = useLanguage();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNew, setShowNew] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setShowNew(false);
      setError('');
      setSaving(false);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!evaluatePasswordStrength(newPassword).isValid) {
      setError(t.authErrWeakPassword);
      return;
    }
    if (newPassword !== confirmPassword) {
      setError(t.authErrPasswordMismatch);
      return;
    }
    setSaving(true);
    try {
      await onSubmit(currentPassword, newPassword);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : t.authErrGeneric);
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-[1px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="change-own-pass-title"
    >
      <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-md shadow-xl overflow-hidden">
        <div className="px-6 py-5 border-b border-slate-100 flex items-start justify-between gap-4">
          <div>
            <h2 id="change-own-pass-title" className="text-lg font-bold text-slate-900">
              {t.modalChangeOwnPassTitle}
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">{t.modalChangeOwnPassSubtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.previewBtnClose}
            className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label htmlFor="own-current-pass" className="block text-sm font-semibold text-slate-800 mb-1.5">
              {t.modalCurrentPassLabel}
            </label>
            <input
              id="own-current-pass"
              type="password"
              required
              autoComplete="current-password"
              dir="ltr"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2 text-sm rounded-xl border border-slate-300 focus:border-navy-900 bg-white text-slate-900"
            />
          </div>

          <div>
            <label htmlFor="own-new-pass" className="block text-sm font-semibold text-slate-800 mb-1.5">
              {t.modalNewPassLabel}
            </label>
            <div className="relative">
              <input
                id="own-new-pass"
                type={showNew ? 'text' : 'password'}
                required
                autoComplete="new-password"
                dir="ltr"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full min-h-[44px] ps-3.5 pe-11 py-2 text-sm rounded-xl border border-slate-300 focus:border-navy-900 bg-white text-slate-900"
              />
              <button
                type="button"
                onClick={() => setShowNew((prev) => !prev)}
                aria-label={showNew ? t.loginHidePassword : t.loginShowPassword}
                className="absolute end-2 top-1/2 -translate-y-1/2 p-2 text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                {showNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            <PasswordStrengthMeter password={newPassword} />
          </div>

          <div>
            <label htmlFor="own-confirm-pass" className="block text-sm font-semibold text-slate-800 mb-1.5">
              {t.modalConfirmNewPassLabel}
            </label>
            <input
              id="own-confirm-pass"
              type={showNew ? 'text' : 'password'}
              required
              autoComplete="new-password"
              dir="ltr"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2 text-sm rounded-xl border border-slate-300 focus:border-navy-900 bg-white text-slate-900"
            />
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs font-medium text-red-800 flex items-start gap-2"
            >
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-sm font-semibold cursor-pointer"
            >
              {t.tbBtnCancel}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[44px] px-5 py-2 rounded-xl bg-navy-900 hover:bg-navy-800 disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
            >
              {saving ? t.modalBtnSaving : t.modalBtnUpdatePass}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// 6. Edit Admin Profile Modal
// ---------------------------------------------------------------------------

export const EditAdminProfileModal: React.FC<{
  isOpen: boolean;
  admin: PortalAccount;
  onClose: () => void;
  onSubmit: (input: {
    currentPassword: string;
    fullName: string;
    username: string;
    phone: string;
  }) => Promise<void>;
}> = ({ isOpen, admin, onClose, onSubmit }) => {
  const { t } = useLanguage();
  const [fullName, setFullName] = useState(admin.fullName);
  const [username, setUsername] = useState(admin.username);
  const [phone, setPhone] = useState(admin.phone ?? '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setFullName(admin.fullName);
      setUsername(admin.username);
      setPhone(admin.phone ?? '');
      setCurrentPassword('');
      setError('');
      setSaving(false);
    }
  }, [isOpen, admin]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!/^[a-z0-9][a-z0-9._-]{2,31}$/i.test(username.trim())) {
      setError(t.authErrInvalidUsername);
      return;
    }
    setSaving(true);
    try {
      await onSubmit({
        currentPassword,
        fullName: fullName.trim(),
        username: username.trim().toLowerCase(),
        phone: phone.trim(),
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : t.authErrGeneric);
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-[1px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-profile-title"
    >
      <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-md shadow-xl overflow-hidden">
        <div className="px-6 py-5 border-b border-slate-100 flex items-start justify-between gap-4">
          <div>
            <h2 id="admin-profile-title" className="text-lg font-bold text-slate-900">
              {t.modalAdminProfileTitle}
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">{t.modalAdminProfileSubtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.previewBtnClose}
            className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label htmlFor="admin-prof-name" className="block text-sm font-semibold text-slate-800 mb-1.5">
              {t.setupFullNameLabel} *
            </label>
            <input
              id="admin-prof-name"
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2 text-sm rounded-xl border border-slate-300 focus:border-navy-900 bg-white text-slate-900"
            />
          </div>

          <div>
            <label htmlFor="admin-prof-user" className="block text-sm font-semibold text-slate-800 mb-1.5">
              {t.setupUsernameLabel} *
            </label>
            <input
              id="admin-prof-user"
              type="text"
              required
              dir="ltr"
              value={username}
              onChange={(e) => setUsername(e.target.value.replace(/\s+/g, ''))}
              className="w-full min-h-[44px] px-3.5 py-2 text-sm font-mono rounded-xl border border-slate-300 focus:border-navy-900 bg-white text-slate-900"
            />
          </div>

          <div>
            <label htmlFor="admin-prof-phone" className="block text-sm font-semibold text-slate-800 mb-1.5">
              {t.modalPhoneLabel}
            </label>
            <input
              id="admin-prof-phone"
              type="tel"
              dir="ltr"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2 text-sm rounded-xl border border-slate-300 focus:border-navy-900 bg-white text-slate-900"
            />
          </div>

          <div>
            <label htmlFor="admin-prof-pass" className="block text-sm font-semibold text-slate-800 mb-1.5">
              {t.modalCurrentPassLabel} *
            </label>
            <input
              id="admin-prof-pass"
              type="password"
              required
              dir="ltr"
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2 text-sm rounded-xl border border-slate-300 focus:border-navy-900 bg-white text-slate-900"
            />
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs font-medium text-red-800 flex items-start gap-2"
            >
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-sm font-semibold cursor-pointer"
            >
              {t.tbBtnCancel}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[44px] px-5 py-2 rounded-xl bg-navy-900 hover:bg-navy-800 disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
            >
              {saving ? t.modalBtnSaving : t.modalBtnSaveChanges}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// 7. Bulk Reset All Managed Passwords Modal (Admin Only)
// ---------------------------------------------------------------------------

export const BulkResetPasswordsModal: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (currentPassword: string) => Promise<ApiBulkResetItem[]>;
}> = ({ isOpen, onClose, onSubmit }) => {
  const { t } = useLanguage();
  const [currentPassword, setCurrentPassword] = useState('');
  const [results, setResults] = useState<ApiBulkResetItem[] | null>(null);
  const [error, setError] = useState('');
  const [running, setRunning] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setCurrentPassword('');
      setResults(null);
      setError('');
      setRunning(false);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setRunning(true);
    try {
      const list = await onSubmit(currentPassword);
      setResults(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.authErrGeneric);
    } finally {
      setRunning(false);
    }
  };

  const handleDownloadAll = () => {
    if (!results) return;
    const portalUrl =
      typeof window !== 'undefined' ? `${window.location.origin}${window.location.pathname}` : '';
    const lines = [
      `${t.firmName} — Reset Credentials Sheet`,
      `Portal URL: ${portalUrl}`,
      `Generated: ${new Date().toISOString()}`,
      '',
      ...results.map(
        (item, idx) =>
          `${idx + 1}. [${item.role.toUpperCase()}] ${item.fullName}${
            item.parentName ? ` (Under: ${item.parentName})` : ''
          } | Username: ${item.username} | Password: ${item.newPassword}`
      ),
    ];
    downloadTextFile('al-shaheen-portal-credentials.txt', lines.join('\n'));
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-[1px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="bulk-reset-title"
    >
      <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-xl max-h-[90vh] overflow-y-auto shadow-xl">
        <div className="px-6 py-5 border-b border-slate-100 flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-800 flex items-center justify-center shrink-0">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <h2 id="bulk-reset-title" className="text-lg font-bold text-slate-900">
                {results ? t.modalBulkResetDoneTitle : t.modalBulkResetTitle}
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                {results ? t.modalBulkResetDoneSubtitle : t.modalBulkResetWarning}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.previewBtnClose}
            className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {results ? (
          <div className="p-6 space-y-4">
            <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden max-h-72 overflow-y-auto">
              {results.map((item) => (
                <div
                  key={item.id}
                  className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs bg-white"
                >
                  <div>
                    <p className="font-bold text-slate-900">{item.fullName}</p>
                    <p className="text-slate-500">
                      {item.role === 'user' ? t.roleUser : t.roleClient} ·{' '}
                      <span dir="ltr" className="font-mono text-navy-900">
                        @{item.username}
                      </span>
                    </p>
                  </div>
                  <span
                    dir="ltr"
                    className="font-mono font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-lg self-start sm:self-center select-all"
                  >
                    {item.newPassword}
                  </span>
                </div>
              ))}
            </div>
            <div className="flex items-center justify-between gap-3 pt-1">
              <button
                type="button"
                onClick={handleDownloadAll}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-navy-900 hover:bg-navy-800 text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                {t.modalBtnDownloadAllTxt}
              </button>
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] px-5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-900 text-sm font-semibold cursor-pointer"
              >
                {t.credBtnDone}
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleConfirm} className="p-6 space-y-4">
            <div>
              <label htmlFor="bulk-admin-pass" className="block text-sm font-semibold text-slate-800 mb-1.5">
                {t.modalCurrentPassLabel} *
              </label>
              <input
                id="bulk-admin-pass"
                type="password"
                required
                dir="ltr"
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2 text-sm rounded-xl border border-slate-300 focus:border-navy-900 bg-white text-slate-900"
              />
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs font-medium text-red-800 flex items-start gap-2"
              >
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-sm font-semibold cursor-pointer"
              >
                {t.tbBtnCancel}
              </button>
              <button
                type="submit"
                disabled={running}
                className="min-h-[44px] px-5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
              >
                {running ? t.modalBtnSaving : t.modalBulkResetBtn}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// 8. Delete Account Confirmation Modal
// ---------------------------------------------------------------------------

export const DeleteAccountModal: React.FC<{
  account: PortalAccount | null;
  childClientCount: number;
  onClose: () => void;
  onConfirm: (account: PortalAccount) => Promise<void>;
}> = ({ account, childClientCount, onClose, onConfirm }) => {
  const { t } = useLanguage();
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (account) {
      setDeleting(false);
      setError('');
    }
  }, [account]);

  if (!account) return null;

  const handleDelete = async () => {
    setDeleting(true);
    setError('');
    try {
      await onConfirm(account);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : t.authErrGeneric);
      setDeleting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-[1px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-account-title"
    >
      <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-md shadow-xl overflow-hidden">
        <div className="p-6 space-y-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-red-50 text-red-700 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <h2 id="delete-account-title" className="text-lg font-bold text-slate-900">
                {t.modalDeleteTitle}
              </h2>
              <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
                {account.role === 'user'
                  ? t.modalDeleteUserWarning(account.fullName, childClientCount)
                  : t.modalDeleteClientWarning(account.fullName)}
              </p>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs font-medium text-red-800"
            >
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-sm font-semibold cursor-pointer"
            >
              {t.tbBtnCancel}
            </button>
            <button
              type="button"
              onClick={handleDelete}
              disabled={deleting}
              className="min-h-[44px] px-5 py-2 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              {t.modalBtnConfirmDelete}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
