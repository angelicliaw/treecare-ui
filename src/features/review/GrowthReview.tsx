import { useMemo, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { Alert, Button, Card, Checkbox, Data, Dialog, PageTitle, Pagination, Table, Tag, Textarea, useToast, type TableColumn } from '../../components';
import { landName, useTrees } from '../plant/data';
import { GRADE_COLOR, GRADE_LABEL, carbonOf, entryOf, surveyStore, useSurveys, type Entry, type Survey } from '../plant/growth';
import { PhotoDialog, type Row } from '../plant/GrowthPages';
import { nowText, ymd } from './common';

export type GrowthReviewState = '待審批' | '已退回' | '已審批';
export function growthState(s: Survey): GrowthReviewState | null {
  if (s.status === '草稿') return null;
  if (s.status === '退回') return '已退回';
  return s.approvedAt ? '已審批' : '待審批';
}
export const GROWTH_STATE_COLOR = { 待審批: 'warning', 已退回: 'error', 已審批: 'success' } as const;

/** 對照調查：同一塊土地、這次之前最近一次完成的調查 */
const previousOf = (s: Survey, all: Survey[]) => all.filter((x) => x.siteId === s.siteId && x.status === '完成' && x.date < s.date).sort((a, b) => b.date.localeCompare(a.date))[0];

/* ======================================================================
 * 生長勢調查審批
 * ==================================================================== */
export function GrowthReviewPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const surveys = useSurveys();
  const trees = useTrees();
  const s = surveys.find((x) => x.id === id);
  const [checked, setChecked] = useState<string[]>([]);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [photo, setPhoto] = useState<Row | null>(null);
  const [ret, setRet] = useState(false);
  const [approve, setApprove] = useState(false);
  const siteTrees = useMemo(() => (s ? trees.filter((t) => t.siteId === s.siteId) : []), [s, trees]);
  if (!s) return <Navigate to="/review/growth" replace />;
  const state = growthState(s);
  if (!state) return <Navigate to="/review/growth" replace />;
  const editable = state === '待審批';
  const prev = previousOf(s, surveys);
  const rows: (Row & { p: Entry | null })[] = siteTrees.map((t, i) => ({ t, i, e: entryOf(s, t, i), p: prev ? entryOf(prev, t, i) : null }));
  const paged = rows.slice((page - 1) * pageSize, page * pageSize);
  const returned = new Set(s.returnedTrees ?? []);
  const toggle = (id: string) => setChecked((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]));
  const pageIds = paged.map((r) => r.t.id);
  const allOnPage = pageIds.length > 0 && pageIds.every((id) => checked.includes(id));

  const pair = (v: number | null | undefined, p: number | null | undefined, digits = 0) => (
    <span className="rv-pair">
      <b>{v == null ? '—' : v.toFixed(digits)}</b>
      {p != null && <small>{p.toFixed(digits)}</small>}
    </span>
  );
  /** 與上次差異超過 8% 標黃，方便判斷是否退回 */
  const jump = (v: number | null | undefined, p: number | null | undefined) => v != null && p != null && p > 0 && Math.abs(v - p) / p > 0.08;

  const columns: TableColumn<Row & { p: Entry | null }>[] = [
    ...(editable
      ? [
          {
            key: 'ck',
            title: <Checkbox checked={allOnPage} onChange={(v) => setChecked((c) => (v ? [...new Set([...c, ...pageIds])] : c.filter((x) => !pageIds.includes(x))))} />,
            width: 48,
            render: (r: Row) => <Checkbox checked={checked.includes(r.t.id)} onChange={() => toggle(r.t.id)} />,
          },
        ]
      : []),
    { key: 'i', title: '序號', width: 64, render: (r) => r.i + 1 },
    { key: 'id', title: '樹木編號', width: 156, render: (r) => r.t.id },
    { key: 'h', title: '株高（cm）', width: 130, render: (r) => <span className={jump(r.e.height, r.p?.height) ? 'rv-jump' : ''}>{pair(r.e.height, r.p?.height)}</span> },
    { key: 'd', title: '米徑／地徑（cm）', width: 150, render: (r) => <span className={jump(r.e.dbh, r.p?.dbh) ? 'rv-jump' : ''}>{pair(r.e.dbh, r.p?.dbh, 1)}</span> },
    { key: 'c', title: '冠幅（cm）', width: 130, render: (r) => <span className={jump(r.e.crown, r.p?.crown) ? 'rv-jump' : ''}>{pair(r.e.crown, r.p?.crown)}</span> },
    {
      key: 'g',
      title: '生長狀態',
      width: 150,
      render: (r) =>
        r.e.grade ? (
          <span className="rv-pair">
            <Tag color={GRADE_COLOR[r.e.grade]}>{`${GRADE_LABEL[r.e.grade]} ${r.e.grade}`}</Tag>
            {r.p?.grade ? <small>{`${GRADE_LABEL[r.p.grade]} ${r.p.grade}`}</small> : null}
          </span>
        ) : (
          '—'
        ),
    },
    {
      key: 'co2',
      title: (
        <>
          碳存吸量（kgCO<sub>2</sub>e）
        </>
      ),
      width: 160,
      render: (r) => pair(carbonOf(r.e), r.p ? carbonOf(r.p) : null, 1),
    },
    {
      key: 'p',
      title: '影像記錄',
      width: 120,
      sticky: 'right',
      render: (r) =>
        r.e.photos ? (
          <Button size="small" variant="outlined" leftIcon="hugeicons:view" onClick={() => setPhoto(r)}>
            查看（{r.e.photos}）
          </Button>
        ) : (
          '—'
        ),
    },
  ];

  return (
    <>
      <PageTitle
        title={s.id}
        back={{ label: '返回審核管理', onClick: () => navigate('/review/growth') }}
        actions={
          editable && (
            <>
              <Button variant="outlined" className="rv-btn-danger" leftIcon="hugeicons:arrow-turn-backward" disabled={!checked.length} onClick={() => setRet(true)}>
                退回{checked.length ? `（${checked.length} 棵）` : ''}
              </Button>
              <Button disabled={checked.length > 0} onClick={() => setApprove(true)}>
                審批通過
              </Button>
            </>
          )
        }
      />
      <div className="pt-detail">
        {state === '已退回' && s.returnNote && (
          <Alert type="error" title={`已退回 ${s.returnedTrees?.length ?? 0} 棵，等待廠商修正`}>
            {s.returnNote}
          </Alert>
        )}
        {editable && <p className="rv-intro rv-intro--page">勾選數值有疑慮的樹木後點「退回」；全部無誤請點「審批通過」。黃色數值代表與上次調查差異超過 8%。</p>}
        <Card className="pt-block">
          <div className="pt-block__head">
            <h2>調查資訊</h2>
            <Tag color={GROWTH_STATE_COLOR[state]} dot={false} size="small" className="pt-head-tag">
              {state}
            </Tag>
          </div>
          <div className="ld-grid ld-grid--3">
            <Data label="調查編號" value={s.id} />
            <Data label="土地編號" value={s.siteId} />
            <Data label="土地名稱" value={landName(s.siteId)} />
            <Data label="廠商名稱" value={s.vendor} />
            <Data label="調查日期" value={ymd(s.date)} />
            <Data label="廠商調查人員" value={s.surveyors} />
            <Data label="對照調查" value={prev ? `${prev.id}（${ymd(prev.date)}）` : '—（第一次調查）'} />
            {s.approvedAt && <Data label="審批時間" value={s.approvedAt} />}
          </div>
        </Card>
        <Card className="pt-block">
          <div className="pt-block__head">
            <h2>樹木列表</h2>
            <span className="pt-block__sub">
              共調查 {rows.length} 棵{prev ? `・灰色數字為上次調查（${ymd(prev.date)}）數值` : ''}
              {editable ? `・已勾選 ${checked.length} 棵` : ''}
            </span>
          </div>
          <Table columns={columns} data={paged} rowKey={(r) => r.t.id} rowTone={(r) => (checked.includes(r.t.id) || returned.has(r.t.id) ? 'error' : undefined)} />
          <Pagination total={rows.length} page={page} pageSize={pageSize} jumper onChange={setPage} onPageSizeChange={(n) => (setPageSize(n), setPage(1))} />
        </Card>
      </div>
      <PhotoDialog row={photo} onClose={() => setPhoto(null)} />
      <ReturnGrowthDialog
        open={ret}
        s={s}
        trees={checked}
        onClose={() => setRet(false)}
        onConfirm={(note) => {
          surveyStore.upsert({ ...s, status: '退回', returnedTrees: checked, returnNote: note, approvedAt: undefined });
          toast('退回送出');
          navigate('/review/growth');
        }}
      />
      <Dialog
        open={approve}
        title="審批通過"
        width={480}
        primaryText="確認通過"
        onPrimary={() => {
          surveyStore.upsert({ ...s, approvedAt: nowText() });
          toast('審批已通過');
          navigate('/review/growth');
        }}
        onClose={() => setApprove(false)}
      >
        <p className="pt-dialog-text">
          {landName(s.siteId)} {ymd(s.date)} 的生長勢調查共 {rows.length} 棵，確認數值無誤並審批通過？通過後數值會成為樹木履歷的正式紀錄。
        </p>
      </Dialog>
    </>
  );
}

function ReturnGrowthDialog({ open, s, trees, onClose, onConfirm }: { open: boolean; s: Survey; trees: string[]; onClose: () => void; onConfirm: (note: string) => void }) {
  const toast = useToast();
  const [note, setNote] = useState('');
  return (
    <Dialog
      open={open}
      title="退回生長勢調查"
      width={560}
      primaryText="確認退回"
      onPrimary={() => {
        if (!note.trim()) return toast('請填寫退回原因', 'warning');
        onConfirm(note.trim());
      }}
      onClose={onClose}
    >
      <div className="rv-dialog">
        <div className="rv-kvs">
          <Data label="調查編號" value={s.id} />
          <Data label="土地名稱" value={landName(s.siteId)} />
          <Data label="廠商名稱" value={s.vendor} />
          <Data label="調查日期" value={ymd(s.date)} />
        </div>
        <div className="rv-dialog__item">
          <span>退回樹木（{trees.length} 棵）</span>
          <div className="rv-chips">
            {trees.map((id) => (
              <Tag key={id} color="error">
                {id}
              </Tag>
            ))}
          </div>
        </div>
        <Textarea label="退回原因" required rows={4} placeholder="例：株高與上次調查差異過大，請確認量測數值與照片後重新填寫。" value={note} onChange={(e) => setNote(e.target.value)} />
      </div>
    </Dialog>
  );
}
