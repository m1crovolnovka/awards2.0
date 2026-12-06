import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import * as api from '../api/endpoints';
import { AuthImage } from '../components/AuthImage';
import { MobileTopBar } from '../components/MobileTopBar';
import { VoteSuccessOverlay } from '../components/VoteSuccessOverlay';
import { SoonScreen } from '../components/SoonScreen';
import { useAuth } from '../hooks/AuthContext';
import type { NominationCard, VotingStatus } from '../types';

export function NominationPage() {
  const { id } = useParams();
  const nominationId = Number(id);
  const { logout } = useAuth();
  const navigate = useNavigate();
  const [item, setItem] = useState<NominationCard | null>(null);
  const [status, setStatus] = useState<VotingStatus | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const [error, setError] = useState('');
  const [enterKey, setEnterKey] = useState(0);

  useEffect(() => {
    void (async () => {
      try {
        const [n, st] = await Promise.all([
          api.getNomination(nominationId),
          api.getVotingStatus(),
        ]);
        setItem(n);
        setStatus(st);
        setSelected(n.myVoteNomineeId);
        setEnterKey((k) => k + 1);
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Ошибка');
      }
    })();
  }, [nominationId]);

  if (status && !status.votingOpen) {
    return <SoonScreen announcementAt={status.announcementAt} onLogout={logout} />;
  }

  const vote = async () => {
    if (!selected) return;
    setSaving(true);
    setError('');
    try {
      await api.castVote(nominationId, selected);
      const refreshed = await api.getNomination(nominationId);
      setItem(refreshed);
      setShowSuccess(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Не удалось проголосовать');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="app-shell mobile-app nomination-page">
      <MobileTopBar backTo="/vote" subtitle="Голосование" />

      <main className="page mobile-page has-sticky-bar">
        {error && <div className="error-banner">{error}</div>}

        <AnimatePresence mode="wait">
          {item && (
            <motion.div
              key={`${item.id}-${enterKey}`}
              className="nomination-flow"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            >
              <motion.div
                className="nomination-header glass-panel"
                initial={{ y: 20, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ duration: 0.45 }}
              >
                <span className="nomination-header-icon">🏆</span>
                <h1 className="section-title">{item.title}</h1>
                <p className="lead">{item.description}</p>
              </motion.div>

              <div className="nominees-mobile-list">
                {item.nominees.map((n, i) => (
                  <motion.button
                    key={n.id}
                    type="button"
                    className={`nominee-mobile-row ${selected === n.id ? 'selected' : ''}`}
                    onClick={() => setSelected(n.id)}
                    initial={{ opacity: 0, x: -12 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.08 + i * 0.05 }}
                    whileTap={{ scale: 0.98 }}
                  >
                    <div className="nominee-avatar">
                      <AuthImage src={n.imageUrl} alt={n.name} />
                      {selected === n.id && (
                        <motion.span
                          className="nominee-check"
                          initial={{ scale: 0 }}
                          animate={{ scale: 1 }}
                          transition={{ type: 'spring', stiffness: 400, damping: 18 }}
                        >
                          ✓
                        </motion.span>
                      )}
                    </div>
                    <div className="nominee-meta">
                      <h3>{n.name}</h3>
                      <span className="nominee-hint">
                        {selected === n.id ? 'Выбран' : 'Нажмите, чтобы выбрать'}
                      </span>
                    </div>
                  </motion.button>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      <motion.div
        className="vote-sticky-bar"
        initial={{ y: 80 }}
        animate={{ y: 0 }}
        transition={{ delay: 0.3, type: 'spring', stiffness: 200, damping: 24 }}
      >
        <button
          className="btn btn-primary btn-full vote-cta"
          type="button"
          disabled={!selected || saving}
          onClick={() => void vote()}
        >
          {saving ? 'Сохранение…' : '🏁 Проголосовать'}
        </button>
        <button
          className="btn btn-ghost btn-full btn-compact"
          type="button"
          onClick={() => navigate('/vote')}
        >
          Назад
        </button>
      </motion.div>

      <AnimatePresence>{showSuccess && <VoteSuccessOverlay onClose={() => setShowSuccess(false)} />}</AnimatePresence>
    </div>
  );
}