import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import * as api from '../api/endpoints';
import { NetworkError } from '../api/client';
import { TelegramLoginWidget } from '../components/TelegramLoginWidget';
import { useAuth } from '../hooks/AuthContext';
import { useBackendStatus } from '../hooks/BackendStatus';
import { OfflinePage } from './ErrorPages';
import { toUserFriendlyAuthError } from '../utils/telegramErrors';
import type { PublicConfig } from '../types';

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
        const res = await api.loginTelegramOidc(idToken);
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
    <div className="landing">
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark">GROUP AWARDS</span>
          <span className="brand-sub">Season Finale</span>
        </div>
        <Link className="admin-link" to="/admin/login">
          Admin
        </Link>
      </header>

      <section className="landing-hero">
        <div className="swoosh" aria-hidden />
        <div className="landing-content">
          <motion.p
            className="landing-kicker"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.15 }}
          >
            Lights out and away we go
          </motion.p>
          <motion.h1
            className="hero-title"
            initial={{ opacity: 0, x: -40 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.7, ease: [0.2, 0.8, 0.2, 1] }}
          >
            Премия
            <br />
            <span>группы</span>
          </motion.h1>
          <motion.p
            className="lead"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.35 }}
          >
            Войдите через Telegram и отдайте голос в номинациях.
          </motion.p>

          {error && <div className="error-banner">{error}</div>}
          {loading && !error && (
            <div className="success-banner auth-progress" aria-live="polite">
              Входим…
            </div>
          )}

          <div className="telegram-slot">
            {oidcReady ? (
              <div className="tg-widget-wrap">
                <TelegramLoginWidget
                  clientId={clientId}
                  onSuccess={(token) => void onOidcSuccess(token)}
                  onError={showError}
                />
              </div>
            ) : (
              <div className="tg-widget-wrap">
                <p className="lead" style={{ marginTop: 0 }}>
                  Вход временно недоступен: на сервере не задан Telegram Login (Client ID из BotFather).
                </p>
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}