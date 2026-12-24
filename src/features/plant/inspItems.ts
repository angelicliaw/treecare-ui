import { landName, treeStore, ymd } from './data';
import { DAILY_CHECKS, PHOTO_CATEGORIES, TYPE_LABEL, TYPHOON_GROUPS, issueText, plantingDamage, siteTotals, type ImproveItem, type Report } from './inspection';

/**
 * 巡檢報告的「可標記項目」：審核管理標記、廠商修正、重審對照共用
 * key 規則：
 *   基本資訊   deadSeedlings、weather…（欄位名稱）
 *   調查項目   check:<項目>
 *   損害調查   damage:site｜fence｜planting｜pot
 *   影像記錄   photo:<類別>:<序號>
 *   異常樹木   tree:<樹木編號>
 */
export interface InspItem {
  key: string;
  group: '基本資訊' | '調查項目' | '損害調查' | '影像記錄' | '異常樹木';
  label: string;
  value: string;
  photos?: string[];
}

const range = (a: string, b: string) => (b && b !== a ? `${ymd(a)} – ${ymd(b)}` : ymd(a));
const n = (v: unknown, unit: string) => (v == null || v === '' ? '—' : `${Number(v).toLocaleString('en-US')} ${unit}`);
export const DAMAGE_LABEL: Record<string, string> = { site: '基地概況', fence: '圍籬', planting: '植栽', pot: '水寶盆' };

export function basicItems(r: Report): InspItem[] {
  const f = (key: string, label: string, value: string): InspItem => ({ key, group: '基本資訊', label, value });
  const common = [f('type', '巡檢類型', TYPE_LABEL[r.type]), f('land', '土地名稱', landName(r.siteId)), f('zones', '巡檢分區', r.zones.length ? `${r.zones.map((z) => z.replace('區', '')).join('、')} 區` : '—')];
  const when = [f('date', '巡檢日期', range(r.date, r.dateEnd)), f('time', '巡檢時段', r.time || '—')];
  const people = [f('vendor', '廠商', r.vendor), f('inspector', '廠商巡檢人員', r.inspector || '—'), f('ownerInspector', 'TSMC 巡檢人員', r.ownerInspector || '—')];
  if (r.type === 'daily') return [...common, ...when, f('weather', '天氣', r.weather || '—'), ...people, f('deadSeedlings', '苗木死亡量', n(r.deadSeedlings, '棵'))];
  if (r.type === 'typhoon') return [...common, f('typhoonName', '颱風名稱', r.typhoonName || '—'), ...when, ...people];
  return [...common, f('disasterType', '災害類型', r.disasterType || '—'), f('disasterName', '災害名稱', r.disasterName || '—'), f('occurDate', '災害發生日期', ymd(r.occurDate)), ...when, ...people];
}

export const checkList = (r: Report) => (r.type === 'daily' ? DAILY_CHECKS : r.type === 'typhoon' ? TYPHOON_GROUPS.flatMap((g) => g.items) : []);

export function damageRows(r: Report, block: string): [string, string][] {
  const d = r.damage;
  const tot = siteTotals(r.siteId);
  const pd = plantingDamage(r);
  if (block === 'site') return [['面積', n(tot.area, 'm²')], ['積水', n(d.site.water, 'm²')], ['覆沙', n(d.site.sand, 'm²')], ['其他', n(d.site.other, 'm²')]];
  if (block === 'fence') return [['搭設長度', n(tot.fence, 'm')], ['倒伏', n(d.fence.fall, 'm')], ['覆沙', n(d.fence.sand, 'm')], ['其他', n(d.fence.other, 'm')]];
  if (block === 'planting') return [['種植數量', n(tot.planting, '棵')], ['倒伏', n(pd.倒伏, '棵')], ['壓損', n(pd.壓損, '棵')], ['覆沙', n(pd.覆沙, '棵')]];
  return [['設置數量', n(tot.pot, '個')], ['壓損', n(d.pot.crush, '個')], ['覆沙', n(d.pot.sand, '個')], ['遺失', n(d.pot.lost, '個')]];
}
export function damageMeta(r: Report, block: string): [string, string][] {
  const b = r.damage[block as keyof Report['damage']];
  const p = b.period as { start: string; end: string } | undefined;
  return [
    ['原因', String(b.cause || '—')],
    ['改善期程', p?.start ? range(p.start, p.end) : '—'],
  ];
}

export function inspItems(r: Report): InspItem[] {
  const trees = treeStore.get();
  const out: InspItem[] = [...basicItems(r)];
  checkList(r).forEach((c) => {
    const v = r.checks[c.key];
    out.push({ key: `check:${c.key}`, group: '調查項目', label: c.label, value: v?.result ? `${v.result}${v.note ? `・${v.note}` : ''}` : '未填寫' });
  });
  if (r.type === 'disaster')
    Object.keys(DAMAGE_LABEL).forEach((b) =>
      out.push({ key: `damage:${b}`, group: '損害調查', label: DAMAGE_LABEL[b], value: damageRows(r, b).slice(1).map(([k, v]) => `${k} ${v}`).join('、') }),
    );
  PHOTO_CATEGORIES[r.type].forEach((cat) =>
    (r.photos[cat] ?? []).forEach((p, i) => out.push({ key: `photo:${cat}:${i}`, group: '影像記錄', label: `${cat}｜${p.name ? `${p.name}：` : ''}${p.desc}`.slice(0, 40), value: `${p.desc}（影像 ${p.photos.length} 張）`, photos: p.photos })),
  );
  r.abnormal.forEach((t) => {
    const sp = trees.find((x) => x.id === t.treeId)?.species;
    out.push({ key: `tree:${t.treeId}`, group: '異常樹木', label: `${t.treeId}${sp ? `（${sp}）` : ''}`, value: `${t.status}・${r.type === 'disaster' ? t.issues.join('、') : issueText(t.issues)}・影像 ${t.photos.length} 張`, photos: t.photos });
  });
  return out;
}

export const findItem = (r: Report, key: string) => inspItems(r).find((i) => i.key === key);
/** 「異常樹木｜TY-LT-001-0017（苦楝）」 */
export const itemTitle = (r: Report, key: string) => {
  const it = findItem(r, key);
  if (!it) return key.replace(/^tree:/, '異常樹木｜');
  return `${it.group}｜${it.group === '異常樹木' ? it.label.replace(/（.*/, '') : it.label}`;
};

/** 標記的需改善項目 → 發給廠商的改善項目 */
export function toImprove(r: Report, key: string, note: string, due: string, assigned = ''): ImproveItem {
  const it = findItem(r, key);
  const group = it?.group ?? '調查項目';
  return {
    key,
    source: group,
    title: group === '異常樹木' ? key.slice(5) : it?.label ?? key,
    requirement: note,
    due,
    assigned,
    reply: '',
    photos: [],
    evidence: it?.photos?.filter(Boolean).slice(0, 2),
  };
}
