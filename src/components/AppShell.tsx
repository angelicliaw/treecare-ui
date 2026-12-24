import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Icon, logoMark, type IconProps } from './Icon';
import { Menu, MenuDivider, MenuItem } from './Menu';
import './AppShell.css';

export type NavKey = 'map' | 'land' | 'plant' | 'care' | 'attendance' | 'review' | 'users';

/** 側邊選單：圖示與 Figma Navigation-Rail 實際顯示的圖示一致 */
export const NAV_ITEMS: { key: NavKey; label: string; icon: Pick<IconProps, 'name' | 'weight'> }[] = [
  { key: 'map', label: '地圖', icon: { name: 'hugeicons:maps-location-01' } },
  { key: 'land', label: '土地總覽', icon: { name: 'map', weight: 200 } },
  { key: 'plant', label: '植栽履歷', icon: { name: 'hugeicons:tree-02' } },
  { key: 'care', label: '智慧養護', icon: { name: 'custom:waterdrop' } },
  { key: 'attendance', label: '出勤管理', icon: { name: 'hugeicons:user-list' } },
  { key: 'review', label: '審核管理', icon: { name: 'hugeicons:task-done-01' } },
  { key: 'users', label: '用戶管理', icon: { name: 'hugeicons:user-group' } },
];

export interface AppUser {
  name: string;
  role: string;
  account: string;
  org: string;
}

export interface AppShellProps {
  active: NavKey;
  onNavigate?: (key: NavKey) => void;
  /** 依角色隱藏的選單（例：廠商看不到審核管理、用戶管理） */
  hiddenNav?: NavKey[];
  user: AppUser;
  onLogout?: () => void;
  /** 側邊選單是否顯示文字（預設顯示，對應 Figma Navigation-Rail） */
  showNavLabels?: boolean;
  children: ReactNode;
}

/** 頁面骨架：Header（Figma Header 1024px）＋ Navigation-Rail ＋ 內容區 */
export function AppShell({ active, onNavigate, hiddenNav = [], user, onLogout, showNavLabels = true, children }: AppShellProps) {
  const [navOpen, setNavOpen] = useState(true);
  return (
    <div className="ow-shell">
      <Header user={user} onToggleNav={() => setNavOpen((o) => !o)} onLogout={onLogout} />
      <div className="ow-shell__main">
        {navOpen && (
          <nav className="ow-rail" aria-label="主選單">
            {NAV_ITEMS.filter((n) => !hiddenNav.includes(n.key)).map((n) => (
              <button
                key={n.key}
                type="button"
                title={n.label}
                aria-label={n.label}
                className={`ow-rail__item ${n.key === active ? 'is-active' : ''}`}
                aria-current={n.key === active ? 'page' : undefined}
                onClick={() => onNavigate?.(n.key)}
              >
                <span className="ow-rail__icon">
                  <Icon {...n.icon} size={24} />
                </span>
                {showNavLabels && <span className="ow-rail__label">{n.label}</span>}
              </button>
            ))}
          </nav>
        )}
        <main className="ow-shell__content">{children}</main>
      </div>
    </div>
  );
}

function Header({ user, onToggleNav, onLogout }: { user: AppUser; onToggleNav: () => void; onLogout?: () => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const h = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, [open]);
  return (
    <header className="ow-header">
      <div className="ow-header__lead">
        <button type="button" className="ow-header__btn" aria-label="收合選單" onClick={onToggleNav}>
          <Icon name="menu" rounded weight={300} size={24} />
        </button>
        <span className="ow-header__logo">
          <img src={logoMark} alt="" width={20} height={20} />
          樹木管理養護平台
        </span>
      </div>
      <div className="ow-header__trail">
        <button type="button" className="ow-header__btn ow-header__notify" aria-label="通知">
          <Icon name="hugeicons:notification-01" size={24} />
          <span className="ow-header__badge" />
        </button>
        <button type="button" className="ow-header__btn" aria-label="行事曆">
          <Icon name="hugeicons:calendar-03" size={24} />
        </button>
        <div className="ow-account" ref={ref}>
          <button type="button" className="ow-account__trigger" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
            <Avatar name={user.name} size={28} />
            <span className="ow-account__name">{user.name}</span>
            <Icon name="arrow_drop_down" rounded size={24} />
          </button>
          {open && (
            <Menu className="ow-account__menu" role="menu">
              <div className="ow-account__user">
                <Avatar name={user.name} size={40} />
                <div>
                  <div className="ow-account__uname">{user.name}</div>
                  <div className="ow-account__meta">
                    {user.role}・{user.account}
                  </div>
                  <div className="ow-account__meta">{user.org}</div>
                </div>
              </div>
              <MenuDivider />
              <MenuItem icon="logout" onClick={onLogout}>
                登出
              </MenuItem>
            </Menu>
          )}
        </div>
      </div>
    </header>
  );
}

/** 頭像｜對應 Figma User-Image/Monogram（取姓名後兩字） */
export function Avatar({ name, size = 28 }: { name: string; size?: number }) {
  return (
    <span className="ow-avatar" style={{ width: size, height: size, fontSize: size * 0.36 }}>
      {name.slice(-2)}
    </span>
  );
}

/** 頁面標題列：標題＋右上動作按鈕 */
export function PageTitle({ title, actions, back }: { title: ReactNode; actions?: ReactNode; back?: { label: string; onClick: () => void } }) {
  return (
    <div className="ow-page-title">
      {back && (
        <button type="button" className="ow-page-title__back" onClick={back.onClick}>
          <Icon name="mingcute:arrow-left-line" size={20} />
          {back.label}
        </button>
      )}
      <h1>{title}</h1>
      <span className="ow-page-title__spacer" />
      {actions}
    </div>
  );
}
