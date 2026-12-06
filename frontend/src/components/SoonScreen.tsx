import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { F1CarArt } from './f1/F1CarArt';
import { CheckeredStrip } from './f1/CheckeredStrip';
import { MobileTopBar } from './MobileTopBar';

function formatRemaining(target: Date) {
  const diff = Math.max(0, target.getTime() - Date.now());
  const totalSec = Math.floor(diff / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function SoonScreen({
  announcementAt,
  onLogout,
}: {
  announcementAt: string | null;
  onLogout: () => void;
}) {
  const target = announcementAt ? new Date(announcementAt) : null;
  const [clock, setClock] = useState(target ? formatRemaining(target) : '--:--:--');

  useEffect(() => {
    if (!target) return;
    const id = window.setInterval(() => setClock(formatRemaining(target)), 1000);
    return () => window.clearInterval(id);
  }, [target]);

  const [h, m, s] = clock.split(':');

  return (
    <div className="app-shell mobile-app soon-layout">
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
          className="soon-timer-icon"
          animate={{ scale: [1, 1.06, 1] }}
          transition={{ duration: 2, repeat: Infinity }}
        >
          ⏱
        </motion.div>
        <motion.h1
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
        >
          СКОРО
        </motion.h1>
        <p className="lead soon-lead">Голосование завершено. Объявление победителей через:</p>
        <div className="countdown-digital" aria-live="polite">
          <div className="countdown-block">
            <span>{h}</span>
            <small>час</small>
          </div>
          <span className="countdown-sep">:</span>
          <div className="countdown-block">
            <span>{m}</span>
            <small>мин</small>
          </div>
          <span className="countdown-sep">:</span>
          <div className="countdown-block">
            <span>{s}</span>
            <small>сек</small>
          </div>
        </div>
        <div className="soon-car">
          <F1CarArt />
        </div>
      </div>
      <CheckeredStrip />
    </div>
  );
}