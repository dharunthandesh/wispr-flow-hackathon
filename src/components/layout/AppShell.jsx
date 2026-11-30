import React, { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Bell,
  CalendarClock,
  ClipboardList,
  Database,
  FileCheck2,
  Globe,
  Home,
  Languages,
  LogOut,
  Menu,
  Mic,
  RefreshCw,
  Shield,
  Sliders,
  Users,
  UserCheck,
  VolumeX,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { t } from '../../i18n/translations.js';
import { ROLES, canAccessModule } from '../../models/domain.js';

const MODULE_META = [
  // Worker (9)
  { id: 'overview', group: 'worker', icon: Home },
  { id: 'voice', group: 'worker', icon: Mic },
  { id: 'households', group: 'worker', icon: Users },
  { id: 'profile', group: 'worker', icon: UserCheck },
  { id: 'visits', group: 'worker', icon: ClipboardList },
  { id: 'followups', group: 'worker', icon: CalendarClock },
  { id: 'referrals', group: 'worker', icon: AlertTriangle },
  { id: 'reports', group: 'worker', icon: BarChart3 },
  { id: 'sync', group: 'worker', icon: RefreshCw },
  // Supervisor (8)
  { id: 'sup_dashboard', group: 'supervisor', icon: Activity },
  { id: 'sup_workers', group: 'supervisor', icon: UserCheck },
  { id: 'sup_households', group: 'supervisor', icon: Users },
  { id: 'sup_referrals', group: 'supervisor', icon: AlertTriangle },
  { id: 'sup_followups', group: 'supervisor', icon: CalendarClock },
  { id: 'sup_analytics', group: 'supervisor', icon: BarChart3 },
  { id: 'sup_quality', group: 'supervisor', icon: FileCheck2 },
  { id: 'sup_audit', group: 'supervisor', icon: Shield },
  // Admin (7)
  { id: 'adm_users', group: 'admin', icon: Users },
  { id: 'adm_roles', group: 'admin', icon: Shield },
  { id: 'adm_languages', group: 'admin', icon: Globe },
  { id: 'adm_risk_rules', group: 'admin', icon: Sliders },
  { id: 'adm_programme', group: 'admin', icon: ClipboardList },
  { id: 'adm_health', group: 'admin', icon: Database },
  { id: 'adm_sync', group: 'admin', icon: RefreshCw },
];

export default function AppShell({
  lang,
  session,
  activeModule,
  onNavigate,
  onToggleLanguage,
  onSignOut,
  isOnline,
  isListening,
  isSpeaking,
  pendingSyncCount,
  notificationsCount,
  voiceUnavailableInfo,
  onDismissVoiceBanner,
  children,
}) {
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const role = session?.role || ROLES.WORKER;
  const accessibleModules = MODULE_META.filter((m) => canAccessModule(role, m.id));

  const mobileBottomItems =
    role === ROLES.WORKER
      ? [
          { id: 'overview', label: t(lang, 'navHome'), icon: Home },
          { id: 'voice', label: t(lang, 'navRecord'), icon: Mic },
          { id: 'households', label: t(lang, 'navHouseholds'), icon: Users },
          { id: 'reports', label: t(lang, 'navReports'), icon: BarChart3 },
        ]
      : accessibleModules.slice(0, 4).map((m) => ({
          id: m.id,
          label: t(lang, `modules.${m.id}`),
          icon: m.icon,
        }));

  const handleNav = (modId) => {
    onNavigate(modId);
    setMobileDrawerOpen(false);
  };

  return (
    <div className="min-h-screen bg-[#F6F8F6] text-[#17251D] flex">
      {/* DESKTOP FIXED SIDEBAR */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-white border-r border-[#E2EAE5] z-30 no-print">
        <div className="h-16 px-5 border-b border-[#E2EAE5] flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-[#145A32] text-white flex items-center justify-center shrink-0">
            <Activity className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-bold text-[#17251D] truncate">{t(lang, 'appName')}</p>
            <p className="text-[11px] font-medium text-[#718078] truncate">
              {t(lang, `roles.${role}`)}
            </p>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1" aria-label="Sidebar navigation">
          {accessibleModules.map((mod) => {
            const Icon = mod.icon;
            const active = activeModule === mod.id;
            return (
              <button
                key={mod.id}
                type="button"
                data-testid={`sidebar-${mod.id}`}
                onClick={() => handleNav(mod.id)}
                className={`w-full px-3 py-2.5 rounded-xl text-left text-sm font-semibold flex items-center gap-3 transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#EAF5EE] text-[#145A32]'
                    : 'text-[#4B5B52] hover:bg-[#F6F8F6] hover:text-[#17251D]'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#145A32]' : 'text-[#718078]'}`} />
                <span className="truncate">{t(lang, `modules.${mod.id}`)}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#E2EAE5] space-y-2">
          <div className="px-3 py-2 rounded-xl bg-[#F6F8F6] text-xs">
            <p className="font-semibold text-[#17251D] truncate">{session?.fullName}</p>
            <p className="text-[#718078] truncate">
              {session?.authMode === 'backend_jwt'
                ? t(lang, 'backendConnected')
                : t(lang, 'localModeBadge')}
            </p>
          </div>
          <button
            type="button"
            onClick={onSignOut}
            data-testid="desktop-signout-btn"
            className="w-full px-3 py-2 rounded-xl text-xs font-semibold text-[#718078] hover:text-[#D93636] hover:bg-red-50 flex items-center gap-2 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>{t(lang, 'signOut')}</span>
          </button>
        </div>
      </aside>

      {/* MAIN COLUMN */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* TOP BAR (Responsive for Desktop & Mobile) */}
        <header className="sticky top-0 z-20 bg-white lg:border-b border-b border-[#E2EAE5] no-print">
          <div className="max-w-7xl mx-auto px-4 lg:px-6 h-16 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(true)}
                aria-label="Open menu"
                className="lg:hidden min-h-[44px] w-10 h-10 rounded-lg border border-[#E2EAE5] flex items-center justify-center text-[#17251D] cursor-pointer"
              >
                <Menu className="w-5 h-5" />
              </button>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h1 className="text-base lg:text-lg font-bold text-[#17251D] truncate">
                    {t(lang, `modules.${activeModule}`)}
                  </h1>
                  {isListening && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#EAF5EE] text-[#145A32] text-xs font-bold animate-pulse">
                      <Mic className="w-3 h-3" />
                      {t(lang, 'listening')}
                    </span>
                  )}
                  {!isListening && isSpeaking && (
                    <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-stone-100 text-[#17251D] text-xs font-semibold">
                      {t(lang, 'speaking')}
                    </span>
                  )}
                </div>
                <p className="text-xs text-[#718078] truncate hidden sm:block">
                  {session?.fullName} • {session?.district}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <span
                className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${
                  isOnline ? 'bg-[#EAF5EE] text-[#145A32]' : 'bg-amber-50 text-[#B45309]'
                }`}
              >
                {isOnline ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
                <span>{isOnline ? t(lang, 'online') : t(lang, 'offline')}</span>
              </span>

              {pendingSyncCount > 0 && (
                <button
                  type="button"
                  onClick={() => role === ROLES.WORKER && handleNav('sync')}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-50 text-[#B45309] text-xs font-bold cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span className="tabular-nums">{pendingSyncCount}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => handleNav(role === ROLES.WORKER ? 'referrals' : 'sup_referrals')}
                className="relative min-h-[40px] w-10 h-10 rounded-lg border border-[#E2EAE5] flex items-center justify-center text-[#4B5B52] hover:bg-[#F6F8F6] cursor-pointer"
                aria-label="Notifications"
              >
                <Bell className="w-4 h-4" />
                {notificationsCount > 0 && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#D93636] text-white text-[10px] font-bold flex items-center justify-center">
                    {notificationsCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={onToggleLanguage}
                data-testid="toggle-language-btn"
                aria-label={t(lang, 'switchLanguageLabel')}
                className="min-h-[40px] px-3 rounded-lg border border-[#DCE5DF] bg-[#EAF5EE] text-[#145A32] font-bold text-xs flex items-center gap-1.5 cursor-pointer"
              >
                <Languages className="w-4 h-4" />
                <span>{t(lang, 'switchLanguage')}</span>
              </button>
            </div>
          </div>

          {voiceUnavailableInfo && (
            <div className="bg-amber-50 border-t border-amber-200 px-4 py-2">
              <div className="max-w-7xl mx-auto flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs text-[#92400E]">
                  <VolumeX className="w-4 h-4 shrink-0" />
                  <span className="font-semibold">{t(lang, 'voiceUnavailableBanner')}:</span>
                  <span className="font-bold text-[#17251D]">{voiceUnavailableInfo.text}</span>
                </div>
                <button
                  type="button"
                  onClick={onDismissVoiceBanner}
                  className="px-2 py-1 text-xs font-bold rounded bg-amber-200 text-[#17251D] cursor-pointer"
                >
                  OK
                </button>
              </div>
            </div>
          )}
        </header>

        {/* CONTENT AREA */}
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 lg:px-6 py-5 pb-24 lg:pb-8">
          {children}
        </main>
      </div>

      {/* MOBILE DRAWER FOR FULL MODULE ACCESS */}
      {mobileDrawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div
            className="fixed inset-0 bg-black/40"
            onClick={() => setMobileDrawerOpen(false)}
          />
          <div className="relative w-72 max-w-[85vw] bg-white h-full flex flex-col z-10 shadow-xl">
            <div className="h-16 px-4 border-b border-[#E2EAE5] flex items-center justify-between">
              <span className="font-bold text-[#145A32]">{t(lang, 'appName')}</span>
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                className="p-2 rounded-lg text-[#718078]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-3 space-y-1">
              {accessibleModules.map((mod) => {
                const Icon = mod.icon;
                const active = activeModule === mod.id;
                return (
                  <button
                    key={mod.id}
                    type="button"
                    onClick={() => handleNav(mod.id)}
                    className={`w-full min-h-[48px] px-3 rounded-xl text-left text-sm font-semibold flex items-center gap-3 ${
                      active ? 'bg-[#EAF5EE] text-[#145A32]' : 'text-[#17251D]'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{t(lang, `modules.${mod.id}`)}</span>
                  </button>
                );
              })}
            </div>
            <div className="p-4 border-t border-[#E2EAE5]">
              <button
                type="button"
                onClick={onSignOut}
                className="w-full min-h-[48px] rounded-xl bg-red-50 text-[#D93636] font-bold text-sm flex items-center justify-center gap-2"
              >
                <LogOut className="w-4 h-4" />
                <span>{t(lang, 'signOut')}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MOBILE BOTTOM NAVIGATION */}
      <nav
        aria-label="Mobile bottom navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-[#E2EAE5] no-print"
      >
        <div className="grid grid-cols-4 gap-1 px-2 py-1.5">
          {mobileBottomItems.map((item) => {
            const Icon = item.icon;
            const active = activeModule === item.id;
            return (
              <button
                key={item.id}
                type="button"
                data-testid={`nav-${item.id}`}
                onClick={() => handleNav(item.id)}
                className={`min-h-[54px] rounded-xl flex flex-col items-center justify-center gap-0.5 px-1 text-[11px] font-bold cursor-pointer ${
                  active ? 'bg-[#EAF5EE] text-[#145A32]' : 'text-[#718078]'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="truncate max-w-full">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
