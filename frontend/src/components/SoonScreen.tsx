import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { CheckeredStrip } from './f1/CheckeredStrip';
import { EasterEggs } from './fx/EasterEggs';
import { MobileTopBar } from './MobileTopBar';

function formatParts(target: Date) {
  const diff = Math.max(0, target.getTime() - Date.now());
  const totalSec = Math.floor(diff / 1000);
  return {
    h: String(Math.floor(totalSec / 3600)).padStart(2, '0'),
    m: String(Math.floor((totalSec % 3600) / 60)).padStart(2, '0'),
    s: String(totalSec % 60).padStart(2, '0'),
  };
}

export function SoonScreen({
  announcementAt,
  onLogout,
}: {
  announcementAt: string | null;
  onLogout: () => void;
}) {
  const target = announcementAt ? new Date(announcementAt) : null;
  const [parts, setParts] = useState(target ? formatParts(target) : null);

  useEffect(() => {
    if (!target) return;
    const id = window.setInterval(() => setParts(formatParts(target)), 1000);
    return () => window.clearInterval(id);
  }, [target]);

  return (
    <div className="app-shell mobile-app soon-layout">
      <EasterEggs />
      <MobileTopBar
        subtitle="Финиш"
        right={
          <button className="btn btn-ghost btn-compact" type="button" onClick={onLogout}>
            Выйти
          </button>
        }
      />
      <div className="soon-screen soon-screen-mobile">
        <motion.div
          className="soon-art"
          animate={{ scale: [1, 1.04, 1] }}
          transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
        >
          <img src="/art/soon-stopwatch.jpg" alt="" />
        </motion.div>
        <motion.h1 initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
          Скоро
        </motion.h1>
        <p className="lead soon-lead" style={{ margin: '0 auto' }}>
          {parts
            ? 'Объявление победителей уже близко!'
            : 'Скоро объявим победителей!'}
        </p>
        {parts ? (
          <div className="countdown-digital" aria-live="polite">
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
        ) : (
          <div className="countdown">—</div>
        )}
      </div>
      <CheckeredStrip />
    </div>
  );
}