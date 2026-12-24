import { useMemo, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { Button, Card, DateRangePicker, FilterTitle, IconButton, PageTitle, Pagination, Select, Table, Tabs, Tag, type TableColumn } from '../../components';
import { VENDORS } from '../land/data';
import { LANDS, landName } from '../plant/data';
import { TYPE_LABEL, useReports, type Report } from '../plant/inspection';
import { useSurveys, type Survey } from '../plant/growth';
import { actualOf, leaveCount, useCloseouts, vendorExpected, type Closeout } from '../attendance/data';
import { INSP_STATE_COLOR, inspState } from './InspReview';
import { GROWTH_STATE_COLOR, growthState } from './GrowthReview';
import { DAILY_STATE_COLOR, dailyState } from './DailyReview';
import { ymd } from './common';
import '../land/LandPage.css';
import '../plant/PlantPage.css';
import '../attendance/AttendancePage.css';
import './ReviewPage.css';

const TABS = ['inspection', 'growth', 'daily'] as const;
type Tab = (typeof TABS)[number];
type Scope = '待處理' | '等待廠商' | '已完成' | '全部';

const PENDING = { inspection: ['待審核', '待重審', '待確認改善'], growth: ['待審批'], daily: ['待審核', '待重審'] };
const WAITING = { inspection: ['退回修正', '待改善'], growth: ['已退回'], daily: ['退回修正'] };
const DONE = { inspection: ['已完成'], growth: ['已審批'], daily: ['已完成'] };
const inScope = (tab: Tab, scope: Scope, state: string) =>
  scope === '全部' ? true : (scope === '待處理' ? PENDING : scope === '等待廠商' ? WAITING : DONE)[tab].includes(state);

/** 審核管理｜巡檢報告、生長勢調查、每日收工 */
export function ReviewPage() {
  const { tab } = useParams();
  const navigate = useNavigate();
  const reports = useReports();
  const surveys = useSurveys();
  const closeouts = useCloseouts();
  if (!tab || !TABS.includes(tab as Tab)) return <Navigate to="/review/inspection" replace />;
  const counts = {
    inspection: reports.filter((r) => PENDING.inspection.includes(inspState(r) ?? '')).length,
    growth: surveys.filter((s) => PENDING.growth.includes(growthState(s) ?? '')).length,
    daily: closeouts.filter((c) => PENDING.daily.includes(dailyState(c) ?? '')).length,
  };
  return (
    <div className="at-page">
      <PageTitle title="審核管理" />
      <Tabs
        items={[
          { key: 'inspection', label: `巡檢報告（${counts.inspection}）` },
          { key: 'growth', label: `生長勢調查（${counts.growth}）` },
          { key: 'daily', label: `每日收工（${counts.daily}）` },
        ]}
        value={tab}
        onChange={(k) => navigate(`/review/${k}`)}
      />
      <List key={tab} tab={tab as Tab} reports={reports} surveys={surveys} closeouts={closeouts} />
    </div>
  );
}

function List({ tab, reports, surveys, closeouts }: { tab: Tab; reports: Report[]; surveys: Survey[]; closeouts: Closeout[] }) {
  const navigate = useNavigate();
  const [scope, setScope] = useState<Scope>('待處理');
  const [type, setType] = useState('全部');
  const [vendor, setVendor] = useState('全部');
  const [land, setLand] = useState('全部');
  const [range, setRange] = useState<{ start: string | null; end: string | null }>({ start: '2026-05-01', end: '2026-12-31' });
  const [sort, setSort] = useState<{ key: string; dir: 'asc' | 'desc' }>({ key: 'date', dir: tab === 'inspection' ? 'desc' : 'desc' });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const inRange = (d: string) => (!range.start || d >= range.start) && (!range.end || d <= range.end);
  const reset = <T,>(f: (v: T) => void) => (v: T) => (f(v), setPage(1));
  const title = (key: string, text: string) => <FilterTitle title={text} sort={sort.key === key ? sort.dir : null} onSort={() => setSort((s) => ({ key, dir: s.key === key && s.dir === 'desc' ? 'asc' : 'desc' }))} />;
  const by = <T,>(list: T[], get: (x: T) => string) => [...list].sort((a, b) => (sort.dir === 'asc' ? 1 : -1) * get(a).localeCompare(get(b), 'zh-Hant'));
  const btn = (label: string, path: string) => (
    <Button size="small" variant="outlined" block onClick={() => navigate(path)}>
      {label}
    </Button>
  );
  const eye = (path: string) => <IconButton icon="hugeicons:view" label="檢視" onClick={() => navigate(path)} />;

  /* ---------- 巡檢報告 ---------- */
  const inspRows = useMemo(
    () =>
      by(
        reports.filter((r) => {
          const s = inspState(r);
          return s && inScope('inspection', scope, s) && (type === '全部' || TYPE_LABEL[r.type] === type) && (vendor === '全部' || r.vendor === vendor) && (land === '全部' || r.siteId === land) && inRange(r.date);
        }),
        (r) => (sort.key === 'id' ? r.id : r.date + r.id),
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [reports, scope, type, vendor, land, range, sort],
  );
  const inspCols: TableColumn<Report>[] = [
    { key: 'id', title: title('id', '巡檢編號'), width: 236 },
    { key: 'date', title: title('date', '日期'), width: 116, render: (r) => ymd(r.date) },
    { key: 'land', title: '土地名稱', width: 150, render: (r) => landName(r.siteId) },
    { key: 'type', title: '巡檢類型', width: 100, render: (r) => TYPE_LABEL[r.type] },
    { key: 'vendor', title: '廠商', render: (r) => r.vendor },
    ...(scope === '已完成'
      ? [
          { key: 'st', title: '報告狀態', width: 104, render: () => <Tag color="success">已完成</Tag> },
          { key: 'imp', title: '改善結果', width: 112, render: (r: Report) => <Tag color={r.improve?.status === '已改善' ? 'success' : 'inactive'}>{r.improve?.status ?? '—'}</Tag> },
        ]
      : [
          {
            key: 'st',
            title: '狀態',
            width: 124,
            render: (r: Report) => {
              const s = inspState(r)!;
              return <Tag color={INSP_STATE_COLOR[s]}>{s === '待改善' ? `待改善 ${r.improve?.items.length ?? ''}` : s}</Tag>;
            },
          },
          {
            key: 'act',
            title: '處理',
            width: 112,
            render: (r: Report) => {
              const s = inspState(r);
              return s === '待審核' ? btn('審核', `/review/inspection/${r.id}`) : s === '待重審' ? btn('重審', `/review/inspection/${r.id}`) : s === '待確認改善' ? btn('確認改善', `/review/inspection/${r.id}`) : null;
            },
          },
        ]),
    { key: 'op', title: '操作', width: 72, sticky: 'right', render: (r) => eye(`/review/inspection/${r.id}`) },
  ];

  /* ---------- 生長勢調查 ---------- */
  const growthRows = useMemo(
    () =>
      by(
        surveys.filter((s) => {
          const st = growthState(s);
          return st && inScope('growth', scope, st) && (vendor === '全部' || s.vendor === vendor) && (land === '全部' || s.siteId === land) && inRange(s.date);
        }),
        (s) => (sort.key === 'id' ? s.id : sort.key === 'land' ? landName(s.siteId) : s.date + s.id),
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [surveys, scope, vendor, land, range, sort],
  );
  const growthCols: TableColumn<Survey>[] = [
    { key: 'id', title: title('id', '調查編號'), width: 232 },
    { key: 'date', title: title('date', '調查日期'), width: 132, render: (s) => ymd(s.date) },
    { key: 'land', title: title('land', '土地名稱'), width: 160, render: (s) => landName(s.siteId) },
    { key: 'vendor', title: '廠商名稱', render: (s) => s.vendor },
    { key: 'who', title: '調查人員', width: 150, render: (s) => s.surveyors },
    { key: 'st', title: '狀態', width: 100, render: (s) => <Tag color={GROWTH_STATE_COLOR[growthState(s)!]}>{growthState(s)}</Tag> },
    { key: 'act', title: '處理', width: 112, render: (s) => (growthState(s) === '待審批' ? btn('審批', `/review/growth/${s.id}`) : null) },
    { key: 'op', title: '操作', width: 72, sticky: 'right', render: (s) => eye(`/review/growth/${s.id}`) },
  ];

  /* ---------- 每日收工 ---------- */
  const dailyRows = useMemo(
    () =>
      by(
        closeouts.filter((c) => {
          const st = dailyState(c);
          return st && inScope('daily', scope, st) && (vendor === '全部' || c.vendor === vendor) && (land === '全部' || c.lands.some((l) => l.siteId === land)) && inRange(c.date);
        }),
        (c) => c.date + c.vendor,
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [closeouts, scope, vendor, land, range, sort],
  );
  const dailyCols: TableColumn<Closeout>[] = [
    { key: 'date', title: title('date', '日期'), width: 128, render: (c) => ymd(c.date) },
    { key: 'vendor', title: '廠商', render: (c) => c.vendor },
    { key: 'exp', title: '應到人數', width: 100, render: (c) => vendorExpected(c.vendor, c.date) },
    {
      key: 'act2',
      title: '實到人數',
      width: 100,
      render: (c) => <span className={actualOf(c) + leaveCount(c) < vendorExpected(c.vendor, c.date) ? 'rv-warn-text' : ''} title={actualOf(c) + leaveCount(c) < vendorExpected(c.vendor, c.date) ? '實到＋請假少於應到人數' : undefined}>{actualOf(c)}</span>,
    },
    { key: 'leave', title: '請假人數', width: 100, render: (c) => leaveCount(c) },
    { key: 'lands', title: '出勤土地', width: 100, render: (c) => `${c.lands.length} 筆` },
    { key: 'st', title: '狀態', width: 108, render: (c) => <Tag color={DAILY_STATE_COLOR[dailyState(c)!]}>{dailyState(c)}</Tag> },
    { key: 'act', title: '處理', width: 112, render: (c) => (c.status === '待審核' ? btn('審核', `/review/daily/${c.id}`) : c.status === '待重審' ? btn('重審', `/review/daily/${c.id}`) : null) },
    { key: 'op', title: '操作', width: 72, sticky: 'right', render: (c) => eye(`/review/daily/${c.id}`) },
  ];

  const rows = tab === 'inspection' ? inspRows : tab === 'growth' ? growthRows : dailyRows;
  const paged = rows.slice((page - 1) * pageSize, page * pageSize);
  const scopeLabel = tab === 'growth' ? { 待處理: '待審批', 等待廠商: '已退回', 已完成: '已審批', 全部: '全部狀態' } : { 待處理: '待處理', 等待廠商: '等待廠商修正／改善', 已完成: '已完成', 全部: '全部狀態' };
  return (
    <>
      <div className="ld-toolbar rv-filters">
        <Select size="small" options={(['待處理', '等待廠商', '已完成', '全部'] as Scope[]).map((s) => ({ value: s, label: scopeLabel[s] }))} value={scope} onChange={reset(setScope)} />
        {tab === 'inspection' && <Select size="small" options={['全部', ...Object.values(TYPE_LABEL)].map((t) => ({ value: t, label: t === '全部' ? '全部巡檢類型' : t }))} value={type} onChange={reset(setType)} />}
        <Select size="small" options={[{ value: '全部', label: '全部廠商' }, ...VENDORS.map((v) => ({ value: v, label: v }))]} value={vendor} onChange={reset(setVendor)} />
        <Select size="small" options={[{ value: '全部', label: '全部土地' }, ...LANDS.map((l) => ({ value: l.id, label: l.name }))]} value={land} onChange={reset(setLand)} />
        <DateRangePicker start={range.start} end={range.end} onChange={reset(setRange)} className="pt-range" />
      </div>
      <Card className="pt-table-card">
        {tab === 'inspection' ? (
          <Table columns={inspCols} data={paged as Report[]} rowKey={(r) => r.id} empty={<span className="ld-muted">沒有符合條件的巡檢報告</span>} />
        ) : tab === 'growth' ? (
          <Table columns={growthCols} data={paged as Survey[]} rowKey={(s) => s.id} empty={<span className="ld-muted">沒有符合條件的生長勢調查</span>} />
        ) : (
          <Table columns={dailyCols} data={paged as Closeout[]} rowKey={(c) => c.id} empty={<span className="ld-muted">沒有符合條件的收工記錄</span>} />
        )}
        <Pagination total={rows.length} page={page} pageSize={pageSize} jumper onChange={setPage} onPageSizeChange={(n) => (setPageSize(n), setPage(1))} />
      </Card>
    </>
  );
}
