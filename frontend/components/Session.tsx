'use client';
import Link from 'next/link';
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, Meta, User } from '@/lib/api';
import { LanguageSwitcher, useI18n } from '@/lib/i18n';

interface Ctx {
  user: User | null;
  users: User[];
  meta: Meta | null;
  setUser: (u: User | null) => void;
  call: <T>(path: string, init?: RequestInit) => Promise<T>;
}

const SessionCtx = createContext<Ctx>(null as unknown as Ctx);
export const useSession = () => useContext(SessionCtx);

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const { t } = useI18n();
  const [users, setUsers] = useState<User[]>([]);
  const [meta, setMeta] = useState<Meta | null>(null);
  const [user, setUserState] = useState<User | null>(null);
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    Promise.all([api<User[]>('/users', null), api<Meta>('/meta', null)])
      .then(([us, m]) => {
        setUsers(us);
        setMeta(m);
        const saved = Number(localStorage.getItem('userId'));
        setUserState(us.find((u) => u.id === saved) ?? null);
      })
      .catch(() => setFailed(true))
      .finally(() => setReady(true));
  }, []);

  const setUser = (u: User | null) => {
    setUserState(u);
    if (u) localStorage.setItem('userId', String(u.id));
    else localStorage.removeItem('userId');
  };

  const call = useCallback(<T,>(path: string, init?: RequestInit) => api<T>(path, user?.id ?? null, init), [user]);

  return (
    <SessionCtx.Provider value={{ user, users, meta, setUser, call }}>
      <header className="topbar">
        <Link href="/" className="brand">
          <span className="brand-mark">₹</span>
          <span>
            <b>{t('app.title')}</b>
            <small>{t('app.office')}</small>
          </span>
        </Link>
        <div className="topbar-right">
          <LanguageSwitcher />
          {user && (
            <button className="user-chip" onClick={() => setUser(null)} title={t('common.changeUser')}>
              <span>{user.name}</span>
              <small>{t(`role.${user.role}`)} · {t('common.change')}</small>
            </button>
          )}
        </div>
      </header>
      <main className="container">
        {!ready ? (
          <div className="center muted">{t('common.loading')}</div>
        ) : failed ? (
          <div className="alert danger">{t('common.serverDown')}</div>
        ) : user ? (
          children
        ) : (
          <LoginPicker />
        )}
      </main>
    </SessionCtx.Provider>
  );
}

function LoginPicker() {
  const { users, setUser } = useSession();
  const { t } = useI18n();
  return (
    <div className="login">
      <h1>{t('login.hello')}</h1>
      <p className="muted">{t('login.pick')}</p>
      <div className="login-grid">
        {users.map((u) => (
          <button key={u.id} className="login-card" onClick={() => setUser(u)}>
            <b>{u.name}</b>
            <span>{t(`role.${u.role}`)}</span>
            {u.charge && <small>{u.charge}</small>}
          </button>
        ))}
      </div>
      <p className="hint">{t('login.demo')}</p>
    </div>
  );
}
