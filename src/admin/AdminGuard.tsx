import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { Lock, LogIn, Mail, ShieldAlert } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { BrandLogo } from '../components/BrandLogo';
import { auth, db } from '../lib/firebase';
import { clearDriveAccessToken } from '../lib/googleDriveAuth';

export interface AdminContextValue {
  user: User;
  idleRemainingSec: number;
  adminLang: 'ar' | 'en';
  setAdminLang: (lang: 'ar' | 'en') => void;
  onSignOut: () => Promise<void>;
}

interface AdminGuardProps {
  renderDashboard: (ctx: AdminContextValue) => React.ReactNode;
}

const IDLE_TIMEOUT_SEC = 30 * 60; // 30 minutes
const MAX_LOCAL_FAILURES = 5;
const THROTTLE_STORAGE_KEY = 'ec_admin_login_throttle_v1';
const ADMIN_LANG_STORAGE_KEY = 'ec_admin_ui_lang';

interface ThrottleRecord {
  failures: number;
  lockedUntilMs: number;
}

function loadThrottle(): ThrottleRecord {
  try {
    const raw = sessionStorage.getItem(THROTTLE_STORAGE_KEY);
    if (!raw) return { failures: 0, lockedUntilMs: 0 };
    return JSON.parse(raw) as ThrottleRecord;
  } catch {
    return { failures: 0, lockedUntilMs: 0 };
  }
}

function saveThrottle(record: ThrottleRecord): void {
  try {
    sessionStorage.setItem(THROTTLE_STORAGE_KEY, JSON.stringify(record));
  } catch {
    // ignore storage restrictions
  }
}

export const AdminGuard: React.FC<AdminGuardProps> = ({ renderDashboard }) => {
  const { t, i18n } = useTranslation();
  const [adminLang, setAdminLangState] = useState<'ar' | 'en'>(() => {
    try {
      const saved = localStorage.getItem(ADMIN_LANG_STORAGE_KEY);
      if (saved === 'ar' || saved === 'en') return saved;
    } catch {
      // ignore
    }
    return i18n.language === 'ar' ? 'ar' : 'en';
  });

  const setAdminLang = useCallback(
    (lang: 'ar' | 'en') => {
      setAdminLangState(lang);
      try {
        localStorage.setItem(ADMIN_LANG_STORAGE_KEY, lang);
      } catch {
        // ignore
      }
      void i18n.changeLanguage(lang);
      document.documentElement.lang = lang;
      document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    },
    [i18n]
  );

  useEffect(() => {
    void i18n.changeLanguage(adminLang);
    document.documentElement.lang = adminLang;
    document.documentElement.dir = adminLang === 'ar' ? 'rtl' : 'ltr';
  }, [adminLang, i18n]);

  const [session, setSession] = useState<{
    loading: boolean;
    user: User | null;
    isAdmin: boolean;
  }>({ loading: true, user: null, isAdmin: false });

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [resetMode, setResetMode] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const [throttle, setThrottle] = useState<ThrottleRecord>(() => loadThrottle());
  const [throttleRemainingSec, setThrottleRemainingSec] = useState(0);

  const lastActivityRef = useRef<number>(Date.now());
  const [idleRemainingSec, setIdleRemainingSec] = useState(IDLE_TIMEOUT_SEC);

  const handleSignOut = useCallback(async () => {
    clearDriveAccessToken();
    await signOut(auth);
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        setSession({ loading: false, user: null, isAdmin: false });
        return;
      }
      try {
        const snap = await getDoc(doc(db, 'admins', user.uid));
        const allowlisted =
          snap.exists() ||
          (user.emailVerified &&
            user.email === 'ashraf.soliman974@gmail.com');
        lastActivityRef.current = Date.now();
        setSession({ loading: false, user, isAdmin: allowlisted });
      } catch {
        setSession({ loading: false, user, isAdmin: false });
      }
    });
    return () => unsubscribe();
  }, []);

  // Failed login lockout countdown timer
  useEffect(() => {
    const update = () => {
      const rem = Math.max(
        0,
        Math.ceil((throttle.lockedUntilMs - Date.now()) / 1000)
      );
      setThrottleRemainingSec(rem);
    };
    update();
    if (throttle.lockedUntilMs <= Date.now()) return;
    const id = window.setInterval(update, 1000);
    return () => window.clearInterval(id);
  }, [throttle]);

  // Idle session timeout (30 min)
  useEffect(() => {
    if (!session.user || !session.isAdmin) return;

    const markActive = () => {
      lastActivityRef.current = Date.now();
    };
    const events: (keyof WindowEventMap)[] = [
      'mousedown',
      'keydown',
      'scroll',
      'touchstart',
    ];
    events.forEach((ev) =>
      window.addEventListener(ev, markActive, { passive: true })
    );

    const interval = window.setInterval(() => {
      const elapsedSec = Math.floor((Date.now() - lastActivityRef.current) / 1000);
      const rem = Math.max(0, IDLE_TIMEOUT_SEC - elapsedSec);
      setIdleRemainingSec(rem);
      if (rem === 0) {
        setInfoMsg(t('admin.auth.sessionTimedOut'));
        void handleSignOut();
      }
    }, 1000);

    return () => {
      events.forEach((ev) => window.removeEventListener(ev, markActive));
      window.clearInterval(interval);
    };
  }, [session.user, session.isAdmin, handleSignOut, t]);

  const recordFailure = () => {
    const nextFailures = throttle.failures + 1;
    let lockedUntilMs = 0;
    if (nextFailures >= MAX_LOCAL_FAILURES) {
      const exponent = Math.min(4, nextFailures - MAX_LOCAL_FAILURES);
      const lockSec = 15 * Math.pow(2, exponent); // 15s, 30s, 60s, 120s
      lockedUntilMs = Date.now() + lockSec * 1000;
    }
    const nextRecord = { failures: nextFailures, lockedUntilMs };
    setThrottle(nextRecord);
    saveThrottle(nextRecord);
  };

  const resetFailures = () => {
    const clean = { failures: 0, lockedUntilMs: 0 };
    setThrottle(clean);
    saveThrottle(clean);
  };

  const handleEmailPasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    if (throttleRemainingSec > 0) return;

    setSubmitting(true);
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
      resetFailures();
    } catch (err) {
      recordFailure();
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'auth/too-many-requests') {
        setErrorMsg(t('admin.auth.tooManyRequests'));
      } else if (code === 'auth/operation-not-allowed') {
        setErrorMsg(t('admin.auth.enableEmailProviderHint'));
      } else {
        setErrorMsg(t('admin.auth.invalidCredentials'));
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handlePasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    if (!email.trim()) {
      setErrorMsg(t('admin.auth.enterEmailFirst'));
      return;
    }
    setSubmitting(true);
    try {
      await sendPasswordResetEmail(auth, email.trim());
      setInfoMsg(t('admin.auth.resetEmailSent'));
    } catch {
      setErrorMsg(t('admin.auth.resetFailed'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    setSubmitting(true);
    try {
      const provider = new GoogleAuthProvider();
      await signInWithPopup(auth, provider);
      resetFailures();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : t('admin.auth.invalidCredentials')
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (session.loading) {
    return (
      <div className="min-h-screen bg-[var(--black)] text-[var(--white)] flex items-center justify-center">
        <span className="text-xs text-neutral-400">
          {t('admin.verifyingSession')}
        </span>
      </div>
    );
  }

  if (session.user && !session.isAdmin) {
    return (
      <div className="min-h-screen bg-[var(--black)] text-[var(--white)] flex items-center justify-center p-6">
        <div className="max-w-md w-full border border-[var(--line)] bg-[var(--panel-dark)] p-8 space-y-5">
          <div className="flex items-center gap-2 text-red-400">
            <ShieldAlert size={20} />
            <h1 className="text-base font-bold">{t('admin.auth.notAuthorizedTitle')}</h1>
          </div>
          <p className="text-xs text-neutral-300 leading-relaxed">
            {t('admin.auth.notAuthorizedBody', {
              email: session.user.email || session.user.uid,
            })}
          </p>
          <div className="text-[11px] font-mono bg-[var(--black)] border border-[var(--line)]/50 p-2.5 text-neutral-400 break-all">
            UID: {session.user.uid}
          </div>
          <button
            type="button"
            onClick={() => void handleSignOut()}
            className="w-full py-2.5 border border-[var(--white)] text-xs text-[var(--white)] hover:border-[var(--accent-gold)] hover:text-[var(--accent-gold)] cursor-pointer"
          >
            {t('admin.auth.signOut')}
          </button>
        </div>
      </div>
    );
  }

  if (!session.user) {
    return (
      <div
        dir={adminLang === 'ar' ? 'rtl' : 'ltr'}
        className="min-h-screen bg-[var(--black)] text-[var(--white)] flex flex-col items-center justify-center p-6"
      >
        <div className="max-w-md w-full border border-[var(--line)] bg-[var(--panel-dark)] p-8 space-y-6">
          <div className="flex items-center justify-between gap-4 border-b border-[var(--line)]/40 pb-4">
            <BrandLogo className="h-12" />
            <div className="flex items-center gap-2 text-xs">
              <button
                type="button"
                onClick={() => setAdminLang('ar')}
                className={`px-2 py-1 border cursor-pointer ${
                  adminLang === 'ar'
                    ? 'border-[var(--accent-gold)] text-[var(--accent-gold)]'
                    : 'border-[var(--line)]/40 text-neutral-400'
                }`}
              >
                AR
              </button>
              <button
                type="button"
                onClick={() => setAdminLang('en')}
                className={`px-2 py-1 border cursor-pointer ${
                  adminLang === 'en'
                    ? 'border-[var(--accent-gold)] text-[var(--accent-gold)]'
                    : 'border-[var(--line)]/40 text-neutral-400'
                }`}
              >
                EN
              </button>
            </div>
          </div>

          <div className="space-y-1">
            <h1 className="text-lg font-bold text-[var(--white)]">
              {t('admin.title')}
            </h1>
            <p className="text-xs text-neutral-400">
              {resetMode
                ? t('admin.auth.resetSubtitle')
                : t('admin.auth.loginSubtitle')}
            </p>
          </div>

          {errorMsg && (
            <div className="text-xs text-red-300 border border-red-500/50 bg-red-950/30 p-3">
              {errorMsg}
            </div>
          )}

          {infoMsg && (
            <div className="text-xs text-emerald-300 border border-emerald-500/50 bg-emerald-950/30 p-3">
              {infoMsg}
            </div>
          )}

          {throttleRemainingSec > 0 && (
            <div className="text-xs text-amber-300 border border-amber-500/50 bg-amber-950/30 p-3 tabular-nums">
              {t('admin.auth.throttledWait', { seconds: throttleRemainingSec })}
            </div>
          )}

          {!resetMode ? (
            <form onSubmit={handleEmailPasswordLogin} className="space-y-5">
              <label className="block space-y-1.5">
                <span className="text-xs text-neutral-300 flex items-center gap-1.5">
                  <Mail size={13} className="text-[var(--accent-gold)]" />
                  {t('admin.auth.emailLabel')}
                </span>
                <input
                  type="email"
                  required
                  dir="ltr"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full bg-transparent border-b border-[var(--line)] py-2 text-sm text-[var(--white)] focus:outline-none focus:border-[var(--accent-gold)]"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs text-neutral-300 flex items-center gap-1.5">
                  <Lock size={13} className="text-[var(--accent-gold)]" />
                  {t('admin.auth.passwordLabel')}
                </span>
                <input
                  type="password"
                  required
                  dir="ltr"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full bg-transparent border-b border-[var(--line)] py-2 text-sm text-[var(--white)] focus:outline-none focus:border-[var(--accent-gold)]"
                />
              </label>

              <div className="flex items-center justify-between gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setErrorMsg(null);
                    setInfoMsg(null);
                    setResetMode(true);
                  }}
                  className="text-neutral-400 hover:text-[var(--accent-gold)] underline cursor-pointer"
                >
                  {t('admin.auth.forgotPassword')}
                </button>
              </div>

              <button
                type="submit"
                disabled={submitting || throttleRemainingSec > 0}
                className="w-full inline-flex items-center justify-center gap-2 py-3 border border-[var(--accent-gold)] bg-[var(--accent-gold)] text-[var(--black)] text-xs font-bold disabled:opacity-50 cursor-pointer"
              >
                <LogIn size={14} />
                <span>{t('admin.auth.signInButton')}</span>
              </button>
            </form>
          ) : (
            <form onSubmit={handlePasswordReset} className="space-y-5">
              <label className="block space-y-1.5">
                <span className="text-xs text-neutral-300">
                  {t('admin.auth.emailLabel')}
                </span>
                <input
                  type="email"
                  required
                  dir="ltr"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full bg-transparent border-b border-[var(--line)] py-2 text-sm text-[var(--white)] focus:outline-none focus:border-[var(--accent-gold)]"
                />
              </label>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setResetMode(false)}
                  className="flex-1 py-2.5 border border-[var(--line)] text-xs text-neutral-300 cursor-pointer"
                >
                  {t('admin.auth.backToLogin')}
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 py-2.5 border border-[var(--accent-gold)] bg-[var(--accent-gold)] text-[var(--black)] text-xs font-bold cursor-pointer"
                >
                  {t('admin.auth.sendResetEmail')}
                </button>
              </div>
            </form>
          )}

          <div className="pt-4 border-t border-[var(--line)]/40 space-y-2">
            <button
              type="button"
              disabled={submitting}
              onClick={handleGoogleSignIn}
              className="w-full py-2.5 border border-[var(--line)] text-xs text-neutral-200 hover:border-[var(--accent-gold)] hover:text-[var(--accent-gold)] transition-colors cursor-pointer"
            >
              {t('admin.auth.googleSignIn')}
            </button>
            <p className="text-[11px] text-neutral-400 text-center">
              {t('admin.auth.emailProviderNote')}
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
      {idleRemainingSec <= 120 && (
        <div className="bg-amber-950 border-b border-amber-500/60 px-4 py-2 text-xs text-amber-100 flex items-center justify-between">
          <span>
            {t('admin.auth.idleWarning', { seconds: idleRemainingSec })}
          </span>
          <button
            type="button"
            onClick={() => {
              lastActivityRef.current = Date.now();
              setIdleRemainingSec(IDLE_TIMEOUT_SEC);
            }}
            className="underline text-[var(--accent-gold)] cursor-pointer"
          >
            {t('admin.auth.staySignedIn')}
          </button>
        </div>
      )}
      {renderDashboard({
        user: session.user,
        idleRemainingSec,
        adminLang,
        setAdminLang,
        onSignOut: handleSignOut,
      })}
    </>
  );
};
