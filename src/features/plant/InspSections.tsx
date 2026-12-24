import { useState, type ReactNode } from 'react';
import { Button, Card, Collapse, Data, Table, Tag, Timeline, type TableColumn } from '../../components';
import { treePhoto } from '../map/data';
import { landName, useTrees, ymd } from './data';
import {
  DAILY_CHECKS,
  IMPROVE_COLOR,
  PHOTO_CATEGORIES,
  REPORT_COLOR,
  TREE_STATUS_COLOR,
  TYPE_LABEL,
  TYPHOON_GROUPS,
  abnormalChecks,
  issueText,
  photoCount,
  plantingDamage,
  reportTitle,
  siteTotals,
  type AbnormalTree,
  type Report,
} from './inspection';
import { PhotoButton, PhotoViewer } from './InspWidgets';

export const RESULT_COLOR: Record<string, 'success' | 'error' | 'inactive'> = { 正常: 'success', 合格: 'success', 異常: 'error', 不適用: 'inactive' };
const range = (a: string, b: string) => (b && b !== a ? `${ymd(a)} – ${ymd(b)}` : ymd(a));
const n = (v: unknown, unit: string) => (v == null || v === '' ? '—' : `${Number(v).toLocaleString('en-US')} ${unit}`);

/* ---------- 頂部摘要列 ---------- */
export function SummaryBar({ r, tags }: { r: Report; tags?: ReactNode }) {
  return (
    <Card className="pt-summary">
      <span className="pt-summary__title">{reportTitle(r)}</span>
      <span className="ld-spacer" />
      {tags ?? (
        <>
          {r.type !== 'disaster' && <Tag color={abnormalChecks(r) ? 'error' : 'success'}>{r.type === 'typhoon' ? `異常 ${abnormalChecks(r)} 項` : `異常項目 ${abnormalChecks(r)} 項`}</Tag>}
          <Tag color="inactive">影像 {photoCount(r)} 張</Tag>
          {r.type !== 'typhoon' && <Tag color={r.abnormal.length ? 'warning' : 'inactive'}>異常樹木 {r.abnormal.length} 棵</Tag>}
        </>
      )}
    </Card>
  );
}

export function StatusTags({ r }: { r: Report }) {
  return (
    <>
      <Tag color={REPORT_COLOR[r.status]}>{r.status === '退回' ? '退回修正' : r.status}</Tag>
      {r.fixes && r.status === '退回' && <Tag color="error">需修正 {Object.keys(r.fixes).length} 項</Tag>}
      {r.improve && <Tag color={IMPROVE_COLOR[r.improve.status]}>{r.improve.items.length && r.improve.status !== '無需改善' ? `${r.improve.status} ${r.improve.items.length}` : r.improve.status}</Tag>}
    </>
  );
}

/* ---------- 區塊外框 ---------- */
export function Block({ title, extra, onEdit, children }: { title: ReactNode; extra?: ReactNode; onEdit?: () => void; children: ReactNode }) {
  return (
    <section className="pt-sec">
      <div className="pt-sec__head">
        <h3>{title}</h3>
        {extra}
        <span className="ld-spacer" />
        {onEdit && (
          <Button variant="text" size="small" onClick={onEdit}>
            編輯
          </Button>
        )}
      </div>
      {children}
    </section>
  );
}

/* ---------- 基本資訊 ---------- */
export type FieldRender = (key: string, node: ReactNode) => ReactNode;
export function basicFields(r: Report): { key: string; label: string; value: ReactNode }[] {
  const common = [
    { key: 'type', label: '巡檢類型', value: TYPE_LABEL[r.type] },
    { key: 'land', label: '土地名稱', value: landName(r.siteId) },
    { key: 'zones', label: '巡檢分區', value: r.zones.length ? `${r.zones.map((z) => z.replace('區', '')).join('、')} 區` : '—' },
  ];
  const people = [
    { key: 'vendor', label: '廠商', value: r.vendor },
    { key: 'inspector', label: '廠商巡檢人員', value: r.inspector || '—' },
    { key: 'ownerInspector', label: 'TSMC 巡檢人員', value: r.ownerInspector || '—' },
  ];
  const when = [
    { key: 'date', label: '巡檢日期', value: range(r.date, r.dateEnd) },
    { key: 'time', label: '巡檢時段', value: r.time || '—' },
  ];
  if (r.type === 'daily')
    return [...common, ...when, { key: 'weather', label: '天氣', value: r.weather || '—' }, ...people, { key: 'deadSeedlings', label: '苗木死亡量', value: n(r.deadSeedlings, '棵') }];
  if (r.type === 'typhoon') return [...common, { key: 'typhoonName', label: '颱風名稱', value: r.typhoonName || '—' }, ...when, ...people];
  return [
    ...common,
    { key: 'disasterType', label: '災害類型', value: r.disasterType || '—' },
    { key: 'disasterName', label: '災害名稱', value: r.disasterName || '—' },
    { key: 'occurDate', label: '災害發生日期', value: ymd(r.occurDate) },
    ...when,
    ...people,
  ];
}
export function BasicSection({ r, onEdit, render }: { r: Report; onEdit?: () => void; render?: FieldRender }) {
  return (
    <Block title="基本資訊" onEdit={onEdit}>
      <div className="ld-grid ld-grid--3 pt-basic">
        {basicFields(r).map((f) => (render ? <div key={f.key}>{render(f.key, <Data label={f.label} value={f.value} />)}</div> : <Data key={f.key} label={f.label} value={f.value} />))}
      </div>
      {r.note && <Data label="備註" value={r.note} />}
    </Block>
  );
}

/* ---------- 調查項目 ---------- */
function CheckCell({ label, c }: { label: string; c?: { result: string; note: string } }) {
  return (
    <div className="pt-check-cell">
      <span className="pt-check-cell__label">{label}</span>
      {c?.result ? <Tag color={RESULT_COLOR[c.result]}>{c.result}</Tag> : <span className="ld-muted">未填寫</span>}
      {c?.note && <span className="pt-check-cell__note">備註：{c.note}</span>}
    </div>
  );
}
export function ChecksSection({ r, onEdit }: { r: Report; onEdit?: () => void }) {
  if (r.type === 'disaster') return <DamageSection r={r} onEdit={onEdit} />;
  return (
    <Block title="調查項目" onEdit={onEdit}>
      {r.type === 'daily' ? (
        <div className="pt-check-grid pt-check-grid--4">
          {DAILY_CHECKS.map((it) => (
            <CheckCell key={it.key} label={it.label} c={r.checks[it.key]} />
          ))}
        </div>
      ) : (
        <div className="pt-check-groups">
          {TYPHOON_GROUPS.map((g) => (
            <div key={g.title} className="pt-check-group">
              <span className="pt-check-group__title">{g.title}</span>
              <div className="pt-check-grid pt-check-grid--4">
                {g.items.map((it) => (
                  <CheckCell key={it.key} label={it.label} c={r.checks[it.key]} />
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </Block>
  );
}

/* ---------- 災損：基地概況＋調查項目 ---------- */
export function DamageSection({ r, onEdit, onEditSite }: { r: Report; onEdit?: () => void; onEditSite?: () => void }) {
  const tot = siteTotals(r.siteId);
  const pd = plantingDamage(r);
  const d = r.damage;
  const pct = (v: unknown, total: number) => (v == null || v === '' || !total ? '—' : (Number(v) / total) * 100 < 0.01 && Number(v) > 0 ? '<0.01%' : `${((Number(v) / total) * 100).toFixed(1)}%`);
  const per = (b: { period?: unknown }) => {
    const p = b.period as { start: string; end: string } | undefined;
    return p?.start ? range(p.start, p.end) : '—';
  };
  const rows: { cat: string; total: string; items: [string, unknown, string, number][]; cause: string; period: string }[] = [
    { cat: '基地概況', total: n(tot.area, 'm²'), items: [['積水', d.site.water, 'm²', tot.area], ['覆沙', d.site.sand, 'm²', tot.area], [`其他${d.site.otherNote ? `（${d.site.otherNote}）` : ''}`, d.site.other, 'm²', tot.area]], cause: String(d.site.cause || '—'), period: per(d.site) },
    { cat: '圍籬', total: n(tot.fence, 'm'), items: [['倒伏', d.fence.fall, 'm', tot.fence], ['覆沙', d.fence.sand, 'm', tot.fence], [`其他${d.fence.otherNote ? `（${d.fence.otherNote}）` : ''}`, d.fence.other, 'm', tot.fence]], cause: String(d.fence.cause || '—'), period: per(d.fence) },
    { cat: '植栽', total: n(tot.planting, '棵'), items: [['倒伏', pd.倒伏, '棵', tot.planting], ['壓損', pd.壓損, '棵', tot.planting], ['覆沙', pd.覆沙, '棵', tot.planting], ['其他', pd.其他, '棵', tot.planting]], cause: String(d.planting.cause || '—'), period: per(d.planting) },
    {
      cat: '水寶盆',
      total: n(tot.pot, '個'),
      items: [['壓損', d.pot.crush, '個', tot.pot], ['覆沙', d.pot.sand, '個', tot.pot], ['遺失', d.pot.lost, '個', tot.pot], [`其他${d.pot.otherNote ? `（${d.pot.otherNote}）` : ''}`, d.pot.other, '個', tot.pot]],
      cause: String(d.pot.cause || '—'),
      period: per(d.pot),
    },
  ];
  return (
    <Block title="損害調查" onEdit={onEdit ?? onEditSite}>
      <table className="ld-mini-table pt-damage">
        <thead>
          <tr>
            <th>類別</th>
            <th className="r">現況總量</th>
            <th>損害項目</th>
            <th className="r">損害數量</th>
            <th className="r">受損比例</th>
            <th>原因</th>
            <th>改善期程</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) =>
            row.items.map(([name, v, unit, total], k) => (
              <tr key={row.cat + k}>
                {k === 0 && <td rowSpan={row.items.length}>{row.cat}</td>}
                {k === 0 && (
                  <td rowSpan={row.items.length} className="r">
                    {row.total}
                  </td>
                )}
                <td>{name}</td>
                <td className="r">{n(v, unit)}</td>
                <td className="r">{pct(v, total)}</td>
                {k === 0 && <td rowSpan={row.items.length}>{row.cause}</td>}
                {k === 0 && <td rowSpan={row.items.length}>{row.period}</td>}
              </tr>
            )),
          )}
        </tbody>
      </table>
    </Block>
  );
}

/* ---------- 影像記錄 ---------- */
export function PhotosSection({ r, onEdit }: { r: Report; onEdit?: () => void }) {
  const [view, setView] = useState<{ title: string; photos: string[] } | null>(null);
  const cats = PHOTO_CATEGORIES[r.type];
  const filled = cats.filter((c) => (r.photos[c] ?? []).length);
  return (
    <Block title="影像記錄" onEdit={onEdit}>
      {filled.length ? (
        <Collapse
          defaultOpen={filled.slice(0, 2)}
          items={cats.map((c) => ({
            key: c,
            title: `${c}${(r.photos[c] ?? []).length ? `（${r.photos[c].length}）` : ''}`,
            content: (r.photos[c] ?? []).length ? (
              <ul className="pt-photo-list">
                {r.photos[c].map((p, i) => (
                  <li key={i}>
                    <span>{p.name ? `${p.name}：${p.desc}` : p.desc}</span>
                    <span className="ld-spacer" />
                    {p.photos.length ? (
                      <Button size="small" variant="outlined" onClick={() => setView({ title: `${c}　${p.name ?? ''}${p.desc}`, photos: p.photos })}>
                        查看圖片（{p.photos.length}）
                      </Button>
                    ) : (
                      <span className="ld-muted">未上傳</span>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="ld-muted pt-pad">無紀錄</p>
            ),
          }))}
        />
      ) : (
        <p className="ld-muted">尚無影像記錄</p>
      )}
      <PhotoViewer open={!!view} title={view?.title ?? ''} photos={view?.photos ?? []} onClose={() => setView(null)} />
    </Block>
  );
}

/* ---------- 異常樹木 ---------- */
export function AbnormalSection({
  r,
  onEdit,
  tone,
  extraColumn,
  photoCell,
  footer,
}: {
  r: Report;
  onEdit?: () => void;
  tone?: (t: AbnormalTree) => 'error' | undefined;
  extraColumn?: TableColumn<AbnormalTree>;
  photoCell?: (t: AbnormalTree, view: () => void) => ReactNode;
  footer?: ReactNode;
}) {
  const trees = useTrees();
  const [view, setView] = useState<AbnormalTree | null>(null);
  const sp = (id: string) => trees.find((t) => t.id === id);
  const columns: TableColumn<AbnormalTree>[] = [
    { key: 'id', title: '樹木編號', width: 168, render: (t) => t.treeId },
    { key: 'sp', title: '樹種', width: 104, render: (t) => sp(t.treeId)?.species ?? '—' },
    { key: 'st', title: '狀態', width: 128, render: (t) => <Tag color={TREE_STATUS_COLOR[t.status] ?? 'warning'}>{t.status}</Tag> },
    { key: 'is', title: r.type === 'disaster' ? '損害類型' : '異常項目', render: (t) => (r.type === 'disaster' ? t.issues.join('、') || '—' : issueText(t.issues)) },
    {
      key: 'ph',
      title: '影像記錄',
      width: 132,
      render: (t) => (photoCell ? photoCell(t, () => setView(t)) : <PhotoButton photos={t.photos} onView={() => setView(t)} />),
    },
    ...(extraColumn ? [extraColumn] : []),
  ];
  if (r.type === 'typhoon') return null;
  return (
    <Block title="異常樹木" extra={<span className="pt-block__sub">共 {r.abnormal.length} 棵</span>} onEdit={onEdit}>
      <Table columns={columns} data={r.abnormal} rowKey={(t) => t.treeId} rowTone={tone} empty={<span className="ld-muted">無異常樹木</span>} />
      {footer}
      <PhotoViewer
        open={!!view}
        title={view ? `${view.treeId}　${r.type === 'disaster' ? view.issues.join('、') : issueText(view.issues)}` : ''}
        photos={view?.photos ?? []}
        fallback={view && sp(view.treeId) ? treePhoto(sp(view.treeId)!) : undefined}
        onClose={() => setView(null)}
      />
    </Block>
  );
}

/* ---------- 審核歷程 ---------- */
export function HistorySection({ r }: { r: Report }) {
  if (!r.history.length) return null;
  return (
    <Block title="審核歷程">
      <Timeline items={r.history.map((h) => ({ label: h.title, time: `${h.time}・${h.by}${h.note ? `｜${h.note}` : ''}` }))} />
    </Block>
  );
}

/* ---------- 改善項目（唯讀） ---------- */
export function ImproveSection({ r }: { r: Report }) {
  const [view, setView] = useState<{ title: string; photos: string[] } | null>(null);
  if (!r.improve?.items.length) return null;
  return (
    <Block title={`改善項目（${r.improve.items.length}）`} extra={<Tag color={IMPROVE_COLOR[r.improve.status]}>{r.improve.status}</Tag>}>
      <div className="pt-improve-list">
        {r.improve.items.map((it) => (
          <div key={it.key} className="pt-improve pt-improve--read">
            <div className="pt-improve__head">
              <b>
                {it.source}｜{it.title}
              </b>
              <span className="ld-spacer" />
              <span className="ld-muted">期限 {ymd(it.due)}</span>
            </div>
            <div className="pt-improve__cols">
              <Data layout="column" label="改善要求" value={it.requirement} />
              <div>
                <Data layout="column" label="改善回報" value={it.reply || '尚未回報'} />
                {it.photos.length > 0 && (
                  <Button size="small" variant="outlined" onClick={() => setView({ title: `${it.source}｜${it.title}`, photos: it.photos })} className="pt-mt8">
                    查看（{it.photos.length}）
                  </Button>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
      <PhotoViewer open={!!view} title={view?.title ?? ''} photos={view?.photos ?? []} onClose={() => setView(null)} />
    </Block>
  );
}

/** 完整報告（快速檢視／檢視頁） */
export function ReportBody({ r, onEdit }: { r: Report; onEdit?: (step: number) => void }) {
  const steps = r.type === 'disaster' ? { basic: 0, checks: 2, photos: 3, abnormal: 4 } : { basic: 0, checks: 1, photos: 2, abnormal: 3 };
  return (
    <Card className="pt-report-body">
      <BasicSection r={r} onEdit={onEdit && (() => onEdit(steps.basic))} />
      <ChecksSection r={r} onEdit={onEdit && (() => onEdit(r.type === 'disaster' ? 1 : steps.checks))} />
      <PhotosSection r={r} onEdit={onEdit && (() => onEdit(steps.photos))} />
      <AbnormalSection r={r} onEdit={onEdit && (() => onEdit(steps.abnormal))} />
    </Card>
  );
}
