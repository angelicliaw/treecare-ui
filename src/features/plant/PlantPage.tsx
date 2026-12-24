import { useNavigate } from 'react-router-dom';
import { PageTitle, Tabs } from '../../components';
import { MODULES } from '../../app/modules';
import { TreesTab } from './TreesTab';
import { GrowthTab } from './GrowthTab';
import { InspectionTab } from './InspectionTab';
import './PlantPage.css';

const mod = MODULES.find((m) => m.key === 'plant')!;

/** 植栽履歷｜樹木資訊、生長勢調查紀錄、巡檢報告 */
export function PlantPage({ tab }: { tab: 'trees' | 'growth' | 'inspection' }) {
  const navigate = useNavigate();
  return (
    <>
      <PageTitle title="植栽履歷" />
      <Tabs items={mod.tabs.map((t) => ({ key: t.key, label: t.label }))} value={tab} onChange={(k) => navigate(`/plant/${k}`)} />
      {tab === 'trees' ? <TreesTab /> : tab === 'growth' ? <GrowthTab /> : <InspectionTab />}
    </>
  );
}
