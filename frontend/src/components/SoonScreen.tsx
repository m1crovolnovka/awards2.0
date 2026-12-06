import { motion } from 'framer-motion';
import { CheckeredStrip } from './f1/CheckeredStrip';
import { EasterEggs } from './fx/EasterEggs';
import { MobileTopBar } from './MobileTopBar';
import { CountdownTimer } from './CountdownTimer';

export function SoonScreen({
  announcementAt,
  onLogout,
}: {
  announcementAt: string | null;
  onLogout: () => void;
}) {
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
          {announcementAt ? 'Объявление победителей уже близко!' : 'Скоро объявим победителей!'}
        </p>
        {announcementAt ? (
          <CountdownTimer announcementAt={announcementAt} variant="full" />
        ) : (
          <div className="countdown">—</div>
        )}
      </div>
      <CheckeredStrip />
    </div>
  );
}
