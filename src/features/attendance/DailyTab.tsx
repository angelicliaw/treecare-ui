import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, Card, ConfirmDialog, Data, DateRangePicker, Dialog, FilterTitle, IconButton, Pagination, Select, StatusTag, Table, useToast, type TableColumn } from '../../components';
import { useAuth } from '../../app/auth';
import { CITIES, VENDORS } from '../land/data';
import { landName } from '../plant/data';
import { actualOf, closeoutStore, headcountStore, leaveCount, useCloseouts, useHeadcounts, vendorExpected, vendorLands, ymd, type Closeout, type CloseStatus } from './data';
import { NewCloseoutDialog, vendorOfUser } from './DailyForm';
import { AttExportDialog, PERIODS, periodRange, plantSheet, type Period } from './reports';
import { CascadeSelect, ChipSelect, NumCell } from './widgets';

const STATUSES: CloseStatus[] = ['草稿', '未填寫', '待審核', '退回修正', '待重審', '已完成'];
const vendorOpts = [{ value: '全部', label: '全部廠商' }, ...VENDORS.map((v) => ({ value: v, label: v }))];

/** 出勤管理｜每日收工記錄（廠商：新增、繼續填寫、修正；管理員：檢視） */
export function DailyTab() {
  const navigate = useNavigate();
  const toast = useToast();
  const { user } = useAuth();
  const isVendor = user?.roleKey === 'vendor';
  const myVendor = vendorOfUser(user?.org);
  const all = useCloseouts();
  useHeadcounts();
  const [range, setRange] = useState<{ start: string | null; end: string | null }>({ start: '2026-12-01', end: '2026-12-31' });
  const [vendor, setVendor] = useState('全部');
  const [status, setStatus] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [del, setDel] = useState<Closeout | null>(null);
  const [hc, setHc] = useState(false);
  const [exp, setExp] = useState(false);
  const [create, setCreate] = useState(false);

  const rows = useMemo(() => {
    const r = all.filter(
      (c) =>
        (isVendor ? c.vendor === myVendor : vendor === '全部' || c.vendor === vendor) &&
        (!status || c.status === status) &&
        (!range.start || c.date >= range.start) &&
        (!range.end || c.date <= range.end) &&
        /* 管理員看不到廠商尚未送出的草稿 */
        (isVendor || c.status !== '草稿'),
    );
    return [...r].sort((a, b) => (sortDir === 'asc' ? 1 : -1) * (a.date.localeCompare(b.date) || a.vendor.localeCompare(b.vendor)));
  }, [all, isVendor, myVendor, vendor, status, range, sortDir]);
  const paged = rows.slice((page - 1) * pageSize, page * pageSize);
  const filled = (c: Closeout) => c.status !== '未填寫';

  const action = (c: Closeout) =>
    c.status === '草稿' ? { label: '繼續填寫', path: '/edit' } : c.status === '退回修正' ? { label: '修正', path: '/fix' } : c.status === '未填寫' ? { label: '填寫', path: '/edit' } : null;

  const columns: TableColumn<Closeout>[] = [
    { key: 'date', title: <FilterTitle title="日期" sort={sortDir} onSort={() => setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))} />, width: 128, render: (c) => ymd(c.date) },
    { key: 'vendor', title: '廠商', render: (c) => c.vendor },
    { key: 'expected', title: '應到人數', width: 104, render: (c) => `${vendorExpected(c.vendor, c.date)} 人` },
    { key: 'actual', title: '實到人數', width: 104, render: (c) => (filled(c) ? `${actualOf(c)} 人` : <span className="ld-muted">—</span>) },
    { key: 'leave', title: '請假人數', width: 104, render: (c) => (filled(c) ? `${leaveCount(c)} 人` : <span className="ld-muted">—</span>) },
    {
      key: 'status',
      title: <FilterTitle title="狀態" options={isVendor ? STATUSES : STATUSES.filter((s) => s !== '草稿')} value={status} onChange={(v) => (setStatus(v), setPage(1))} />,
      width: 120,
      render: (c) => <StatusTag status={c.status} />,
    },
    ...(isVendor
      ? [
          {
            key: 'act',
            title: '處理',
            width: 112,
            render: (c: Closeout) => {
              const a = action(c);
              return a ? (
                <Button size="small" variant="outlined" block onClick={() => navigate(`/attendance/daily/${c.id}${a.path}`)}>
                  {a.label}
                </Button>
              ) : null;
            },
          },
        ]
      : []),
    {
      key: 'op',
      title: '動作',
      width: isVendor ? 116 : 72,
      sticky: 'right',
      render: (c) => (
        <span className="ow-table__actions">
          <IconButton icon="hugeicons:view" label="檢視" onClick={() => navigate(`/attendance/daily/${c.id}`)} />
          {isVendor && (
            <IconButton
              icon="hugeicons:pen-01"
              label="編輯"
              title={c.status === '草稿' ? '編輯' : c.status === '退回修正' ? '請點「修正」' : '已送出的收工無法編輯'}
              disabled={c.status !== '草稿'}
              onClick={() => navigate(`/attendance/daily/${c.id}/edit`)}
            />
          )}
          {isVendor && <IconButton icon="hugeicons:delete-02" label="刪除" title={c.status === '草稿' ? '刪除' : '只能刪除草稿'} tone="danger" disabled={c.status !== '草稿'} onClick={() => setDel(c)} />}
        </span>
      ),
    },
  ];

  return (
    <>
      <div className="ld-toolbar">
        <DateRangePicker start={range.start} end={range.end} onChange={(v) => (setRange(v), setPage(1))} className="pt-range" />
        {!isVendor && <Select size="small" className="at-vendor-select" options={vendorOpts} value={vendor} onChange={(v) => (setVendor(v), setPage(1))} />}
        <span className="ld-spacer" />
        {isVendor && (
          <Button variant="outlined" onClick={() => setHc(true)}>
            設定應到人數
          </Button>
        )}
        <Button variant="outlined" leftIcon="hugeicons:download-02" onClick={() => setExp(true)}>
          預覽匯出
        </Button>
        {isVendor && <Button onClick={() => setCreate(true)}>新增收工</Button>}
      </div>
      <Card className="pt-table-card">
        <Table columns={columns} data={paged} rowKey={(c) => c.id} empty={<span className="ld-muted">此期間沒有收工紀錄</span>} />
        <Pagination total={rows.length} page={page} pageSize={pageSize} jumper onChange={setPage} onPageSizeChange={(n) => (setPageSize(n), setPage(1))} />
      </Card>
      {isVendor && <HeadcountDialog open={hc} vendor={myVendor} onClose={() => setHc(false)} />}
      {isVendor && <NewCloseoutDialog open={create} vendor={myVendor} onClose={() => setCreate(false)} />}
      <DailyExport open={exp} vendor={isVendor ? myVendor : null} onClose={() => setExp(false)} />
      <ConfirmDialog
        open={!!del}
        danger
        title="確定刪除此草稿？"
        description={del ? `刪除後將無法復原，請確認是否刪除 ${ymd(del.date)} 的收工草稿。` : null}
        confirmText="刪除"
        onCancel={() => setDel(null)}
        onConfirm={() => {
          if (del) closeoutStore.remove(del.id);
          toast('刪除成功');
          setDel(null);
        }}
      />
    </>
  );
}

/* ======================================================================
 * 設定應到人數（每塊土地、每個月）
 * ==================================================================== */
const MONTHS = Array.from({ length: 24 }, (_, i) => {
  const y = 2026 + Math.floor(i / 12);
  const m = String((i % 12) + 1).padStart(2, '0');
  return { value: `${y}-${m}`, label: `${y} 年 ${Number(m)} 月` };
});
function HeadcountDialog({ open, vendor, onClose }: { open: boolean; vendor: string; onClose: () => void }) {
  const toast = useToast();
  const lands = vendorLands(vendor);
  const all = useHeadcounts();
  const [siteId, setSiteId] = useState(lands[0] ?? '');
  const [rows, setRows] = useState<{ month: string; count: number | null }[]>([]);
  const [tried, setTried] = useState(false);
  const load = (id: string) => {
    setSiteId(id);
    setTried(false);
    setRows(
      all
        .filter((h) => h.siteId === id && h.month >= '2026-01')
        .sort((a, b) => a.month.localeCompare(b.month))
        .map(({ month, count }) => ({ month, count })),
    );
  };
  useEffect(() => {
    if (open) load(siteId || lands[0]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  const dup = (m: string) => rows.filter((r) => r.month === m).length > 1;
  const bad = rows.some((r) => !r.month || !r.count || dup(r.month));
  return (
    <Dialog
      open={open}
      title="設定應到人數"
      width={640}
      primaryText="儲存"
      onPrimary={() => {
        setTried(true);
        if (bad) return;
        headcountStore.set(siteId, rows.map((r) => ({ month: r.month, count: r.count as number })));
        toast('儲存變更');
        onClose();
      }}
      onClose={onClose}
    >
      <div className="ld-grid ld-grid--2">
        <Select label="出勤土地名稱" required options={lands.map((id) => ({ value: id, label: landName(id) }))} value={siteId} onChange={load} />
        <Data layout="column" label="廠商" value={vendor} />
      </div>
      <hr className="at-hr" />
      <div className="at-head">
        <h3>應到人數</h3>
        <span className="at-head__extra">每日收工的應到人數＝該月份各土地應到人數加總</span>
      </div>
      <div className="at-rows at-rows--hc">
        <div className="at-row at-row--head">
          <span>月份</span>
          <span>人數</span>
          <span />
        </div>
        {rows.map((r, i) => (
          <div key={i} className="at-row">
            <Select
              options={MONTHS.map((m) => ({ ...m, disabled: m.value !== r.month && rows.some((x) => x.month === m.value) }))}
              placeholder="請選擇月份"
              value={r.month || null}
              error={tried && (!r.month || dup(r.month)) ? ' ' : undefined}
              onChange={(month) => setRows(rows.map((x, j) => (j === i ? { ...x, month } : x)))}
            />
            <NumCell value={r.count} unit="人" error={tried && !r.count} onChange={(count) => setRows(rows.map((x, j) => (j === i ? { ...x, count } : x)))} />
            <IconButton icon="custom:trash-2" label="刪除" onClick={() => setRows(rows.filter((_, j) => j !== i))} />
          </div>
        ))}
        {!rows.length && <span className="ld-muted at-rows__empty">尚未設定，請點「新增」</span>}
      </div>
      <Button variant="text" size="small" leftIcon="mingcute:add-line" className="ld-add" onClick={() => setRows([...rows, { month: MONTHS.find((m) => !rows.some((r) => r.month === m.value))?.value ?? '', count: null }])}>
        新增
      </Button>
      {tried && bad && <span className="pt-err">請選擇月份並填寫人數，同一個月份只能設定一次。</span>}
    </Dialog>
  );
}

/* ======================================================================
 * 預覽匯出：種植量／補植量 × 日、週、月、年、統計年報表
 * ==================================================================== */
const ALL_CITIES = Object.keys(CITIES);
function DailyExport({ open, vendor, onClose }: { open: boolean; vendor: string | null; onClose: () => void }) {
  const admin = vendor == null;
  const [type, setType] = useState<string[]>(admin ? ['廠商', '種植量', '年報表'] : ['種植量', '年報表']);
  const [v, setV] = useState('全部');
  const [cities, setCities] = useState<string[]>(ALL_CITIES.slice(0, 2));
  const [range, setRange] = useState<{ start: string | null; end: string | null }>(periodRange('年報表'));
  const kinds = ['種植量', '補植量'].map((label) => ({ label, children: PERIODS.map((p) => ({ label: p })) }));
  const options = admin ? ['廠商', '縣市'].map((label) => ({ label, children: kinds })) : kinds;
  const by = admin ? (type[0] as '廠商' | '縣市') : 'self';
  const [kind, period] = admin ? [type[1], type[2]] : [type[0], type[1]];
  const sheet = useMemo(
    () =>
      open && range.start && range.end && (by !== '縣市' || cities.length)
        ? plantSheet({ kind: kind as '種植量' | '補植量', period: period as Period, by, vendor: admin ? v : vendor, cities, start: range.start, end: range.end })
        : null,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [open, kind, period, by, v, cities, range, vendor],
  );
  return (
    <AttExportDialog
      open={open}
      onClose={onClose}
      sheet={sheet}
      filters={
        <>
          <CascadeSelect
            label="報表類型"
            required
            options={options}
            value={type}
            onChange={(t) => {
              setType(t);
              setRange(periodRange(t[t.length - 1] as Period));
            }}
          />
          {by === '廠商' && <Select label="廠商" required options={[{ value: '全部', label: '全部' }, ...VENDORS.map((x) => ({ value: x, label: x }))]} value={v} onChange={setV} />}
          {by === '縣市' && <ChipSelect label="縣市" required options={ALL_CITIES.map((x) => ({ value: x, label: x }))} value={cities} onChange={setCities} error={!cities.length ? '請至少選擇 1 個縣市' : undefined} />}
          <DateRangePicker label="日期" required size="large" start={range.start} end={range.end} onChange={setRange} />
        </>
      }
    />
  );
}
