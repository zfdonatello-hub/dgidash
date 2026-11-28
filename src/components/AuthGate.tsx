import { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  Eye,
  EyeOff,
  Globe,
  Lock,
  LogOut,
  Moon,
  ShieldCheck,
  Sun,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import { useDgi } from '../context/DgiContext';
import type { Language } from '../lib/i18n';
import { formatRoleLabel } from '../lib/kpi';
import { DgiEmblem, DgiLanguageLogo } from './DgiEmblem';

const LOGIN_COPY: Record<
  Language,
  {
    headerOrg: string;
    eyebrow: string;
    heroTitle: string;
    heroDesc: string;
    loginTab: string;
    registerTab: string;
    fullNamePlaceholder: string;
    emailPlaceholder: string;
    accessCodeLabel: string;
    connecting: string;
    creating: string;
    createAccount: string;
    firstAdminHint: string;
    footerOrg: string;
    copyrightText: string;
    footerSecurity: string;
    pendingDesc: string;
    displayNameLabel: string;
    identifierLabel: string;
    currentStatusLabel: string;
    languageAria: string;
    darkTitle: string;
    lightTitle: string;
    showPassword: string;
    hidePassword: string;
  }
> = {
  fr: {
    headerOrg: 'Direction Générale des Impôts',
    eyebrow: 'Portail National de Statistiques Fiscales',
    heroTitle: 'Accès au Portail Statistique',
    heroDesc: 'Identifiez-vous pour accéder à la saisie et au pilotage des indicateurs fiscaux.',
    loginTab: 'Connexion',
    registerTab: 'Nouveau compte',
    fullNamePlaceholder: 'Nom complet',
    emailPlaceholder: 'identifiant@dgi.dz',
    accessCodeLabel: 'Mot de passe',
    connecting: 'Connexion...',
    creating: 'Création...',
    createAccount: 'Créer le compte administrateur',
    firstAdminHint: 'Aucun compte configuré : ce premier compte initialisera l’administration centrale.',
    footerOrg: 'Direction Générale des Impôts — Algérie',
    copyrightText: `© ${new Date().getFullYear()} Direction Générale des Impôts — Algérie. Tous droits réservés.`,
    footerSecurity: 'Contrôle d’accès RBAC · Session sécurisée',
    pendingDesc:
      'Votre compte a bien été enregistré, mais son rôle n’a pas encore été activé. Veuillez contacter l’administration centrale pour activer votre accès et attribuer votre périmètre.',
    displayNameLabel: 'Nom affiché',
    identifierLabel: 'Identifiant',
    currentStatusLabel: 'Statut actuel',
    languageAria: 'Langue',
    darkTitle: 'Mode sombre',
    lightTitle: 'Mode clair',
    showPassword: 'Afficher',
    hidePassword: 'Masquer',
  },
  ar: {
    headerOrg: 'المديرية العامة للضرائب',
    eyebrow: 'البوابة الوطنية للإحصاءات الجبائية',
    heroTitle: 'الدخول إلى البوابة الإحصائية',
    heroDesc: 'سجّل الدخول للوصول إلى إدخال وقيادة المؤشرات الجبائية.',
    loginTab: 'تسجيل الدخول',
    registerTab: 'حساب جديد',
    fullNamePlaceholder: 'الاسم الكامل',
    emailPlaceholder: 'identifiant@dgi.dz',
    accessCodeLabel: 'كلمة المرور',
    connecting: 'جاري الدخول...',
    creating: 'جاري الإنشاء...',
    createAccount: 'إنشاء حساب المسؤول',
    firstAdminHint: 'لا يوجد أي حساب حالياً: سيُنشئ هذا الحساب الأول الإدارة المركزية.',
    footerOrg: 'المديرية العامة للضرائب — الجزائر',
    copyrightText: `© ${new Date().getFullYear()} المديرية العامة للضرائب — الجزائر. جميع الحقوق محفوظة.`,
    footerSecurity: 'التحكم في الوصول RBAC · جلسة آمنة',
    pendingDesc:
      'تم تسجيل حسابك بنجاح، ولكن لم يتم تفعيل دوره بعد. يرجى التواصل مع الإدارة المركزية لتفعيل حسابك وتحديد نطاقك الإقليمي.',
    displayNameLabel: 'الاسم الظاهر',
    identifierLabel: 'المعرّف',
    currentStatusLabel: 'الحالة الحالية',
    languageAria: 'اللغة',
    darkTitle: 'الوضع الداكن',
    lightTitle: 'الوضع الفاتح',
    showPassword: 'إظهار',
    hidePassword: 'إخفاء',
  },
  en: {
    headerOrg: 'General Directorate of Taxes',
    eyebrow: 'National Tax Statistics Portal',
    heroTitle: 'Sign in to the Portal',
    heroDesc: 'Authenticate to access statistical entry and tax indicator dashboards.',
    loginTab: 'Sign In',
    registerTab: 'New account',
    fullNamePlaceholder: 'Full name',
    emailPlaceholder: 'username@dgi.dz',
    accessCodeLabel: 'Password',
    connecting: 'Signing in...',
    creating: 'Creating...',
    createAccount: 'Create administrator account',
    firstAdminHint: 'No account exists yet: this first account initializes central administration.',
    footerOrg: 'General Directorate of Taxes — Algeria',
    copyrightText: `© ${new Date().getFullYear()} General Directorate of Taxes — Algeria. All rights reserved.`,
    footerSecurity: 'RBAC access control · Secure session',
    pendingDesc:
      'Your account has been registered, but its role is not active yet. Please contact central administration to activate your access and assign your scope.',
    displayNameLabel: 'Display name',
    identifierLabel: 'Identifier',
    currentStatusLabel: 'Current status',
    languageAria: 'Language',
    darkTitle: 'Dark mode',
    lightTitle: 'Light mode',
    showPassword: 'Show',
    hidePassword: 'Hide',
  },
};

export function AuthGate({ children }: { children: React.ReactNode }) {
  const {
    authReady,
    profile,
    canRegisterFirstAccount,
    loginWithEmail,
    registerAccount,
    logout,
    authError,
    language,
    setLanguage,
    t,
    theme,
    toggleTheme,
  } = useDgi();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [displayName, setDisplayName] = useState<string>('');
  const [busy, setBusy] = useState<boolean>(false);
  const [langMenuOpen, setLangMenuOpen] = useState<boolean>(false);
  const langMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!canRegisterFirstAccount && mode !== 'login') {
      setMode('login');
    }
  }, [canRegisterFirstAccount, mode]);

  useEffect(() => {
    if (!langMenuOpen) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (langMenuRef.current && !langMenuRef.current.contains(event.target as Node)) {
        setLangMenuOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setLangMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [langMenuOpen]);

  const copy = LOGIN_COPY[language];
  const isRtl = language === 'ar';

  if (!authReady) {
    return (
      <div
        className={`min-h-screen bg-slate-50 flex items-center justify-center p-6 ${isRtl ? 'rtl' : 'ltr'}`}
        dir={isRtl ? 'rtl' : 'ltr'}
      >
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-8">
          <div className="flex items-center gap-3 mb-6">
            <DgiEmblem className="w-9 h-9" />
            <div>
              <div className="h-4 w-40 bg-slate-200 rounded mb-1.5" />
              <div className="h-3 w-28 bg-slate-100 rounded" />
            </div>
          </div>
          <div className="space-y-3">
            <div className="h-3 w-full bg-slate-100 rounded" />
            <div className="h-3 w-4/5 bg-slate-100 rounded" />
            <div className="h-10 w-full bg-slate-200 rounded-lg mt-4" />
          </div>
        </div>
      </div>
    );
  }

  if (!profile) {
    const activeMode = canRegisterFirstAccount ? mode : 'login';

    const handleSubmit = async (e: React.FormEvent) => {
      e.preventDefault();
      setBusy(true);
      try {
        if (activeMode === 'login') {
          await loginWithEmail(email, password);
        } else {
          await registerAccount(email, password, displayName);
        }
      } catch {
        // Displayed via authError
      } finally {
        setBusy(false);
      }
    };

    return (
      <div
        className={`min-h-screen bg-slate-50 flex flex-col justify-between p-6 lg:p-10 pb-20 lg:pb-20 ${isRtl ? 'rtl' : 'ltr'}`}
        dir={isRtl ? 'rtl' : 'ltr'}
      >
        {/* Top Institutional Header */}
        <header className="max-w-5xl w-full mx-auto flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-5">
          <div className="flex items-center min-w-0">
            <DgiLanguageLogo className="h-11 sm:h-13 w-auto max-w-full" />
          </div>
          <div className="flex items-center gap-3 shrink-0 ms-auto">
            {/* Language Dropdown Menu */}
            <div className="relative" ref={langMenuRef}>
              <button
                type="button"
                onClick={() => setLangMenuOpen((open) => !open)}
                aria-haspopup="menu"
                aria-expanded={langMenuOpen}
                aria-label={copy.languageAria}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer"
              >
                <Globe className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
                <span className="uppercase">{language === 'ar' ? 'AR' : language}</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-slate-400 transition-transform ${langMenuOpen ? 'rotate-180' : ''}`}
                />
              </button>

              {langMenuOpen && (
                <div
                  role="menu"
                  className="absolute end-0 mt-1.5 w-40 bg-white border border-slate-200 rounded-lg shadow-lg py-1 z-50"
                >
                  {(
                    [
                      { id: 'fr', label: 'Français' },
                      { id: 'ar', label: 'العربية' },
                      { id: 'en', label: 'English' },
                    ] as const
                  ).map((lang) => {
                    const selected = language === lang.id;
                    return (
                      <button
                        key={lang.id}
                        type="button"
                        role="menuitemradio"
                        aria-checked={selected}
                        onClick={() => {
                          setLanguage(lang.id as Language);
                          setLangMenuOpen(false);
                        }}
                        className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-xs transition-colors cursor-pointer ${
                          selected
                            ? 'bg-emerald-50 text-emerald-800 font-semibold'
                            : 'text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <span>{lang.label}</span>
                        {selected && <Check className="w-3.5 h-3.5 text-emerald-700 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={toggleTheme}
              title={theme === 'dark' ? copy.lightTitle : copy.darkTitle}
              aria-label={theme === 'dark' ? copy.lightTitle : copy.darkTitle}
              className="inline-flex items-center justify-center p-1.5 text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer"
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4 text-amber-400" />
              ) : (
                <Moon className="w-4 h-4 text-slate-600" />
              )}
            </button>
          </div>
        </header>

        {/* Centered Focused Authentication Card */}
        <main className="w-full max-w-md mx-auto my-auto py-8">
          <div className="text-center mb-6 space-y-1.5">
            <p className="text-xs font-semibold text-emerald-700 tracking-wide">
              {copy.eyebrow}
            </p>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              {copy.heroTitle}
            </h1>
            <p className="text-xs text-slate-600">
              {copy.heroDesc}
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl shadow-xs p-7">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
              <div className="flex items-center gap-2 text-slate-900">
                <Lock className="w-4 h-4 text-emerald-700" />
                <h2 className="text-base font-semibold">{t('loginTitle')}</h2>
              </div>

              {canRegisterFirstAccount && (
                <div className="flex items-center p-1 bg-slate-100 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setMode('login')}
                    className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      activeMode === 'login'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {copy.loginTab}
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode('register')}
                    className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      activeMode === 'register'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {copy.registerTab}
                  </button>
                </div>
              )}
            </div>

            {authError && (
              <div className="mb-4 p-3 rounded-lg border border-red-200 bg-red-50 text-xs text-red-700">
                {authError}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {activeMode === 'register' && (
                <>
                  <div className="p-3 rounded-lg border border-emerald-200 bg-emerald-50 text-xs text-emerald-800">
                    {copy.firstAdminHint}
                  </div>
                  <div>
                    <label htmlFor="auth-name" className="block text-xs font-medium text-slate-700 mb-1">
                      {t('fullName')}
                    </label>
                    <input
                      id="auth-name"
                      type="text"
                      required
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder={copy.fullNamePlaceholder}
                      className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                    />
                  </div>
                </>
              )}

              <div>
                <label htmlFor="auth-email" className="block text-xs font-medium text-slate-700 mb-1">
                  {t('emailLabel')}
                </label>
                <input
                  id="auth-email"
                  type="email"
                  required
                  autoComplete="email"
                  dir="ltr"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={copy.emailPlaceholder}
                  className="w-full h-10 px-3 text-sm font-mono bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>

              <div>
                <label htmlFor="auth-password" className="block text-xs font-medium text-slate-700 mb-1">
                  {copy.accessCodeLabel}
                </label>
                <div className="relative">
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    autoComplete={activeMode === 'login' ? 'current-password' : 'new-password'}
                    dir="ltr"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full h-10 ps-3 pe-10 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? copy.hidePassword : copy.showPassword}
                    className="absolute inset-y-0 end-0 px-3 flex items-center text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={busy}
                className="w-full flex items-center justify-center gap-2.5 px-4 py-2.5 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
              >
                {activeMode === 'login' ? (
                  <>
                    <ShieldCheck className="w-4 h-4" />
                    {busy ? copy.connecting : t('signIn')}
                  </>
                ) : (
                  <>
                    <UserPlus className="w-4 h-4" />
                    {busy ? copy.creating : copy.createAccount}
                  </>
                )}
              </button>
            </form>
          </div>
        </main>

        <footer className="fixed bottom-0 inset-x-0 z-30 bg-white border-t border-slate-200 px-6 lg:px-10 py-3 no-print">
          <div className="max-w-5xl w-full mx-auto flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
            <span>{copy.copyrightText}</span>
            <span className="hidden sm:inline">{copy.footerSecurity}</span>
          </div>
        </footer>
      </div>
    );
  }

  if (!profile.active || profile.role === 'pending') {
    const isDeactivated = !profile.active && profile.role !== 'pending';
    const statusTitle = isDeactivated
      ? language === 'ar'
        ? 'تم تعطيل الحساب'
        : language === 'en'
          ? 'Account deactivated'
          : 'Compte désactivé'
      : t('unauthorized');
    const statusMessage = isDeactivated
      ? language === 'ar'
        ? 'تم تعطيل حسابك من طرف المسؤول. يرجى التواصل مع الإدارة لإعادة التفعيل.'
        : language === 'en'
          ? 'Your account has been deactivated by an administrator. Please contact central administration to restore access.'
          : 'Votre compte a été désactivé par un administrateur. Contactez l’administration centrale pour réactiver votre accès.'
      : copy.pendingDesc;

    return (
      <div
        className={`min-h-screen bg-slate-50 flex items-center justify-center p-6 ${isRtl ? 'rtl' : 'ltr'}`}
        dir={isRtl ? 'rtl' : 'ltr'}
      >
        <div className="max-w-lg w-full bg-white border border-slate-200 rounded-xl p-8">
          <div className="mb-5 space-y-3">
            <DgiLanguageLogo className="h-11 w-auto max-w-full" />
            <div>
              <h1 className="text-lg font-semibold text-slate-900">{statusTitle}</h1>
              <p className="text-xs text-slate-500">{copy.footerOrg}</p>
            </div>
          </div>

          <p className="text-sm text-slate-600 leading-relaxed mb-6">
            {statusMessage}
          </p>

          <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-2 text-xs mb-6">
            <div className="flex items-center justify-between gap-4">
              <span className="text-slate-500">{copy.displayNameLabel}</span>
              <span className="font-medium text-slate-900">{profile.displayName}</span>
            </div>
            <div className="flex items-center justify-between gap-4">
              <span className="text-slate-500">{copy.identifierLabel}</span>
              <span className="font-mono text-slate-900" dir="ltr">{profile.email}</span>
            </div>
            <div className="flex items-center justify-between gap-4">
              <span className="text-slate-500">{copy.currentStatusLabel}</span>
              <span
                className={`inline-flex items-center gap-1.5 font-medium ${
                  isDeactivated ? 'text-red-700' : 'text-amber-700'
                }`}
              >
                <UserCheck className="w-3.5 h-3.5" />
                {isDeactivated
                  ? language === 'ar'
                    ? 'معطّل'
                    : language === 'en'
                      ? 'Deactivated'
                      : 'Désactivé'
                  : formatRoleLabel(profile.role, language)}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void logout()}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            {t('logout')}
          </button>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
