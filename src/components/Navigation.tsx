import type { ReactNode } from 'react';
import { Icon } from './Icon';
import './Navigation.css';

/* ---------------- Tabs（Tertiary） ---------------- */
export interface TabItem<K extends string = string> {
  key: K;
  label: ReactNode;
  count?: number;
}
/** 頁籤｜對應 Figma Tertiary-Tab-Unit（例：巡檢報告／生長勢調查／每日收工） */
export function Tabs<K extends string = string>({ items, value, onChange }: { items: TabItem<K>[]; value: K; onChange?: (k: K) => void }) {
  return (
    <div className="ow-tabs" role="tablist">
      {items.map((t) => (
        <button key={t.key} type="button" role="tab" aria-selected={t.key === value} className={`ow-tab ${t.key === value ? 'is-active' : ''}`} onClick={() => onChange?.(t.key)}>
          <span className="ow-tab__wrapper">
            {t.label}
            {t.count != null && `（${t.count}）`}
          </span>
        </button>
      ))}
    </div>
  );
}

/* ---------------- Segmented ---------------- */
/** 分段切換｜對應 Figma Segmented（例：氣溫／降雨量／濕度、快速檢視分頁） */
export function Segmented<K extends string = string>({ items, value, onChange }: { items: TabItem<K>[]; value: K; onChange?: (k: K) => void }) {
  return (
    <div className="ow-segmented" role="tablist">
      {items.map((t) => (
        <button key={t.key} type="button" role="tab" aria-selected={t.key === value} className={`ow-segmented__unit ${t.key === value ? 'is-active' : ''}`} onClick={() => onChange?.(t.key)}>
          {t.label}
          {t.count != null && `（${t.count}）`}
        </button>
      ))}
    </div>
  );
}

/* ---------------- Pagination ---------------- */
export interface PaginationProps {
  total: number;
  page: number;
  pageSize: number;
  onChange?: (page: number) => void;
  onPageSizeChange?: (size: number) => void;
  /** 顯示「跳頁」輸入框 */
  jumper?: boolean;
}

/** 頁碼清單：頁數多時以「…」省略（1 … 4 5 6 … 40） */
function pageList(page: number, pages: number): (number | 'gap')[] {
  if (pages <= 7) return Array.from({ length: pages }, (_, i) => i + 1);
  const set = new Set([1, pages, page - 1, page, page + 1]);
  if (page <= 4) [2, 3, 4, 5].forEach((p) => set.add(p));
  if (page >= pages - 3) [pages - 4, pages - 3, pages - 2, pages - 1].forEach((p) => set.add(p));
  const list = [...set].filter((p) => p >= 1 && p <= pages).sort((a, b) => a - b);
  const out: (number | 'gap')[] = [];
  list.forEach((p, i) => {
    if (i && p - list[i - 1] > 1) out.push('gap');
    out.push(p);
  });
  return out;
}

/** 分頁｜對應 Figma Pagination（頁碼、共 N 筆資料、每頁筆數、跳頁） */
export function Pagination({ total, page, pageSize, onChange, onPageSizeChange, jumper }: PaginationProps) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const go = (p: number) => onChange?.(Math.min(pages, Math.max(1, p)));
  return (
    <nav className="ow-pagination" aria-label="分頁">
      <div className="ow-pagination__pages">
        <button type="button" className="ow-page-btn" aria-label="上一頁" disabled={page <= 1} onClick={() => go(page - 1)}>
          <Icon name="keyboard_arrow_left" rounded size={20} />
        </button>
        {pageList(page, pages).map((p, i) =>
          p === 'gap' ? (
            <span key={`g${i}`} className="ow-page-gap" aria-hidden="true">
              •••
            </span>
          ) : (
            <button key={p} type="button" className={`ow-page-btn ${p === page ? 'is-active' : ''}`} aria-current={p === page ? 'page' : undefined} onClick={() => go(p)}>
              {p}
            </button>
          ),
        )}
        <button type="button" className="ow-page-btn" aria-label="下一頁" disabled={page >= pages} onClick={() => go(page + 1)}>
          <Icon name="keyboard_arrow_right" rounded size={20} />
        </button>
      </div>
      <span className="ow-pagination__spacer" />
      <span className="ow-pagination__total">共 {total} 筆資料</span>
      <select className="ow-pagination__size" value={pageSize} onChange={(e) => onPageSizeChange?.(Number(e.target.value))} aria-label="每頁筆數">
        {[10, 20, 50].map((n) => (
          <option key={n} value={n}>
            {n} 條／頁
          </option>
        ))}
      </select>
      {jumper && (
        <label className="ow-pagination__jump">
          跳頁
          <input
            type="number"
            min={1}
            max={pages}
            aria-label="跳至頁碼"
            onKeyDown={(e) => {
              if (e.key !== 'Enter') return;
              const n = Number((e.target as HTMLInputElement).value);
              if (n) go(n);
              (e.target as HTMLInputElement).value = '';
            }}
          />
        </label>
      )}
    </nav>
  );
}

/* ---------------- Stepper ---------------- */
export interface StepItem {
  label: ReactNode;
  supporting?: ReactNode;
}
/** 步驟條｜對應 Figma Stepper（component/Step：Finished／In-progress／Todo） */
export function Stepper({ steps, current }: { steps: StepItem[]; current: number }) {
  return (
    <ol className="ow-stepper">
      {steps.map((s, i) => {
        const state = i < current ? 'finished' : i === current ? 'progress' : 'todo';
        return (
          <li key={i} className={`ow-step is-${state}`}>
            <span className="ow-step__badge">{state === 'finished' ? <Icon name="mingcute:check-line" size={24} /> : i + 1}</span>
            <span className="ow-step__content">
              <span className="ow-step__label">{s.label}</span>
              {s.supporting && <span className="ow-step__supporting">{s.supporting}</span>}
            </span>
            {i < steps.length - 1 && <span className="ow-step__line" aria-hidden="true" />}
          </li>
        );
      })}
    </ol>
  );
}

/* ---------------- Timeline ---------------- */
export interface TimelineItem {
  label: ReactNode;
  time?: ReactNode;
  detail?: ReactNode;
}
/** 時間軸｜對應 Figma Time-Node（審核歷程） */
export function Timeline({ items }: { items: TimelineItem[] }) {
  return (
    <ol className="ow-timeline">
      {items.map((it, i) => (
        <li key={i} className="ow-time-node">
          <span className="ow-time-node__lead" aria-hidden="true">
            <span className="ow-time-node__dot" />
            {i < items.length - 1 && <span className="ow-time-node__line" />}
          </span>
          <span className="ow-time-node__content">
            <span className="ow-time-node__label">{it.label}</span>
            {it.time && <span className="ow-time-node__time">{it.time}</span>}
            {it.detail && <span className="ow-time-node__detail">{it.detail}</span>}
          </span>
        </li>
      ))}
    </ol>
  );
}
