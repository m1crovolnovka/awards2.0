import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

export function MobileTopBar({
  subtitle,
  backTo,
  backLabel = 'Назад',
  right,
}: {
  subtitle?: string;
  backTo?: string;
  backLabel?: string;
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
          <span className="f1-logo-mark">F1</span>
        )}
        <div className="brand brand-compact">
          <span className="brand-mark">Премия группы</span>
          {subtitle && <span className="brand-sub">{subtitle}</span>}
        </div>
      </div>
      {right && <div className="topbar-end">{right}</div>}
    </header>
  );
}