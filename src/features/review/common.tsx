import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { Card, DatePicker, Dialog, Icon, RadioGroup, Tag, Textarea, useToast } from '../../components';

/* ======================================================================
 * 審核管理｜共用：標記、審核意見、送出結果
 * ==================================================================== */
export type MarkKind = '需修正' | '需改善';
export interface Mark {
  key: string;
  label: string;
  kind: MarkKind;
  note: string;
  due?: string;
}
export const KIND_COLOR = { 需修正: 'error', 需改善: 'warning', 需重審: 'theme', 退回改善: 'warning', 確認改善: 'success', 通過: 'success' } as const;
export const ymd = (s?: string | null) => (s ? s.replace(/-/g, '/') : '—');
export const DEFAULT_DUE = '2027-01-15';

interface Ctx {
  marks: Record<string, Mark>;
  /** 開啟標記彈窗 */
  open?: (key: string, label: string) => void;
  /** 重審：廠商已修正、等待判定的項目（key → 說明文字） */
  recheck?: Record<string, ReactNode>;
  /** 已排定但尚未發出的需改善（key → 期限） */
  pending?: Record<string, string>;
}
const ReviewCtx = createContext<Ctx>({ marks: {} });
export const ReviewProvider = ReviewCtx.Provider;
export const useReview = () => useContext(ReviewCtx);

export function FlagButton({ onClick, text = '標記' }: { onClick: () => void; text?: string }) {
  return (
    <button type="button" className="rv-flag" onClick={onClick}>
      <Icon name="flag" size={16} />
      {text}
    </button>
  );
}

/**
 * 可標記的項目：未標記時右側有「標記」；已標記時整塊上色並顯示意見與「修改」
 * - layout="row"：內容與標記按鈕左右排列（資料列、人員列）
 * - layout="block"：標記按鈕在上方右側（卡片、區塊）
 */
export function Markable({ k, label, children, layout = 'row', className = '' }: { k: string; label: string; children: ReactNode; layout?: 'row' | 'block'; className?: string }) {
  const { marks, open, recheck, pending } = useReview();
  const m = marks[k];
  const re = recheck?.[k];
  const due = pending?.[k];
  const tone = re ? 'is-recheck' : m ? (m.kind === '需修正' ? 'is-fix' : 'is-imp') : due ? 'is-imp' : '';
  const flag = open && <FlagButton text={m || re || due ? '修改' : '標記'} onClick={() => open(k, label)} />;
  return (
    <div className={`rv-mark rv-mark--${layout} ${tone ? `rv-mark--on ${tone}` : ''} ${className}`}>
      <div className="rv-mark__main">
        <div className="rv-mark__body">{children}</div>
        {flag}
      </div>
      {(m || re || due) && (
        <div className="rv-mark__note">
          {re ? (
            <>
              <Tag color="theme" dot={false}>
                需重審
              </Tag>
              <span>{re}</span>
            </>
          ) : m ? (
            <>
              <Tag color={KIND_COLOR[m.kind]} dot={false}>
                {m.kind}
              </Tag>
              <span>
                {m.note}
                {m.kind === '需改善' && m.due ? `・期限 ${ymd(m.due)}` : ''}
              </span>
            </>
          ) : (
            <>
              <Tag color="warning" dot={false}>
                需改善
              </Tag>
              <span>待發出・期限 {ymd(due)}</span>
            </>
          )}
        </div>
      )}
    </div>
  );
}

/** 只有「標記」標籤（表格內的審核欄） */
export function MarkCell({ k, label }: { k: string; label: string }) {
  const { marks, open, recheck, pending } = useReview();
  const m = marks[k];
  if (recheck?.[k])
    return (
      <button type="button" className="rv-tag-btn" onClick={() => open?.(k, label)} disabled={!open}>
        <Tag color="theme" dot={false}>
          需重審
        </Tag>
      </button>
    );
  if (m)
    return (
      <button type="button" className="rv-tag-btn" onClick={() => open?.(k, label)} disabled={!open}>
        <Tag color={KIND_COLOR[m.kind]} dot={false}>
          {m.kind}
        </Tag>
      </button>
    );
  if (pending?.[k])
    return (
      <Tag color="warning" dot={false}>
        需改善
      </Tag>
    );
  return open ? <FlagButton onClick={() => open(k, label)} /> : <span className="ld-muted">—</span>;
}
export const markTone = (marks: Record<string, Mark>, k: string, recheck?: Record<string, ReactNode>) =>
  recheck?.[k] ? ('theme' as const) : marks[k] ? (marks[k].kind === '需修正' ? ('error' as const) : ('warning' as const)) : undefined;

/* ---------- 審核意見（已標記項目一覽） ---------- */
export function OpinionCard({ marks, intro, withDue = true, onEdit, onRemove, emptyText = '尚未標記任何項目，直接送出代表整份報告通過' }: { marks: Mark[]; intro: string; withDue?: boolean; onEdit: (m: Mark) => void; onRemove: (m: Mark) => void; emptyText?: string }) {
  const fix = marks.filter((m) => m.kind === '需修正').length;
  const imp = marks.length - fix;
  return (
    <Card className="rv-card">
      <div className="rv-head">
        <h3>審核意見</h3>
        <span className="ld-spacer" />
        {fix > 0 && (
          <Tag color="error" dot={false}>
            需修正 {fix}
          </Tag>
        )}
        {imp > 0 && (
          <Tag color="warning" dot={false}>
            需改善 {imp}
          </Tag>
        )}
      </div>
      <p className="rv-intro">{intro}</p>
      {marks.length ? (
        <table className="rv-table">
          <thead>
            <tr>
              {withDue && <th style={{ width: 96 }}>類型</th>}
              <th style={{ width: '28%' }}>項目</th>
              <th>說明</th>
              {withDue && <th style={{ width: 120 }}>改善期限</th>}
              <th style={{ width: 112 }}>操作</th>
            </tr>
          </thead>
          <tbody>
            {marks.map((m) => (
              <tr key={m.key}>
                {withDue && (
                  <td>
                    <Tag color={KIND_COLOR[m.kind]} dot={false}>
                      {m.kind}
                    </Tag>
                  </td>
                )}
                <td className="rv-table__item">{m.label}</td>
                <td>{m.note}</td>
                {withDue && <td>{m.kind === '需改善' ? ymd(m.due) : '—'}</td>}
                <td>
                  <span className="rv-ops">
                    <button type="button" className="at-link" onClick={() => onEdit(m)}>
                      編輯
                    </button>
                    <button type="button" className="at-link rv-danger" onClick={() => onRemove(m)}>
                      刪除
                    </button>
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <div className="rv-empty">{emptyText}</div>
      )}
    </Card>
  );
}

/* ---------- 標記問題 ---------- */
export function MarkDialog({
  target,
  existing,
  kinds = ['需修正', '需改善'],
  onClose,
  onSave,
  onRemove,
}: {
  target: { key: string; label: string } | null;
  existing?: Mark;
  kinds?: MarkKind[];
  onClose: () => void;
  onSave: (m: Mark) => void;
  onRemove?: () => void;
}) {
  const toast = useToast();
  const [kind, setKind] = useState<MarkKind>(kinds[0]);
  const [note, setNote] = useState('');
  const [due, setDue] = useState(DEFAULT_DUE);
  const [tried, setTried] = useState(false);
  useEffect(() => {
    if (!target) return;
    setKind(existing?.kind ?? kinds[0]);
    setNote(existing?.note ?? '');
    setDue(existing?.due ?? DEFAULT_DUE);
    setTried(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target]);
  return (
    <Dialog
      open={!!target}
      title="標記問題"
      width={560}
      primaryText="確定"
      onPrimary={() => {
        setTried(true);
        if (!note.trim() || (kind === '需改善' && !due)) return;
        onSave({ key: target!.key, label: target!.label, kind, note: note.trim(), due: kind === '需改善' ? due : undefined });
        toast(existing ? '已更新標記' : '標記完成');
        onClose();
      }}
      secondaryText={existing && onRemove ? '取消標記' : '取消'}
      onSecondary={existing && onRemove ? () => (onRemove(), toast('已取消標記', 'info'), onClose()) : undefined}
      onClose={onClose}
    >
      <div className="rv-dialog">
        <div className="rv-dialog__item">
          <span>項目</span>
          <b>{target?.label}</b>
        </div>
        {kinds.length > 1 && (
          <RadioGroup<MarkKind>
            name="mark-kind"
            label="問題類型"
            required
            options={[
              { value: '需修正', label: '需修正（資料有缺或有誤）' },
              { value: '需改善', label: '需改善（現場需處理）' },
            ]}
            value={kind}
            onChange={setKind}
          />
        )}
        <Textarea label="說明" required rows={4} placeholder={kind === '需修正' ? '例：數量與異常樹木不符，請確認' : '例：請噴灑藥劑防治並追蹤'} value={note} error={tried && !note.trim() ? '請填寫說明' : undefined} onChange={(e) => setNote(e.target.value)} />
        {kind === '需改善' && <DatePicker label="改善期限" required value={due} error={tried && !due ? '請選擇改善期限' : undefined} onChange={setDue} />}
      </div>
    </Dialog>
  );
}

/* ---------- 送出結果（確認彈窗） ---------- */
export interface ResultGroup {
  tag: string;
  color: 'error' | 'warning' | 'success' | 'theme';
  title: ReactNode;
  lines: ReactNode[];
}
export function ResultDialog({ open, title, subject = '報告狀態將變為', status, statusColor, groups, confirmText = '確認送出', onConfirm, onClose }: { open: boolean; title: string; subject?: string; status: string; statusColor: 'error' | 'warning' | 'success' | 'theme' | 'blue'; groups: ResultGroup[]; confirmText?: string; onConfirm: () => void; onClose: () => void }) {
  return (
    <Dialog open={open} title={title} width={620} primaryText={confirmText} onPrimary={onConfirm} onClose={onClose}>
      <div className="rv-result">
        <div className="rv-result__status">
          <span>{subject}</span>
          <Tag color={statusColor} dot={false}>
            {status}
          </Tag>
        </div>
        <div className="rv-result__groups">
          {groups.map((g, i) => (
            <div key={i} className="rv-result__group">
              <div className="rv-result__title">
                <Tag color={g.color} dot={false}>
                  {g.tag}
                </Tag>
                <b>{g.title}</b>
              </div>
              {g.lines.map((l, k) => (
                <span key={k} className="rv-result__line">
                  {l}
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>
    </Dialog>
  );
}

/* ---------- 重審判定表 ---------- */
export interface JudgeRow {
  key: string;
  label: ReactNode;
  opinion: string;
  before?: string;
  after?: ReactNode;
  reply?: string;
}
export function JudgeCard({ title = '需重審項目', intro, rows, judge, onJudge, extra }: { title?: string; intro: string; rows: JudgeRow[]; judge: Record<string, 'pass' | 'fix'>; onJudge: (k: string, v: 'pass' | 'fix') => void; extra?: ReactNode }) {
  return (
    <Card className="rv-card">
      <div className="rv-head">
        <h3>{title}</h3>
        <span className="ld-spacer" />
        <Tag color="theme" dot={false}>
          需重審 {rows.length}
        </Tag>
        {extra}
      </div>
      <p className="rv-intro">{intro}</p>
      <table className="rv-table">
        <thead>
          <tr>
            <th style={{ width: '22%' }}>項目</th>
            <th style={{ width: '24%' }}>審核意見</th>
            <th>廠商修正內容</th>
            <th style={{ width: 200 }}>判定</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key}>
              <td>
                <Tag color="error" dot={false}>
                  需修正
                </Tag>
                <div className="rv-table__item rv-mt4">{r.label}</div>
              </td>
              <td>{r.opinion}</td>
              <td className="rv-diff">
                {r.before && <s>修改前：{r.before}</s>}
                {r.after && <span>修改後：{r.after}</span>}
                <span>修正說明：{r.reply || <span className="ld-muted">（廠商未填寫）</span>}</span>
              </td>
              <td>
                <RadioGroup<'pass' | 'fix'>
                  name={`judge-${r.key}`}
                  options={[
                    { value: 'pass', label: '通過' },
                    { value: 'fix', label: '仍需修正' },
                  ]}
                  value={judge[r.key] ?? 'pass'}
                  onChange={(v) => onJudge(r.key, v)}
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}

/** 審核歷程 */
export function HistoryList({ items }: { items: { label: string; time: string; by: string; note?: string }[] }) {
  if (!items.length) return null;
  return (
    <div className="rv-section">
      <div className="rv-head">
        <h3>審核歷程</h3>
      </div>
      <ol className="ow-timeline">
        {items.map((h, i) => (
          <li key={i} className="ow-time-node">
            <span className="ow-time-node__lead" aria-hidden="true">
              <span className="ow-time-node__dot" />
              {i < items.length - 1 && <span className="ow-time-node__line" />}
            </span>
            <span className="ow-time-node__content">
              <span className="ow-time-node__label">{h.label}</span>
              <span className="ow-time-node__time">
                {h.time}・{h.by}
                {h.note ? `｜${h.note}` : ''}
              </span>
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}

export const nowText = () => {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}/${p(d.getMonth() + 1)}/${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
};
export const todayIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/** 標記狀態管理 */
export function useMarks(initial: Mark[] = []) {
  const [marks, setMarks] = useState<Record<string, Mark>>(() => Object.fromEntries(initial.map((m) => [m.key, m])));
  const [target, setTarget] = useState<{ key: string; label: string } | null>(null);
  const list = Object.values(marks);
  return {
    marks,
    list,
    target,
    open: (key: string, label: string) => setTarget({ key, label }),
    close: () => setTarget(null),
    save: (m: Mark) => setMarks((x) => ({ ...x, [m.key]: m })),
    remove: (key: string) =>
      setMarks((x) => {
        const n = { ...x };
        delete n[key];
        return n;
      }),
  };
}
