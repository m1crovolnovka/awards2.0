import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import * as api from '../api/endpoints';
import { AuthImage } from '../components/AuthImage';
import { MobileTopBar } from '../components/MobileTopBar';
import { NominationThemeIcon } from '../components/f1/ThemeIcons';
import { FloatingOrbs } from '../components/f1/CheckeredStrip';
import { EasterEggs } from '../components/fx/EasterEggs';
import { SpeedStripe } from '../components/fx/ConfettiBurst';
import { useAuth } from '../hooks/AuthContext';
import type { NominationCard, VotingStatus } from '../types';
import { prefetchImages } from '../api/imageCache';
import { CountdownTimer } from '../components/CountdownTimer';
import { SoonScreen } from '../components/SoonScreen';

const listVariants = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: 0.07 } },
};

const itemVariants = {
  hidden: { opacity: 0, y: 18 },
  show: { opacity: 1, y: 0, transition: { type: 'spring', stiffness: 320, damping: 24 } },
};

export function VoteHomePage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [items, setItems] = useState<NominationCard[]>([]);
  const [status, setStatus] = useState<VotingStatus | null>(null);
  const [error, setError] = useState('');
  const [openingId, setOpeningId] = useState<number | null>(null);

  useEffect(() => {
    void (async () => {
      try {
        const [noms, st] = await Promise.all([api.listNominations(), api.getVotingStatus()]);
        setItems(noms);
        setStatus(st);
        // Warm covers + nominee photos so nomination pages open instantly
        prefetchImages([
          ...noms.map((n) => n.imageUrl),
          ...noms.flatMap((n) => n.nominees.map((x) => x.imageUrl)),
        ]);
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Ошибка загрузки');
      }
    })();
  }, []);

  const remaining = useMemo(() => items.filter((n) => !n.myVoteNomineeId).length, [items]);

  if (status && !status.votingOpen) {
    return <SoonScreen announcementAt={status.announcementAt} onLogout={logout} />;
  }

  const openNomination = (id: number) => {
    setOpeningId(id);
    window.setTimeout(() => navigate(`/vote/${id}`), 480);
  };

  return (
    <div className="app-shell mobile-app">
      <FloatingOrbs />
      <EasterEggs />
      {openingId !== null && <SpeedStripe />}
      <MobileTopBar
        subtitle={user?.firstName || user?.username || 'Гонщик'}
        right={
          <button className="btn btn-ghost btn-compact" type="button" onClick={logout}>
            Выйти
          </button>
        }
      />

      <main className="page mobile-page">
        <motion.div className="page-head" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
          <h1 className="section-title">Номинации</h1>
          <p className="lead">Выбери категорию, чтобы проголосовать</p>
          {status?.announcementAt && (
            <CountdownTimer announcementAt={status.announcementAt} variant="compact" />
          )}
          {items.length > 0 && (
            <div className="nom-votes-left">
              Осталось проголосовать: {remaining} из {items.length}
            </div>
          )}
        </motion.div>

        {error && <div className="error-banner">{error}</div>}

        <motion.div className="noms-mobile-list" variants={listVariants} initial="hidden" animate="show">
          {items.map((n, i) => {
            const votedId = n.myVoteNomineeId;
            const votedNominee = votedId ? n.nominees.find((x) => x.id === votedId) : null;
            return (
            <motion.article
              key={n.id}
              layoutId={`nom-card-${n.id}`}
              className={`nom-media-card ${votedId ? 'nom-media-card--voted' : ''}`}
              variants={itemVariants}
              whileHover={{ scale: 1.012 }}
              whileTap={{ scale: 0.985 }}
              animate={openingId === n.id ? { scale: 1.03 } : undefined}
              onClick={() => openNomination(n.id)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => e.key === 'Enter' && openNomination(n.id)}
            >
              <motion.div className="nom-media-cover" layoutId={`nom-icon-${n.id}`}>
                {n.imageUrl ? (
                  <AuthImage
                    src={n.imageUrl}
                    alt={n.title}
                    className="nom-media-img"
                    priority={i < 3}
                  />
                ) : (
                  <div className="nom-media-fallback">
                    <NominationThemeIcon index={i} className="theme-icon theme-icon-lg" />
                  </div>
                )}
                <div className="nom-media-shade" />
              </motion.div>
              <div className="nom-media-body">
                <div className="nom-media-text">
                  <h2>{n.title}</h2>
                  {n.description && <p>{n.description}</p>}
                  {votedId ? (
                    <span className="voted-chip voted-chip--done">
                      ✓ Вы проголосовали{votedNominee ? `: ${votedNominee.name}` : ''}
                    </span>
                  ) : (
                    <span className="voted-chip voted-chip--pending">Нажмите, чтобы выбрать номинанта</span>
                  )}
                </div>
                <span className="nom-chevron" aria-hidden>
                  ›
                </span>
              </div>
            </motion.article>
          );
          })}
          {items.length === 0 && !error && <div className="glass-card">Номинации ещё не добавлены.</div>}
        </motion.div>
      </main>
    </div>
  );
}