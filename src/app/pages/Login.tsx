import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Button, Icon, Input, Menu, MenuItem, logoMark } from '../../components';
import bg from '../../assets/login-bg.jpg';
import { DEMO_ACCOUNTS, useAuth } from '../auth';
import './Login.css';

const LANGS = ['繁體中文', '簡體中文', '英文'];

/** 登入頁｜對應 Figma 登入畫面（初始／輸入提示／帳密錯誤／登入中） */
export function Login() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [account, setAccount] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(false);
  const [lang, setLang] = useState(LANGS[0]);
  const [langOpen, setLangOpen] = useState(false);
  const langRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!langOpen) return;
    const h = (e: MouseEvent) => langRef.current && !langRef.current.contains(e.target as Node) && setLangOpen(false);
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, [langOpen]);

  if (user) return <Navigate to={(location.state as { from?: string } | null)?.from ?? '/map'} replace />;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    // 模擬登入延遲，呈現「登入中」狀態
    window.setTimeout(() => {
      const ok = login(account, password);
      setLoading(false);
      setError(!ok);
      if (ok) navigate((location.state as { from?: string } | null)?.from ?? '/map', { replace: true });
    }, 500);
  };

  return (
    <div className="lg" style={{ backgroundImage: `url(${bg})` }}>
      <div className="lg__lang" ref={langRef}>
        <button type="button" className="lg__lang-btn" aria-label="切換語言" aria-expanded={langOpen} onClick={() => setLangOpen((o) => !o)}>
          <Icon name="language" size={24} />
        </button>
        {langOpen && (
          <Menu className="lg__lang-menu">
            {LANGS.map((l) => (
              <MenuItem
                key={l}
                selected={l === lang}
                onClick={() => {
                  setLang(l);
                  setLangOpen(false);
                }}
              >
                {l}
              </MenuItem>
            ))}
          </Menu>
        )}
      </div>

      <form className="lg__card" onSubmit={submit} noValidate>
        <img src={logoMark} alt="" width={48} height={48} />
        <h1 className="lg__title">樹木管理養護平台</h1>
        <div className="lg__fields">
          <Input
            appearance="outlined"
            leadingIcon="hugeicons:user-circle"
            placeholder="帳號"
            aria-label="帳號"
            autoComplete="username"
            value={account}
            error={error ? ' ' : undefined}
            onChange={(e) => {
              setAccount(e.target.value);
              setError(false);
            }}
          />
          <Input
            appearance="outlined"
            type="password"
            leadingIcon="hugeicons:square-lock-01"
            placeholder="密碼"
            aria-label="密碼"
            autoComplete="current-password"
            value={password}
            error={error ? ' ' : undefined}
            onChange={(e) => {
              setPassword(e.target.value);
              setError(false);
            }}
          />
          {error && (
            <p className="lg__error" role="alert">
              <Icon name="error" filled size={16} />
              帳號或密碼錯誤，請重新輸入
            </p>
          )}
        </div>
        <Button type="submit" size="large" block disabled={loading || !account || !password}>
          {loading ? '登入中…' : '登入'}
        </Button>
      </form>

      <p className="lg__demo">
        原型示範帳號：
        {DEMO_ACCOUNTS.map((a) => (
          <button
            key={a.account}
            type="button"
            onClick={() => {
              setAccount(a.account);
              setPassword(a.password);
              setError(false);
            }}
          >
            {a.role === '廠商' ? '廠商' : '管理員'}（{a.account}）
          </button>
        ))}
        密碼皆為 demo1234
      </p>
    </div>
  );
}
