import sitesRaw from './sites.json';
import treesRaw from './trees.json';

/**
 * 地圖資料（原型用）
 * - 場域與單株樹木點位：來自先前整理的 GeoJSON（樹木養護場域、樹木養護_單株樹木），
 *   北苑公園等點位依配置圖對位國土測繪中心正射影像換算，其他場域為範圍內模擬排列。
 * - 土地細節、土壤／環境檢測、生長勢、異常項目、設備位置為模擬數據。
 */

export type Health = 'healthy' | 'attention' | 'abnormal';
export const HEALTH_LABEL: Record<Health, string> = { healthy: '健康', attention: '需注意', abnormal: '異常' };

export interface Site {
  id: string;
  name: string;
  city: string;
  district: string;
  landTypeLabel: string;
  plantedCount: number;
  targetCount: number;
  plantedDate: string;
  zones: string[];
  lng: number;
  lat: number;
}

export interface Tree {
  id: string;
  siteId: string;
  zone: string;
  species: string;
  category: string;
  height: number;
  dbh: number;
  health: Health;
  lng: number;
  lat: number;
}

const H: Record<string, Health> = { h: 'healthy', a: 'attention', x: 'abnormal' };

export const SITES = sitesRaw as Site[];
export const TREES: Tree[] = (treesRaw as (string | number)[][]).map((r) => ({
  id: r[0] as string,
  siteId: r[1] as string,
  zone: r[2] as string,
  species: r[3] as string,
  category: r[4] as string,
  height: r[5] as number,
  dbh: r[6] as number,
  health: H[r[7] as string],
  lng: r[8] as number,
  lat: r[9] as number,
}));

export const treesOf = (siteId: string) => TREES.filter((t) => t.siteId === siteId);
export const siteById = (id: string | null | undefined) => SITES.find((s) => s.id === id) ?? null;

export function healthCount(trees: Tree[]) {
  const c = { healthy: 0, attention: 0, abnormal: 0 };
  trees.forEach((t) => c[t.health]++);
  return c;
}

/** 依株數排序的樹種統計 */
export function speciesCount(trees: Tree[]) {
  const m = new Map<string, number>();
  trees.forEach((t) => m.set(t.species, (m.get(t.species) ?? 0) + 1));
  return [...m.entries()].sort((a, b) => b[1] - a[1]);
}

/** 樹種顏色（對應 Figma 圖層設定的「依樹種」圖例） */
export const SPECIES_COLOR: Record<string, string> = {
  黃連木: '#00bed2',
  光臘樹: '#f0c800',
  苦楝: '#7832a0',
  台灣櫸: '#1e3cdc',
  茄苳: '#e100be',
  台灣海桐: '#783c14',
  烏桕: '#e61919',
  樟樹: '#28b43c',
  榔榆: '#96dcaa',
  楓香: '#f56e14',
  水黃皮: '#282828',
  杜英: '#5a005a',
  大葉山欖: '#fa8c8c',
  九芎: '#508214',
  大葉合歡: '#0d9488',
  木槿: '#f472b6',
};
export const speciesColor = (s: string) => SPECIES_COLOR[s] ?? '#99a1af';

/* ---------- 模擬數據 ---------- */

const hash = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return Math.abs(h);
};
const pick = <T,>(arr: T[], seed: string) => arr[hash(seed) % arr.length];

export interface SiteDetail {
  subType: string;
  area: number;
  agency: string;
  soil: { texture: string; hardness: string; ph: string; retention: string };
  env: { rain: string; temp: string; humidity: string; wind: string };
}

const SITE_DETAIL: Record<string, Partial<SiteDetail>> = {
  'TY-LT-001': { subType: '埤塘圳溝', area: 32328 },
  'TY-DX-001': { subType: '道路綠帶', area: 4120 },
  'HC-XS-001': { subType: '公園綠地', area: 18650 },
  'HC-N-001': { subType: '公園綠地', area: 6240 },
  'TC-FY-001': { subType: '公墓綠美化', area: 41200 },
  'TC-NT-001': { subType: '山坡地', area: 5380 },
  'TN-SS-001': { subType: '文化園區', area: 15600 },
  'TN-RD-001': { subType: '道路綠帶', area: 492 },
};

export function siteDetail(site: Site): SiteDetail {
  const d = SITE_DETAIL[site.id] ?? {};
  if (site.id === 'TY-LT-001') {
    // 與 Figma「點擊場域：土地資訊」一致
    return {
      subType: '埤塘圳溝',
      area: 32328,
      agency: '產業發展署',
      soil: { texture: '壤土、砂質壤土', hardness: '整體偏中度緊實', ph: '4.5～6.0', retention: '中等' },
      env: { rain: '12 mm/hr', temp: '24 °C', humidity: '68 %', wind: '5 m/s' },
    };
  }
  return {
    subType: d.subType ?? '公園綠地',
    area: d.area ?? 10000,
    agency: '產業發展署',
    soil: {
      texture: pick(['壤土、砂質壤土', '砂質壤土', '黏質壤土', '壤土'], site.id + 'tx'),
      hardness: pick(['整體偏中度緊實', '鬆軟適中', '局部緊實'], site.id + 'hd'),
      ph: pick(['4.5～6.0', '5.5～6.5', '6.0～7.0'], site.id + 'ph'),
      retention: pick(['中等', '良好', '偏低'], site.id + 'rt'),
    },
    env: {
      rain: `${hash(site.id + 'r') % 15} mm/hr`,
      temp: `${20 + (hash(site.id + 't') % 8)} °C`,
      humidity: `${60 + (hash(site.id + 'h') % 25)} %`,
      wind: `${2 + (hash(site.id + 'w') % 6)} m/s`,
    },
  };
}

const ABNORMAL_ITEMS = ['生長勢不良－樹冠和葉片稀疏', '支撐架未鬆綁', '病蟲害－介殼蟲', '主幹傾斜', '土壤水分不足', '枝條斷裂'];

export interface TreeDetail {
  source: string;
  plantedOn: string;
  carbon: number;
  heightCm: number;
  diameter: number;
  crown: number;
  issues: string[];
  inspectedOn: string;
}

/** 苗源（苗圃｜批號），植栽履歷與地圖共用 */
export const NURSERIES = ['大溪苗圃｜B21-07', '大溪苗圃｜B21-09', '大溪苗圃｜B21-11', '龍潭苗圃｜L21-03', '龍潭苗圃｜L21-05', '觀音苗圃｜G21-02'];
export const treeSource = (t: Pick<Tree, 'id'>) => pick(NURSERIES, t.id);
/** 種植日期 YYYY-MM-DD（依場域種植年月＋編號推算） */
export function treePlantedDate(t: Pick<Tree, 'id' | 'siteId'>) {
  const [y, m] = (siteById(t.siteId)?.plantedDate ?? '2021-01').split('-');
  return `${y}-${m}-${String((hash(t.id) % 27) + 1).padStart(2, '0')}`;
}

export function treeDetail(t: Tree): TreeDetail {
  const h = hash(t.id);
  const issues =
    t.health === 'healthy'
      ? []
      : t.health === 'attention'
        ? [pick(ABNORMAL_ITEMS, t.id)]
        : [pick(ABNORMAL_ITEMS, t.id), pick(ABNORMAL_ITEMS, t.id + 'b')].filter((v, i, a) => a.indexOf(v) === i);
  return {
    source: treeSource(t),
    plantedOn: treePlantedDate(t).replace(/-/g, '.'),
    carbon: Math.round(t.height * t.dbh * 1.1),
    heightCm: Math.round(t.height * 100),
    diameter: t.dbh,
    crown: Math.round(t.height * 28 + (h % 30)),
    issues,
    inspectedOn: '2025.11.30',
  };
}

/** 待處理異常（全台總覽） */
export const PENDING = [
  { siteId: 'TC-FY-001', title: '豐原第6公墓', desc: '24 棵樹木異常，請安排巡查', level: 'error' as const },
  { siteId: 'TY-LT-001', title: '北苑公園 D 區', desc: '土壤水分 18%，低於門檻', level: 'error' as const },
  { siteId: 'HC-XS-001', title: '青青草原第一期', desc: '種植進度 82/182，未達標', level: 'warning' as const },
];

/** 設備點位（模擬）：依場域範圍平均放置 */
export type DeviceType = 'soil' | 'camera' | 'irrigation';
export const DEVICE_LABEL: Record<DeviceType, string> = { soil: '土壤感測器', camera: '監視攝影機', irrigation: '灌溉設備' };
export function devicesOf(siteId: string) {
  const ts = treesOf(siteId);
  if (!ts.length) return [];
  const out: { type: DeviceType; lat: number; lng: number; name: string }[] = [];
  const types: [DeviceType, number][] = [
    ['soil', 3],
    ['camera', 2],
    ['irrigation', 2],
  ];
  types.forEach(([type, n]) => {
    for (let i = 0; i < n; i++) {
      const t = ts[hash(siteId + type + i) % ts.length];
      out.push({ type, lat: t.lat + 0.00004, lng: t.lng + 0.00004, name: `${DEVICE_LABEL[type]} ${i + 1}` });
    }
  });
  return out;
}

/** 凸包（場域範圍、分區界線用） */
export function convexHull(pts: [number, number][]): [number, number][] {
  if (pts.length < 3) return pts;
  const p = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o: number[], a: number[], b: number[]) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower: [number, number][] = [];
  for (const q of p) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], q) <= 0) lower.pop();
    lower.push(q);
  }
  const upper: [number, number][] = [];
  for (const q of [...p].reverse()) {
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], q) <= 0) upper.pop();
    upper.push(q);
  }
  return lower.slice(0, -1).concat(upper.slice(0, -1));
}

export const fmt = (n: number) => n.toLocaleString('en-US');

/* ---------- 樹種照片（src/features/map/photos/樹種名.jpg） ---------- */
const PHOTOS = import.meta.glob('./photos/*.jpg', { eager: true, import: 'default' }) as Record<string, string>;
const photoByName: Record<string, string> = {};
for (const [path, url] of Object.entries(PHOTOS)) photoByName[path.replace('./photos/', '').replace('.jpg', '')] = url;

/** 依樹種取得照片；樹種待補或沒有照片時，依喬木／灌木使用通用圖 */
export function treePhoto(t: Pick<Tree, 'species' | 'category'>) {
  return photoByName[t.species] ?? (t.category === '灌木' ? photoByName['通用灌木'] : photoByName['通用喬木']);
}

/* ---------- 量測 ---------- */
const R = 6378137;
const rad = (d: number) => (d * Math.PI) / 180;

/** 球面多邊形面積（m²） */
export function polygonArea(pts: { lat: number; lng: number }[]) {
  if (pts.length < 3) return 0;
  let s = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    s += rad(b.lng - a.lng) * (2 + Math.sin(rad(a.lat)) + Math.sin(rad(b.lat)));
  }
  return Math.abs((s * R * R) / 2);
}

/** 點是否在多邊形內（經緯度射線法） */
export function inPolygon(p: { lat: number; lng: number }, poly: { lat: number; lng: number }[]) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i];
    const b = poly[j];
    if (a.lat > p.lat !== b.lat > p.lat && p.lng < ((b.lng - a.lng) * (p.lat - a.lat)) / (b.lat - a.lat) + a.lng) inside = !inside;
  }
  return inside;
}
