import type { NavKey } from '../components';
import type { Role } from './auth';

/** 每個分頁待建置的畫面（對應 Figma UI Design 頁的 frame 名稱），依角色區分 */
export interface ModuleTab {
  key: string;
  label: string;
  frames: Partial<Record<Role, string[]>> & { all?: string[] };
}

export interface ModuleDef {
  key: NavKey;
  path: string;
  label: string;
  /** 可進入的角色；未設定代表所有角色 */
  roles?: Role[];
  tabs: ModuleTab[];
}

export const MODULES: ModuleDef[] = [
  {
    key: 'map',
    path: 'map',
    label: '地圖',
    tabs: [
      {
        key: 'overview',
        label: '地圖',
        frames: { all: ['登入後：全台場域總覽', '預設：搜尋與地圖', '點擊場域：土地資訊', '點擊樹木點位：樹木資訊', '圖層設定', '單段／多段距離量測、面積量測'] },
      },
    ],
  },
  {
    key: 'land',
    path: 'land',
    label: '土地總覽',
    tabs: [
      { key: 'list', label: '土地總覽', frames: { all: ['土地總覽', '新增土地', '匯入土地資料', '土地詳細資訊'] } },
      { key: 'planting', label: '土地種植進度', frames: { all: ['土地種植進度', '新增土地種植量', '土地種植進度資訊'] } },
      { key: 'execution', label: '土地執行狀況', frames: { all: ['土地執行狀況', '土地執行狀況資訊', '流程規劃（多段）'] } },
    ],
  },
  {
    key: 'plant',
    path: 'plant',
    label: '植栽履歷',
    tabs: [
      { key: 'trees', label: '樹木資訊', frames: { all: ['樹木資訊', '檢視樹木資訊', '新增樹木編號（手動／自動）', '編輯樹木位置', '匯入樹木點位、預覽與檢核'] } },
      {
        key: 'growth',
        label: '生長勢調查紀錄',
        frames: {
          vendor: ['廠商｜生長勢調查紀錄', '廠商｜生長勢調查（新增）', '廠商｜生長勢調查（檢視）', '廠商｜生長勢調查（退回後編輯）', '預覽匯出｜生長勢調查報表'],
          admin: ['管理員｜生長勢調查紀錄', '預覽匯出｜生長勢調查報表'],
        },
      },
      {
        key: 'inspection',
        label: '巡檢報告',
        frames: {
          vendor: ['廠商｜巡檢報告', '廠商｜新增巡檢選單', '日常／防颱／災損巡檢填寫流程', '快速檢視、簽名確認', '日常巡檢｜退回後修正', '日常巡檢｜改善回報', '預覽匯出（三種報表）'],
          admin: ['管理員｜巡檢報告（檢視）', '預覽匯出（三種報表）'],
        },
      },
    ],
  },
  {
    key: 'care',
    path: 'care',
    label: '智慧養護',
    tabs: [
      { key: 'soil', label: '土壤監測', frames: { all: ['土壤監測', '新增土壤檢測'] } },
      { key: 'environment', label: '環境監測', frames: { all: ['環境監測（氣溫／降雨量／濕度）'] } },
      { key: 'stats', label: '養護統計', frames: { all: ['養護統計'] } },
    ],
  },
  {
    key: 'attendance',
    path: 'attendance',
    label: '出勤管理',
    tabs: [
      {
        key: 'daily',
        label: '每日收工記錄',
        frames: {
          vendor: ['廠商｜每日收工記錄', '廠商｜設定應到人數', '新增收工流程（請假人員／出勤土地／明日工項）', '每日收工｜快速檢視', '每日收工｜退回後修正', '廠商｜預覽匯出'],
          admin: ['管理員｜每日收工記錄', '管理員｜預覽匯出（廠商／縣市）'],
        },
      },
      {
        key: 'vehicle',
        label: '車輛出勤紀錄',
        frames: {
          vendor: ['廠商｜車輛出勤紀錄', '廠商｜新增出勤車輛', '出勤車輛（檢視）', '廠商｜預覽匯出（明細表／里程年報表）'],
          admin: ['管理員｜車輛出勤紀錄', '管理員｜綁定車輛', '管理員｜預覽匯出（統計表）'],
        },
      },
      {
        key: 'personal',
        label: '個人出勤紀錄',
        frames: {
          vendor: ['廠商｜個人出勤紀錄', '廠商｜匯出個人出勤（全員／個人）'],
          admin: ['管理員｜個人出勤紀錄'],
        },
      },
    ],
  },
  {
    key: 'review',
    path: 'review',
    label: '審核管理',
    roles: ['admin'],
    tabs: [
      {
        key: 'inspection',
        label: '巡檢報告',
        frames: { admin: ['審核管理｜巡檢報告', '巡檢報告審核（尚未標記／已標記）', '標記問題、送出審核結果', '巡檢報告重審', '確認改善、退回改善、送出確認結果', '審核管理｜巡檢報告（已完成）'] },
      },
      { key: 'growth', label: '生長勢調查紀錄', frames: { admin: ['審核管理｜生長勢調查', '管理員｜生長勢調查（檢視）', '管理員｜退回生長勢調查'] } },
      { key: 'daily', label: '每日收工', frames: { admin: ['審核管理｜每日收工', '每日收工審核（尚未標記／已標記）', '標記問題、送出審核結果', '每日收工重審'] } },
    ],
  },
  {
    key: 'users',
    path: 'users',
    label: '用戶管理',
    roles: ['admin'],
    tabs: [{ key: 'list', label: '用戶管理', frames: { admin: ['用戶管理｜列表', '新增用戶', '編輯用戶', '共用｜刪除確認'] } }],
  },
];

export const canAccess = (m: ModuleDef, role: Role) => !m.roles || m.roles.includes(role);
export const findModule = (key: string | undefined) => MODULES.find((m) => m.path === key);
