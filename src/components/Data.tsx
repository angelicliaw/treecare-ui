import type { ReactNode } from 'react';
import './Data.css';

export interface DataProps {
  label: ReactNode;
  value?: ReactNode;
  unit?: ReactNode;
  /** row：左標籤右數值（資訊區）；column：上標籤下數值（唯讀表單） */
  layout?: 'row' | 'column';
  /** 標籤前的主題色圓點（Figma DecoDot） */
  deco?: boolean;
  className?: string;
}

/** 唯讀資料｜對應 Figma Data。唯讀欄位一律用純文字顯示，不使用停用的輸入框。 */
export function Data({ label, value, unit, layout = 'row', deco, className = '' }: DataProps) {
  return (
    <div className={`ow-data ow-data--${layout} ${className}`}>
      <span className="ow-data__label">
        {deco && <span className="ow-data__deco" aria-hidden="true" />}
        {label}
      </span>
      <span className="ow-data__content">
        {value ?? '—'}
        {unit && <span className="ow-data__unit">{unit}</span>}
      </span>
    </div>
  );
}
