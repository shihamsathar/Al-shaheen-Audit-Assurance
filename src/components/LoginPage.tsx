import React, { useState } from 'react';
import {
  AlertCircle,
  Building2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  ShieldCheck,
  User,
  UserCog,
  Users,
} from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import type { PortalAccount } from '../types/audit';
import { ApiClientError, portalApi } from '../utils/api';
import { AlShaheenLogo } from './AlShaheenLogo';
import { LanguageSwitcher } from './LanguageSwitcher';

interface LoginPageProps {
  adminConfigured: boolean;
  onAuthenticated: (token: string, account: PortalAccount) => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({
  adminConfigured,
  onAuthenticated,
}) => {
  const { lang, t, isRtl } = useLanguage();

  // First-time Admin setup state
  const [adminFullName, setAdminFullName] = useState('');
  const [adminUsername, setAdminUsername] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [adminConfirmPassword, setAdminConfirmPassword] = useState('');

  // Standard sign-in state
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');

  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSetupAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (adminPassword !== adminConfirmPassword) {
      setError(t.errPasswordsMismatch);
      return;
    }
    setSubmitting(true);
    try {
      const res = await portalApi.setupInitialAdmin({
        fullName: adminFullName.trim(),
        username: adminUsername.trim(),
        password: adminPassword,
      });
      onAuthenticated(res.token, res.account);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err.message);
      } else {
        setError('Could not complete admin setup. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!username.trim() || !password) {
      setError(t.errFillUsernamePassword);
      return;
    }
    setSubmitting(true);
    try {
      const res = await portalApi.login(username.trim(), password);
      onAuthenticated(res.token, res.account);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err.message);
      } else {
        setError('Unable to sign in right now. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const ltrInputPad = isRtl ? 'pl-3.5 pr-10 text-right' : 'pl-10 pr-3.5 text-left';
  const ltrPassPad = isRtl ? 'pl-11 pr-10 text-right' : 'pl-10 pr-11 text-left';

  return (
    <div className="min-h-screen bg-[#F5F7FA] flex flex-col">
      {/* Top Header with Prominent Brand Logo + 2 Top Language Buttons */}
      <header className="bg-white border-b border-slate-200/90">
        <div className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 min-h-[76px] sm:min-h-[84px] py-2.5 flex items-center justify-between gap-3">
          <div className="min-w-0 shrink">
            <AlShaheenLogo variant="header" />
          </div>
          <div className="hidden sm:flex shrink-0">
            <LanguageSwitcher />
          </div>
        </div>
        <div className="sm:hidden border-t border-slate-100 bg-slate-50/70 px-3.5 py-2 flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-slate-600">
            {lang === 'ar' ? 'اللغة / Language' : 'Language / اللغة'}
          </span>
          <LanguageSwitcher />
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-8 sm:py-12">
        <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          {/* Primary Auth Card */}
          <section className="lg:col-span-7 bg-white border border-slate-200/90 rounded-2xl shadow-sm p-6 sm:p-8">
            <div className="pb-5 border-b border-slate-100">
              <p className="text-xs font-semibold text-navy-700 mb-1.5">
                {adminConfigured ? t.loginEyebrow : t.setupAdminEyebrow}
              </p>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                {adminConfigured ? t.loginTitle : t.setupAdminTitle}
              </h1>
              <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                {adminConfigured ? t.loginSubtitle : t.setupAdminSubtitle}
              </p>
            </div>

            {!adminConfigured ? (
              <form onSubmit={handleSetupAdmin} className="mt-6 space-y-4">
                <div>
                  <label
                    htmlFor="setup-admin-name"
                    className="block text-sm font-semibold text-slate-800 mb-1.5"
                  >
                    {t.fieldFullName} <span className="text-red-600">*</span>
                  </label>
                  <div className="relative">
                    <User
                      className="w-4 h-4 text-slate-400 absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      id="setup-admin-name"
                      type="text"
                      required
                      value={adminFullName}
                      onChange={(e) => setAdminFullName(e.target.value)}
                      placeholder={t.fieldAdminNamePlaceholder}
                      className="w-full min-h-[46px] ps-10 pe-3.5 py-2.5 text-[15px] rounded-xl border border-slate-300 hover:border-slate-400 focus:border-navy-900 bg-white text-slate-900 placeholder:text-slate-400"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="setup-admin-username"
                    className="block text-sm font-semibold text-slate-800 mb-1.5"
                  >
                    {t.fieldUsername} <span className="text-red-600">*</span>
                  </label>
                  <div className="relative">
                    <UserCog
                      className="w-4 h-4 text-slate-400 absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      id="setup-admin-username"
                      type="text"
                      required
                      autoComplete="username"
                      dir="ltr"
                      value={adminUsername}
                      onChange={(e) => setAdminUsername(e.target.value)}
                      placeholder={t.fieldUsernamePlaceholder}
                      className={`w-full min-h-[46px] ${ltrInputPad} py-2.5 text-[15px] font-mono rounded-xl border border-slate-300 hover:border-slate-400 focus:border-navy-900 bg-white text-slate-900 placeholder:font-sans placeholder:text-slate-400`}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="setup-admin-password"
                      className="block text-sm font-semibold text-slate-800 mb-1.5"
                    >
                      {t.fieldPassword} <span className="text-red-600">*</span>
                    </label>
                    <div className="relative">
                      <Lock
                        className="w-4 h-4 text-slate-400 absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                        aria-hidden="true"
                      />
                      <input
                        id="setup-admin-password"
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={6}
                        autoComplete="new-password"
                        dir="ltr"
                        value={adminPassword}
                        onChange={(e) => setAdminPassword(e.target.value)}
                        placeholder={t.fieldPasswordPlaceholder}
                        className={`w-full min-h-[46px] ${ltrPassPad} py-2.5 text-[15px] rounded-xl border border-slate-300 hover:border-slate-400 focus:border-navy-900 bg-white text-slate-900 placeholder:text-slate-400`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute end-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:text-navy-900 cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="setup-admin-confirm"
                      className="block text-sm font-semibold text-slate-800 mb-1.5"
                    >
                      {t.fieldConfirmPassword} <span className="text-red-600">*</span>
                    </label>
                    <div className="relative">
                      <KeyRound
                        className="w-4 h-4 text-slate-400 absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                        aria-hidden="true"
                      />
                      <input
                        id="setup-admin-confirm"
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={6}
                        autoComplete="new-password"
                        dir="ltr"
                        value={adminConfirmPassword}
                        onChange={(e) => setAdminConfirmPassword(e.target.value)}
                        placeholder={t.fieldConfirmPasswordPlaceholder}
                        className={`w-full min-h-[46px] ${ltrInputPad} py-2.5 text-[15px] rounded-xl border border-slate-300 hover:border-slate-400 focus:border-navy-900 bg-white text-slate-900 placeholder:text-slate-400`}
                      />
                    </div>
                  </div>
                </div>

                {error && (
                  <div
                    role="alert"
                    className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm font-medium text-red-800 flex items-center gap-2"
                  >
                    <AlertCircle className="w-4 h-4 text-red-600 shrink-0" aria-hidden="true" />
                    <span>{error}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  data-testid="setup-admin-submit"
                  className="w-full min-h-[50px] px-6 py-3 rounded-xl bg-navy-900 hover:bg-navy-800 disabled:opacity-60 text-white text-base font-bold inline-flex items-center justify-center gap-2 transition-colors shadow-sm cursor-pointer"
                >
                  <ShieldCheck className="w-5 h-5 shrink-0" aria-hidden="true" />
                  {submitting ? t.btnSaving : t.btnCreateAdmin}
                </button>
              </form>
            ) : (
              <form onSubmit={handleLogin} className="mt-6 space-y-4">
                <div>
                  <label
                    htmlFor="login-username"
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
                      id="login-username"
                      type="text"
                      required
                      autoComplete="username"
                      dir="ltr"
                      value={username}
                      onChange={(e) => {
                        setUsername(e.target.value);
                        if (error) setError('');
                      }}
                      placeholder={t.fieldUsernamePlaceholder}
                      className={`w-full min-h-[48px] ${ltrInputPad} py-2.5 text-[15px] font-mono rounded-xl border border-slate-300 hover:border-slate-400 focus:border-navy-900 bg-white text-slate-900 placeholder:font-sans placeholder:text-slate-400`}
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="login-password"
                    className="block text-sm font-semibold text-slate-800 mb-1.5"
                  >
                    {t.fieldPassword} <span className="text-red-600">*</span>
                  </label>
                  <div className="relative">
                    <Lock
                      className="w-4 h-4 text-slate-400 absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      autoComplete="current-password"
                      dir="ltr"
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (error) setError('');
                      }}
                      placeholder={t.fieldPasswordPlaceholder}
                      className={`w-full min-h-[48px] ${ltrPassPad} py-2.5 text-[15px] rounded-xl border border-slate-300 hover:border-slate-400 focus:border-navy-900 bg-white text-slate-900 placeholder:text-slate-400`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute end-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:text-navy-900 cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {error && (
                  <div
                    role="alert"
                    className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm font-medium text-red-800 flex items-center gap-2"
                  >
                    <AlertCircle className="w-4 h-4 text-red-600 shrink-0" aria-hidden="true" />
                    <span>{error}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  data-testid="login-submit"
                  className="w-full min-h-[50px] px-6 py-3 rounded-xl bg-navy-900 hover:bg-navy-800 disabled:opacity-60 text-white text-base font-bold inline-flex items-center justify-center gap-2 transition-colors shadow-sm cursor-pointer"
                >
                  <Lock className="w-4 h-4 shrink-0" aria-hidden="true" />
                  {submitting ? t.btnSigningIn : t.btnSignIn}
                </button>
              </form>
            )}
          </section>

          {/* Clean 3-Tier Hierarchy Overview Card (matching the user's sketch) */}
          <aside className="lg:col-span-5 bg-white border border-slate-200/90 rounded-2xl p-6 sm:p-7">
            <h2 className="text-base font-bold text-slate-900 pb-4 border-b border-slate-100">
              {t.loginHierarchyHintTitle}
            </h2>

            <ol className="mt-5 space-y-4">
              <li className="flex items-start gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-navy-900 text-white flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-5 h-5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-slate-900">1. {t.roleAdmin}</p>
                  <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                    {t.loginHierarchyAdminDesc}
                  </p>
                </div>
              </li>

              <li className="ps-5 border-s-2 border-slate-200 ms-5">
                <div className="flex items-start gap-3.5">
                  <div className="w-10 h-10 rounded-xl bg-navy-50 text-navy-900 border border-navy-200 flex items-center justify-center shrink-0">
                    <Users className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-900">2. {t.roleUser}</p>
                    <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                      {t.loginHierarchyUserDesc}
                    </p>
                  </div>
                </div>
              </li>

              <li className="ps-5 border-s-2 border-emerald-200 ms-10">
                <div className="flex items-start gap-3.5">
                  <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center justify-center shrink-0">
                    <Building2 className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-900">3. {t.roleClient}</p>
                    <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                      {t.loginHierarchyClientDesc}
                    </p>
                  </div>
                </div>
              </li>
            </ol>
          </aside>
        </div>
      </main>

      <footer className="bg-white border-t border-slate-200 py-5 px-4 text-center text-xs text-slate-500">
        <p className="font-semibold text-slate-700">
          {t.firmName} · {t.firmLocation}
        </p>
        <p className="mt-0.5">{t.footerSubline}</p>
      </footer>
    </div>
  );
};
