import { motion } from 'framer-motion';

/** Decorative F1-style car silhouette for hero backgrounds */
export function F1CarArt({ className = '' }: { className?: string }) {
  return (
    <motion.svg
      className={className}
      viewBox="0 0 420 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden
      initial={{ opacity: 0, x: -40 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.9, ease: [0.2, 0.8, 0.2, 1] }}
    >
      <defs>
        <linearGradient id="f1-body" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#e10600" />
          <stop offset="45%" stopColor="#ff2d1a" />
          <stop offset="55%" stopColor="#f4f6fb" />
          <stop offset="58%" stopColor="#e10600" />
          <stop offset="100%" stopColor="#ff8700" />
        </linearGradient>
        <filter id="f1-glow">
          <feGaussianBlur stdDeviation="4" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      <motion.g
        filter="url(#f1-glow)"
        animate={{ x: [0, 6, 0] }}
        transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
      >
        <path
          d="M12 68 L55 42 L140 36 L280 44 L368 58 L402 72 L388 88 L300 94 L180 90 L70 96 L20 88 Z"
          fill="url(#f1-body)"
        />
        <ellipse cx="95" cy="88" rx="22" ry="22" fill="#111" stroke="#333" strokeWidth="3" />
        <ellipse cx="95" cy="88" rx="10" ry="10" fill="#444" />
        <ellipse cx="318" cy="88" rx="22" ry="22" fill="#111" stroke="#333" strokeWidth="3" />
        <ellipse cx="318" cy="88" rx="10" ry="10" fill="#444" />
        <path d="M200 36 L220 28 L248 52 L210 48 Z" fill="#c8d0dc" opacity="0.9" />
      </motion.g>
    </motion.svg>
  );
}