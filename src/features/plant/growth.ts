import { useSyncExternalStore } from 'react';
import { LANDS, treeStore, vendorOf, type PlantTree } from './data';

/**
 * 生長勢調查（原型用）
 * - 每塊土地預設 8 筆月調查（2026/05～2026/12）：12 月為草稿、9 月為退回，其餘完成。
 * - 每棵樹的量測值依樹木資料與調查月份推算；使用者填寫或修改的值另存於 entries。
 */

export type SurveyStatus = '草稿' | '完成' | '退回';
export const SURVEY_COLOR: Record<SurveyStatus, 'inactive' | 'success' | 'error'> = { 草稿: 'inactive', 完成: 'success', 退回: 'error' };

export interface Entry {
  height: number | null; // cm
  dbh: number | null; // cm
  crown: number | null; // cm
  grade: number | null; // 5 優 ～ 1 劣
  photos: number;
}

export interface Survey {
  id: string;
  siteId: string;
  date: string; // YYYY-MM-DD
  vendor: string;
  surveyors: string;
  status: SurveyStatus;
  returnNote?: string;
  returnedTrees?: string[];
  /** 已填寫／修改的樹木；未列出的樹木：完成或退回＝推算值，草稿＝前 N 棵推算值 */
  entries: Record<string, Entry>;
  /** 草稿預設已填寫的株數 */
  draftFilled?: number;
  /** 管理員審批通過的時間；未審批的「完成」調查會出現在審核管理 */
  approvedAt?: string;
}

export const GRADE_LABEL: Record<number, string> = { 5: '優', 4: '良', 3: '中', 2: '差', 1: '劣' };
export const GRADE_COLOR: Record<number, 'success' | 'warning' | 'error'> = { 5: 'success', 4: 'success', 3: 'warning', 2: 'warning', 1: 'error' };
export const SURVEYOR_OPTIONS = ['張家豪、林育如', '張家豪', '林育如', '陳柏宇'];

const hash = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return Math.abs(h);
};

export const surveyId = (siteId: string, date: string) => `GS-${siteId}-${date.replace(/-/g, '')}`;
export const carbonOf = (e: Pick<Entry, 'height' | 'dbh'>) => (e.height && e.dbh ? +((e.height / 100) * e.dbh * 0.3).toFixed(1) : null);

const MONTHS = ['2026-05-19', '2026-06-16', '2026-07-21', '2026-08-18', '2026-09-15', '2026-10-20', '2026-11-18', '2026-12-16'];
const PEOPLE = ['張家豪', '林育如', '張家豪', '張家豪', '林育如', '張家豪', '張家豪、林育如', '張家豪、林育如'];

/** 推算某次調查中某棵樹的量測值（越晚的調查略大） */
export function estimate(t: PlantTree, date: string): Entry {
  const idx = Math.max(0, MONTHS.indexOf(date));
  const g = 0.93 + idx * 0.01;
  const base = t.health === 'healthy' ? 4 : t.health === 'attention' ? 3 : 2;
  const drift = hash(t.id + date) % 5 === 0 ? (hash(t.id) % 2 ? 1 : -1) : 0;
  return {
    height: Math.round(t.height * 100 * g),
    dbh: +(t.dbh * g).toFixed(1),
    crown: Math.round(t.height * 60 * g),
    grade: Math.min(5, Math.max(1, base + drift)),
    photos: 1 + (hash(t.id + 'p' + date) % 3),
  };
}

function seed(): Survey[] {
  const out: Survey[] = [];
  LANDS.forEach((l) => {
    const trees = treeStore.get().filter((t) => t.siteId === l.id);
    MONTHS.forEach((date, i) => {
      const status: SurveyStatus = i === MONTHS.length - 1 ? '草稿' : date === '2026-09-15' ? '退回' : '完成';
      const returned = status === '退回' ? trees.filter((t) => t.zone === (l.zones.includes('D區') ? 'D區' : l.zones[0])).slice(0, 2).map((t) => t.id) : undefined;
      out.push({
        id: surveyId(l.id, date),
        siteId: l.id,
        date,
        vendor: vendorOf(l.id),
        surveyors: PEOPLE[i],
        status,
        returnedTrees: returned,
        returnNote: returned
          ? `${l.zones.includes('D區') ? 'D 區' : l.zones[0]} ${returned.map((id) => id.split('-').pop()).join('、')} 株高與上次調查差異過大，請確認量測數值與照片後重新填寫。`
          : undefined,
        entries: {},
        draftFilled: status === '草稿' ? Math.min(6, trees.length) : undefined,
        approvedAt: status === '完成' && date < '2026-11-01' ? `${date.replace(/-/g, '/')} 17:00` : undefined,
      });
    });
  });
  return out;
}

let surveys: Survey[] = seed();
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
export const surveyStore = {
  subscribe(l: () => void) {
    listeners.add(l);
    return () => listeners.delete(l);
  },
  get: () => surveys,
  upsert(s: Survey) {
    surveys = surveys.some((x) => x.id === s.id) ? surveys.map((x) => (x.id === s.id ? s : x)) : [s, ...surveys];
    emit();
  },
  remove(id: string) {
    surveys = surveys.filter((x) => x.id !== id);
    emit();
  },
};
export const useSurveys = () => useSyncExternalStore(surveyStore.subscribe, surveyStore.get);

const EMPTY: Entry = { height: null, dbh: null, crown: null, grade: null, photos: 0 };

/** 取得某次調查中某棵樹的填寫值 */
export function entryOf(s: Survey, t: PlantTree, index: number): Entry {
  if (s.entries[t.id]) return s.entries[t.id];
  if (s.status === '草稿') return index < (s.draftFilled ?? 0) ? estimate(t, s.date) : EMPTY;
  return estimate(t, s.date);
}
export const isFilled = (e: Entry) => e.height != null && e.dbh != null && e.crown != null && e.grade != null;

export function newSurvey(siteId: string, date: string): Survey {
  return { id: surveyId(siteId, date), siteId, date, vendor: vendorOf(siteId), surveyors: SURVEYOR_OPTIONS[0], status: '草稿', entries: {}, draftFilled: 0 };
}

/** 樹木檢視頁用：最近三次完成的調查 */
export function growthRecords(t: PlantTree) {
  return surveys
    .filter((s) => s.siteId === t.siteId && s.status === '完成')
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 3)
    .map((s) => {
      const e = entryOf(s, t, 0);
      return {
        date: s.date,
        vendor: s.vendor,
        surveyor: s.surveyors,
        height: e.height != null ? +(e.height / 100).toFixed(1) : 0,
        dbh: e.dbh ?? 0,
        crown: e.crown != null ? +(e.crown / 100).toFixed(1) : 0,
        carbon: carbonOf(e) ?? 0,
        grade: e.grade ?? 0,
      };
    });
}
