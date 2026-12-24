import { useMemo, useState, type ReactNode } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { Button, Card, Data, Icon, PageTitle, Segmented, Select, Tag } from '../../components';
import { useToast } from '../../components';
import { useAuth } from '../../app/auth';
import { landName } from '../plant/data';
import {
  WORKER_TYPES,
  actualOf,
  catUnit,
  closeoutStore,
  fmt,
  landLabel,
  leaveCount,
  plantSum,
  tripKm,
  typeOf,
  useCloseouts,
  useTrips,
  vehicleByPlate,
  vendorExpected,
  type Closeout,
  type FixIssue,
  type LandLog,
  type VehicleTrip,
} from '../attendance/data';
import { StatsTab } from '../attendance/DailyView';
import { HistoryList, JudgeCard, MarkCell, MarkDialog, Markable, OpinionCard, ResultDialog, ReviewProvider, nowText, useMarks, useReview, ymd, type Mark, type ResultGroup } from './common';

/* ---------- 審核狀態 ---------- */
export type DailyReviewState = '待審核' | '待重審' | '退回修正' | '已完成';
export function dailyState(c: Closeout): DailyReviewState | null {
  if (c.status === '待審核' || c.status === '待重審' || c.status === '退回修正' || c.status === '已完成') return c.status;
  return null;
}
export const DAILY_STATE_COLOR = { 待審核: 'warning', 待重審: 'theme', 退回修正: 'error', 已完成: 'success' } as const;

/* ======================================================================
 * 可標記項目：代碼、名稱、目前內容
 * ==================================================================== */
const leaveText = (l: { kind: string; hours: number | null }) => `${l.kind || '—'} ${l.hours ?? 0} 小時`;
export function coValue(c: Closeout, key: string, trips: VehicleTrip[] = []): string {
  const [sec, a, b] = key.split(':');
  const land = c.lands.find((l) => l.siteId === a);
  const i = Number(b);
  switch (sec) {
    case 'basic':
      return (
        { date: ymd(c.date), vendor: c.vendor, expected: `${vendorExpected(c.vendor, c.date)} 人`, actual: `${actualOf(c)} 人`, leave: `${leaveCount(c)} 人`, lands: `${c.lands.length} 筆` } as Record<string, string>
      )[a] ?? '—';
    case 'leave': {
      const l = c.leaves.find((x) => x.worker === a);
      return l ? `${a} ${leaveText(l)}` : '（已移除）';
    }
    case 'tlands':
      return c.tomorrow.lands.map(landName).join('、') || '—';
    case 'titems':
      return c.tomorrow.items.join('、') || '—';
    case 'tcrew': {
      const x = c.tomorrow.crew.find((y) => y.worker === a);
      return x ? `${a} ${x.hours ?? 0} 小時` : '（已移除）';
    }
    case 'tleave': {
      const l = c.tomorrow.leaves.find((x) => x.worker === a);
      return l ? `${a} ${leaveText(l)}` : '（已移除）';
    }
    case 'crew': {
      const x = land?.crew[i];
      return x ? `${x.worker} ${x.hours ?? 0} 小時` : '—';
    }
    case 'planted':
    case 'replanted': {
      const r = land?.[sec][i];
      return r ? `${r.species}（${r.spec}）${r.qty ?? 0} ${catUnit(r.cat)}` : '—';
    }
    case 'machine': {
      const m = land?.machines[i];
      return m ? `${m.name} ${m.units ?? 0} 台・${m.trips ?? 0} 趟` : '—';
    }
    case 'work': {
      const w = land?.works.find((x) => x.item === b);
      return w ? `${w.item}：${w.rows.map((r) => [r.vehicle, r.units != null && `${r.units} 台`, r.trips != null && `${r.trips} 趟`, r.qty != null && `${r.qty} 棵`].filter(Boolean).join(' ')).join('；') || '—'}` : '—';
    }
    case 'note':
      return land?.note || '—';
    case 'vehicle': {
      const t = trips.find((x) => x.id === a);
      const r = t?.rows[i];
      return r ? `${vehicleByPlate(r.plate)?.name ?? ''} ${r.plate} ${fmt(r.start ?? 0)}→${fmt(r.end ?? 0)} km` : '—';
    }
  }
  return '—';
}
const SECTION: Record<string, FixIssue['section']> = { basic: 'basic', leave: 'leave', tlands: 'tomorrow', titems: 'tomorrow', tcrew: 'tomorrow', tleave: 'tomorrow', crew: 'crew', planted: 'planted', replanted: 'replanted', machine: 'machine', work: 'work', note: 'note', vehicle: 'vehicle' };
function toIssue(c: Closeout, m: Mark, trips: VehicleTrip[]): FixIssue {
  const [sec, a, b] = m.key.split(':');
  const site = c.lands.some((l) => l.siteId === a) ? a : '';
  return { key: m.key, label: m.label, siteId: site, section: SECTION[sec] ?? 'basic', index: Number(b) || 0, text: m.note, before: coValue(c, m.key, trips) };
}

/* ======================================================================
 * 收工內容（可標記）
 * ==================================================================== */
function Head({ title, extra }: { title: ReactNode; extra?: ReactNode }) {
  return (
    <div className="rv-head">
      <h3>{title}</h3>
      {extra != null && <span className="at-head__extra">{extra}</span>}
    </div>
  );
}
function Groups({ vendor, items }: { vendor: string; items: { k: string; label: string; name: string; text: string }[] }) {
  return (
    <div className="at-groups">
      {WORKER_TYPES.map((t) => {
        const list = items.filter((x) => typeOf(x.name, vendor) === t);
        return (
          <div key={t} className="at-group">
            <b>
              {t}（{list.length}）
            </b>
            {list.length ? (
              list.map((x) => (
                <Markable key={x.k} k={x.k} label={x.label} className="rv-mark--tight">
                  <div className="at-group__row">
                    <span>{x.name}</span>
                    <span className="at-group__val">{x.text}</span>
                  </div>
                </Markable>
              ))
            ) : (
              <span className="ld-muted">—</span>
            )}
          </div>
        );
      })}
    </div>
  );
}

function BasicTab({ c, trips }: { c: Closeout; trips: VehicleTrip[] }) {
  const B = (k: string, label: string, value: ReactNode) => (
    <Markable k={`basic:${k}`} label={`基本資訊｜${label}`}>
      <Data label={label} value={value} />
    </Markable>
  );
  const rows = trips.flatMap((t) => t.rows.map((r, i) => ({ t, r, i })));
  const { marks, recheck } = useReview();
  return (
    <Card className="at-body rv-body">
      <Head title="基本資訊" />
      <div className="rv-grid3">
        {B('date', '出勤日期', ymd(c.date))}
        {B('expected', '應到人數', `${vendorExpected(c.vendor, c.date)} 人`)}
        {B('leave', '請假人數', `${leaveCount(c)} 人`)}
        {B('vendor', '廠商名稱', c.vendor)}
        {B('actual', '實到人數', `${actualOf(c)} 人`)}
        {B('lands', '出勤土地', `${c.lands.length} 筆`)}
      </div>
      <Head title={<span className="at-sub">今日請假人員</span>} extra={`（${leaveCount(c)} 人）`} />
      <Groups vendor={c.vendor} items={c.leaves.map((l) => ({ k: `leave:${l.worker}`, label: `今日請假人員｜${l.worker}`, name: l.worker, text: leaveText(l) }))} />
      <hr className="at-hr" />
      <Head title="明日工項" />
      <div className="rv-grid1">
        <Markable k="tlands:" label="明日工項｜出勤土地">
          <Data label="出勤土地" value={c.tomorrow.lands.map(landName).join('、') || '—'} />
        </Markable>
        <Markable k="titems:" label="明日工項｜工作項目">
          <Data label="工作項目" value={c.tomorrow.items.join('、') || '—'} />
        </Markable>
      </div>
      <Head title={<span className="at-sub">明日出勤人員</span>} extra={`（${c.tomorrow.crew.length} 人）`} />
      <Groups vendor={c.vendor} items={c.tomorrow.crew.map((x) => ({ k: `tcrew:${x.worker}`, label: `明日出勤人員｜${x.worker}`, name: x.worker, text: `${x.hours ?? 0} 小時` }))} />
      <Head title={<span className="at-sub">明日請假人員</span>} extra={`（${c.tomorrow.leaves.length} 人）`} />
      <Groups vendor={c.vendor} items={c.tomorrow.leaves.map((l) => ({ k: `tleave:${l.worker}`, label: `明日請假人員｜${l.worker}`, name: l.worker, text: leaveText(l) }))} />
      <hr className="at-hr" />
      <Head title="當日出勤車輛" extra={`（${rows.length} 台次）`} />
      {rows.length ? (
        <table className="rv-table">
          <thead>
            <tr>
              <th>出勤土地</th>
              <th>車輛</th>
              <th>車牌</th>
              <th className="r">起始里程</th>
              <th className="r">結束里程</th>
              <th className="r">行駛里程</th>
              <th style={{ width: 96 }}>審核</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ t, r, i }) => {
              const k = `vehicle:${t.id}:${i}`;
              return (
                <tr key={k} className={recheck?.[k] ? 'is-recheck' : marks[k] ? 'is-fix' : ''}>
                  <td>{landName(t.siteId)}</td>
                  <td>{vehicleByPlate(r.plate)?.name ?? '—'}</td>
                  <td>{r.plate}</td>
                  <td className="r">{fmt(r.start ?? 0)} km</td>
                  <td className="r">{fmt(r.end ?? 0)} km</td>
                  <td className="r">{fmt(tripKm(r))} km</td>
                  <td>
                    <MarkCell k={k} label={`當日出勤車輛｜${landName(t.siteId)}｜${r.plate}`} />
                  </td>
                </tr>
              );
            })}
            <tr className="rv-table__total">
              <td colSpan={5}>合計</td>
              <td className="r">{fmt(rows.reduce((s, x) => s + tripKm(x.r), 0))} km</td>
              <td />
            </tr>
          </tbody>
        </table>
      ) : (
        <span className="ld-muted">這天沒有登記出勤車輛</span>
      )}
    </Card>
  );
}

function LandsTab({ c, initial }: { c: Closeout; initial?: string }) {
  const [siteId, setSiteId] = useState(initial || c.lands[0]?.siteId || '');
  const { marks, recheck } = useReview();
  const land: LandLog | undefined = c.lands.find((l) => l.siteId === siteId) ?? c.lands[0];
  if (!land) return <Card className="at-body">沒有出勤土地</Card>;
  const L = landName(land.siteId);
  const count = (id: string) => Object.keys({ ...marks, ...recheck }).filter((k) => k.split(':')[1] === id).length;
  return (
    <Card className="at-body rv-body">
      <Select
        label="土地名稱"
        className="at-land-select"
        value={land.siteId}
        onChange={setSiteId}
        options={c.lands.map((l) => ({ value: l.siteId, label: count(l.siteId) ? `${landLabel(l.siteId)}・已標記 ${count(l.siteId)} 項` : landLabel(l.siteId) }))}
      />
      <hr className="at-hr" />
      <Head title="出勤人員" extra={`（${land.crew.length} 人）`} />
      <Groups vendor={c.vendor} items={land.crew.map((x, i) => ({ k: `crew:${land.siteId}:${i}`, label: `${L}｜出勤人員｜${x.worker}`, name: x.worker, text: `${x.hours ?? 0} 小時` }))} />
      <hr className="at-hr" />
      <Head title="植栽新植" extra={`（${plantSum(land.planted)} 株）`} />
      {land.planted.length ? (
        <div className="at-cards">
          {land.planted.map((r, i) => (
            <div key={i} className="at-card">
              <b>{r.cat}</b>
              <Markable k={`planted:${land.siteId}:${i}`} label={`${L}｜植栽新植｜${r.cat}（${r.species}）`} className="rv-mark--tight">
                <div className="at-group__row">
                  <span>
                    {r.species}（{r.spec}）
                  </span>
                  <span className="at-group__val">
                    {r.qty ?? 0} {catUnit(r.cat)}
                  </span>
                </div>
              </Markable>
            </div>
          ))}
        </div>
      ) : (
        <span className="ld-muted">—</span>
      )}
      <hr className="at-hr" />
      <Head title="植栽補植" extra={`（${plantSum(land.replanted)} 株）`} />
      {land.replanted.length ? (
        <div className="at-cards at-cards--2">
          {land.replanted.map((r, i) => (
            <div key={i} className="at-card">
              <b>{r.cat}</b>
              <Markable k={`replanted:${land.siteId}:${i}`} label={`${L}｜植栽補植｜${r.cat}（${r.species}）`} className="rv-mark--tight">
                <div className="at-group__row">
                  <span>
                    {r.species}（{r.spec}）
                  </span>
                  <span className="at-group__val">
                    {r.qty ?? 0} {catUnit(r.cat)}
                  </span>
                </div>
                <span className="at-card__note">
                  原因：{r.reason || '—'}
                  {r.note ? `・${r.note}` : ''}
                </span>
              </Markable>
            </div>
          ))}
        </div>
      ) : (
        <span className="ld-muted">—</span>
      )}
      <hr className="at-hr" />
      <Head title="工作項目" />
      {land.works.length ? (
        <div className="at-collapse">
          {land.works.map((w) => (
            <details key={w.item} className="at-collapse__item rv-details" open>
              <summary className="at-collapse__head">
                <Icon name="keyboard_arrow_down" size={20} className="rv-details__arrow" />
                {w.item}
              </summary>
              <div className="at-collapse__body">
                <Markable k={`work:${land.siteId}:${w.item}`} label={`${L}｜工作項目｜${w.item}`} layout="block">
                  <div className="at-cards at-cards--2">
                    {w.rows.length ? (
                      w.rows.map((r, i) => (
                        <div key={i} className="at-card">
                          <div className="at-group__row">
                            <b>{r.vehicle || '未使用車輛'}</b>
                            <span className="at-group__val">{[r.units != null && `${r.units} 台`, r.trips != null && `${r.trips} 趟`, r.qty != null && `${r.qty} 棵`].filter(Boolean).join('・') || '—'}</span>
                          </div>
                          <span className="at-card__note">備註：{r.note || '—'}</span>
                        </div>
                      ))
                    ) : (
                      <span className="ld-muted">沒有填寫明細</span>
                    )}
                  </div>
                </Markable>
              </div>
            </details>
          ))}
        </div>
      ) : (
        <span className="ld-muted">—</span>
      )}
      <hr className="at-hr" />
      <Head title="機具管理" extra={`（${land.machines.length} 筆）`} />
      {land.machines.length ? (
        <div className="at-cards at-cards--2">
          {land.machines.map((m, i) => (
            <div key={i} className="at-card">
              <Markable k={`machine:${land.siteId}:${i}`} label={`${L}｜機具管理｜${m.name}`} className="rv-mark--tight">
                <b>{m.name}</b>
                <span>{[m.units != null && `${m.units} 台`, m.trips != null && `${m.trips} 趟`].filter(Boolean).join('・') || '—'}</span>
                <span className="at-card__note">備註：{m.note || '—'}</span>
              </Markable>
            </div>
          ))}
        </div>
      ) : (
        <span className="ld-muted">—</span>
      )}
      <hr className="at-hr" />
      <Markable k={`note:${land.siteId}`} label={`${L}｜備註`} layout="block">
        <Head title="備註" />
        <p className="at-note">{land.note || '—'}</p>
      </Markable>
    </Card>
  );
}

/* ======================================================================
 * 每日收工審核／重審／檢視
 * ==================================================================== */
export function DailyReviewPage() {
  const { id } = useParams();
  const c = useCloseouts().find((x) => x.id === id);
  if (!c) return <Navigate to="/review/daily" replace />;
  const state = dailyState(c);
  if (!state) return <Navigate to="/review/daily" replace />;
  return <Inner key={c.id + state} c={c} state={state} />;
}

function Inner({ c, state }: { c: Closeout; state: DailyReviewState }) {
  const navigate = useNavigate();
  const toast = useToast();
  const { user } = useAuth();
  const allTrips = useTrips();
  const trips = useMemo(() => allTrips.filter((t) => t.vendor === c.vendor && t.date === c.date), [allTrips, c]);
  const editable = state === '待審核' || state === '待重審';
  const m = useMarks();
  const [judge, setJudge] = useState<Record<string, 'pass' | 'fix'>>({});
  const [confirm, setConfirm] = useState(false);
  const issues = state === '待重審' ? c.issues ?? [] : [];
  const firstSite = [...m.list.map((x) => x.key), ...issues.map((x) => x.key)].map((k) => k.split(':')[1]).find((s) => c.lands.some((l) => l.siteId === s));
  const [tab, setTab] = useState<'basic' | 'stats' | 'lands'>(state === '待重審' && issues.some((x) => x.siteId) ? 'lands' : 'basic');
  const recheck = useMemo(() => Object.fromEntries(issues.map((is) => [is.key, judge[is.key] === 'fix' ? '判定仍需修正' : `修改前 ${is.before ?? '—'} → 修改後 ${coValue(c, is.key, trips)}`])), [issues, judge, c, trips]);

  const stillFix = issues.filter((is) => judge[is.key] === 'fix');
  const returning = stillFix.length + m.list.length > 0;
  const groups: ResultGroup[] = [];
  if (returning) groups.push({ tag: '需修正', color: 'error', title: `${stillFix.length + m.list.length} 項｜退回廠商修正`, lines: [...stillFix.map((x) => `・${x.label}（重審仍需修正）`), ...m.list.map((x) => `・${x.label}`)] });
  if (issues.length - stillFix.length > 0) groups.push({ tag: '通過', color: 'success', title: `${issues.length - stillFix.length} 項｜重審通過`, lines: issues.filter((x) => judge[x.key] !== 'fix').map((x) => `・${x.label}`) });
  groups.push({ tag: '通過', color: 'success', title: '其餘項目', lines: ['未標記的欄位與項目皆視為通過'] });

  const submit = () => {
    const by = `${user?.name ?? '林益凡'}（管理員）`;
    const time = nowText();
    if (returning) {
      const next: FixIssue[] = [...stillFix.map((x) => ({ ...x, reply: undefined })), ...m.list.map((x) => toIssue(c, x, trips))];
      closeoutStore.upsert({ ...c, status: '退回修正', issues: next, history: [...c.history, { label: state === '待重審' ? '重審退回修正' : '退回修正', time, by, note: `需修正 ${next.length} 項` }] });
      toast('審核已送出，已退回廠商修正');
    } else {
      closeoutStore.upsert({ ...c, status: '已完成', issues: undefined, history: [...c.history, { label: state === '待重審' ? '重審通過' : '審核通過', time, by }] });
      toast('審核已送出，收工記錄已完成');
    }
    setConfirm(false);
    navigate('/review/daily');
  };

  const n = m.list.length + issues.length;
  return (
    <>
      <PageTitle
        title={state === '待重審' ? '每日收工重審' : state === '待審核' ? '每日收工審核' : `每日收工｜${state}`}
        back={{ label: '返回審核管理', onClick: () => navigate('/review/daily') }}
        actions={editable && <Button onClick={() => setConfirm(true)}>送出審核結果</Button>}
      />
      <div className="pt-detail">
        <Card className="pt-summary at-summary">
          <span className="pt-summary__title">
            {ymd(c.date)}・{c.vendor}・出勤土地 {c.lands.length} 筆
          </span>
          <span className="ld-spacer" />
          <Tag color={DAILY_STATE_COLOR[state]}>{state}</Tag>
          <Tag color={actualOf(c) + leaveCount(c) < vendorExpected(c.vendor, c.date) ? 'warning' : 'success'}>
            實到 {actualOf(c)}／應到 {vendorExpected(c.vendor, c.date)}
          </Tag>
          <Tag color="warning">請假 {leaveCount(c)} 人</Tag>
        </Card>
        {state === '待重審' && (
          <JudgeCard
            intro="廠商已修正以下項目，請逐項判定；全部通過後收工記錄即完成。"
            rows={issues.map((is) => ({ key: is.key, label: is.label, opinion: is.text, before: is.before, after: coValue(c, is.key, trips), reply: is.reply }))}
            judge={judge}
            onJudge={(k, v) => setJudge({ ...judge, [k]: v })}
          />
        )}
        {editable && (
          <OpinionCard
            marks={m.list}
            withDue={false}
            intro={state === '待重審' ? '如發現新的問題，可在下方項目點「標記」補充。' : '未標記的項目視為通過。有問題的項目請點選旁邊的「標記」並填寫說明，送出後會退回廠商修正。'}
            emptyText={state === '待重審' ? '沒有新增的意見' : '尚未標記任何項目，直接送出代表整份收工記錄通過'}
            onEdit={(x) => m.open(x.key, x.label)}
            onRemove={(x) => m.remove(x.key)}
          />
        )}
        {state === '退回修正' && c.issues?.length ? (
          <Card className="rv-card">
            <div className="rv-head">
              <h3>等待廠商修正</h3>
              <span className="ld-spacer" />
              <Tag color="error" dot={false}>
                需修正 {c.issues.length}
              </Tag>
            </div>
            <ul className="rv-list">
              {c.issues.map((is) => (
                <li key={is.key}>
                  <b>{is.label}</b>　{is.text}
                </li>
              ))}
            </ul>
          </Card>
        ) : null}
        <div>
          <Segmented
            items={[
              { key: 'basic', label: '基本資訊' },
              { key: 'stats', label: '人力植栽統計' },
              { key: 'lands', label: n && firstSite ? `各土地明細（${[...m.list.map((x) => x.key), ...issues.map((x) => x.key)].filter((k) => c.lands.some((l) => l.siteId === k.split(':')[1])).length}）` : '各土地明細' },
            ]}
            value={tab}
            onChange={setTab}
          />
        </div>
        <ReviewProvider value={{ marks: m.marks, open: editable ? m.open : undefined, recheck }}>
          {tab === 'basic' ? <BasicTab c={c} trips={trips} /> : tab === 'stats' ? <StatsTab c={c} /> : <LandsTab c={c} initial={firstSite} />}
        </ReviewProvider>
        <Card className="at-body">
          <HistoryList items={c.history} />
        </Card>
      </div>
      <MarkDialog target={m.target} existing={m.target ? m.marks[m.target.key] : undefined} kinds={['需修正']} onClose={m.close} onSave={m.save} onRemove={() => m.target && m.remove(m.target.key)} />
      <ResultDialog
        open={confirm}
        title="送出審核結果"
        subject="收工記錄狀態將變為"
        status={returning ? '退回修正' : '已完成'}
        statusColor={returning ? 'error' : 'success'}
        groups={groups}
        onConfirm={submit}
        onClose={() => setConfirm(false)}
      />
    </>
  );
}
