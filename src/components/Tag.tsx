import type { ReactNode } from 'react';
import './Tag.css';

export type TagColor =
  | 'theme'
  | 'success'
  | 'warning'
  | 'error'
  | 'inactive'
  | 'info'
  | 'blue'
  | 'green'
  | 'cyan'
  | 'purple';

export interface TagProps {
  color?: TagColor;
  /** 前方圓點（Figma LeadingElement） */
  dot?: boolean;
  size?: 'medium' | 'small';
  children: ReactNode;
  className?: string;
}

/**
 * 標籤｜對應 Figma Tag（Style=Tonal）
 * 狀態對照：待審核=warning、退回修正/需修正=error、需改善=warning、待重審=theme、待確認改善=blue、已完成=success、草稿=inactive
 */
export function Tag({ color = 'theme', dot = true, size = 'medium', children, className = '' }: TagProps) {
  return (
    <span className={`ow-tag ow-tag--${color} ow-tag--${size} ${className}`}>
      {dot && <span className="ow-tag__dot" aria-hidden="true" />}
      {children}
    </span>
  );
}
