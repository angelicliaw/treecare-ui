import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import type { AppUser } from '../components';

export type Role = 'admin' | 'vendor';

export interface Account extends AppUser {
  role: string;
  roleKey: Role;
  password: string;
}

/**
 * 示範帳號（原型用，非正式登入）。
 * 角色只先做「管理員」與「廠商」，主管、其他角色之後再補。
 */
export const DEMO_ACCOUNTS: Account[] = [
  { account: 'admin01', password: 'demo1234', name: '林益凡', role: '系統管理者', roleKey: 'admin', org: '全部區域' },
  { account: 'lvye01', password: 'demo1234', name: '李志偉', role: '廠商', roleKey: 'vendor', org: '綠野景觀工程有限公司・北區' },
];

const STORAGE_KEY = 'treecare.session';

interface AuthValue {
  user: Account | null;
  login: (account: string, password: string) => boolean;
  logout: () => void;
}

const AuthCtx = createContext<AuthValue | null>(null);

function readSession(): Account | null {
  try {
    const acc = localStorage.getItem(STORAGE_KEY);
    return DEMO_ACCOUNTS.find((a) => a.account === acc) ?? null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<Account | null>(readSession);

  const login = useCallback((account: string, password: string) => {
    const found = DEMO_ACCOUNTS.find((a) => a.account === account.trim() && a.password === password);
    if (!found) return false;
    setUser(found);
    try {
      localStorage.setItem(STORAGE_KEY, found.account);
    } catch {
      /* 無法寫入時只在本次瀏覽有效 */
    }
    return true;
  }, []);

  const logout = useCallback(() => {
    setUser(null);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      /* ignore */
    }
  }, []);

  const value = useMemo(() => ({ user, login, logout }), [user, login, logout]);
  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}

export function useAuth() {
  const v = useContext(AuthCtx);
  if (!v) throw new Error('useAuth 必須在 AuthProvider 內使用');
  return v;
}
