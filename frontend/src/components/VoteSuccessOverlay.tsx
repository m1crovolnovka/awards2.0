import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { F1CarArt } from './f1/F1CarArt';

export function VoteSuccessOverlay({ onClose }: { onClose?: () => void }) {
  return (
    <motion.div
      className="vote-success-overlay"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    >
      <motion.div
        className="vote-success-card"
        initial={{ scale: 0.88, y: 24 }}
        animate={{ scale: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 260, damping: 22 }}
      >
        <motion.div
          className="vote-success-flag"
          animate={{ rotate: [0, -8, 8, 0] }}
          transition={{ duration: 0.6, delay: 0.2 }}
        >
          🏁
        </motion.div>
        <h2>Спасибо за голос!</h2>
        <p>Ваш выбор учтён</p>
        <div className="vote-success-car">
          <F1CarArt />
        </div>
        <Link className="btn btn-primary btn-full" to="/vote" onClick={onClose}>
          К номинациям
        </Link>
      </motion.div>
    </motion.div>
  );
}