import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import * as api from '../api/endpoints';
import type { AdminUserView } from '../api/endpoints';
import { AuthImage } from '../components/AuthImage';
import { ImageUploadPreview } from '../components/ImageUploadPreview';
import { NomineePicker } from '../components/NomineePicker';
import { Modal } from '../components/ui/Modal';
import { useAuth } from '../hooks/AuthContext';
import type { NominationCard, NominationStats, NomineeAdminView, VotingStatus } from '../types';

type Tab = 'stats' | 'nominations' | 'nominees' | 'users' | 'reports' | 'account';

function toLocalInput(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function AdminDashboard() {
  const { logout, loginWithToken, user } = useAuth();
  const [tab, setTab] = useState<Tab>('stats');
  const [status, setStatus] = useState<VotingStatus | null>(null);
  const [stats, setStats] = useState<NominationStats[]>([]);
  const [nominations, setNominations] = useState<NominationCard[]>([]);
  const [nominees, setNominees] = useState<NomineeAdminView[]>([]);
  const [users, setUsers] = useState<AdminUserView[]>([]);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [openTie, setOpenTie] = useState<number | null>(null);
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [announcementLocal, setAnnouncementLocal] = useState('');

  const [nomineeForm, setNomineeForm] = useState({ name: '', reportName: '', image: null as File | null });
  const [nominationForm, setNominationForm] = useState({
    title: '',
    description: '',
    image: null as File | null,
    nomineeIds: [] as number[],
  });
  const [credForm, setCredForm] = useState({
    currentPassword: '',
    newLogin: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [credSaving, setCredSaving] = useState(false);
  const [editNominee, setEditNominee] = useState<NomineeAdminView | null>(null);
  const [editNomineeForm, setEditNomineeForm] = useState({
    name: '',
    reportName: '',
    image: null as File | null,
  });
  const [editNomination, setEditNomination] = useState<NominationCard | null>(null);
  const [editNominationForm, setEditNominationForm] = useState({
    title: '',
    description: '',
    image: null as File | null,
    nomineeIds: [] as number[],
  });
  const [editSaving, setEditSaving] = useState(false);

  const refresh = useCallback(async () => {
    setError('');
    try {
      const [st, stStats, noms, nomsList, voters] = await Promise.all([
        api.adminVotingStatus(),
        api.adminStats(),
        api.adminNominees(),
        api.adminNominations(),
        api.adminUsers(),
      ]);
      setStatus(st);
      setAnnouncementLocal(toLocalInput(st.announcementAt));
      setStats(stStats);
      setNominees(noms);
      setNominations(nomsList);
      setUsers(voters);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Ошибка загрузки');
    }
  }, []);

  const unresolvedTies = useMemo(() => stats.filter((s) => s.hasTie), [stats]);
  const hasUnresolvedTies = unresolvedTies.length > 0;

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const flash = (text: string) => {
    setMessage(text);
    window.setTimeout(() => setMessage(''), 2500);
  };

  const onEndVoting = async () => {
    try {
      const iso = announcementLocal ? new Date(announcementLocal).toISOString() : undefined;
      const st = await api.endVoting(iso);
      setStatus(st);
      await refresh();
      flash('Голосование завершено');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Ошибка');
    }
  };

  const onResume = async () => {
    try {
      const st = await api.resumeVoting();
      setStatus(st);
      await refresh();
      flash('Голосование продолжено');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Ошибка');
    }
  };

  const onSaveAnnouncement = async () => {
    try {
      const iso = announcementLocal ? new Date(announcementLocal).toISOString() : null;
      const st = await api.setAnnouncementAt(iso);
      setStatus(st);
      setAnnouncementLocal(toLocalInput(st.announcementAt));
      flash(iso ? 'Таймер для пользователей сохранён' : 'Таймер очищен');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Ошибка');
    }
  };

  const createNominee = async (e: FormEvent) => {
    e.preventDefault();
    const form = new FormData();
    form.append('name', nomineeForm.name);
    form.append('reportName', nomineeForm.reportName);
    if (nomineeForm.image) form.append('image', nomineeForm.image);
    try {
      await api.createNominee(form);
      setNomineeForm({ name: '', reportName: '', image: null });
      await refresh();
      flash('Номинант создан');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ошибка');
    }
  };

  const openEditNominee = (n: NomineeAdminView) => {
    setEditNominee(n);
    setEditNomineeForm({ name: n.name, reportName: n.reportName, image: null });
  };

  const saveEditNominee = async () => {
    if (!editNominee) return;
    setEditSaving(true);
    setError('');
    try {
      const form = new FormData();
      form.append('name', editNomineeForm.name);
      form.append('reportName', editNomineeForm.reportName);
      if (editNomineeForm.image) form.append('image', editNomineeForm.image);
      await api.updateNominee(editNominee.id, form);
      setEditNominee(null);
      await refresh();
      flash('Номинант обновлён');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ошибка');
    } finally {
      setEditSaving(false);
    }
  };

  const openEditNomination = (n: NominationCard) => {
    setEditNomination(n);
    setEditNominationForm({
      title: n.title,
      description: n.description || '',
      image: null,
      nomineeIds: n.nominees.map((x) => x.id),
    });
  };

  const saveEditNomination = async () => {
    if (!editNomination) return;
    setEditSaving(true);
    setError('');
    try {
      const form = new FormData();
      form.append('title', editNominationForm.title);
      form.append('description', editNominationForm.description);
      form.append('nomineeIds', editNominationForm.nomineeIds.join(','));
      if (editNominationForm.image) form.append('image', editNominationForm.image);
      await api.updateNomination(editNomination.id, form);
      setEditNomination(null);
      await refresh();
      flash('Номинация обновлена');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ошибка');
    } finally {
      setEditSaving(false);
    }
  };

  const createNomination = async (e: FormEvent) => {
    e.preventDefault();
    const form = new FormData();
    form.append('title', nominationForm.title);
    form.append('description', nominationForm.description);
    form.append('nomineeIds', nominationForm.nomineeIds.join(','));
    if (nominationForm.image) form.append('image', nominationForm.image);
    try {
      await api.createNomination(form);
      setNominationForm({ title: '', description: '', image: null, nomineeIds: [] });
      await refresh();
      flash('Номинация создана');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ошибка');
    }
  };

  const totalVotes = stats.reduce((sum, s) => sum + (s.totalVotes || 0), 0);

  return (
    <div className="app-shell admin-shell">
      <header className="topbar admin-topbar">
        <div className="topbar-start">
          <Link to="/" className="f1-logo-mark topbar-home-link" aria-label="На главную">
            F1
          </Link>
          <div className="brand">
            <span className="brand-mark">Премия группы</span>
            <span className="brand-sub">Панель администратора</span>
          </div>
        </div>
        <div className="actions topbar-end">
          <span className={`status-pill ${status?.votingOpen ? 'open' : 'closed'}`}>
            {status?.votingOpen ? '● Открыто' : '● Завершено'}
          </span>
          <button className="btn btn-ghost btn-compact" type="button" onClick={logout}>
            Выйти
          </button>
        </div>
      </header>

      <main className="page">
        {error && <div className="error-banner">{error}</div>}
        {message && <div className="success-banner">{message}</div>}

        <div className="admin-grid">
          <nav className="admin-nav">
            {(
              [
                ['stats', 'Главная'],
                ['nominations', 'Номинации'],
                ['nominees', 'Номинанты'],
                ['users', 'Пользователи'],
                ['reports', 'Отчёты'],
                ['account', 'Настройки'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                className={tab === key ? 'active' : ''}
                onClick={() => setTab(key)}
              >
                {label}
              </button>
            ))}
          </nav>

          <section>
            {tab === 'stats' && (
              <div>
                <div className="admin-stat-grid">
                  <div className="admin-stat-card">
                    <span>Проголосовало</span>
                    <strong>{totalVotes}</strong>
                  </div>
                  <div className="admin-stat-card">
                    <span>Номинаций</span>
                    <strong>{nominations.length}</strong>
                  </div>
                  <div className="admin-stat-card">
                    <span>Номинантов</span>
                    <strong>{nominees.length}</strong>
                  </div>
                </div>

                <div className="panel" style={{ marginBottom: '1rem' }}>
                  <h2 className="section-title" style={{ fontSize: '1.35rem' }}>
                    Управление голосованием
                  </h2>
                  <div className="field">
                    <label>Время объявления (таймер у пользователей)</label>
                    <input
                      type="datetime-local"
                      value={announcementLocal}
                      onChange={(e) => setAnnouncementLocal(e.target.value)}
                    />
                    <p className="field-hint">
                      Сохраните время — пользователи увидят обратный отсчёт на экране номинаций.
                      При завершении голосования это же время покажется на экране «Скоро».
                    </p>
                  </div>
                  <div className="actions">
                    <button className="btn btn-ghost" type="button" onClick={() => void onSaveAnnouncement()}>
                      Сохранить таймер
                    </button>
                    {status?.votingOpen ? (
                      <button className="btn btn-primary" type="button" onClick={() => void onEndVoting()}>
                        Завершить голосование
                      </button>
                    ) : (
                      <button className="btn btn-primary" type="button" onClick={() => void onResume()}>
                        Продолжить голосование
                      </button>
                    )}
                  </div>
                </div>

                {stats.map((s) => (
                  <div key={s.nominationId}>
                    <div className={`stats-row ${s.hasTie ? 'winner-gold' : ''}`}>
                      <div>
                        <strong style={{ fontSize: '1.15rem', fontWeight: 800 }}>
                          {s.title}
                        </strong>
                        <div style={{ color: 'var(--text-2)' }}>Голосов: {s.totalVotes}</div>
                      </div>
                      <div className="actions">
                        {s.hasTie && (
                          <>
                            <span className="tie-flag" title="Ничья">
                              !
                            </span>
                            <button
                              className="btn btn-ghost"
                              type="button"
                              onClick={() => setOpenTie(openTie === s.nominationId ? null : s.nominationId)}
                            >
                              Разобрать ничью
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                    {openTie === s.nominationId && s.hasTie && (
                      <div className="tie-panel">
                        <p style={{ marginTop: 0 }}>Лидируют с одинаковым числом голосов:</p>
                        <div className="actions">
                          {s.leaders.map((l) => (
                            <button
                              key={l.nomineeId}
                              className="btn btn-primary"
                              type="button"
                              onClick={() =>
                                void api
                                  .resolveTie(s.nominationId, l.nomineeId)
                                  .then(() => refresh())
                                  .then(() => flash('Победитель выбран'))
                                  .catch((err) => setError(err instanceof Error ? err.message : 'Ошибка'))
                              }
                            >
                              {l.name} ({l.votes})
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                    {!status?.votingOpen && s.breakdown.length > 0 && (
                      <div className="panel" style={{ marginBottom: '1rem' }}>
                        {s.breakdown.map((b) => (
                          <div key={b.nomineeId} style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <span>{b.name}</span>
                            <span>{b.votes}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            {tab === 'nominees' && (
              <div>
                <form className="panel" onSubmit={(e) => void createNominee(e)} style={{ marginBottom: '1rem' }}>
                  <h2 style={{ fontFamily: 'var(--font-display)', textTransform: 'uppercase', marginTop: 0 }}>
                    Новый номинант
                  </h2>
                  <div className="field">
                    <label>Имя</label>
                    <input
                      value={nomineeForm.name}
                      onChange={(e) => setNomineeForm({ ...nomineeForm, name: e.target.value })}
                      required
                    />
                  </div>
                  <div className="field">
                    <label>Имя для отчёта (не показывается в UI)</label>
                    <input
                      value={nomineeForm.reportName}
                      onChange={(e) => setNomineeForm({ ...nomineeForm, reportName: e.target.value })}
                      required
                    />
                  </div>
                  <ImageUploadPreview
                    label="Картинка"
                    variant="avatar"
                    file={nomineeForm.image}
                    onChange={(image) => setNomineeForm({ ...nomineeForm, image })}
                  />
                  <button className="btn btn-primary" type="submit">
                    Создать
                  </button>
                </form>

                <div className="table-list">
                  {nominees.map((n) => (
                    <div className="table-item" key={n.id}>
                      <AuthImage src={n.imageUrl} alt={n.name} />
                      <div>
                        <strong>{n.name}</strong>
                        <div style={{ color: 'var(--muted)', fontSize: '0.85rem' }}>
                          report: {n.reportName}
                        </div>
                      </div>
                      <div className="table-item-actions">
                        <button className="btn btn-ghost" type="button" onClick={() => openEditNominee(n)}>
                          Изменить
                        </button>
                        <button
                          className="btn btn-danger"
                          type="button"
                          onClick={() =>
                            void api
                              .deleteNominee(n.id)
                              .then(refresh)
                              .catch((err) => setError(err instanceof Error ? err.message : 'Ошибка'))
                          }
                        >
                          Удалить
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {tab === 'nominations' && (
              <div>
                <form className="panel" onSubmit={(e) => void createNomination(e)} style={{ marginBottom: '1rem' }}>
                  <h2 style={{ fontFamily: 'var(--font-display)', textTransform: 'uppercase', marginTop: 0 }}>
                    Новая номинация
                  </h2>
                  <div className="field">
                    <label>Название</label>
                    <input
                      value={nominationForm.title}
                      onChange={(e) => setNominationForm({ ...nominationForm, title: e.target.value })}
                      required
                    />
                  </div>
                  <div className="field">
                    <label>Описание</label>
                    <textarea
                      rows={3}
                      value={nominationForm.description}
                      onChange={(e) =>
                        setNominationForm({ ...nominationForm, description: e.target.value })
                      }
                    />
                  </div>
                  <ImageUploadPreview
                    label="Картинка"
                    variant="cover"
                    file={nominationForm.image}
                    onChange={(image) => setNominationForm({ ...nominationForm, image })}
                  />
                  <NomineePicker
                    nominees={nominees}
                    selectedIds={nominationForm.nomineeIds}
                    onChange={(nomineeIds) => setNominationForm((prev) => ({ ...prev, nomineeIds }))}
                  />
                  <button className="btn btn-primary" type="submit">
                    Создать номинацию
                  </button>
                </form>

                <div className="noms-rail">
                  {nominations.map((n) => (
                    <article className="nom-card" key={n.id} style={{ cursor: 'default' }}>
                      <div className="nom-card-body">
                        <div>
                          <h2>{n.title}</h2>
                          <p>{n.description}</p>
                          <p style={{ color: 'var(--silver)' }}>
                            Номинантов: {n.nominees.length}
                          </p>
                        </div>
                        <div className="actions" style={{ flexWrap: 'wrap' }}>
                          <button className="btn btn-ghost" type="button" onClick={() => openEditNomination(n)}>
                            Изменить
                          </button>
                          <button
                            className="btn btn-danger"
                            type="button"
                            onClick={() =>
                              void api
                                .deleteNomination(n.id)
                                .then(refresh)
                                .catch((err) => setError(err instanceof Error ? err.message : 'Ошибка'))
                            }
                          >
                            Удалить
                          </button>
                        </div>
                      </div>
                      <div className="nom-card-media">
                        <AuthImage src={n.imageUrl} alt={n.title} />
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            )}

            {tab === 'users' && (
              <div>
                <div className="panel" style={{ marginBottom: '1rem' }}>
                  <h2 className="section-title" style={{ fontSize: '1.35rem' }}>
                    Управление пользователями
                  </h2>
                  <p className="lead" style={{ marginTop: 0 }}>
                    Голоса пользователя: сколько номинаций закрыто из общего числа. Удаление убирает и все его голоса.
                  </p>
                </div>
                <div className="table-list">
                  {users.map((u) => (
                    <div className="table-item user-row" key={u.id}>
                      <div className="user-avatar-cell">
                        {u.photoUrl ? (
                          <img src={u.photoUrl} alt="" className="user-tg-photo" />
                        ) : (
                          <div className="auth-image-fallback user-tg-photo" />
                        )}
                      </div>
                      <div>
                        <strong>{u.firstName || u.username || `id ${u.id}`}</strong>
                        <div style={{ color: 'var(--text-2)', fontSize: '0.85rem' }}>
                          @{u.username || '—'} · голосов {u.votesCast} из {u.nominationsTotal}
                        </div>
                      </div>
                      <button
                        className="btn btn-danger"
                        type="button"
                        onClick={() => {
                          if (!window.confirm('Удалить пользователя и все его голоса?')) return;
                          void api
                            .deleteUser(u.id)
                            .then(refresh)
                            .then(() => flash('Пользователь удалён'))
                            .catch((err) => setError(err instanceof Error ? err.message : 'Ошибка'));
                        }}
                      >
                        Удалить
                      </button>
                    </div>
                  ))}
                  {users.length === 0 && <div className="panel">Пока нет пользователей с ролью USER.</div>}
                </div>
              </div>
            )}

            {tab === 'reports' && (
              <div className="panel">
                <h2 className="section-title" style={{ fontSize: '1.35rem' }}>
                  PDF-отчёты
                </h2>
                <p className="lead">Доступны после завершения голосования.</p>
                {hasUnresolvedTies && (
                  <div className="error-banner">
                    Есть номинации с ничьей ({unresolvedTies.length}). Перед отчётом победителей выберите победителя.
                  </div>
                )}
                <div className="actions">
                  <button
                    className="btn btn-primary"
                    type="button"
                    disabled={!!status?.votingOpen}
                    onClick={() => {
                      if (hasUnresolvedTies) {
                        setReportModalOpen(true);
                        return;
                      }
                      void api
                        .downloadWinnersReport()
                        .then(() => flash('Скачан winners.pdf'))
                        .catch((err) => setError(err instanceof Error ? err.message : 'Ошибка'));
                    }}
                  >
                    Отчёт победителей{hasUnresolvedTies ? ' !' : ''}
                  </button>
                  <button
                    className="btn btn-ghost"
                    type="button"
                    disabled={!!status?.votingOpen}
                    onClick={() =>
                      void api
                        .downloadDetailedReport()
                        .then(() => flash('Скачан votes-detailed.pdf'))
                        .catch((err) => setError(err instanceof Error ? err.message : 'Ошибка'))
                    }
                  >
                    Детальный по голосам
                  </button>
                </div>
              </div>
            )}

            {tab === 'account' && (
              <form
                className="panel"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (credForm.newPassword !== credForm.confirmPassword) {
                    setError('Новый пароль и подтверждение не совпадают');
                    return;
                  }
                  setCredSaving(true);
                  setError('');
                  void api
                    .changeAdminCredentials(
                      credForm.currentPassword,
                      credForm.newLogin || user?.username || '',
                      credForm.newPassword,
                    )
                    .then((res) => {
                      loginWithToken(res);
                      setCredForm({
                        currentPassword: '',
                        newLogin: '',
                        newPassword: '',
                        confirmPassword: '',
                      });
                      flash('Логин и пароль обновлены');
                    })
                    .catch((err) => setError(err instanceof Error ? err.message : 'Ошибка'))
                    .finally(() => setCredSaving(false));
                }}
              >
                <h2 style={{ fontFamily: 'var(--font-display)', textTransform: 'uppercase', marginTop: 0 }}>
                  Смена логина и пароля
                </h2>
                <p className="lead" style={{ marginTop: 0 }}>
                  Текущий логин: <strong>{user?.username}</strong>
                </p>
                <div className="field">
                  <label>Текущий пароль</label>
                  <input
                    type="password"
                    value={credForm.currentPassword}
                    onChange={(e) => setCredForm({ ...credForm, currentPassword: e.target.value })}
                    required
                    autoComplete="current-password"
                  />
                </div>
                <div className="field">
                  <label>Новый логин</label>
                  <input
                    value={credForm.newLogin}
                    onChange={(e) => setCredForm({ ...credForm, newLogin: e.target.value })}
                    placeholder={user?.username || 'новый логин'}
                    minLength={3}
                    required
                    autoComplete="username"
                  />
                </div>
                <div className="field">
                  <label>Новый пароль</label>
                  <input
                    type="password"
                    value={credForm.newPassword}
                    onChange={(e) => setCredForm({ ...credForm, newPassword: e.target.value })}
                    minLength={6}
                    required
                    autoComplete="new-password"
                  />
                </div>
                <div className="field">
                  <label>Повторите новый пароль</label>
                  <input
                    type="password"
                    value={credForm.confirmPassword}
                    onChange={(e) => setCredForm({ ...credForm, confirmPassword: e.target.value })}
                    minLength={6}
                    required
                    autoComplete="new-password"
                  />
                </div>
                <button className="btn btn-primary" type="submit" disabled={credSaving}>
                  {credSaving ? 'Сохранение…' : 'Сохранить'}
                </button>
              </form>
            )}
          </section>
        </div>
      </main>

      <Modal
        open={!!editNominee}
        onClose={() => setEditNominee(null)}
        title="Редактировать номинанта"
        footer={
          <>
            <button
              className="btn btn-primary"
              type="button"
              disabled={editSaving || !editNomineeForm.name || !editNomineeForm.reportName}
              onClick={() => void saveEditNominee()}
            >
              {editSaving ? 'Сохранение…' : 'Сохранить'}
            </button>
            <button className="btn btn-ghost" type="button" onClick={() => setEditNominee(null)}>
              Отмена
            </button>
          </>
        }
      >
        <div className="field">
          <label>Имя</label>
          <input
            value={editNomineeForm.name}
            onChange={(e) => setEditNomineeForm({ ...editNomineeForm, name: e.target.value })}
            required
          />
        </div>
        <div className="field">
          <label>Имя для отчёта</label>
          <input
            value={editNomineeForm.reportName}
            onChange={(e) => setEditNomineeForm({ ...editNomineeForm, reportName: e.target.value })}
            required
          />
        </div>
        <ImageUploadPreview
          label="Картинка"
          variant="avatar"
          file={editNomineeForm.image}
          existingUrl={editNominee?.imageUrl}
          onChange={(image) => setEditNomineeForm({ ...editNomineeForm, image })}
        />
      </Modal>

      <Modal
        open={!!editNomination}
        onClose={() => setEditNomination(null)}
        title="Редактировать номинацию"
        footer={
          <>
            <button
              className="btn btn-primary"
              type="button"
              disabled={
                editSaving ||
                !editNominationForm.title ||
                editNominationForm.nomineeIds.length === 0
              }
              onClick={() => void saveEditNomination()}
            >
              {editSaving ? 'Сохранение…' : 'Сохранить'}
            </button>
            <button className="btn btn-ghost" type="button" onClick={() => setEditNomination(null)}>
              Отмена
            </button>
          </>
        }
      >
        <div className="field">
          <label>Название</label>
          <input
            value={editNominationForm.title}
            onChange={(e) => setEditNominationForm({ ...editNominationForm, title: e.target.value })}
            required
          />
        </div>
        <div className="field">
          <label>Описание</label>
          <textarea
            rows={3}
            value={editNominationForm.description}
            onChange={(e) =>
              setEditNominationForm({ ...editNominationForm, description: e.target.value })
            }
          />
        </div>
        <ImageUploadPreview
          label="Картинка"
          variant="cover"
          file={editNominationForm.image}
          existingUrl={editNomination?.imageUrl}
          onChange={(image) => setEditNominationForm({ ...editNominationForm, image })}
        />
        <NomineePicker
          nominees={nominees}
          selectedIds={editNominationForm.nomineeIds}
          onChange={(nomineeIds) => setEditNominationForm((prev) => ({ ...prev, nomineeIds }))}
        />
      </Modal>

      <Modal
        open={reportModalOpen}
        onClose={() => setReportModalOpen(false)}
        title="Ничья перед отчётом"
        footer={
          <>
            <button
              className="btn btn-primary"
              type="button"
              disabled={hasUnresolvedTies}
              onClick={() => {
                void api
                  .downloadWinnersReport()
                  .then(() => {
                    setReportModalOpen(false);
                    flash('Скачан winners.pdf');
                  })
                  .catch((err) => setError(err instanceof Error ? err.message : 'Ошибка'));
              }}
            >
              Скачать отчёт
            </button>
            <button className="btn btn-ghost" type="button" onClick={() => setReportModalOpen(false)}>
              Закрыть
            </button>
          </>
        }
      >
        <p style={{ marginTop: 0 }}>
          В номинациях одинаковый максимум голосов. Выберите победителя, затем скачайте отчёт.
        </p>
        {unresolvedTies.map((s) => (
          <div key={s.nominationId} className="tie-panel">
            <strong>{s.title}</strong>
            <div style={{ color: 'var(--text-2)', margin: '0.35rem 0' }}>Всего голосов: {s.totalVotes}</div>
            <div className="actions" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
              {s.leaders.map((l) => {
                const avatar = nominees.find((n) => n.id === l.nomineeId)?.imageUrl;
                return (
                  <button
                    key={l.nomineeId}
                    className="btn btn-ghost nominee-pick-row"
                    type="button"
                    style={{ justifyContent: 'flex-start' }}
                    onClick={() =>
                      void api
                        .resolveTie(s.nominationId, l.nomineeId)
                        .then(refresh)
                        .then(() => flash(`Победитель: ${l.name}`))
                        .catch((err) => setError(err instanceof Error ? err.message : 'Ошибка'))
                    }
                  >
                    <span className="nominee-pick-avatar">
                      <AuthImage src={avatar} alt={l.name} />
                    </span>
                    <span>
                      {l.name} · {l.votes} голос.
                    </span>
                  </button>
                );
              })}
            </div>
            {s.breakdown.length > 0 && (
              <details style={{ marginTop: '0.75rem' }}>
                <summary>Полная статистика</summary>
                <ul style={{ margin: '0.5rem 0 0', paddingLeft: '1.1rem', color: 'var(--text-2)' }}>
                  {s.breakdown.map((b) => (
                    <li key={b.nomineeId}>
                      {b.name}: {b.votes}
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </div>
        ))}
      </Modal>
    </div>
  );
}
