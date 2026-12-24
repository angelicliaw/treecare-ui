import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Field } from './Field';
import { Icon } from './Icon';
import { Menu, MenuItem } from './Menu';
import './Select.css';

export interface SelectOption<V extends string = string> {
  value: V;
  label: ReactNode;
  disabled?: boolean;
}

export interface SelectProps<V extends string = string> {
  options: SelectOption<V>[];
  value?: V | null;
  onChange?: (value: V) => void;
  placeholder?: string;
  label?: ReactNode;
  required?: boolean;
  help?: ReactNode;
  error?: ReactNode;
  size?: 'large' | 'small';
  disabled?: boolean;
  className?: string;
  /** 下拉選單寬度，預設與欄位同寬 */
  menuWidth?: number;
}

/** 下拉選單｜對應 Figma Select（Mode=Single）＋ Menu／Menu-Item */
export function Select<V extends string = string>({
  options,
  value,
  onChange,
  placeholder = '請選擇',
  label,
  required,
  help,
  error,
  size = 'large',
  disabled,
  className,
  menuWidth,
}: SelectProps<V>) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const id = useId();
  const current = options.find((o) => o.value === value);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);

  return (
    <Field label={label} required={required} help={help} error={error} htmlFor={id} className={className}>
      <div className="ow-select" ref={ref}>
        <button
          id={id}
          type="button"
          disabled={disabled}
          aria-haspopup="listbox"
          aria-expanded={open}
          className={`ow-control ow-control--${size} ow-select__trigger ${open ? 'is-open' : ''} ${error ? 'is-error' : ''} ${disabled ? 'is-disabled' : ''}`}
          onClick={() => setOpen((o) => !o)}
        >
          <span className={`ow-select__value ${current ? '' : 'ow-control__placeholder'}`}>{current ? current.label : placeholder}</span>
          <Icon name="keyboard_arrow_down" rounded weight={300} size={20} className="ow-control__icon ow-select__caret" />
        </button>
        {open && (
          <Menu className="ow-select__menu" style={menuWidth ? { width: menuWidth } : undefined} role="listbox">
            {options.map((o) => (
              <MenuItem
                key={o.value}
                selected={o.value === value}
                disabled={o.disabled}
                onClick={() => {
                  onChange?.(o.value);
                  setOpen(false);
                }}
              >
                {o.label}
              </MenuItem>
            ))}
          </Menu>
        )}
      </div>
    </Field>
  );
}
