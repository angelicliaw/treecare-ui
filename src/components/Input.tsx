import { useId, useState, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from 'react';
import { Field } from './Field';
import { Icon } from './Icon';

interface BaseFieldProps {
  label?: ReactNode;
  required?: boolean;
  help?: ReactNode;
  error?: ReactNode;
  className?: string;
}

export interface InputProps extends BaseFieldProps, Omit<InputHTMLAttributes<HTMLInputElement>, 'size' | 'className'> {
  size?: 'large' | 'small';
  /** tonal：淺綠底（預設）；outlined：白底＋框線（登入頁） */
  appearance?: 'tonal' | 'outlined';
  /** 前方圖示，例如搜尋框用 search */
  leadingIcon?: string;
  /** 單位，例如「小時」「株」 */
  unit?: string;
  /** 顯示清除按鈕 */
  clearable?: boolean;
  onClear?: () => void;
}

/**
 * 輸入框｜對應 Figma Input（Style=Tonal）
 * type="password" 時自動提供顯示／隱藏切換（Figma View）。
 */
export function Input({
  label,
  required,
  help,
  error,
  className,
  size = 'large',
  appearance = 'tonal',
  leadingIcon,
  unit,
  clearable,
  onClear,
  type = 'text',
  disabled,
  id,
  ...rest
}: InputProps) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const [show, setShow] = useState(false);
  const isPassword = type === 'password';
  return (
    <Field label={label} required={required} help={help} error={error} htmlFor={inputId} className={className}>
      <div className={`ow-control ow-control--${size} ow-control--${appearance} ${error ? 'is-error' : ''} ${disabled ? 'is-disabled' : ''}`}>
        {leadingIcon && <Icon name={leadingIcon} size={20} className="ow-control__icon" />}
        <input
          id={inputId}
          className="ow-control__input"
          type={isPassword && show ? 'text' : type}
          disabled={disabled}
          aria-invalid={!!error}
          {...rest}
        />
        {unit && <span className="ow-control__unit">{unit}</span>}
        {clearable && !disabled && (
          <button type="button" className="ow-control__btn" aria-label="清除" onClick={onClear}>
            <Icon name="mingcute:close-line" size={20} />
          </button>
        )}
        {isPassword && (
          <button type="button" className="ow-control__btn" aria-label={show ? '隱藏密碼' : '顯示密碼'} onClick={() => setShow((s) => !s)}>
            <Icon name={show ? 'hugeicons:view' : 'hugeicons:view-off'} size={20} />
          </button>
        )}
      </div>
    </Field>
  );
}

export interface TextareaProps extends BaseFieldProps, Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'className'> {}

/** 多行文字｜對應 Figma Input（Size=TextArea） */
export function Textarea({ label, required, help, error, className, id, disabled, rows = 4, ...rest }: TextareaProps) {
  const autoId = useId();
  const inputId = id ?? autoId;
  return (
    <Field label={label} required={required} help={help} error={error} htmlFor={inputId} className={className}>
      <div className={`ow-control ow-control--textarea ${error ? 'is-error' : ''} ${disabled ? 'is-disabled' : ''}`}>
        <textarea id={inputId} className="ow-control__input" rows={rows} disabled={disabled} {...rest} />
      </div>
    </Field>
  );
}
