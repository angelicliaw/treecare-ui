import type { ReactNode } from 'react';
import './Field.css';

export interface FieldProps {
  label?: ReactNode;
  required?: boolean;
  /** 欄位下方說明（Figma Supporting-Text） */
  help?: ReactNode;
  /** 錯誤訊息，有值時以紅字取代說明 */
  error?: ReactNode;
  htmlFor?: string;
  className?: string;
  children: ReactNode;
}

/** 表單欄位外框：Label（含必填 *）＋ 控制項 ＋ 說明文字。Input、Select、DatePicker 共用。 */
export function Field({ label, required, help, error, htmlFor, className = '', children }: FieldProps) {
  return (
    <div className={`ow-field ${className}`}>
      {label != null && (
        <label className="ow-field__label" htmlFor={htmlFor}>
          {required && <span className="ow-field__required">*</span>}
          {label}
        </label>
      )}
      {children}
      {(error || help) && <div className={`ow-field__help ${error ? 'is-error' : ''}`}>{error || help}</div>}
    </div>
  );
}
