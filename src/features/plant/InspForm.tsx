import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Navigate, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  Button,
  Card,
  Data,
  DatePicker,
  DateRangePicker,
  Dialog,
  Icon,
  IconButton,
  Input,
  PageTitle,
  RadioGroup,
  Select,
  Stepper,
  Tag,
  Textarea,
  useToast,
} from '../../components';
import { useAuth } from '../../app/auth';
import { landName, todayIso, useTrees, ymd } from './data';
import {
  DAILY_CHECKS,
  DAILY_RESULTS,
  DAMAGE_TYPES,
  DISASTER_TYPES,
  INSPECTORS,
  OWNER_INSPECTORS,
  PHOTO_CATEGORIES,
  TREE_STATUS,
  TREE_STATUS_COLOR,
  TYPE_LABEL,
  TYPE_STEPS,
  TYPHOON_GROUPS,
  TYPHOON_RESULTS,
  WEATHER,
  emptyReport,
  hhmm,
  issueText,
  nextReportId,
  nowText,
  plantingDamage,
  reportStore,
  siteTotals,
  useReports,
  type AbnormalTree,
  type DamageBlock,
  type InspType,
  type Report,
} from './inspection';
import { IssuePicker, MiniSelect, MultiSelect, SignatureDialog, TreePicker, UploadDialog } from './InspWidgets';
import { ReportBody, SummaryBar } from './InspSections';

const opts = (l: string[]) => l.map((v) => ({ value: v, label: v }));
const numOrNull = (v: string) => (v.trim() === '' ? null : Number(v.replace(/[^\d.]/g, '')));

function Sec({ title, extra, children }: { title: ReactNode; extra?: ReactNode; children: ReactNode }) {
  return (
    <section className="pt-sec">
      <div className="pt-sec__head">
        <h3>{title}</h3>
        {extra}
      </div>
      {children}
    </section>
  );
}

/* ======================================================================
 * 新增／繼續填寫巡檢（多步驟＋快速檢視＋簽名）
 * ==================================================================== */
export function InspFormPage() {
  // 切換到另一份報告或另一種巡檢時重新建立表單狀態
  const loc = useLocation();
  return <InspForm key={loc.pathname + loc.search} />;
}

function InspForm() {
  const { type: typeParam, reportId: id } = useParams();
  const loc = useLocation();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { user } = useAuth();
  const reports = useReports();
  const trees = useTrees();
  const original = id ? reports.find((r) => r.id === id) : undefined;

  const [r, setR] = useState<Report | null>(null);
  const [step, setStep] = useState<number>((loc.state as { step?: number } | null)?.step ?? 0);
  const [tried, setTried] = useState<Record<number, boolean>>({});
  const [dirty, setDirty] = useState(false);
  const [leave, setLeave] = useState(false);
  const [sign, setSign] = useState(false);
  const [upload, setUpload] = useState<{ info: { label: string; value: string }[]; apply: (urls: string[]) => void } | null>(null);
  const started = useRef(hhmm());

  useEffect(() => {
    if (r) return;
    if (original) setR(structuredClone(original));
    else if (!id && typeParam && ['daily', 'typhoon', 'disaster'].includes(typeParam)) {
      const land = params.get('land') ?? 'TY-LT-001';
      const today = todayIso();
      const base = emptyReport(land, typeParam as InspType, today, 1);
      base.id = nextReportId(land, today);
      setR(base);
    }
  }, [original, id, typeParam, params, r]);

  const siteTrees = useMemo(() => (r ? trees.filter((t) => t.siteId === r.siteId) : []), [r?.siteId, trees]);
  if (user?.roleKey !== 'vendor') return <Navigate to="/plant/inspection" replace />;
  if (id && !original) return <Navigate to="/plant/inspection" replace />;
  if (original && original.status !== '草稿') return <Navigate to={`/plant/inspection/${original.id}`} replace />;
  if (!r) return null;

  const steps = TYPE_STEPS[r.type];
  const quick = step === steps.length;
  const stepName = steps[step];
  const set = (p: Partial<Report>) => {
    setDirty(true);
    setR((x) => (x ? { ...x, ...p } : x));
  };
  const setDamage = (k: keyof Report['damage'], p: DamageBlock) => set({ damage: { ...r.damage, [k]: { ...r.damage[k], ...p } } });
  const err = (v: unknown) => (tried[step] && (v == null || v === '' || (Array.isArray(v) && !v.length)) ? '必填' : undefined);

  /* ---------- 驗證 ---------- */
  const valid = (s: number): boolean => {
    const name = steps[s];
    if (name === '基本資訊') {
      const base = r.zones.length && r.date && r.inspector;
      if (r.type === 'daily') return !!(base && r.weather && r.deadSeedlings != null);
      if (r.type === 'typhoon') return !!(base && r.typhoonName);
      return !!(base && r.disasterType && r.disasterName && r.occurDate);
    }
    if (name === '調查項目' && r.type !== 'disaster') {
      const keys = r.type === 'daily' ? DAILY_CHECKS.map((c) => c.key) : TYPHOON_GROUPS.flatMap((g) => g.items.map((i) => i.key));
      return keys.every((k) => r.checks[k]?.result);
    }
    if (name === '基地概況') return !!(r.damage.site.cause && (r.damage.site.period as { start: string })?.start);
    if (name === '調查項目') return (['fence', 'planting', 'pot'] as const).every((k) => r.damage[k].cause && (r.damage[k].period as { start: string })?.start);
    if (name === '影像記錄') return Object.values(r.photos).every((list) => list.every((p) => p.desc.trim() && (p.name === undefined || p.name.trim())));
    if (name === '異常樹木') return r.abnormal.every((t) => t.treeId && t.status && t.issues.length);
    return true;
  };
  const next = () => {
    setTried((t) => ({ ...t, [step]: true }));
    if (!valid(step)) return toast('請填寫必填欄位', 'warning');
    setStep(step + 1);
    window.scrollTo({ top: 0 });
  };
  const saveDraft = (leaveAfter = false) => {
    reportStore.upsert({ ...r, status: '草稿' });
    setDirty(false);
    toast('已儲存草稿');
    if (leaveAfter) navigate('/plant/inspection');
    else if (!id) navigate(`/plant/inspection/${r.id}/edit`, { replace: true, state: { step } });
  };
  const back = () => (dirty ? setLeave(true) : navigate('/plant/inspection'));
  const submit = (image: string) => {
    const time = nowText();
    reportStore.upsert({
      ...r,
      status: '已送出',
      time: `${started.current} – ${hhmm()}`,
      signature: { image, time },
      improve: null,
      fixes: null,
      history: [...r.history, { title: '送出報告', time, by: `${user.name}（${r.vendor.slice(0, 4)}）` }],
    });
    setSign(false);
    toast('送出成功');
    navigate('/plant/inspection');
  };

  /* ---------- 各步驟 ---------- */
  const basic = (
    <Sec title="基本資訊">
      <div className="ld-grid ld-grid--3 pt-form-grid">
        <Data layout="column" label="巡檢編號" value={r.id} />
        <Data layout="column" label="巡檢類型" value={TYPE_LABEL[r.type]} />
        <Data layout="column" label="土地名稱" value={landName(r.siteId)} />
        <Data layout="column" label="土地編號" value={r.siteId} />
        <Data layout="column" label="廠商" value={r.vendor} />
        <MultiSelect label="巡檢分區" required options={siteTrees.length ? [...new Set(siteTrees.map((t) => t.zone))].sort() : r.zones} value={r.zones} error={err(r.zones)} onChange={(zones) => set({ zones })} />
        {r.type === 'daily' && (
          <>
            <DateRangePicker label="巡檢日期" required size="large" start={r.date} end={r.dateEnd} error={err(r.date)} onChange={(v) => set({ date: v.start ?? '', dateEnd: v.end ?? v.start ?? '' })} />
            <Select label="天氣" required options={opts(WEATHER)} value={r.weather || null} error={err(r.weather)} onChange={(weather) => set({ weather })} />
            <Input label="苗木死亡量" required unit="棵" inputMode="numeric" value={r.deadSeedlings ?? ''} error={err(r.deadSeedlings)} onChange={(e) => set({ deadSeedlings: numOrNull(e.target.value) })} />
          </>
        )}
        {r.type === 'typhoon' && (
          <>
            <Input label="颱風名稱" required placeholder="請輸入颱風名稱" value={r.typhoonName} error={err(r.typhoonName)} onChange={(e) => set({ typhoonName: e.target.value })} className="pt-span-1" />
            <DateRangePicker label="巡檢日期" required size="large" start={r.date} end={r.dateEnd} error={err(r.date)} onChange={(v) => set({ date: v.start ?? '', dateEnd: v.end ?? v.start ?? '' })} className="pt-span-2" />
          </>
        )}
        {r.type === 'disaster' && (
          <>
            <Select label="災害類型" required options={opts(DISASTER_TYPES)} value={r.disasterType || null} error={err(r.disasterType)} onChange={(disasterType) => set({ disasterType })} />
            <Input label="災害名稱" required placeholder="例：康芮颱風" value={r.disasterName} error={err(r.disasterName)} onChange={(e) => set({ disasterName: e.target.value })} />
            <DatePicker label="災害發生日期" required value={r.occurDate || null} error={err(r.occurDate)} onChange={(occurDate) => set({ occurDate })} />
            <DatePicker label="巡檢日期" required value={r.date || null} error={err(r.date)} onChange={(date) => set({ date, dateEnd: date })} />
          </>
        )}
        <Select label="廠商巡檢人員" required options={opts(INSPECTORS)} value={r.inspector || null} error={err(r.inspector)} onChange={(inspector) => set({ inspector })} />
        <Select label="TSMC 巡檢人員" placeholder="請選擇（選填）" options={opts(['', ...OWNER_INSPECTORS]).map((o) => (o.value ? o : { value: '', label: '不指定' }))} value={r.ownerInspector || null} onChange={(ownerInspector) => set({ ownerInspector })} />
      </div>
      <Textarea label="備註" placeholder="請輸入備註（選填）" value={r.note} onChange={(e) => set({ note: e.target.value })} />
    </Sec>
  );

  const checkGroup = (items: { key: string; label: string; desc?: string }[], results: string[]) => (
    <div className="ld-grid ld-grid--2 pt-check-form">
      {items.map((it) => {
        const c = r.checks[it.key] ?? { result: '', note: '' };
        return (
          <div key={it.key} className="pt-check-item">
            <RadioGroup
              name={`${r.id}-${it.key}`}
              label={it.desc ? `${it.label}：${it.desc}` : it.label}
              required
              options={results.map((v) => ({ value: v, label: v }))}
              value={c.result || undefined}
              onChange={(result) => set({ checks: { ...r.checks, [it.key]: { ...c, result } } })}
            />
            {tried[step] && !c.result && <span className="pt-err">請選擇結果</span>}
            <Input size="small" placeholder={c.result === '異常' ? '請說明異常情形' : '備註（選填）'} value={c.note} onChange={(e) => set({ checks: { ...r.checks, [it.key]: { ...c, note: e.target.value } } })} />
          </div>
        );
      })}
    </div>
  );
  const checks =
    r.type === 'daily' ? (
      <Sec title="調查項目">{checkGroup(DAILY_CHECKS, DAILY_RESULTS)}</Sec>
    ) : (
      <>
        {TYPHOON_GROUPS.map((g) => (
          <Sec key={g.title} title={g.title}>
            {checkGroup(g.items, TYPHOON_RESULTS)}
          </Sec>
        ))}
      </>
    );

  const tot = siteTotals(r.siteId);
  const qty = (k: keyof Report['damage'], field: string, label: string, unit: string) => (
    <Input label={label} unit={unit} inputMode="decimal" placeholder={field === 'other' ? '請輸入數量' : '請輸入'} value={(r.damage[k][field] as number | null) ?? ''} onChange={(e) => setDamage(k, { [field]: numOrNull(e.target.value) })} />
  );
  const causeRow = (k: keyof Report['damage'], withOther = true, unit = '') => {
    const b = r.damage[k];
    const p = b.period as { start: string; end: string };
    return (
      <>
        {withOther && qty(k, 'other', '其他', unit)}
        {withOther && <Input label="其他說明" placeholder="請說明損害內容" value={String(b.otherNote ?? '')} onChange={(e) => setDamage(k, { otherNote: e.target.value })} />}
        <Input label="原因" required placeholder="請輸入原因" value={String(b.cause ?? '')} error={err(b.cause)} onChange={(e) => setDamage(k, { cause: e.target.value })} />
        <DateRangePicker label="改善期程" required size="large" start={p?.start ?? null} end={p?.end ?? null} error={err(p?.start)} onChange={(v) => setDamage(k, { period: { start: v.start ?? '', end: v.end ?? '' } })} />
      </>
    );
  };
  const site = (
    <Sec title="基地概況">
      <div className="ld-grid pt-grid-4">
        <Data layout="column" label="面積" value={`${tot.area.toLocaleString('en-US')} m²`} />
        {qty('site', 'water', '積水', 'm²')}
        {qty('site', 'sand', '覆沙', 'm²')}
        <span />
        {causeRow('site', true, 'm²')}
      </div>
    </Sec>
  );
  const pd = plantingDamage(r);
  const damage = (
    <>
      <Sec title="圍籬">
        <div className="ld-grid pt-grid-4">
          <Data layout="column" label="搭設長度" value={`${tot.fence.toLocaleString('en-US')} m`} />
          {qty('fence', 'fall', '倒伏', 'm')}
          {qty('fence', 'sand', '覆沙', 'm')}
          <span />
          {causeRow('fence', true, 'm')}
        </div>
      </Sec>
      <Sec title="植栽" extra={<span className="pt-block__sub">倒伏、壓損、覆沙的棵數由「⑤ 異常樹木」自動加總</span>}>
        <div className="ld-grid pt-grid-4">
          <Data layout="column" label="種植數量" value={`${tot.planting.toLocaleString('en-US')} 棵`} />
          <Data layout="column" label="倒伏" value={`${pd.倒伏} 棵`} />
          <Data layout="column" label="壓損" value={`${pd.壓損} 棵`} />
          <Data layout="column" label="覆沙" value={`${pd.覆沙} 棵`} />
          <Data layout="column" label="其他" value={`${pd.其他} 棵`} />
          {causeRow('planting', false)}
        </div>
      </Sec>
      <Sec title="水寶盆">
        <div className="ld-grid pt-grid-4">
          <Data layout="column" label="設置數量" value={`${tot.pot.toLocaleString('en-US')} 個`} />
          {qty('pot', 'crush', '壓損', '個')}
          {qty('pot', 'sand', '覆沙', '個')}
          {qty('pot', 'lost', '遺失', '個')}
          {causeRow('pot', true, '個')}
        </div>
      </Sec>
    </>
  );

  const photos = (
    <Sec title="影像記錄">
      <div className="pt-photo-cats">
        {PHOTO_CATEGORIES[r.type].map((c) => {
          const list = r.photos[c] ?? [];
          const other = c === '其他項目';
          const setList = (l: typeof list) => set({ photos: { ...r.photos, [c]: l } });
          return (
            <details key={c} className="pt-photo-cat" open>
              <summary>
                <Icon name="keyboard_arrow_down" size={20} className="pt-photo-cat__arrow" />
                {c}
                {list.length > 0 && <span className="pt-block__sub">{list.length} 項</span>}
              </summary>
              <div className="pt-photo-cat__body">
                {list.map((p, i) => (
                  <div key={i} className={`pt-photo-row ${other ? 'has-name' : ''}`}>
                    {other && (
                      <input className={`pt-line-input ${tried[step] && !p.name?.trim() ? 'is-error' : ''}`} placeholder="請輸入項目名稱" value={p.name ?? ''} onChange={(e) => setList(list.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} />
                    )}
                    <input className={`pt-line-input ${tried[step] && !p.desc.trim() ? 'is-error' : ''}`} placeholder="請輸入說明" value={p.desc} onChange={(e) => setList(list.map((x, j) => (j === i ? { ...x, desc: e.target.value } : x)))} />
                    <Button
                      size="small"
                      variant="outlined"
                      leftIcon="hugeicons:cloud-upload"
                      className="pt-photo-btn"
                      onClick={() =>
                        setUpload({
                          info: [
                            { label: '類別', value: c },
                            { label: '說明', value: `${p.name ? `${p.name}：` : ''}${p.desc || '—'}` },
                          ],
                          apply: (urls) => setList(list.map((x, j) => (j === i ? { ...x, photos: [...x.photos, ...urls] } : x))),
                        })
                      }
                    >
                      {p.photos.length ? `上傳（${p.photos.length}）` : '上傳'}
                    </Button>
                    <IconButton icon="custom:trash-2" label="刪除" onClick={() => setList(list.filter((_, j) => j !== i))} />
                  </div>
                ))}
                <Button variant="text" size="small" leftIcon="mingcute:add-line" className="ld-add" onClick={() => setList([...list, { ...(other ? { name: '' } : {}), desc: '', photos: [] }])}>
                  新增
                </Button>
              </div>
            </details>
          );
        })}
      </div>
    </Sec>
  );

  const abnormal = <AbnormalEditor r={r} trees={siteTrees} tried={!!tried[step]} onChange={(abnormal) => set({ abnormal })} onUpload={setUpload} />;

  const body: Record<string, ReactNode> = {
    基本資訊: basic,
    調查項目: r.type === 'disaster' ? damage : checks,
    基地概況: site,
    影像記錄: photos,
    異常樹木: abnormal,
  };

  return (
    <>
      <PageTitle
        title={quick ? `${TYPE_LABEL[r.type]}｜快速檢視` : `${TYPE_LABEL[r.type]}｜${original ? '繼續填寫' : '新增'}`}
        back={{ label: '返回巡檢報告', onClick: back }}
        actions={
          quick ? (
            <>
              <Button variant="outlined" onClick={back}>
                取消
              </Button>
              <Button variant="outlined" onClick={() => setStep(step - 1)}>
                上一步
              </Button>
              <Button onClick={() => setSign(true)}>送出</Button>
            </>
          ) : (
            <>
              <Button variant="tonal" onClick={() => saveDraft()}>
                儲存草稿
              </Button>
              {step > 0 && (
                <Button variant="outlined" onClick={() => setStep(step - 1)}>
                  上一步
                </Button>
              )}
              <Button onClick={next}>{step === steps.length - 1 ? '快速檢視' : '下一步'}</Button>
            </>
          )
        }
      />
      <div className="pt-detail">
        {quick ? (
          <>
            <SummaryBar r={r} />
            <ReportBody r={{ ...r, time: `${started.current} – 送出時記錄` }} onEdit={(s) => setStep(s)} />
          </>
        ) : (
          <>
            <Card className="pt-stepper-card">
              <Stepper steps={steps.map((s) => ({ label: s }))} current={step} />
            </Card>
            <Card className="pt-form-card" key={stepName}>
              {body[stepName]}
            </Card>
          </>
        )}
      </div>

      <UploadDialog open={!!upload} info={upload?.info ?? []} onClose={() => setUpload(null)} onDone={(urls) => upload?.apply(urls)} />
      <SignatureDialog
        open={sign}
        info={[
          { label: '巡檢編號', value: r.id },
          { label: '巡檢類型', value: TYPE_LABEL[r.type] },
          { label: '土地名稱', value: landName(r.siteId) },
          { label: '巡檢日期', value: ymd(r.date) },
        ]}
        onClose={() => setSign(false)}
        onConfirm={submit}
      />
      <Dialog open={leave} title="尚未儲存，是否儲存草稿？" width={480} primaryText="儲存草稿" onPrimary={() => saveDraft(true)} secondaryText="不儲存" onSecondary={() => navigate('/plant/inspection')} onClose={() => setLeave(false)}>
        <p className="ld-muted pt-dialog-text">儲存後可在列表點「繼續填寫」接續作業；選擇「不儲存」將放棄這次填寫的內容。</p>
      </Dialog>
    </>
  );
}

/* ---------- 異常樹木編輯表 ---------- */
function AbnormalEditor({
  r,
  trees,
  tried,
  onChange,
  onUpload,
}: {
  r: Report;
  trees: ReturnType<typeof useTrees>;
  tried: boolean;
  onChange: (list: AbnormalTree[]) => void;
  onUpload: (u: { info: { label: string; value: string }[]; apply: (urls: string[]) => void }) => void;
}) {
  const [editing, setEditing] = useState<number[]>(() => r.abnormal.map((t, i) => (!t.treeId ? i : -1)).filter((i) => i >= 0));
  const disaster = r.type === 'disaster';
  const sp = (id: string) => trees.find((t) => t.id === id)?.species ?? '—';
  const upd = (i: number, p: Partial<AbnormalTree>) => onChange(r.abnormal.map((t, j) => (j === i ? { ...t, ...p } : t)));
  const issuesText = (t: AbnormalTree) => (disaster ? t.issues.join('、') || '—' : issueText(t.issues));
  return (
    <Sec title="異常樹木" extra={<span className="pt-block__sub">共 {r.abnormal.length} 棵{disaster ? '・倒伏、壓損、覆沙的棵數會自動加總至「③ 調查項目｜植栽」' : ''}</span>}>
      <div className="ow-table-wrap">
        <table className="ow-table pt-abn-table">
          <colgroup>
            <col style={{ width: 176 }} />
            <col style={{ width: 96 }} />
            <col style={{ width: 140 }} />
            <col />
            <col style={{ width: 128 }} />
            <col style={{ width: 88 }} />
          </colgroup>
          <thead>
            <tr>
              <th>樹木編號</th>
              <th>樹種</th>
              <th>狀態</th>
              <th>{disaster ? '損害類型' : '異常項目'}</th>
              <th>影像記錄</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            {r.abnormal.map((t, i) => {
              const ed = editing.includes(i);
              const bad = tried && (!t.treeId || !t.status || !t.issues.length);
              return (
                <tr key={i} className={bad ? 'tone-error' : undefined}>
                  <td>{ed ? <TreePicker trees={trees} value={t.treeId} exclude={r.abnormal.map((x) => x.treeId).filter((x) => x !== t.treeId)} onChange={(treeId) => upd(i, { treeId })} /> : t.treeId}</td>
                  <td>{t.treeId ? sp(t.treeId) : '—'}</td>
                  <td>{ed ? <MiniSelect value={t.status} options={TREE_STATUS} onChange={(status) => upd(i, { status })} /> : <Tag color={TREE_STATUS_COLOR[t.status] ?? 'warning'}>{t.status}</Tag>}</td>
                  <td>{ed ? <IssuePicker value={t.issues} flat={disaster ? DAMAGE_TYPES : undefined} onChange={(issues) => upd(i, { issues })} /> : issuesText(t)}</td>
                  <td>
                    <Button
                      size="small"
                      variant="outlined"
                      leftIcon="hugeicons:cloud-upload"
                      className="pt-photo-btn"
                      onClick={() =>
                        onUpload({
                          info: [
                            { label: '樹木編號', value: t.treeId || '未選擇' },
                            { label: disaster ? '損害類型' : '異常項目', value: issuesText(t) },
                          ],
                          apply: (urls) => upd(i, { photos: [...t.photos, ...urls] }),
                        })
                      }
                    >
                      {t.photos.length ? `上傳（${t.photos.length}）` : '上傳'}
                    </Button>
                  </td>
                  <td>
                    <span className="ow-table__actions">
                      {ed ? (
                        <IconButton icon="mingcute:check-line" label="完成" tone="theme" onClick={() => setEditing((e) => e.filter((x) => x !== i))} />
                      ) : (
                        <IconButton icon="hugeicons:pen-01" label="編輯" onClick={() => setEditing((e) => [...e, i])} />
                      )}
                      <IconButton
                        icon="hugeicons:delete-02"
                        label="刪除"
                        tone="danger"
                        onClick={() => {
                          onChange(r.abnormal.filter((_, j) => j !== i));
                          setEditing((e) => e.filter((x) => x !== i).map((x) => (x > i ? x - 1 : x)));
                        }}
                      />
                    </span>
                  </td>
                </tr>
              );
            })}
            {!r.abnormal.length && (
              <tr>
                <td colSpan={6} className="ow-table__empty">
                  <span className="ld-muted">沒有異常樹木，可直接進入快速檢視；若有請點「新增一列」</span>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <Button
        variant="text"
        size="small"
        leftIcon="mingcute:add-line"
        className="ld-add"
        onClick={() => {
          onChange([...r.abnormal, { treeId: '', status: '需觀察', issues: [], photos: [] }]);
          setEditing((e) => [...e, r.abnormal.length]);
        }}
      >
        新增一列
      </Button>
    </Sec>
  );
}
