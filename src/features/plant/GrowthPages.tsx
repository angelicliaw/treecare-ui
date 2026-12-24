import { useEffect, useMemo, useRef, useState } from 'react';
import { Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  Alert,
  Button,
  Card,
  ConfirmDialog,
  Data,
  DatePicker,
  Dialog,
  Icon,
  Input,
  PageTitle,
  Pagination,
  Select,
  Switch,
  Table,
  Tag,
  useToast,
  type TableColumn,
} from '../../components';
import { useAuth } from '../../app/auth';
import { treePhoto } from '../map/data';
import { landName, todayIso, useTrees, ymd, zonesOf, type PlantTree } from './data';
import {
  GRADE_COLOR,
  GRADE_LABEL,
  SURVEYOR_OPTIONS,
  SURVEY_COLOR,
  carbonOf,
  entryOf,
  isFilled,
  newSurvey,
  surveyId,
  surveyStore,
  useSurveys,
  type Entry,
  type Survey,
} from './growth';

export type Row = { t: PlantTree; i: number; e: Entry };

/* ---------- 共用：調查資訊 ---------- */
function InfoGrid({ s, editable, onChange, tried }: { s: Survey; editable?: boolean; onChange?: (p: Partial<Survey>) => void; tried?: boolean }) {
  return (
    <div className="ld-grid ld-grid--3 pt-info">
      <Data layout="column" label="調查編號" value={s.id} />
      <Data layout="column" label="土地編號" value={s.siteId} />
      <Data layout="column" label="土地名稱" value={landName(s.siteId)} />
      <Data layout="column" label="廠商名稱" value={s.vendor} />
      {editable ? (
        <>
          <DatePicker label="調查日期" required value={s.date || null} error={tried && !s.date ? '必填' : undefined} onChange={(date) => onChange?.({ date })} className="pt-info__field" />
          <Select
            label="廠商調查人員"
            required
            options={SURVEYOR_OPTIONS.map((v) => ({ value: v, label: v }))}
            value={s.surveyors || null}
            error={tried && !s.surveyors ? '必填' : undefined}
            onChange={(surveyors) => onChange?.({ surveyors })}
            className="pt-info__field"
          />
        </>
      ) : (
        <>
          <Data layout="column" label="調查日期" value={ymd(s.date)} />
          <Data layout="column" label="廠商調查人員" value={s.surveyors} />
        </>
      )}
    </div>
  );
}

/* ---------- 共用：影像 ---------- */
export function PhotoDialog({ row, onClose }: { row: Row | null; onClose: () => void }) {
  if (!row) return null;
  const src = treePhoto(row.t);
  const pos = ['50% 50%', '30% 40%', '70% 60%', '50% 20%', '20% 70%'];
  return (
    <Dialog open title={`影像記錄｜${row.t.id}`} width={720} secondaryText={null} onClose={onClose}>
      {row.e.photos ? (
        <div className="pt-photo-grid">
          {Array.from({ length: row.e.photos }, (_, k) => (
            <img key={k} src={src} alt="" style={{ objectPosition: pos[k % pos.length] }} />
          ))}
        </div>
      ) : (
        <p className="ld-muted">尚未上傳影像</p>
      )}
    </Dialog>
  );
}

/* ---------- 共用：樹木篩選列 ---------- */
function useTreeFilter(siteId: string) {
  const [kw, setKw] = useState('');
  const [zone, setZone] = useState('全部分區');
  const [only, setOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const reset = () => setPage(1);
  const bar = (onlyLabel?: string) => (
    <div className="pt-tree-filter">
      <Input
        size="small"
        leadingIcon="search"
        placeholder="搜尋樹木編號"
        value={kw}
        clearable={!!kw}
        onClear={() => (setKw(''), reset())}
        onChange={(e) => (setKw(e.target.value), reset())}
      />
      <Select size="small" options={['全部分區', ...zonesOf(siteId)].map((z) => ({ value: z, label: z }))} value={zone} onChange={(z) => (setZone(z), reset())} />
      {onlyLabel && <Switch label={onlyLabel} checked={only} onChange={(v) => (setOnly(v), reset())} />}
    </div>
  );
  const match = (t: PlantTree) => t.id.toLowerCase().includes(kw.trim().toLowerCase()) && (zone === '全部分區' || t.zone === zone);
  return { bar, match, only, setOnly, page, setPage, pageSize, setPageSize };
}

/* ======================================================================
 * 檢視生長勢調查
 * ==================================================================== */
export function GrowthViewPage() {
  const { surveyId: id } = useParams();
  const navigate = useNavigate();
  const surveys = useSurveys();
  const trees = useTrees();
  const s = surveys.find((x) => x.id === id);
  const f = useTreeFilter(s?.siteId ?? '');
  const [photo, setPhoto] = useState<Row | null>(null);
  const all: Row[] = useMemo(() => (s ? trees.filter((t) => t.siteId === s.siteId).map((t, i) => ({ t, i, e: entryOf(s, t, i) })) : []), [s, trees]);
  if (!s) return <Navigate to="/plant/growth" replace />;

  const returned = new Set(s.returnedTrees ?? []);
  const rows = all.filter((r) => f.match(r.t) && (!f.only || returned.has(r.t.id)));
  const paged = rows.slice((f.page - 1) * f.pageSize, f.page * f.pageSize);
  const filled = all.filter((r) => isFilled(r.e)).length;
  const num = (v: number | null, digits = 0) => (v == null ? '—' : v.toFixed(digits));

  const columns: TableColumn<Row>[] = [
    { key: 'i', title: '序號', width: 64, render: (r) => r.i + 1 },
    { key: 'id', title: '樹木編號', width: 160, render: (r) => r.t.id },
    { key: 'h', title: '株高（cm）', width: 140, render: (r) => num(r.e.height) },
    { key: 'd', title: '米徑／地徑（cm）', width: 160, render: (r) => num(r.e.dbh, 1) },
    { key: 'c', title: '冠幅（cm）', width: 140, render: (r) => num(r.e.crown) },
    {
      key: 'g',
      title: '生長狀態',
      width: 200,
      render: (r) => (r.e.grade ? <Tag color={GRADE_COLOR[r.e.grade]}>{`${GRADE_LABEL[r.e.grade]} ${r.e.grade}`}</Tag> : '—'),
    },
    {
      key: 'co2',
      title: (
        <>
          碳存吸量（kgCO<sub>2</sub>e）
        </>
      ),
      width: 160,
      render: (r) => carbonOf(r.e)?.toFixed(1) ?? '—',
    },
    {
      key: 'p',
      title: '影像記錄',
      width: 128,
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
      <PageTitle title={s.id} back={{ label: '返回生長勢調查紀錄', onClick: () => navigate('/plant/growth') }} />
      <div className="pt-detail">
        {s.status === '退回' && s.returnNote && (
          <Alert type="error" title="已退回">
            {s.returnNote}
          </Alert>
        )}
        <Card className="pt-block">
          <div className="pt-block__head">
            <h2>調查資訊</h2>
            <Tag color={SURVEY_COLOR[s.status]} dot={false} size="small" className="pt-head-tag">
              {s.status}
            </Tag>
          </div>
          <div className="ld-grid ld-grid--3">
            <Data label="調查編號" value={s.id} />
            <Data label="土地編號" value={s.siteId} />
            <Data label="土地名稱" value={landName(s.siteId)} />
            <Data label="廠商名稱" value={s.vendor} />
            <Data label="調查日期" value={ymd(s.date)} />
            <Data label="廠商調查人員" value={s.surveyors} />
          </div>
        </Card>
        <Card className="pt-block">
          <div className="pt-block__head">
            <h2>樹木列表</h2>
            <span className="pt-block__sub">{s.status === '草稿' ? `已填寫 ${filled}／${all.length} 棵` : `共調查 ${filled} 棵`}</span>
          </div>
          {f.bar(returned.size ? '僅顯示退回項目' : undefined)}
          <Table columns={columns} data={paged} rowKey={(r) => r.t.id} rowTone={(r) => (returned.has(r.t.id) ? 'error' : undefined)} />
          <Pagination
            total={rows.length}
            page={f.page}
            pageSize={f.pageSize}
            jumper
            onChange={f.setPage}
            onPageSizeChange={(n) => (f.setPageSize(n), f.setPage(1))}
          />
        </Card>
      </div>
      <PhotoDialog row={photo} onClose={() => setPhoto(null)} />
    </>
  );
}

/* ======================================================================
 * 新增／繼續填寫／退回後修正
 * ==================================================================== */
export function GrowthFormPage() {
  const { surveyId: id } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { user } = useAuth();
  const surveys = useSurveys();
  const trees = useTrees();
  const original = id ? surveys.find((x) => x.id === id) : undefined;
  const isNew = !id;

  const [s, setS] = useState<Survey | null>(null);
  const [dirty, setDirty] = useState(false);
  const [tried, setTried] = useState(false);
  const [fixed, setFixed] = useState<Set<string>>(new Set());
  const [alertOpen, setAlertOpen] = useState(true);
  const [leave, setLeave] = useState(false);
  const [confirmSubmit, setConfirmSubmit] = useState<number | null>(null);
  const upload = useRef<HTMLInputElement>(null);
  const uploadFor = useRef<string | null>(null);

  useEffect(() => {
    if (s) return;
    if (isNew) setS(newSurvey(params.get('land') ?? 'TY-LT-001', todayIso()));
    else if (original) setS(structuredClone(original));
  }, [isNew, original, params, s]);

  const siteTrees = useMemo(() => (s ? trees.filter((t) => t.siteId === s.siteId) : []), [s?.siteId, trees]);
  const f = useTreeFilter(s?.siteId ?? '');
  useEffect(() => {
    if (original?.status === '退回') f.setOnly(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (user?.roleKey !== 'vendor') return <Navigate to={id ? `/plant/growth/${id}` : '/plant/growth'} replace />;
  if (!isNew && !original) return <Navigate to="/plant/growth" replace />;
  if (!s) return null;

  const returned = new Set(s.returnedTrees ?? []);
  const all: Row[] = siteTrees.map((t, i) => ({ t, i, e: entryOf(s, t, i) }));
  const filledCount = all.filter((r) => isFilled(r.e)).length;
  const pendingReturn = [...returned].filter((tid) => !fixed.has(tid));
  const onlyLabel = returned.size ? '僅顯示退回項目' : '僅顯示未填寫';
  const rows = all.filter((r) => f.match(r.t) && (!f.only || (returned.size ? returned.has(r.t.id) : !isFilled(r.e))));
  const paged = rows.slice((f.page - 1) * f.pageSize, f.page * f.pageSize);

  const patch = (p: Partial<Survey>) => {
    setDirty(true);
    setS((x) => {
      if (!x) return x;
      const next = { ...x, ...p };
      if (isNew && p.date) next.id = surveyId(next.siteId, p.date);
      return next;
    });
  };
  const setEntry = (r: Row, p: Partial<Entry>) => {
    setDirty(true);
    if (returned.has(r.t.id)) setFixed((x) => new Set(x).add(r.t.id));
    setS((x) => (x ? { ...x, entries: { ...x.entries, [r.t.id]: { ...entryOf(x, r.t, r.i), ...p } } } : x));
  };
  const numVal = (v: string) => (v.trim() === '' ? null : Number(v));

  /** 草稿轉為完整紀錄：把每棵樹目前的值寫入 entries */
  const materialize = (x: Survey) => {
    const entries: Record<string, Entry> = {};
    siteTrees.forEach((t, i) => (entries[t.id] = entryOf(x, t, i)));
    return entries;
  };
  const saveDraft = () => {
    surveyStore.upsert({ ...s, status: '草稿', entries: materialize(s), draftFilled: 0 });
    toast('已儲存草稿');
    navigate('/plant/growth');
  };
  const doSubmit = () => {
    surveyStore.upsert({ ...s, status: '完成', entries: materialize(s), returnedTrees: undefined, returnNote: undefined, draftFilled: undefined });
    toast('送出成功');
    navigate('/plant/growth');
  };
  const submit = () => {
    setTried(true);
    if (!s.date || !s.surveyors) return toast('請填寫必填欄位', 'warning');
    if (isNew && surveys.some((x) => x.id === s.id)) return toast('此日期已有調查紀錄，請改選日期', 'error');
    if (pendingReturn.length) {
      f.setOnly(true);
      f.setPage(1);
      return toast(`尚有 ${pendingReturn.length} 筆退回項目未修正`, 'warning');
    }
    const empty = all.length - filledCount;
    if (empty > 0) return setConfirmSubmit(empty);
    doSubmit();
  };
  const cancel = () => {
    if (dirty && (s.status === '草稿' || isNew)) setLeave(true);
    else navigate('/plant/growth');
  };

  const cellInput = (r: Row, key: 'height' | 'dbh' | 'crown', err?: boolean) => (
    <span className={`pt-cell ${err ? 'is-error' : ''}`}>
      <input
        inputMode="decimal"
        placeholder="請輸入"
        aria-label={`${r.t.id} ${key === 'height' ? '株高' : key === 'dbh' ? '米徑' : '冠幅'}`}
        value={r.e[key] ?? ''}
        onChange={(e) => setEntry(r, { [key]: numVal(e.target.value.replace(/[^\d.]/g, '')) })}
      />
      {err && <Icon name="mingcute:alert-fill" size={18} className="pt-cell__icon" />}
    </span>
  );

  const columns: TableColumn<Row>[] = [
    { key: 'i', title: '序號', width: 56, render: (r) => r.i + 1 },
    { key: 'id', title: '樹木編號', width: 152, render: (r) => r.t.id },
    { key: 'h', title: '株高（cm）', width: 136, render: (r) => cellInput(r, 'height', returned.has(r.t.id) && !fixed.has(r.t.id)) },
    { key: 'd', title: '米徑／地徑（cm）', width: 156, render: (r) => cellInput(r, 'dbh') },
    { key: 'c', title: '冠幅（cm）', width: 136, render: (r) => cellInput(r, 'crown') },
    {
      key: 'g',
      title: '生長狀態（優5、良4、中3、差2、劣1）',
      width: 300,
      render: (r) => (
        <span className="pt-grades" role="radiogroup" aria-label={`${r.t.id} 生長狀態`}>
          {[5, 4, 3, 2, 1].map((g) => (
            <label key={g} className="ow-choice">
              <input type="radio" name={`g-${r.t.id}`} checked={r.e.grade === g} onChange={() => setEntry(r, { grade: g })} />
              <span className="ow-radio" aria-hidden="true" />
              {g}
            </label>
          ))}
        </span>
      ),
    },
    {
      key: 'co2',
      title: (
        <>
          碳存吸量（kgCO<sub>2</sub>e）
        </>
      ),
      width: 156,
      render: (r) => carbonOf(r.e)?.toFixed(1) ?? '—',
    },
    {
      key: 'p',
      title: '上傳影像',
      width: 128,
      sticky: 'right',
      render: (r) => (
        <Button
          size="small"
          variant="outlined"
          leftIcon="hugeicons:cloud-upload"
          onClick={() => {
            uploadFor.current = r.t.id;
            upload.current?.click();
          }}
        >
          {r.e.photos ? `上傳（${r.e.photos}）` : '上傳'}
        </Button>
      ),
    },
  ];

  const summary = returned.size
    ? `已填寫 ${filledCount}／${all.length} 棵，${pendingReturn.length} 筆退回項目需重新填寫`
    : `已填寫 ${filledCount}／${all.length} 棵`;

  return (
    <>
      <PageTitle
        title={isNew ? '新增生長勢調查' : s.status === '退回' ? '生長勢調查｜退回後修正' : s.status === '草稿' ? '生長勢調查｜繼續填寫' : '編輯生長勢調查'}
        back={{ label: '返回生長勢調查紀錄', onClick: cancel }}
        actions={
          <>
            <Button variant="outlined" onClick={cancel}>
              取消
            </Button>
            <Button onClick={submit}>送出</Button>
          </>
        }
      />
      <div className="pt-detail">
        {original?.status === '退回' && original.returnNote && alertOpen && (
          <Alert type="error" title="已退回" onClose={() => setAlertOpen(false)}>
            {original.returnNote}
          </Alert>
        )}
        <Card className="pt-block">
          <div className="pt-block__head">
            <h2>調查資訊</h2>
          </div>
          <InfoGrid s={s} editable onChange={patch} tried={tried} />
        </Card>
        <Card className="pt-block">
          <div className="pt-block__head">
            <h2>樹木列表</h2>
            <span className="pt-block__sub">{summary}</span>
          </div>
          {f.bar(onlyLabel)}
          <Table
            columns={columns}
            data={paged}
            rowKey={(r) => r.t.id}
            rowTone={(r) => (returned.has(r.t.id) && !fixed.has(r.t.id) ? 'error' : undefined)}
            empty={<span className="ld-muted">{f.only ? (returned.size ? '退回項目都已修正' : '所有樹木都已填寫') : '查無符合的樹木'}</span>}
          />
          <Pagination
            total={rows.length}
            page={f.page}
            pageSize={f.pageSize}
            jumper
            onChange={f.setPage}
            onPageSizeChange={(n) => (f.setPageSize(n), f.setPage(1))}
          />
        </Card>
      </div>

      <input
        ref={upload}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={(e) => {
          const n = e.target.files?.length ?? 0;
          const r = all.find((x) => x.t.id === uploadFor.current);
          if (n && r) {
            setEntry(r, { photos: r.e.photos + n });
            toast(`已上傳 ${n} 張影像`);
          }
          e.target.value = '';
        }}
      />
      <Dialog
        open={leave}
        title="尚未送出，是否儲存草稿？"
        width={480}
        primaryText="儲存草稿"
        onPrimary={saveDraft}
        secondaryText="不儲存"
        onSecondary={() => navigate('/plant/growth')}
        onClose={() => setLeave(false)}
      >
        <p className="ld-muted pt-dialog-text">儲存後可在列表點「繼續填寫」接續作業；選擇「不儲存」將放棄這次填寫的內容。</p>
      </Dialog>
      <ConfirmDialog
        open={confirmSubmit != null}
        title="尚有樹木未填寫"
        description={`還有 ${confirmSubmit} 棵樹木未填寫，送出後這些樹木將記為未調查。確定要送出嗎？`}
        confirmText="確定送出"
        onConfirm={() => {
          setConfirmSubmit(null);
          doSubmit();
        }}
        onCancel={() => setConfirmSubmit(null)}
      />
    </>
  );
}
