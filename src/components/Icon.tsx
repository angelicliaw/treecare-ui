import type { CSSProperties } from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  ArrowTurnBackwardIcon,
  Calendar03Icon,
  CloudUploadIcon,
  Delete02Icon,
  Download02Icon,
  Image01Icon,
  Layers01Icon,
  Location06Icon,
  MapsLocation01Icon,
  Notification01Icon,
  Pen01Icon,
  PuzzleIcon,
  ResizeFieldIcon,
  SquareLock01Icon,
  TaskDone01Icon,
  Tree02Icon,
  UserCircleIcon,
  UserGroupIcon,
  UserListIcon,
  ViewIcon,
  ViewOffIcon,
} from '@hugeicons/core-free-icons';

/**
 * 圖示來源與 Figma 完全對應：
 * - MaterialSymbols/*   → 名稱直接寫，例如 "search"（可設 weight／rounded／filled）
 * - hugeicons/*         → "hugeicons:view"（官方免費套件 @hugeicons/core-free-icons）
 * - mingcute/*          → "mingcute:close-line"（MingCute 官方 SVG，Apache-2.0）
 * - Onework 自繪圖示     → "custom:waterdrop"（從 Figma 匯出的 SVG）
 */

// hugeicons：Figma 用到的 20 個（＋ view-off 給密碼隱藏狀態）
const HUGE = {
  'arrow-turn-backward': ArrowTurnBackwardIcon,
  'calendar-03': Calendar03Icon,
  'cloud-upload': CloudUploadIcon,
  'delete-02': Delete02Icon,
  'download-02': Download02Icon,
  'image-01': Image01Icon,
  'layers-01': Layers01Icon,
  'location-06': Location06Icon,
  'maps-location-01': MapsLocation01Icon,
  'notification-01': Notification01Icon,
  'pen-01': Pen01Icon,
  puzzle: PuzzleIcon,
  'resize-field': ResizeFieldIcon,
  'square-lock-01': SquareLock01Icon,
  'task-done-01': TaskDone01Icon,
  'tree-02': Tree02Icon,
  'user-circle': UserCircleIcon,
  'user-group': UserGroupIcon,
  'user-list': UserListIcon,
  view: ViewIcon,
  'view-off': ViewOffIcon,
} as const;

// mingcute 與 custom：以原始 SVG 內嵌（顏色跟隨文字色 currentColor）
const svgFiles = import.meta.glob('../icons/{mingcute,custom}/*.svg', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const SVG: Record<string, string> = {};
for (const [path, raw] of Object.entries(svgFiles)) {
  const m = path.match(/icons\/(mingcute|custom)\/(.+)\.svg$/);
  if (m) SVG[`${m[1]}:${m[2]}`] = raw;
}

/** 總覽頁用：目前註冊的圖示名稱 */
export const HUGE_ICON_NAMES = Object.keys(HUGE).map((k) => `hugeicons:${k}`);
export const SVG_ICON_NAMES = Object.keys(SVG).sort();

export type HugeIconName = `hugeicons:${keyof typeof HUGE}`;

export interface IconProps {
  /** Material Symbols 名稱，或 "hugeicons:xxx"／"mingcute:xxx"／"custom:xxx" */
  name: string;
  size?: number;
  /** Material Symbols 粗細（Figma Weight），預設 400 */
  weight?: 100 | 200 | 300 | 400 | 500 | 600 | 700;
  /** Material Symbols 使用 Rounded 樣式（Figma Style=Rounded） */
  rounded?: boolean;
  /** Material Symbols 實心（Figma Fill=On） */
  filled?: boolean;
  color?: string;
  className?: string;
  style?: CSSProperties;
}

export function Icon({ name, size = 20, weight = 400, rounded, filled, color, className = '', style }: IconProps) {
  const box: CSSProperties = { width: size, height: size, color, ...style };
  const [lib, key] = name.includes(':') ? name.split(':') : ['material', name];

  if (lib === 'hugeicons') {
    const icon = HUGE[key as keyof typeof HUGE];
    if (!icon) return missing(name, box, className);
    return (
      <span aria-hidden="true" className={`ow-icon ${className}`} style={box}>
        <HugeiconsIcon icon={icon} size={size} color="currentColor" strokeWidth={1.5} />
      </span>
    );
  }

  if (lib === 'mingcute' || lib === 'custom') {
    const raw = SVG[name];
    if (!raw) return missing(name, box, className);
    return <span aria-hidden="true" className={`ow-icon ow-icon--svg ${className}`} style={box} dangerouslySetInnerHTML={{ __html: raw }} />;
  }

  return (
    <span
      aria-hidden="true"
      className={`ow-icon ${rounded ? 'material-symbols-rounded' : 'material-symbols-outlined'} ${className}`}
      style={{
        ...box,
        fontSize: size,
        lineHeight: `${size}px`,
        fontVariationSettings: `'FILL' ${filled ? 1 : 0}, 'wght' ${weight}, 'GRAD' 0, 'opsz' 24`,
      }}
    >
      {key}
    </span>
  );
}

function missing(name: string, box: CSSProperties, className: string) {
  if (import.meta.env.DEV) console.warn(`[Icon] 找不到圖示：${name}`);
  return <span aria-hidden="true" className={`ow-icon ${className}`} style={box} />;
}

/** 平台 Logo（Figma Logo 元件：Onework 標誌＋平台名稱） */
export { default as logoMark } from '../assets/logo-mark.png';
