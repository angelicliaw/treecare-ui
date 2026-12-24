import { useSyncExternalStore } from 'react';
import { TREES, siteById } from '../map/data';
import { LANDS } from '../plant/data';

/**
 * 智慧養護資料（原型用）
 * - 土壤監測：每塊土地 6 個採樣點、每季檢測一次；北苑公園 2026/12/10 的數值與 Figma 一致。
 * - 環境監測：依縣市與日期推算的氣象資料（實際應串接中央氣象署開放資料）。
 * - 養護統計：依土地與日期推算的作業紀錄（實際來源為出勤管理的每日收工記錄）。
 */

const hash = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return Math.abs(h);
};
const rnd = (seed: string) => (hash(seed) % 10000) / 10000;
const pad = (n: number) => String(n).padStart(2, '0');
export const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parse = (s: string) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
};
export const addDays = (s: string, n: number) => {
  const d = parse(s);
  d.setDate(d.getDate() + n);
  return iso(d);
};
export const daysBetween = (a: string, b: string) => Math.round((parse(b).getTime() - parse(a).getTime()) / 86400000);
export const todayIso = () => iso(new Date());
/** 「A區」→「A 區」，其他分區名稱維持原樣 */
export const zoneText = (z: string) => (z ? z.replace(/^([A-Z])區$/, '$1 區') : '—');
export const ymd = (s?: string | null) => (s ? s.replace(/-/g, '/') : '—');
export const md = (s: string) => `${parse(s).getMonth() + 1}/${pad(parse(s).getDate())}`;
const WEEKDAY = ['週日', '週一', '週二', '週三', '週四', '週五', '週六'];
export const weekday = (s: string) => WEEKDAY[parse(s).getDay()];

/* ======================================================================
 * 土壤監測
 * ==================================================================== */
export const SOIL_TYPES = ['砂質壤土', '壤質砂土', '壤土', '坋質壤土', '黏質壤土'];
export const WATER_LEVELS = ['低', '中', '高'];
export const SOIL_INSPECTORS = ['林育如', '張家豪'];
export const PH_RANGE = [5.5, 7.5] as const;
export const EC_MAX = 2;

export interface Sample {
  id: string; // S-01
  zone: string;
  lat: number;
  lng: number;
}
export interface SoilTest {
  key: string;
  siteId: string;
  sample: string;
  date: string;
  soilType: string;
  water: string;
  hardness: number;
  ph: number;
  ec: number;
  inspector: string;
  report?: string; // 檢測報告檔名
  note: string;
}

/** 沒有分區的土地：依樹木數量決定採樣點數（樹少的土地不必採到 6 處） */
export const sampleCount = (trees: number) => (trees >= 100 ? 4 : trees >= 30 ? 3 : 2);

type Pt = { id: string; lat: number; lng: number };
/** 把樹木分成 n 群（k-means，最遠點取樣當起點，結果固定），每群取最靠近群中心的那棵樹 */
function spread<T extends Pt>(trees: T[], n: number): T[] {
  if (!trees.length) return [];
  n = Math.min(n, trees.length);
  const ky = 1 / Math.cos((trees[0].lat * Math.PI) / 180); // 經度換算成與緯度相同的距離尺度
  const d2 = (a: { lat: number; lng: number }, b: { lat: number; lng: number }) => (a.lat - b.lat) ** 2 + ((a.lng - b.lng) / ky) ** 2;
  const sorted = trees.slice().sort((a, b) => a.lng - b.lng || a.lat - b.lat);
  let centers = [{ lat: sorted[0].lat, lng: sorted[0].lng }];
  while (centers.length < n) {
    let best = sorted[0], bd = -1;
    sorted.forEach((t) => {
      const d = Math.min(...centers.map((c) => d2(c, t)));
      if (d > bd) (best = t), (bd = d);
    });
    centers.push({ lat: best.lat, lng: best.lng });
  }
  for (let it = 0; it < 12; it++) {
    const groups = centers.map(() => [] as T[]);
    trees.forEach((t) => {
      let bi = 0;
      centers.forEach((c, i) => d2(c, t) < d2(centers[bi], t) && (bi = i));
      groups[bi].push(t);
    });
    centers = groups.map((g, i) => (g.length ? { lat: g.reduce((s, t) => s + t.lat, 0) / g.length, lng: g.reduce((s, t) => s + t.lng, 0) / g.length } : centers[i]));
  }
  const used = new Set<string>();
  return centers
    .map((c) => {
      const t = trees.filter((x) => !used.has(x.id)).reduce((b, x) => (d2(c, x) < d2(c, b) ? x : b));
      used.add(t.id);
      return t;
    })
    .sort((a, b) => b.lat - a.lat + (a.lng - b.lng)); // 由西北往東南編號
}

/**
 * 採樣點位置
 * - 分區 ≥ 2 的土地（北苑公園、豐原第6公墓）：共 6 處，每個分區 1～2 處
 * - 沒有分區或只有一個分區：依樹木數量決定 2～4 處（樹少的土地不必採到 6 處）
 * - 每組點位用 k-means 平均散開，不會擠在一起
 */
const sampleCache = new Map<string, Sample[]>();
export function samplesOf(siteId: string): Sample[] {
  const cached = sampleCache.get(siteId);
  if (cached) return cached;
  const site = siteById(siteId);
  const zones = site?.zones ?? [];
  const trees = TREES.filter((t) => t.siteId === siteId);
  let out: Sample[];
  if (!trees.length) {
    out = [{ id: 'S-01', zone: zones[0] ?? '', lat: site?.lat ?? 24.8, lng: site?.lng ?? 121 }];
  } else if (zones.length >= 2) {
    const pattern = zones.length >= 4 ? [0, 0, 1, 1, 2, 3] : [0, 0, 1, 1, 2, 2].map((z) => z % zones.length);
    const picks = zones.flatMap((zone, zi) => {
      const zt = trees.filter((t) => t.zone === zone);
      return spread(zt.length ? zt : trees, pattern.filter((z) => z === zi).length).map((t) => ({ zone, t }));
    });
    out = picks.map(({ zone, t }, i) => ({ id: `S-${pad(i + 1)}`, zone, lat: t.lat, lng: t.lng }));
  } else {
    out = spread(trees, sampleCount(trees.length)).map((t, i) => ({ id: `S-${pad(i + 1)}`, zone: zones[0] ?? '', lat: t.lat, lng: t.lng }));
  }
  sampleCache.set(siteId, out);
  return out;
}

const SOIL_DATES = ['2026-03-10', '2026-06-10', '2026-09-10', '2026-12-10'];
/** 北苑公園 2026/12/10（Figma） */
const BY_DEC: Record<string, [string, string, number, number, number, string]> = {
  'S-01': ['砂質壤土', '中', 18, 6.8, 0.42, '林育如'],
  'S-02': ['砂質壤土', '低', 22, 7.2, 0.65, '林育如'],
  'S-03': ['壤質砂土', '低', 25, 8.4, 2.35, '林育如'],
  'S-04': ['壤土', '中', 16, 6.5, 0.38, '林育如'],
  'S-05': ['壤土', '高', 14, 6.2, 0.31, '張家豪'],
  'S-06': ['坋質壤土', '中', 20, 7.0, 0.55, '張家豪'],
};

function seedSoil(): SoilTest[] {
  const out: SoilTest[] = [];
  LANDS.forEach((l) => {
    samplesOf(l.id).forEach((s, si) => {
      const base = BY_DEC[s.id] && l.id === 'TY-LT-001' ? BY_DEC[s.id] : null;
      const type = base?.[0] ?? SOIL_TYPES[hash(l.id + s.id) % SOIL_TYPES.length];
      const water = base?.[1] ?? WATER_LEVELS[hash(l.id + s.id + 'w') % 3];
      // 每塊土地有一個採樣點逐季偏鹼、鹽分升高（模擬海鹽影響）
      const drifting = si === 2;
      SOIL_DATES.forEach((date, k) => {
        const back = SOIL_DATES.length - 1 - k; // 距最近一次幾季
        const r = rnd(l.id + s.id + date);
        const ph = base ? base[3] - (drifting ? back * 0.3 : (r - 0.5) * 0.3 * Math.min(back, 1)) : (drifting ? 7.4 : 6.2 + r * 1.1) - (drifting ? back * 0.3 : 0);
        const ec = base ? base[4] - (drifting ? back * 0.37 : (r - 0.5) * 0.06 * Math.min(back, 1)) : (drifting ? 1.6 : 0.3 + r * 0.4) - (drifting ? back * 0.3 : 0);
        out.push({
          key: `${l.id}|${s.id}|${date}`,
          siteId: l.id,
          sample: s.id,
          date,
          soilType: type,
          water,
          hardness: Math.round((base?.[2] ?? 14 + (hash(l.id + s.id + 'h') % 10)) + (back ? (r - 0.5) * 3 : 0)),
          ph: +Math.max(4.5, ph).toFixed(1),
          ec: +Math.max(0.1, ec).toFixed(2),
          inspector: base?.[5] ?? SOIL_INSPECTORS[hash(l.id + s.id + date) % 2],
          report: k === SOIL_DATES.length - 1 ? `${l.name}_${s.id}_土壤檢測_${date.replace(/-/g, '')}.pdf` : undefined,
          note: '',
        });
      });
    });
  });
  return out;
}

let soil = seedSoil();
const soilListeners = new Set<() => void>();
export const soilStore = {
  subscribe(l: () => void) {
    soilListeners.add(l);
    return () => soilListeners.delete(l);
  },
  get: () => soil,
  upsert(t: SoilTest) {
    soil = soil.some((x) => x.key === t.key) ? soil.map((x) => (x.key === t.key ? t : x)) : [t, ...soil];
    soilListeners.forEach((l) => l());
  },
  remove(key: string) {
    soil = soil.filter((x) => x.key !== key);
    soilListeners.forEach((l) => l());
  },
};
export const useSoil = () => useSyncExternalStore(soilStore.subscribe, soilStore.get);

export type SoilStatus = '正常' | '需注意' | '異常';
export const SOIL_COLOR: Record<SoilStatus, 'success' | 'warning' | 'error'> = { 正常: 'success', 需注意: 'warning', 異常: 'error' };
export const phOut = (ph: number) => ph < PH_RANGE[0] || ph > PH_RANGE[1];
export const ecOut = (ec: number) => ec > EC_MAX;
export function soilStatus(t: SoilTest): SoilStatus {
  if (t.ph < 4.8 || t.ph > 8.8 || t.ec > 4) return '異常';
  return phOut(t.ph) || ecOut(t.ec) ? '需注意' : '正常';
}
export const phLabel = (ph: number) => (ph > PH_RANGE[1] ? '偏鹼' : ph < PH_RANGE[0] ? '偏酸' : '適中');
export const ecLabel = (ec: number) => (ec > EC_MAX ? '偏高' : '適中');

/** 同一採樣點的上一次檢測 */
export const previousOf = (t: SoilTest, all: SoilTest[]) =>
  all.filter((x) => x.siteId === t.siteId && x.sample === t.sample && x.date < t.date).sort((a, b) => b.date.localeCompare(a.date))[0] ?? null;

export function soilAdvice(t: SoilTest, prev: SoilTest | null) {
  const up = prev && t.ph > prev.ph && t.ec > prev.ec;
  if (phOut(t.ph) && ecOut(t.ec)) return `pH 與 EC ${up ? '連續兩次上升' : '皆超出建議範圍'}，可能受海風鹽分影響。建議加強淋洗，並於下次檢測追蹤。`;
  if (t.ph > PH_RANGE[1]) return 'pH 偏鹼，可施用硫磺粉或酸性有機質改良，並避免使用石灰類資材。';
  if (t.ph < PH_RANGE[0]) return 'pH 偏酸，可少量施用苦土石灰調整，並增加有機質。';
  if (ecOut(t.ec)) return 'EC 偏高，土壤鹽分累積，建議以大量清水淋洗並減少化學肥料。';
  if (t.water === '低') return '數值正常，保水性較低，乾季可增加覆蓋物或澆水頻率。';
  return '各項數值皆在建議範圍內，維持現行養護即可。';
}

/* ======================================================================
 * 環境監測
 * ==================================================================== */
export const STATION: Record<string, string> = { 桃園市: '新屋（467050）', 新竹市: '新竹（467571）', 台中市: '臺中（467490）', 台南市: '臺南（467410）' };
const CITY_OFFSET: Record<string, number> = { 桃園市: 0, 新竹市: 0.3, 台中市: 1.2, 台南市: 3 };

export interface DayWeather {
  date: string;
  temp: number;
  max: number;
  min: number;
  rain: number;
  humidity: number;
  sun: number;
  wind: number;
  sky: 'sunny' | 'partly' | 'cloudy' | 'rain';
}
const RECENT_TEMP = [16.0, 15.5, 16.5, 17.5, 18.0, 18.5, 18.6];
const RECENT_HUM = [88, 90, 85, 78, 72, 74, 78];
const RECENT_RAIN = [0, 2.5, 12.0, 4.0, 0, 0, 0.5];
/** 北苑公園 12/15–12/17 豪雨（對應養護統計「降雨期間暫停澆水」） */
const BY_RAIN: Record<string, number> = { 'TY-LT-0012026-12-15': 18.5, 'TY-LT-0012026-12-16': 22.0, 'TY-LT-0012026-12-17': 8.0 };

/** 某土地某日的觀測資料（今天往前 7 天使用 Figma 數值，再往前依日期推算） */
export function weatherOn(siteId: string, date: string, today = todayIso()): DayWeather {
  const city = siteById(siteId)?.city ?? '桃園市';
  const off = CITY_OFFSET[city] ?? 0;
  const back = daysBetween(date, today);
  const r = (k: string) => rnd(siteId + date + k);
  const month = parse(date).getMonth();
  const seasonal = [16, 16.5, 19, 22.5, 25.5, 27.5, 29, 29, 27.5, 25, 21.5, 17.5][month];
  const temp = back >= 0 && back < 7 ? RECENT_TEMP[6 - back] + off : seasonal + off + (r('t') - 0.5) * 4;
  const rain = BY_RAIN[siteId + date] ?? (back >= 0 && back < 7 ? RECENT_RAIN[6 - back] : r('r') < 0.65 ? 0 : +(r('rr') * 25).toFixed(1));
  const humidity = back >= 0 && back < 7 ? RECENT_HUM[6 - back] : Math.round(68 + r('h') * 22 + (rain > 0 ? 6 : 0));
  return {
    date,
    temp: +temp.toFixed(1),
    max: +(temp + 2.6 + r('mx') * 1.2).toFixed(1),
    min: +(temp - 3.2 + r('mn') * 1.2).toFixed(1),
    rain,
    humidity: Math.min(98, humidity),
    sun: +(rain > 5 ? 0.5 + r('s') * 1.5 : 3 + r('s') * 4).toFixed(1),
    wind: +(1.5 + r('w') * 3).toFixed(1),
    sky: rain > 5 ? 'rain' : rain > 2 ? 'cloudy' : rain > 0 || r('k') < 0.5 ? 'partly' : 'sunny',
  };
}

export interface Forecast {
  date: string;
  label: string;
  sky: DayWeather['sky'];
  pop: number;
  min: number;
  max: number;
}
const FC: [DayWeather['sky'], number, number, number][] = [
  ['partly', 20, 15, 21],
  ['rain', 60, 14, 18],
  ['partly', 20, 10, 16],
  ['sunny', 10, 9, 17],
  ['sunny', 10, 11, 19],
  ['partly', 20, 14, 21],
  ['rain', 50, 15, 20],
];
export function forecastOf(siteId: string, today = todayIso()): Forecast[] {
  const off = Math.round(CITY_OFFSET[siteById(siteId)?.city ?? '桃園市'] ?? 0);
  return FC.map(([sky, pop, min, max], i) => {
    const date = addDays(today, i);
    return { date, label: i === 0 ? '今天' : weekday(date), sky, pop, min: min + off, max: max + off };
  });
}

/** 今日養護建議與特報 */
export function careAdvice(siteId: string, today = todayIso()) {
  const fc = forecastOf(siteId, today);
  const rain48 = Math.max(fc[0].pop, fc[1].pop);
  const cold = fc.find((f) => f.min <= 10);
  const calm = fc.slice(1).filter((f) => f.pop <= 10);
  const tips: { icon: string; title: string; desc: string; tone?: 'warning' }[] = [];
  tips.push(rain48 >= 50 ? { icon: 'water_drop', title: '暫停澆水', desc: `未來 48 小時降雨機率 ${rain48}%` } : { icon: 'water_drop', title: '正常澆水', desc: `未來 48 小時降雨機率 ${rain48}%` });
  if (cold) tips.push({ icon: 'device_thermostat', title: '留意寒害', desc: `${md(cold.date)} 起低溫，最低約 ${cold.min}°C`, tone: 'warning' });
  if (calm.length >= 2) tips.push({ icon: 'content_cut', title: '適合修剪', desc: `${md(calm[0].date)}–${md(calm[1].date).split('/')[1]} 晴朗、風速低` });
  const alert = cold
    ? { title: '低溫特報', text: `受大陸冷氣團影響，${md(cold.date)}–${md(addDays(cold.date, 2))} 清晨低溫可能降至 10°C 以下，請留意苗木寒害。` }
    : null;
  return { tips, alert };
}
export const SKY_LABEL: Record<DayWeather['sky'], string> = { sunny: '晴', partly: '多雲', cloudy: '陰', rain: '雨' };
export const SKY_ICON: Record<DayWeather['sky'], string> = { sunny: 'sunny', partly: 'partly_cloudy_day', cloudy: 'cloud', rain: 'rainy' };

/* ======================================================================
 * 養護統計（作業紀錄）
 * ==================================================================== */
export const WORK_TYPES = ['澆水', '除草', '修剪', '施肥', '支架調整', '補植', '病蟲害防治'];
export const WORK_ICON: Record<string, string> = { 澆水: 'water_drop', 除草: 'grass', 修剪: 'content_cut', 施肥: 'compost', 支架調整: 'handyman', 補植: 'potted_plant', 病蟲害防治: 'pest_control' };
export interface WorkLog {
  key: string;
  siteId: string;
  date: string;
  zones: string;
  type: string;
  qty: number;
  unit: string;
  qtyText: string;
  people: number;
  executor: string;
  note: string;
}
const EXECUTORS = ['李志偉', '王建民'];
const UNIT: Record<string, string> = { 澆水: 'L', 除草: 'm²', 修剪: '株', 施肥: 'kg', 支架調整: '株', 補植: '株', 病蟲害防治: '株' };
const fmtQty = (type: string, qty: number, extra = '') => `${qty.toLocaleString('en-US')} ${UNIT[type]}${extra}`;

/** 北苑公園 2026/12（Figma 養護統計） */
const BY_DEC_LOGS: [string, string, string, number, number, string, string?][] = [
  ['2026-12-22', 'A、B 區', '澆水', 4200, 6, '李志偉'],
  ['2026-12-21', 'C 區', '澆水', 1200, 3, '王建民'],
  ['2026-12-20', 'C 區', '除草', 600, 4, '李志偉'],
  ['2026-12-19', 'D 區', '澆水', 1200, 3, '王建民'],
  ['2026-12-18', 'B 區', '支架調整', 12, 3, '王建民'],
  ['2026-12-17', '全區', '施肥', 60, 5, '李志偉'],
  ['2026-12-15', 'D 區', '補植', 4, 4, '王建民', '（楓香）'],
  ['2026-12-14', 'A 區', '澆水', 1300, 3, '李志偉'],
  ['2026-12-14', 'C 區', '除草', 500, 3, '王建民'],
  ['2026-12-13', 'B 區', '澆水', 1400, 3, '李志偉'],
  ['2026-12-12', 'C 區', '修剪', 18, 4, '王建民'],
  ['2026-12-11', 'A 區', '澆水', 1500, 3, '李志偉'],
  ['2026-12-10', 'C 區', '除草', 650, 4, '王建民'],
  ['2026-12-10', 'B 區', '病蟲害防治', 3, 2, '李志偉'],
  ['2026-12-09', 'D 區', '澆水', 1400, 3, '王建民'],
  ['2026-12-08', 'C 區', '澆水', 1600, 4, '李志偉'],
  ['2026-12-08', 'B 區', '支架調整', 8, 3, '王建民'],
  ['2026-12-07', 'A 區', '修剪', 22, 4, '李志偉'],
  ['2026-12-06', 'B 區', '澆水', 1500, 3, '王建民'],
  ['2026-12-05', 'C 區', '除草', 700, 4, '李志偉'],
  ['2026-12-04', 'A 區', '澆水', 1600, 3, '李志偉'],
  ['2026-12-04', 'D 區', '施肥', 40, 3, '王建民'],
  ['2026-12-03', 'C 區', '除草', 550, 3, '王建民'],
  ['2026-12-03', 'B 區', '病蟲害防治', 5, 2, '李志偉'],
  ['2026-12-02', 'A 區', '澆水', 1500, 3, '李志偉'],
  ['2026-12-02', 'D 區', '修剪', 15, 3, '王建民'],
  ['2026-12-01', 'A 區', '除草', 480, 3, '李志偉'],
];

/** 一般土地：依日期推算（每天 0–2 項作業） */
function genLogs(siteId: string, date: string): WorkLog[] {
  const zones = siteById(siteId)?.zones ?? ['A區'];
  const rainy = weatherOn(siteId, date).rain > 2;
  const out: WorkLog[] = [];
  const make = (type: string, k: number): WorkLog => {
    const q = rnd(siteId + date + 'q' + k);
    const qty =
      type === '澆水' ? Math.round((1500 + q * 1200) / 100) * 100 : type === '除草' ? Math.round((300 + q * 500) / 50) * 50 : type === '施肥' ? Math.round(30 + q * 50) : Math.round(4 + q * 20);
    return {
      key: `${siteId}|${date}|${type}|${k}`,
      siteId,
      date,
      zones: zoneText(zones[hash(siteId + date + k) % zones.length]),
      type,
      qty,
      unit: UNIT[type],
      qtyText: fmtQty(type, qty),
      people: 3 + (hash(siteId + date + 'p' + k) % 3),
      executor: EXECUTORS[hash(siteId + date + 'e' + k) % 2],
      note: '',
    };
  };
  if (!rainy && rnd(siteId + date + 'w') < 0.62) out.push(make('澆水', 0));
  const r = rnd(siteId + date + 'job');
  const other: [number, string][] = [
    [0.28, '除草'],
    [0.4, '修剪'],
    [0.47, '施肥'],
    [0.54, '支架調整'],
    [0.58, '補植'],
    [0.62, '病蟲害防治'],
  ];
  const type = other.find(([p]) => r < p)?.[1];
  if (type) out.push(make(type, 1));
  return out;
}

export function workLogs(siteId: string, start: string, end: string): WorkLog[] {
  const out: WorkLog[] = [];
  const n = Math.max(0, daysBetween(start, end));
  for (let i = 0; i <= n; i++) {
    const date = addDays(start, i);
    if (siteId === 'TY-LT-001' && date >= '2026-12-01' && date <= '2026-12-22') {
      BY_DEC_LOGS.filter((x) => x[0] === date).forEach(([d, zones, type, qty, people, executor, extra], k) =>
        out.push({ key: `${siteId}|${d}|${type}|${k}`, siteId, date: d, zones, type, qty, unit: UNIT[type], qtyText: fmtQty(type, qty, extra), people, executor, note: '' }),
      );
    } else out.push(...genLogs(siteId, date));
  }
  return out.sort((a, b) => b.date.localeCompare(a.date));
}

export const workNote = (l: WorkLog) =>
  ({
    澆水: `${l.zones}以水車澆灌，每株約 ${Math.round(l.qty / 60)} L`,
    除草: `${l.zones}人工除草並清運雜草`,
    修剪: `${l.zones}修剪過密枝條與枯枝`,
    施肥: `${l.zones}施用有機緩效肥`,
    支架調整: `${l.zones}調整鬆脫支架並重新綁紮`,
    補植: `${l.zones}補植死亡苗木`,
    病蟲害防治: `${l.zones}針對介殼蟲噴灑藥劑`,
  })[l.type] ?? '';
