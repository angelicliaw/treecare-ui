import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Icon } from './Icon';
import './Button.css';

export type ButtonVariant = 'filled' | 'tonal' | 'outlined' | 'text' | 'standard' | 'danger';
export type ButtonSize = 'small' | 'medium' | 'large';

export interface ButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** 左側圖示（Material Symbols 名稱） */
  leftIcon?: string;
  rightIcon?: string;
  block?: boolean;
  children?: ReactNode;
}

/**
 * 按鈕｜對應 Figma Button
 * - filled：Hierachy=Superior, Style=Filled（主要動作，如「送出」）
 * - tonal / outlined：次要動作
 * - text：文字按鈕（如表格內「標記」「編輯」）
 * - standard：Hierachy=Subordinate（如「取消」）
 * - danger：Hierachy=Danger（如「刪除」）
 */
export function Button({
  variant = 'filled',
  size = 'medium',
  leftIcon,
  rightIcon,
  block,
  className = '',
  children,
  type = 'button',
  ...rest
}: ButtonProps) {
  const iconSize = size === 'medium' || size === 'large' ? 18 : 16;
  return (
    <button
      type={type}
      className={`ow-btn ow-btn--${variant} ow-btn--${size} ${block ? 'ow-btn--block' : ''} ${className}`}
      {...rest}
    >
      {leftIcon && <Icon name={leftIcon} size={iconSize} />}
      {children != null && <span className="ow-btn__text">{children}</span>}
      {rightIcon && <Icon name={rightIcon} size={iconSize} />}
    </button>
  );
}

export interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  icon: string;
  /** 無障礙用的說明文字 */
  label: string;
  tone?: 'default' | 'danger' | 'theme';
  size?: number;
}

/** 圖示按鈕｜對應 Figma IconButton（表格操作欄的檢視、編輯、刪除） */
export function IconButton({ icon, label, tone = 'default', size = 20, className = '', type = 'button', ...rest }: IconButtonProps) {
  return (
    <button type={type} aria-label={label} title={label} className={`ow-icon-btn ow-icon-btn--${tone} ${className}`} {...rest}>
      <Icon name={icon} size={size} />
    </button>
  );
}
