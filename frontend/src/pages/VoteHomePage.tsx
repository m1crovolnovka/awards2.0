import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import * as api from '../api/endpoints';
import { AuthImage } from '../components/AuthImage';
import { MobileTopBar } from '../components/MobileTopBar';
import { NomIcon } from '../components/f1/NomIcon';
import { FloatingOrbs } from '../components/f1/CheckeredStrip';
import { useAuth } from '../hooks/AuthContext';
import type { NominationCard, VotingStatus } from '../types';
import { SoonScreen } from '../components/SoonScreen';

const listVariants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { staggerChildren: 0.07 },
  },
};

const itemVariants = {
  hidden: { opacity: 0, x: -16 },
  show: { opacity: 1, x: 0 },
};

export function VoteHomePage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [items, setItems] = useState<NominationCard[]>([]);
  const [status, setStatus] = useState<VotingStatus | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    void (async () => {
      try {
        const [noms, st] = await Promise.all([api.listNominations(), api.getVotingStatus()]);
        setItems(noms);
        setStatus(st);
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Ошибка загрузки');
      }
    })();
  }, []);

  if (status && !status.votingOpen) {
    return <SoonScreen announcementAt={status.announcementAt} onLogout={logout} />;
  }

  return (
    <div className="app-shell mobile-app">
      <FloatingOrbs />
      <MobileTopBar
        subtitle={user?.firstName || user?.username || 'Гонщик'}
        right={
          <button className="btn btn-ghost btn-compact" type="button" onClick={logout}>
            Выйти
          </button>
        }
      />

      <main className="page mobile-page">
        <motion.div
          className="page-head"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <span className="page-head-icon" aria-hidden>
            🏆
          </span>
          <h1 className="section-title">Номинации</h1>
          <p className="lead">Один голос — один номинант в категории</p>
        </motion.div>

        {error && <div className="error-banner">{error}</div>}

        <motion.div
          className="noms-rail noms-mobile-list"
          variants={listVariants}
          initial="hidden"
          animate="show"
        >
          {items.map((n, i) => (
            <motion.article
              key={n.id}
              className="nom-mobile-card"
              variants={itemVariants}
              whileTap={{ scale: 0.98 }}
              onClick={() => navigate(`/vote/${n.id}`)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => e.key === 'Enter' && navigate(`/vote/${n.id}`)}
            >
              <NomIcon index={i} />
              <div className="nom-mobile-body">
                <h2>{n.title}</h2>
                <p>{n.description}</p>
                {n.myVoteNomineeId && <span className="voted-chip">Голос учтён</span>}
              </div>
              <div className="nom-mobile-thumb" aria-hidden>
                <AuthImage src={n.imageUrl} alt="" />
              </div>
              <span className="nom-chevron" aria-hidden>
                ›
              </span>
            </motion.article>
          ))}
          {items.length === 0 && !error && <div className="glass-panel">Номинации ещё не добавлены.</div>}
        </motion.div>
      </main>
    </div>
  );
}