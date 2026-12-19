import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

export function MobileTopBar({
  subtitle,
  backTo,
  backLabel = 'Назад',
  homeTo = '/vote',
  right,
}: {
  subtitle?: string;
  backTo?: string;
  backLabel?: string;
  /** When there is no «back», the F1 mark links here (vote list by default). */
  homeTo?: string;
  right?: ReactNode;
}) {
  return (
    <header className="topbar mobile-topbar">
      <div className="topbar-start">
        {backTo ? (
          <Link className="topbar-back" to={backTo} aria-label={backLabel}>
            ←
          </Link>
        ) : (
          <Link className="f1-logo-mark topbar-home-link" to={homeTo} aria-label="На главную">
            F1
          </Link>
        )}
        <div className="brand">
          <span className="brand-mark">Премия группы</span>
          {subtitle && <span className="brand-sub">{subtitle}</span>}
        </div>
      </div>
      {right && <div className="topbar-end">{right}</div>}
    </header>
  );
}