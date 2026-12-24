import type { CSSProperties, ReactNode } from 'react';
import { EmptyState } from './EmptyState';
import { Icon } from './Icon';
import './Table.css';

export interface TableColumn<T> {
  key: string;
  title: ReactNode;
  /** 固定寬度（px）；未設定的欄位平均分配剩餘寬度 */
  width?: number;
  align?: 'left' | 'center' | 'right';
  /** 固定在左側（需設定 width）或右側（操作欄） */
  sticky?: 'left' | 'right';
  /** 標題旁顯示排序圖示（Figma other/table_sort） */
  sortable?: boolean;
  /** 標題旁顯示篩選圖示（Figma other/table_filter） */
  filterable?: boolean;
  onSort?: () => void;
  onFilter?: () => void;
  render?: (row: T, index: number) => ReactNode;
}

export interface TableProps<T> {
  columns: TableColumn<T>[];
  data: T[];
  rowKey: (row: T) => string;
  /** 依資料決定整列底色（例：被標記的列） */
  rowTone?: (row: T) => 'error' | 'warning' | 'theme' | undefined;
  empty?: ReactNode;
  className?: string;
  style?: CSSProperties;
}

/** 表格｜對應 Figma Table（Header／Data 儲存格） */
export function Table<T>({ columns, data, rowKey, rowTone, empty, className = '', style }: TableProps<T>) {
  /* 固定左側欄位：累計前面固定欄寬度作為 left，最後一欄加分隔陰影 */
  const lastLeft = columns.map((c) => c.sticky).lastIndexOf('left');
  const cellProps = (c: TableColumn<T>, i: number) => {
    if (c.sticky === 'right') return { className: 'is-sticky-right', style: { textAlign: c.align } as CSSProperties };
    if (c.sticky === 'left') {
      const left = columns.slice(0, i).reduce((s, p) => s + (p.sticky === 'left' ? p.width ?? 0 : 0), 0);
      return {
        className: `is-sticky-left${i === lastLeft ? ' is-sticky-left-last' : ''}`,
        style: { textAlign: c.align, left } as CSSProperties,
      };
    }
    return { style: { textAlign: c.align } as CSSProperties };
  };
  return (
    <div className={`ow-table-wrap ${className}`} style={style}>
      <table className="ow-table" style={{ minWidth: columns.reduce((s, c) => s + (c.width ?? 140), 0) }}>
        <colgroup>
          {columns.map((c) => (
            <col key={c.key} style={c.width ? { width: c.width } : undefined} />
          ))}
        </colgroup>
        <thead>
          <tr>
            {columns.map((c, ci) => (
              <th key={c.key} {...cellProps(c, ci)}>
                <span className="ow-table__th">
                  <span className="ow-table__th-text">{c.title}</span>
                  {c.sortable && (
                    <button type="button" className="ow-table__th-btn" aria-label="排序" onClick={c.onSort}>
                      <Icon name="custom:table-sort" size={18} />
                    </button>
                  )}
                  {c.filterable && (
                    <button type="button" className="ow-table__th-btn" aria-label="篩選" onClick={c.onFilter}>
                      <Icon name="custom:table-filter" size={18} />
                    </button>
                  )}
                </span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.length === 0 ? (
            <tr>
              <td colSpan={columns.length} className="ow-table__empty">
                {empty ?? <EmptyState text="目前沒有資料" />}
              </td>
            </tr>
          ) : (
            data.map((row, i) => {
              const tone = rowTone?.(row);
              return (
                <tr key={rowKey(row)} className={tone ? `tone-${tone}` : undefined}>
                  {columns.map((c, ci) => (
                    <td key={c.key} {...cellProps(c, ci)}>
                      {c.render ? c.render(row, i) : ((row as Record<string, ReactNode>)[c.key] ?? '—')}
                    </td>
                  ))}
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
}
