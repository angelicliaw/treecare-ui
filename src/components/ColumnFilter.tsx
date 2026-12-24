import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from './Icon';
import { Menu, MenuItem } from './Menu';
import './ColumnFilter.css';

function usePopover() {
  const btn = useRef<HTMLButtonElement>(null);
  const pop = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  const open = () => {
    const r = btn.current?.getBoundingClientRect();
    if (r) setPos({ top: r.bottom + 6, left: Math.min(r.left - 8, window.innerWidth - 240) });
  };
  const close = () => setPos(null);
  useEffect(() => {
    if (!pos) return;
    const h = (e: MouseEvent) => {
      const t = e.target as Node;
      if (!pop.current?.contains(t) && !btn.current?.contains(t)) setPos(null);
    };
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setPos(null);
    document.addEventListener('mousedown', h);
    document.addEventListener('keydown', esc);
    window.addEventListener('scroll', close, true);
    return () => {
      document.removeEventListener('mousedown', h);
      document.removeEventListener('keydown', esc);
      window.removeEventListener('scroll', close, true);
    };
  }, [pos]);
  return { btn, pop, pos, open, close, toggle: () => (pos ? close() : open()) };
}

export interface FilterTitleProps {
  title: ReactNode;
  /** 篩選選項（Figma other/table_filter）；value 為 null 代表全部 */
  options?: string[];
  value?: string | null;
  onChange?: (v: string | null) => void;
  /** 關鍵字搜尋（Figma MaterialSymbols search） */
  search?: string;
  onSearch?: (v: string) => void;
  /** 排序（Figma other/table_sort） */
  sort?: 'asc' | 'desc' | null;
  onSort?: () => void;
}

/** 表格標題列：標題＋篩選／搜尋／排序圖示（點擊後在標題下方跳出選單） */
export function FilterTitle({ title, options, value, onChange, search, onSearch, sort, onSort }: FilterTitleProps) {
  const f = usePopover();
  const s = usePopover();
  return (
    <span className="ow-th">
      <span className="ow-th__text">{title}</span>
      {onSearch && (
        <button ref={s.btn} type="button" className={`ow-th__btn ${search ? 'is-on' : ''}`} aria-label="搜尋" onClick={s.toggle}>
          <Icon name="search" size={16} />
        </button>
      )}
      {onSort && (
        <button type="button" className={`ow-th__btn ${sort ? 'is-on' : ''}`} aria-label="排序" onClick={onSort}>
          <Icon name="custom:table-sort" size={18} style={sort === 'desc' ? { transform: 'scaleY(-1)' } : undefined} />
        </button>
      )}
      {options && (
        <button ref={f.btn} type="button" className={`ow-th__btn ${value ? 'is-on' : ''}`} aria-label="篩選" onClick={f.toggle}>
          <Icon name="custom:table-filter" size={18} />
        </button>
      )}
      {f.pos &&
        options &&
        createPortal(
          <div ref={f.pop} className="ow-th__pop" style={f.pos}>
            <Menu>
              <MenuItem selected={!value} onClick={() => (onChange?.(null), f.close())}>
                全部
              </MenuItem>
              {options.map((o) => (
                <MenuItem key={o} selected={value === o} onClick={() => (onChange?.(o), f.close())}>
                  {o}
                </MenuItem>
              ))}
            </Menu>
          </div>,
          document.body,
        )}
      {s.pos &&
        createPortal(
          <div ref={s.pop} className="ow-th__pop" style={s.pos}>
            <Menu className="ow-th__search">
              <input autoFocus placeholder="輸入關鍵字" value={search ?? ''} onChange={(e) => onSearch?.(e.target.value)} />
              {search && (
                <button type="button" onClick={() => onSearch?.('')}>
                  清除
                </button>
              )}
            </Menu>
          </div>,
          document.body,
        )}
    </span>
  );
}
