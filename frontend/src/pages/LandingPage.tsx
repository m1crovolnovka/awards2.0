import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import * as api from '../api/endpoints';
import { NetworkError } from '../api/client';
import { TelegramLoginWidget } from '../components/TelegramLoginWidget';
import { CheckeredStrip, FloatingOrbs } from '../components/f1/CheckeredStrip';
import { EasterEggs } from '../components/fx/EasterEggs';
import { useAuth } from '../hooks/AuthContext';
import { useBackendStatus } from '../hooks/BackendStatus';
import { OfflinePage } from './ErrorPages';
import { toUserFriendlyAuthError } from '../utils/telegramErrors';
import type { AuthResponse, PublicConfig } from '../types';

async function loginWithRetry(idToken: string): Promise<AuthResponse> {
  try {
    return await api.loginTelegramOidc(idToken);
  } catch (first) {
    const message = first instanceof Error ? first.message.toLowerCase() : '';
    const transient =
      first instanceof NetworkError ||
      message.includes('jwks') ||
      message.includes('ещё раз') ||
      message.includes('временно');
    if (!transient) throw first;
    await new Promise((r) => window.setTimeout(r, 700));
    return api.loginTelegramOidc(idToken);
  }
}

export function LandingPage() {
  const { user, loginWithToken } = useAuth();
  const { online, checking, recheck } = useBackendStatus();
  const [config, setConfig] = useState<PublicConfig | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (online === false) return;
    void api
      .getConfig()
      .then(setConfig)
      .catch((e) => {
        if (e instanceof NetworkError) return;
        const friendly = toUserFriendlyAuthError(e instanceof Error ? e.message : '');
        if (friendly) setError(friendly);
      });
  }, [online]);

  const showError = useCallback((raw: string) => {
    const friendly = toUserFriendlyAuthError(raw);
    setError(friendly || '');
  }, []);

  const oidcBusyRef = useRef(false);
  const onOidcSuccess = useCallback(
    async (idToken: string) => {
      if (oidcBusyRef.current) return;
      oidcBusyRef.current = true;
      setLoading(true);
      setError('');
      try {
        const res = await loginWithRetry(idToken);
        loginWithToken(res);
      } catch (e) {
        showError(e instanceof Error ? e.message : '');
      } finally {
        setLoading(false);
        oidcBusyRef.current = false;
      }
    },
    [loginWithToken, showError],
  );

  if (checking && online === null) {
    return (
      <div className="boot-screen">
        <div className="boot-spinner" />
        <p>LOADING</p>
      </div>
    );
  }

  if (online === false) {
    return <OfflinePage onRetry={() => void recheck()} />;
  }

  if (user?.role === 'ADMIN') return <Navigate to="/admin" replace />;
  if (user?.role === 'USER') return <Navigate to="/vote" replace />;

  const clientId = config?.telegramClientId ?? 0;
  const oidcReady = (config?.telegramAuthMode === 'oidc' || clientId > 0) && clientId > 0;

  return (
    <div className="landing landing-welcome">
      <FloatingOrbs />
      <EasterEggs />
      <header className="topbar mobile-topbar">
        <motion.div className="topbar-start" initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }}>
          <span className="f1-logo-mark">F1</span>
          <div className="brand">
            <span className="brand-mark">Премия группы</span>
            <span className="brand-sub">Season Finale</span>
          </div>
        </motion.div>
        <Link className="admin-link" to="/admin/login">
          Admin
        </Link>
      </header>

      <section className="welcome-hero">
        <motion.div
          className="welcome-art"
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
        >
          <div className="welcome-clouds" aria-hidden>
            <span />
            <span />
          </div>
          <motion.img
            src="/art/hero-race-car.jpg"
            alt=""
            animate={{ y: [0, -6, 0] }}
            transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut' }}
          />
          <div className="welcome-art-glow" />
        </motion.div>

        <div className="welcome-content">
          <motion.p className="landing-kicker" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.15 }}>
            Lights out and away we go
          </motion.p>
          <motion.h1
            className="hero-title welcome-title"
            initial={{ opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
          >
            Премия
            <br />
            <span>группы</span>
          </motion.h1>
          <motion.p className="lead" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3 }}>
            Выбери лучших!
          </motion.p>

          {error && <div className="error-banner">{error}</div>}
          {loading && !error && (
            <div className="success-banner auth-progress" aria-live="polite">
              Входим…
            </div>
          )}

          <motion.div
            className="welcome-cta"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4 }}
          >
            {oidcReady ? (
              <motion.div className="tg-widget-wrap" whileHover={{ scale: 1.015 }} whileTap={{ scale: 0.985 }}>
                <TelegramLoginWidget
                  clientId={clientId}
                  onSuccess={(token) => void onOidcSuccess(token)}
                  onError={showError}
                />
              </motion.div>
            ) : (
              <div className="glass-card">
                <p className="lead" style={{ margin: 0 }}>
                  Вход временно недоступен: настройте Telegram Login на сервере.
                </p>
              </div>
            )}
          </motion.div>
        </div>
      </section>
      <CheckeredStrip />
    </div>
  );
}