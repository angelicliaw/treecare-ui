import type { CSSProperties, HTMLAttributes, ReactNode } from 'react';
import { Icon } from './Icon';
import './Menu.css';

export interface MenuProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  style?: CSSProperties;
}

/** 選單面板｜對應 Figma Menu（下拉選單、個人選單共用） */
export function Menu({ children, className = '', ...rest }: MenuProps) {
  return (
    <div className={`ow-menu ${className}`} {...rest}>
      {children}
    </div>
  );
}

export interface MenuItemProps {
  icon?: string;
  selected?: boolean;
  disabled?: boolean;
  danger?: boolean;
  supporting?: ReactNode;
  trailing?: ReactNode;
  onClick?: () => void;
  children: ReactNode;
}

/** 選單項目｜對應 Figma Menu-Item（Module=Select） */
export function MenuItem({ icon, selected, disabled, danger, supporting, trailing, onClick, children }: MenuItemProps) {
  return (
    <button
      type="button"
      role="option"
      aria-selected={selected}
      disabled={disabled}
      className={`ow-menu-item ${selected ? 'is-selected' : ''} ${danger ? 'is-danger' : ''}`}
      onClick={onClick}
    >
      {icon && <Icon name={icon} size={20} />}
      <span className="ow-menu-item__body">
        <span className="ow-menu-item__label">{children}</span>
        {supporting && <span className="ow-menu-item__supporting">{supporting}</span>}
      </span>
      {trailing}
      {selected && <Icon name="mingcute:check-line" size={18} className="ow-menu-item__check" />}
    </button>
  );
}

export function MenuDivider() {
  return <div className="ow-menu-divider" role="separator" />;
}
