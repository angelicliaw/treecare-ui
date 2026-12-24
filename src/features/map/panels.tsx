import type { ReactNode } from 'react';
import { Button, Icon, Tag } from '../../components';
import {
  HEALTH_LABEL,
  PENDING,
  SITES,
  TREES,
  fmt,
  healthCount,
  siteDetail,
  speciesCount,
  treeDetail,
  treePhoto,
  treesOf,
  speciesColor,
  type Site,
  type Tree,
} from './data';

/* ---------- 共用 ---------- */
function Panel({ title, extra, onClose, children }: { title: ReactNode; extra?: ReactNode; onClose?: () => void; children: ReactNode }) {
  return (
    <aside className="mp-panel">
      <header className="mp-panel__head">
        <h2>{title}</h2>
        {extra}
        <span className="mp-spacer" />
        {onClose && (
          <button type="button" className="mp-icon-btn" aria-label="關閉" onClick={onClose}>
            <Icon name="mingcute:close-line" size={20} />
          </button>
        )}
      </header>
      <div className="mp-panel__body">{children}</div>
    </aside>
  );
}

function Block({ title, time, children }: { title: string; time?: string; children: ReactNode }) {
  return (
    <section className="mp-block">
      <header className="mp-block__head">
        <h3>{title}</h3>
        {time && (
          <span className="mp-block__time">
            <Icon name="refresh" size={14} />
            {time}
          </span>
        )}
      </header>
      {children}
    </section>
  );
}

function Stat({ label, value, small }: { label: string; value: ReactNode; small?: boolean }) {
  return (
    <div className={`mp-stat ${small ? 'is-small' : ''}`}>
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function Progress({ value, warn }: { value: number; warn?: boolean }) {
  return (
    <div className="mp-progress">
      <span style={{ width: `${Math.min(100, value * 100)}%` }} className={warn ? 'is-warn' : ''} />
    </div>
  );
}

function HealthTags({ trees }: { trees: Tree[] }) {
  const c = healthCount(trees);
  return (
    <div className="mp-tags">
      <Tag color="success" dot={false}>
        健康 {fmt(c.healthy)}
      </Tag>
      <Tag color="warning" dot={false}>
        需注意 {fmt(c.attention)}
      </Tag>
      <Tag color="error" dot={false}>
        異常 {fmt(c.abnormal)}
      </Tag>
    </div>
  );
}

function InfoTable({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <dl className="mp-info">
      {rows.map(([k, v]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  );
}

function Grid({ items }: { items: [string, ReactNode][] }) {
  return (
    <div className="mp-grid">
      {items.map(([k, v]) => (
        <Stat key={k} label={k} value={v} small />
      ))}
    </div>
  );
}

/* ---------- 全台場域總覽 ---------- */
export function OverviewPanel({ onSelectSite }: { onSelectSite: (id: string) => void }) {
  const planted = SITES.reduce((s, x) => s + x.plantedCount, 0);
  const target = SITES.reduce((s, x) => s + x.targetCount, 0);
  const rate = planted / target;
  const abn = (id: string) => treesOf(id).filter((t) => t.health === 'abnormal').length;
  return (
    <Panel title="全台場域總覽">
      <div className="mp-row3">
        <Stat label="已種植" value={fmt(planted)} />
        <Stat label="目標" value={fmt(target)} />
        <Stat label="完成率" value={`${Math.round(rate * 100)}%`} />
      </div>
      <Progress value={rate} />
      <Block title="健康狀態">
        <HealthTags trees={TREES} />
      </Block>
      <Block title="待處理異常" time="2025.12.01 11:00">
        <div className="mp-pending">
          {PENDING.map((p) => (
            <button key={p.title} type="button" className={`mp-pending__item is-${p.level}`} onClick={() => onSelectSite(p.siteId)}>
              <span className="mp-pending__mark" />
              <span className="mp-pending__text">
                <strong>{p.title}</strong>
                <span>{p.desc}</span>
              </span>
              <Icon name="keyboard_arrow_right" rounded size={20} />
            </button>
          ))}
        </div>
      </Block>
      <Block title="場域列表" time="2025.12.01 11:00">
        <div className="mp-sites">
          {SITES.map((s) => {
            const r = s.plantedCount / s.targetCount;
            const a = abn(s.id);
            return (
              <button key={s.id} type="button" className="mp-site-row" onClick={() => onSelectSite(s.id)}>
                <span className="mp-site-row__main">
                  <strong>
                    {s.name}
                    {a > 0 && <span className="mp-badge">{a}</span>}
                  </strong>
                  <span>
                    {s.city}
                    {s.district}・{s.plantedCount}/{s.targetCount} 棵
                  </span>
                </span>
                <span className="mp-site-row__rate">
                  <strong className={r < 1 ? 'is-warn' : ''}>{Math.round(r * 100)}%</strong>
                  <Progress value={r} warn={r < 1} />
                </span>
              </button>
            );
          })}
        </div>
      </Block>
    </Panel>
  );
}

/* ---------- 點擊場域：土地資訊 ---------- */
export function SitePanel({ site, onClose }: { site: Site; onClose: () => void }) {
  const trees = treesOf(site.id);
  const d = siteDetail(site);
  const rate = site.plantedCount / site.targetCount;
  const [y, m] = site.plantedDate.split('-');
  return (
    <Panel title={site.name} onClose={onClose}>
      <div className="mp-row3">
        <Stat label="已種植" value={fmt(site.plantedCount)} />
        <Stat label="目標" value={fmt(site.targetCount)} />
        <Stat label="完成率" value={`${Math.round(rate * 100)}%`} />
      </div>
      <Block title="健康狀態">
        <HealthTags trees={trees} />
      </Block>
      <Block title="土地資訊">
        <InfoTable
          rows={[
            ['行政區', `${site.city}${site.district}`],
            ['土地編號', site.id],
            ['主類型', site.landTypeLabel],
            ['次類型', d.subType],
            ['種植時間', `${y} 年 ${Number(m)} 月`],
            ['面積', `${fmt(d.area)} m²`],
            ['樹種數', `${speciesCount(trees).length} 種`],
            ['公單位', d.agency],
          ]}
        />
      </Block>
      <Block title="土壤檢測" time="2025.12.01 11:00">
        <Grid
          items={[
            ['土性', d.soil.texture],
            ['硬度狀況', d.soil.hardness],
            ['pH值', d.soil.ph],
            ['保水性', d.soil.retention],
          ]}
        />
      </Block>
      <Block title="環境檢測" time="2025.12.01 11:00">
        <div className="mp-grid3">
          <Stat label="降雨量" value={d.env.rain} small />
          <Stat label="溫度" value={d.env.temp} small />
          <Stat label="濕度" value={d.env.humidity} small />
          <Stat label="風速" value={d.env.wind} small />
          <Button
            variant="tonal"
            rightIcon="arrow_outward"
            onClick={() => window.open('https://www.cwa.gov.tw/V8/C/P/Typhoon/TY_NEWS.html', '_blank', 'noopener')}
          >
            颱風動向
          </Button>
        </div>
      </Block>
    </Panel>
  );
}

/* ---------- 點擊樹木點位：樹木資訊 ---------- */
const healthColor = { healthy: 'success', attention: 'warning', abnormal: 'error' } as const;

export function TreePanel({ tree, onClose }: { tree: Tree; onClose: () => void }) {
  const d = treeDetail(tree);
  return (
    <Panel
      title={tree.species}
      extra={
        <Tag color={healthColor[tree.health]} dot={false}>
          {HEALTH_LABEL[tree.health]}
        </Tag>
      }
      onClose={onClose}
    >
      <img className="mp-photo" src={treePhoto(tree)} alt={`${tree.species} 照片`} />
      <Block title="樹木資訊">
        <InfoTable
          rows={[
            ['樹木編碼', tree.id],
            ['苗木來源', d.source],
            ['種植日期', d.plantedOn],
            ['所在分區', tree.zone || '—'],
            ['經緯度', `${tree.lng.toFixed(6)}, ${tree.lat.toFixed(6)}`],
          ]}
        />
      </Block>
      <Block title="生長勢記錄" time="2025.12.01 11:00">
        <Grid
          items={[
            ['碳吸存量', `${d.carbon} kgCO₂e`],
            ['株高', `${d.heightCm} cm`],
            ['米徑／地徑', `${d.diameter} cm`],
            ['冠幅', `${d.crown} cm`],
          ]}
        />
      </Block>
      <Block title="異常項目" time="2025.12.01 11:00">
        {d.issues.length ? (
          <InfoTable
            rows={[
              ['巡檢時間', d.inspectedOn],
              ['異常項目', d.issues.join('\n')],
            ]}
          />
        ) : (
          <p className="mp-muted">目前無異常項目</p>
        )}
      </Block>
    </Panel>
  );
}

/* ---------- 左上：場域摘要卡（點樹木時顯示） ---------- */
export function SiteCard({ site, onClick }: { site: Site; onClick: () => void }) {
  const [y, m] = site.plantedDate.split('-');
  const rate = site.plantedCount / site.targetCount;
  return (
    <button type="button" className="mp-site-card" onClick={onClick}>
      <span className="mp-site-card__title">
        <strong>{site.name}</strong>
        <Tag color="theme" dot={false} size="small">
          {site.landTypeLabel}
        </Tag>
      </span>
      <span className="mp-muted">
        {site.city}
        {site.district}・{y} 年 {Number(m)} 月種植
      </span>
      <span className="mp-row3">
        <Stat label="已種植" value={fmt(site.plantedCount)} small />
        <Stat label="目標" value={fmt(site.targetCount)} small />
        <Stat label="完成率" value={`${Math.round(rate * 100)}%`} small />
      </span>
    </button>
  );
}

/* ---------- 面積量測結果 ---------- */
export function AreaPanel({ area, trees, onClose }: { area: number; trees: Tree[]; onClose: () => void }) {
  const ha = area / 10000;
  const species = speciesCount(trees);
  const max = species[0]?.[1] ?? 1;
  return (
    <Panel title="面積量測" onClose={onClose}>
      <div className="mp-area-hero">
        <span>範圍面積</span>
        <strong>
          {fmt(Math.round(area))} m²<small>＝ {ha.toFixed(2)} 公頃</small>
        </strong>
      </div>
      <div className="mp-row3">
        <Stat label="總植樹量" value={`${fmt(trees.length)} 棵`} small />
        <Stat label="樹種數" value={`${species.length} 種`} small />
        <Stat label="植栽密度" value={ha > 0 ? `${fmt(Math.round(trees.length / ha))} 棵/公頃` : '—'} small />
      </div>
      <Block title="健康狀態">
        <HealthTags trees={trees} />
      </Block>
      <Block title="範圍內樹種">
        {species.length ? (
          <div className="mp-bars">
            {species.map(([sp, n]) => (
              <div key={sp} className="mp-bar">
                <i className="mp-dot" style={{ background: speciesColor(sp) }} />
                <span className="mp-bar__name">{sp}</span>
                <span className="mp-bar__track">
                  <span style={{ width: `${(n / max) * 100}%`, background: speciesColor(sp) }} />
                </span>
                <span className="mp-bar__num">{n}</span>
              </div>
            ))}
          </div>
        ) : (
          <p className="mp-muted">範圍內沒有樹木點位</p>
        )}
      </Block>
    </Panel>
  );
}
