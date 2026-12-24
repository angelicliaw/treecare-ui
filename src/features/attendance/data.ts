import { useSyncExternalStore } from 'react';
import { landStore, VENDORS } from '../land/data';
import { LANDS, landName } from '../plant/data';

/* ======================================================================
 * 出勤管理｜資料（每日收工、車輛出勤、個人出勤）
 * 原型資料：12 月以「每日收工」紀錄為準；更早的種植、車輛資料以固定規則產生，
 * 讓年報表、統計年報表有內容可看。
 * ==================================================================== */

/** 原型的「今天」：對齊 Figma 畫面上的日期（2026/12/23） */
export const TODAY = '2026-12-23';

/* ---------- 日期工具 ---------- */
export const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const parse = (s: string) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
};
export const addDays = (s: string, n: number) => {
  const d = parse(s);
  d.setDate(d.getDate() + n);
  return iso(d);
};
export const ymd = (s?: string | null) => (s ? s.replace(/-/g, '/') : '—');
export const md = (s: string) => `${Number(s.slice(5, 7))}/${Number(s.slice(8, 10))}`;
export const realToday = () => iso(new Date());
export const isSunday = (s: string) => parse(s).getDay() === 0;
export const fmt = (n: number) => n.toLocaleString('en-US');
/** 2026/12/01–12/31（同年省略年份） */
export const periodText = (a: string, b: string) => (a === b ? ymd(a) : a.slice(0, 4) === b.slice(0, 4) ? `${ymd(a)}–${b.slice(5).replace('-', '/')}` : `${ymd(a)}–${ymd(b)}`);
export const nowText = () => {
  const d = new Date();
  return `${ymd(iso(d))} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

const hash = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return Math.abs(h);
};
const rnd = (seed: string) => (hash(seed) % 10000) / 10000;
const pick = <T,>(arr: readonly T[], seed: string) => arr[hash(seed) % arr.length];

/* ---------- 廠商、土地 ---------- */
export const vendorLands = (vendor: string) =>
  landStore
    .get()
    .filter((l) => l.vendor === vendor && LANDS.some((x) => x.id === l.id))
    .map((l) => l.id);
export const vendorShort = (v: string) => v.replace(/(工程)?有限公司$/, '');
export const cityOf = (siteId: string) => LANDS.find((l) => l.id === siteId)?.city ?? '—';
export const landLabel = (id: string) => `${landName(id)}（${id}）`;

/* ---------- 人員 ---------- */
export const WORKER_TYPES = ['本工', '補工', '技術工'] as const;
export type WorkerType = (typeof WORKER_TYPES)[number];
export interface Worker {
  name: string;
  type: WorkerType;
  vendor: string;
}
const ROSTER_NAMES: Record<string, Record<WorkerType, string[]>> = {
  綠野景觀工程有限公司: {
    本工: ['游國俊', '李大華', '陳建宏', '黃家豪', '王小明', '劉俊傑', '蔡明哲', '鄭文雄', '謝承翰', '洪志豪', '郭俊宏', '曾冠宇', '邱建志', '廖家銘', '賴志明', '周建良', '葉宗翰', '蘇柏宇'],
    補工: ['吳佳穎', '林志明', '周怡君', '楊日陽', '陳雅婷', '許雅雯'],
    技術工: ['張文彬', '許志強', '江政達', '徐國華', '何俊賢', '呂宗憲'],
  },
  青松園藝有限公司: {
    本工: ['林冠廷', '黃信宏', '陳俊男', '張家瑋', '李承恩', '王俊凱', '吳育廷', '劉育誠', '蔡宗儒', '楊凱翔'],
    補工: ['陳靜宜', '林美君', '黃淑芬', '張雅琪'],
    技術工: ['許文龍', '鄭宇翔', '謝明宏', '羅志遠'],
  },
  南方造園有限公司: {
    本工: ['陳志偉', '林家豪', '黃建華', '張國榮', '李明輝', '王志成', '吳俊毅', '劉建廷'],
    補工: ['蔡佩君', '楊淑惠', '鄭美華'],
    技術工: ['謝宗霖', '洪國峰', '曾文傑'],
  },
};
export const ROSTER: Worker[] = Object.entries(ROSTER_NAMES).flatMap(([vendor, g]) => WORKER_TYPES.flatMap((type) => g[type].map((name) => ({ name, type, vendor }))));
export const rosterOf = (vendor: string) => ROSTER.filter((w) => w.vendor === vendor);
export const typeOf = (name: string, vendor?: string) => ROSTER.find((w) => w.name === name && (!vendor || w.vendor === vendor))?.type ?? '本工';

export const LEAVE_KINDS = ['事假', '病假', '特休', '公假', '其他'] as const;
export type LeaveKind = (typeof LEAVE_KINDS)[number];
export const LEAVE_COLOR: Record<string, 'warning' | 'error' | 'purple' | 'blue' | 'inactive'> = { 事假: 'warning', 病假: 'error', 特休: 'purple', 公假: 'blue', 其他: 'inactive' };

/* ---------- 植栽、工項、機具 ---------- */
export const PLANT_CATS = ['喬木', '灌木', '地被', '草本', '草皮'] as const;
export type PlantCat = (typeof PLANT_CATS)[number];
export const catUnit = (c: string) => (c === '草皮' ? 'm²' : '株');
export const SPECIES_BY_CAT: Record<PlantCat, string[]> = {
  喬木: ['台灣欒樹', '台灣櫸', '樟樹', '光蠟樹', '楓香', '苦楝', '水黃皮'],
  灌木: ['月橘', '杜鵑', '海桐', '春不老', '金露花', '六月雪'],
  地被: ['馬纓丹', '蔓花生', '腎蕨', '沿階草'],
  草本: ['百子蓮', '射干', '野薑花', '紫花酢醬草'],
  草皮: ['台北草', '百慕達草', '假儉草'],
};
export const SPEC_BY_CAT: Record<PlantCat, string[]> = {
  喬木: ['米徑 8–10 cm', '米徑 6–8 cm', '米徑 10–12 cm'],
  灌木: ['H 60 cm', 'H 80 cm', 'H 40 cm'],
  地被: ['3 寸盆', '5 寸盆'],
  草本: ['3 寸盆', '5 寸盆'],
  草皮: ['毯狀', '塊狀'],
};
export const REPLANT_REASONS = ['颱風倒伏', '枯死', '人為破壞', '病蟲害', '其他'];

export const WORK_TREE: Record<string, string[]> = {
  現場作業: ['整地放樣', '植穴挖掘', '圍籬搭設', '澆灌設置', '支架／防割網', '物料載運'],
  進貨驗收: ['苗木進場', '苗木驗收', '資材進場'],
  養護: ['澆水養護', '除草', '修剪', '施肥', '病蟲害防治'],
  其他: ['物料搬運', '環境清潔'],
};
export const MACHINES = ['怪手 45T', '大貨車', '小山貓', '鑽孔機', '吊卡車', '割草機'];

/* ---------- 車輛 ---------- */
export interface Vehicle {
  name: string;
  plate: string;
  vendor: string;
}
let vehicles: Vehicle[] = [
  { name: '大水車', plate: 'ABC-1234', vendor: VENDORS[0] },
  { name: '小水車', plate: 'ABD-5678', vendor: VENDORS[0] },
  { name: '怪手 45T', plate: 'KLA-3021', vendor: VENDORS[0] },
  { name: '大貨車', plate: 'KEA-8890', vendor: VENDORS[0] },
  { name: '大水車', plate: 'BBC-2201', vendor: VENDORS[1] },
  { name: '小貨車', plate: 'BBD-3310', vendor: VENDORS[1] },
  { name: '大水車', plate: 'CCA-1188', vendor: VENDORS[2] },
  { name: '大貨車', plate: 'CCB-2046', vendor: VENDORS[2] },
];
export const VEHICLE_TYPES = ['大水車', '小水車', '大貨車', '小貨車', '怪手 45T', '吊卡車', '小山貓'];
const vehicleSubs = new Set<() => void>();
export const vehicleStore = {
  get: () => vehicles,
  set: (vendor: string, list: Vehicle[]) => {
    vehicles = [...vehicles.filter((v) => v.vendor !== vendor), ...list];
    vehicleSubs.forEach((f) => f());
  },
  subscribe: (f: () => void) => {
    vehicleSubs.add(f);
    return () => vehicleSubs.delete(f);
  },
};
export const useVehicles = () => useSyncExternalStore(vehicleStore.subscribe, vehicleStore.get);
export const vehiclesOf = (vendor: string) => vehicles.filter((v) => v.vendor === vendor);
export const vehicleByPlate = (plate: string) => vehicles.find((v) => v.plate === plate);
export const vehicleLabel = (plate: string) => {
  const v = vehicleByPlate(plate);
  return v ? `${v.name}（${v.plate}）` : plate;
};

/* ---------- 應到人數（每塊土地、每月） ---------- */
export interface Headcount {
  siteId: string;
  month: string; // 2026-12
  count: number;
}
const BASE_COUNT: Record<string, number> = { 'TY-LT-001': 12, 'TY-DX-001': 10, 'TC-FY-001': 8, 'HC-XS-001': 8, 'HC-N-001': 6, 'TC-NT-001': 4, 'TN-SS-001': 8, 'TN-RD-001': 6 };
let headcounts: Headcount[] = Object.entries(BASE_COUNT).flatMap(([siteId, count]) =>
  ['2026-10', '2026-11', '2026-12'].map((month, i) => ({ siteId, month, count: i === 0 ? Math.max(2, count - 2) : count })),
);
const hcSubs = new Set<() => void>();
export const headcountStore = {
  get: () => headcounts,
  set: (siteId: string, list: Omit<Headcount, 'siteId'>[]) => {
    headcounts = [...headcounts.filter((h) => h.siteId !== siteId), ...list.map((h) => ({ ...h, siteId }))];
    hcSubs.forEach((f) => f());
  },
  subscribe: (f: () => void) => {
    hcSubs.add(f);
    return () => hcSubs.delete(f);
  },
};
export const useHeadcounts = () => useSyncExternalStore(headcountStore.subscribe, headcountStore.get);
/** 該月未設定時沿用最近一次設定 */
export const expectedOf = (siteId: string, date: string) => {
  const m = date.slice(0, 7);
  const list = headcounts.filter((h) => h.siteId === siteId && h.month <= m).sort((a, b) => b.month.localeCompare(a.month));
  return list[0]?.count ?? 0;
};
export const vendorExpected = (vendor: string, date: string) => vendorLands(vendor).reduce((s, id) => s + expectedOf(id, date), 0);

/* ======================================================================
 * 每日收工
 * ==================================================================== */
export interface Leave {
  /** 尚未選人時用來決定顯示在哪個工種頁籤 */
  type?: WorkerType;
  worker: string;
  kind: LeaveKind | '';
  hours: number | null;
}
export interface Crew {
  type?: WorkerType;
  worker: string;
  hours: number | null;
}
export interface PlantRow {
  cat: PlantCat | '';
  species: string;
  spec: string;
  qty: number | null;
  note: string;
  reason?: string;
}
export interface WorkRow {
  vehicle: string;
  units: number | null;
  trips: number | null;
  qty: number | null;
  note: string;
}
export interface Work {
  item: string;
  rows: WorkRow[];
}
export interface MachineRow {
  name: string;
  units: number | null;
  trips: number | null;
  note: string;
}
export interface LandLog {
  siteId: string;
  crew: Crew[];
  planted: PlantRow[];
  replanted: PlantRow[];
  works: Work[];
  machines: MachineRow[];
  note: string;
}
export interface Tomorrow {
  lands: string[];
  items: string[];
  crew: Crew[];
  leaves: Leave[];
}
/**
 * 管理員退回時標記的項目
 * - crew（出勤人員）、planted（植栽新植）：廠商可直接在原欄位修改
 * - 其他項目：廠商填寫修正說明
 */
export interface FixIssue {
  /** 審核時的項目代碼，例：crew:TY-LT-001:5、basic:actual、vehicle:VT-…:0 */
  key: string;
  /** 顯示名稱，例：北苑公園｜出勤人員｜王小明 */
  label: string;
  siteId: string;
  section: 'crew' | 'planted' | 'replanted' | 'machine' | 'work' | 'note' | 'basic' | 'leave' | 'tomorrow' | 'vehicle';
  index: number;
  text: string;
  /** 標記當下的內容（重審時對照用） */
  before?: string;
  /** 廠商的修正說明 */
  reply?: string;
}
export type CloseStatus = '草稿' | '未填寫' | '待審核' | '退回修正' | '待重審' | '已完成';
export interface HistoryItem {
  label: string;
  time: string;
  by: string;
  note?: string;
}
export interface Closeout {
  id: string;
  date: string;
  vendor: string;
  status: CloseStatus;
  leaves: Leave[];
  lands: LandLog[];
  tomorrow: Tomorrow;
  /** 草稿停留的步驟 */
  step?: number;
  issues?: FixIssue[];
  /** 退回時的原始內容，用來比對修正前後 */
  history: HistoryItem[];
}

export const emptyLand = (siteId = ''): LandLog => ({ siteId, crew: [], planted: [], replanted: [], works: [], machines: [], note: '' });
export const emptyCloseout = (vendor: string, date = TODAY): Closeout => ({
  id: `CO-${date.replace(/-/g, '')}-${hash(vendor) % 100}`,
  date,
  vendor,
  status: '草稿',
  leaves: [],
  lands: [],
  tomorrow: { lands: [], items: [], crew: [], leaves: [] },
  step: 0,
  history: [],
});

/* 統計工具 */
export const crewOf = (c: Pick<Closeout, 'lands'>) => c.lands.flatMap((l) => l.crew.filter((x) => x.worker));
export const actualOf = (c: Pick<Closeout, 'lands'>) => new Set(crewOf(c).map((x) => x.worker)).size;
export const leaveCount = (c: Pick<Closeout, 'leaves'>) => new Set(c.leaves.filter((l) => l.worker).map((l) => l.worker)).size;
export const crewHours = (c: Pick<Closeout, 'lands'>) => crewOf(c).reduce((s, x) => s + (x.hours ?? 0), 0);
export const plantSum = (rows: PlantRow[]) => rows.reduce((s, r) => s + (r.qty ?? 0), 0);
export const catSum = (rows: PlantRow[], cat: string) => rows.filter((r) => r.cat === cat).reduce((s, r) => s + (r.qty ?? 0), 0);
export const workItemsOf = (l: LandLog) => l.works.map((w) => w.item);

/* ---------- 產生 12 月的收工紀錄 ---------- */
const SEED_STATUS: Record<string, Record<string, CloseStatus>> = {
  [VENDORS[0]]: { '2026-12-23': '草稿', '2026-12-22': '退回修正', '2026-12-21': '待審核', '2026-12-19': '待重審', '2026-12-18': '未填寫' },
  [VENDORS[1]]: { '2026-12-22': '待審核', '2026-12-23': '未填寫' },
  [VENDORS[2]]: { '2026-12-23': '未填寫', '2026-12-17': '待審核' },
};
const WORK_POOL = ['澆水養護', '除草', '修剪', '圍籬搭設', '物料搬運', '施肥', '整地放樣', '植穴挖掘', '苗木驗收'];

function plantRows(seed: string, n: number, replant: boolean): PlantRow[] {
  const cats: PlantCat[] = replant ? ['喬木', '灌木'] : ['喬木', '灌木', '地被', '草本', '草皮'];
  return Array.from({ length: n }, (_, i) => {
    const cat = cats[(hash(seed + i) + i) % cats.length];
    const base = { 喬木: 20, 灌木: 30, 地被: 20, 草本: 15, 草皮: 120 }[cat];
    const qty = replant ? 1 + (hash(seed + 'q' + i) % 6) : Math.round((base * (0.5 + rnd(seed + 'q' + i))) / 5) * 5;
    return {
      cat,
      species: pick(SPECIES_BY_CAT[cat], seed + 's' + i),
      spec: pick(SPEC_BY_CAT[cat], seed + 'p' + i),
      qty,
      note: pick(['A 區', 'B 區', 'C 區', 'B 區綠籬', ''], seed + 'n' + i),
      ...(replant ? { reason: pick(REPLANT_REASONS.slice(0, 4), seed + 'r' + i) } : {}),
    };
  });
}

function genCloseout(vendor: string, date: string, status: CloseStatus): Closeout {
  const seed = vendor + date;
  const lands = vendorLands(vendor);
  const roster = rosterOf(vendor);
  const expected = vendorExpected(vendor, date);
  const pool = roster.slice(0, Math.min(roster.length, expected));
  /* 請假：0～4 人，其中偶爾半天 */
  const nLeave = hash(seed + 'L') % 5;
  const leaveIdx = new Set<number>();
  for (let i = 0; leaveIdx.size < nLeave && i < 20; i++) leaveIdx.add(hash(seed + 'li' + i) % pool.length);
  const leaves: Leave[] = [...leaveIdx].map((idx, i) => {
    const half = rnd(seed + 'h' + i) < 0.25;
    return { worker: pool[idx].name, kind: pick(['事假', '病假', '特休', '公假', '事假', '特休'] as LeaveKind[], seed + 'k' + i), hours: half ? 4 : 8 };
  });
  const fullLeave = new Set(leaves.filter((l) => l.hours === 8).map((l) => l.worker));
  const halfLeave = new Set(leaves.filter((l) => l.hours === 4).map((l) => l.worker));
  // 打散順序，讓每塊土地都有本工、補工、技術工
  const present = pool.filter((w) => !fullLeave.has(w.name)).sort((a, b) => hash(seed + a.name) - hash(seed + b.name));
  /* 出勤土地：多數天跑 2～3 塊 */
  const nLand = Math.min(lands.length, 2 + (hash(seed + 'n') % 2));
  const start = hash(seed + 'st') % lands.length;
  const todayLands = Array.from({ length: nLand }, (_, i) => lands[(start + i) % lands.length]);
  const weights = todayLands.map((id) => expectedOf(id, date) || 1);
  const totalW = weights.reduce((a, b) => a + b, 0);
  let cursor = 0;
  const landLogs: LandLog[] = todayLands.map((siteId, li) => {
    const n = li === todayLands.length - 1 ? present.length - cursor : Math.round((present.length * weights[li]) / totalW);
    const crew = present.slice(cursor, cursor + n).map((w) => ({ worker: w.name, hours: halfLeave.has(w.name) ? 4 : 8 }));
    cursor += n;
    const ls = seed + siteId;
    const items = [...new Set([WORK_POOL[hash(ls + 'w0') % 3], pick(WORK_POOL, ls + 'w1')])];
    const vlist = vehiclesOf(vendor).filter((v) => !v.name.startsWith('怪手'));
    return {
      siteId,
      crew,
      planted: rnd(ls + 'p') < 0.45 ? plantRows(ls + 'pl', 1 + (hash(ls + 'pn') % 3), false) : [],
      replanted: rnd(ls + 'r') < 0.18 ? plantRows(ls + 'rp', 1 + (hash(ls + 'rn') % 2), true) : [],
      works: items.map((item, k) => ({
        item,
        rows: [{ vehicle: item.includes('澆水') || k === 0 ? vlist[0]?.name ?? '' : '', units: 1, trips: 1 + (hash(ls + item) % 3), qty: 20 + (hash(ls + item + 'q') % 10) * 10, note: pick(['A 區', 'A、B 區', 'C 區', '全區'], ls + item + 'n') }],
      })),
      machines: rnd(ls + 'm') < 0.4 ? [{ name: pick(MACHINES.slice(0, 3), ls + 'mn'), units: 1, trips: 2 + (hash(ls + 'mt') % 10), note: pick(['整地', '載運苗木', '清運廢土'], ls + 'mo') }] : [],
      note: '',
    };
  });
  const tLands = todayLands.slice(0, 2);
  const c: Closeout = {
    id: `CO-${date.replace(/-/g, '')}-${VENDORS.indexOf(vendor) + 1}`,
    date,
    vendor,
    status,
    leaves,
    lands: landLogs,
    tomorrow: {
      lands: tLands,
      items: [...new Set(landLogs.flatMap(workItemsOf))].slice(0, 3),
      crew: present.slice(0, 6).map((w, i) => ({ worker: w.name, hours: i % 4 === 3 ? 4 : 8 })),
      leaves: leaves.slice(0, 2),
    },
    history: [],
  };
  const submitBy = vendor === VENDORS[0] ? '李志偉（綠野景觀）' : `${roster.find((w) => w.type === '技術工')?.name}（${vendorShort(vendor).slice(0, 4)}）`;
  if (status !== '草稿') c.history.push({ label: '送出收工', time: `${ymd(date)} 18:${String(hash(seed + 't') % 50 + 5).padStart(2, '0')}`, by: submitBy });
  if (status === '已完成') c.history.push({ label: '審核通過', time: `${ymd(addDays(date, 1))} 10:${String(hash(seed + 'a') % 50 + 5).padStart(2, '0')}`, by: '林益凡（管理員）' });
  if (status === '待重審') {
    c.history.push({ label: '退回修正', time: `${ymd(addDays(date, 1))} 09:12`, by: '林益凡（管理員）', note: '需修正 1 項' });
    c.history.push({ label: '重新送出', time: `${ymd(addDays(date, 1))} 16:40`, by: submitBy });
  }
  if (status === '草稿') c.step = 1;
  return c;
}

/** Figma「每日收工｜退回後修正」：12/22 北苑公園 */
function figmaFixCase(c: Closeout): Closeout {
  const lands = vendorLands(c.vendor);
  const L = (siteId: string, crew: [string, number][], rest: Partial<LandLog> = {}): LandLog => ({ ...emptyLand(siteId), crew: crew.map(([worker, hours]) => ({ worker, hours })), ...rest });
  const pl = (cat: PlantCat, species: string, spec: string, qty: number, note: string, reason?: string): PlantRow => ({ cat, species, spec, qty, note, ...(reason ? { reason } : {}) });
  const land0 = L(
    lands[0],
    [
      ['游國俊', 8], ['陳建宏', 8], ['黃家豪', 8], ['劉俊傑', 8], ['蔡明哲', 8], ['王小明', 8],
      ['吳佳穎', 8], ['周怡君', 4],
      ['許志強', 8], ['張文彬', 8],
    ],
    {
      planted: [pl('喬木', '台灣櫸', '米徑 8–10 cm', 60, 'A 區'), pl('灌木', '月橘', 'H 60 cm', 40, 'B 區綠籬'), pl('地被', '馬纓丹', '3 寸盆', 20, '')],
      replanted: [pl('喬木', '台灣櫸', '米徑 8–10 cm', 2, 'C 區', '颱風倒伏'), pl('灌木', '月橘', 'H 60 cm', 5, 'B 區綠籬', '枯死')],
      works: [
        { item: '澆水養護', rows: [{ vehicle: '大水車', units: 1, trips: 3, qty: 120, note: 'A、B 區' }, { vehicle: '小水車', units: 1, trips: 2, qty: 60, note: 'C 區' }] },
        { item: '圍籬搭設', rows: [{ vehicle: '大貨車', units: 1, trips: 1, qty: 40, note: '北側入口' }] },
      ],
      machines: [{ name: '怪手 45T', units: 1, trips: 15, note: '整地' }, { name: '大貨車', units: 2, trips: 6, note: '載運苗木' }],
    },
  );
  const land1 = L(lands[1], [['鄭文雄', 8], ['謝承翰', 8], ['洪志豪', 8], ['郭俊宏', 8], ['曾冠宇', 8], ['林志明', 8], ['江政達', 8], ['徐國華', 8]], {
    works: [
      { item: '除草', rows: [{ vehicle: '', units: null, trips: null, qty: null, note: '沿線' }] },
      { item: '修剪', rows: [{ vehicle: '', units: null, trips: null, qty: 36, note: '行道樹' }] },
    ],
  });
  const land2 = L(lands[2], [['邱建志', 8], ['廖家銘', 8], ['賴志明', 8], ['周建良', 8], ['楊日陽', 8], ['何俊賢', 8]], {
    planted: [pl('地被', '蔓花生', '3 寸盆', 20, ''), pl('喬木', '樟樹', '米徑 6–8 cm', 20, '東側')],
    works: [
      { item: '澆水養護', rows: [{ vehicle: '大水車', units: 1, trips: 2, qty: 40, note: '新植區' }] },
      { item: '物料搬運', rows: [{ vehicle: '大貨車', units: 1, trips: 1, qty: null, note: '資材' }] },
    ],
  });
  return {
    ...c,
    leaves: [
      { worker: '李大華', kind: '病假', hours: 8 },
      { worker: '葉宗翰', kind: '事假', hours: 8 },
      { worker: '王小明', kind: '特休', hours: 8 },
      { worker: '陳雅婷', kind: '事假', hours: 8 },
      { worker: '許雅雯', kind: '病假', hours: 8 },
      { worker: '呂宗憲', kind: '公假', hours: 8 },
    ],
    lands: [land0, land1, land2],
    tomorrow: {
      lands: [lands[0], lands[2]],
      items: ['澆水養護', '圍籬搭設', '物料搬運'],
      crew: [['游國俊', 8], ['李大華', 8], ['陳建宏', 4], ['黃家豪', 8], ['吳佳穎', 8], ['林志明', 4], ['張文彬', 8], ['許志強', 8]].map(([worker, hours]) => ({ worker: worker as string, hours: hours as number })),
      leaves: [{ worker: '王小明', kind: '特休', hours: 8 }, { worker: '周怡君', kind: '事假', hours: 4 }],
    },
    issues: [
      { key: `crew:${lands[0]}:5`, label: `${landName(lands[0])}｜出勤人員｜王小明`, siteId: lands[0], section: 'crew', index: 5, text: '登記出勤 8 小時，但請假名單也有王小明（特休 8 小時），請確認', before: '王小明 8 小時' },
      { key: `planted:${lands[0]}:0`, label: `${landName(lands[0])}｜植栽新植｜喬木（台灣櫸）`, siteId: lands[0], section: 'planted', index: 0, text: '台灣櫸 60 株與種植紀錄 48 株不符，請確認', before: '60 株' },
    ],
    history: [
      { label: '送出收工', time: '2026/12/22 18:05', by: '李志偉（綠野景觀）' },
      { label: '退回修正', time: '2026/12/23 09:20', by: '王小明（管理員）', note: '需修正 2 項' },
    ],
  };
}

/** 待重審範例：退回 1 項出勤人員、1 項機具後，廠商已修正 */
function rereviewCase(c: Closeout): Closeout {
  const land = c.lands[0];
  if (!land) return c;
  const w = land.crew[0];
  const lands = [...c.lands];
  lands[0] = { ...land, machines: land.machines.length ? land.machines : [{ name: '怪手 45T', units: 1, trips: 6, note: '整地' }] };
  return {
    ...c,
    lands,
    issues: [
      { key: `crew:${land.siteId}:0`, label: `${landName(land.siteId)}｜出勤人員｜${w?.worker ?? ''}`, siteId: land.siteId, section: 'crew', index: 0, text: '出勤時數與打卡紀錄不符，請確認', before: `${w?.worker} 10 小時`, reply: '誤植為 10 小時，已更正為 8 小時' },
      { key: `machine:${land.siteId}:0`, label: `${landName(land.siteId)}｜機具管理｜${lands[0].machines[0].name}`, siteId: land.siteId, section: 'machine', index: 0, text: '趟數偏高，請補充說明', before: `${lands[0].machines[0].name} 1 台・12 趟`, reply: '重複登記，實際為 6 趟，已更正' },
    ],
    history: [
      { label: '送出收工', time: `${ymd(c.date)} 18:10`, by: '李志偉（綠野景觀）' },
      { label: '退回修正', time: `${ymd(addDays(c.date, 1))} 09:12`, by: '林益凡（管理員）', note: '需修正 2 項' },
      { label: '修正後重新送出', time: `${ymd(addDays(c.date, 1))} 16:40`, by: '李志偉（綠野景觀）', note: '已修正 2 項' },
    ],
  };
}

function seedCloseouts(): Closeout[] {
  const out: Closeout[] = [];
  for (const vendor of VENDORS) {
    for (let d = '2026-12-01'; d <= TODAY; d = addDays(d, 1)) {
      if (isSunday(d)) continue;
      const status = SEED_STATUS[vendor]?.[d] ?? '已完成';
      if (status === '未填寫') {
        out.push({ ...emptyCloseout(vendor, d), id: `CO-${d.replace(/-/g, '')}-${VENDORS.indexOf(vendor) + 1}`, status, step: undefined });
        continue;
      }
      let c = genCloseout(vendor, d, status);
      if (vendor === VENDORS[0] && d === '2026-12-22') c = figmaFixCase(c);
      if (vendor === VENDORS[0] && status === '待重審') c = rereviewCase(c);
      if (vendor === VENDORS[0] && d === '2026-12-23') {
        /* 今天的草稿：只填到請假人員 */
        c = { ...c, lands: c.lands.slice(0, 1).map((l) => ({ ...l, planted: [], replanted: [] })), tomorrow: { lands: [], items: [], crew: [], leaves: [] } };
      }
      out.push(c);
    }
  }
  return out;
}

let closeouts: Closeout[] = seedCloseouts();
const coSubs = new Set<() => void>();
const emitCo = () => coSubs.forEach((f) => f());
export const closeoutStore = {
  get: () => closeouts,
  find: (id: string) => closeouts.find((c) => c.id === id),
  upsert: (c: Closeout) => {
    closeouts = closeouts.some((x) => x.id === c.id) ? closeouts.map((x) => (x.id === c.id ? c : x)) : [c, ...closeouts];
    emitCo();
  },
  remove: (id: string) => {
    closeouts = closeouts.filter((c) => c.id !== id);
    emitCo();
  },
  subscribe: (f: () => void) => {
    coSubs.add(f);
    return () => coSubs.delete(f);
  },
};
export const useCloseouts = () => useSyncExternalStore(closeoutStore.subscribe, closeoutStore.get);
/** 列表、報表、個人出勤只計入已送出的紀錄 */
export const isSubmitted = (c: Closeout) => c.status !== '草稿' && c.status !== '未填寫';

/* ======================================================================
 * 種植紀錄（新植、補植）：12 月取自收工紀錄，之前的年份以規則產生
 * ==================================================================== */
export interface PlantLog {
  date: string;
  vendor: string;
  siteId: string;
  kind: '新植' | '補植';
  cat: PlantCat;
  species: string;
  spec: string;
  qty: number;
  reason?: string;
}
let historyCache: PlantLog[] | null = null;
function plantHistory(): PlantLog[] {
  if (historyCache) return historyCache;
  const out: PlantLog[] = [];
  const lands = landStore.get().filter((l) => l.vendor && LANDS.some((x) => x.id === l.id));
  for (let d = '2024-01-02'; d < '2026-12-01'; d = addDays(d, 1)) {
    if (isSunday(d)) continue;
    for (const l of lands) {
      const s = l.id + d;
      if (rnd(s + 'p') < 0.08) plantRows(s, 1 + (hash(s + 'n') % 2), false).forEach((r) => out.push({ date: d, vendor: l.vendor, siteId: l.id, kind: '新植', cat: r.cat as PlantCat, species: r.species, spec: r.spec, qty: r.qty ?? 0 }));
      if (rnd(s + 'r') < 0.03) plantRows(s + 'r', 1, true).forEach((r) => out.push({ date: d, vendor: l.vendor, siteId: l.id, kind: '補植', cat: r.cat as PlantCat, species: r.species, spec: r.spec, qty: r.qty ?? 0, reason: r.reason }));
    }
  }
  historyCache = out;
  return out;
}
export function plantLogs(start: string, end: string): PlantLog[] {
  const fromCo = closeouts.filter(isSubmitted).flatMap((c) =>
    c.lands.flatMap((l) => [
      ...l.planted.filter((r) => r.cat && r.qty).map((r) => ({ date: c.date, vendor: c.vendor, siteId: l.siteId, kind: '新植' as const, cat: r.cat as PlantCat, species: r.species, spec: r.spec, qty: r.qty ?? 0 })),
      ...l.replanted.filter((r) => r.cat && r.qty).map((r) => ({ date: c.date, vendor: c.vendor, siteId: l.siteId, kind: '補植' as const, cat: r.cat as PlantCat, species: r.species, spec: r.spec, qty: r.qty ?? 0, reason: r.reason })),
    ]),
  );
  return [...plantHistory(), ...fromCo].filter((p) => p.date >= start && p.date <= end).sort((a, b) => a.date.localeCompare(b.date));
}

/* ======================================================================
 * 車輛出勤
 * ==================================================================== */
export interface TripRow {
  plate: string;
  start: number | null;
  end: number | null;
}
export interface VehicleTrip {
  id: string;
  date: string;
  vendor: string;
  siteId: string;
  rows: TripRow[];
}
export const tripKm = (r: TripRow) => (r.start != null && r.end != null ? Math.max(0, r.end - r.start) : 0);
export const tripTotal = (t: VehicleTrip) => t.rows.reduce((s, r) => s + tripKm(r), 0);

const KM_BASE: Record<string, number> = { 大水車: 36, 小水車: 18, 大貨車: 44, 小貨車: 26, '怪手 45T': 6 };
const ODO_START: Record<string, number> = { 'ABC-1234': 2140, 'ABD-5678': 3420, 'KLA-3021': 1210, 'KEA-8890': 46480, 'BBC-2201': 18800, 'BBD-3310': 9020, 'CCA-1188': 30110, 'CCB-2046': 52240 };

function seedTrips(): VehicleTrip[] {
  const out: VehicleTrip[] = [];
  const odo: Record<string, number> = { ...ODO_START };
  for (let d = '2026-01-02'; d <= addDays(TODAY, -1); d = addDays(d, 1)) {
    if (isSunday(d)) continue;
    for (const vendor of VENDORS) {
      const vs = vehiclesOf(vendor);
      const co = closeouts.find((c) => c.vendor === vendor && c.date === d && c.lands.length);
      const lands = co ? co.lands.map((l) => l.siteId) : (() => {
        const all = vendorLands(vendor);
        const n = 1 + (hash(vendor + d + 'vn') % 2);
        const st = hash(vendor + d + 'vs') % all.length;
        return Array.from({ length: Math.min(n, all.length) }, (_, i) => all[(st + i) % all.length]);
      })();
      if (rnd(vendor + d + 'skip') < 0.12) continue;
      const used = new Set<string>();
      lands.forEach((siteId, li) => {
        const rows: TripRow[] = [];
        vs.forEach((v, vi) => {
          if (used.has(v.plate)) return;
          const chance = v.name.startsWith('怪手') ? 0.15 : vi === 0 ? 0.8 : 0.45;
          if (rnd(vendor + d + v.plate + li) > chance) return;
          used.add(v.plate);
          const km = Math.max(2, Math.round((KM_BASE[v.name] ?? 20) * (0.75 + rnd(d + v.plate) * 0.5)));
          rows.push({ plate: v.plate, start: odo[v.plate], end: odo[v.plate] + km });
          odo[v.plate] += km + (hash(d + v.plate + 'x') % 3);
        });
        if (rows.length) out.push({ id: `VT-${d.replace(/-/g, '')}-${VENDORS.indexOf(vendor) + 1}${li}`, date: d, vendor, siteId, rows });
      });
    }
  }
  return out;
}
let trips: VehicleTrip[] = seedTrips();
const tripSubs = new Set<() => void>();
export const tripStore = {
  get: () => trips,
  upsert: (t: VehicleTrip) => {
    trips = trips.some((x) => x.id === t.id) ? trips.map((x) => (x.id === t.id ? t : x)) : [t, ...trips];
    tripSubs.forEach((f) => f());
  },
  remove: (id: string) => {
    trips = trips.filter((t) => t.id !== id);
    tripSubs.forEach((f) => f());
  },
  subscribe: (f: () => void) => {
    tripSubs.add(f);
    return () => tripSubs.delete(f);
  },
};
export const useTrips = () => useSyncExternalStore(tripStore.subscribe, tripStore.get);
/** 這台車最近一次的結束里程（新增時帶入起始里程） */
export const lastOdometer = (plate: string, beforeDate: string, excludeId?: string) =>
  trips
    .filter((t) => t.id !== excludeId && t.date <= beforeDate)
    .flatMap((t) => t.rows.filter((r) => r.plate === plate && r.end != null).map((r) => ({ date: t.date, end: r.end as number })))
    .sort((a, b) => b.date.localeCompare(a.date) || b.end - a.end)[0]?.end ?? null;
export const newTripId = (date: string) => `VT-${date.replace(/-/g, '')}-${Date.now().toString(36).slice(-4)}`;

/* ======================================================================
 * 個人出勤：由已送出的收工紀錄整理
 * ==================================================================== */
export interface PersonDay {
  date: string;
  worker: string;
  vendor: string;
  siteId: string | null;
  hours: number;
  leave: { kind: string; hours: number } | null;
}
export function personDays(vendor: string, worker: string, start: string, end: string): PersonDay[] {
  return closeouts
    .filter((c) => c.vendor === vendor && isSubmitted(c) && c.date >= start && c.date <= end)
    .map((c): PersonDay | null => {
      const land = c.lands.find((l) => l.crew.some((x) => x.worker === worker));
      const crew = land?.crew.find((x) => x.worker === worker);
      const lv = c.leaves.find((l) => l.worker === worker);
      if (!crew && !lv) return null;
      return { date: c.date, worker, vendor, siteId: land?.siteId ?? null, hours: crew?.hours ?? 0, leave: lv ? { kind: (lv.kind || '其他') as string, hours: lv.hours ?? 0 } : null };
    })
    .filter((x): x is PersonDay => !!x)
    .sort((a, b) => b.date.localeCompare(a.date));
}
export interface PersonSummary {
  days: number;
  hours: number;
  leave: Record<string, number>;
}
export function summarize(list: PersonDay[]): PersonSummary {
  const leave: Record<string, number> = { 公假: 0, 事假: 0, 病假: 0, 特休: 0, 其他: 0 };
  list.forEach((d) => d.leave && (leave[d.leave.kind] = (leave[d.leave.kind] ?? 0) + d.leave.hours));
  return { days: list.filter((d) => d.hours > 0).length, hours: list.reduce((s, d) => s + d.hours, 0), leave };
}
