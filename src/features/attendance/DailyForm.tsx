import { useMemo, useState, type ReactNode } from 'react';
import { Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Alert, Button, Card, ConfirmDialog, Data, DatePicker, Dialog, EmptyState, Icon, IconButton, PageTitle, Select, Stepper, Tabs, Tag, Textarea, useToast } from '../../components';
import { useAuth } from '../../app/auth';
import { landName } from '../plant/data';
import {
  LEAVE_KINDS,
  MACHINES,
  PLANT_CATS,
  REPLANT_REASONS,
  SPECIES_BY_CAT,
  SPEC_BY_CAT,
  WORKER_TYPES,
  WORK_TREE,
  actualOf,
  catUnit,
  closeoutStore,
  emptyCloseout,
  emptyLand,
  expectedOf,
  leaveCount,
  nowText,
  plantSum,
  realToday,
  rosterOf,
  typeOf,
  useCloseouts,
  vehiclesOf,
  vendorExpected,
  vendorLands,
  workItemsOf,
  ymd,
  type Closeout,
  type Crew,
  type LandLog,
  type Leave,
  type MachineRow,
  type PlantCat,
  type PlantRow,
  type WorkRow,
  type WorkerType,
} from './data';
import { CloseoutBody, SummaryCard, type EditTarget } from './DailyView';
import { CellSelect, ChipSelect, NumCell, TextCell, WorkItemPicker } from './widgets';

export const vendorOfUser = (org?: string) => (org ?? '').split('・')[0];

/* ---------- 列整理：完全空白的列不存 ---------- */
const blankLeave = (l: Leave) => !l.worker && !l.kind && l.hours == null;
const blankCrew = (x: Crew) => !x.worker && x.hours == null;
const blankPlant = (r: PlantRow) => !r.cat && !r.species && !r.spec && r.qty == null && !r.note && !r.reason;
const blankWork = (r: WorkRow) => !r.vehicle && r.units == null && r.trips == null && r.qty == null && !r.note;
const blankMachine = (m: MachineRow) => !m.name && m.units == null && m.trips == null && !m.note;
const badLeave = (l: Leave) => !blankLeave(l) && (!l.worker || !l.kind || !l.hours);
const badCrew = (x: Crew) => !blankCrew(x) && (!x.worker || !x.hours);
const badPlant = (r: PlantRow, replant: boolean) => !blankPlant(r) && (!r.cat || !r.species || !r.qty || (replant && !r.reason));
const badMachine = (m: MachineRow) => !blankMachine(m) && !m.name;

function cleanLand(l: LandLog): LandLog {
  return {
    ...l,
    crew: l.crew.filter((x) => !blankCrew(x)).map(({ type: _t, ...x }) => x),
    planted: l.planted.filter((r) => !blankPlant(r)),
    replanted: l.replanted.filter((r) => !blankPlant(r)),
    works: l.works.map((w) => ({ ...w, rows: w.rows.filter((r) => !blankWork(r)) })),
    machines: l.machines.filter((m) => !blankMachine(m)),
  };
}
function clean(c: Closeout): Closeout {
  return {
    ...c,
    leaves: c.leaves.filter((l) => !blankLeave(l)).map(({ type: _t, ...l }) => l),
    lands: c.lands.map(cleanLand),
    tomorrow: { ...c.tomorrow, crew: c.tomorrow.crew.filter((x) => !blankCrew(x)).map(({ type: _t, ...x }) => x), leaves: c.tomorrow.leaves.filter((l) => !blankLeave(l)).map(({ type: _t, ...l }) => l) },
  };
}

/* ======================================================================
 * 共用：依工種分頁的人員列（請假人員、出勤人員）
 * ==================================================================== */
function TypeTabs<T extends { type?: WorkerType; worker: string }>({
  vendor,
  rows,
  onChange,
  blank,
  header,
  renderRow,
}: {
  vendor: string;
  rows: T[];
  onChange: (rows: T[]) => void;
  blank: (t: WorkerType) => T;
  header: ReactNode;
  renderRow: (row: T, set: (p: Partial<T>) => void, options: { value: string; label: string }[], disabled: string[]) => ReactNode;
}) {
  const [tab, setTab] = useState<WorkerType>('本工');
  const tOf = (r: T) => (r.worker ? typeOf(r.worker, vendor) : r.type ?? '本工');
  const count = (t: WorkerType) => rows.filter((r) => r.worker && tOf(r) === t).length;
  const list = rows.map((r, i) => ({ r, i })).filter(({ r }) => tOf(r) === tab);
  const used = rows.map((r) => r.worker).filter(Boolean);
  const options = rosterOf(vendor)
    .filter((w) => w.type === tab)
    .map((w) => ({ value: w.name, label: w.name }));
  return (
    <div className="at-people">
      <Tabs items={WORKER_TYPES.map((t) => ({ key: t, label: `${t}（${count(t)}）` }))} value={tab} onChange={setTab} />
      <div className="at-rows">
        <div className="at-row at-row--head">{header}</div>
        {list.map(({ r, i }) => (
          <div key={i} className="at-row">
            {renderRow(r, (p) => onChange(rows.map((x, j) => (j === i ? { ...x, ...p } : x))), options, used.filter((u) => u !== r.worker))}
            <IconButton icon="custom:trash-2" label="刪除" onClick={() => onChange(rows.filter((_, j) => j !== i))} />
          </div>
        ))}
        {!list.length && <span className="ld-muted at-rows__empty">尚未新增{tab}</span>}
      </div>
      <Button variant="text" size="small" leftIcon="mingcute:add-line" className="ld-add" onClick={() => onChange([...rows, blank(tab)])}>
        新增
      </Button>
    </div>
  );
}

function LeaveEditor({ vendor, rows, onChange, tried, exclude = [] }: { vendor: string; rows: Leave[]; onChange: (r: Leave[]) => void; tried: boolean; exclude?: string[] }) {
  return (
    <TypeTabs
      vendor={vendor}
      rows={rows}
      onChange={onChange}
      blank={(type): Leave => ({ type, worker: '', kind: '', hours: null })}
      header={
        <>
          <span>人員</span>
          <span>請假類別</span>
          <span>請假時數</span>
          <span />
        </>
      }
      renderRow={(r, set, options, disabled) => {
        const bad = tried && badLeave(r);
        return (
          <>
            <CellSelect value={r.worker} placeholder="請選擇人員" options={options} disabledValues={[...disabled, ...exclude]} error={bad && !r.worker} onChange={(worker) => set({ worker })} />
            <CellSelect value={r.kind} placeholder="請選擇類別" options={[...LEAVE_KINDS]} error={bad && !r.kind} onChange={(kind) => set({ kind: kind as Leave['kind'] })} />
            <NumCell value={r.hours} unit="小時" placeholder="請輸入時數" error={bad && !r.hours} onChange={(hours) => set({ hours: hours == null ? null : Math.min(8, hours) })} />
          </>
        );
      }}
    />
  );
}

function CrewEditor({ vendor, rows, onChange, tried, exclude = [] }: { vendor: string; rows: Crew[]; onChange: (r: Crew[]) => void; tried: boolean; exclude?: string[] }) {
  return (
    <TypeTabs
      vendor={vendor}
      rows={rows}
      onChange={onChange}
      blank={(type) => ({ type, worker: '', hours: null })}
      header={
        <>
          <span>人員</span>
          <span>出勤時數</span>
          <span />
        </>
      }
      renderRow={(r, set, options, disabled) => {
        const bad = tried && badCrew(r);
        return (
          <>
            <CellSelect value={r.worker} placeholder="請選擇人員" options={options} disabledValues={[...disabled, ...exclude]} error={bad && !r.worker} onChange={(worker) => set({ worker })} />
            <NumCell value={r.hours} unit="小時" placeholder="請輸入時數" error={bad && !r.hours} onChange={(hours) => set({ hours: hours == null ? null : Math.min(12, hours) })} />
          </>
        );
      }}
    />
  );
}

function Info({ items }: { items: [string, ReactNode][] }) {
  return (
    <div className="at-info" style={{ gridTemplateColumns: `repeat(${Math.max(items.length, 4)}, minmax(0, 1fr))` }}>
      {items.map(([k, v]) => (
        <Data key={k} layout="column" label={k} value={v} />
      ))}
    </div>
  );
}
function SecTitle({ title, extra, action }: { title: string; extra?: ReactNode; action?: ReactNode }) {
  return (
    <div className="at-head">
      <h3>{title}</h3>
      {extra != null && <span className="at-head__extra">{extra}</span>}
      <span className="ld-spacer" />
      {action}
    </div>
  );
}

/* ======================================================================
 * 新植、補植列
 * ==================================================================== */
function PlantEditor({ rows, onChange, replant, tried }: { rows: PlantRow[]; onChange: (r: PlantRow[]) => void; replant?: boolean; tried: boolean }) {
  const set = (i: number, p: Partial<PlantRow>) => onChange(rows.map((r, j) => (j === i ? { ...r, ...p } : r)));
  const blank: PlantRow = { cat: '', species: '', spec: '', qty: null, note: '', ...(replant ? { reason: '' } : {}) };
  return (
    <>
      <div className={`at-rows at-rows--plant ${replant ? 'is-replant' : ''}`}>
        <div className="at-row at-row--head">
          <span>類型</span>
          <span>樹種</span>
          <span>規格</span>
          <span>數量</span>
          {replant && <span>原因</span>}
          <span>備註</span>
          <span />
        </div>
        {rows.map((r, i) => {
          const bad = tried && badPlant(r, !!replant);
          return (
            <div key={i} className="at-row">
              <CellSelect value={r.cat} placeholder="請選擇" options={replant ? ['喬木', '灌木', '地被', '草本'] : [...PLANT_CATS]} error={bad && !r.cat} onChange={(cat) => set(i, { cat: cat as PlantCat, species: '', spec: SPEC_BY_CAT[cat as PlantCat][0] })} />
              <CellSelect value={r.species} placeholder={r.cat ? '請選擇樹種' : '請先選擇類型'} options={r.cat ? SPECIES_BY_CAT[r.cat] : []} error={bad && !r.species} onChange={(species) => set(i, { species })} />
              <TextCell value={r.spec} placeholder="請輸入規格" onChange={(spec) => set(i, { spec })} />
              <NumCell value={r.qty} unit={r.cat ? catUnit(r.cat) : '株'} error={bad && !r.qty} onChange={(qty) => set(i, { qty })} />
              {replant && <CellSelect value={r.reason ?? ''} placeholder="請選擇原因" options={REPLANT_REASONS} error={bad && !r.reason} onChange={(reason) => set(i, { reason })} />}
              <TextCell value={r.note} placeholder="請輸入備註" onChange={(note) => set(i, { note })} />
              <IconButton icon="custom:trash-2" label="刪除" onClick={() => onChange(rows.filter((_, j) => j !== i))} />
            </div>
          );
        })}
        {!rows.length && <span className="ld-muted at-rows__empty">今天沒有{replant ? '補植' : '新植'}可不填</span>}
      </div>
      <Button variant="text" size="small" leftIcon="mingcute:add-line" className="ld-add" onClick={() => onChange([...rows, { ...blank }])}>
        新增
      </Button>
    </>
  );
}

/* ======================================================================
 * 出勤土地｜① 人員出勤 ② 新植與補植 ③ 工作項目 ④ 機具管理
 * ==================================================================== */
const LAND_STEPS = ['人員出勤', '新植與補植', '工作項目', '機具管理'];

function LandStep({
  c,
  land,
  index,
  step,
  tried,
  tree,
  onChange,
  onAddCustom,
}: {
  c: Closeout;
  land: LandLog;
  index: number;
  step: number;
  tried: boolean;
  tree: Record<string, string[]>;
  onChange: (l: LandLog) => void;
  onAddCustom: (cat: string, item: string) => void;
}) {
  const [open, setOpen] = useState<string[]>(land.works.slice(0, 1).map((w) => w.item));
  const lands = vendorLands(c.vendor);
  const usedLands = c.lands.filter((_, i) => i !== index).map((l) => l.siteId);
  const otherCrew = c.lands.filter((_, i) => i !== index).flatMap((l) => l.crew.map((x) => x.worker));
  const fullLeave = c.leaves.filter((l) => l.worker && (l.hours ?? 0) >= 8).map((l) => l.worker);
  const vehicleNames = [...new Set(vehiclesOf(c.vendor).map((v) => v.name))];
  const info: [string, ReactNode][] = [
    ['出勤日期', ymd(c.date)],
    ['廠商名稱', c.vendor],
    ...(step > 0 ? [['土地名稱', land.siteId ? landName(land.siteId) : '—'] as [string, ReactNode]] : []),
    ['應到人數', land.siteId ? `${expectedOf(land.siteId, c.date)} 人` : '—'],
    ['實到人數', `${land.crew.filter((x) => x.worker).length} 人`],
  ];

  if (step === 0)
    return (
      <>
        <Select
          label="土地名稱"
          required
          className="at-land-select"
          placeholder="請選擇出勤土地"
          value={land.siteId || null}
          error={tried && !land.siteId ? '請選擇出勤土地' : undefined}
          onChange={(siteId) => onChange({ ...land, siteId })}
          options={lands.map((id) => ({ value: id, label: landName(id), disabled: usedLands.includes(id) }))}
        />
        <Info items={info} />
        <hr className="at-hr" />
        <SecTitle title="出勤人員" extra={`（${land.crew.filter((x) => x.worker).length} 人）`} />
        {tried && !land.crew.some((x) => x.worker && x.hours) && <span className="pt-err">至少需登記 1 位出勤人員</span>}
        <CrewEditor vendor={c.vendor} rows={land.crew} tried={tried} exclude={[...otherCrew, ...fullLeave]} onChange={(crew) => onChange({ ...land, crew })} />
        <p className="at-hint">已在其他土地出勤、或今日全天請假的人員無法選取。</p>
      </>
    );

  if (step === 1)
    return (
      <>
        <Info items={info} />
        <hr className="at-hr" />
        <SecTitle title="植栽新植" extra={`（${land.planted.filter((r) => !blankPlant(r)).length} 筆・${plantSum(land.planted)} 株）`} />
        <PlantEditor rows={land.planted} tried={tried} onChange={(planted) => onChange({ ...land, planted })} />
        <hr className="at-hr" />
        <SecTitle title="植栽補植" extra={`（${land.replanted.filter((r) => !blankPlant(r)).length} 筆・${plantSum(land.replanted)} 株）`} />
        <PlantEditor rows={land.replanted} replant tried={tried} onChange={(replanted) => onChange({ ...land, replanted })} />
      </>
    );

  if (step === 2) {
    const items = workItemsOf(land);
    const setItems = (next: string[]) => {
      onChange({ ...land, works: next.map((item) => land.works.find((w) => w.item === item) ?? { item, rows: [{ vehicle: '', units: null, trips: null, qty: null, note: '' }] }) });
      const added = next.filter((x) => !items.includes(x));
      if (added.length) setOpen((o) => [...o, ...added]);
    };
    const setRow = (wi: number, ri: number, p: Partial<WorkRow>) => onChange({ ...land, works: land.works.map((w, i) => (i === wi ? { ...w, rows: w.rows.map((r, j) => (j === ri ? { ...r, ...p } : r)) } : w)) });
    return (
      <>
        <Info items={info} />
        <hr className="at-hr" />
        <WorkItemPicker label="工作項目" required tree={tree} value={items} onChange={setItems} onAddCustom={onAddCustom} error={tried && !items.length ? '請至少選擇 1 個工作項目' : undefined} />
        <div className="at-collapse">
          {land.works.map((w, wi) => {
            const isOpen = open.includes(w.item);
            return (
              <div key={w.item} className="at-collapse__item">
                <button type="button" className="at-collapse__head" aria-expanded={isOpen} onClick={() => setOpen((o) => (isOpen ? o.filter((x) => x !== w.item) : [...o, w.item]))}>
                  <Icon name={isOpen ? 'keyboard_arrow_down' : 'keyboard_arrow_right'} size={20} />
                  {w.item}
                  <span className="at-head__extra">（{w.rows.filter((r) => !blankWork(r)).length} 筆）</span>
                </button>
                {isOpen && (
                  <div className="at-collapse__body">
                    <div className="at-rows at-rows--work">
                      <div className="at-row at-row--head">
                        <span>車輛</span>
                        <span>台數</span>
                        <span>趟數</span>
                        <span>數量</span>
                        <span>備註</span>
                        <span />
                      </div>
                      {w.rows.map((r, ri) => (
                        <div key={ri} className="at-row">
                          <CellSelect value={r.vehicle} placeholder="請選擇車輛（可不選）" options={vehicleNames} onChange={(vehicle) => setRow(wi, ri, { vehicle })} />
                          <NumCell value={r.units} unit="台" onChange={(units) => setRow(wi, ri, { units })} />
                          <NumCell value={r.trips} unit="趟" onChange={(trips) => setRow(wi, ri, { trips })} />
                          <NumCell value={r.qty} unit="棵" onChange={(qty) => setRow(wi, ri, { qty })} />
                          <TextCell value={r.note} placeholder="請輸入備註" onChange={(note) => setRow(wi, ri, { note })} />
                          <IconButton icon="custom:trash-2" label="刪除" onClick={() => onChange({ ...land, works: land.works.map((x, i) => (i === wi ? { ...x, rows: x.rows.filter((_, j) => j !== ri) } : x)) })} />
                        </div>
                      ))}
                    </div>
                    <Button variant="text" size="small" leftIcon="mingcute:add-line" className="ld-add" onClick={() => onChange({ ...land, works: land.works.map((x, i) => (i === wi ? { ...x, rows: [...x.rows, { vehicle: '', units: null, trips: null, qty: null, note: '' }] } : x)) })}>
                      新增
                    </Button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </>
    );
  }

  const setM = (i: number, p: Partial<MachineRow>) => onChange({ ...land, machines: land.machines.map((m, j) => (j === i ? { ...m, ...p } : m)) });
  return (
    <>
      <Info items={info} />
      <hr className="at-hr" />
      <div className="at-machines">
        <div>
          <SecTitle title="機具管理" extra={`（${land.machines.filter((m) => !blankMachine(m)).length} 筆）`} />
          <div className="at-rows at-rows--machine">
            <div className="at-row at-row--head">
              <span>機具</span>
              <span>台數</span>
              <span>趟數</span>
              <span>備註</span>
              <span />
            </div>
            {land.machines.map((m, i) => (
              <div key={i} className="at-row">
                <CellSelect value={m.name} placeholder="請選擇機具" options={MACHINES} error={tried && badMachine(m)} onChange={(name) => setM(i, { name })} />
                <NumCell value={m.units} unit="台" onChange={(units) => setM(i, { units })} />
                <NumCell value={m.trips} unit="趟" onChange={(trips) => setM(i, { trips })} />
                <TextCell value={m.note} placeholder="請輸入備註" onChange={(note) => setM(i, { note })} />
                <IconButton icon="custom:trash-2" label="刪除" onClick={() => onChange({ ...land, machines: land.machines.filter((_, j) => j !== i) })} />
              </div>
            ))}
            {!land.machines.length && <span className="ld-muted at-rows__empty">今天沒有使用機具可不填</span>}
          </div>
          <Button variant="text" size="small" leftIcon="mingcute:add-line" className="ld-add" onClick={() => onChange({ ...land, machines: [...land.machines, { name: '', units: null, trips: null, note: '' }] })}>
            新增
          </Button>
        </div>
        <Textarea label="備註" rows={6} placeholder="例：雨天停工、延後施作的原因" value={land.note} onChange={(e) => onChange({ ...land, note: e.target.value })} />
      </div>
    </>
  );
}

const landStepValid = (l: LandLog, step: number) =>
  step === 0
    ? !!l.siteId && l.crew.some((x) => x.worker && x.hours) && !l.crew.some(badCrew)
    : step === 1
      ? !l.planted.some((r) => badPlant(r, false)) && !l.replanted.some((r) => badPlant(r, true))
      : step === 2
        ? l.works.length > 0
        : !l.machines.some(badMachine);

/* ======================================================================
 * 新增收工／繼續填寫
 * ==================================================================== */
const MAIN_STEPS = ['請假人員', '出勤土地', '明日工項'];
type Mode = { view: 'main'; step: number } | { view: 'land'; index: number; step: number; fromQuick: boolean } | { view: 'quick' };

export function DailyFormPage() {
  const { id } = useParams();
  const [sp] = useSearchParams();
  const { user } = useAuth();
  const all = useCloseouts();
  const vendor = vendorOfUser(user?.org);
  if (user?.roleKey !== 'vendor') return <Navigate to="/attendance/daily" replace />;
  const existing = id ? all.find((c) => c.id === id) : undefined;
  if (id && !existing) return <Navigate to="/attendance/daily" replace />;
  if (existing && !['草稿', '未填寫'].includes(existing.status)) return <Navigate to={`/attendance/daily/${existing.id}`} replace />;
  const date = sp.get('date') ?? realToday();
  const initial: Closeout = existing ? { ...structuredClone(existing), status: '草稿' } : emptyCloseout(vendor, date);
  return <FormInner key={id ?? `new-${date}`} initial={initial} isNew={!existing || existing.status === '未填寫'} />;
}

function FormInner({ initial, isNew }: { initial: Closeout; isNew: boolean }) {
  const navigate = useNavigate();
  const toast = useToast();
  const [c, setC] = useState<Closeout>(initial);
  const [saved, setSaved] = useState(JSON.stringify(initial));
  const [mode, setMode] = useState<Mode>({ view: 'main', step: Math.min(initial.step ?? 0, 2) });
  const [landDraft, setLandDraft] = useState<LandLog | null>(null);
  const [tried, setTried] = useState(false);
  const [delLand, setDelLand] = useState<number | null>(null);
  const [leave, setLeave] = useState(false);
  const [tree, setTree] = useState<Record<string, string[]>>(() => {
    const t = Object.fromEntries(Object.entries(WORK_TREE).map(([k, v]) => [k, [...v]]));
    const known = new Set(Object.values(t).flat());
    const extra = [...new Set([...initial.lands.flatMap(workItemsOf), ...initial.tomorrow.items])].filter((x) => !known.has(x));
    t['其他'] = [...t['其他'], ...extra];
    return t;
  });
  const addCustom = (cat: string, item: string) => setTree((t) => ({ ...t, [cat]: [...t[cat], item] }));
  const expected = vendorExpected(c.vendor, c.date);
  const dirty = JSON.stringify(c) !== saved;

  const go = (m: Mode) => {
    setTried(false);
    setMode(m);
    window.scrollTo({ top: 0 });
  };
  const saveDraft = () => {
    const step = mode.view === 'main' ? mode.step : mode.view === 'quick' ? 2 : 1;
    const next = clean({ ...c, status: '草稿', step });
    closeoutStore.upsert(next);
    setC(next);
    setSaved(JSON.stringify(next));
    toast('已儲存草稿，可在列表點「繼續填寫」接續作業');
  };
  const back = () => (dirty ? setLeave(true) : navigate('/attendance/daily'));

  /* ----- 出勤土地子流程 ----- */
  const openLand = (index: number, step = 0, fromQuick = false) => {
    setLandDraft(structuredClone(c.lands[index] ?? emptyLand()));
    go({ view: 'land', index, step, fromQuick });
  };
  const onEdit = (t: EditTarget) => ('main' in t ? go({ view: 'main', step: t.main }) : openLand(t.land, t.step, true));

  if (mode.view === 'land' && landDraft) {
    const { index, step, fromQuick } = mode;
    const exitLand = () => go(fromQuick ? { view: 'quick' } : { view: 'main', step: 1 });
    const next = () => {
      setTried(true);
      if (!landStepValid(landDraft, step)) {
        toast('請完成標示紅框的欄位', 'error');
        return;
      }
      if (step < 3) return go({ ...mode, step: step + 1 });
      for (let s = 0; s < 3; s++)
        if (!landStepValid(landDraft, s)) {
          toast(`「${LAND_STEPS[s]}」還有未完成的欄位`, 'error');
          return go({ ...mode, step: s });
        }
      const lands = [...c.lands];
      lands[index] = cleanLand(landDraft);
      setC({ ...c, lands });
      toast(`已儲存「${landName(landDraft.siteId)}」的出勤資料`);
      exitLand();
    };
    return (
      <>
        <PageTitle
          title={`每日收工｜出勤土地${landDraft.siteId ? `・${landName(landDraft.siteId)}` : ''}`}
          back={{ label: fromQuick ? '返回快速檢視' : '返回每日收工', onClick: exitLand }}
          actions={
            <>
              <Button variant="outlined" onClick={exitLand}>
                取消
              </Button>
              {step > 0 && (
                <Button variant="outlined" onClick={() => go({ ...mode, step: step - 1 })}>
                  上一步
                </Button>
              )}
              <Button onClick={next}>{step === 3 ? '儲存' : '下一步'}</Button>
            </>
          }
        />
        <div className="pt-detail">
          <Card className="pt-stepper-card">
            <Stepper steps={LAND_STEPS.map((s) => ({ label: s }))} current={step} />
          </Card>
          <Card className="pt-form-card at-form" key={step}>
            <LandStep c={c} land={landDraft} index={index} step={step} tried={tried} tree={tree} onChange={setLandDraft} onAddCustom={addCustom} />
          </Card>
        </div>
      </>
    );
  }

  /* ----- 快速檢視、送出 ----- */
  if (mode.view === 'quick') {
    const submit = () => {
      const cleaned = clean(c);
      closeoutStore.upsert({ ...cleaned, status: '待審核', step: undefined, history: [...cleaned.history, { label: '送出收工', time: nowText(), by: '李志偉（綠野景觀）' }] });
      toast('收工已送出，等待管理員審核');
      navigate('/attendance/daily');
    };
    return (
      <>
        <PageTitle
          title="每日收工｜快速檢視"
          back={{ label: '返回每日收工記錄', onClick: back }}
          actions={
            <>
              <Button variant="outlined" onClick={back}>
                取消
              </Button>
              <Button variant="outlined" onClick={() => go({ view: 'main', step: 2 })}>
                上一步
              </Button>
              <Button onClick={submit}>送出</Button>
            </>
          }
        />
        <div className="pt-detail">
          <SummaryCard c={c} />
          <CloseoutBody c={clean(c)} onEdit={onEdit} />
        </div>
        <LeaveDialog open={leave} onSave={() => (saveDraft(), navigate('/attendance/daily'))} onDiscard={() => navigate('/attendance/daily')} onClose={() => setLeave(false)} />
      </>
    );
  }

  /* ----- 主流程 ----- */
  const step = mode.step;
  const crewNames = c.lands.flatMap((l) => l.crew.map((x) => x.worker));
  const unregistered = rosterOf(c.vendor)
    .slice(0, expected)
    .filter((w) => !crewNames.includes(w.name) && !c.leaves.some((l) => l.worker === w.name)).length;
  const valid = (s: number) =>
    s === 0 ? !c.leaves.some(badLeave) && !c.leaves.some((l) => l.worker && crewNames.includes(l.worker) && (l.hours ?? 0) >= 8) : s === 1 ? c.lands.length > 0 : c.tomorrow.lands.length > 0 && c.tomorrow.items.length > 0 && !c.tomorrow.crew.some(badCrew) && !c.tomorrow.leaves.some(badLeave);
  const next = () => {
    setTried(true);
    if (!valid(step)) {
      toast(step === 1 ? '請至少新增 1 筆出勤土地' : step === 0 && !c.leaves.some(badLeave) ? '全天請假的人員已登記在出勤土地，請確認' : '請完成標示紅框的欄位', 'error');
      return;
    }
    if (step < 2) return go({ view: 'main', step: step + 1 });
    for (let s = 0; s < 2; s++)
      if (!valid(s)) {
        toast(`「${MAIN_STEPS[s]}」還有未完成的項目`, 'error');
        return go({ view: 'main', step: s });
      }
    go({ view: 'quick' });
  };
  const info: [string, ReactNode][] = [
    ['出勤日期', ymd(c.date)],
    ['廠商名稱', c.vendor],
    ['應到人數', `${expected} 人`],
    ['實到人數', `${actualOf(c)} 人`],
    ['請假人數', `${leaveCount(c)} 人`],
  ];

  return (
    <>
      <PageTitle
        title={`每日收工｜${isNew ? '新增' : '繼續填寫'}`}
        back={{ label: '返回每日收工記錄', onClick: back }}
        actions={
          <>
            <Button variant="tonal" onClick={saveDraft}>
              儲存草稿
            </Button>
            {step > 0 && (
              <Button variant="outlined" onClick={() => go({ view: 'main', step: step - 1 })}>
                上一步
              </Button>
            )}
            <Button onClick={next}>{step === 2 ? '快速檢視' : '下一步'}</Button>
          </>
        }
      />
      <div className="pt-detail">
        <Card className="pt-stepper-card">
          <Stepper steps={MAIN_STEPS.map((s) => ({ label: s }))} current={step} />
        </Card>
        <Card className="pt-form-card at-form" key={step}>
          <Info items={info} />
          <hr className="at-hr" />
          {step === 0 && (
            <>
              <SecTitle title="請假人員" extra={`（${leaveCount(c)} 人）`} />
              <LeaveEditor vendor={c.vendor} rows={c.leaves} tried={tried} onChange={(leaves) => setC({ ...c, leaves })} />
              <p className="at-hint">半天請假請填實際請假時數（例：4 小時），該人員仍可登記在出勤土地。</p>
            </>
          )}
          {step === 1 && (
            <>
              <SecTitle
                title="出勤土地"
                extra={`（${c.lands.length} 筆）`}
                action={
                  <Button variant="tonal" size="small" leftIcon="mingcute:add-line" disabled={c.lands.length >= vendorLands(c.vendor).length} onClick={() => openLand(c.lands.length)}>
                    新增土地
                  </Button>
                }
              />
              {unregistered > 0 && c.lands.length > 0 && (
                <Alert type="notice" title={`尚有 ${unregistered} 人未登記`}>
                  應到 {expected} 人，目前出勤 {actualOf(c)} 人、請假 {leaveCount(c)} 人。若有人員未到，請回到「請假人員」補登記。
                </Alert>
              )}
              {c.lands.length ? (
                <div className="at-land-cards">
                  {c.lands.map((l, i) => (
                    <div key={l.siteId + i} className="at-land-card">
                      <div className="at-land-card__head">
                        <b>{landName(l.siteId)}</b>
                        <span>{l.siteId}</span>
                      </div>
                      <div className="at-land-card__row">
                        <span>出勤人員</span>
                        <b>{l.crew.length} 人</b>
                      </div>
                      <div className="at-land-card__row">
                        <span>植栽新植</span>
                        <b>{plantSum(l.planted) ? `${plantSum(l.planted)} 株` : '—'}</b>
                      </div>
                      <div className="at-land-card__row">
                        <span>植栽補植</span>
                        <b>{plantSum(l.replanted) ? `${plantSum(l.replanted)} 株` : '—'}</b>
                      </div>
                      <div className="at-land-card__tags">
                        {l.works.map((w) => (
                          <Tag key={w.item} color="theme" dot={false}>
                            {w.item}
                          </Tag>
                        ))}
                      </div>
                      <div className="at-land-card__foot">
                        <Button variant="text" size="small" onClick={() => setDelLand(i)}>
                          刪除
                        </Button>
                        <Button variant="outlined" size="small" onClick={() => openLand(i)}>
                          編輯
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyState text={tried ? <span className="pt-err">請至少新增 1 筆出勤土地</span> : '還沒有出勤土地，請點右上「新增土地」'} />
              )}
            </>
          )}
          {step === 2 && (
            <>
              <div className="ld-grid ld-grid--2">
                <ChipSelect
                  label="明日出勤土地"
                  required
                  placeholder="請選擇土地"
                  options={vendorLands(c.vendor).map((id) => ({ value: id, label: landName(id) }))}
                  value={c.tomorrow.lands}
                  error={tried && !c.tomorrow.lands.length ? '請選擇明日出勤土地' : undefined}
                  onChange={(lands) => setC({ ...c, tomorrow: { ...c.tomorrow, lands } })}
                />
                <WorkItemPicker
                  label="明日工作項目"
                  required
                  tree={tree}
                  value={c.tomorrow.items}
                  onAddCustom={addCustom}
                  error={tried && !c.tomorrow.items.length ? '請選擇明日工作項目' : undefined}
                  onChange={(items) => setC({ ...c, tomorrow: { ...c.tomorrow, items } })}
                />
              </div>
              <div className="at-split">
                <div className="at-box">
                  <SecTitle title="明日出勤人員" extra={`（${c.tomorrow.crew.filter((x) => x.worker).length} 人）`} />
                  <CrewEditor vendor={c.vendor} rows={c.tomorrow.crew} tried={tried} exclude={c.tomorrow.leaves.filter((l) => (l.hours ?? 0) >= 8).map((l) => l.worker)} onChange={(crew) => setC({ ...c, tomorrow: { ...c.tomorrow, crew } })} />
                </div>
                <div className="at-box">
                  <SecTitle title="明日請假人員" extra={`（${c.tomorrow.leaves.filter((x) => x.worker).length} 人）`} />
                  <LeaveEditor vendor={c.vendor} rows={c.tomorrow.leaves} tried={tried} onChange={(leaves) => setC({ ...c, tomorrow: { ...c.tomorrow, leaves } })} />
                </div>
              </div>
            </>
          )}
        </Card>
      </div>
      <ConfirmDialog
        open={delLand != null}
        danger
        title="確定刪除這筆出勤土地？"
        description={delLand != null ? `「${landName(c.lands[delLand]?.siteId ?? '')}」的人員出勤、植栽、工作項目與機具資料都會一併刪除。` : null}
        confirmText="刪除"
        onCancel={() => setDelLand(null)}
        onConfirm={() => {
          setC({ ...c, lands: c.lands.filter((_, i) => i !== delLand) });
          setDelLand(null);
          toast('已刪除出勤土地');
        }}
      />
      <LeaveDialog open={leave} onSave={() => (saveDraft(), navigate('/attendance/daily'))} onDiscard={() => navigate('/attendance/daily')} onClose={() => setLeave(false)} />
    </>
  );
}

function LeaveDialog({ open, onSave, onDiscard, onClose }: { open: boolean; onSave: () => void; onDiscard: () => void; onClose: () => void }) {
  return (
    <Dialog open={open} title="尚未儲存，是否儲存草稿？" width={480} primaryText="儲存草稿" onPrimary={onSave} secondaryText="不儲存" onSecondary={onDiscard} onClose={onClose}>
      <p className="ld-muted pt-dialog-text">儲存後可在列表點「繼續填寫」接續作業；選擇「不儲存」將放棄這次填寫的內容。</p>
    </Dialog>
  );
}

/** 列表「新增收工」：先選出勤日期 */
export function NewCloseoutDialog({ open, vendor, onClose }: { open: boolean; vendor: string; onClose: () => void }) {
  const navigate = useNavigate();
  const all = useCloseouts();
  const [date, setDate] = useState(realToday);
  const found = useMemo(() => all.find((c) => c.vendor === vendor && c.date === date), [all, vendor, date]);
  const blocked = !!found && !['草稿', '未填寫'].includes(found.status);
  const future = date > realToday();
  return (
    <Dialog
      open={open}
      title="新增收工"
      width={480}
      primaryText={found?.status === '草稿' ? '繼續填寫' : '開始填寫'}
      primaryDisabled={!date || blocked || future}
      onPrimary={() => {
        onClose();
        if (found) navigate(`/attendance/daily/${found.id}/edit`);
        else navigate(`/attendance/daily/new?date=${date}`);
      }}
      onClose={onClose}
    >
      <div className="at-dialog-col">
        <DatePickerField value={date} onChange={setDate} />
        {blocked && <span className="pt-err">這天的收工已送出（{found?.status}），如需修改請等待管理員退回。</span>}
        {future && <span className="pt-err">無法填寫未來日期的收工。</span>}
        {found?.status === '草稿' && <span className="at-hint">這天已有草稿，將接續上次填寫的內容。</span>}
      </div>
    </Dialog>
  );
}
function DatePickerField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return <DatePicker label="出勤日期" required value={value} onChange={(v) => onChange(v || '')} />;
}
