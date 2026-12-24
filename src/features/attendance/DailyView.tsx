import { useMemo, useState, type ReactNode } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { Alert, Button, Card, Data, EmptyState, FilterTitle, Icon, Input, PageTitle, Pagination, Segmented, Select, StatusTag, Table, Tag, Timeline, useToast, type TableColumn } from '../../components';
import { useAuth } from '../../app/auth';
import { landName } from '../plant/data';
import {
  PLANT_CATS,
  WORKER_TYPES,
  actualOf,
  catSum,
  catUnit,
  closeoutStore,
  crewHours,
  fmt,
  landLabel,
  leaveCount,
  nowText,
  plantSum,
  rosterOf,
  typeOf,
  useCloseouts,
  vendorExpected,
  ymd,
  type Closeout,
  type FixIssue,
  type LandLog,
  type PlantRow,
} from './data';
import { CellSelect, NumCell } from './widgets';

/* ======================================================================
 * 每日收工｜快速檢視內容（填寫後的快速檢視、檢視、退回後修正共用）
 * ==================================================================== */
export type EditTarget = { main: number } | { land: number; step: number };
type ViewTab = 'basic' | 'stats' | 'lands';

export function SummaryCard({ c, status }: { c: Closeout; status?: boolean }) {
  const expected = vendorExpected(c.vendor, c.date);
  return (
    <Card className="pt-summary at-summary">
      <span className="pt-summary__title">
        {ymd(c.date)}・{c.vendor}・出勤土地 {c.lands.length} 筆
      </span>
      <span className="ld-spacer" />
      {status && <StatusTag status={c.status} />}
      {status && c.status === '退回修正' && c.issues?.length ? <Tag color="error">需修正 {c.issues.length} 項</Tag> : null}
      <Tag color="success">
        實到 {actualOf(c)}／應到 {expected}
      </Tag>
      <Tag color="warning">請假 {leaveCount(c)} 人</Tag>
    </Card>
  );
}

function Head({ title, extra, onEdit }: { title: ReactNode; extra?: ReactNode; onEdit?: () => void }) {
  return (
    <div className="at-head">
      <h3>{title}</h3>
      {extra != null && <span className="at-head__extra">{extra}</span>}
      <span className="ld-spacer" />
      {onEdit && (
        <button type="button" className="at-link" onClick={onEdit}>
          編輯
        </button>
      )}
    </div>
  );
}

/** 依工種分三欄的人員清單 */
function PeopleGroups({ vendor, items }: { vendor: string; items: { name: string; text: ReactNode; node?: ReactNode }[] }) {
  return (
    <div className="at-groups">
      {WORKER_TYPES.map((t) => {
        const list = items.filter((x) => typeOf(x.name, vendor) === t);
        return (
          <div key={t} className="at-group">
            <b>
              {t}（{list.length}）
            </b>
            {list.length ? (
              list.map((x, i) =>
                x.node ? (
                  <div key={i}>{x.node}</div>
                ) : (
                  <div key={i} className="at-group__row">
                    <span>{x.name}</span>
                    <span className="at-group__val">{x.text}</span>
                  </div>
                ),
              )
            ) : (
              <span className="ld-muted">—</span>
            )}
          </div>
        );
      })}
    </div>
  );
}

const leaveText = (l: { kind: string; hours: number | null }) => `${l.kind || '—'} ${l.hours ?? 0} 小時`;

/* ---------- 基本資訊 ---------- */
function BasicTab({ c, onEdit }: { c: Closeout; onEdit?: (t: EditTarget) => void }) {
  const expected = vendorExpected(c.vendor, c.date);
  return (
    <Card className="at-body">
      <Head title="基本資訊" onEdit={onEdit && (() => onEdit({ main: 0 }))} />
      <div className="at-kv">
        <Data label="出勤日期" value={ymd(c.date)} />
        <Data label="應到人數" value={`${expected} 人`} />
        <Data label="請假人數" value={`${leaveCount(c)} 人`} />
        <Data label="廠商名稱" value={c.vendor} />
        <Data label="實到人數" value={`${actualOf(c)} 人`} />
        <Data label="出勤土地" value={`${c.lands.length} 筆`} />
      </div>
      <Head title={<span className="at-sub">今日請假人員</span>} extra={`（${leaveCount(c)} 人）`} />
      <PeopleGroups vendor={c.vendor} items={c.leaves.filter((l) => l.worker).map((l) => ({ name: l.worker, text: leaveText(l) }))} />
      <hr className="at-hr" />
      <Head title="明日工項" onEdit={onEdit && (() => onEdit({ main: 2 }))} />
      <div className="at-kv at-kv--1">
        <Data label="出勤土地" value={c.tomorrow.lands.map(landName).join('、') || '—'} />
        <Data label="工作項目" value={c.tomorrow.items.join('、') || '—'} />
      </div>
      <Head title={<span className="at-sub">明日出勤人員</span>} extra={`（${c.tomorrow.crew.filter((x) => x.worker).length} 人）`} />
      <PeopleGroups vendor={c.vendor} items={c.tomorrow.crew.filter((x) => x.worker).map((x) => ({ name: x.worker, text: `${x.hours ?? 0} 小時` }))} />
      <Head title={<span className="at-sub">明日請假人員</span>} extra={`（${c.tomorrow.leaves.filter((x) => x.worker).length} 人）`} />
      <PeopleGroups vendor={c.vendor} items={c.tomorrow.leaves.filter((l) => l.worker).map((l) => ({ name: l.worker, text: leaveText(l) }))} />
    </Card>
  );
}

/* ---------- 人力植栽統計 ---------- */
function useSort<T>(rows: T[], get: Record<string, (r: T) => string | number>, initial: string) {
  const [sort, setSort] = useState<{ key: string; dir: 'asc' | 'desc' }>({ key: initial, dir: 'asc' });
  const sorted = useMemo(() => {
    const g = get[sort.key];
    return [...rows].sort((a, b) => {
      const x = g(a), y = g(b);
      const r = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'zh-Hant');
      return sort.dir === 'asc' ? r : -r;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, sort]);
  const title = (key: string, text: string) => <FilterTitle title={text} sort={sort.key === key ? sort.dir : null} onSort={() => setSort((s) => ({ key, dir: s.key === key && s.dir === 'asc' ? 'desc' : 'asc' }))} />;
  return { sorted, title };
}
function PagedTable<T>({ columns, rows, rowKey }: { columns: TableColumn<T>[]; rows: T[]; rowKey: (r: T, i: number) => string }) {
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(10);
  const paged = rows.slice((page - 1) * size, page * size);
  return (
    <div className="at-table">
      <Table columns={columns} data={paged} rowKey={(r) => rowKey(r, rows.indexOf(r))} empty={<span className="ld-muted">沒有資料</span>} />
      <Pagination total={rows.length} page={page} pageSize={size} jumper onChange={setPage} onPageSizeChange={(n) => (setSize(n), setPage(1))} />
    </div>
  );
}
function Stat({ label, value, unit }: { label: string; value: ReactNode; unit: string }) {
  return (
    <div className="at-stat">
      <span>{label}</span>
      <b>
        {value} <small>{unit}</small>
      </b>
    </div>
  );
}
interface PersonRow {
  type: string;
  name: string;
  land: string;
  hours: number | null;
  leave: string;
}
interface PlantStatRow extends PlantRow {
  land: string;
}
export function StatsTab({ c, onEdit }: { c: Closeout; onEdit?: (t: EditTarget) => void }) {
  const people: PersonRow[] = useMemo(() => {
    const rows: PersonRow[] = c.lands.flatMap((l) => l.crew.filter((x) => x.worker).map((x) => ({ type: typeOf(x.worker, c.vendor), name: x.worker, land: landName(l.siteId), hours: x.hours, leave: '' })));
    c.leaves.filter((l) => l.worker).forEach((l) => {
      const r = rows.find((x) => x.name === l.worker);
      if (r) r.leave = leaveText(l);
      else rows.push({ type: typeOf(l.worker, c.vendor), name: l.worker, land: '', hours: null, leave: leaveText(l) });
    });
    return rows;
  }, [c]);
  const typeOrder = (t: string) => WORKER_TYPES.indexOf(t as (typeof WORKER_TYPES)[number]);
  const ps = useSort(people, { type: (r) => typeOrder(r.type), name: (r) => r.name, land: (r) => r.land, hours: (r) => r.hours ?? -1, leave: (r) => r.leave }, 'type');
  const planted: PlantStatRow[] = c.lands.flatMap((l) => l.planted.map((r) => ({ ...r, land: landName(l.siteId) })));
  const replanted: PlantStatRow[] = c.lands.flatMap((l) => l.replanted.map((r) => ({ ...r, land: landName(l.siteId) })));
  const pg = { land: (r: PlantStatRow) => r.land, cat: (r: PlantStatRow) => PLANT_CATS.indexOf(r.cat as never), species: (r: PlantStatRow) => r.species, spec: (r: PlantStatRow) => r.spec, qty: (r: PlantStatRow) => r.qty ?? 0, reason: (r: PlantStatRow) => r.reason ?? '' };
  const ns = useSort(planted, pg, 'land');
  const rs = useSort(replanted, pg, 'land');
  const plantCols = (s: typeof ns, withReason: boolean): TableColumn<PlantStatRow>[] => [
    { key: 'land', title: s.title('land', '土地'), width: 160 },
    { key: 'cat', title: s.title('cat', '類型'), width: 120 },
    { key: 'species', title: s.title('species', '樹種') },
    { key: 'spec', title: s.title('spec', '規格'), width: 160 },
    { key: 'qty', title: s.title('qty', '數量'), width: 120, render: (r) => `${r.qty ?? 0} ${catUnit(r.cat)}` },
    ...(withReason ? [{ key: 'reason', title: s.title('reason', '原因'), width: 140, render: (r: PlantStatRow) => r.reason || '—' }] : []),
  ];
  const editLands = onEdit && (() => onEdit({ main: 1 }));
  return (
    <Card className="at-body">
      <Head title="出勤統計" onEdit={onEdit && (() => onEdit({ main: 0 }))} />
      <div className="at-stats">
        <Stat label="應到人數" value={vendorExpected(c.vendor, c.date)} unit="人" />
        <Stat label="實到人數" value={actualOf(c)} unit="人" />
        <Stat label="請假人數" value={leaveCount(c)} unit="人" />
        <Stat label="總出勤時數" value={fmt(crewHours(c))} unit="小時" />
      </div>
      <PagedTable
        rows={ps.sorted}
        rowKey={(r, i) => r.name + i}
        columns={[
          { key: 'type', title: ps.title('type', '工種'), width: 160 },
          { key: 'name', title: ps.title('name', '姓名'), width: 160 },
          { key: 'land', title: ps.title('land', '出勤土地'), render: (r) => r.land || '—' },
          { key: 'hours', title: ps.title('hours', '出勤時數'), width: 160, render: (r) => (r.hours != null ? `${r.hours} 小時` : '—') },
          { key: 'leave', title: ps.title('leave', '請假'), width: 160, render: (r) => r.leave || '—' },
        ]}
      />
      <hr className="at-hr" />
      <Head title="植栽新植統計" onEdit={editLands} />
      <div className="at-stats">
        {PLANT_CATS.map((k) => (
          <Stat key={k} label={k} value={fmt(catSum(planted, k))} unit={catUnit(k)} />
        ))}
      </div>
      <PagedTable rows={ns.sorted} rowKey={(r, i) => r.land + i} columns={plantCols(ns, false)} />
      <hr className="at-hr" />
      <Head title="植栽補植統計" onEdit={editLands} />
      <div className="at-stats">
        {PLANT_CATS.map((k) => (
          <Stat key={k} label={k} value={fmt(catSum(replanted, k))} unit={catUnit(k)} />
        ))}
      </div>
      <PagedTable rows={rs.sorted} rowKey={(r, i) => r.land + i} columns={plantCols(rs, true)} />
    </Card>
  );
}

/* ---------- 各土地明細 ---------- */
function FixBox({ text, children }: { text: string; children: ReactNode }) {
  return (
    <div className="at-fix">
      {children}
      <div className="at-fix__msg">
        <Tag color="error" dot={false}>
          需修正
        </Tag>
        {text}
      </div>
    </div>
  );
}
function PlantCards({ rows, replant, issueAt, renderFix }: { rows: PlantRow[]; replant?: boolean; issueAt?: (i: number) => FixIssue | undefined; renderFix?: (i: number, issue: FixIssue) => ReactNode }) {
  if (!rows.length) return <span className="ld-muted">—</span>;
  return (
    <div className={`at-cards ${replant ? 'at-cards--2' : ''}`}>
      {rows.map((r, i) => {
        const issue = issueAt?.(i);
        return (
          <div key={i} className="at-card">
            <b>{r.cat}</b>
            {issue && renderFix ? (
              renderFix(i, issue)
            ) : (
              <div className="at-group__row">
                <span>
                  {r.species}（{r.spec}）
                </span>
                <span className="at-group__val">
                  {r.qty ?? 0} {catUnit(r.cat)}
                </span>
              </div>
            )}
            {replant && (
              <span className="at-card__note">
                原因：{r.reason || '—'}
                {r.note ? `・${r.note}` : ''}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}
function WorkBlocks({ land }: { land: LandLog }) {
  const [open, setOpen] = useState<string[]>(land.works.slice(0, 1).map((w) => w.item));
  if (!land.works.length) return <span className="ld-muted">—</span>;
  return (
    <div className="at-collapse">
      {land.works.map((w) => {
        const isOpen = open.includes(w.item);
        return (
          <div key={w.item} className="at-collapse__item">
            <button type="button" className="at-collapse__head" aria-expanded={isOpen} onClick={() => setOpen((o) => (isOpen ? o.filter((x) => x !== w.item) : [...o, w.item]))}>
              <Icon name={isOpen ? 'keyboard_arrow_down' : 'keyboard_arrow_right'} size={20} />
              {w.item}
            </button>
            {isOpen && (
              <div className="at-collapse__body at-cards at-cards--2">
                {!w.rows.length && <span className="ld-muted">沒有填寫車輛、數量等明細</span>}
                {w.rows.map((r, i) => (
                  <div key={i} className="at-card">
                    <div className="at-group__row">
                      <b>{r.vehicle || '未使用車輛'}</b>
                      <span className="at-group__val">{[r.units != null && `${r.units} 台`, r.trips != null && `${r.trips} 趟`, r.qty != null && `${r.qty} 棵`].filter(Boolean).join('・') || '—'}</span>
                    </div>
                    <span className="at-card__note">備註：{r.note || '—'}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

export interface FixHandlers {
  issues: FixIssue[];
  onCrew: (siteId: string, index: number, patch: { worker?: string; hours?: number | null }) => void;
  onPlanted: (siteId: string, index: number, qty: number | null) => void;
}

function LandsTab({ c, onEdit, fix, initialLand }: { c: Closeout; onEdit?: (t: EditTarget) => void; fix?: FixHandlers; initialLand?: string }) {
  const [siteId, setSiteId] = useState(initialLand ?? c.lands[0]?.siteId ?? '');
  const idx = Math.max(0, c.lands.findIndex((l) => l.siteId === siteId));
  const land = c.lands[idx];
  if (!land) return <Card className="at-body"><EmptyState text="尚未新增出勤土地" /></Card>;
  const issueCount = (id: string) => fix?.issues.filter((i) => i.siteId === id).length ?? 0;
  const issue = (section: FixIssue['section'], i: number) => fix?.issues.find((x) => x.siteId === land.siteId && x.section === section && x.index === i);
  const edit = (step: number) => onEdit && (() => onEdit({ land: idx, step }));
  const onLeave = new Set(c.leaves.filter((l) => l.worker && (l.hours ?? 0) >= 8).map((l) => l.worker));
  const roster = rosterOf(c.vendor);
  return (
    <Card className="at-body">
      <Select
        label="土地名稱"
        className="at-land-select"
        value={land.siteId}
        onChange={setSiteId}
        options={c.lands.map((l) => ({ value: l.siteId, label: issueCount(l.siteId) ? `${landLabel(l.siteId)}・需修正 ${issueCount(l.siteId)} 項` : landLabel(l.siteId) }))}
      />
      <hr className="at-hr" />
      <Head title="出勤人員" extra={`（${land.crew.filter((x) => x.worker).length} 人）`} onEdit={edit(0)} />
      <PeopleGroups
        vendor={c.vendor}
        items={land.crew
          .map((x, i) => ({ x, i }))
          .filter(({ x, i }) => x.worker || issue('crew', i))
          .map(({ x, i }) => {
            const is = issue('crew', i);
            return {
              name: x.worker,
              text: `${x.hours ?? 0} 小時`,
              node:
                is && fix ? (
                  <FixBox text={is.text}>
                    <div className="at-fix__row">
                      <CellSelect
                        value={x.worker}
                        placeholder="請選擇人員"
                        options={roster.filter((w) => w.type === typeOf(x.worker, c.vendor)).map((w) => w.name)}
                        disabledValues={[...onLeave, ...c.lands.flatMap((l) => l.crew.map((y) => y.worker))]}
                        onChange={(worker) => fix.onCrew(land.siteId, i, { worker })}
                      />
                      <NumCell value={x.hours} unit="小時" onChange={(hours) => fix.onCrew(land.siteId, i, { hours })} />
                    </div>
                  </FixBox>
                ) : undefined,
            };
          })}
      />
      <hr className="at-hr" />
      <Head title="植栽新植" extra={`（${fmt(plantSum(land.planted))} 株）`} onEdit={edit(1)} />
      <PlantCards
        rows={land.planted}
        issueAt={(i) => issue('planted', i)}
        renderFix={(i, is) => {
          const r = land.planted[i];
          return (
            <FixBox text={is.text}>
              <div className="at-fix__row at-fix__row--plant">
                <span>
                  {r.species}（{r.spec}）
                </span>
                <NumCell value={r.qty} unit={catUnit(r.cat)} onChange={(q) => fix?.onPlanted(land.siteId, i, q)} />
              </div>
            </FixBox>
          );
        }}
      />
      <hr className="at-hr" />
      <Head title="植栽補植" extra={`（${fmt(plantSum(land.replanted))} 株）`} onEdit={edit(1)} />
      <PlantCards rows={land.replanted} replant />
      <hr className="at-hr" />
      <Head title="工作項目" onEdit={edit(2)} />
      <WorkBlocks key={land.siteId} land={land} />
      <hr className="at-hr" />
      <Head title="機具管理" extra={`（${land.machines.length} 筆）`} onEdit={edit(3)} />
      {land.machines.length ? (
        <div className="at-cards at-cards--2">
          {land.machines.map((m, i) => (
            <div key={i} className="at-card">
              <b>{m.name}</b>
              <span>{[m.units != null && `${m.units} 台`, m.trips != null && `${m.trips} 趟`].filter(Boolean).join('・') || '—'}</span>
              <span className="at-card__note">備註：{m.note || '—'}</span>
            </div>
          ))}
        </div>
      ) : (
        <span className="ld-muted">—</span>
      )}
      <hr className="at-hr" />
      <Head title="備註" onEdit={edit(3)} />
      <p className="at-note">{land.note || '—'}</p>
    </Card>
  );
}

export function CloseoutBody({ c, onEdit, fix, defaultTab = 'basic' }: { c: Closeout; onEdit?: (t: EditTarget) => void; fix?: FixHandlers; defaultTab?: ViewTab }) {
  const [tab, setTab] = useState<ViewTab>(defaultTab);
  const n = fix?.issues.length ?? 0;
  return (
    <>
      <div>
        <Segmented
          items={[
            { key: 'basic', label: '基本資訊' },
            { key: 'stats', label: '人力植栽統計' },
            { key: 'lands', label: n ? `各土地明細（${n}）` : '各土地明細' },
          ]}
          value={tab}
          onChange={setTab}
        />
      </div>
      {tab === 'basic' ? <BasicTab c={c} onEdit={onEdit} /> : tab === 'stats' ? <StatsTab c={c} onEdit={onEdit} /> : <LandsTab c={c} onEdit={onEdit} fix={fix} initialLand={fix?.issues[0]?.siteId} />}
    </>
  );
}

export function HistoryCard({ c }: { c: Closeout }) {
  if (!c.history.length) return null;
  return (
    <Card className="at-body">
      <Head title="審核歷程" />
      <Timeline items={c.history.map((h) => ({ label: h.label, time: `${h.time}・${h.by}`, detail: h.note }))} />
    </Card>
  );
}

/* ======================================================================
 * 檢視每日收工（廠商、管理員）
 * ==================================================================== */
export function DailyViewPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const c = useCloseouts().find((x) => x.id === id);
  if (!c) return <Navigate to="/attendance/daily" replace />;
  const isVendor = user?.roleKey === 'vendor';
  return (
    <>
      <PageTitle
        title={`每日收工｜${ymd(c.date)}`}
        back={{ label: '返回每日收工記錄', onClick: () => navigate('/attendance/daily') }}
        actions={
          isVendor && (
            <>
              {c.status === '草稿' && <Button onClick={() => navigate(`/attendance/daily/${c.id}/edit`)}>繼續填寫</Button>}
              {c.status === '退回修正' && <Button onClick={() => navigate(`/attendance/daily/${c.id}/fix`)}>修正</Button>}
              {c.status === '未填寫' && <Button onClick={() => navigate(`/attendance/daily/${c.id}/edit`)}>填寫收工</Button>}
            </>
          )
        }
      />
      <div className="pt-detail">
        <SummaryCard c={c} status />
        {c.status === '退回修正' && c.issues?.length ? (
          <Alert type="error" title={`需修正 ${c.issues.length} 項`}>
            管理員已退回這筆收工，請點右上「修正」處理標紅的項目。
          </Alert>
        ) : null}
        {c.status === '未填寫' ? (
          <Card className="at-body">
            <EmptyState text="這天還沒有填寫收工紀錄" action={isVendor ? <Button onClick={() => navigate(`/attendance/daily/${c.id}/edit`)}>填寫收工</Button> : undefined} />
          </Card>
        ) : (
          <CloseoutBody c={c} />
        )}
        <HistoryCard c={c} />
      </div>
    </>
  );
}

/* ======================================================================
 * 每日收工｜退回後修正（只開放標紅的項目）
 * ==================================================================== */
export function DailyFixPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const original = useCloseouts().find((x) => x.id === id);
  const [c, setC] = useState<Closeout | undefined>(original && structuredClone(original));
  if (!original || !c) return <Navigate to="/attendance/daily" replace />;
  if (original.status !== '退回修正') return <Navigate to={`/attendance/daily/${original.id}`} replace />;
  const issues = c.issues ?? [];
  const last = c.history.filter((h) => h.label === '退回修正').at(-1);
  const updLand = (siteId: string, f: (l: LandLog) => LandLog) => setC({ ...c, lands: c.lands.map((l) => (l.siteId === siteId ? f(l) : l)) });
  const fix: FixHandlers = {
    issues,
    onCrew: (siteId, index, patch) => updLand(siteId, (l) => ({ ...l, crew: l.crew.map((x, i) => (i === index ? { ...x, ...patch } : x)) })),
    onPlanted: (siteId, index, qty) => updLand(siteId, (l) => ({ ...l, planted: l.planted.map((x, i) => (i === index ? { ...x, qty } : x)) })),
  };
  const inline = (is: FixIssue) => (is.section === 'crew' || is.section === 'planted') && c.lands.some((l) => l.siteId === is.siteId);
  const setReply = (key: string, reply: string) => setC({ ...c, issues: issues.map((x) => (x.key === key ? { ...x, reply } : x)) });
  const invalid = issues.some((is) => {
    if (!inline(is)) return !is.reply?.trim();
    const l = c.lands.find((x) => x.siteId === is.siteId);
    if (!l) return false;
    if (is.section === 'crew') {
      const x = l.crew[is.index];
      return !x?.worker || !x.hours || c.leaves.some((lv) => lv.worker === x.worker && (lv.hours ?? 0) >= 8);
    }
    return !l.planted[is.index]?.qty;
  });
  return (
    <>
      <PageTitle
        title="每日收工｜修正"
        back={{ label: '返回每日收工記錄', onClick: () => navigate('/attendance/daily') }}
        actions={
          <>
            <Button
              variant="outlined"
              onClick={() => {
                closeoutStore.upsert(c);
                toast('已儲存草稿');
              }}
            >
              儲存草稿
            </Button>
            <Button
              onClick={() => {
                if (invalid) {
                  toast('還有項目未修正：請填寫修正說明；出勤人員不可與全日請假名單重複，時數、數量需大於 0', 'error');
                  return;
                }
                closeoutStore.upsert({ ...c, status: '待重審', history: [...c.history, { label: '重新送出', time: nowText(), by: '李志偉（綠野景觀）', note: `已修正 ${issues.length} 項` }] });
                toast('已重新送出，等待管理員重審');
                navigate('/attendance/daily');
              }}
            >
              重新送出
            </Button>
          </>
        }
      />
      <div className="pt-detail">
        <SummaryCard c={c} status />
        <Alert type="error" title={`需修正 ${issues.length} 項`}>
          請修正「各土地明細」中標紅的項目後重新送出，其他內容無法編輯。{last ? `（${last.by.replace(/（.*/, '')}・${last.time}）` : ''}
        </Alert>
        <Card className="at-body">
          <Head title="修正說明" extra="每個需修正項目請簡述修正內容；出勤人員、植栽新植可直接在「各土地明細」修改" />
          <div className="pt-fix-replies">
            {issues.map((is) => (
              <div key={is.key} className="pt-fix-reply">
                <div>
                  <b>{is.label}</b>
                  <span className="ld-muted">{is.text}</span>
                </div>
                <Input size="small" placeholder={inline(is) ? '（選填）簡述修正內容，例：改為實際出勤人員' : '必填：說明如何修正'} value={is.reply ?? ''} error={!inline(is) && !is.reply?.trim() ? ' ' : undefined} onChange={(e) => setReply(is.key, e.target.value)} />
              </div>
            ))}
          </div>
        </Card>
        <CloseoutBody c={c} fix={fix} defaultTab={issues.some(inline) ? 'lands' : 'basic'} />
        <HistoryCard c={c} />
      </div>
    </>
  );
}
