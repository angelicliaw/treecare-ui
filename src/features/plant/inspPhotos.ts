/** 巡檢報告示範影像（使用者提供，已轉為網頁用 JPG） */
const files = import.meta.glob('./insp-photos/*.jpg', { eager: true, import: 'default', query: '?url' }) as Record<string, string>;
const byName: Record<string, string> = {};
const byUrl: Record<string, string> = {};
for (const [path, url] of Object.entries(files)) {
  const name = path.replace(/^.*\//, '').replace(/\.jpg$/, '');
  byName[name] = url;
  byUrl[url] = name;
}

/** 依檔名（不含副檔名）取得影像網址，例：photo('異常_介殼蟲') */
export const photo = (name: string) => byName[name] ?? '';

/**
 * 主體位置（裁切縮圖時對準的焦點，CSS object-position）
 * 直式或主體不在正中央的照片在這裡設定；未列出的照片以正中央裁切。
 */
const FOCUS: Record<string, string> = {
  生態_五色鳥築巢: '58% 50%', // 樹洞裡的五色鳥
  異常_主幹傾斜: '50% 58%', // 傾斜的主幹
  災損_樹木覆沙: '45% 62%', // 被沙覆蓋的樹基部
  災損_樹木壓損: '55% 62%', // 受壓的樹幹
  災損_排水溝淤積: '50% 55%',
  異常_葉片稀疏: '60% 45%',
  防颱_排水溝清除: '60% 72%', // 水柱沖洗處
};
export const focusOf = (url?: string) => (url && FOCUS[byUrl[url]]) || '50% 50%';
