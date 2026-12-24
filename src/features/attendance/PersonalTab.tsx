import { useEffect, useMemo, useState } from 'react';
import { Button, Card, DateRangePicker, FilterTitle, Pagination, Segmented, Select, Table, Tag, type TableColumn } from '../../components';
import { useAuth } from '../../app/auth';
import { VENDORS } from '../land/data';
import { landName } from '../plant/data';
import { LEAVE_COLOR, WORKER_TYPES, personDays, rosterOf, summarize, typeOf, useCloseouts, ymd, type PersonDay } from './data';
import { vendorOfUser } from './DailyForm';
import { AttExportDialog, personSheet, type PersonReport } from './reports';

type Filter = '全部' | '出勤' | '公假' | '事假' | '病假' | '其他';
const isOther = (k: string) => !['公假', '事假', '病假'].includes(k);
const match = (d: PersonDay, f: Filter) =>
  f === '全部' ? true : f === '出勤' ? d.hours > 0 : f === '其他' ? !!d.leave && isOther(d.leave.kind) : d.leave?.kind === f;

/** 出勤管理｜個人出勤紀錄（資料來自已送出的每日收工） */
export function PersonalTab() {
  const { user } = useAuth();
  const isVendor = user?.roleKey === 'vendor';
  const myVendor = vendorOfUser(user?.org);
  useCloseouts();
  const [range, setRange] = useState<{ start: string | null; end: string | null }>({ start: '2026-12-01', end: '2026-12-31' });
  const [vendor, setVendor] = useState(isVendor ? myVendor : VENDORS[0]);
  const roster = rosterOf(vendor);
  const [worker, setWorker] = useState(roster[0]?.name ?? '');
  const [filter, setFilter] = useState<Filter>('全部');
  const [sort, setSort] = useState<{ key: 'date' | 'land' | 'hours'; dir: 'asc' | 'desc' }>({ key: 'date', dir: 'desc' });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [exp, setExp] = useState(false);
  useEffect(() => {
    if (!roster.some((w) => w.name === worker)) setWorker(roster[0]?.name ?? '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vendor]);

  const days = useMemo(() => personDays(vendor, worker, range.start ?? '2000-01-01', range.end ?? '2999-12-31'), [vendor, worker, range]);
  const s = summarize(days);
  const count = (f: Filter) => days.filter((d) => match(d, f)).length;
  const rows = useMemo(() => {
    const r = days.filter((d) => match(d, filter));
    const get = (d: PersonDay) => (sort.key === 'date' ? d.date : sort.key === 'land' ? (d.siteId ? landName(d.siteId) : '') : String(d.hours).padStart(3, '0'));
    return [...r].sort((a, b) => (sort.dir === 'asc' ? 1 : -1) * (get(a).localeCompare(get(b), 'zh-Hant') || a.date.localeCompare(b.date)));
  }, [days, filter, sort]);
  const paged = rows.slice((page - 1) * pageSize, page * pageSize);
  const title = (key: 'date' | 'land' | 'hours', text: string) => <FilterTitle title={text} sort={sort.key === key ? sort.dir : null} onSort={() => setSort((x) => ({ key, dir: x.key === key && x.dir === 'desc' ? 'asc' : 'desc' }))} />;
  const otherHours = s.leave.特休 + s.leave.其他;

  const columns: TableColumn<PersonDay>[] = [
    { key: 'date', title: title('date', '日期'), width: 160, render: (d) => ymd(d.date) },
    { key: 'land', title: title('land', '出勤土地'), render: (d) => (d.siteId ? landName(d.siteId) : '—') },
    { key: 'hours', title: title('hours', '出勤時數'), width: 200, render: (d) => `${d.hours} 小時` },
    {
      key: 'leave',
      title: '假別',
      width: 220,
      render: (d) =>
        d.leave ? (
          <Tag color={LEAVE_COLOR[d.leave.kind] ?? 'inactive'}>
            {d.leave.kind} {d.leave.hours} 小時
          </Tag>
        ) : (
          '—'
        ),
    },
  ];

  return (
    <>
      <div className="ld-toolbar">
        <DateRangePicker start={range.start} end={range.end} onChange={(v) => (setRange(v), setPage(1))} className="pt-range" />
        {!isVendor && <Select size="small" className="at-vendor-select" options={VENDORS.map((v) => ({ value: v, label: v }))} value={vendor} onChange={(v) => (setVendor(v), setPage(1))} />}
        <Select
          size="small"
          className="at-worker-select"
          options={WORKER_TYPES.flatMap((t) => roster.filter((w) => w.type === t).map((w) => ({ value: w.name, label: `${w.name}（${t}）` })))}
          value={worker}
          onChange={(v) => (setWorker(v), setPage(1))}
        />
      </div>
      <div>
        <Segmented
          items={(['全部', '出勤', '公假', '事假', '病假', '其他'] as Filter[]).map((f) => ({ key: f, label: `${f}（${count(f)}）` }))}
          value={filter}
          onChange={(f) => (setFilter(f), setPage(1))}
        />
      </div>
      <div className="at-person">
        <b className="at-person__name">{worker}</b>
        <Tag color="theme" dot={false}>
          {typeOf(worker, vendor)}
        </Tag>
        <div className="at-person__stats">
          <div className="at-stat">
            <span>出勤</span>
            <b>
              {s.days} 天・{s.hours} 小時
            </b>
          </div>
          {(['公假', '事假', '病假'] as const).map((k) => (
            <div key={k} className="at-stat">
              <span>{k}</span>
              <b>{s.leave[k]} 小時</b>
            </div>
          ))}
          <div className="at-stat">
            <span>其他假別</span>
            <b>{otherHours} 小時</b>
          </div>
        </div>
        <span className="ld-spacer" />
        <Button variant="outlined" leftIcon="hugeicons:download-02" onClick={() => setExp(true)}>
          預覽匯出
        </Button>
      </div>
      <Card className="pt-table-card">
        <Table columns={columns} data={paged} rowKey={(d) => d.date} empty={<span className="ld-muted">此期間沒有出勤紀錄</span>} />
        <Pagination total={rows.length} page={page} pageSize={pageSize} jumper onChange={setPage} onPageSizeChange={(n) => (setPageSize(n), setPage(1))} />
      </Card>
      <PersonExport open={exp} vendor={vendor} admin={!isVendor} worker={worker} onClose={() => setExp(false)} />
    </>
  );
}

const REPORTS: PersonReport[] = ['全員出勤統計表', '個人出勤明細表'];
function PersonExport({ open, vendor: initialVendor, admin, worker: initialWorker, onClose }: { open: boolean; vendor: string; admin: boolean; worker: string; onClose: () => void }) {
  const [type, setType] = useState<PersonReport>('全員出勤統計表');
  const [vendor, setVendor] = useState(initialVendor);
  const [workerType, setWorkerType] = useState('全部工種');
  const [worker, setWorker] = useState(initialWorker);
  const [range, setRange] = useState<{ start: string | null; end: string | null }>({ start: '2026-12-01', end: '2026-12-31' });
  useEffect(() => {
    if (open) {
      setVendor(initialVendor);
      setWorker(initialWorker);
    }
  }, [open, initialVendor, initialWorker]);
  const roster = rosterOf(vendor);
  const sheet = useMemo(() => (open && range.start && range.end ? personSheet({ type, vendor, workerType, worker, start: range.start, end: range.end }) : null), [open, type, vendor, workerType, worker, range]);
  return (
    <AttExportDialog
      open={open}
      title="匯出個人出勤"
      onClose={onClose}
      sheet={sheet}
      filters={
        <>
          <Select label="報表類型" required options={REPORTS.map((r) => ({ value: r, label: r }))} value={type} onChange={setType} />
          {admin && (
            <Select
              label="廠商"
              required
              options={VENDORS.map((v) => ({ value: v, label: v }))}
              value={vendor}
              onChange={(v) => {
                setVendor(v);
                setWorker(rosterOf(v)[0]?.name ?? '');
              }}
            />
          )}
          {type === '全員出勤統計表' ? (
            <Select label="工種" required options={['全部工種', ...WORKER_TYPES].map((t) => ({ value: t, label: t }))} value={workerType} onChange={setWorkerType} />
          ) : (
            <Select label="人員" required options={roster.map((w) => ({ value: w.name, label: `${w.name}（${w.type}）` }))} value={worker} onChange={setWorker} />
          )}
          <DateRangePicker label="日期" required size="large" start={range.start} end={range.end} onChange={setRange} />
        </>
      }
    />
  );
}
