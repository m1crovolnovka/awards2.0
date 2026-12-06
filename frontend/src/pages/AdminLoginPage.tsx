import { useState, type FormEvent } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import * as api from '../api/endpoints';
import { useAuth } from '../hooks/AuthContext';

export function AdminLoginPage() {
  const { user, loginWithToken } = useAuth();
  const [login, setLogin] = useState('admin');
  const [password, setPassword] = useState('admin');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  if (user?.role === 'ADMIN') {
    return <Navigate to={user.mustChangePassword ? '/admin/change-password' : '/admin'} replace />;
  }
  if (user?.role === 'USER') return <Navigate to="/vote" replace />;

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await api.loginAdmin(login, password);
      loginWithToken(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ошибка входа');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="landing landing-welcome">
      <header className="topbar">
        <div className="topbar-start">
          <span className="f1-logo-mark">F1</span>
          <div className="brand">
            <span className="brand-mark">Премия группы</span>
            <span className="brand-sub">Race Control</span>
          </div>
        </div>
        <Link className="admin-link" to="/">
          Назад
        </Link>
      </header>
      <main className="page" style={{ maxWidth: 460, paddingTop: '2.5rem' }}>
        <motion.h1
          className="section-title"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
        >
          Вход администратора
        </motion.h1>
        <p className="lead">Только для управления премией.</p>
        {error && <div className="error-banner">{error}</div>}
        <motion.form
          className="panel"
          onSubmit={(e) => void onSubmit(e)}
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
        >
          <div className="field">
            <label htmlFor="login">Логин</label>
            <input id="login" value={login} onChange={(e) => setLogin(e.target.value)} autoComplete="username" />
          </div>
          <div className="field">
            <label htmlFor="password">Пароль</label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
            />
          </div>
          <button className="btn btn-primary btn-full" type="submit" disabled={loading}>
            {loading ? 'Вход…' : 'Войти'}
          </button>
        </motion.form>
      </main>
    </div>
  );
}