import { useState, type ReactNode } from 'react';
import { Icon } from './Icon';
import './Misc.css';

/* ---------------- Divider ---------------- */
export function Divider({ vertical, inset }: { vertical?: boolean; inset?: boolean }) {
  return <div className={`ow-divider ${vertical ? 'is-vertical' : ''} ${inset ? 'is-inset' : ''}`} role="separator" />;
}

/* ---------------- Card / Section ---------------- */
export interface CardProps {
  children: ReactNode;
  className?: string;
  padding?: number;
}
/** 內容卡片：白底、圓角 12、無框線（頁面的 Content 區塊） */
export function Card({ children, className = '', padding }: CardProps) {
  return (
    <div className={`ow-card ${className}`} style={padding != null ? { padding } : undefined}>
      {children}
    </div>
  );
}

export interface SectionProps {
  title: ReactNode;
  /** 標題旁的補充，例如「（10 人）」或數量標籤 */
  extra?: ReactNode;
  /** 標題列右側的按鈕 */
  actions?: ReactNode;
  children?: ReactNode;
  className?: string;
}
/** 區塊：標題列（Title/M）＋內容，例如「基本資訊」「審核歷程」 */
export function Section({ title, extra, actions, children, className = '' }: SectionProps) {
  return (
    <section className={`ow-section ${className}`}>
      <header className="ow-section__head">
        <h3 className="ow-section__title">{title}</h3>
        {extra && <span className="ow-section__extra">{extra}</span>}
        <span className="ow-section__spacer" />
        {actions}
      </header>
      {children}
    </section>
  );
}

/* ---------------- Collapse ---------------- */
export interface CollapseItem {
  key: string;
  title: ReactNode;
  extra?: ReactNode;
  content: ReactNode;
}
/** 折疊面板｜對應 Figma Collapse-Header（Expand-Icon=Start） */
export function Collapse({ items, defaultOpen = [] }: { items: CollapseItem[]; defaultOpen?: string[] }) {
  const [open, setOpen] = useState<string[]>(defaultOpen);
  const toggle = (k: string) => setOpen((o) => (o.includes(k) ? o.filter((x) => x !== k) : [...o, k]));
  return (
    <div className="ow-collapse">
      {items.map((it) => {
        const isOpen = open.includes(it.key);
        return (
          <div key={it.key} className="ow-collapse__item">
            <button type="button" className="ow-collapse__header" aria-expanded={isOpen} onClick={() => toggle(it.key)}>
              <Icon name={isOpen ? 'keyboard_arrow_down' : 'keyboard_arrow_right'} rounded weight={200} size={24} />
              <span className="ow-collapse__title">{it.title}</span>
              {it.extra}
            </button>
            {isOpen && <div className="ow-collapse__body">{it.content}</div>}
          </div>
        );
      })}
    </div>
  );
}

/* ---------------- Radio / Checkbox ---------------- */
export interface ChoiceOption<V extends string = string> {
  value: V;
  label: ReactNode;
  disabled?: boolean;
}

/** 單選群組｜對應 Figma SelectField（Configuration=Radio） */
export function RadioGroup<V extends string = string>({
  options,
  value,
  onChange,
  label,
  required,
  name,
}: {
  options: ChoiceOption<V>[];
  value?: V;
  onChange?: (v: V) => void;
  label?: ReactNode;
  required?: boolean;
  name: string;
}) {
  return (
    <fieldset className="ow-choice-group">
      {label && (
        <legend className="ow-field__label">
          {required && <span className="ow-field__required">*</span>}
          {label}
        </legend>
      )}
      <div className="ow-choice-group__items">
        {options.map((o) => (
          <label key={o.value} className={`ow-choice ${o.disabled ? 'is-disabled' : ''}`}>
            <input type="radio" name={name} value={o.value} checked={value === o.value} disabled={o.disabled} onChange={() => onChange?.(o.value)} />
            <span className="ow-radio" aria-hidden="true" />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** 核取方塊｜對應 Figma Checkbox */
export function Checkbox({ checked, onChange, children, disabled }: { checked?: boolean; onChange?: (v: boolean) => void; children?: ReactNode; disabled?: boolean }) {
  return (
    <label className={`ow-choice ${disabled ? 'is-disabled' : ''}`}>
      <input type="checkbox" checked={!!checked} disabled={disabled} onChange={(e) => onChange?.(e.target.checked)} />
      <span className="ow-checkbox" aria-hidden="true">
        <Icon name="check_small" size={16} weight={600} />
      </span>
      {children}
    </label>
  );
}

/** 開關｜對應 Figma Switch（例：僅顯示未填寫） */
export function Switch({ checked, onChange, label, disabled }: { checked?: boolean; onChange?: (v: boolean) => void; label?: ReactNode; disabled?: boolean }) {
  return (
    <label className={`ow-switch ${disabled ? 'is-disabled' : ''}`}>
      {label && <span className="ow-switch__label">{label}</span>}
      <input type="checkbox" role="switch" checked={!!checked} disabled={disabled} onChange={(e) => onChange?.(e.target.checked)} />
      <span className="ow-switch__track" aria-hidden="true" />
    </label>
  );
}
