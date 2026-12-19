import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { BrandHomeLink } from './BrandHomeLink';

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
  homeTo?: string;
  right?: ReactNode;
}) {
  return (
    <header className="topbar mobile-topbar">
      <div className="topbar-start">
        {backTo && (
          <Link className="topbar-back" to={backTo} aria-label={backLabel}>
            ←
          </Link>
        )}
        <BrandHomeLink to={homeTo} subtitle={subtitle} />
      </div>
      {right && <div className="topbar-end">{right}</div>}
    </header>
  );
}
