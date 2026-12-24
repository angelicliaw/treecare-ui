import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { Button, Card, ConfirmDialog, Data, Dialog, FilterTitle, IconButton, Input, PageTitle, Pagination, Select, Table, useToast, type TableColumn } from '../../components';
import { useAuth } from '../../app/auth';
import '../land/LandPage.css';
import '../plant/PlantPage.css';
import './UsersPage.css';

/* ======================================================================
 * 用戶管理（原型資料存在記憶體）
 * ==================================================================== */
export const ROLES = ['系統管理者', '主管', '廠商', '其他'] as const;
export const REGIONS = ['全部', '北區', '中區', '南區'] as const;
export interface User {
  account: string;
  name: string;
  role: (typeof ROLES)[number];
  region: (typeof REGIONS)[number];
  email: string;
  phone: string;
}
let users: User[] = [
  { account: 'admin01', name: '林益凡', role: '系統管理者', region: '全部', email: 'yifan.lin@treecare.gov.tw', phone: '02-2345-6789' },
  { account: 'sup_north', name: '王小明', role: '主管', region: '北區', email: 'xiaoming.wang@treecare.gov.tw', phone: '0912-345-678' },
  { account: 'sup_central', name: '陳美玲', role: '主管', region: '中區', email: 'meiling.chen@treecare.gov.tw', phone: '0922-456-789' },
  { account: 'sup_south', name: '吳建宏', role: '主管', region: '南區', email: 'jianhong.wu@treecare.gov.tw', phone: '0935-567-890' },
  { account: 'lvye01', name: '李志偉', role: '廠商', region: '北區', email: 'zhiwei.li@lvye.com.tw', phone: '0933-678-901' },
  { account: 'qingsong01', name: '張文彬', role: '廠商', region: '中區', email: 'wenbin.zhang@qingsong.com.tw', phone: '0955-789-012' },
  { account: 'nanfang01', name: '黃雅婷', role: '廠商', region: '南區', email: 'yating.huang@nanfang.com.tw', phone: '0966-890-123' },
  { account: 'guest01', name: '劉佳穎', role: '其他', region: '北區', email: 'jiaying.liu@treecare.gov.tw', phone: '0978-901-234' },
];
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());
export const userStore = {
  get: () => users,
  upsert: (u: User) => {
    users = users.some((x) => x.account === u.account) ? users.map((x) => (x.account === u.account ? u : x)) : [...users, u];
    emit();
  },
  remove: (account: string) => {
    users = users.filter((x) => x.account !== account);
    emit();
  },
  subscribe: (f: () => void) => {
    subs.add(f);
    return () => subs.delete(f);
  },
};
const useUsers = () => useSyncExternalStore(userStore.subscribe, userStore.get);

/* ---------- 驗證 ---------- */
const RE = {
  account: /^[a-z][a-z0-9_]{3,19}$/,
  password: /^(?=.*[A-Za-z])(?=.*\d).{8,}$/,
  email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
  phone: /^(0\d{1,2}-?\d{3,4}-?\d{3,4}|09\d{2}-?\d{3}-?\d{3})$/,
};

type SortKey = 'account' | 'email' | 'phone';

/** 用戶管理｜列表、新增、編輯、刪除 */
export function UsersPage() {
  const toast = useToast();
  const { user: me } = useAuth();
  const list = useUsers();
  const [role, setRole] = useState<string | null>(null);
  const [region, setRegion] = useState<string | null>(null);
  const [kw, setKw] = useState('');
  const [sort, setSort] = useState<{ key: SortKey; dir: 'asc' | 'desc' }>({ key: 'account', dir: 'asc' });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [edit, setEdit] = useState<User | 'new' | null>(null);
  const [del, setDel] = useState<User | null>(null);

  const rows = useMemo(() => {
    const k = kw.trim().toLowerCase();
    const r = list.filter((u) => (!role || u.role === role) && (!region || u.region === region) && (!k || u.name.toLowerCase().includes(k) || u.account.includes(k)));
    /* 預設依角色層級，再依帳號 */
    const rank = (u: User) => ROLES.indexOf(u.role);
    return [...r].sort((a, b) => (sort.key === 'account' && sort.dir === 'asc' && !kw ? rank(a) - rank(b) : 0) || (sort.dir === 'asc' ? 1 : -1) * a[sort.key].localeCompare(b[sort.key]));
  }, [list, role, region, kw, sort]);
  const paged = rows.slice((page - 1) * pageSize, page * pageSize);
  const reset = <T,>(f: (v: T) => void) => (v: T) => (f(v), setPage(1));
  const sortTitle = (key: SortKey, text: string) => <FilterTitle title={text} sort={sort.key === key ? sort.dir : null} onSort={() => setSort((s) => ({ key, dir: s.key === key && s.dir === 'asc' ? 'desc' : 'asc' }))} />;

  const columns: TableColumn<User>[] = [
    { key: 'account', title: sortTitle('account', '帳號'), width: 160 },
    { key: 'name', title: <FilterTitle title="用戶名稱" search={kw} onSearch={reset(setKw)} />, width: 140 },
    { key: 'role', title: <FilterTitle title="角色" options={[...ROLES]} value={role} onChange={reset(setRole)} />, width: 140 },
    { key: 'region', title: <FilterTitle title="區域" options={[...REGIONS]} value={region} onChange={reset(setRegion)} />, width: 120 },
    { key: 'email', title: sortTitle('email', '電子郵件') },
    { key: 'phone', title: sortTitle('phone', '聯絡電話'), width: 160 },
    {
      key: 'op',
      title: '操作',
      width: 96,
      sticky: 'right',
      render: (u) => {
        const self = u.account === me?.account;
        return (
          <span className="ow-table__actions">
            <IconButton icon="hugeicons:pen-01" label="編輯" onClick={() => setEdit(u)} />
            <IconButton icon="hugeicons:delete-02" label="刪除" tone="danger" disabled={self} title={self ? '無法刪除目前登入的帳號' : '刪除'} onClick={() => setDel(u)} />
          </span>
        );
      },
    },
  ];

  return (
    <div className="us-page">
      <PageTitle title="用戶管理" actions={<Button onClick={() => setEdit('new')}>新增用戶</Button>} />
      <div className="ld-toolbar us-filters">
        <Select size="small" options={[{ value: '全部', label: '全部角色' }, ...ROLES.map((r) => ({ value: r, label: r }))]} value={role ?? '全部'} onChange={(v) => reset(setRole)(v === '全部' ? null : v)} />
        <Select size="small" options={[{ value: '_', label: '全部區域' }, ...REGIONS.map((r) => ({ value: r, label: r }))]} value={region ?? '_'} onChange={(v) => reset(setRegion)(v === '_' ? null : v)} />
        <Input size="small" leadingIcon="search" placeholder="搜尋用戶名稱或帳號" value={kw} clearable={!!kw} onClear={() => reset(setKw)('')} onChange={(e) => reset(setKw)(e.target.value)} />
      </div>
      <Card className="pt-table-card">
        <Table columns={columns} data={paged} rowKey={(u) => u.account} empty={<span className="ld-muted">沒有符合條件的用戶</span>} />
        <Pagination total={rows.length} page={page} pageSize={pageSize} jumper onChange={setPage} onPageSizeChange={(n) => (setPageSize(n), setPage(1))} />
      </Card>
      <UserDialog target={edit} onClose={() => setEdit(null)} />
      <ConfirmDialog
        open={!!del}
        danger
        title="確定刪除此用戶？"
        description={del ? `刪除後將無法復原，請確認是否刪除「${del.name}（${del.role}）」。` : null}
        confirmText="刪除"
        onCancel={() => setDel(null)}
        onConfirm={() => {
          if (del) userStore.remove(del.account);
          toast('刪除成功');
          setDel(null);
        }}
      />
    </div>
  );
}

/* ---------- 新增／編輯 ---------- */
function UserDialog({ target, onClose }: { target: User | 'new' | null; onClose: () => void }) {
  const toast = useToast();
  const isNew = target === 'new';
  const blank: User = { account: '', name: '', role: '廠商', region: '北區', email: '', phone: '' };
  const [f, setF] = useState<User>(blank);
  const [password, setPassword] = useState('');
  const [roleSet, setRoleSet] = useState(false);
  const [tried, setTried] = useState(false);
  useEffect(() => {
    if (!target) return;
    setF(target === 'new' ? blank : { ...target });
    setPassword('');
    setRoleSet(target !== 'new');
    setTried(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target]);
  const set = (p: Partial<User>) => setF((x) => ({ ...x, ...p }));
  const taken = isNew && userStore.get().some((u) => u.account === f.account.trim());
  const err = {
    name: !f.name.trim() ? '請輸入用戶名稱' : undefined,
    account: !f.account.trim() ? '請輸入帳號' : taken ? '這個帳號已被使用' : !RE.account.test(f.account.trim()) ? '4–20 碼，英文小寫開頭，可含數字與底線' : undefined,
    password: isNew && !password ? '請輸入密碼' : password && !RE.password.test(password) ? '至少 8 碼，需包含英文與數字' : undefined,
    email: !f.email.trim() ? '請輸入電子郵件' : !RE.email.test(f.email.trim()) ? '電子郵件格式不正確' : undefined,
    phone: !f.phone.trim() ? '請輸入聯絡電話' : !RE.phone.test(f.phone.trim()) ? '格式：0912-345-678 或 02-2345-6789' : undefined,
    role: !roleSet ? '請選擇角色' : undefined,
  };
  const bad = Object.values(err).some(Boolean);
  const show = (k: keyof typeof err) => (tried ? err[k] : undefined);

  return (
    <Dialog
      open={!!target}
      title={isNew ? '新增用戶' : '編輯用戶'}
      width={640}
      primaryText={isNew ? '新增' : '儲存'}
      onPrimary={() => {
        setTried(true);
        if (bad) return;
        userStore.upsert({ ...f, account: f.account.trim(), name: f.name.trim(), email: f.email.trim(), phone: f.phone.trim() });
        toast(isNew ? '用戶新增成功' : password ? '儲存變更，密碼已更新' : '儲存變更');
        onClose();
      }}
      onClose={onClose}
    >
      <div className="us-form">
        {isNew ? (
          <>
            <Input label="用戶名稱" required placeholder="請輸入用戶名稱" value={f.name} error={show('name')} onChange={(e) => set({ name: e.target.value })} />
            <Input label="帳號" required placeholder="請輸入帳號" value={f.account} error={show('account')} onChange={(e) => set({ account: e.target.value.toLowerCase() })} />
            <Input label="密碼" required type="password" autoComplete="new-password" placeholder="請輸入密碼" value={password} help={show('password') ? undefined : '至少 8 碼，需包含英文與數字'} error={show('password')} onChange={(e) => setPassword(e.target.value)} />
            <span />
            <hr className="us-hr" />
            <Input label="電子郵件" required placeholder="請輸入電子郵件" value={f.email} error={show('email')} onChange={(e) => set({ email: e.target.value })} />
            <Input label="聯絡電話" required placeholder="請輸入聯絡電話" value={f.phone} error={show('phone')} onChange={(e) => set({ phone: e.target.value })} />
          </>
        ) : (
          <>
            <Data layout="column" label="用戶名稱" value={f.name} />
            <Data layout="column" label="帳號" value={f.account} />
            <Data layout="column" label="電子郵件" value={f.email} />
            <Data layout="column" label="聯絡電話" value={f.phone} />
            <hr className="us-hr" />
            <Input label="密碼" type="password" autoComplete="new-password" placeholder="不修改請留空" value={password} help={show('password') ? undefined : '至少 8 碼，需包含英文與數字'} error={show('password')} onChange={(e) => setPassword(e.target.value)} />
            <span />
          </>
        )}
        <Select
          label="角色"
          required
          placeholder="請選擇角色"
          options={ROLES.map((r) => ({ value: r, label: r }))}
          value={roleSet ? f.role : null}
          error={show('role')}
          onChange={(role) => {
            setRoleSet(true);
            set({ role, region: role === '系統管理者' ? '全部' : f.region === '全部' ? '北區' : f.region });
          }}
        />
        <Select
          label="區域"
          required
          options={REGIONS.filter((r) => (f.role === '系統管理者' ? r === '全部' : r !== '全部' || f.role === '主管')).map((r) => ({ value: r, label: r }))}
          value={f.region}
          onChange={(region) => set({ region })}
        />
      </div>
    </Dialog>
  );
}
