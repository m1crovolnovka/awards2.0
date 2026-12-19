import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

export function BrandHomeLink({
  to = '/',
  subtitle,
  children,
}: {
  to?: string;
  subtitle?: string;
  children?: ReactNode;
}) {
  return (
    <Link className="brand-home-link" to={to} aria-label="На главную">
      <span className="f1-logo-mark">F1</span>
      <span className="brand">
        <span className="brand-mark">Премия группы</span>
        {subtitle && <span className="brand-sub">{subtitle}</span>}
        {children}
      </span>
    </Link>
  );
}
