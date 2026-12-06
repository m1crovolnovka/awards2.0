import { motion } from 'framer-motion';

const COLORS = ['#FF304F', '#FFC857', '#63C9FF', '#40D99A', '#FFFFFF', '#397BFF'];

export function ConfettiBurst({ count = 28 }: { count?: number }) {
  return (
    <div className="confetti-layer" aria-hidden>
      {Array.from({ length: count }, (_, i) => {
        const left = (i * 37) % 100;
        const delay = (i % 8) * 0.05;
        const rot = (i * 47) % 360;
        const color = COLORS[i % COLORS.length];
        return (
          <motion.span
            key={i}
            className="confetti-piece"
            style={{ left: `${left}%`, background: color }}
            initial={{ y: -20, opacity: 0, rotate: 0, scale: 0.6 }}
            animate={{ y: [0, 420], opacity: [0, 1, 1, 0], rotate: rot + 180, scale: 1 }}
            transition={{ duration: 1.6 + (i % 5) * 0.12, delay, ease: 'easeOut' }}
          />
        );
      })}
    </div>
  );
}

export function SpeedStripe() {
  return (
    <motion.div
      className="speed-stripe"
      aria-hidden
      initial={{ x: '-120%', opacity: 0 }}
      animate={{ x: '120%', opacity: [0, 1, 1, 0] }}
      transition={{ duration: 0.55, ease: [0.2, 0.8, 0.2, 1] }}
    />
  );
}