import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Button, DateRangePicker, Dialog, Select, useToast } from '../../components';
import { useAuth } from '../../app/auth';
import { VENDORS } from '../land/data';
import { LANDS, landName, todayIso, useTrees, vendorOf, ymd, type PlantTree } from './data';
import { carbonOf, entryOf, isFilled, useSurveys, type Entry } from './growth';

const PER_PAGE = 5;
const opts = (l: string[]) => l.map((v) => ({ value: v, label: v }));
const sign = (n: number, digits = 0) => `${n > 0 ? '+' : ''}${n.toFixed(digits)}`;

interface ReportRow {
  t: PlantTree;
  records: { date: string; e: Entry }[];
}

function ReportPage({ rows, siteId, range, page, pages, from, to }: { rows: ReportRow[]; siteId: string; range: { start: string; end: string }; page: number; pages: number; from?: string; to?: string }) {
  const days = from && to ? Math.round((new Date(to).getTime() - new Date(from).getTime()) / 86400000) : 0;
  return (
    <div className="pt-report">
      <table>
        <colgroup>
          <col style={{ width: '14%' }} />
          <col style={{ width: '10%' }} />
          <col style={{ width: '12%' }} />
          <col style={{ width: '10%' }} />
          <col style={{ width: '12%' }} />
          <col style={{ width: '10%' }} />
          <col style={{ width: '14%' }} />
          <col style={{ width: '14%' }} />
        </colgroup>
        <tbody>
          <tr>
            <th colSpan={8} className="pt-report__title">
              生長勢報表
            </th>
          </tr>
          <tr>
            <th>日期</th>
            <td colSpan={2}>
              {ymd(range.start)} – {ymd(range.end)}
            </td>
            <th>土地編號</th>
            <td>{siteId}</td>
            <th>土地名稱</th>
            <td colSpan={2}>{landName(siteId)}</td>
          </tr>
          <tr className="pt-report__head">
            <th>樹木編號／區塊編號</th>
            <th>樹種</th>
            <th className="r">調查日期（起-訖）</th>
            <th className="r">株高（cm）</th>
            <th className="r">米徑／地徑（cm）</th>
            <th className="r">冠幅（cm）</th>
            <th className="r">生長狀態（優5-劣1）</th>
            <th className="r">
              碳存吸量（kgCO<sub>2</sub>e）
            </th>
          </tr>
          {rows.map((r) =>
            r.records.map((x, k) => (
              <tr key={r.t.id + x.date}>
                {k === 0 && <td rowSpan={r.records.length}>{r.t.id}</td>}
                {k === 0 && <td rowSpan={r.records.length}>{r.t.species}</td>}
                <td className="r">{ymd(x.date)}</td>
                <td className="r">{x.e.height ?? '—'}</td>
                <td className="r">{x.e.dbh?.toFixed(1) ?? '—'}</td>
                <td className="r">{x.e.crown ?? '—'}</td>
                <td className="r">{x.e.grade ?? '—'}</td>
                <td className="r">{carbonOf(x.e)?.toFixed(1) ?? '—'}</td>
              </tr>
            )),
          )}
          {from && to && from !== to && (
            <>
              <tr>
                <th colSpan={8} className="pt-report__section">
                  成長變化（{ymd(from)} → {ymd(to)}）
                </th>
              </tr>
              <tr className="pt-report__head">
                <th>樹木編號／區塊編號</th>
                <th>樹種</th>
                <th>比較期間</th>
                <th className="r">株高變化（cm）</th>
                <th className="r">米徑／地徑變化（cm）</th>
                <th className="r">冠幅變化（cm）</th>
                <th className="r">生長狀態變化</th>
                <th className="r">
                  碳存吸量變化（kgCO<sub>2</sub>e）
                </th>
              </tr>
              {rows.map((r) => {
                const a = r.records[0]?.e;
                const b = r.records[r.records.length - 1]?.e;
                const ok = a && b && isFilled(a) && isFilled(b);
                return (
                  <tr key={r.t.id + 'diff'}>
                    <td>{r.t.id}</td>
                    <td>{r.t.species}</td>
                    <td>{days} 天</td>
                    <td className="r">{ok ? sign(b.height! - a.height!) : '—'}</td>
                    <td className="r">{ok ? sign(b.dbh! - a.dbh!, 1) : '—'}</td>
                    <td className="r">{ok ? sign(b.crown! - a.crown!) : '—'}</td>
                    <td className="r">{ok ? (a.grade === b.grade ? `持平（${b.grade}）` : `${a.grade} → ${b.grade}`) : '—'}</td>
                    <td className="r">{ok ? sign((carbonOf(b) ?? 0) - (carbonOf(a) ?? 0), 1) : '—'}</td>
                  </tr>
                );
              })}
            </>
          )}
        </tbody>
      </table>
      <p className="pt-report__foot">
        第 {page} 頁／共 {pages} 頁・列印日期 {ymd(todayIso())}
      </p>
    </div>
  );
}

/** 預覽匯出｜生長勢調查報表 */
export function GrowthReportDialog({ open, siteId, onClose }: { open: boolean; siteId: string; onClose: () => void }) {
  const toast = useToast();
  const { user } = useAuth();
  const isVendor = user?.roleKey === 'vendor';
  const trees = useTrees();
  const surveys = useSurveys();
  const [vendor, setVendor] = useState(vendorOf(siteId));
  const [land, setLand] = useState(siteId);
  const [range, setRange] = useState({ start: '2026-10-01', end: '2026-11-30' });
  const [page, setPage] = useState(1);
  const [printing, setPrinting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setLand(siteId);
    setVendor(vendorOf(siteId));
    setPage(1);
  }, [open, siteId]);

  const landOptions = LANDS.filter((l) => vendorOf(l.id) === vendor).map((l) => ({ value: l.id, label: l.name }));
  const picked = useMemo(
    () => surveys.filter((s) => s.siteId === land && s.status === '完成' && s.date >= range.start && s.date <= range.end).sort((a, b) => a.date.localeCompare(b.date)),
    [surveys, land, range],
  );
  const rows: ReportRow[] = useMemo(() => {
    const ts = trees.filter((t) => t.siteId === land);
    return ts.map((t, i) => ({ t, records: picked.map((s) => ({ date: s.date, e: entryOf(s, t, i) })) }));
  }, [trees, land, picked]);
  const pages = Math.max(1, Math.ceil(rows.length / PER_PAGE));
  const from = picked[0]?.date;
  const to = picked[picked.length - 1]?.date;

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

  const exportPdf = () => {
    if (!picked.length) return toast('此期間沒有已完成的調查', 'warning');
    toast('請在列印視窗選擇「另存為 PDF」', 'info');
    setPrinting(true);
  };

  if (!open) return null;
  return (
    <>
      <Dialog open title="預覽匯出" width={1120} primaryText="匯出 PDF" onPrimary={exportPdf} onClose={onClose}>
        <div className="ld-grid pt-report-filter">
          <Select
            label="廠商"
            required
            disabled={isVendor}
            options={opts(VENDORS)}
            value={vendor}
            onChange={(v) => {
              setVendor(v);
              const first = LANDS.find((l) => vendorOf(l.id) === v);
              if (first) setLand(first.id);
              setPage(1);
            }}
          />
          <Select label="報表類型" required options={opts(['生長勢調查報表'])} value="生長勢調查報表" />
          <Select
            label="土地名稱"
            required
            options={landOptions}
            value={land}
            onChange={(v) => {
              setLand(v);
              setPage(1);
            }}
          />
          <DateRangePicker
            label="調查／巡檢期間"
            required
            size="large"
            start={range.start}
            end={range.end}
            onChange={(r) => {
              setRange({ start: r.start ?? range.start, end: r.end ?? range.end });
              setPage(1);
            }}
          />
        </div>
        <div className="pt-report-stage">
          {picked.length ? (
            <ReportPage rows={rows.slice((page - 1) * PER_PAGE, page * PER_PAGE)} siteId={land} range={range} page={page} pages={pages} from={from} to={to} />
          ) : (
            <div className="pt-report pt-report--empty">此期間沒有已完成的生長勢調查，請調整期間。</div>
          )}
        </div>
        {picked.length > 0 && (
          <div className="pt-report-pager">
            <Button variant="text" size="small" leftIcon="keyboard_arrow_left" disabled={page <= 1} onClick={() => setPage(page - 1)}>
              上一頁
            </Button>
            <span>
              {page} ／ {pages}
            </span>
            <Button variant="text" size="small" rightIcon="keyboard_arrow_right" disabled={page >= pages} onClick={() => setPage(page + 1)}>
              下一頁
            </Button>
          </div>
        )}
      </Dialog>
      {printing &&
        createPortal(
          <div className="pt-print-root">
            {Array.from({ length: pages }, (_, k) => (
              <ReportPage key={k} rows={rows.slice(k * PER_PAGE, (k + 1) * PER_PAGE)} siteId={land} range={range} page={k + 1} pages={pages} from={from} to={to} />
            ))}
          </div>,
          document.body,
        )}
    </>
  );
}
