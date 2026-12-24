import { useSyncExternalStore } from 'react';

/**
 * 土地資料（原型用，內容對應 Figma「土地總覽」三個分頁）
 * 以簡單的 store 保存在記憶體，新增／編輯／刪除會即時反映在三個分頁；重新整理後回到預設資料。
 */

export const PLANT_CATS = ['喬木', '灌木', '地被', '草本', '草皮'] as const;
export type PlantCat = (typeof PLANT_CATS)[number];

export interface Planting {
  planned: number;
  done: number;
  /** 單位面積（m²／棵） */
  unitArea: number;
}

export type ExecStatus = '已移交' | '執行中' | '待移交' | '延宕';
export const EXEC_STATUSES: ExecStatus[] = ['已移交', '執行中', '待移交', '延宕'];
export const EXEC_COLOR = { 已移交: 'success', 執行中: 'blue', 待移交: 'warning', 延宕: 'error' } as const;

export interface FlowStep {
  name: string;
  date: string; // yyyy-mm-dd
  owner?: string;
  note?: string;
}

export interface Land {
  id: string;
  city: string;
  district: string;
  name: string;
  mainType: string;
  subType: string;
  plannedArea: number;
  plantedArea: number;
  coastline: number | null;
  agency: string;
  vendor: string;
  officer: string;
  planting: Record<PlantCat, Planting>;
  status: ExecStatus;
  planned: { start: string; end: string };
  actual: { start: string; end: string | null; zone: string }[];
  flow: FlowStep[];
}

export const CITIES: Record<string, string[]> = {
  桃園市: ['龍潭區', '大溪區', '中壢區', '桃園區'],
  新竹市: ['香山區', '北區', '東區'],
  台中市: ['豐原區', '南屯區', '西屯區'],
  台南市: ['山上區', '仁德區', '安南區'],
};
export const MAIN_TYPES = ['都市林', '山坡林地', '海岸林', '其他'];
export const SUB_TYPES = ['埤塘圳溝', '海岸林', '都市林', '其他'];
export const AGENCIES = ['桃園市政府工務局', '新竹市政府工務處', '台中市政府建設局', '台南市政府工務局', '產業發展署'];
export const VENDORS = ['綠野景觀工程有限公司', '青松園藝有限公司', '南方造園有限公司'];
export const OFFICERS = ['陳怡君', '王小明', '吳建宏', '陳美玲'];
export const FLOW_NAMES = ['土地現勘', '發文', '回文', '實際執行', '移交日期'];

const P = (planned: number, done: number, unitArea: number): Planting => ({ planned, done, unitArea });
const planting = (t: [number, number], s: [number, number] = [0, 0], turf: [number, number] = [0, 0]): Record<PlantCat, Planting> => ({
  喬木: P(t[0], t[1], 25),
  灌木: P(s[0], s[1], 1.5),
  地被: P(0, 0, 0.25),
  草本: P(0, 0, 0.2),
  草皮: P(turf[0], turf[1], 1),
});

const flowOf = (survey: string, send: string, reply: string, handover: string | null, officer: string, agency: string): FlowStep[] =>
  [
    { name: '土地現勘', date: survey, owner: officer, note: '會同廠商完成土地現勘' },
    { name: '發文', date: send, owner: officer, note: '函請公單位同意進場施作' },
    { name: '回文', date: reply, owner: officer, note: '公單位同意辦理種植工程' },
    ...(handover ? [{ name: '移交日期', date: handover, owner: officer, note: `完成移交予${agency}` }] : []),
  ] as FlowStep[];

const INITIAL: Land[] = [
  {
    id: 'TY-LT-001', city: '桃園市', district: '龍潭區', name: '北苑公園', mainType: '都市林', subType: '埤塘圳溝', plannedArea: 21500, plantedArea: 12550,
    coastline: null, agency: '桃園市政府工務局', vendor: '綠野景觀工程有限公司', officer: '陳怡君', planting: planting([398, 398], [0, 0], [3000, 2600]),
    status: '已移交', planned: { start: '2021-09-01', end: '2021-11-30' },
    actual: [{ start: '2021-09-06', end: '2021-10-15', zone: 'A、B區' }, { start: '2021-10-18', end: '2021-11-25', zone: 'C、D區' }],
    flow: flowOf('2021-08-12', '2021-08-20', '2021-08-30', '2021-12-10', '陳怡君', '桃園市政府工務局'),
  },
  {
    id: 'TY-DX-001', city: '桃園市', district: '大溪區', name: '榮總北側綠帶', mainType: '都市林', subType: '其他', plannedArea: 3200, plantedArea: 3200,
    coastline: null, agency: '桃園市政府工務局', vendor: '綠野景觀工程有限公司', officer: '陳怡君', planting: planting([21, 21]),
    status: '已移交', planned: { start: '2021-08-01', end: '2021-09-30' }, actual: [{ start: '2021-08-03', end: '2021-09-20', zone: '全區' }],
    flow: flowOf('2021-07-12', '2021-07-16', '2021-07-26', '2021-10-05', '陳怡君', '桃園市政府工務局'),
  },
  {
    id: 'HC-XS-001', city: '新竹市', district: '香山區', name: '青青草原第一期', mainType: '山坡林地', subType: '海岸林', plannedArea: 18600, plantedArea: 8380,
    coastline: 420, agency: '新竹市政府工務處', vendor: '青松園藝有限公司', officer: '王小明', planting: planting([182, 82], [60, 0]),
    status: '延宕', planned: { start: '2021-01-15', end: '2021-03-31' }, actual: [{ start: '2021-02-01', end: null, zone: 'A區' }],
    flow: flowOf('2020-12-10', '2020-12-18', '2021-01-05', null, '王小明', '新竹市政府工務處'),
  },
  {
    id: 'HC-N-001', city: '新竹市', district: '北區', name: '樹林頭公園', mainType: '都市林', subType: '其他', plannedArea: 2800, plantedArea: 2800,
    coastline: null, agency: '新竹市政府工務處', vendor: '青松園藝有限公司', officer: '王小明', planting: planting([32, 32]),
    status: '已移交', planned: { start: '2021-07-01', end: '2021-08-31' }, actual: [{ start: '2021-07-05', end: '2021-08-27', zone: '全區' }],
    flow: flowOf('2021-06-08', '2021-06-15', '2021-06-25', '2021-09-10', '王小明', '新竹市政府工務處'),
  },
  {
    id: 'TC-FY-001', city: '台中市', district: '豐原區', name: '豐原第6公墓', mainType: '山坡林地', subType: '都市林', plannedArea: 26400, plantedArea: 26400,
    coastline: null, agency: '台中市政府建設局', vendor: '綠野景觀工程有限公司', officer: '吳建宏', planting: planting([300, 300], [148, 148]),
    status: '待移交', planned: { start: '2021-03-01', end: '2021-06-30' }, actual: [{ start: '2021-03-08', end: '2021-06-28', zone: '全區' }],
    flow: flowOf('2021-02-02', '2021-02-09', '2021-02-22', null, '吳建宏', '台中市政府建設局'),
  },
  {
    id: 'TC-NT-001', city: '台中市', district: '南屯區', name: '望高寮夜景公園', mainType: '山坡林地', subType: '都市林', plannedArea: 4100, plantedArea: 4100,
    coastline: null, agency: '台中市政府建設局', vendor: '青松園藝有限公司', officer: '吳建宏', planting: planting([19, 19], [17, 17]),
    status: '已移交', planned: { start: '2021-04-01', end: '2021-06-15' }, actual: [{ start: '2021-04-06', end: '2021-06-10', zone: '全區' }],
    flow: flowOf('2021-03-05', '2021-03-12', '2021-03-22', '2021-06-25', '吳建宏', '台中市政府建設局'),
  },
  {
    id: 'TN-SS-001', city: '台南市', district: '山上區', name: '山上花園水道博物館', mainType: '其他', subType: '埤塘圳溝', plannedArea: 12300, plantedArea: 12300,
    coastline: null, agency: '台南市政府工務局', vendor: '南方造園有限公司', officer: '陳美玲', planting: planting([148, 148]),
    status: '執行中', planned: { start: '2021-01-04', end: '2021-03-31' }, actual: [{ start: '2021-01-11', end: null, zone: 'A區' }],
    flow: flowOf('2020-12-01', '2020-12-08', '2020-12-21', null, '陳美玲', '台南市政府工務局'),
  },
  {
    id: 'TN-RD-001', city: '台南市', district: '仁德區', name: '上崙街', mainType: '其他', subType: '都市林', plannedArea: 1500, plantedArea: 1500,
    coastline: null, agency: '台南市政府工務局', vendor: '南方造園有限公司', officer: '陳美玲', planting: planting([14, 14]),
    status: '已移交', planned: { start: '2021-05-03', end: '2021-06-30' }, actual: [{ start: '2021-05-10', end: '2021-06-22', zone: '全區' }],
    flow: flowOf('2021-04-06', '2021-04-13', '2021-04-23', '2021-07-08', '陳美玲', '台南市政府工務局'),
  },
];

/* ---------- 簡易 store ---------- */
let lands: Land[] = INITIAL;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export const landStore = {
  subscribe(l: () => void) {
    listeners.add(l);
    return () => listeners.delete(l);
  },
  get: () => lands,
  upsert(land: Land) {
    lands = lands.some((x) => x.id === land.id) ? lands.map((x) => (x.id === land.id ? land : x)) : [...lands, land];
    emit();
  },
  remove(id: string) {
    lands = lands.filter((x) => x.id !== id);
    emit();
  },
};

export const useLands = () => useSyncExternalStore(landStore.subscribe, landStore.get);

/* ---------- 工具 ---------- */
export const fmt = (n: number | null | undefined) => (n == null ? '—' : n.toLocaleString('en-US'));
export const ymd = (iso: string | null | undefined, sep = '/') => (iso ? iso.replaceAll('-', sep) : '—');
export const pct = (done: number, planned: number) => (planned > 0 ? `${Math.round((done / planned) * 100)}%` : '—');

/** 新土地的預設編號：縣市代碼-行政區代碼-流水號 */
export function nextLandId(city: string, district: string) {
  const cityCode: Record<string, string> = { 桃園市: 'TY', 新竹市: 'HC', 台中市: 'TC', 台南市: 'TN' };
  const distCode: Record<string, string> = { 龍潭區: 'LT', 大溪區: 'DX', 中壢區: 'ZL', 桃園區: 'TY', 香山區: 'XS', 北區: 'N', 東區: 'E', 豐原區: 'FY', 南屯區: 'NT', 西屯區: 'XT', 山上區: 'SS', 仁德區: 'RD', 安南區: 'AN' };
  const prefix = `${cityCode[city] ?? 'XX'}-${distCode[district] ?? 'XX'}-`;
  const n = lands.filter((l) => l.id.startsWith(prefix)).length + 1;
  return prefix + String(n).padStart(3, '0');
}

export function emptyLand(): Land {
  return {
    id: '', city: '', district: '', name: '', mainType: '', subType: '', plannedArea: 0, plantedArea: 0, coastline: null,
    agency: '', vendor: '', officer: '', planting: planting([0, 0]), status: '待移交',
    planned: { start: '', end: '' }, actual: [], flow: [],
  };
}

/** 匯出 CSV（含 BOM，Excel 開啟不會亂碼） */
export function downloadCsv(filename: string, headers: string[], rows: (string | number)[][]) {
  const esc = (v: string | number) => `"${String(v).replaceAll('"', '""')}"`;
  const csv = '\ufeff' + [headers, ...rows].map((r) => r.map(esc).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
