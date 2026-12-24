import { useSyncExternalStore } from 'react';
import { landStore } from '../land/data';
import {
  NURSERIES,
  SITES,
  SPECIES_COLOR,
  TREES,
  convexHull,
  inPolygon,
  siteById,
  treePlantedDate,
  treeSource,
  type Tree,
} from '../map/data';

/**
 * 植栽履歷資料（原型用）
 * - 樹木點位沿用地圖頁的單株樹木資料，另補上苗源、種植日期、調查紀錄等模擬欄位。
 * - 新增、編輯、刪除、匯入存在記憶體中，重新整理後回到預設資料（地圖頁不受影響）。
 */

export interface PlantTree extends Tree {
  source: string;
  plantedDate: string; // YYYY-MM-DD
  latestGrowth: string | null; // 最新生長勢調查日期
}

export const CATEGORIES = ['喬木', '灌木'];
export const SPECIES = Object.keys(SPECIES_COLOR).filter((s) => !s.startsWith('通用'));
export { NURSERIES };

const hash = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return Math.abs(h);
};
const pick = <T,>(arr: T[], seed: string) => arr[hash(seed) % arr.length];

const INSPECT_DATES = ['2026-12-15', '2026-09-10', '2026-06-12'];

let trees: PlantTree[] = TREES.map((t) => ({ ...t, source: treeSource(t), plantedDate: treePlantedDate(t), latestGrowth: '2026-11-18' }));
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export const treeStore = {
  subscribe(l: () => void) {
    listeners.add(l);
    return () => listeners.delete(l);
  },
  get: () => trees,
  add(list: PlantTree[]) {
    trees = [...trees, ...list];
    emit();
  },
  update(t: PlantTree) {
    trees = trees.map((x) => (x.id === t.id ? t : x));
    emit();
  },
  remove(id: string) {
    trees = trees.filter((x) => x.id !== id);
    emit();
  },
};
export const useTrees = () => useSyncExternalStore(treeStore.subscribe, treeStore.get);

/* ---------- 土地 ---------- */
export const LANDS = SITES.map((s) => ({ id: s.id, name: s.name, city: s.city, zones: s.zones }));
export const landName = (id: string) => siteById(id)?.name ?? id;
export const zonesOf = (id: string) => siteById(id)?.zones ?? ['A區'];
export const vendorOf = (id: string) => landStore.get().find((l) => l.id === id)?.vendor ?? '綠野景觀工程有限公司';

/** 下一個樹木流水號：土地編號-0001 */
export function nextTreeNo(siteId: string, offset = 0) {
  const max = trees.filter((t) => t.siteId === siteId).reduce((m, t) => Math.max(m, Number(t.id.split('-').pop()) || 0), 0);
  return `${siteId}-${String(max + 1 + offset).padStart(4, '0')}`;
}

/** 新樹木的預設點位：同分區既有樹木附近 */
export function suggestPoint(siteId: string, zone: string, seed = 0) {
  const pool = trees.filter((t) => t.siteId === siteId && t.zone === zone);
  const list = pool.length ? pool : trees.filter((t) => t.siteId === siteId);
  const base = list[(hash(zone + seed) % Math.max(1, list.length))] ?? { lat: siteById(siteId)?.lat ?? 24.8, lng: siteById(siteId)?.lng ?? 121 };
  const r = (n: number) => ((hash(`${zone}${seed}${n}`) % 1000) / 1000 - 0.5) * 0.00012;
  return { lng: +(base.lng + r(1)).toFixed(6), lat: +(base.lat + r(2)).toFixed(6) };
}

/** 土地範圍（以樹木點位外框近似） */
export function landBoundary(siteId: string) {
  const pts = TREES.filter((t) => t.siteId === siteId).map((t) => [t.lng, t.lat] as [number, number]);
  return convexHull(pts).map(([lng, lat]) => ({ lng, lat }));
}
export const insideLand = (siteId: string, p: { lat: number; lng: number }) => {
  const b = landBoundary(siteId);
  return b.length < 3 || inPolygon(p, b);
};

/** 兩點距離（公尺） */
export function distance(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const R = 6371000;
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/* ---------- 樹木詳細：巡檢結果（模擬）；生長勢調查見 growth.ts ---------- */
const ISSUES = ['生長勢不良-樹冠和葉片稀疏', '病蟲害-葉片蟲咬', '支架鬆脫', '根部裸露', '枝條斷裂'];

export function inspectionRecords(t: PlantTree) {
  return INSPECT_DATES.map((date, i) => {
    const abnormal = i === 0 ? t.health !== 'healthy' : hash(t.id + date) % 5 === 0;
    return {
      date,
      vendor: vendorOf(t.siteId),
      inspector: '李志偉',
      ownerInspector: '王雅婷',
      health: abnormal ? '異常' : '正常',
      issues: abnormal ? pick(ISSUES, t.id + date) : '—',
    };
  });
}

/* ---------- 格式 ---------- */
export const ymd = (d: string | null | undefined) => (d ? d.replace(/-/g, '/') : '—');
export const todayIso = () => new Date().toISOString().slice(0, 10);
