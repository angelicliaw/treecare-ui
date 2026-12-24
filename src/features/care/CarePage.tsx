import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { PageTitle, Tabs } from '../../components';
import { MODULES } from '../../app/modules';
import { SoilTab } from './SoilTab';
import { EnvTab } from './EnvTab';
import { StatsTab } from './StatsTab';
import '../plant/PlantPage.css';
import './CarePage.css';

const mod = MODULES.find((m) => m.key === 'care')!;
const TABS = ['soil', 'environment', 'stats'] as const;

/** 智慧養護｜土壤監測、環境監測、養護統計 */
export function CarePage() {
  const { tab } = useParams();
  const navigate = useNavigate();
  if (!tab) return <Navigate to="/care/soil" replace />;
  if (!TABS.includes(tab as (typeof TABS)[number])) return <Navigate to="/care/soil" replace />;
  return (
    <>
      <PageTitle title="智慧養護" />
      <Tabs items={mod.tabs.map((t) => ({ key: t.key, label: t.label }))} value={tab} onChange={(k) => navigate(`/care/${k}`)} />
      {tab === 'soil' ? <SoilTab /> : tab === 'environment' ? <EnvTab /> : <StatsTab />}
    </>
  );
}
