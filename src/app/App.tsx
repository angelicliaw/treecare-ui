import { HashRouter, Link, Navigate, Route, Routes } from 'react-router-dom';
import { Card, EmptyState, PageTitle } from '../components';
import { Gallery } from '../gallery/Gallery';
import { AuthProvider, useAuth } from './auth';
import type { ReactNode } from 'react';
import { Layout } from './Layout';
import { Login } from './pages/Login';
import { ModulePage } from './pages/ModulePage';
import { MapPage } from '../features/map/MapPage';
import { LandPage } from '../features/land/LandPage';
import { PlantPage } from '../features/plant/PlantPage';
import { TreeDetailPage } from '../features/plant/TreeDetailPage';
import { GrowthFormPage, GrowthViewPage } from '../features/plant/GrowthPages';
import { InspFormPage } from '../features/plant/InspForm';
import { CarePage } from '../features/care/CarePage';
import { InspFixPage, InspImprovePage, InspViewPage } from '../features/plant/InspPages';
import { AttendancePage } from '../features/attendance/AttendancePage';
import { DailyFormPage } from '../features/attendance/DailyForm';
import { DailyFixPage, DailyViewPage } from '../features/attendance/DailyView';
import '../features/attendance/AttendancePage.css';
import { ReviewPage } from '../features/review/ReviewPage';
import { InspReviewPage } from '../features/review/InspReview';
import { GrowthReviewPage } from '../features/review/GrowthReview';
import { DailyReviewPage } from '../features/review/DailyReview';
import '../features/review/ReviewPage.css';
import { UsersPage } from '../features/users/UsersPage';

/**
 * 路由（使用 HashRouter，部署到 GitHub Pages 不需額外設定）
 *  /login                  登入
 *  /:module/:tab?          各模組頁（地圖、土地總覽、植栽履歷、智慧養護、出勤管理、審核管理、用戶管理）
 *  /design-system          元件總覽頁
 */
export function App() {
  return (
    <AuthProvider>
      <HashRouter>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/design-system" element={<Gallery />} />
          <Route element={<Layout />}>
            <Route index element={<Navigate to="/map" replace />} />
            <Route path="/404" element={<NotFound />} />
            <Route path="/map" element={<MapPage />} />
            <Route path="/land" element={<LandPage />} />
            <Route path="/land/:tab" element={<LandPage />} />
            <Route path="/plant" element={<Navigate to="/plant/trees" replace />} />
            <Route path="/plant/trees" element={<PlantPage tab="trees" />} />
            <Route path="/plant/growth" element={<PlantPage tab="growth" />} />
            <Route path="/plant/growth/new" element={<GrowthFormPage />} />
            <Route path="/plant/growth/:surveyId" element={<GrowthViewPage />} />
            <Route path="/plant/growth/:surveyId/edit" element={<GrowthFormPage />} />
            <Route path="/care" element={<CarePage />} />
            <Route path="/care/:tab" element={<CarePage />} />
            <Route path="/plant/inspection" element={<PlantPage tab="inspection" />} />
            <Route path="/plant/inspection/new/:type" element={<InspFormPage />} />
            <Route path="/plant/inspection/:reportId" element={<InspViewPage />} />
            <Route path="/plant/inspection/:reportId/edit" element={<InspFormPage />} />
            <Route path="/plant/inspection/:reportId/fix" element={<InspFixPage />} />
            <Route path="/plant/inspection/:reportId/improve" element={<InspImprovePage />} />
            <Route path="/plant/trees/:treeId" element={<TreeDetailPage />} />
            <Route path="/attendance" element={<AttendancePage />} />
            <Route path="/attendance/:tab" element={<AttendancePage />} />
            <Route path="/attendance/daily/new" element={<DailyFormPage />} />
            <Route path="/attendance/daily/:id" element={<DailyViewPage />} />
            <Route path="/attendance/daily/:id/edit" element={<DailyFormPage />} />
            <Route path="/attendance/daily/:id/fix" element={<DailyFixPage />} />
            <Route path="/review" element={<AdminOnly><ReviewPage /></AdminOnly>} />
            <Route path="/review/:tab" element={<AdminOnly><ReviewPage /></AdminOnly>} />
            <Route path="/review/inspection/:id" element={<AdminOnly><InspReviewPage /></AdminOnly>} />
            <Route path="/review/growth/:id" element={<AdminOnly><GrowthReviewPage /></AdminOnly>} />
            <Route path="/review/daily/:id" element={<AdminOnly><DailyReviewPage /></AdminOnly>} />
            <Route path="/users" element={<AdminOnly><UsersPage /></AdminOnly>} />
            <Route path="/users/:tab" element={<AdminOnly><UsersPage /></AdminOnly>} />
            <Route path="/:module" element={<ModulePage />} />
            <Route path="/:module/:tab" element={<ModulePage />} />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </HashRouter>
    </AuthProvider>
  );
}

/** 只有管理員能進入（審核管理） */
function AdminOnly({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  return user?.roleKey === 'admin' ? <>{children}</> : <Navigate to="/map" replace />;
}

function NotFound() {
  return (
    <>
      <PageTitle title="找不到頁面" />
      <Card>
        <EmptyState text="這個頁面不存在或已移除" action={<Link to="/map">回到地圖</Link>} />
      </Card>
    </>
  );
}
