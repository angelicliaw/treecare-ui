import { Tag, type TagColor } from './Tag';

/**
 * 流程狀態與標籤顏色對照（巡檢報告、每日收工共用）
 * 規則：紅＝需修正／退回；黃＝待處理／需改善；綠（主題）＝待重審；藍＝待確認改善；成功綠＝已完成；灰＝草稿
 */
export const STATUS_COLOR: Record<string, TagColor> = {
  草稿: 'inactive',
  未填寫: 'warning',
  待審核: 'warning',
  退回修正: 'error',
  待重審: 'theme',
  待改善: 'warning',
  待確認改善: 'blue',
  已完成: 'success',
  需修正: 'error',
  需改善: 'warning',
  需重審: 'theme',
  退回改善: 'warning',
  確認改善: 'success',
  已改善: 'success',
  無需改善: 'inactive',
};

export function StatusTag({ status, dot = true }: { status: string; dot?: boolean }) {
  return (
    <Tag color={STATUS_COLOR[status] ?? 'inactive'} dot={dot}>
      {status}
    </Tag>
  );
}
