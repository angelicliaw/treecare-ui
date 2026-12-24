import type { ReactNode } from 'react';
import './Misc.css';

/** 空狀態：虛線框＋說明文字（沿用審核意見的空狀態樣式） */
export function EmptyState({ text, action }: { text: ReactNode; action?: ReactNode }) {
  return (
    <div className="ow-empty">
      <span>{text}</span>
      {action}
    </div>
  );
}
