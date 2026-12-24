import { useEffect, useState, type ReactNode } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { Alert, Button, Card, Data, Input, PageTitle, RadioGroup, Select, Tag, Textarea, useToast } from '../../components';
import { useAuth } from '../../app/auth';
import { ymd } from './data';
import {
  DAILY_CHECKS,
  DAILY_RESULTS,
  IMPROVE_COLOR,
  TYPHOON_GROUPS,
  TYPHOON_RESULTS,
  WEATHER,
  nowText,
  reportStore,
  useReports,
  type Report,
} from './inspection';
import { AbnormalSection, BasicSection, Block, ChecksSection, HistorySection, ImproveSection, PhotosSection, ReportBody, StatusTags, SummaryBar } from './InspSections';
import { PhotoButton, PhotoViewer, UploadDialog } from './InspWidgets';
import { focusOf } from './inspPhotos';
import { itemTitle } from './inspItems';

const by = (name: string, vendor: string) => `${name}（${vendor.slice(0, 4)}）`;

function SignBlock({ r }: { r: Report }) {
  if (!r.signature) return null;
  return (
    <Block title="簽核">
      <div className="ld-grid ld-grid--3">
        <Data label="廠商簽名" value={r.signature.image ? <img src={r.signature.image} alt="簽名" className="pt-sign-img" /> : r.inspector} />
        <Data label="簽名時間" value={r.signature.time} />
        <Data label="審核人員" value={r.history.find((h) => !h.by.includes('（'))?.by ?? '—'} />
      </div>
    </Block>
  );
}

/* ======================================================================
 * 檢視巡檢報告（廠商、管理員共用）
 * ==================================================================== */
export function InspViewPage() {
  const { reportId: id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const r = useReports().find((x) => x.id === id);
  if (!r) return <Navigate to="/plant/inspection" replace />;
  const isVendor = user?.roleKey === 'vendor';
  return (
    <>
      <PageTitle
        title={r.id}
        back={{ label: '返回巡檢報告', onClick: () => navigate('/plant/inspection') }}
        actions={
          isVendor && (
            <>
              {r.status === '草稿' && <Button onClick={() => navigate(`/plant/inspection/${r.id}/edit`)}>繼續填寫</Button>}
              {r.status === '退回' && <Button onClick={() => navigate(`/plant/inspection/${r.id}/fix`)}>修正</Button>}
              {r.improve?.status === '待改善' && <Button onClick={() => navigate(`/plant/inspection/${r.id}/improve`)}>改善回報</Button>}
            </>
          )
        }
      />
      <div className="pt-detail">
        <SummaryBar r={r} tags={<StatusTags r={r} />} />
        {r.status === '退回' && r.fixes && (
          <Alert type="error" title={`需修正 ${Object.keys(r.fixes).length} 項`}>
            {Object.values(r.fixes).join('　')}
          </Alert>
        )}
        <ReportBody r={r} />
        {r.improve?.items.length ? (
          <Card className="pt-report-body">
            <ImproveSection r={r} />
          </Card>
        ) : null}
        {(r.signature || r.history.length > 0) && (
          <Card className="pt-report-body">
            <SignBlock r={r} />
            <HistorySection r={r} />
          </Card>
        )}
      </div>
    </>
  );
}

/* ---------- 需修正的欄位框 ---------- */
function FixBox({ note, done, children }: { note: string; done: boolean; children: ReactNode }) {
  return (
    <div className={`pt-fix ${done ? 'is-done' : ''}`}>
      {children}
      <div className="pt-fix__note">
        <Tag color={done ? 'success' : 'error'} dot={false} size="small">
          {done ? '已修正' : '需修正'}
        </Tag>
        <span>{note}</span>
      </div>
    </div>
  );
}

/* ======================================================================
 * 退回後修正
 * ==================================================================== */
export function InspFixPage() {
  const { reportId: id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { user } = useAuth();
  const original = useReports().find((x) => x.id === id);
  const [r, setR] = useState<Report | null>(null);
  const [done, setDone] = useState<Set<string>>(new Set());
  const [upload, setUpload] = useState<string | null>(null);
  const [replies, setReplies] = useState<Record<string, string>>({});
  useEffect(() => {
    if (original && !r) {
      setR(structuredClone(original));
      setReplies(original.fixReplies ?? {});
      setDone(new Set(Object.keys(original.fixReplies ?? {}).filter((k) => original.fixReplies?.[k])));
    }
  }, [original, r]);

  if (user?.roleKey !== 'vendor' || !original || original.status !== '退回' || !original.fixes) return <Navigate to={id ? `/plant/inspection/${id}` : '/plant/inspection'} replace />;
  if (!r) return null;
  const fixes = original.fixes;
  const keys = Object.keys(fixes);
  const mark = (k: string) => setDone((d) => new Set(d).add(k));
  const set = (k: string, p: Partial<Report>) => {
    setR((x) => (x ? { ...x, ...p } : x));
    mark(k);
  };
  const left = keys.filter((k) => !done.has(k));

  /* 基本資訊中被標記的欄位改為可編輯 */
  const render = (key: string, node: ReactNode) => {
    if (!fixes[key]) return node;
    const control: Record<string, ReactNode> = {
      deadSeedlings: <Input label="苗木死亡量" required unit="棵" inputMode="numeric" value={r.deadSeedlings ?? ''} onChange={(e) => set(key, { deadSeedlings: e.target.value === '' ? null : Number(e.target.value.replace(/\D/g, '')) })} />,
      weather: <Select label="天氣" required options={WEATHER.map((w) => ({ value: w, label: w }))} value={r.weather} onChange={(weather) => set(key, { weather })} />,
      typhoonName: <Input label="颱風名稱" required value={r.typhoonName} onChange={(e) => set(key, { typhoonName: e.target.value })} />,
      disasterName: <Input label="災害名稱" required value={r.disasterName} onChange={(e) => set(key, { disasterName: e.target.value })} />,
      note: <Input label="備註" value={r.note} onChange={(e) => set(key, { note: e.target.value })} />,
    };
    return (
      <FixBox note={fixes[key]} done={done.has(key)}>
        {control[key] ?? node}
      </FixBox>
    );
  };
  /* 調查項目被標記 */
  const checkKeys = keys.filter((k) => k.startsWith('check:'));
  const allChecks = [...DAILY_CHECKS, ...TYPHOON_GROUPS.flatMap((g) => g.items)];

  const flaggedTree = (treeId: string) => fixes[`tree:${treeId}`];

  const resubmit = () => {
    if (left.length) return toast(`尚有 ${left.length} 項需修正`, 'warning');
    const time = nowText();
    // 保留需修正項目與修正說明，給管理員重審對照
    reportStore.upsert({ ...r, status: '已送出', fixes, fixReplies: replies, history: [...r.history, { title: '重新送出', time, by: by(user.name, r.vendor), note: `已修正 ${keys.length} 項` }] });
    toast('重新送出成功');
    navigate('/plant/inspection');
  };
  const save = () => {
    reportStore.upsert({ ...r, status: '退回', fixes, fixReplies: replies });
    toast('已儲存草稿');
  };

  return (
    <>
      <PageTitle
        title="巡檢報告｜修正"
        back={{ label: '返回巡檢報告', onClick: () => navigate('/plant/inspection') }}
        actions={
          <>
            <Button variant="outlined" onClick={save}>
              儲存草稿
            </Button>
            <Button onClick={resubmit}>重新送出</Button>
          </>
        }
      />
      <div className="pt-detail">
        <SummaryBar
          r={r}
          tags={
            <>
              <Tag color="error">退回修正</Tag>
              <Tag color={left.length ? 'error' : 'success'}>{left.length ? `需修正 ${left.length} 項` : '已全部修正'}</Tag>
            </>
          }
        />
        <Alert type={left.length ? 'error' : 'success'} title={left.length ? `需修正 ${left.length} 項` : '已全部修正'}>
          {left.length ? '請修正下方標紅的項目後重新送出。' : '確認無誤後，請點右上角「重新送出」。'}
        </Alert>
        <Card className="pt-report-body">
          <Block title="修正說明" extra={<span className="pt-block__sub">每個需修正項目請簡述修正內容，管理員重審時會對照</span>}>
            <div className="pt-fix-replies">
              {keys.map((k) => (
                <div key={k} className="pt-fix-reply">
                  <div>
                    <b>{itemTitle(r, k)}</b>
                    <span className="ld-muted">{fixes[k]}</span>
                  </div>
                  <Input
                    size="small"
                    placeholder="例：已更正為 1 棵、已補拍近照"
                    value={replies[k] ?? ''}
                    onChange={(e) => {
                      setReplies({ ...replies, [k]: e.target.value });
                      if (e.target.value.trim()) mark(k);
                    }}
                  />
                </div>
              ))}
            </div>
          </Block>
          <BasicSection r={r} render={render} />
          <ChecksSection r={r} />
          {checkKeys.map((k) => {
            const key = k.slice(6);
            const it = allChecks.find((c) => c.key === key);
            const c = r.checks[key] ?? { result: '', note: '' };
            return (
              <FixBox key={k} note={fixes[k]} done={done.has(k)}>
                <RadioGroup
                  name={`fix-${k}`}
                  label={it?.label ?? key}
                  required
                  options={(r.type === 'daily' ? DAILY_RESULTS : TYPHOON_RESULTS).map((v) => ({ value: v, label: v }))}
                  value={c.result}
                  onChange={(result) => set(k, { checks: { ...r.checks, [key]: { ...c, result } } })}
                />
                <Input size="small" placeholder="備註" value={c.note} onChange={(e) => set(k, { checks: { ...r.checks, [key]: { ...c, note: e.target.value } } })} />
              </FixBox>
            );
          })}
          <PhotosSection r={r} />
          <AbnormalSection
            r={r}
            tone={(t) => (flaggedTree(t.treeId) && !done.has(`tree:${t.treeId}`) ? 'error' : undefined)}
            photoCell={(t, view) =>
              flaggedTree(t.treeId) ? <PhotoButton photos={t.photos} filled={!t.photos.length} onUpload={() => setUpload(t.treeId)} /> : <PhotoButton photos={t.photos} onView={view} />
            }
            extraColumn={{
              key: 'review',
              title: '審核意見',
              width: 104,
              render: (t) => (flaggedTree(t.treeId) ? <Tag color={done.has(`tree:${t.treeId}`) ? 'success' : 'error'} dot={false}>{done.has(`tree:${t.treeId}`) ? '已修正' : '需修正'}</Tag> : null),
            }}
            footer={keys
              .filter((k) => k.startsWith('tree:'))
              .map((k) => (
                <p key={k} className={`pt-fix-line ${done.has(k) ? 'is-done' : ''}`}>
                  {k.slice(5)} {fixes[k]}
                </p>
              ))}
          />
          <HistorySection r={r} />
        </Card>
      </div>
      <UploadDialog
        open={!!upload}
        info={[
          { label: '樹木編號', value: upload ?? '' },
          { label: '審核意見', value: upload ? fixes[`tree:${upload}`] : '' },
        ]}
        onClose={() => setUpload(null)}
        onDone={(urls) => {
          if (!upload) return;
          set(`tree:${upload}`, { abnormal: r.abnormal.map((t) => (t.treeId === upload ? { ...t, photos: [...t.photos, ...urls] } : t)) });
        }}
      />
    </>
  );
}

/* ======================================================================
 * 改善回報
 * ==================================================================== */
export function InspImprovePage() {
  const { reportId: id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { user } = useAuth();
  const original = useReports().find((x) => x.id === id);
  const [r, setR] = useState<Report | null>(null);
  const [tried, setTried] = useState(false);
  const [upload, setUpload] = useState<string | null>(null);
  const [view, setView] = useState<{ title: string; photos: string[] } | null>(null);
  useEffect(() => {
    if (original && !r) setR(structuredClone(original));
  }, [original, r]);

  if (user?.roleKey !== 'vendor' || !original?.improve || original.improve.status !== '待改善') return <Navigate to={id ? `/plant/inspection/${id}` : '/plant/inspection'} replace />;
  if (!r?.improve) return null;
  const items = r.improve.items;
  const setItem = (key: string, p: Partial<(typeof items)[number]>) => setR((x) => (x && x.improve ? { ...x, improve: { ...x.improve, items: x.improve.items.map((it) => (it.key === key ? { ...it, ...p } : it)) } } : x));
  /** 改善要求附圖：審核時引用的影像；沒有時取該異常樹木的巡檢影像 */
  const origin = (it: (typeof items)[number]) => (it.evidence?.length ? it.evidence : (r.abnormal.find((t) => `tree:${t.treeId}` === it.key)?.photos ?? []));

  const submit = () => {
    setTried(true);
    const empty = items.filter((it) => !it.reply.trim()).length;
    if (empty) return toast(`尚有 ${empty} 項未填寫改善回報`, 'warning');
    const time = nowText();
    reportStore.upsert({ ...r, improve: { ...r.improve!, status: '待確認', items: r.improve!.items.map((it) => ({ ...it, repliedAt: time })) }, history: [...r.history, { title: '送出改善回報', time, by: by(user.name, r.vendor) }] });
    toast('送出回報成功');
    navigate('/plant/inspection');
  };

  return (
    <>
      <PageTitle
        title="巡檢報告｜改善回報"
        back={{ label: '返回巡檢報告', onClick: () => navigate('/plant/inspection') }}
        actions={
          <>
            <Button
              variant="outlined"
              onClick={() => {
                reportStore.upsert(r);
                toast('已儲存草稿');
              }}
            >
              儲存草稿
            </Button>
            <Button onClick={submit}>送出回報</Button>
          </>
        }
      />
      <div className="pt-detail">
        <SummaryBar r={r} tags={<Tag color={IMPROVE_COLOR['待改善']}>待改善 {items.length}</Tag>} />
        <Card className="pt-report-body">
          <BasicSection r={r} />
          <Block title={`改善項目（${items.length}）`}>
            <div className="pt-improve-list">
              {items.map((it) => (
                <div key={it.key} className="pt-improve">
                  <div className="pt-improve__head">
                    <b>
                      {it.source}｜{it.title}
                    </b>
                    <span className="ld-spacer" />
                    <span className="ld-muted">期限 {ymd(it.due)}</span>
                  </div>
                  <div className="pt-improve__cols">
                    <div className="pt-improve__req">
                      <Data layout="column" label="改善要求" value={it.requirement} />
                      {it.returnNote && <Data layout="column" label="退回原因" value={<span className="pt-err">{it.returnNote}</span>} />}
                      <div className="pt-improve__thumbs">
                        {origin(it).map((src, k) => (
                          <button key={k} type="button" className="pt-thumb" aria-label="查看改善要求附圖" onClick={() => setView({ title: `${it.source}｜${it.title}`, photos: origin(it) })}>
                            {src && <img src={src} alt="" style={{ objectPosition: focusOf(src) }} />}
                          </button>
                        ))}
                      </div>
                      <span className="ld-muted">指定日期 {ymd(it.assigned)}</span>
                    </div>
                    <div className="pt-improve__reply">
                      <Textarea
                        label="改善回報"
                        required
                        rows={3}
                        placeholder="請輸入改善說明"
                        value={it.reply}
                        error={tried && !it.reply.trim() ? '必填' : undefined}
                        onChange={(e) => setItem(it.key, { reply: e.target.value })}
                      />
                      <Button size="small" variant="outlined" leftIcon="hugeicons:cloud-upload" className="pt-photo-btn" onClick={() => setUpload(it.key)}>
                        {it.photos.length ? `上傳（${it.photos.length}）` : '上傳'}
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </Block>
          <HistorySection r={r} />
        </Card>
      </div>
      <UploadDialog
        open={!!upload}
        info={upload ? [{ label: '改善項目', value: `${items.find((i) => i.key === upload)?.source}｜${items.find((i) => i.key === upload)?.title}` }] : []}
        onClose={() => setUpload(null)}
        onDone={(urls) => upload && setItem(upload, { photos: [...(items.find((i) => i.key === upload)?.photos ?? []), ...urls] })}
      />
      <PhotoViewer open={!!view} title={view?.title ?? ''} photos={view?.photos ?? []} onClose={() => setView(null)} />
    </>
  );
}
