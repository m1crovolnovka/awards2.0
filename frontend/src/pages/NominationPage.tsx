import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import * as api from '../api/endpoints';
import { AuthImage } from '../components/AuthImage';
import { MobileTopBar } from '../components/MobileTopBar';
import { NominationThemeIcon } from '../components/f1/ThemeIcons';
import { ConfettiBurst } from '../components/fx/ConfettiBurst';
import { Modal } from '../components/ui/Modal';
import { prefetchImages } from '../api/imageCache';
import { CountdownTimer } from '../components/CountdownTimer';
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
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const [error, setError] = useState('');
  const [iconIndex, setIconIndex] = useState(0);
  const [allNominations, setAllNominations] = useState<NominationCard[]>([]);

  useEffect(() => {
    void (async () => {
      try {
        const [n, st, list] = await Promise.all([
          api.getNomination(nominationId),
          api.getVotingStatus(),
          api.listNominations(),
        ]);
        setItem(n);
        setStatus(st);
        setSelected(n.myVoteNomineeId);
        setAllNominations(list);
        setShowSuccess(false);
        const idx = list.findIndex((x) => x.id === nominationId);
        setIconIndex(idx >= 0 ? idx : 0);
        prefetchImages([n.imageUrl, ...n.nominees.map((x) => x.imageUrl)]);
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Ошибка');
      }
    })();
  }, [nominationId]);

  const nomineesSorted = useMemo(() => {
    if (!item) return [];
    return [...item.nominees].sort((a, b) => a.name.localeCompare(b.name, 'ru'));
  }, [item]);

  const selectedNominee = nomineesSorted.find((n) => n.id === selected) ?? null;
  const alreadyVoted = Boolean(item?.myVoteNomineeId);
  const selectionChanged =
    alreadyVoted && selected !== null && selected !== item?.myVoteNomineeId;
  const currentIndex = allNominations.findIndex((n) => n.id === nominationId);
  const prevNomination = currentIndex > 0 ? allNominations[currentIndex - 1] : null;
  const nextNomination =
    currentIndex >= 0 && currentIndex < allNominations.length - 1
      ? allNominations[currentIndex + 1]
      : null;

  if (status && !status.votingOpen) {
    return <SoonScreen announcementAt={status.announcementAt} onLogout={logout} />;
  }

  const submitVote = async () => {
    if (!selected) return;
    setSaving(true);
    setError('');
    try {
      await api.castVote(nominationId, selected);
      const refreshed = await api.getNomination(nominationId);
      setItem(refreshed);
      setSelected(refreshed.myVoteNomineeId);
      setConfirmOpen(false);
      setShowSuccess(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Не удалось проголосовать');
      setConfirmOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const onCancelVote = async () => {
    setSaving(true);
    setError('');
    try {
      await api.cancelVote(nominationId);
      const refreshed = await api.getNomination(nominationId);
      setItem(refreshed);
      setSelected(null);
      setShowSuccess(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Не удалось отменить голос');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="app-shell mobile-app nomination-page">
      <MobileTopBar backTo="/vote" subtitle="Голосование" />

      <main className="page mobile-page has-sticky-bar">
        {error && <div className="error-banner">{error}</div>}
        {status?.announcementAt && (
          <CountdownTimer announcementAt={status.announcementAt} variant="compact" />
        )}

        <AnimatePresence mode="wait">
          {item && (
            <motion.div
              key={item.id}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            >
              <motion.div className="nomination-banner nom-banner-lg">
                <div className="nomination-banner-media">
                  <div className="nomination-banner-art">
                    {item.imageUrl ? (
                      <AuthImage
                        src={item.imageUrl}
                        alt={item.title}
                        className="nomination-banner-img"
                        priority
                      />
                    ) : (
                      <div className="nom-media-fallback">
                        <NominationThemeIcon index={iconIndex} className="theme-icon theme-icon-lg" />
                      </div>
                    )}
                  </div>
                </div>
                <div className="nomination-banner-body">
                  <h1 className="section-title">{item.title}</h1>
                  {item.description && <p className="lead">{item.description}</p>}
                  <p className="nomination-hint">
                    {alreadyVoted
                      ? 'Голос учтён — можно изменить выбор или отменить'
                      : 'Выберите одного номинанта'}
                  </p>
                </div>
              </motion.div>

              <div className="nominees-media-grid">
                {nomineesSorted.map((n, i) => {
                  const isSelected = selected === n.id;
                  const dimmed = selected !== null && !isSelected;
                  return (
                    <motion.button
                      key={n.id}
                      type="button"
                      className={`nominee-media-card ${isSelected ? 'selected' : ''} ${dimmed ? 'dimmed' : ''}`}
                      onClick={() => setSelected(n.id)}
                      initial={{ opacity: 0, y: 14 }}
                      animate={{ opacity: 1, y: 0, scale: isSelected ? 1.02 : 1 }}
                      transition={{ delay: 0.05 + i * 0.04, type: 'spring', stiffness: 340, damping: 24 }}
                      whileTap={{ scale: 0.985 }}
                    >
                      <div className="nominee-media-photo">
                        <AuthImage src={n.imageUrl} alt={n.name} className="nominee-media-img" />
                        <AnimatePresence>
                          {isSelected && (
                            <motion.span
                              className="nominee-check nominee-check-lg"
                              initial={{ scale: 0 }}
                              animate={{ scale: 1 }}
                              exit={{ scale: 0 }}
                              transition={{ type: 'spring', stiffness: 420, damping: 16 }}
                            >
                              ✓
                            </motion.span>
                          )}
                        </AnimatePresence>
                      </div>
                      <div className="nominee-media-meta">
                        <h3>{n.name}</h3>
                        <span className="nominee-hint">
                          {isSelected
                            ? alreadyVoted && !selectionChanged
                              ? 'Ваш текущий голос'
                              : 'Выбран'
                            : 'Нажмите, чтобы выбрать'}
                        </span>
                      </div>
                    </motion.button>
                  );
                })}
              </div>

              <nav className="nom-pager" aria-label="Переход между номинациями">
                {prevNomination ? (
                  <button
                    className="btn btn-ghost"
                    type="button"
                    onClick={() => navigate(`/vote/${prevNomination.id}`)}
                  >
                    ← {prevNomination.title}
                  </button>
                ) : (
                  <span />
                )}
                {nextNomination ? (
                  <button
                    className="btn btn-ghost"
                    type="button"
                    onClick={() => navigate(`/vote/${nextNomination.id}`)}
                  >
                    {nextNomination.title} →
                  </button>
                ) : (
                  <span />
                )}
              </nav>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      <motion.div
        className="vote-sticky-bar"
        initial={{ y: 80 }}
        animate={{ y: 0 }}
        transition={{ delay: 0.2, type: 'spring', stiffness: 220, damping: 22 }}
      >
        {!alreadyVoted || selectionChanged ? (
          <button
            className="btn btn-primary btn-full vote-cta"
            type="button"
            disabled={!selected || saving}
            onClick={() => setConfirmOpen(true)}
          >
            {saving ? 'Сохранение…' : selectionChanged ? 'Изменить голос' : 'Проголосовать'}
          </button>
        ) : null}
        {alreadyVoted && (
          <button
            className="btn btn-danger btn-full"
            type="button"
            disabled={saving}
            onClick={() => void onCancelVote()}
          >
            {saving ? 'Отмена…' : 'Отменить голос'}
          </button>
        )}
        <button className="btn btn-ghost btn-full btn-compact" type="button" onClick={() => navigate('/vote')}>
          Назад
        </button>
      </motion.div>

      <Modal
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title={selectionChanged ? 'Изменить голос?' : 'Подтвердить голос?'}
        footer={
          <>
            <button className="btn btn-primary" type="button" disabled={saving} onClick={() => void submitVote()}>
              Подтвердить
            </button>
            <button className="btn btn-ghost" type="button" onClick={() => setConfirmOpen(false)}>
              Вернуться назад
            </button>
          </>
        }
      >
        {selectedNominee && (
          <div className="confirm-nominee">
            <AuthImage src={selectedNominee.imageUrl} alt={selectedNominee.name} />
            <div>
              <strong>{selectedNominee.name}</strong>
              <div className="nominee-hint">Номинация: {item?.title}</div>
            </div>
          </div>
        )}
      </Modal>

      <AnimatePresence>
        {showSuccess && (
          <motion.div
            className="vote-success-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <motion.div
              className="vote-success-card"
              initial={{ scale: 0.9, y: 24 }}
              animate={{ scale: 1, y: 0 }}
              transition={{ type: 'spring', stiffness: 280, damping: 20 }}
            >
              <ConfettiBurst />
              <motion.div
                className="vote-success-art"
                initial={{ rotate: -8, scale: 0.85 }}
                animate={{ rotate: 0, scale: 1 }}
                transition={{ type: 'spring', stiffness: 260, damping: 14 }}
              >
                <img src="/art/vote-success-scene.jpg" alt="" />
              </motion.div>
              <motion.h2 initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 0.1 }}>
                Спасибо за ваш голос!
              </motion.h2>
              <p>Ваш выбор учтён</p>
              <div className="vote-success-actions">
                <button
                  className="btn btn-primary btn-full"
                  type="button"
                  onClick={() => setShowSuccess(false)}
                >
                  Остаться на странице
                </button>
                <Link className="btn btn-ghost btn-full" to="/vote" onClick={() => setShowSuccess(false)}>
                  На главную
                </Link>
                {nextNomination && (
                  <button
                    className="btn btn-ghost btn-full"
                    type="button"
                    onClick={() => {
                      setShowSuccess(false);
                      navigate(`/vote/${nextNomination.id}`);
                    }}
                  >
                    Следующая номинация
                  </button>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}