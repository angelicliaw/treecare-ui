import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Button, DateRangePicker, Dialog, Select, useToast } from '../../components';
import { useAuth } from '../../app/auth';
import { VENDORS } from '../land/data';
import { LANDS, landName, todayIso, useTrees, vendorOf, ymd } from './data';
import {
  DAILY_CHECKS,
  PHOTO_CATEGORIES,
  TYPE_LABEL,
  TYPHOON_GROUPS,
  abnormalChecks,
  issueText,
  plantingDamage,
  siteTotals,
  useReports,
  type InspType,
  type Report,
} from './inspection';
import { focusOf } from './inspPhotos';

const opts = (l: string[]) => l.map((v) => ({ value: v, label: v }));
const REPORT_TYPES: Record<string, InspType> = { 日常巡檢報表: 'daily', 防颱巡檢報表: 'typhoon', 災損調查報表: 'disaster' };
const fmtN = (v: unknown, unit: string) => (v == null || v === '' ? '—' : `${Number(v).toLocaleString('en-US')} ${unit}`);
const span = (a: string, b: string) => (b && b !== a ? `${ymd(a)} – ${ymd(b)}` : ymd(a));

function Thumbs({ photos }: { photos: string[] }) {
  return (
    <span className="pt-rep-thumbs">
      {photos.slice(0, 4).map((src, k) => (src ? <img key={k} src={src} alt="" style={{ objectPosition: focusOf(src) }} /> : <i key={k} />))}
      {!photos.length && '—'}
    </span>
  );
}

function Sheet({ r, page, pages }: { r: Report; page: number; pages: number }) {
  const trees = useTrees();
  const sp = (id: string) => trees.find((t) => t.id === id)?.species ?? '—';
  const reviewer = r.history.find((h) => !h.by.includes('（'))?.by ?? '—';
  const info: [string, ReactNode][][] = [
    [
      ['巡檢編號', r.id],
      ['土地名稱', landName(r.siteId)],
      ['巡檢日期', `${span(r.date, r.dateEnd)}${r.time ? ` ${r.time.replace(/\s/g, '')}` : ''}`],
    ],
    [
      ['廠商', r.vendor],
      ['廠商巡檢人員', r.inspector],
      ['TSMC 巡檢人員', r.ownerInspector || '—'],
    ],
    r.type === 'daily'
      ? [
          ['巡檢分區', `${r.zones.map((z) => z.replace('區', '')).join('、')} 區`],
          ['天氣', r.weather],
          ['苗木死亡量', fmtN(r.deadSeedlings, '棵')],
        ]
      : r.type === 'typhoon'
        ? [
            ['巡檢分區', `${r.zones.map((z) => z.replace('區', '')).join('、')} 區`],
            ['颱風名稱', r.typhoonName],
            ['檢查結果', abnormalChecks(r) ? `異常 ${abnormalChecks(r)} 項` : '全部合格'],
          ]
        : [
            ['災害類型', r.disasterType],
            ['災害名稱', r.disasterName],
            ['災害發生日期', ymd(r.occurDate)],
          ],
  ];
  const photoRows = PHOTO_CATEGORIES[r.type].flatMap((c) => (r.photos[c] ?? []).map((p) => ({ c: p.name ? `其他：${p.name}` : c, desc: p.desc, photos: p.photos })));
  const tot = siteTotals(r.siteId);
  const pd = plantingDamage(r);
  const pct = (v: unknown, total: number) => (v == null || !total ? '—' : (Number(v) / total) * 100 < 0.01 && Number(v) > 0 ? '<0.01%' : `${((Number(v) / total) * 100).toFixed(1)}%`);

  return (
    <div className="pt-report pt-report--insp">
      <table>
        <colgroup>
          <col style={{ width: '12%' }} />
          <col style={{ width: '12%' }} />
          <col style={{ width: '10%' }} />
          <col style={{ width: '12%' }} />
          <col style={{ width: '10%' }} />
          <col style={{ width: '14%' }} />
          <col style={{ width: '12%' }} />
          <col style={{ width: '18%' }} />
        </colgroup>
        <tbody>
          <tr>
            <th colSpan={8} className="pt-report__title">
              {TYPE_LABEL[r.type]}報表
            </th>
          </tr>
          {info.map((row, i) => (
            <tr key={i}>
              <th>{row[0][0]}</th>
              <td colSpan={2}>{row[0][1]}</td>
              <th>{row[1][0]}</th>
              <td colSpan={2}>{row[1][1]}</td>
              <th>{row[2][0]}</th>
              <td>{row[2][1]}</td>
            </tr>
          ))}

          {r.type === 'daily' && (
            <>
              <tr>
                <th colSpan={8} className="pt-report__section">
                  調查項目
                </th>
              </tr>
              <tr className="pt-report__head">
                <th>類別</th>
                <th>結果</th>
                <th colSpan={2}>備註</th>
                <th>類別</th>
                <th>結果</th>
                <th colSpan={2}>備註</th>
              </tr>
              {[0, 2].map((k) => (
                <tr key={k}>
                  {DAILY_CHECKS.slice(k, k + 2).map((c) => [
                    <td key={c.key + 'a'}>{c.label}</td>,
                    <td key={c.key + 'b'} className={r.checks[c.key]?.result === '異常' ? 'is-red' : ''}>
                      {r.checks[c.key]?.result ?? '—'}
                    </td>,
                    <td key={c.key + 'c'} colSpan={2}>
                      {r.checks[c.key]?.note || '—'}
                    </td>,
                  ])}
                </tr>
              ))}
            </>
          )}

          {r.type === 'typhoon' && (
            <>
              <tr>
                <th colSpan={8} className="pt-report__section">
                  調查項目
                </th>
              </tr>
              <tr className="pt-report__head">
                <th>類別</th>
                <th colSpan={4}>檢查項目</th>
                <th>結果</th>
                <th colSpan={2}>備註</th>
              </tr>
              {TYPHOON_GROUPS.map((g) =>
                g.items.map((it, k) => (
                  <tr key={it.key}>
                    {k === 0 && <td rowSpan={g.items.length}>{g.title}</td>}
                    <td colSpan={4}>
                      {it.label}：{it.desc}
                    </td>
                    <td className={r.checks[it.key]?.result === '異常' ? 'is-red' : ''}>{r.checks[it.key]?.result ?? '—'}</td>
                    <td colSpan={2}>{r.checks[it.key]?.note || '—'}</td>
                  </tr>
                )),
              )}
            </>
          )}

          {r.type === 'disaster' && (
            <>
              <tr>
                <th colSpan={8} className="pt-report__section">
                  損害調查
                </th>
              </tr>
              <tr className="pt-report__head">
                <th>類別</th>
                <th className="r">現況總量</th>
                <th>損害項目</th>
                <th className="r">損害數量</th>
                <th className="r">受損比例</th>
                <th colSpan={2}>原因</th>
                <th>改善期程</th>
              </tr>
              {(
                [
                  ['基地概況', fmtN(tot.area, 'm²'), [['積水', r.damage.site.water, 'm²', tot.area], ['覆沙', r.damage.site.sand, 'm²', tot.area], ['其他', r.damage.site.other, 'm²', tot.area]], r.damage.site],
                  ['圍籬', fmtN(tot.fence, 'm'), [['倒伏', r.damage.fence.fall, 'm', tot.fence], ['覆沙', r.damage.fence.sand, 'm', tot.fence], ['其他', r.damage.fence.other, 'm', tot.fence]], r.damage.fence],
                  ['植栽', fmtN(tot.planting, '棵'), [['倒伏', pd.倒伏, '棵', tot.planting], ['壓損', pd.壓損, '棵', tot.planting], ['覆沙', pd.覆沙, '棵', tot.planting], ['其他', pd.其他, '棵', tot.planting]], r.damage.planting],
                  ['水寶盆', fmtN(tot.pot, '個'), [['壓損', r.damage.pot.crush, '個', tot.pot], ['覆沙', r.damage.pot.sand, '個', tot.pot], ['遺失', r.damage.pot.lost, '個', tot.pot], ['其他', r.damage.pot.other, '個', tot.pot]], r.damage.pot],
                ] as [string, string, [string, unknown, string, number][], Record<string, unknown>][]
              ).map(([cat, total, items, b]) =>
                items.map(([name, v, unit, t], k) => {
                  const p = b.period as { start: string; end: string } | undefined;
                  return (
                    <tr key={cat + k}>
                      {k === 0 && <td rowSpan={items.length}>{cat}</td>}
                      {k === 0 && (
                        <td rowSpan={items.length} className="r">
                          {total}
                        </td>
                      )}
                      <td>{name}</td>
                      <td className="r">{fmtN(v, unit)}</td>
                      <td className="r">{pct(v, t)}</td>
                      {k === 0 && (
                        <td rowSpan={items.length} colSpan={2}>
                          {String(b.cause || '—')}
                        </td>
                      )}
                      {k === 0 && <td rowSpan={items.length}>{p?.start ? span(p.start, p.end) : '—'}</td>}
                    </tr>
                  );
                }),
              )}
            </>
          )}

          <tr>
            <th colSpan={8} className="pt-report__section">
              影像記錄
            </th>
          </tr>
          <tr className="pt-report__head">
            <th colSpan={2}>類別</th>
            <th colSpan={4}>說明</th>
            <th colSpan={2}>影像</th>
          </tr>
          {photoRows.length ? (
            photoRows.map((p, i) => (
              <tr key={i}>
                <td colSpan={2}>{p.c}</td>
                <td colSpan={4}>{p.desc}</td>
                <td colSpan={2}>
                  <Thumbs photos={p.photos} />
                </td>
              </tr>
            ))
          ) : (
            <tr>
              <td colSpan={8}>—</td>
            </tr>
          )}

          {r.type !== 'typhoon' && (
            <>
              <tr>
                <th colSpan={8} className="pt-report__section">
                  異常樹木（共 {r.abnormal.length} 棵）
                </th>
              </tr>
              <tr className="pt-report__head">
                <th colSpan={2}>樹木編號</th>
                <th>樹種</th>
                <th>狀態</th>
                <th colSpan={2}>{r.type === 'disaster' ? '損害類型' : '異常項目'}</th>
                <th colSpan={2}>影像</th>
              </tr>
              {r.abnormal.length ? (
                r.abnormal.map((t) => (
                  <tr key={t.treeId}>
                    <td colSpan={2}>{t.treeId}</td>
                    <td>{sp(t.treeId)}</td>
                    <td className={t.status !== '需觀察' ? 'is-red' : ''}>{t.status}</td>
                    <td colSpan={2}>{r.type === 'disaster' ? t.issues.join('、') : issueText(t.issues)}</td>
                    <td colSpan={2}>
                      <Thumbs photos={t.photos} />
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={8}>無異常樹木</td>
                </tr>
              )}
            </>
          )}

          <tr>
            <th colSpan={8} className="pt-report__section">
              簽核
            </th>
          </tr>
          <tr>
            <th>廠商簽名</th>
            <td colSpan={2}>{r.signature?.image ? <img src={r.signature.image} alt="" className="pt-rep-sign" /> : r.inspector}</td>
            <th>簽名時間</th>
            <td colSpan={2}>{r.signature?.time ?? '—'}</td>
            <th>審核人員</th>
            <td>{reviewer}</td>
          </tr>
        </tbody>
      </table>
      <p className="pt-report__foot">
        第 {page} 頁／共 {pages} 頁・列印日期 {ymd(todayIso())}
      </p>
    </div>
  );
}

/** 預覽匯出｜日常巡檢、防颱巡檢、災損調查報表（每份報告一頁） */
export function InspReportDialog({ open, siteId, onClose }: { open: boolean; siteId: string; onClose: () => void }) {
  const toast = useToast();
  const { user } = useAuth();
  const isVendor = user?.roleKey === 'vendor';
  const reports = useReports();
  const [vendor, setVendor] = useState(vendorOf(siteId));
  const [kind, setKind] = useState('日常巡檢報表');
  const [land, setLand] = useState(siteId);
  const [range, setRange] = useState({ start: '2026-10-01', end: '2026-12-31' });
  const [page, setPage] = useState(1);
  const [printing, setPrinting] = useState(false);
  useEffect(() => {
    if (!open) return;
    setLand(siteId);
    setVendor(vendorOf(siteId));
    setPage(1);
  }, [open, siteId]);

  const list = useMemo(
    () => reports.filter((r) => r.siteId === land && r.type === REPORT_TYPES[kind] && r.status === '已送出' && r.date >= range.start && r.date <= range.end).sort((a, b) => a.date.localeCompare(b.date)),
    [reports, land, kind, range],
  );
  const cur = list[Math.min(page, list.length) - 1];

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
        title="預覽匯出"
        width={1120}
        primaryText="匯出 PDF"
        onPrimary={() => {
          if (!list.length) return toast('此期間沒有已送出的報告', 'warning');
          toast('請在列印視窗選擇「另存為 PDF」', 'info');
          setPrinting(true);
        }}
        onClose={onClose}
      >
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
          <Select label="報表類型" required options={opts(Object.keys(REPORT_TYPES))} value={kind} onChange={(k) => (setKind(k), setPage(1))} />
          <Select label="土地名稱" required options={LANDS.filter((l) => vendorOf(l.id) === vendor).map((l) => ({ value: l.id, label: l.name }))} value={land} onChange={(v) => (setLand(v), setPage(1))} />
          <DateRangePicker
            label="調查／巡檢期間"
            required
            size="large"
            start={range.start}
            end={range.end}
            onChange={(v) => (setRange({ start: v.start ?? range.start, end: v.end ?? range.end }), setPage(1))}
          />
        </div>
        <div className="pt-report-stage">{cur ? <Sheet r={cur} page={page} pages={list.length} /> : <div className="pt-report pt-report--empty">此期間沒有已送出的{kind.replace('報表', '')}報告，請調整條件。</div>}</div>
        {list.length > 1 && (
          <div className="pt-report-pager">
            <Button variant="text" size="small" leftIcon="keyboard_arrow_left" disabled={page <= 1} onClick={() => setPage(page - 1)}>
              上一份
            </Button>
            <span>
              {page} ／ {list.length}
            </span>
            <Button variant="text" size="small" rightIcon="keyboard_arrow_right" disabled={page >= list.length} onClick={() => setPage(page + 1)}>
              下一份
            </Button>
          </div>
        )}
      </Dialog>
      {printing &&
        createPortal(
          <div className="pt-print-root">
            {list.map((r, k) => (
              <Sheet key={r.id} r={r} page={k + 1} pages={list.length} />
            ))}
          </div>,
          document.body,
        )}
    </>
  );
}

