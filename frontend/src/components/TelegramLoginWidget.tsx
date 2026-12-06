import { useEffect, useRef } from 'react';
import { isSilentTelegramError } from '../utils/telegramErrors';

declare global {
  interface Window {
    onTelegramOidcAuth?: (data: TelegramOidcCallback) => void;
    Telegram?: {
      Login?: {
        init?: (
          options: { client_id: number; scope?: string[]; lang?: string },
          callback: (data: TelegramOidcCallback) => void,
        ) => void;
        open?: (callback?: (data: TelegramOidcCallback) => void) => void;
        auth?: (
          options: { client_id: number; scope?: string[]; lang?: string },
          callback: (data: TelegramOidcCallback) => void,
        ) => void;
      };
    };
  }
}

export type TelegramOidcCallback = {
  id_token?: string;
  user?: Record<string, unknown>;
  error?: string;
};

/**
 * New Telegram Login library button.
 * Callbacks are stored in refs so the script is NOT remounted on every parent render
 * (remount mid-popup was a main cause of intermittent 401 / failed login).
 */
export function TelegramLoginWidget({
  clientId,
  onSuccess,
  onError,
}: {
  clientId: number;
  onSuccess: (idToken: string) => void;
  onError?: (message: string) => void;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const successRef = useRef(false);
  const inFlightRef = useRef(false);
  const onSuccessRef = useRef(onSuccess);
  const onErrorRef = useRef(onError);
  onSuccessRef.current = onSuccess;
  onErrorRef.current = onError;

  useEffect(() => {
    if (!clientId || !hostRef.current) return;
    successRef.current = false;
    inFlightRef.current = false;

    const handleAuth = (data: TelegramOidcCallback) => {
      if (data?.id_token) {
        if (inFlightRef.current) return;
        inFlightRef.current = true;
        successRef.current = true;
        onSuccessRef.current(data.id_token);
        return;
      }
      if (data?.error) {
        if (successRef.current || isSilentTelegramError(data.error)) {
          return;
        }
        onErrorRef.current?.(data.error);
      }
    };

    window.onTelegramOidcAuth = handleAuth;
    hostRef.current.innerHTML = '';

    const script = document.createElement('script');
    script.async = true;
    script.src = 'https://oauth.telegram.org/js/telegram-login.js?6';
    script.setAttribute('data-client-id', String(clientId));
    script.setAttribute('data-onauth', 'onTelegramOidcAuth(data)');
    script.setAttribute('data-lang', 'ru');

    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'tg-auth-button';
    button.textContent = 'Sign In with Telegram';

    script.onload = () => {
      try {
        window.Telegram?.Login?.init?.(
          { client_id: clientId, scope: ['openid', 'profile'], lang: 'ru' },
          handleAuth,
        );
      } catch {
        /* data-onauth still works */
      }
    };

    hostRef.current.appendChild(script);
    hostRef.current.appendChild(button);

    const onClick = () => {
      successRef.current = false;
      inFlightRef.current = false;
      if (window.Telegram?.Login?.auth) {
        window.Telegram.Login.auth(
          { client_id: clientId, scope: ['openid', 'profile'], lang: 'ru' },
          handleAuth,
        );
      } else if (window.Telegram?.Login?.open) {
        window.Telegram.Login.open(handleAuth);
      }
    };
    button.addEventListener('click', onClick);

    return () => {
      button.removeEventListener('click', onClick);
      if (window.onTelegramOidcAuth === handleAuth) {
        window.onTelegramOidcAuth = undefined;
      }
    };
  }, [clientId]);

  return <div className="tg-official-widget" ref={hostRef} />;
}