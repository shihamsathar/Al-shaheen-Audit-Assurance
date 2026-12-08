import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Building2,
  Eye,
  EyeOff,
  FileDigit,
  KeyRound,
  Lock,
  Phone,
  RefreshCw,
  User,
  UserPlus,
  X,
} from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import type { AccountRole, PortalAccount } from '../types/audit';

export function generateReadablePassword(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
  const bytes = new Uint8Array(10);
  crypto.getRandomValues(bytes);
  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    out += chars[bytes[i] % chars.length];
  }
  return out;
}

interface CreateAccountModalProps {
  isOpen: boolean;
  targetRole: Extract<AccountRole, 'user' | 'client'>;
  actorRole: AccountRole;
  availableUsers: PortalAccount[];
  defaultParentId?: string;
  onClose: () => void;
  onSubmit: (payload: {
    fullName: string;
    username: string;
    password: string;
    role: Extract<AccountRole, 'user' | 'client'>;
    parentId?: string;
    phone: string;
    crNumber: string;
  }) => Promise<void>;
}

export const CreateAccountModal: React.FC<CreateAccountModalProps> = ({
  isOpen,
  targetRole,
  actorRole,
  availableUsers,
  defaultParentId,
  onClose,
  onSubmit,
}) => {
  const { t, isRtl } = useLanguage();
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [parentId, setParentId] = useState('');
  const [phone, setPhone] = useState('+974 ');
  const [crNumber, setCrNumber] = useState('');
  const [showPassword, setShowPassword] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setFullName('');
      setUsername('');
      setPassword('');
      setPhone('+974 ');
      setCrNumber('');
      setParentId(defaultParentId || availableUsers[0]?.id || '');
      setShowPassword(true);
      setError('');
    }
  }, [isOpen, defaultParentId, availableUsers]);

  if (!isOpen) return null;

  const isClient = targetRole === 'client';
  const ltrInputPad = isRtl ? 'pl-3.5 pr-10 text-right' : 'pl-10 pr-3.5 text-left';

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await onSubmit({
        fullName: fullName.trim(),
        username: username.trim(),
        password,
        role: targetRole,
        parentId: actorRole === 'admin' && isClient ? parentId : undefined,
        phone: phone.trim() === '+974' ? '' : phone.trim(),
        crNumber: crNumber.trim(),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create account.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-account-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 backdrop-blur-xs p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-slate-200 flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-navy-900 text-white flex items-center justify-center shrink-0">
              {isClient ? <Building2 className="w-5 h-5" /> : <UserPlus className="w-5 h-5" />}
            </div>
            <div className="min-w-0">
              <h2
                id="create-account-modal-title"
                className="text-lg font-bold text-slate-900 leading-tight"
              >
                {isClient ? t.modalAddClientTitle : t.modalAddUserTitle}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {isClient ? t.modalAddClientSubtitle : t.modalAddUserSubtitle}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.previewBtnClose}
            className="min-h-[38px] min-w-[38px] rounded-xl flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleFormSubmit} className="p-6 space-y-4">
          {actorRole === 'admin' && isClient && (
            <div>
              <label
                htmlFor="create-acc-parent"
                className="block text-sm font-semibold text-slate-800 mb-1.5"
              >
                {t.fieldAssignUser} <span className="text-red-600">*</span>
              </label>
              <select
                id="create-acc-parent"
                required
                value={parentId}
                onChange={(e) => setParentId(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2 text-sm rounded-xl border border-slate-300 bg-white text-slate-900 focus:border-navy-900"
              >
                {availableUsers.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.fullName} (@{u.username})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label
              htmlFor="create-acc-fullname"
              className="block text-sm font-semibold text-slate-800 mb-1.5"
            >
              {isClient ? t.fieldClientFullName : t.fieldUserFullName}{' '}
              <span className="text-red-600">*</span>
            </label>
            <div className="relative">
              {isClient ? (
                <Building2
                  className="w-4 h-4 text-slate-400 absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
              ) : (
                <User
                  className="w-4 h-4 text-slate-400 absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
              )}
              <input
                id="create-acc-fullname"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder={
                  isClient ? t.fieldClientFullNamePlaceholder : t.fieldUserFullNamePlaceholder
                }
                className="w-full min-h-[44px] ps-10 pe-3.5 py-2 text-sm rounded-xl border border-slate-300 focus:border-navy-900 bg-white text-slate-900 placeholder:text-slate-400"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="create-acc-username"
                className="block text-sm font-semibold text-slate-800 mb-1.5"
              >
                {t.fieldUsername} <span className="text-red-600">*</span>
              </label>
              <div className="relative">
                <User
                  className="w-4 h-4 text-slate-400 absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="create-acc-username"
                  type="text"
                  required
                  dir="ltr"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder={isClient ? 'e.g., alrayyan_tc' : 'e.g., hashan'}
                  className={`w-full min-h-[44px] ${ltrInputPad} py-2 text-sm font-mono rounded-xl border border-slate-300 focus:border-navy-900 bg-white text-slate-900 placeholder:font-sans placeholder:text-slate-400`}
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="create-acc-password"
                  className="block text-sm font-semibold text-slate-800"
                >
                  {t.fieldPassword} <span className="text-red-600">*</span>
                </label>
                <button
                  type="button"
                  onClick={() => setPassword(generateReadablePassword())}
                  className="text-xs font-semibold text-navy-700 hover:text-navy-900 inline-flex items-center gap-1 cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" aria-hidden="true" />
                  {t.btnGeneratePassword}
                </button>
              </div>
              <div className="relative">
                <Lock
                  className="w-4 h-4 text-slate-400 absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="create-acc-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  dir="ltr"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Min. 6 chars"
                  className={`w-full min-h-[44px] ${
                    isRtl ? 'pl-10 pr-10 text-right' : 'pl-10 pr-10 text-left'
                  } py-2 text-sm font-mono rounded-xl border border-slate-300 focus:border-navy-900 bg-white text-slate-900 placeholder:font-sans placeholder:text-slate-400`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute end-1.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-navy-900 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="create-acc-phone"
                className="block text-sm font-semibold text-slate-800 mb-1.5"
              >
                {t.fieldPhoneOptional}
              </label>
              <div className="relative">
                <Phone
                  className="w-4 h-4 text-slate-400 absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="create-acc-phone"
                  type="tel"
                  dir="ltr"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+974 5512 3456"
                  className={`w-full min-h-[44px] ${ltrInputPad} py-2 text-sm font-mono rounded-xl border border-slate-300 focus:border-navy-900 bg-white text-slate-900 placeholder:font-sans placeholder:text-slate-400`}
                />
              </div>
            </div>

            {isClient && (
              <div>
                <label
                  htmlFor="create-acc-cr"
                  className="block text-sm font-semibold text-slate-800 mb-1.5"
                >
                  {t.fieldCrOptional}
                </label>
                <div className="relative">
                  <FileDigit
                    className="w-4 h-4 text-slate-400 absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="create-acc-cr"
                    type="text"
                    inputMode="numeric"
                    dir="ltr"
                    value={crNumber}
                    onChange={(e) => setCrNumber(e.target.value)}
                    placeholder="e.g., 114892"
                    className={`w-full min-h-[44px] ${ltrInputPad} py-2 text-sm font-mono rounded-xl border border-slate-300 focus:border-navy-900 bg-white text-slate-900 placeholder:font-sans placeholder:text-slate-400`}
                  />
                </div>
              </div>
            )}
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs font-medium text-red-800 flex items-center gap-2"
            >
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <div className="pt-2 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-sm font-semibold cursor-pointer"
            >
              {t.btnCancel}
            </button>
            <button
              type="submit"
              disabled={submitting}
              data-testid="create-account-submit"
              className="min-h-[44px] px-5 py-2 rounded-xl bg-navy-900 hover:bg-navy-800 disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              <UserPlus className="w-4 h-4 shrink-0" aria-hidden="true" />
              {submitting ? t.btnSaving : t.btnCreateAccount}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

interface ResetPasswordModalProps {
  account: PortalAccount | null;
  onClose: () => void;
  onConfirm: (account: PortalAccount, newPassword: string) => Promise<void>;
}

export const ResetPasswordModal: React.FC<ResetPasswordModalProps> = ({
  account,
  onClose,
  onConfirm,
}) => {
  const { t, isRtl } = useLanguage();
  const [newPassword, setNewPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (account) {
      setNewPassword('');
      setError('');
    }
  }, [account]);

  if (!account) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await onConfirm(account, newPassword);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update password.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="reset-password-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 backdrop-blur-xs p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-2xl p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 pb-4 border-b border-slate-100">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-navy-50 text-navy-900 flex items-center justify-center shrink-0">
              <KeyRound className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 id="reset-password-title" className="text-base font-bold text-slate-900 truncate">
                {t.resetPasswordTitle(account.fullName)}
              </h2>
              <p className="text-xs font-mono text-slate-500" dir="ltr">
                @{account.username}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.previewBtnClose}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="reset-password-input"
                className="block text-sm font-semibold text-slate-800"
              >
                {t.resetPasswordLabel}
              </label>
              <button
                type="button"
                onClick={() => setNewPassword(generateReadablePassword())}
                className="text-xs font-semibold text-navy-700 hover:text-navy-900 inline-flex items-center gap-1 cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" aria-hidden="true" />
                {t.btnGeneratePassword}
              </button>
            </div>
            <input
              id="reset-password-input"
              type="text"
              required
              minLength={6}
              dir="ltr"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="New password"
              className={`w-full min-h-[44px] px-3.5 py-2 text-sm font-mono ${
                isRtl ? 'text-right' : 'text-left'
              } rounded-xl border border-slate-300 focus:border-navy-900 bg-white text-slate-900`}
            />
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs font-medium text-red-800"
            >
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-sm font-semibold cursor-pointer"
            >
              {t.btnCancel}
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-navy-900 hover:bg-navy-800 disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
            >
              {submitting ? t.btnSaving : t.btnSavePassword}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
