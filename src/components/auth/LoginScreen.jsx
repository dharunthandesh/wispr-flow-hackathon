import React, { useState } from 'react';
import { ShieldCheck, Lock, UserCheck, AlertCircle, Languages } from 'lucide-react';
import { t } from '../../i18n/translations.js';
import {
  DEMO_PROFILES,
  isDemoAuthEnabled,
  loginWithBackend,
  startLocalDemoSession,
} from '../../services/authService.js';

export default function LoginScreen({ lang, onToggleLanguage, backendReachable, onAuthenticated }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const handleBackendLogin = async (e) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const session = await loginWithBackend({ username, password });
      onAuthenticated(session);
    } catch (err) {
      if (err.code === 'BACKEND_UNREACHABLE') {
        setError(t(lang, 'demoModeNotice'));
      } else {
        setError(err.message || 'Authentication failed');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickDemo = (profileId) => {
    const session = startLocalDemoSession(profileId, { backendReachable });
    onAuthenticated(session);
  };

  const demoAllowed = isDemoAuthEnabled({ backendReachable });

  return (
    <div className="min-h-screen bg-[#F6F8F6] flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-4xl grid lg:grid-cols-2 gap-6 items-stretch">
        {/* Left: Brand & Role Quick Access */}
        <div className="bg-white rounded-2xl border border-[#DCE5DF] p-6 sm:p-8 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 mb-6">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-[#145A32] text-white flex items-center justify-center">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <h1 className="text-lg font-bold text-[#17251D]">{t(lang, 'appName')}</h1>
                  <p className="text-xs text-[#718078]">{t(lang, 'appSubtitle')}</p>
                </div>
              </div>

              <button
                type="button"
                onClick={onToggleLanguage}
                data-testid="login-toggle-lang"
                className="min-h-[40px] px-3 rounded-lg border border-[#DCE5DF] text-xs font-semibold text-[#145A32] hover:bg-[#EAF5EE] flex items-center gap-1.5 cursor-pointer"
              >
                <Languages className="w-4 h-4" />
                <span>{t(lang, 'switchLanguage')}</span>
              </button>
            </div>

            <h2 className="text-xl font-bold text-[#17251D] mb-1">
              {t(lang, 'demoQuickLoginTitle')}
            </h2>
            <p className="text-xs text-[#718078] mb-5">
              {t(lang, 'demoModeNotice')}
            </p>

            {demoAllowed ? (
              <div className="space-y-3">
                {DEMO_PROFILES.map((prof) => (
                  <button
                    key={prof.id}
                    type="button"
                    data-testid={`demo-login-${prof.role}`}
                    onClick={() => handleQuickDemo(prof.id)}
                    className="w-full min-h-[60px] rounded-xl border border-[#DCE5DF] hover:border-[#145A32] hover:bg-[#EAF5EE]/50 px-4 py-3 text-left flex items-center justify-between transition-colors cursor-pointer"
                  >
                    <div>
                      <p className="text-sm font-bold text-[#17251D]">{prof.fullName}</p>
                      <p className="text-xs text-[#718078]">
                        {t(lang, `roles.${prof.role}`)} • {prof.district}
                      </p>
                    </div>
                    <UserCheck className="w-5 h-5 text-[#145A32]" />
                  </button>
                ))}
              </div>
            ) : (
              <div className="p-4 rounded-xl bg-[#F6F8F6] border border-[#E2EAE5] text-xs text-[#718078]">
                Demo quick-login is disabled in production builds. Sign in with your assigned credentials.
              </div>
            )}
          </div>

          <div className="mt-6 pt-4 border-t border-[#E6ECE8] flex items-center justify-between text-xs">
            <span className="text-[#718078]">API Status</span>
            <span
              className={`px-2.5 py-0.5 rounded-full font-semibold ${
                backendReachable
                  ? 'bg-[#EAF5EE] text-[#145A32]'
                  : 'bg-amber-50 text-[#B45309]'
              }`}
            >
              {backendReachable ? t(lang, 'backendConnected') : t(lang, 'localModeBadge')}
            </span>
          </div>
        </div>

        {/* Right: Production Backend JWT Credentials Form */}
        <div className="bg-white rounded-2xl border border-[#DCE5DF] p-6 sm:p-8 flex flex-col justify-center">
          <div className="flex items-center gap-2 text-[#145A32] mb-2">
            <Lock className="w-5 h-5" />
            <h2 className="text-lg font-bold text-[#17251D]">{t(lang, 'signInTitle')}</h2>
          </div>
          <p className="text-xs text-[#718078] mb-5">{t(lang, 'signInSubtitle')}</p>

          {error && (
            <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-[#D93636] text-xs font-semibold flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleBackendLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[#17251D] mb-1.5">
                {t(lang, 'usernameLabel')}
              </label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="asha_anitha / supervisor_kalyani / admin_karthik"
                className="w-full h-11 rounded-xl border border-[#DCE5DF] px-3.5 text-sm text-[#17251D] focus:outline-none focus:border-[#145A32]"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#17251D] mb-1.5">
                {t(lang, 'passwordLabel')}
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full h-11 rounded-xl border border-[#DCE5DF] px-3.5 text-sm text-[#17251D] focus:outline-none focus:border-[#145A32]"
                required
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[48px] rounded-xl bg-[#145A32] hover:bg-[#1E7A49] text-white font-semibold text-sm transition-colors cursor-pointer disabled:opacity-60"
            >
              {submitting ? '...' : t(lang, 'signInBtn')}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
