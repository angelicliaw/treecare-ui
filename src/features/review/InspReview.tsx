import { useMemo, useState, type ReactNode } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { Button, Card, Data, DatePicker, Dialog, Icon, PageTitle, Tag, Textarea, useToast } from '../../components';
import { useAuth } from '../../app/auth';
import { useTrees } from '../plant/data';
import { PHOTO_CATEGORIES, TREE_STATUS_COLOR, TYPE_LABEL, TYPHOON_GROUPS, DAILY_CHECKS, issueText, photoCount, abnormalChecks, reportStore, reportTitle, useReports, type ImproveItem, type Report } from '../plant/inspection';
import { RESULT_COLOR } from '../plant/InspSections';
import { PhotoViewer } from '../plant/InspWidgets';
import { focusOf } from '../plant/inspPhotos';
import { DAMAGE_LABEL, basicItems, damageMeta, damageRows, findItem, itemTitle, toImprove } from '../plant/inspItems';
import { DEFAULT_DUE, FlagButton, HistoryList, JudgeCard, MarkCell, MarkDialog, Markable, OpinionCard, ResultDialog, ReviewProvider, nowText, todayIso, useMarks, useReview, ymd, type Mark, type ResultGroup } from './common';

/* ---------- 審核狀態（由巡檢報告的狀態推導） ---------- */
export type InspReviewState = '待審核' | '待重審' | '待確認改善' | '退回修正' | '待改善' | '已完成';
export function inspState(r: Report): InspReviewState | null {
  if (r.status === '草稿') return null;
  if (r.status === '退回') return '退回修正';
  if (!r.improve) return r.fixes ? '待重審' : '待審核';
  if (r.improve.status === '待改善') return '待改善';
  if (r.improve.status === '待確認') return '待確認改善';
  return '已完成';
}
export const INSP_STATE_COLOR: Record<InspReviewState, 'warning' | 'theme' | 'blue' | 'error' | 'success'> = { 待審核: 'warning', 待重審: 'theme', 待確認改善: 'blue', 退回修正: 'error', 待改善: 'warning', 已完成: 'success' };
const ADMIN = (name?: string) => `${name ?? '林益凡'}（管理員）`;

/* ======================================================================
 * 報告內容（可標記）
 * ==================================================================== */
function Section({ title, extra, children }: { title: ReactNode; extra?: ReactNode; children: ReactNode }) {
  return (
    <section className="rv-section">
      <div className="rv-head">
        <h3>{title}</h3>
        {extra}
      </div>
      {children}
    </section>
  );
}

function BasicBlock({ r, plain }: { r: Report; plain?: boolean }) {
  return (
    <Section title="基本資訊">
      <div className="rv-grid3">
        {basicItems(r).map((f) =>
          plain ? (
            <Data key={f.key} label={f.label} value={f.value} />
          ) : (
            <Markable key={f.key} k={f.key} label={`基本資訊｜${f.label}`}>
              <Data label={f.label} value={f.value} />
            </Markable>
          ),
        )}
      </div>
    </Section>
  );
}

function CheckCell({ r, k, label }: { r: Report; k: string; label: string }) {
  const c = r.checks[k];
  return (
    <Markable k={`check:${k}`} label={`調查項目｜${label}`} layout="block" className="rv-check">
      <span className="rv-check__label">{label}</span>
      {c?.result ? <Tag color={RESULT_COLOR[c.result]}>{c.result}</Tag> : <span className="ld-muted">未填寫</span>}
      {c?.note && <span className="rv-check__note">備註：{c.note}</span>}
    </Markable>
  );
}

function ChecksBlock({ r }: { r: Report }) {
  if (r.type === 'daily')
    return (
      <Section title="調查項目">
        <div className="rv-grid4">
          {DAILY_CHECKS.map((c) => (
            <CheckCell key={c.key} r={r} k={c.key} label={c.label} />
          ))}
        </div>
      </Section>
    );
  return (
    <Section title="調查項目">
      <div className="rv-groups">
        {TYPHOON_GROUPS.map((g) => (
          <div key={g.title} className="rv-group">
            <span className="rv-group__title">{g.title}</span>
            <div className="rv-grid3">
              {g.items.map((it) => (
                <CheckCell key={it.key} r={r} k={it.key} label={it.label} />
              ))}
            </div>
          </div>
        ))}
      </div>
    </Section>
  );
}

function DamageBlock({ r }: { r: Report }) {
  return (
    <Section title="損害調查">
      <div className="rv-damage">
        {Object.keys(DAMAGE_LABEL).map((b) => (
          <Markable key={b} k={`damage:${b}`} label={`損害調查｜${DAMAGE_LABEL[b]}`} layout="block" className="rv-damage__block">
            <b className="rv-damage__title">{DAMAGE_LABEL[b]}</b>
            <div className="rv-damage__cols">
              <div>
                {damageRows(r, b).map(([k, v]) => (
                  <div key={k} className="rv-kv">
                    <span>{k}</span>
                    <span>{v}</span>
                  </div>
                ))}
              </div>
              <div>
                {damageMeta(r, b).map(([k, v]) => (
                  <div key={k} className="rv-kv">
                    <span>{k}</span>
                    <span>{v}</span>
                  </div>
                ))}
              </div>
            </div>
          </Markable>
        ))}
      </div>
    </Section>
  );
}

function PhotosBlock({ r, onView }: { r: Report; onView: (title: string, photos: string[]) => void }) {
  const cats = PHOTO_CATEGORIES[r.type];
  return (
    <Section title="影像記錄">
      <div className="at-collapse">
        {cats.map((cat) => {
          const list = r.photos[cat] ?? [];
          return (
            <details key={cat} className="at-collapse__item rv-details" open={list.length > 0}>
              <summary className="at-collapse__head">
                <Icon name="keyboard_arrow_down" size={20} className="rv-details__arrow" />
                {cat}
                <span className="at-head__extra">（{list.length} 筆）</span>
              </summary>
              <div className="at-collapse__body">
                {list.length ? (
                  list.map((p, i) => (
                    <Markable key={i} k={`photo:${cat}:${i}`} label={`影像記錄｜${cat}｜${p.name ? `${p.name}：` : ''}${p.desc}`.slice(0, 40)}>
                      <div className="rv-photo-row">
                        <span>
                          {p.name ? `${p.name}｜` : ''}
                          {p.desc}
                        </span>
                        <Button size="small" variant="outlined" disabled={!p.photos.length} onClick={() => onView(`${cat}｜${p.desc}`, p.photos)}>
                          查看圖片{p.photos.length > 1 ? `（${p.photos.length}）` : ''}
                        </Button>
                      </div>
                    </Markable>
                  ))
                ) : (
                  <span className="ld-muted">沒有影像</span>
                )}
              </div>
            </details>
          );
        })}
      </div>
    </Section>
  );
}

function TreesBlock({ r, onView }: { r: Report; onView: (title: string, photos: string[]) => void }) {
  const trees = useTrees();
  const { marks, recheck } = useReview();
  if (r.type === 'typhoon') return null;
  return (
    <Section title="異常樹木" extra={<span className="at-head__extra">（{r.abnormal.length} 棵）</span>}>
      <table className="rv-table rv-table--trees">
        <thead>
          <tr>
            <th style={{ width: 160 }}>樹木編號</th>
            <th style={{ width: 100 }}>樹種</th>
            <th style={{ width: 110 }}>狀態</th>
            <th>{r.type === 'disaster' ? '損害類型' : '異常項目'}</th>
            <th style={{ width: 120 }}>影像記錄</th>
            <th style={{ width: 96 }}>審核</th>
          </tr>
        </thead>
        <tbody>
          {r.abnormal.map((t) => {
            const k = `tree:${t.treeId}`;
            const tone = recheck?.[k] ? 'is-recheck' : marks[k] ? (marks[k].kind === '需修正' ? 'is-fix' : 'is-imp') : '';
            return (
              <tr key={t.treeId} className={tone}>
                <td>{t.treeId}</td>
                <td>{trees.find((x) => x.id === t.treeId)?.species ?? '—'}</td>
                <td>
                  <Tag color={TREE_STATUS_COLOR[t.status] ?? 'warning'}>{t.status}</Tag>
                </td>
                <td>{r.type === 'disaster' ? t.issues.join('、') : issueText(t.issues)}</td>
                <td>
                  <Button size="small" variant="outlined" block disabled={!t.photos.length} onClick={() => onView(`異常樹木｜${t.treeId}`, t.photos)}>
                    {t.photos.length ? `查看（${t.photos.length}）` : '無影像'}
                  </Button>
                </td>
                <td>
                  <MarkCell k={k} label={`異常樹木｜${t.treeId}`} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </Section>
  );
}

function ReportContent({ r }: { r: Report }) {
  const [view, setView] = useState<{ title: string; photos: string[] } | null>(null);
  const onView = (title: string, photos: string[]) => setView({ title, photos });
  return (
    <>
      <BasicBlock r={r} />
      {r.type === 'disaster' ? <DamageBlock r={r} /> : <ChecksBlock r={r} />}
      <PhotosBlock r={r} onView={onView} />
      <TreesBlock r={r} onView={onView} />
      <HistoryList items={r.history.map((h) => ({ label: h.title, time: h.time, by: h.by, note: h.note }))} />
      <PhotoViewer open={!!view} title={view?.title ?? ''} photos={view?.photos ?? []} onClose={() => setView(null)} />
    </>
  );
}

function SummaryTags({ r, state }: { r: Report; state: InspReviewState }) {
  const rounds = r.history.filter((h) => h.title.includes('送出')).length;
  return (
    <>
      <Tag color={INSP_STATE_COLOR[state]}>{state}</Tag>
      {state === '待重審' && <Tag color="inactive">第 {rounds} 次送審</Tag>}
      {r.type !== 'disaster' && <Tag color={abnormalChecks(r) ? 'error' : 'success'}>異常 {abnormalChecks(r)} 項</Tag>}
      <Tag color="inactive">影像 {photoCount(r)} 張</Tag>
      {r.type !== 'typhoon' && <Tag color={r.abnormal.length ? 'warning' : 'inactive'}>異常樹木 {r.abnormal.length} 棵</Tag>}
    </>
  );
}

/* ======================================================================
 * 巡檢報告審核／重審／確認改善／檢視
 * ==================================================================== */
export function InspReviewPage() {
  const { id } = useParams();
  const r = useReports().find((x) => x.id === id);
  if (!r) return <Navigate to="/review/inspection" replace />;
  const state = inspState(r);
  if (!state) return <Navigate to="/review/inspection" replace />;
  if (state === '待確認改善') return <ConfirmImprove key={r.id} r={r} />;
  return <ReviewReport key={r.id + state} r={r} state={state} />;
}

function ReviewReport({ r, state }: { r: Report; state: InspReviewState }) {
  const navigate = useNavigate();
  const toast = useToast();
  const { user } = useAuth();
  const editable = state === '待審核' || state === '待重審';
  const m = useMarks();
  const [judge, setJudge] = useState<Record<string, 'pass' | 'fix'>>({});
  const [confirm, setConfirm] = useState(false);
  const fixes = state === '待重審' ? r.fixes ?? {} : {};
  const fixKeys = Object.keys(fixes);
  const pending = state === '待重審' ? Object.fromEntries((r.pendingImprove ?? []).map((p) => [p.key, p.due])) : undefined;
  const recheck = useMemo(
    () => Object.fromEntries(fixKeys.map((k) => [k, judge[k] === 'fix' ? '判定仍需修正' : `${r.fixBefore?.[k] ? `修改前 ${r.fixBefore[k]} → ` : ''}修改後 ${findItem(r, k)?.value.split('・')[0] ?? '—'}`])),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [r, judge],
  );

  /* 送出後的結果 */
  const newFix = m.list.filter((x) => x.kind === '需修正');
  const newImp = m.list.filter((x) => x.kind === '需改善');
  const stillFix = fixKeys.filter((k) => judge[k] === 'fix');
  const improveAll: ImproveItem[] = [
    ...(state === '待重審' ? (r.pendingImprove ?? []).filter((p) => !m.marks[p.key]) : []),
    ...newImp.map((x) => toImprove(r, x.key, x.note, x.due ?? DEFAULT_DUE)),
  ];
  const returning = newFix.length + stillFix.length > 0;
  const nextStatus = returning ? '退回修正' : improveAll.length ? '待改善' : '已完成';

  const groups: ResultGroup[] = [];
  if (returning)
    groups.push({
      tag: '需修正',
      color: 'error',
      title: `${newFix.length + stillFix.length} 項｜立即退回通知廠商修正`,
      lines: [...stillFix.map((k) => `・${itemTitle(r, k)}（重審仍需修正）`), ...newFix.map((x) => `・${x.label}`)],
    });
  if (state === '待重審' && fixKeys.length - stillFix.length > 0)
    groups.push({ tag: '通過', color: 'success', title: `${fixKeys.length - stillFix.length} 項｜重審通過`, lines: fixKeys.filter((k) => !stillFix.includes(k)).map((k) => `・${itemTitle(r, k)}`) });
  if (improveAll.length)
    groups.push({
      tag: '需改善',
      color: 'warning',
      title: `${improveAll.length} 項｜${returning ? '修正通過後才通知廠商處理' : '通知廠商處理'}`,
      lines: improveAll.map((x) => `・${x.source}｜${x.title}（期限 ${ymd(x.due)}）`),
    });
  groups.push({ tag: '通過', color: 'success', title: '其餘項目', lines: ['未標記的欄位與項目皆視為通過'] });

  const submit = () => {
    const by = ADMIN(user?.name);
    const time = nowText();
    if (returning) {
      const nextFixes: Record<string, string> = {};
      const before: Record<string, string> = {};
      stillFix.forEach((k) => {
        nextFixes[k] = fixes[k];
        before[k] = r.fixBefore?.[k] ?? '';
      });
      newFix.forEach((x) => {
        nextFixes[x.key] = x.note;
        before[x.key] = findItem(r, x.key)?.value ?? '';
      });
      reportStore.upsert({
        ...r,
        status: '退回',
        fixes: nextFixes,
        fixBefore: before,
        fixReplies: {},
        pendingImprove: improveAll,
        history: [...r.history, { title: state === '待重審' ? '重審退回修正' : '退回修正', time, by, note: `需修正 ${Object.keys(nextFixes).length} 項${improveAll.length ? `、需改善 ${improveAll.length} 項` : ''}` }],
      });
      toast('審核已送出，已退回廠商修正');
    } else {
      reportStore.upsert({
        ...r,
        fixes: null,
        fixBefore: undefined,
        fixReplies: undefined,
        pendingImprove: undefined,
        improve: improveAll.length ? { status: '待改善', items: improveAll.map((x) => ({ ...x, assigned: todayIso() })) } : { status: '無需改善', items: [] },
        history: [...r.history, { title: improveAll.length ? `${state === '待重審' ? '重審' : '審核'}通過・發出改善 ${improveAll.length} 項` : `${state === '待重審' ? '重審' : '審核'}通過（無需改善）`, time, by }],
      });
      toast('審核已送出');
    }
    setConfirm(false);
    navigate('/review/inspection');
  };

  const title = state === '待重審' ? '巡檢報告重審' : state === '待審核' ? '巡檢報告審核' : `巡檢報告｜${state}`;
  return (
    <>
      <PageTitle title={`${title}｜${TYPE_LABEL[r.type]}`} back={{ label: '返回審核管理', onClick: () => navigate('/review/inspection') }} actions={editable && <Button onClick={() => setConfirm(true)}>送出審核結果</Button>} />
      <div className="pt-detail">
        <Card className="pt-summary">
          <span className="pt-summary__title">{reportTitle(r)}</span>
          <span className="ld-spacer" />
          <SummaryTags r={r} state={state} />
        </Card>
        {state === '待重審' && (
          <JudgeCard
            intro="廠商已修正以下項目，請逐項判定；全部通過後，需改善項目才會發給廠商並開始計算期限。"
            rows={fixKeys.map((k) => ({ key: k, label: itemTitle(r, k), opinion: fixes[k], before: r.fixBefore?.[k], after: findItem(r, k)?.value, reply: r.fixReplies?.[k] }))}
            judge={judge}
            onJudge={(k, v) => setJudge({ ...judge, [k]: v })}
            extra={
              r.pendingImprove?.length ? (
                <Tag color="warning" dot={false}>
                  需改善 {r.pendingImprove.length}（待發出）
                </Tag>
              ) : null
            }
          />
        )}
        {editable && (
          <OpinionCard
            marks={m.list}
            intro={state === '待重審' ? '如發現新的問題，可在下方項目點「標記」補充意見。' : '未標記的項目視為通過。有問題的項目請點選旁邊的「標記」新增意見；有需修正項目時會先退回廠商修正，修正通過後才發出改善項目。'}
            emptyText={state === '待重審' ? '沒有新增的意見' : undefined}
            onEdit={(x) => m.open(x.key, x.label)}
            onRemove={(x) => m.remove(x.key)}
          />
        )}
        {state === '退回修正' && r.fixes && (
          <Card className="rv-card">
            <div className="rv-head">
              <h3>等待廠商修正</h3>
              <span className="ld-spacer" />
              <Tag color="error" dot={false}>
                需修正 {Object.keys(r.fixes).length}
              </Tag>
            </div>
            <ul className="rv-list">
              {Object.entries(r.fixes).map(([k, v]) => (
                <li key={k}>
                  <b>{itemTitle(r, k)}</b>　{v}
                </li>
              ))}
            </ul>
          </Card>
        )}
        <Card className="pt-report-body rv-body">
          <ReviewProvider value={{ marks: m.marks, open: editable ? m.open : undefined, recheck, pending }}>
            <ReportContent r={r} />
          </ReviewProvider>
        </Card>
        {(state === '待改善' || state === '已完成') && r.improve && <ImproveSummary r={r} />}
      </div>
      <MarkDialog target={m.target} existing={m.target ? m.marks[m.target.key] : undefined} onClose={m.close} onSave={m.save} onRemove={() => m.target && m.remove(m.target.key)} />
      <ResultDialog open={confirm} title="送出審核結果" status={nextStatus} statusColor={returning ? 'error' : improveAll.length ? 'warning' : 'success'} groups={groups} onConfirm={submit} onClose={() => setConfirm(false)} />
    </>
  );
}

/** 已發出的改善項目（檢視模式） */
function ImproveSummary({ r }: { r: Report }) {
  const items = [...(r.improveDone ?? []), ...(r.improve?.items ?? [])];
  if (!items.length) return null;
  return (
    <Card className="rv-card">
      <div className="rv-head">
        <h3>改善項目</h3>
        <span className="ld-spacer" />
        <Tag color={r.improve?.status === '已改善' ? 'success' : 'warning'}>{r.improve?.status}</Tag>
      </div>
      <table className="rv-table">
        <thead>
          <tr>
            <th style={{ width: '26%' }}>項目</th>
            <th>改善要求</th>
            <th>廠商回報</th>
            <th style={{ width: 110 }}>期限</th>
          </tr>
        </thead>
        <tbody>
          {items.map((it) => (
            <tr key={it.key + it.due}>
              <td className="rv-table__item">
                {it.source}｜{it.title}
              </td>
              <td>{it.requirement}</td>
              <td>{it.reply || <span className="ld-muted">尚未回報</span>}</td>
              <td>{ymd(it.due)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}

/* ======================================================================
 * 確認改善
 * ==================================================================== */
interface Ret {
  key: string;
  label: string;
  reason: string;
  due: string;
}
function ConfirmImprove({ r }: { r: Report }) {
  const navigate = useNavigate();
  const toast = useToast();
  const { user } = useAuth();
  const items = r.improve?.items ?? [];
  const [ret, setRet] = useState<Record<string, Ret>>({});
  const [target, setTarget] = useState<ImproveItem | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [view, setView] = useState<{ title: string; photos: string[] } | null>(null);
  const reply = [...r.history].reverse().find((h) => h.title.includes('改善回報'));
  const returned = Object.values(ret);
  const ok = items.filter((it) => !ret[it.key]);
  const label = (it: ImproveItem) => `${it.source}｜${it.title}`;

  const submit = () => {
    const by = ADMIN(user?.name);
    const time = nowText();
    if (returned.length) {
      reportStore.upsert({
        ...r,
        improveDone: [...(r.improveDone ?? []), ...ok],
        improve: { status: '待改善', items: items.filter((it) => ret[it.key]).map((it) => ({ ...it, due: ret[it.key].due, returnNote: ret[it.key].reason, reply: '', photos: [] })) },
        history: [...r.history, { title: `確認改善 ${ok.length} 項・退回改善 ${returned.length} 項`, time, by }],
      });
      toast('確認結果已送出，已退回廠商重新改善');
    } else {
      reportStore.upsert({ ...r, improveDone: [...(r.improveDone ?? []), ...ok], improve: { status: '已改善', items }, history: [...r.history, { title: `確認改善 ${ok.length} 項・結案`, time, by }] });
      toast('確認結果已送出，改善項目已結案');
    }
    setConfirm(false);
    navigate('/review/inspection');
  };

  const groups: ResultGroup[] = [];
  if (ok.length) groups.push({ tag: '確認改善', color: 'success', title: `${ok.length} 項｜結案`, lines: ok.map((it) => `・${label(it)}`) });
  if (returned.length) groups.push({ tag: '退回改善', color: 'warning', title: `${returned.length} 項｜廠商需重新改善並回報`, lines: returned.map((x) => `・${x.label}（新期限 ${ymd(x.due)}）`) });

  const Thumbs = ({ photos, title }: { photos: string[]; title: string }) =>
    photos.length ? (
      <div className="rv-thumbs">
        {photos.slice(0, 4).map((src, i) => (
          <button key={i} type="button" className="rv-thumb" onClick={() => setView({ title, photos })}>
            <img src={src} alt="" style={{ objectPosition: focusOf(src) }} />
          </button>
        ))}
      </div>
    ) : (
      <span className="ld-muted">沒有影像</span>
    );

  return (
    <>
      <PageTitle title="確認改善" back={{ label: '返回審核管理', onClick: () => navigate('/review/inspection') }} actions={<Button onClick={() => setConfirm(true)}>送出確認結果</Button>} />
      <div className="pt-detail">
        <Card className="pt-summary">
          <span className="pt-summary__title">{reportTitle(r)}</span>
          <span className="ld-spacer" />
          <Tag color="blue">待確認改善 {items.length}</Tag>
        </Card>
        <Card className="rv-card">
          <div className="rv-head">
            <h3>退回改善項目</h3>
            <span className="ld-spacer" />
            {returned.length > 0 && (
              <Tag color="warning" dot={false}>
                退回改善 {returned.length}
              </Tag>
            )}
          </div>
          <p className="rv-intro">廠商回報的改善項目預設為確認改善；改善不合格的項目，請點選旁邊的「退回改善」並填寫原因與新期限。</p>
          {returned.length ? (
            <table className="rv-table">
              <thead>
                <tr>
                  <th style={{ width: '28%' }}>項目</th>
                  <th>退回原因</th>
                  <th style={{ width: 120 }}>新改善期限</th>
                  <th style={{ width: 112 }}>操作</th>
                </tr>
              </thead>
              <tbody>
                {returned.map((x) => (
                  <tr key={x.key}>
                    <td className="rv-table__item">{x.label}</td>
                    <td>{x.reason}</td>
                    <td>{ymd(x.due)}</td>
                    <td>
                      <span className="rv-ops">
                        <button type="button" className="at-link" onClick={() => setTarget(items.find((it) => it.key === x.key) ?? null)}>
                          編輯
                        </button>
                        <button
                          type="button"
                          className="at-link rv-danger"
                          onClick={() => {
                            const n = { ...ret };
                            delete n[x.key];
                            setRet(n);
                          }}
                        >
                          刪除
                        </button>
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <div className="rv-empty">全部確認改善，送出後結案</div>
          )}
        </Card>
        <Card className="pt-report-body rv-body">
          <ReviewProvider value={{ marks: {} }}>
            <BasicBlock r={r} plain />
          </ReviewProvider>
          <Section title={`改善項目（${items.length}）`}>
            <div className="rv-imps">
              {items.map((it) => {
                const x = ret[it.key];
                return (
                  <div key={it.key} className={`rv-imp ${x ? 'is-imp' : ''}`}>
                    <div className="rv-imp__head">
                      <b>{label(it)}</b>
                      <span className="ld-spacer" />
                      <span className="rv-imp__due">期限 {ymd(it.due)}</span>
                      <FlagButton text={x ? '修改' : '退回改善'} onClick={() => setTarget(it)} />
                    </div>
                    <div className="rv-imp__cols">
                      <div>
                        <span className="rv-imp__label">改善前</span>
                        <p>{it.requirement}</p>
                        <Thumbs photos={it.evidence ?? []} title={`改善前｜${it.title}`} />
                        <span className="rv-imp__meta">指定日期 {ymd(it.assigned)}</span>
                      </div>
                      <div>
                        <span className="rv-imp__label">改善後（廠商回報）</span>
                        <p>{it.reply || <span className="ld-muted">廠商未填寫說明</span>}</p>
                        <Thumbs photos={it.photos} title={`改善後｜${it.title}`} />
                        <span className="rv-imp__meta">回報時間 {it.repliedAt ?? reply?.time ?? '—'}</span>
                      </div>
                    </div>
                    {x && (
                      <div className="rv-mark__note">
                        <Tag color="warning" dot={false}>
                          退回改善
                        </Tag>
                        <span>
                          {x.reason}・新期限 {ymd(x.due)}
                        </span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </Section>
          <HistoryList items={r.history.map((h) => ({ label: h.title, time: h.time, by: h.by, note: h.note }))} />
        </Card>
      </div>
      <ReturnImproveDialog
        item={target}
        existing={target ? ret[target.key] : undefined}
        onClose={() => setTarget(null)}
        onSave={(reason, due) => target && setRet({ ...ret, [target.key]: { key: target.key, label: label(target), reason, due } })}
      />
      <ResultDialog open={confirm} title="送出確認結果" status={returned.length ? '待改善' : '已改善'} statusColor={returned.length ? 'warning' : 'success'} groups={groups} onConfirm={submit} onClose={() => setConfirm(false)} />
      <PhotoViewer open={!!view} title={view?.title ?? ''} photos={view?.photos ?? []} onClose={() => setView(null)} />
    </>
  );
}

function ReturnImproveDialog({ item, existing, onClose, onSave }: { item: ImproveItem | null; existing?: Ret; onClose: () => void; onSave: (reason: string, due: string) => void }) {
  const toast = useToast();
  const [reason, setReason] = useState('');
  const [due, setDue] = useState('2027-01-10');
  const [tried, setTried] = useState(false);
  const [key, setKey] = useState('');
  if (item && item.key !== key) {
    setKey(item.key);
    setReason(existing?.reason ?? '');
    setDue(existing?.due ?? '2027-01-10');
    setTried(false);
  }
  if (!item && key) setKey('');
  return (
    <Dialog
      open={!!item}
      title="退回改善"
      width={560}
      primaryText="確認退回"
      onPrimary={() => {
        setTried(true);
        if (!reason.trim() || !due) return;
        onSave(reason.trim(), due);
        toast('已標記退回改善');
        onClose();
      }}
      onClose={onClose}
    >
      {item && (
        <div className="rv-dialog">
          <div className="ld-grid ld-grid--2">
            <Data layout="column" label="改善項目" value={`${item.source}｜${item.title}`} />
            <Data layout="column" label="原改善期限" value={ymd(item.due)} />
          </div>
          <Textarea label="退回原因" required rows={4} placeholder="例：未提供改善後的近照，請補充後重新回報" value={reason} error={tried && !reason.trim() ? '請填寫退回原因' : undefined} onChange={(e) => setReason(e.target.value)} />
          <DatePicker label="新改善期限" required value={due} error={tried && !due ? '請選擇新期限' : undefined} onChange={setDue} />
        </div>
      )}
    </Dialog>
  );
}

export type { Mark };
