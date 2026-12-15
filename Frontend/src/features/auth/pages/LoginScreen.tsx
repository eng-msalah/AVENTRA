import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Navigate, Link } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '@/shared/store/hooks';
import { login } from '@/features/auth/authSlice';
import { useI18n } from '@/shared/hooks/useI18n';
import { useBranding } from '@/shared/hooks/useBranding';
import { authErrorKey } from '@/shared/utils/auth/authErrors';
import {
  IconEye,
  IconEyeOff,
  IconAlert,
  IconGlobe,
  IconLock,
  IconAtSign,
  IconArrowRight,
  IconCheckCircle,
  Spinner,
} from '@/shared/components/ui';

import { TravelMapArt } from './TravelIllustration';
import avioraMark from '@/shared/assets/brand/aviora.svg';
import './auth.css';

/** Product brand shown on the public sign-in screen. */
const PRODUCT_NAME = 'AVIORA';
const PRODUCT_MARK_ALT = 'AVIORA logo';

/**
 * Sign-in screen. The server establishes an HttpOnly cookie session while
 * Redux retains only non-secret user metadata.
 */
export function LoginScreen() {
  const { t, lang, changeLanguage } = useI18n();
  const dispatch = useAppDispatch();
  const status = useAppSelector((s) => s.auth.status);
  const sessionEndReason = useAppSelector((s) => s.auth.sessionEndReason);
  const brand = useBranding();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [superadminMode, setSuperadminMode] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const formRef = useRef<HTMLFormElement>(null);

  // Keyboard shortcut: Cmd/Ctrl + Enter signs in from anywhere on the page.
  // Registered once at mount; the on-screen hint that used to advertise it
  // is gone, the shortcut itself stays.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
        event.preventDefault();
        formRef.current?.requestSubmit();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  if (status === 'authenticated') return <Navigate to="/" replace />;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);
    if (!email.trim() || !password) {
      setError(t('auth.invalidEmail'));
      return;
    }
    setSubmitting(true);
    try {
      await dispatch(login({ email: email.trim(), password })).unwrap();
    } catch (err) {
      const code =
        err && typeof err === 'object' && 'code' in err
          ? String((err as { code?: unknown }).code ?? '')
          : '';
      setError(t(authErrorKey(code)));
    } finally {
      setSubmitting(false);
    }
  };

  const toggleSuperadminMode = () => {
    setSuperadminMode((mode) => {
      const next = !mode;
      if (next) {
        setError(null);
      }
      return next;
    });
  };

  const showPasswordLabel = t(showPassword ? 'auth.hidePassword' : 'auth.showPassword');
  const currentYear = new Date().getFullYear();

  return (
    <div className="login-page">
      <div className="login-page__grid">
        {/* ---------------- Left: platform showcase ---------------- */}
        <section className="login-showcase">
          <div className="login-showcase__dots" />
          <div className="login-showcase__glow login-showcase__glow--secondary" />
          <div className="login-showcase__glow login-showcase__glow--primary" />

          <div className="login-showcase__layer login-showcase__top">
            <div className="login-badge">
              <span className="login-badge__dot" />
              <span className="login-caps login-badge__label">{t('auth.login.showcaseBadge')}</span>
            </div>
            <div className="login-showcase__intro">
              <h2 className="login-showcase__heading">{t('auth.login.showcaseHeading')}</h2>
              <p className="login-showcase__text">{t('auth.login.showcaseText')}</p>
            </div>
          </div>

          <div className="login-showcase__layer login-showcase__art">
            <TravelMapArt />
          </div>

          <div className="login-showcase__layer">
            <div className="login-trust">
              <div className="login-trust__main">
                <span className="login-trust__icon">
                  <IconCheckCircle className="icon--md" />
                </span>
                <div className="login-trust__copy">
                  <p className="login-trust__title">{t('auth.login.showcaseTrustTitle')}</p>
                  <p className="login-trust__meta">
                    <span className="login-trust__dot" />
                    {t('auth.login.showcaseTrustMeta')}
                  </p>
                </div>
              </div>
              <div className="login-trust__aside">
                <span className="login-trust__scope login-caps">
                  {t('auth.login.showcaseScope')}
                </span>
                <span className="login-trust__scope-sub login-caps">
                  {t('auth.login.showcaseScopeSub')}
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* ---------------- Right: sign-in panel ---------------- */}
        <section className="login-panel">
          <div className="login-panel__main">
            {/* Brand + language toggle */}
            <div className="login-panel__head">
              {/* Product brand (not the tenant agency's uploaded logo) */}
              <div className="login-panel__brand">
                <img
                  className="login-brand__logo"
                  src={avioraMark}
                  alt={PRODUCT_MARK_ALT}
                  width={1254}
                  height={1254}
                  decoding="async"
                />
                <span className="login-brand__name" dir="ltr">
                  {PRODUCT_NAME}
                </span>
              </div>
              <button
                type="button"
                className="login-panel__lang"
                onClick={() => changeLanguage(lang === 'ar' ? 'en' : 'ar')}
                aria-label={lang === 'ar' ? 'Switch to English' : 'التبديل إلى العربية'}
              >
                <span className="login-panel__lang-dot" />
                <IconGlobe className="icon--xs" />
                {lang === 'ar' ? 'EN' : 'AR'}
              </button>
            </div>

            {/* Heading */}
            <div className="login-panel__intro">
              <p className="login-caps login-eyebrow">{t('auth.login.consoleEyebrow')}</p>
              <h1 className="login-title">
                {superadminMode ? t('auth.login.superadminHeading') : t('auth.login.consoleHeading')}
              </h1>
              <p className="login-lede">
                {superadminMode ? t('auth.login.subtitle') : t('auth.login.consoleText')}
              </p>
            </div>

            {/* Notices */}
            {sessionEndReason === 'expired' && (
              <p className="login-alert" role="status">
                <IconAlert className="login-alert__icon" />
                {t('auth.sessionExpired')}
              </p>
            )}

            {error && (
              <p className="login-alert login-alert--error" role="alert">
                <IconAlert className="login-alert__icon" />
                {error}
              </p>
            )}

            {/* ---------------- Credentials form ---------------- */}
            <form ref={formRef} onSubmit={handleSubmit} noValidate className="login-form">
              <div className="login-field">
                <div className="login-field__head">
                  <label className="login-caps login-label" htmlFor="login-email">
                    {t('auth.login.agentEmailLabel')}
                  </label>
                </div>
                <div className="login-control">
                  <span className="login-control__icon">
                    <IconAtSign className="icon--md" />
                  </span>
                  <input
                    id="login-email"
                    name="email"
                    className="login-input login-input--ltr"
                    type="email"
                    placeholder={t('auth.login.agentEmailPlaceholder')}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    autoComplete="email"
                    autoCapitalize="none"
                    spellCheck={false}
                    dir="ltr"
                    required
                  />
                </div>
              </div>

              <div className="login-field">
                <div className="login-field__head">
                  <label className="login-caps login-label" htmlFor="login-password">
                    {t('auth.login.masterPasswordLabel')}
                  </label>
                </div>
                <div className="login-control">
                  <span className="login-control__icon">
                    <IconLock className="icon--md" />
                  </span>
                  <input
                    id="login-password"
                    name="password"
                    className="login-input login-input--password login-input--ltr"
                    type={showPassword ? 'text' : 'password'}
                    placeholder={t('auth.login.maskedPasswordPlaceholder')}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete="current-password"
                    dir="ltr"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="login-visibility"
                    aria-label={showPasswordLabel}
                    title={showPasswordLabel}
                    aria-pressed={showPassword}
                  >
                    {showPassword ? (
                      <IconEyeOff className="icon--md" />
                    ) : (
                      <IconEye className="icon--md" />
                    )}
                  </button>
                </div>
              </div>

              <div className="login-options">
                <label className="login-remember">
                  {/* Native input kept for behaviour + a11y; the box and
                      tick are drawn so it matches the login design instead
                      of the browser's default control. */}
                  <span className="login-checkbox">
                    <input
                      type="checkbox"
                      className="login-checkbox__input"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                    />
                    <span className="login-checkbox__box" aria-hidden="true" />
                  </span>
                  <span className="login-remember__label">{t('auth.rememberMeHint')}</span>
                </label>
              </div>

              <div className="login-actions">
                <button type="submit" disabled={submitting} className="login-submit">
                  {submitting ? (
                    <>
                      <Spinner className="login-submit__icon" />
                      <span>{t('auth.signingIn')}</span>
                    </>
                  ) : (
                    <>
                      <span>{t('auth.login.submitButton')}</span>
                      <IconArrowRight className="login-submit__icon" />
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>

          {/* ---------------- Footer ---------------- */}
          <div className="login-panel__foot">
            <div className="login-panel__bottom">
              <button
                type="button"
                onClick={toggleSuperadminMode}
                className="login-superadmin"
                aria-pressed={superadminMode}
              >
                {superadminMode ? (
                  <>
                    <span className="login-superadmin__arrow" aria-hidden="true">
                      &larr;
                    </span>
                    <span>{t('auth.login.superadminBack')}</span>
                  </>
                ) : (
                  <>
                    <span>{t('auth.login.superadminButton')}</span>
                    <span className="login-superadmin__arrow" aria-hidden="true">
                      &rarr;
                    </span>
                  </>
                )}
              </button>
              <p className="login-legal">
                &copy; {currentYear} {brand.name}. {t('auth.login.allRightsReserved')}
              </p>
              <p className="login-legal-links">
                <Link to="/terms">{t('terms.footer.terms')}</Link>
              </p>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
