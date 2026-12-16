import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Building2,
  Eye,
  EyeOff,
  Lock,
  ShieldCheck,
  UserCheck,
  Users,
} from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import type { AccountRole } from '../types/audit';
import { AlShaheenLogo } from './AlShaheenLogo';
import { LanguageSwitcher } from './LanguageSwitcher';
import { PasswordStrengthMeter, evaluatePasswordStrength } from './AccountModals';

interface LoginPageProps {
  adminConfigured: boolean;
  initialRole?: AccountRole;
  onLogin: (username: string, password: string) => Promise<void>;
  onSetupAdmin: (input: {
    fullName: string;
    username: string;
    password: string;
    phone?: string;
  }) => Promise<void>;
}

export const LoginPage: React.FC<LoginPageProps> = ({
  adminConfigured,
  initialRole = 'admin',
  onLogin,
  onSetupAdmin,
}) => {
  const { t } = useLanguage();
  const [selectedRole, setSelectedRole] = useState<AccountRole>(initialRole);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // First-run Admin Setup state
  const [setupFullName, setSetupFullName] = useState('');
  const [setupUsername, setSetupUsername] = useState('');
  const [setupPhone, setSetupPhone] = useState('');
  const [setupPassword, setSetupPassword] = useState('');
  const [setupConfirmPassword, setSetupConfirmPassword] = useState('');
  const [showSetupPassword, setShowSetupPassword] = useState(false);

  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const usernameInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setSelectedRole(initialRole);
  }, [initialRole]);

  useEffect(() => {
    if (adminConfigured) {
      usernameInputRef.current?.focus();
    }
  }, [adminConfigured]);

  const roleHint =
    selectedRole === 'admin'
      ? t.loginRoleHintAdmin
      : selectedRole === 'user'
      ? t.loginRoleHintUser
      : t.loginRoleHintClient;

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!username.trim() || !password) {
      setError(t.authErrInvalidCredentials);
      return;
    }
    setSubmitting(true);
    try {
      await onLogin(username.trim(), password);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.authErrInvalidCredentials);
      setSubmitting(false);
    }
  };

  const handleSetupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (setupFullName.trim().length < 2) {
      setError(t.authErrGeneric);
      return;
    }
    if (!/^[a-z0-9][a-z0-9._-]{2,31}$/i.test(setupUsername.trim())) {
      setError(t.authErrInvalidUsername);
      return;
    }
    if (!evaluatePasswordStrength(setupPassword).isValid) {
      setError(t.authErrWeakPassword);
      return;
    }
    if (setupPassword !== setupConfirmPassword) {
      setError(t.authErrPasswordMismatch);
      return;
    }
    setSubmitting(true);
    try {
      await onSetupAdmin({
        fullName: setupFullName.trim(),
        username: setupUsername.trim().toLowerCase(),
        password: setupPassword,
        phone: setupPhone.trim(),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : t.authErrGeneric);
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F7FA] flex flex-col">
      {/* Clean 3-zone header */}
      <header className="bg-white border-b border-slate-200/90">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 min-h-[76px] py-2.5 flex items-center justify-between gap-4">
          <div className="min-w-0 shrink">
            <AlShaheenLogo variant="header" />
          </div>
          <LanguageSwitcher />
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 flex items-center">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
          {/* Left Panel: 3-Tier Access Hierarchy Explanation */}
          <section className="lg:col-span-6 bg-navy-900 text-white rounded-2xl p-7 sm:p-9 flex flex-col justify-between">
            <div>
              <p className="text-xs font-semibold text-gold-100/90 tracking-wide">
                {t.firmName} · {t.firmLocation}
              </p>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight leading-tight mt-2.5 text-white">
                {t.loginHierarchyTitle}
              </h1>
              <p className="text-sm text-slate-300 leading-relaxed mt-2.5 max-w-lg">
                {t.loginHierarchySubtitle}
              </p>

              {/* Visual 3-tier Hierarchy Tree matching Admin -> Staff Users -> Typing Centre Clients */}
              <div className="mt-8 space-y-4">
                <div className="rounded-xl bg-white/[0.06] border border-white/10 p-4 flex items-start gap-3.5">
                  <div className="w-9 h-9 rounded-lg bg-gold-500/20 text-gold-100 flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div>
                    <h2 className="text-sm font-bold text-white">{t.loginTier1Title}</h2>
                    <p className="text-xs text-slate-300 leading-relaxed mt-0.5">
                      {t.loginTier1Desc}
                    </p>
                  </div>
                </div>

                <div className="ms-4 sm:ms-6 rounded-xl bg-white/[0.06] border border-white/10 p-4 flex items-start gap-3.5">
                  <div className="w-9 h-9 rounded-lg bg-white/10 text-slate-100 flex items-center justify-center shrink-0">
                    <Users className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div>
                    <h2 className="text-sm font-bold text-white">{t.loginTier2Title}</h2>
                    <p className="text-xs text-slate-300 leading-relaxed mt-0.5">
                      {t.loginTier2Desc}
                    </p>
                  </div>
                </div>

                <div className="ms-8 sm:ms-12 rounded-xl bg-white/[0.06] border border-white/10 p-4 flex items-start gap-3.5">
                  <div className="w-9 h-9 rounded-lg bg-white/10 text-slate-100 flex items-center justify-center shrink-0">
                    <Building2 className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div>
                    <h2 className="text-sm font-bold text-white">{t.loginTier3Title}</h2>
                    <p className="text-xs text-slate-300 leading-relaxed mt-0.5">
                      {t.loginTier3Desc}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <p className="text-xs text-slate-400 mt-8 pt-5 border-t border-white/10">
              {t.footerSubline}
            </p>
          </section>

          {/* Right Panel: First-Run Admin Claim OR Standard Sign-In */}
          <section className="lg:col-span-6 bg-white border border-slate-200 rounded-2xl p-7 sm:p-9 flex flex-col justify-center">
            {!adminConfigured ? (
              <div>
                <div className="w-11 h-11 rounded-xl bg-navy-50 text-navy-900 flex items-center justify-center mb-4">
                  <UserCheck className="w-5 h-5" aria-hidden="true" />
                </div>
                <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
                  {t.setupHeading}
                </h2>
                <p className="text-sm text-slate-600 mt-1.5">{t.setupSubheading}</p>

                <form method="post" onSubmit={handleSetupSubmit} className="mt-6 space-y-4">
                  <div>
                    <label
                      htmlFor="setup-fullname"
                      className="block text-sm font-semibold text-slate-800 mb-1.5"
                    >
                      {t.setupFullNameLabel} *
                    </label>
                    <input
                      id="setup-fullname"
                      name="name"
                      type="text"
                      required
                      autoFocus
                      value={setupFullName}
                      onChange={(e) => setSetupFullName(e.target.value)}
                      placeholder={t.setupFullNamePlaceholder}
                      className="w-full min-h-[46px] px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 focus:border-navy-900 bg-white text-slate-900"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label
                        htmlFor="setup-username"
                        className="block text-sm font-semibold text-slate-800 mb-1.5"
                      >
                        {t.setupUsernameLabel} *
                      </label>
                      <input
                        id="setup-username"
                        name="username"
                        type="text"
                        required
                        dir="ltr"
                        autoComplete="username"
                        autoCapitalize="none"
                        value={setupUsername}
                        onChange={(e) => setSetupUsername(e.target.value.replace(/\s+/g, ''))}
                        placeholder={t.setupUsernamePlaceholder}
                        className="w-full min-h-[46px] px-3.5 py-2.5 text-sm font-mono rounded-xl border border-slate-300 focus:border-navy-900 bg-white text-slate-900"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="setup-phone"
                        className="block text-sm font-semibold text-slate-800 mb-1.5"
                      >
                        {t.setupPhoneLabel}
                      </label>
                      <input
                        id="setup-phone"
                        name="tel"
                        type="tel"
                        dir="ltr"
                        value={setupPhone}
                        onChange={(e) => setSetupPhone(e.target.value)}
                        placeholder={t.setupPhonePlaceholder}
                        className="w-full min-h-[46px] px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 focus:border-navy-900 bg-white text-slate-900"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="setup-password"
                      className="block text-sm font-semibold text-slate-800 mb-1.5"
                    >
                      {t.setupPasswordLabel} *
                    </label>
                    <div className="relative">
                      <input
                        id="setup-password"
                        name="new-password"
                        type={showSetupPassword ? 'text' : 'password'}
                        required
                        dir="ltr"
                        autoComplete="new-password"
                        value={setupPassword}
                        onChange={(e) => setSetupPassword(e.target.value)}
                        className="w-full min-h-[46px] ps-3.5 pe-11 py-2.5 text-sm rounded-xl border border-slate-300 focus:border-navy-900 bg-white text-slate-900"
                      />
                      <button
                        type="button"
                        onClick={() => setShowSetupPassword((prev) => !prev)}
                        aria-label={showSetupPassword ? t.loginHidePassword : t.loginShowPassword}
                        className="absolute end-2 top-1/2 -translate-y-1/2 p-2 text-slate-500 hover:text-slate-800 cursor-pointer"
                      >
                        {showSetupPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                    <PasswordStrengthMeter password={setupPassword} />
                  </div>

                  <div>
                    <label
                      htmlFor="setup-confirm"
                      className="block text-sm font-semibold text-slate-800 mb-1.5"
                    >
                      {t.setupConfirmPasswordLabel} *
                    </label>
                    <input
                      id="setup-confirm"
                      type={showSetupPassword ? 'text' : 'password'}
                      required
                      dir="ltr"
                      autoComplete="new-password"
                      value={setupConfirmPassword}
                      onChange={(e) => setSetupConfirmPassword(e.target.value)}
                      className="w-full min-h-[46px] px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 focus:border-navy-900 bg-white text-slate-900"
                    />
                  </div>

                  {error && (
                    <div
                      role="alert"
                      className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-3 text-xs font-medium text-red-800 flex items-start gap-2"
                    >
                      <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                      <span>{error}</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-navy-900 hover:bg-navy-800 disabled:opacity-60 text-white text-sm font-bold transition-colors cursor-pointer"
                  >
                    {submitting ? t.setupBtnCreating : t.setupBtnCreate}
                  </button>
                </form>
              </div>
            ) : (
              <div>
                <div className="w-11 h-11 rounded-xl bg-navy-50 text-navy-900 flex items-center justify-center mb-4">
                  <Lock className="w-5 h-5" aria-hidden="true" />
                </div>
                <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
                  {t.loginPageHeading}
                </h2>
                <p className="text-sm text-slate-600 mt-1.5">{t.loginPageSubheading}</p>

                {/* Interactive Role Selector Tabs */}
                <div
                  role="tablist"
                  aria-label="Account role"
                  className="mt-6 grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-xl"
                >
                  {(['admin', 'user', 'client'] as const).map((role) => {
                    const active = selectedRole === role;
                    const label =
                      role === 'admin'
                        ? t.roleAdmin
                        : role === 'user'
                        ? t.roleUser
                        : t.roleClient;
                    return (
                      <button
                        key={role}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => {
                          setSelectedRole(role);
                          setError('');
                        }}
                        className={`min-h-[40px] px-2 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                          active
                            ? 'bg-white text-navy-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>

                <p className="text-xs text-slate-500 mt-2.5">{roleHint}</p>

                <form method="post" onSubmit={handleLoginSubmit} className="mt-5 space-y-4">
                  <div>
                    <label
                      htmlFor="login-username"
                      className="block text-sm font-semibold text-slate-800 mb-1.5"
                    >
                      {t.loginUsernameLabel}
                    </label>
                    <input
                      ref={usernameInputRef}
                      id="login-username"
                      name="username"
                      type="text"
                      required
                      dir="ltr"
                      autoComplete="username"
                      autoCapitalize="none"
                      autoCorrect="off"
                      value={username}
                      onChange={(e) => {
                        setUsername(e.target.value);
                        if (error) setError('');
                      }}
                      placeholder={t.loginUsernamePlaceholder}
                      className="w-full min-h-[46px] px-3.5 py-2.5 text-sm font-mono rounded-xl border border-slate-300 focus:border-navy-900 bg-white text-slate-900 placeholder:font-sans placeholder:text-slate-400"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="login-password"
                      className="block text-sm font-semibold text-slate-800 mb-1.5"
                    >
                      {t.loginPasswordLabel}
                    </label>
                    <div className="relative">
                      <input
                        id="login-password"
                        name="password"
                        type={showPassword ? 'text' : 'password'}
                        required
                        dir="ltr"
                        autoComplete="current-password"
                        value={password}
                        onChange={(e) => {
                          setPassword(e.target.value);
                          if (error) setError('');
                        }}
                        placeholder={t.loginPasswordPlaceholder}
                        className="w-full min-h-[46px] ps-3.5 pe-11 py-2.5 text-sm rounded-xl border border-slate-300 focus:border-navy-900 bg-white text-slate-900 placeholder:text-slate-400"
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
                  </div>

                  {error && (
                    <div
                      role="alert"
                      className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-3 text-xs font-medium text-red-800 flex items-start gap-2"
                    >
                      <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                      <span>{error}</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-navy-900 hover:bg-navy-800 disabled:opacity-60 text-white text-sm font-bold transition-colors cursor-pointer"
                  >
                    {submitting ? t.loginBtnSigningIn : t.loginBtnSignIn}
                  </button>
                </form>

                <p className="text-xs text-slate-500 mt-5 pt-4 border-t border-slate-100 leading-relaxed">
                  {t.loginNeedCredentialsNote}
                </p>
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
};
