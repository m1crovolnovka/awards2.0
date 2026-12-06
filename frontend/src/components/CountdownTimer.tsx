import { useEffect, useState } from 'react';

export type CountdownParts = {
  d: string;
  h: string;
  m: string;
  s: string;
  totalMs: number;
};

export function getCountdownParts(target: Date): CountdownParts {
  const totalMs = Math.max(0, target.getTime() - Date.now());
  const totalSec = Math.floor(totalMs / 1000);
  const d = Math.floor(totalSec / 86400);
  const h = Math.floor((totalSec % 86400) / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return {
    d: String(d),
    h: String(h).padStart(2, '0'),
    m: String(m).padStart(2, '0'),
    s: String(s).padStart(2, '0'),
    totalMs,
  };
}

export function useCountdown(announcementAt: string | null | undefined) {
  const raw = announcementAt?.trim() || '';
  const targetMs = raw ? new Date(raw).getTime() : NaN;
  const valid = Number.isFinite(targetMs);
  const [parts, setParts] = useState<CountdownParts | null>(
    valid ? getCountdownParts(new Date(targetMs)) : null,
  );

  useEffect(() => {
    if (!valid) {
      setParts(null);
      return;
    }
    const target = new Date(targetMs);
    const tick = () => setParts(getCountdownParts(target));
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [raw, valid, targetMs]);

  return { parts, target: valid ? new Date(targetMs) : null };
}

type Props = {
  announcementAt: string | null | undefined;
  /** compact — полоска на страницах голосования; full — экран «Скоро» */
  variant?: 'compact' | 'full';
  label?: string;
  className?: string;
};

export function CountdownTimer({
  announcementAt,
  variant = 'compact',
  label,
  className = '',
}: Props) {
  const { parts } = useCountdown(announcementAt);
  if (!parts) return null;

  const done = parts.totalMs <= 0;
  const showDays = Number(parts.d) > 0;
  const title =
    label ??
    (done
      ? 'Время объявления'
      : variant === 'full'
        ? 'До объявления победителей'
        : 'До объявления');

  return (
    <div
      className={`countdown-timer countdown-timer-${variant} ${done ? 'is-done' : ''} ${className}`.trim()}
      aria-live="polite"
    >
      <div className="countdown-timer-label">{done ? 'Пора объявлять!' : title}</div>
      {!done && (
        <div className="countdown-digital">
          {showDays && (
            <>
              <div className="countdown-block">
                <span>{parts.d}</span>
                <small>дн</small>
              </div>
              <span className="countdown-sep">:</span>
            </>
          )}
          <div className="countdown-block">
            <span>{parts.h}</span>
            <small>час</small>
          </div>
          <span className="countdown-sep">:</span>
          <div className="countdown-block">
            <span>{parts.m}</span>
            <small>мин</small>
          </div>
          <span className="countdown-sep">:</span>
          <div className="countdown-block">
            <span>{parts.s}</span>
            <small>сек</small>
          </div>
        </div>
      )}
    </div>
  );
}
