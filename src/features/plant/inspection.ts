import { useSyncExternalStore } from 'react';
import { landStore } from '../land/data';
import { LANDS, landName, treeStore, vendorOf } from './data';
import { photo as P } from './inspPhotos';

/**
 * 巡檢報告（原型用）：日常巡檢、防颱巡檢、災損調查
 * - 每塊土地預設 8 份報告，涵蓋草稿、已送出（未審／待改善／待確認／已改善／無需改善）、退回。
 * - 審核（退回、指定改善、確認改善）在「審核管理」模組，這裡只呈現結果並讓廠商修正、回報。
 */

export type InspType = 'daily' | 'typhoon' | 'disaster';
export const TYPE_LABEL: Record<InspType, string> = { daily: '日常巡檢', typhoon: '防颱巡檢', disaster: '災損調查' };
export const TYPE_STEPS: Record<InspType, string[]> = {
  daily: ['基本資訊', '調查項目', '影像記錄', '異常樹木'],
  typhoon: ['基本資訊', '調查項目', '影像記錄'],
  disaster: ['基本資訊', '基地概況', '調查項目', '影像記錄', '異常樹木'],
};

export type ReportStatus = '草稿' | '已送出' | '退回';
export type ImproveStatus = '待改善' | '待確認' | '已改善' | '無需改善';
export const REPORT_COLOR: Record<ReportStatus, 'inactive' | 'blue' | 'error'> = { 草稿: 'inactive', 已送出: 'blue', 退回: 'error' };
export const IMPROVE_COLOR: Record<ImproveStatus, 'warning' | 'blue' | 'success' | 'inactive'> = { 待改善: 'warning', 待確認: 'blue', 已改善: 'success', 無需改善: 'inactive' };

/* ---------- 選項 ---------- */
export const WEATHER = ['晴', '多雲', '陰', '雨', '大雨'];
export const INSPECTORS = ['李志偉', '張家豪', '林育如'];
export const OWNER_INSPECTORS = ['王雅婷', '王小明', '陳建志'];
export const DISASTER_TYPES = ['颱風', '豪雨', '地震', '其他'];
export const TREE_STATUS = ['需觀察', '疑似死亡', '已死亡', '待移除與補植'];
export const TREE_STATUS_COLOR: Record<string, 'warning' | 'error'> = { 需觀察: 'warning', 疑似死亡: 'warning', 已死亡: 'error', 待移除與補植: 'error' };
export const DAMAGE_TYPES = ['倒伏', '壓損', '覆沙', '其他'];

/** 日常巡檢：異常項目三層選單（類別 → 部位 → 症狀） */
export const ISSUE_TREE: Record<string, Record<string, string[]>> = {
  生長勢不良: { 樹冠: ['葉片稀疏', '葉片黃化', '異常落葉', '其他'], 主幹: ['傾斜', '樹皮剝落', '其他'], 枝條: ['枯枝', '斷裂', '其他'], 根部: ['裸露', '腐爛', '其他'] },
  病蟲害: { 蟲害: ['介殼蟲', '天牛', '蚜蟲', '其他'], 病害: ['葉斑病', '根腐病', '其他'] },
  支撐防護: { 支架: ['鬆脫', '損壞', '其他'], 綁帶: ['過緊', '斷裂', '其他'] },
  生長環境: { 土壤: ['積水', '覆沙', '硬化', '其他'], 周邊: ['雜草', '遮蔽', '其他'] },
};
/** 「樹冠：葉片稀疏」「樹冠：異常落葉」→「樹冠：葉片稀疏、異常落葉」 */
export function issueText(issues: string[]) {
  const m = new Map<string, string[]>();
  issues.forEach((s) => {
    const [part, sym] = s.split('：');
    m.set(part, [...(m.get(part) ?? []), sym ?? part]);
  });
  return [...m.entries()].map(([p, list]) => (list[0] === p ? p : `${p}：${list.join('、')}`)).join('；') || '—';
}

/* ---------- 調查項目 ---------- */
export interface CheckItem {
  key: string;
  label: string;
  desc?: string;
}
export const DAILY_CHECKS: CheckItem[] = [
  { key: 'growth', label: '生長勢' },
  { key: 'pest', label: '病蟲害' },
  { key: 'support', label: '支撐防護' },
  { key: 'env', label: '生長環境' },
];
export const DAILY_RESULTS = ['正常', '異常', '不適用'];
export const TYPHOON_GROUPS: { title: string; items: CheckItem[] }[] = [
  {
    title: '植栽固定',
    items: [
      { key: 'soil', label: '土球覆土', desc: '喬木、灌木土球皆埋入土壤，無裸露' },
      { key: 'prune', label: '樹冠修剪', desc: '樹冠過寬者已局部修剪' },
      { key: 'brace', label: '支撐加固', desc: '支架完整穩固，過高樹木加拉纜；會倒伏及人車動線旁喬木優先檢查' },
    ],
  },
  {
    title: '圍籬與設施',
    items: [
      { key: 'fence', label: '竹圍籬', desc: '柱竹直立牢固、地牛鬆緊適當、基礎無掏空' },
      { key: 'net', label: '防風黑網', desc: '功能正常，破損已修補' },
      { key: 'pot', label: '水寶盆', desc: '盆體與上蓋加強固定，無掏空傾斜' },
      { key: 'drip', label: '滴灌系統', desc: '水塔管路已固定，移動式噴灌已收存' },
    ],
  },
  {
    title: '物料與機具',
    items: [
      { key: 'tool', label: '工具設備', desc: '植樹工具、錄影設備已收存，應變器材已備妥' },
      { key: 'material', label: '物料暫置', desc: '苗木、水寶盆、支架、竹材、地牛、培養土已移至安全處' },
      { key: 'vehicle', label: '車輛機具', desc: '已停放於安全地點' },
    ],
  },
  {
    title: '人員與環境',
    items: [
      { key: 'plan', label: '應變準備', desc: '出勤表、吊車、緊急聯絡人與救援方案已備妥；風雨緩和後安排巡視' },
      { key: 'site', label: '基地環境', desc: '6S 完成，積水區已確認水深並標示' },
    ],
  },
];
export const TYPHOON_RESULTS = ['合格', '異常', '不適用'];
export const PHOTO_CATEGORIES: Record<InspType, string[]> = {
  daily: ['開花／結果', '生態現蹤', '其他項目'],
  typhoon: ['植栽固定', '圍籬與設施', '物料與機具', '人員與環境', '其他項目'],
  disaster: ['基地概況', '圍籬', '植栽', '水寶盆', '其他項目'],
};

/* ---------- 資料型別 ---------- */
export interface Check {
  result: string;
  note: string;
}
export interface PhotoItem {
  name?: string; // 其他項目的項目名稱
  desc: string;
  photos: string[]; // 影像網址；'' 代表示意影像
}
export interface AbnormalTree {
  treeId: string;
  status: string;
  issues: string[];
  photos: string[];
}
export interface DamageBlock {
  [k: string]: number | string | { start: string; end: string } | null;
}
export interface ImproveItem {
  key: string;
  source: '調查項目' | '異常樹木' | '基本資訊' | '影像記錄' | '損害調查';
  title: string;
  requirement: string;
  due: string;
  assigned: string;
  reply: string;
  photos: string[];
  /** 改善要求附圖（審核時引用的巡檢影像） */
  evidence?: string[];
  /** 退回改善的原因（管理員確認改善時填寫） */
  returnNote?: string;
  /** 廠商送出改善回報的時間 */
  repliedAt?: string;
}
export interface History {
  title: string;
  time: string;
  by: string;
  note?: string;
}

export interface Report {
  id: string;
  siteId: string;
  type: InspType;
  date: string;
  dateEnd: string;
  time: string;
  vendor: string;
  zones: string[];
  inspector: string;
  ownerInspector: string;
  note: string;
  weather: string;
  deadSeedlings: number | null;
  typhoonName: string;
  disasterType: string;
  disasterName: string;
  occurDate: string;
  checks: Record<string, Check>;
  /** 災損：基地概況、圍籬、植栽、水寶盆 */
  damage: Record<'site' | 'fence' | 'planting' | 'pot', DamageBlock>;
  photos: Record<string, PhotoItem[]>;
  abnormal: AbnormalTree[];
  status: ReportStatus;
  improve: { status: ImproveStatus; items: ImproveItem[] } | null;
  /** 退回修正：需修正的欄位（如 deadSeedlings、check:pest、tree:TY-LT-001-0067）與審核意見 */
  fixes: Record<string, string> | null;
  history: History[];
  signature: { image: string; time: string } | null;
  /** 退回時各需修正項目的原始內容（重審對照用） */
  fixBefore?: Record<string, string>;
  /** 廠商的修正說明 */
  fixReplies?: Record<string, string>;
  /** 需改善項目：需修正項目通過重審後才發給廠商 */
  pendingImprove?: ImproveItem[];
  /** 已確認改善（結案）的項目 */
  improveDone?: ImproveItem[];
}

/* ---------- 工具 ---------- */
const hash = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return Math.abs(h);
};
export const reportId = (siteId: string, date: string, seq?: number) => `IN-${siteId}-${date.replace(/-/g, '')}${seq ? `-${String(seq).padStart(2, '0')}` : ''}`;
export const photoCount = (r: Report) =>
  Object.values(r.photos).reduce((s, list) => s + list.reduce((a, p) => a + p.photos.length, 0), 0) + r.abnormal.reduce((s, t) => s + t.photos.length, 0);
export const abnormalChecks = (r: Report) => Object.values(r.checks).filter((c) => c.result === '異常').length;
export const nowText = () => {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}/${p(d.getMonth() + 1)}/${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
};
export const hhmm = () => {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};
/** 災損：植栽受損棵數由異常樹木的損害類型自動加總 */
export function plantingDamage(r: Report) {
  const c: Record<string, number> = { 倒伏: 0, 壓損: 0, 覆沙: 0, 其他: 0 };
  r.abnormal.forEach((t) => t.issues.forEach((i) => (c[i] = (c[i] ?? 0) + 1)));
  return c;
}
/** 災損：各類現況總量（原型模擬） */
export function siteTotals(siteId: string) {
  const land = landStore.get().find((l) => l.id === siteId);
  const trees = treeStore.get().filter((t) => t.siteId === siteId).length;
  return { area: land?.plannedArea ?? 1234, fence: 600 + (hash(siteId) % 900), planting: trees, pot: Math.max(60, trees * 3) };
}

export function emptyReport(siteId: string, type: InspType, date: string, seq: number): Report {
  const period = { start: date, end: date };
  return {
    id: reportId(siteId, date, seq),
    siteId,
    type,
    date,
    dateEnd: date,
    time: '',
    vendor: vendorOf(siteId),
    zones: LANDS.find((l) => l.id === siteId)?.zones ?? [],
    inspector: '李志偉',
    ownerInspector: '',
    note: '',
    weather: '',
    deadSeedlings: type === 'daily' ? 0 : null,
    typhoonName: '',
    disasterType: '',
    disasterName: '',
    occurDate: '',
    checks: {},
    damage: {
      site: { water: null, sand: null, other: null, otherNote: '', cause: '', period },
      fence: { fall: null, sand: null, other: null, otherNote: '', cause: '', period },
      planting: { cause: '', period },
      pot: { crush: null, sand: null, lost: null, other: null, otherNote: '', cause: '', period },
    },
    photos: Object.fromEntries(PHOTO_CATEGORIES[type].map((c) => [c, []])),
    abnormal: [],
    status: '草稿',
    improve: null,
    fixes: null,
    history: [],
    signature: null,
  };
}

/* ---------- 預設資料 ---------- */
function seedSite(siteId: string): Report[] {
  const trees = treeStore.get().filter((t) => t.siteId === siteId);
  const pickTrees = [...trees.filter((t) => t.health !== 'healthy'), ...trees].filter((t, i, a) => a.indexOf(t) === i);
  const T = (k: number) => pickTrees[k % Math.max(1, pickTrees.length)];
  const isBY = siteId === 'TY-LT-001';
  const ids = isBY ? ['TY-LT-001-0009', 'TY-LT-001-0017', 'TY-LT-001-0050', 'TY-LT-001-0067'] : [0, 1, 2, 3].map((k) => T(k)?.id).filter(Boolean) as string[];
  const zones = LANDS.find((l) => l.id === siteId)?.zones ?? ['A區'];
  const z = (k: number) => (zones[k % zones.length] ?? 'A區').replace('區', ' 區');
  const sp = (id: string) => trees.find((t) => t.id === id)?.species ?? '苦楝';

  const dailyBase = (date: string): Report => {
    const r = emptyReport(siteId, 'daily', date, 0);
    r.time = '09:00 – 11:30';
    r.weather = '晴';
    r.deadSeedlings = 0;
    r.checks = {
      growth: { result: '正常', note: '' },
      pest: { result: '異常', note: `${z(2)} 3 棵${sp(ids[1])}葉背有介殼蟲` },
      support: { result: '正常', note: '' },
      env: { result: '正常', note: '' },
    };
    r.photos = {
      '開花／結果': [
        { desc: `${z(0)}${sp(ids[0])}進入盛花期`, photos: [P('開花_苦楝盛花')] },
        { desc: `${z(2)}台灣欒樹開始結果`, photos: [P('結果_台灣欒樹')] },
      ],
      生態現蹤: [{ desc: `${z(1)}樹洞發現五色鳥築巢`, photos: [P('生態_五色鳥築巢')] }],
      其他項目: [{ name: '步道落葉', desc: '主步道落葉堆積，已安排清掃', photos: [P('其他_步道落葉')] }],
    };
    r.abnormal = [
      { treeId: ids[0], status: '需觀察', issues: ['主幹：傾斜'], photos: [P('異常_主幹傾斜')] },
      { treeId: ids[1], status: '需觀察', issues: ['蟲害：介殼蟲'], photos: [P('異常_介殼蟲')] },
      { treeId: ids[2], status: '需觀察', issues: ['蟲害：介殼蟲', '樹冠：葉片稀疏'], photos: [P('異常_介殼蟲'), P('異常_葉片稀疏')] },
      { treeId: ids[3], status: '已死亡', issues: ['樹冠：葉片稀疏', '樹冠：異常落葉'], photos: [P('異常_疑似死亡')] },
    ].filter((t) => t.treeId);
    r.status = '已送出';
    r.signature = { image: '', time: `${date.replace(/-/g, '/')} 11:42` };
    r.history = [{ title: '送出報告', time: `${date.replace(/-/g, '/')} 11:42`, by: '李志偉（綠野景觀）' }];
    return r;
  };

  const out: Report[] = [];

  // 12/16 草稿（填到調查項目）
  const draft = dailyBase('2026-12-16');
  Object.assign(draft, { status: '草稿', abnormal: [], signature: null, history: [], time: '' });
  draft.photos = { '開花／結果': [], 生態現蹤: [], 其他項目: [] };
  out.push(draft);

  // 12/15 已送出、待審核
  out.push(dailyBase('2026-12-15'));

  // 12/08 已送出、待改善 3
  const imp = dailyBase('2026-12-08');
  const impItems: ImproveItem[] = [
      { key: 'check:pest', source: '調查項目' as const, title: '病蟲害', requirement: `異常：${z(2)}苦楝發現介殼蟲`, due: '2026-12-31', assigned: '2026-12-17', reply: '已於 12/23 噴灑藥劑防治，介殼蟲數量明顯減少', photos: [P('改善_噴藥防治')], evidence: [P('異常_介殼蟲')] },
      { key: `tree:${ids[1]}`, source: '異常樹木' as const, title: ids[1], requirement: '蟲害：介殼蟲', due: '2026-12-31', assigned: '2026-12-17', reply: '完成防治，持續觀察中', photos: [P('改善_噴藥防治')], evidence: [P('異常_介殼蟲')] },
      { key: `tree:${ids[3]}`, source: '異常樹木' as const, title: ids[3], requirement: '樹冠：葉片稀疏、異常落葉（疑似死亡）', due: '2026-12-31', assigned: '2026-12-17', reply: '', photos: [], evidence: [P('異常_疑似死亡')] },
  ].filter((x) => x.title);
  imp.improve = { status: '待改善', items: impItems };
  imp.history = [
    { title: '送出報告', time: '2026/12/08 11:42', by: '李志偉（綠野景觀）' },
    { title: '退回報告', time: '2026/12/09 09:10', by: '王小明', note: '影像記錄缺少開花照片' },
    { title: '重新送出', time: '2026/12/09 14:05', by: '李志偉（綠野景觀）' },
    { title: `通過並指定改善 ${impItems.length} 項`, time: '2026/12/17 09:30', by: '王小明' },
  ];
  out.push(imp);

  // 12/01 退回修正（需修正 2 項）
  const ret = dailyBase('2026-12-01');
  ret.status = '退回';
  ret.abnormal = ret.abnormal.map((t, k) => (k === 3 ? { ...t, photos: [] } : t));
  ret.fixes = { deadSeedlings: '異常樹木有 1 棵死亡，請確認數量。' };
  if (ids[3]) ret.fixes[`tree:${ids[3]}`] = '需附圖：請補上樹冠近照以確認狀態。';
  ret.history = [
    { title: '送出報告', time: '2026/12/01 15:20', by: '李志偉（綠野景觀）' },
    { title: '退回修正', time: '2026/12/02 09:10', by: '王小明', note: `需修正 ${Object.keys(ret.fixes).length} 項` },
  ];
  out.push(ret);

  // 11/24 災損調查、待確認 2
  const dm = emptyReport(siteId, 'disaster', '2026-11-24', 0);
  Object.assign(dm, {
    time: '13:30 – 15:20',
    disasterType: '颱風',
    disasterName: '康芮颱風',
    occurDate: '2026-11-22',
    status: '已送出' as ReportStatus,
    signature: { image: '', time: '2026/11/24 15:20' },
  });
  const per = { start: '2026-11-25', end: '2026-12-15' };
  dm.damage = {
    site: { water: 15, sand: 37, other: null, otherNote: '', cause: '颱風豪雨導致低窪處積水，東側沿岸覆沙', period: per },
    fence: { fall: 120, sand: 30, other: null, otherNote: '', cause: `強風吹倒 ${z(1)}竹圍籬`, period: per },
    planting: { cause: `強風導致 ${z(2)}苗木倒伏、斷枝壓損`, period: per },
    pot: { crush: 24, sand: 60, lost: 8, other: null, otherNote: '', cause: '強風吹移、沙土掩埋', period: per },
  };
  dm.photos = {
    基地概況: [{ desc: '積水：低窪處積水約 15 m²', photos: [P('災損_積水')] }],
    圍籬: [{ desc: `倒伏：${z(1)}竹圍籬倒伏約 120 m`, photos: [P('災損_圍籬倒伏')] }],
    植栽: [],
    水寶盆: [{ desc: '覆沙：東側水寶盆遭沙土掩埋約 60 個', photos: [P('災損_水寶盆覆沙')] }],
    其他項目: [{ name: '排水溝', desc: `${z(0)}排水溝淤積，需清淤`, photos: [P('災損_排水溝淤積')] }],
  };
  dm.abnormal = [
    { treeId: ids[0], status: '需觀察', issues: ['倒伏'], photos: [P('災損_樹木倒伏')] },
    { treeId: ids[1], status: '需觀察', issues: ['壓損'], photos: [P('災損_樹木壓損')] },
    { treeId: ids[2], status: '需觀察', issues: ['倒伏'], photos: [P('災損_樹木倒伏')] },
    { treeId: ids[3], status: '疑似死亡', issues: ['覆沙'], photos: [P('災損_樹木覆沙')] },
  ].filter((t) => t.treeId);
  dm.improve = {
    status: '待確認',
    items: [
      { key: 'damage:fence', source: '調查項目' as const, title: '圍籬', requirement: `${z(1)}竹圍籬倒伏 120 m，請重新搭設`, due: '2026-12-15', assigned: '2026-11-25', reply: '已重新搭設 120 m 竹圍籬並加固地牛', photos: [P('改善_圍籬重建')], evidence: [P('災損_圍籬倒伏')] },
      { key: `tree:${ids[3]}`, source: '異常樹木' as const, title: ids[3], requirement: '覆沙（疑似死亡），請清除覆沙並評估補植', due: '2026-12-15', assigned: '2026-11-25', reply: '已清除覆沙，樹木新芽萌發，持續觀察', photos: [], evidence: [P('災損_樹木覆沙')] },
    ].filter((x) => x.title),
  };
  dm.history = [
    { title: '送出報告', time: '2026/11/24 15:20', by: '李志偉（綠野景觀）' },
    { title: '通過並指定改善 2 項', time: '2026/11/25 10:00', by: '王小明' },
    { title: '送出改善回報', time: '2026/12/10 16:30', by: '李志偉（綠野景觀）' },
  ];
  out.push(dm);

  // 11/17 已改善 1
  const done = dailyBase('2026-11-17');
  done.improve = {
    status: '已改善',
    items: [{ key: 'check:pest', source: '調查項目' as const, title: '病蟲害', requirement: '異常：苦楝介殼蟲', due: '2026-11-30', assigned: '2026-11-18', reply: '已完成藥劑防治', photos: [P('改善_噴藥防治')], evidence: [P('異常_介殼蟲')] }],
  };
  done.history = [
    { title: '送出報告', time: '2026/11/17 11:42', by: '李志偉（綠野景觀）' },
    { title: '通過並指定改善 1 項', time: '2026/11/18 09:00', by: '王小明' },
    { title: '送出改善回報', time: '2026/11/26 14:00', by: '李志偉（綠野景觀）' },
    { title: '確認改善', time: '2026/11/27 10:20', by: '王小明' },
  ];
  out.push(done);

  // 10/27 防颱巡檢、無需改善
  const ty = emptyReport(siteId, 'typhoon', '2026-10-27', 0);
  Object.assign(ty, { time: '09:00 – 11:30', typhoonName: '康芮', ownerInspector: '王小明', status: '已送出' as ReportStatus, signature: { image: '', time: '2026/10/27 11:40' } });
  TYPHOON_GROUPS.forEach((g) => g.items.forEach((it) => (ty.checks[it.key] = { result: '合格', note: '' })));
  ty.checks.brace = { result: '異常', note: `${z(2)} 2 株支架鬆脫，已重新綁紮` };
  ty.checks.net = { result: '異常', note: `${z(1)}黑網破損約 2 m` };
  ty.checks.drip = { result: '不適用', note: '本區無滴灌' };
  ty.photos = {
    植栽固定: [{ desc: `支撐加固：${z(2)} 2 株支架鬆脫，已重新綁紮`, photos: [P('防颱_支架綁紮')] }],
    圍籬與設施: [{ desc: `防風黑網：${z(1)}黑網破損約 2 m，待修補`, photos: [P('防颱_黑網破損')] }],
    物料與機具: [],
    人員與環境: [],
    其他項目: [{ name: '排水溝', desc: `${z(0)}排水溝落葉已清除，排水正常`, photos: [P('防颱_排水溝清除')] }],
  };
  ty.improve = { status: '無需改善', items: [] };
  ty.history = [
    { title: '送出報告', time: '2026/10/27 11:40', by: '李志偉（綠野景觀）' },
    { title: '審核通過（無需改善）', time: '2026/10/28 09:00', by: '王小明' },
  ];
  out.push(ty);

  // 10/20 已送出、無需改善
  const ok = dailyBase('2026-10-20');
  ok.checks.pest = { result: '正常', note: '' };
  ok.abnormal = ok.abnormal.slice(0, 1);
  ok.improve = { status: '無需改善', items: [] };
  ok.history.push({ title: '審核通過（無需改善）', time: '2026/10/21 09:00', by: '王小明' });
  out.push(ok);

  /* 北苑公園：審核管理範例（Figma） */
  if (isBY) {
    // 12/22 防颱巡檢：待審核
    const ty2 = structuredClone(ty);
    Object.assign(ty2, { id: reportId(siteId, '2026-12-22', 2), date: '2026-12-22', dateEnd: '2026-12-22', ownerInspector: '', improve: null, signature: { image: '', time: '2026/12/22 11:40' } });
    ty2.history = [{ title: '送出報告', time: '2026/12/22 11:40', by: '李志偉（綠野景觀）' }];
    out.push(ty2);
    // 12/22 災損調查：待審核
    const dm2 = structuredClone(dm);
    Object.assign(dm2, { id: reportId(siteId, '2026-12-22', 3), date: '2026-12-22', dateEnd: '2026-12-22', occurDate: '2026-12-20', improve: null, signature: { image: '', time: '2026/12/22 15:20' } });
    const per2 = { start: '2026-12-23', end: '2027-01-15' };
    Object.values(dm2.damage).forEach((b) => (b.period = per2));
    dm2.history = [{ title: '送出報告', time: '2026/12/22 15:20', by: '李志偉（綠野景觀）' }];
    out.push(dm2);
    // 12/10 日常巡檢：退回修正後重新送出（待重審）
    const rr = dailyBase('2026-12-10');
    rr.id = reportId(siteId, '2026-12-10', 1);
    rr.deadSeedlings = 1;
    rr.abnormal = rr.abnormal.map((t, k) => (k === 3 ? { ...t, photos: [P('異常_疑似死亡'), P('異常_葉片稀疏')] } : t));
    rr.fixes = { deadSeedlings: '填寫 0 棵，但異常樹木有 1 棵疑似死亡，請確認數量' };
    rr.fixBefore = { deadSeedlings: '0 棵' };
    rr.fixReplies = { deadSeedlings: `已更正為 1 棵（${ids[3]}）` };
    if (ids[3]) {
      rr.fixes[`tree:${ids[3]}`] = '疑似死亡，請補上樹冠近照以確認狀態';
      rr.fixBefore[`tree:${ids[3]}`] = '影像 1 張';
      rr.fixReplies[`tree:${ids[3]}`] = '已補拍樹冠近照，確認葉片全數枯黃';
    }
    rr.pendingImprove = [
      { key: 'check:pest', source: '調查項目', title: '病蟲害', requirement: `${z(2)}苦楝介殼蟲，請噴灑藥劑防治`, due: '2027-01-15', assigned: '', reply: '', photos: [], evidence: [P('異常_介殼蟲')] },
      ...(ids[1] ? [{ key: `tree:${ids[1]}`, source: '異常樹木' as const, title: ids[1], requirement: '葉背有介殼蟲，請噴灑藥劑防治並追蹤', due: '2027-01-15', assigned: '', reply: '', photos: [], evidence: [P('異常_介殼蟲')] }] : []),
    ];
    rr.history = [
      { title: '送出報告', time: '2026/12/10 15:20', by: '李志偉（綠野景觀）' },
      { title: '退回修正', time: '2026/12/11 09:10', by: '王小明', note: '需修正 2 項、需改善 2 項' },
      { title: '重新送出', time: '2026/12/11 14:30', by: '李志偉（綠野景觀）', note: '已修正 2 項' },
    ];
    out.push(rr);
  }

  return out;
}

let reports: Report[] = LANDS.flatMap((l) => seedSite(l.id));
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
export const reportStore = {
  subscribe(l: () => void) {
    listeners.add(l);
    return () => listeners.delete(l);
  },
  get: () => reports,
  upsert(r: Report) {
    reports = reports.some((x) => x.id === r.id) ? reports.map((x) => (x.id === r.id ? r : x)) : [r, ...reports];
    emit();
  },
  remove(id: string) {
    reports = reports.filter((x) => x.id !== id);
    emit();
  },
};
export const useReports = () => useSyncExternalStore(reportStore.subscribe, reportStore.get);

export function nextReportId(siteId: string, date: string) {
  let seq = 1;
  while (reports.some((r) => r.id === reportId(siteId, date, seq))) seq++;
  return reportId(siteId, date, seq);
}

export const reportTitle = (r: Report) => `${r.id} • ${landName(r.siteId)}${r.type === 'typhoon' && r.typhoonName ? ` • 颱風 ${r.typhoonName}` : ''} • ${r.date.replace(/-/g, '/')}`;
