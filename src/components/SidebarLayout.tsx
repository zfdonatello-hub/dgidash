import { useEffect, useRef, useState } from 'react';
import {
  Activity,
  BarChart3,
  Check,
  ChevronDown,
  FilePlus2,
  Globe,
  KeyRound,
  LogOut,
  Map as MapIcon,
  Menu,
  MessageSquare,
  Moon,
  Settings2,
  Sun,
  X,
} from 'lucide-react';
import { useDgi } from '../context/DgiContext';
import { formatRoleLabel } from '../lib/kpi';
import type { ActiveWorkspace } from '../types/dgi';
import type { Language } from '../lib/i18n';
import { ChangePasswordModal } from './ChangePasswordModal';
import { DgiLanguageLogo } from './DgiEmblem';
import { GlobalSearchBar } from './GlobalSearchBar';

interface NavItemConfig {
  id: ActiveWorkspace;
  labelKey: 'navDg' | 'navMap' | 'navAgent' | 'navAdmin' | 'navActivity' | 'navMessages';
  icon: typeof BarChart3;
  allowedRoles: string[];
}

const NAV_ITEMS: NavItemConfig[] = [
  {
    id: 'dg',
    labelKey: 'navDg',
    icon: BarChart3,
    allowedRoles: ['dg', 'admin'],
  },
  {
    id: 'carte',
    labelKey: 'navMap',
    icon: MapIcon,
    allowedRoles: ['dg', 'admin'],
  },
  {
    id: 'agent',
    labelKey: 'navAgent',
    icon: FilePlus2,
    allowedRoles: ['agent', 'admin'],
  },
  {
    id: 'admin',
    labelKey: 'navAdmin',
    icon: Settings2,
    allowedRoles: ['admin'],
  },
  {
    id: 'activity',
    labelKey: 'navActivity',
    icon: Activity,
    allowedRoles: ['admin'],
  },
  {
    id: 'messages',
    labelKey: 'navMessages',
    icon: MessageSquare,
    allowedRoles: ['agent', 'admin'],
  },
];

export function SidebarLayout({ children }: { children: React.ReactNode }) {
  const { profile, activeWorkspace, setActiveWorkspace, logout, dris, diws, units, unreadMessagesCount, language, setLanguage, theme, toggleTheme, t, locDri, locDiw, locUnit } = useDgi();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [langMenuOpen, setLangMenuOpen] = useState(false);
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);
  const langMenuRef = useRef<HTMLDivElement>(null);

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

  if (!profile) return null;

  const visibleNav = NAV_ITEMS.filter((item) => item.allowedRoles.includes(profile.role));

  const driObj = profile.driId ? dris.find((d) => d.id === profile.driId) : null;
  const diwObj = profile.diwId ? diws.find((d) => d.id === profile.diwId) : null;
  const unitObj = profile.unitId ? units.find((u) => u.id === profile.unitId) : null;
  const driName = driObj ? locDri(driObj) : '';
  const diwName = diwObj ? locDiw(diwObj) : '';
  const unitName = unitObj ? locUnit(unitObj) : '';
  const scopeLabel = unitName || diwName || driName || t('nationalScope');

  const activeItem = NAV_ITEMS.find((i) => i.id === activeWorkspace) ?? visibleNav[0];

  const handleSelectWorkspace = (id: ActiveWorkspace) => {
    setActiveWorkspace(id);
    setMobileOpen(false);
  };

  const getNavLabel = (item: NavItemConfig) => {
    if (item.id === 'messages') {
      if (profile.role === 'admin') {
        return language === 'ar' ? 'رسائل الأعوان' : language === 'en' ? 'Agent Inbox' : 'Messagerie Agents';
      }
      return language === 'ar'
        ? 'مراسلة المسؤول'
        : language === 'en'
          ? 'Message Admin'
          : 'Écrire à l’Administrateur';
    }
    return t(item.labelKey);
  };

  return (
    <div id="dgi-app-shell" className={`min-h-screen bg-slate-50 flex ${language === 'ar' ? 'rtl' : 'ltr'}`} dir={language === 'ar' ? 'rtl' : 'ltr'}>
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 bg-white border-r border-slate-200 no-print">
        <div className="h-16 px-3 flex items-center justify-center border-b border-slate-200">
          <DgiLanguageLogo className="w-full h-11" />
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1" aria-label="Navigation principale">
          {visibleNav.map((item) => {
            const Icon = item.icon;
            const isActive = activeWorkspace === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectWorkspace(item.id)}
                className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  isActive
                    ? 'bg-emerald-50 text-emerald-800'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-emerald-700' : 'text-slate-400'}`} />
                  <span className="truncate">{getNavLabel(item)}</span>
                </span>
                {item.id === 'messages' && unreadMessagesCount > 0 && (
                  <span className="font-mono tabular-nums text-xs font-semibold text-emerald-700 shrink-0">
                    {unreadMessagesCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <div className="relative w-72 max-w-[85vw] bg-white h-full flex flex-col border-r border-slate-200">
            <div className="h-16 px-3 flex items-center justify-between gap-2 border-b border-slate-200">
              <DgiLanguageLogo className="h-11 flex-1 min-w-0" />
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="p-2 text-slate-500 hover:text-slate-900 rounded-lg"
                aria-label="Fermer le menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <nav className="flex-1 px-3 py-4 space-y-1">
              {visibleNav.map((item) => {
                const Icon = item.icon;
                const isActive = activeWorkspace === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectWorkspace(item.id)}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 text-sm font-medium rounded-lg ${
                      isActive ? 'bg-emerald-50 text-emerald-800' : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="w-4 h-4" />
                      <span>{getNavLabel(item)}</span>
                    </span>
                    {item.id === 'messages' && unreadMessagesCount > 0 && (
                      <span className="font-mono tabular-nums text-xs font-semibold text-emerald-700 shrink-0">
                        {unreadMessagesCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="min-h-16 bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-8 py-2 flex flex-wrap items-center justify-between gap-3 sm:gap-6 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-lg"
              aria-label="Ouvrir la navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-500 whitespace-nowrap hidden xl:inline">{t('dgiTitle')}</span>
              <span className="text-slate-300 hidden xl:inline">/</span>
              <span className="font-semibold text-slate-900 truncate hidden md:inline">
                {activeItem ? getNavLabel(activeItem) : ''}
              </span>
            </div>
          </div>

          <GlobalSearchBar />

          <div className="flex items-center gap-3 sm:gap-4 shrink-0 ms-auto">
            {/* Language Dropdown Menu */}
            <div className="relative" ref={langMenuRef}>
              <button
                type="button"
                onClick={() => setLangMenuOpen((open) => !open)}
                aria-haspopup="menu"
                aria-expanded={langMenuOpen}
                aria-label="Langue"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer"
              >
                <Globe className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
                <span className="uppercase">{language === 'ar' ? 'AR' : language}</span>
                <ChevronDown className={`w-3.5 h-3.5 text-slate-400 transition-transform ${langMenuOpen ? 'rotate-180' : ''}`} />
              </button>

              {langMenuOpen && (
                <div
                  role="menu"
                  className="absolute end-0 mt-1.5 w-40 bg-white border border-slate-200 rounded-lg shadow-lg py-1 z-50"
                >
                  {(
                    [
                      { id: 'fr', label: 'Français', short: 'FR' },
                      { id: 'ar', label: 'العربية', short: 'AR' },
                      { id: 'en', label: 'English', short: 'EN' },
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

            {/* Theme Toggle (Light / Dark) */}
            <button
              type="button"
              onClick={toggleTheme}
              title={theme === 'dark' ? 'Mode clair' : 'Mode sombre'}
              aria-label={theme === 'dark' ? 'Activer le mode clair' : 'Activer le mode sombre'}
              className="inline-flex items-center justify-center p-1.5 text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer"
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4 text-amber-400" />
              ) : (
                <Moon className="w-4 h-4 text-slate-600" />
              )}
            </button>

            <span className="hidden sm:inline h-5 w-px bg-slate-200" aria-hidden="true" />

            {/* User Profile */}
            <div className="hidden md:flex flex-col text-right rtl:text-left leading-tight max-w-[220px]">
              <span className="text-xs font-semibold text-slate-900 truncate">
                {profile.displayName}
              </span>
              <span className="text-[11px] text-slate-500 truncate">
                {formatRoleLabel(profile.role, language)} · {scopeLabel}
              </span>
            </div>

            {/* Change Password Button */}
            <button
              type="button"
              onClick={() => setPasswordModalOpen(true)}
              title={
                language === 'ar'
                  ? 'تغيير كلمة المرور'
                  : language === 'en'
                    ? 'Change password'
                    : 'Changer mon mot de passe'
              }
              aria-label={
                language === 'ar'
                  ? 'تغيير كلمة المرور'
                  : language === 'en'
                    ? 'Change password'
                    : 'Changer mon mot de passe'
              }
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <KeyRound className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
              <span className="hidden xl:inline">
                {language === 'ar'
                  ? 'كلمة المرور'
                  : language === 'en'
                    ? 'Password'
                    : 'Mot de passe'}
              </span>
            </button>

            {/* Logout Button */}
            <button
              type="button"
              onClick={() => void logout()}
              title={t('logout')}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5 text-slate-500" />
              <span className="hidden sm:inline">{t('logout')}</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 pb-20 sm:pb-16 max-w-[1440px] w-full mx-auto">
          {children}
        </main>

        <footer className="fixed bottom-0 start-0 end-0 lg:start-64 z-30 bg-white border-t border-slate-200 px-4 sm:px-6 lg:px-8 py-2.5 no-print">
          <div className="max-w-[1440px] w-full mx-auto flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
            <span>
              {language === 'ar'
                ? `© ${new Date().getFullYear()} المديرية العامة للضرائب — الجزائر. جميع الحقوق محفوظة.`
                : language === 'en'
                  ? `© ${new Date().getFullYear()} General Directorate of Taxes — Algeria. All rights reserved.`
                  : `© ${new Date().getFullYear()} Direction Générale des Impôts — Algérie. Tous droits réservés.`}
            </span>
            <span className="hidden sm:inline">
              {t('ministry')}
            </span>
          </div>
        </footer>
      </div>

      <ChangePasswordModal
        open={passwordModalOpen}
        onClose={() => setPasswordModalOpen(false)}
      />
    </div>
  );
}
