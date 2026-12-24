import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Button } from './Button';
import { Icon } from './Icon';
import './Feedback.css';

/* ---------------- Dialog（表單彈窗） ---------------- */
export interface DialogProps {
  open: boolean;
  title: ReactNode;
  onClose: () => void;
  /** 主要按鈕（右上，Filled） */
  primaryText?: string;
  onPrimary?: () => void;
  primaryDisabled?: boolean;
  /** 次要按鈕（右上，Outlined），預設「取消」 */
  secondaryText?: string | null;
  /** 次要按鈕動作，預設為關閉（例：「上一步」） */
  onSecondary?: () => void;
  width?: number;
  children?: ReactNode;
}

/**
 * 表單彈窗｜對應專案中的 Overlay + Dialog（標題列：關閉 ✕ ＋ 標題 ＋ 右上「取消／主要動作」）
 * 用於新增用戶、標記問題、送出審核結果等。
 */
export function Dialog({ open, title, onClose, primaryText = '確定', onPrimary, primaryDisabled, secondaryText = '取消', onSecondary, width = 560, children }: DialogProps) {
  useEscape(open, onClose);
  if (!open) return null;
  return createPortal(
    <div className="ow-overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="ow-dialog" role="dialog" aria-modal="true" style={{ width }}>
        <div className="ow-dialog__title">
          <button type="button" className="ow-dialog__close" aria-label="關閉" onClick={onClose}>
            <Icon name="mingcute:close-line" size={24} />
          </button>
          <h2>{title}</h2>
          <span className="ow-dialog__spacer" />
          {secondaryText && (
            <Button variant="outlined" onClick={onSecondary ?? onClose}>
              {secondaryText}
            </Button>
          )}
          {onPrimary && (
            <Button onClick={onPrimary} disabled={primaryDisabled}>
              {primaryText}
            </Button>
          )}
        </div>
        <div className="ow-dialog__body">{children}</div>
      </div>
    </div>,
    document.body,
  );
}

/* ---------------- ConfirmDialog（確認彈窗） ---------------- */
export interface ConfirmDialogProps {
  open: boolean;
  title: ReactNode;
  description?: ReactNode;
  type?: 'warning' | 'success' | 'default';
  confirmText?: string;
  cancelText?: string;
  /** 刪除等不可復原動作請設為 true，主要按鈕會變為紅色 */
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/** 確認彈窗｜對應 Figma Dialog（Type=Warning, Device=Web）。共用刪除確認就用這個。 */
export function ConfirmDialog({ open, title, description, type = 'warning', confirmText = '確定', cancelText = '取消', danger, onConfirm, onCancel }: ConfirmDialogProps) {
  useEscape(open, onCancel);
  if (!open) return null;
  const icon = type === 'warning' ? 'error' : type === 'success' ? 'mingcute:check-circle-fill' : 'mingcute:information-fill';
  return createPortal(
    <div className="ow-overlay" onMouseDown={(e) => e.target === e.currentTarget && onCancel()}>
      <div className="ow-confirm" role="alertdialog" aria-modal="true">
        <div className="ow-confirm__title">
          <Icon name={icon} size={24} filled className={`ow-confirm__icon is-${type}`} />
          <h2>{title}</h2>
        </div>
        {description && <div className="ow-confirm__content">{description}</div>}
        <div className="ow-confirm__actions">
          <Button variant="standard" onClick={onCancel}>
            {cancelText}
          </Button>
          <Button variant={danger ? 'danger' : 'filled'} onClick={onConfirm}>
            {confirmText}
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

function useEscape(active: boolean, fn: () => void) {
  useEffect(() => {
    if (!active) return;
    const h = (e: KeyboardEvent) => e.key === 'Escape' && fn();
    document.addEventListener('keydown', h);
    return () => document.removeEventListener('keydown', h);
  }, [active, fn]);
}

/* ---------------- Alert ---------------- */
export interface AlertProps {
  type?: 'info' | 'success' | 'notice' | 'warning' | 'error';
  /** filled：實心；light：淺色底（頁面提示） */
  variant?: 'filled' | 'light';
  title?: ReactNode;
  children?: ReactNode;
  onClose?: () => void;
}
const alertIcon = { info: 'mingcute:information-fill', success: 'mingcute:check-circle-fill', notice: 'mingcute:alert-fill', warning: 'mingcute:alert-fill', error: 'mingcute:close-circle-fill' } as const;

/** 提示條｜對應 Figma Alert（例：低溫特報、退回原因） */
export function Alert({ type = 'info', variant = 'light', title, children, onClose }: AlertProps) {
  return (
    <div className={`ow-alert ow-alert--${type} ow-alert--${variant}`} role="status">
      <Icon name={alertIcon[type]} size={24} className="ow-alert__icon" />
      <div className="ow-alert__content">
        {title && <strong className="ow-alert__title">{title}</strong>}
        {children && <span className="ow-alert__text">{children}</span>}
      </div>
      {onClose && (
        <button type="button" className="ow-alert__close" aria-label="關閉" onClick={onClose}>
          <Icon name="mingcute:close-line" size={20} />
        </button>
      )}
    </div>
  );
}

/* ---------------- Toast（Message） ---------------- */
type ToastType = 'success' | 'error' | 'warning' | 'info';
interface ToastItem {
  id: number;
  type: ToastType;
  text: ReactNode;
}
const ToastCtx = createContext<(text: ReactNode, type?: ToastType) => void>(() => {});

/** 全域提示訊息｜對應 Figma Message（如「標記完成」「審核已送出」）。在 App 外層包一次即可。 */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const show = useCallback((text: ReactNode, type: ToastType = 'success') => {
    const id = Date.now() + Math.random();
    setItems((l) => [...l, { id, type, text }]);
    window.setTimeout(() => setItems((l) => l.filter((t) => t.id !== id)), 2600);
  }, []);
  const icon = { success: 'mingcute:check-circle-fill', error: 'mingcute:close-circle-fill', warning: 'mingcute:alert-fill', info: 'mingcute:information-fill' } as const;
  return (
    <ToastCtx.Provider value={show}>
      {children}
      {createPortal(
        <div className="ow-toasts" aria-live="polite">
          {items.map((t) => (
            <div key={t.id} className={`ow-toast is-${t.type}`}>
              <Icon name={icon[t.type]} size={24} />
              <span>{t.text}</span>
            </div>
          ))}
        </div>,
        document.body,
      )}
    </ToastCtx.Provider>
  );
}

/** 用法：const toast = useToast(); toast('審核已送出'); */
export const useToast = () => useContext(ToastCtx);
