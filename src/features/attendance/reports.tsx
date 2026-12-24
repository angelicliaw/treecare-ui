import { useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Dialog, useToast } from '../../components';
import { VENDORS } from '../land/data';
import { landName } from '../plant/data';
import {
  PLANT_CATS,
  ROSTER,
  realToday,
  WORKER_TYPES,
  catUnit,
  cityOf,
  closeoutStore,
  fmt,
  isSubmitted,
  md,
  periodText,
  personDays,
  plantLogs,
  rosterOf,
  summarize,
  tripKm,
  tripStore,
  vehicleByPlate,
  vehiclesOf,
  ymd,
  type PlantLog,
} from './data';

/* ======================================================================
 * 報表版面：標題列、摘要（三組一列）、資料表（可合併儲存格）
 * ==================================================================== */
export interface Cell {
  v: ReactNode;
  rowSpan?: number;
  colSpan?: number;
  b?: boolean;
}
export interface Sheet {
  title: string;
  info: [string, ReactNode][];
  columns: { title: string; r?: boolean; w?: number }[];
  rows: (ReactNode | Cell)[][];
  empty?: string;
}
const isCell = (c: unknown): c is Cell => !!c && typeof c === 'object' && 'v' in (c as object);

export function AttSheet({ s }: { s: Sheet }) {
  const infoRows: [string, ReactNode][][] = [];
  for (let i = 0; i < s.info.length; i += 3) infoRows.push(s.info.slice(i, i + 3));
  return (
    <div className="pt-report at-report">
      <table className="at-report__info">
        <colgroup>
          {[0, 1, 2].map((i) => (
            <FragmentCols key={i} />
          ))}
        </colgroup>
        <tbody>
          <tr>
            <th colSpan={6} className="pt-report__title">
              {s.title}
            </th>
          </tr>
          {infoRows.map((r, i) => (
            <tr key={i}>
              {r.map(([k, v]) => (
                <InfoPair key={k} k={k} v={v} />
              ))}
              {r.length < 3 && <td colSpan={(3 - r.length) * 2} />}
            </tr>
          ))}
        </tbody>
      </table>
      <table className="at-report__data">
        <colgroup>
          {s.columns.map((c) => (
            <col key={c.title} style={c.w ? { width: c.w } : undefined} />
          ))}
        </colgroup>
        <tbody>
          <tr className="pt-report__head">
            {s.columns.map((c) => (
              <th key={c.title} className={c.r ? 'r' : ''}>
                {c.title}
              </th>
            ))}
          </tr>
          {s.rows.length ? (
            s.rows.map((r, i) => {
              /* 被上方合併的欄位不輸出：靠 rowSpan 計算本列從第幾欄開始 */
              let col = s.columns.length - r.reduce<number>((n, c) => n + (isCell(c) ? c.colSpan ?? 1 : 1), 0);
              return (
                <tr key={i}>
                  {r.map((c, k) => {
                    const cell = isCell(c) ? c : { v: c };
                    const align = s.columns[col]?.r ? 'r' : '';
                    col += cell.colSpan ?? 1;
                    return (
                      <td key={k} rowSpan={cell.rowSpan} colSpan={cell.colSpan} className={`${align} ${cell.b ? 'b' : ''}`}>
                        {cell.v ?? '—'}
                      </td>
                    );
                  })}
                </tr>
              );
            })
          ) : (
            <tr>
              <td colSpan={s.columns.length} className="at-report__empty">
                {s.empty ?? '此期間沒有資料'}
              </td>
            </tr>
          )}
        </tbody>
      </table>
      <p className="pt-report__foot">列印日期 {ymd(realToday())}</p>
    </div>
  );
}
function FragmentCols() {
  return (
    <>
      <col style={{ width: '12.5%' }} />
      <col style={{ width: '20.8%' }} />
    </>
  );
}
function InfoPair({ k, v }: { k: string; v: ReactNode }) {
  return (
    <>
      <th>{k}</th>
      <td>{v}</td>
    </>
  );
}

/** 預覽匯出：篩選條件＋報表預覽；匯出 PDF 走瀏覽器列印 */
export function AttExportDialog({ open, title = '預覽匯出', filters, sheet, onClose }: { open: boolean; title?: string; filters: ReactNode; sheet: Sheet | null; onClose: () => void }) {
  const toast = useToast();
  const [printing, setPrinting] = useState(false);
  useEffect(() => {
    if (!printing) return;
    document.body.classList.add('pt-printing');
    const done = () => {
      document.body.classList.remove('pt-printing');
      setPrinting(false);
    };
    window.addEventListener('afterprint', done, { once: true });
    const t = setTimeout(() => window.print(), 50);
    return () => {
      clearTimeout(t);
      window.removeEventListener('afterprint', done);
      document.body.classList.remove('pt-printing');
    };
  }, [printing]);
  if (!open) return null;
  return (
    <>
      <Dialog
        open
        title={title}
        width={1120}
        primaryText="匯出 PDF"
        primaryDisabled={!sheet}
        onPrimary={() => {
          toast('請在列印視窗選擇「另存為 PDF」', 'info');
          setPrinting(true);
        }}
        onClose={onClose}
      >
        <div className="at-filter">{filters}</div>
        <div className="pt-report-stage at-stage">{sheet ? <AttSheet s={sheet} /> : <div className="pt-report pt-report--empty">請先完成篩選條件</div>}</div>
      </Dialog>
      {printing &&
        sheet &&
        createPortal(
          <div className="pt-print-root">
            <AttSheet s={sheet} />
          </div>,
          document.body,
        )}
    </>
  );
}

/* ======================================================================
 * 報表資料
 * ==================================================================== */
const B = (v: ReactNode): Cell => ({ v, b: true });
const n0 = (n: number) => fmt(n);
const catTotals = (logs: PlantLog[]): [string, ReactNode][] => PLANT_CATS.map((c) => [`${c}總計(${catUnit(c) === '株' ? '棵' : 'm²'})`, n0(logs.filter((l) => l.cat === c).reduce((s, l) => s + l.qty, 0))]);
const catCols = PLANT_CATS.map((c) => ({ title: `${c}(${catUnit(c) === '株' ? '棵' : 'm²'})`, r: true }));
const catVals = (logs: PlantLog[]) => PLANT_CATS.map((c) => n0(logs.filter((l) => l.cat === c).reduce((s, l) => s + l.qty, 0)));
const groupBy = <T,>(arr: T[], key: (t: T) => string) => {
  const m = new Map<string, T[]>();
  arr.forEach((t) => m.set(key(t), [...(m.get(key(t)) ?? []), t]));
  return m;
};

export type Period = '日報表' | '週報表' | '月報表' | '年報表' | '統計年報表';
export const PERIODS: Period[] = ['日報表', '週報表', '月報表', '年報表', '統計年報表'];
/** 切換報表類型時帶入的預設期間 */
export function periodRange(p: Period): { start: string; end: string } {
  if (p === '日報表') return { start: '2026-12-22', end: '2026-12-22' };
  if (p === '週報表') return { start: '2026-12-14', end: '2026-12-20' };
  if (p === '月報表') return { start: '2026-12-01', end: '2026-12-31' };
  if (p === '年報表') return { start: '2026-01-01', end: '2026-12-31' };
  return { start: '2024-01-01', end: '2026-12-31' };
}
const dateText = (p: Period, a: string, b: string) => (p === '年報表' && a.slice(0, 4) === b.slice(0, 4) ? a.slice(0, 4) : p === '統計年報表' ? (a.slice(0, 4) === b.slice(0, 4) ? a.slice(0, 4) : `${a.slice(0, 4)}–${b.slice(0, 4)}`) : periodText(a, b));

/** 每日收工｜種植量、補植量報表 */
export function plantSheet(o: { kind: '種植量' | '補植量'; period: Period; by: 'self' | '廠商' | '縣市'; vendor: string; cities: string[]; start: string; end: string }): Sheet {
  const kind = o.kind === '種植量' ? '新植' : '補植';
  const logs = plantLogs(o.start, o.end).filter(
    (l) => l.kind === kind && (o.by === '縣市' ? o.cities.includes(cityOf(l.siteId)) : o.vendor === '全部' || l.vendor === o.vendor),
  );
  const scope = o.by === 'self' ? o.vendor : o.by === '縣市' ? '縣市' : o.vendor === '全部' ? '廠商' : o.vendor;
  const title = `${o.kind === '種植量' ? '種植' : '補植'}${o.period}－${scope}`;
  const info: [string, ReactNode][] = [['日期', dateText(o.period, o.start, o.end)], ...catTotals(logs)];
  const groupKey = (l: PlantLog) => (o.by === '縣市' ? cityOf(l.siteId) : o.by === '廠商' ? l.vendor : landName(l.siteId));
  const groupTitle = o.by === '縣市' ? '縣市' : o.by === '廠商' ? '廠商' : '土地';

  /* 統計年報表：年份 × 群組 */
  if (o.period === '統計年報表') {
    const rows: (ReactNode | Cell)[][] = [];
    groupBy(logs, (l) => l.date.slice(0, 4)).forEach((list, year) => {
      const groups = [...groupBy(list, groupKey)].sort(([a], [b]) => a.localeCompare(b, 'zh-Hant'));
      groups.forEach(([g, gl], i) => rows.push([...(i === 0 ? [{ v: year, rowSpan: groups.length + 1 }] : []), g, ...catVals(gl)]));
      rows.push([B('合計'), ...catVals(list).map(B)]);
    });
    return { title, info, columns: [{ title: '年份', w: 100 }, { title: groupTitle }, ...catCols], rows };
  }

  /* 補植：逐筆明細 */
  if (o.kind === '補植量') {
    const rows: (ReactNode | Cell)[][] = [];
    const extra = o.by === 'self' ? [] : [{ title: o.by === '縣市' ? '縣市' : '廠商' }];
    groupBy(logs, (l) => l.date).forEach((list, date) => {
      list.forEach((l, i) => rows.push([...(i === 0 ? [{ v: md(date), rowSpan: list.length }] : []), ...(o.by === 'self' ? [] : [o.by === '縣市' ? cityOf(l.siteId) : l.vendor]), landName(l.siteId), l.cat, l.species, l.spec, `${l.qty} ${catUnit(l.cat)}`, l.reason ?? '—']));
    });
    if (rows.length) rows.push([{ v: '合計', colSpan: 5 + extra.length, b: true }, B(`${n0(logs.reduce((s, l) => s + l.qty, 0))} 株`), '—']);
    return { title, info, columns: [{ title: '日期', w: 76 }, ...extra, { title: '土地' }, { title: '類型', w: 64 }, { title: '樹種' }, { title: '規格' }, { title: '數量', w: 80 }, { title: '原因' }], rows };
  }

  /* 種植量：依群組彙總（管理員依廠商時再分土地） */
  const rows: (ReactNode | Cell)[][] = [];
  if (o.by === '廠商') {
    const vendors = o.vendor === '全部' ? VENDORS : [o.vendor];
    vendors.forEach((v) => {
      const vl = logs.filter((l) => l.vendor === v);
      if (!vl.length) return;
      const lands = [...groupBy(vl, (l) => landName(l.siteId))];
      lands.forEach(([land, ll], i) => rows.push([...(i === 0 ? [{ v, rowSpan: lands.length + 1 }] : []), land, ...catVals(ll)]));
      rows.push([B('合計'), ...catVals(vl).map(B)]);
    });
    return { title, info, columns: [{ title: '廠商', w: 160 }, { title: '土地' }, ...catCols], rows };
  }
  [...groupBy(logs, groupKey)].sort(([a], [b]) => a.localeCompare(b, 'zh-Hant')).forEach(([g, gl]) => rows.push([g, ...catVals(gl)]));
  if (rows.length) rows.push([B('合計'), ...catVals(logs).map(B)]);
  return { title, info, columns: [{ title: groupTitle, w: 320 }, ...catCols], rows };
}

/* ---------- 車輛 ---------- */
export type VehicleReport = '車輛出勤明細表' | '車輛出勤統計表' | '車輛里程年報表';
export function vehicleSheet(o: { type: VehicleReport; vendor: string; plate: string; start: string; end: string }): Sheet {
  const all = tripStore.get();
  const scoped = all.filter((t) => (o.vendor === '全部' || t.vendor === o.vendor) && t.date >= o.start && t.date <= o.end);
  const flat = scoped
    .flatMap((t) => t.rows.filter((r) => o.plate === '全部' || r.plate === o.plate).map((r) => ({ t, r, km: tripKm(r) })))
    .sort((a, b) => b.t.date.localeCompare(a.t.date));
  const name = (plate: string) => vehicleByPlate(plate)?.name ?? '—';
  const totalKm = flat.reduce((s, x) => s + x.km, 0);
  const days = new Set(flat.map((x) => x.t.date)).size;
  const plates = new Set(flat.map((x) => x.r.plate));
  const scopeName = o.vendor === '全部' ? '廠商' : o.vendor;

  if (o.type === '車輛出勤明細表') {
    const rows: (ReactNode | Cell)[][] = [];
    groupBy(flat, (x) => x.t.date).forEach((list, date) => {
      list.forEach((x, i) => rows.push([...(i === 0 ? [{ v: md(date), rowSpan: list.length + 1 }] : []), landName(x.t.siteId), name(x.r.plate), x.r.plate, `${fmt(x.r.start ?? 0)} km`, `${fmt(x.r.end ?? 0)} km`, `${fmt(x.km)} km`]));
      rows.push([{ v: '小計', colSpan: 5, b: true }, B(`${fmt(list.reduce((s, x) => s + x.km, 0))} km`)]);
    });
    if (rows.length) rows.push([{ v: '合計', colSpan: 6, b: true }, B(`${fmt(totalKm)} km`)]);
    return {
      title: `車輛出勤明細表－${scopeName}`,
      info: [
        ['期間', periodText(o.start, o.end)],
        ['出勤車次', `${flat.length} 車次`],
        ['總行駛里程', `${fmt(totalKm)} km`],
        ['出勤天數', `${days} 天`],
        ['出勤車輛數', `${plates.size} 台`],
        ['平均每日里程', `${days ? (totalKm / days).toFixed(1) : 0} km`],
      ],
      columns: [{ title: '日期', w: 76 }, { title: '出勤土地' }, { title: '車輛' }, { title: '車牌' }, { title: '起始里程' }, { title: '結束里程' }, { title: '行駛里程' }],
      rows,
    };
  }

  if (o.type === '車輛出勤統計表') {
    const rows: (ReactNode | Cell)[][] = [];
    const vendors = o.vendor === '全部' ? VENDORS : [o.vendor];
    vendors.forEach((v) => {
      const vf = flat.filter((x) => x.t.vendor === v);
      if (!vf.length) return;
      const byPlate = [...groupBy(vf, (x) => x.r.plate)];
      byPlate.forEach(([plate, list], i) => {
        const d = new Set(list.map((x) => x.t.date)).size;
        const km = list.reduce((s, x) => s + x.km, 0);
        rows.push([...(i === 0 ? [{ v, rowSpan: byPlate.length + 1 }] : []), name(plate), plate, `${d} 天`, [...new Set(list.map((x) => landName(x.t.siteId)))].join('、'), `${fmt(km)} km`, `${(km / d).toFixed(1)} km`]);
      });
      rows.push([B('合計'), '', B(`${byPlate.reduce((s, [, l]) => s + new Set(l.map((x) => x.t.date)).size, 0)} 天`), '', B(`${fmt(vf.reduce((s, x) => s + x.km, 0))} km`), '—']);
    });
    return {
      title: `車輛出勤統計表－${scopeName}`,
      info: [
        ['期間', periodText(o.start, o.end)],
        ['出勤車輛數', `${plates.size} 台`],
        ['總行駛里程', `${fmt(totalKm)} km`],
        ['出勤車次', `${flat.length} 車次`],
        ['出勤天數', `${days} 天`],
        ['平均每日里程', `${days ? (totalKm / days).toFixed(1) : 0} km`],
      ],
      columns: [{ title: '廠商', w: 160 }, { title: '車輛', w: 90 }, { title: '車牌', w: 96 }, { title: '出勤天數', w: 88 }, { title: '出勤土地' }, { title: '總行駛里程', w: 110 }, { title: '平均每日里程', w: 110 }],
      rows,
    };
  }

  /* 里程年報表 */
  const year = o.start.slice(0, 4);
  const yearFlat = all
    .filter((t) => (o.vendor === '全部' || t.vendor === o.vendor) && t.date.startsWith(year))
    .flatMap((t) => t.rows.filter((r) => o.plate === '全部' || r.plate === o.plate).map((r) => ({ t, r, km: tripKm(r) })));
  const list = o.vendor === '全部' ? VENDORS.flatMap(vehiclesOf) : vehiclesOf(o.vendor);
  const vs = list.filter((v) => (o.plate === '全部' || v.plate === o.plate) && yearFlat.some((x) => x.r.plate === v.plate));
  const months = Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, '0')}`);
  const sumM = (plate: string | null, m: string) => yearFlat.filter((x) => (!plate || x.r.plate === plate) && x.t.date.startsWith(m)).reduce((s, x) => s + x.km, 0);
  const rows: (ReactNode | Cell)[][] = vs.map((v) => [v.name, v.plate, ...months.map((m) => fmt(sumM(v.plate, m))), B(fmt(months.reduce((s, m) => s + sumM(v.plate, m), 0)))]);
  const yearKm = yearFlat.reduce((s, x) => s + x.km, 0);
  if (rows.length) rows.push([{ v: '合計', colSpan: 2, b: true }, ...months.map((m) => B(fmt(sumM(null, m)))), B(fmt(yearKm))]);
  return {
    title: `車輛里程年報表－${scopeName}`,
    info: [
      ['年度', year],
      ['出勤車輛數', `${vs.length} 台`],
      ['全年總里程', `${fmt(yearKm)} km`],
    ],
    columns: [{ title: '車輛', w: 84 }, { title: '車牌', w: 84 }, ...months.map((_, i) => ({ title: `${i + 1} 月`, r: true })), { title: '合計', r: true, w: 72 }],
    rows,
  };
}

/* ---------- 個人出勤 ---------- */
export type PersonReport = '全員出勤統計表' | '個人出勤明細表';
export function personSheet(o: { type: PersonReport; vendor: string; workerType: string; worker: string; start: string; end: string }): Sheet {
  const roster = rosterOf(o.vendor);
  if (o.type === '全員出勤統計表') {
    const people = roster.filter((w) => o.workerType === '全部工種' || w.type === o.workerType);
    let td = 0, th = 0;
    const tl: Record<string, number> = { 公假: 0, 事假: 0, 病假: 0, 特休: 0, 其他: 0 };
    const rows: (ReactNode | Cell)[][] = people.map((w) => {
      const s = summarize(personDays(o.vendor, w.name, o.start, o.end));
      td += s.days;
      th += s.hours;
      Object.keys(tl).forEach((k) => (tl[k] += s.leave[k] ?? 0));
      const lsum = Object.values(s.leave).reduce((a, b) => a + b, 0);
      return [w.name, w.type, `${s.days} 天`, `${s.hours} 小時`, s.leave.公假, s.leave.事假, s.leave.病假, s.leave.特休, s.leave.其他, `${lsum} 小時`];
    });
    if (rows.length) rows.push([{ v: '合計', colSpan: 2, b: true }, B(`${td} 天`), B(`${fmt(th)} 小時`), B(tl.公假), B(tl.事假), B(tl.病假), B(tl.特休), B(tl.其他), B(`${Object.values(tl).reduce((a, b) => a + b, 0)} 小時`)]);
    return {
      title: `全員出勤統計表－${o.vendor}`,
      info: [
        ['期間', periodText(o.start, o.end)],
        ['人員數', `${people.length} 人`],
        ['總出勤時數', `${fmt(th)} 小時`],
        ...WORKER_TYPES.map((t) => [t, `${people.filter((w) => w.type === t).length} 人`] as [string, ReactNode]),
      ],
      columns: [{ title: '姓名' }, { title: '工種' }, { title: '出勤天數' }, { title: '出勤時數' }, { title: '公假' }, { title: '事假' }, { title: '病假' }, { title: '特休' }, { title: '其他' }, { title: '請假合計' }],
      rows,
      empty: '此期間沒有出勤資料',
    };
  }
  const w = ROSTER.find((x) => x.name === o.worker && x.vendor === o.vendor);
  const list = personDays(o.vendor, o.worker, o.start, o.end);
  const s = summarize(list);
  const lsum = Object.values(s.leave).reduce((a, b) => a + b, 0);
  return {
    title: `個人出勤明細表－${o.worker || '—'}`,
    info: [
      ['期間', periodText(o.start, o.end)],
      ['廠商', o.vendor],
      ['工種', w?.type ?? '—'],
      ['出勤', `${s.days} 天・${s.hours} 小時`],
      ['請假合計', `${lsum} 小時`],
      ['假別明細', Object.entries(s.leave).filter(([, v]) => v).map(([k, v]) => `${k} ${v}`).join('・') || '—'],
    ],
    columns: [{ title: '日期' }, { title: '出勤土地' }, { title: '出勤時數' }, { title: '假別' }, { title: '請假時數' }],
    rows: list.map((d) => [ymd(d.date), d.siteId ? landName(d.siteId) : '—', `${d.hours} 小時`, d.leave?.kind ?? '—', d.leave ? `${d.leave.hours} 小時` : '—']),
    empty: '此期間沒有出勤資料',
  };
}

/** 給列表使用：某廠商在期間內是否有收工資料 */
export const hasCloseouts = (vendor: string) => closeoutStore.get().some((c) => c.vendor === vendor && isSubmitted(c));
