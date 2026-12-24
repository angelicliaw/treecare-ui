import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { PageTitle, Tabs } from '../../components';
import { MODULES } from '../../app/modules';
import { DailyTab } from './DailyTab';
import { VehicleTab } from './VehicleTab';
import { PersonalTab } from './PersonalTab';
import '../land/LandPage.css';
import '../plant/PlantPage.css';
import './AttendancePage.css';

const mod = MODULES.find((m) => m.key === 'attendance')!;
const TABS = ['daily', 'vehicle', 'personal'] as const;

/** 出勤管理｜每日收工記錄、車輛出勤紀錄、個人出勤紀錄 */
export function AttendancePage() {
  const { tab } = useParams();
  const navigate = useNavigate();
  if (!tab || !TABS.includes(tab as (typeof TABS)[number])) return <Navigate to="/attendance/daily" replace />;
  return (
    <div className="at-page">
      <PageTitle title="出勤管理" />
      <Tabs items={mod.tabs.map((t) => ({ key: t.key, label: t.label }))} value={tab} onChange={(k) => navigate(`/attendance/${k}`)} />
      {tab === 'daily' ? <DailyTab /> : tab === 'vehicle' ? <VehicleTab /> : <PersonalTab />}
    </div>
  );
}
