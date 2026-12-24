import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { Card, EmptyState, Icon, PageTitle, Tabs, Tag } from '../../components';
import { useAuth } from '../auth';
import { canAccess, findModule } from '../modules';
import './ModulePage.css';

/**
 * 模組頁骨架：標題＋分頁（同步網址 /模組/分頁）＋內容區。
 * 目前內容為「待建置」清單，之後逐頁換成實際畫面。
 */
export function ModulePage() {
  const { module: moduleKey, tab: tabKey } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const mod = findModule(moduleKey);

  if (!mod || !user) return <Navigate to="/404" replace />;
  if (!canAccess(mod, user.roleKey)) return <Navigate to="/map" replace />;

  const tab = mod.tabs.find((t) => t.key === tabKey) ?? mod.tabs[0];
  if (tabKey && tab.key !== tabKey) return <Navigate to={`/${mod.path}/${tab.key}`} replace />;

  const frames = [...(tab.frames.all ?? []), ...(tab.frames[user.roleKey] ?? [])];
  const roleLabel = user.roleKey === 'admin' ? '管理員' : '廠商';

  return (
    <>
      <PageTitle title={mod.label} />
      {mod.tabs.length > 1 && <Tabs items={mod.tabs.map((t) => ({ key: t.key, label: t.label }))} value={tab.key} onChange={(k) => navigate(`/${mod.path}/${k}`)} />}
      <Card>
        <EmptyState
          text={
            <span className="mp-placeholder">
              <Icon name="construction" size={32} weight={300} />
              <strong>
                {tab.label}｜{roleLabel}視角
              </strong>
              <span>此頁面骨架已建立，內容建置中。以下為對應的 Figma 畫面：</span>
            </span>
          }
          action={
            <div className="mp-frames">
              {frames.map((f) => (
                <Tag key={f} color="inactive" dot={false}>
                  {f}
                </Tag>
              ))}
            </div>
          }
        />
      </Card>
    </>
  );
}
