import { Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { AppShell, type NavKey } from '../components';
import { useAuth } from './auth';
import { MODULES, canAccess } from './modules';

/** 登入後的頁面骨架：頁首＋側邊選單＋內容區。未登入時導回登入頁。 */
export function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;

  const seg = location.pathname.split('/')[1];
  const active = (MODULES.find((m) => m.path === seg)?.key ?? 'map') as NavKey;
  const hiddenNav = MODULES.filter((m) => !canAccess(m, user.roleKey)).map((m) => m.key);

  return (
    <AppShell
      active={active}
      hiddenNav={hiddenNav}
      user={user}
      onNavigate={(key) => {
        const m = MODULES.find((x) => x.key === key);
        if (m) navigate(`/${m.path}`);
      }}
      onLogout={() => {
        logout();
        navigate('/login', { replace: true });
      }}
    >
      <Outlet />
    </AppShell>
  );
}
