import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Icon, Menu, MenuItem } from '../../components';
import {
  DEVICE_LABEL,
  SITES,
  TREES,
  convexHull,
  devicesOf,
  fmt,
  inPolygon,
  polygonArea,
  healthCount,
  siteById,
  speciesColor,
  speciesCount,
  treesOf,
  type DeviceType,
  type Site,
  type Tree,
} from './data';
import { AreaPanel, OverviewPanel, SitePanel, SiteCard, TreePanel } from './panels';
import './MapPage.css';

/* ---------- 底圖：內政部國土測繪中心 WMTS ---------- */
type Basemap = 'photo' | 'photoLabel' | 'emap';
const NLSC = (layer: string) => `https://wmts.nlsc.gov.tw/wmts/${layer}/default/GoogleMapsCompatible/{z}/{y}/{x}`;
const BASEMAPS: Record<Basemap, { label: string; layers: string[] }> = {
  photo: { label: '正射影像', layers: ['PHOTO2'] },
  photoLabel: { label: '正射影像＋路名', layers: ['PHOTO2', 'EMAP2'] },
  emap: { label: '電子地圖', layers: ['EMAP'] },
};

/** 縮放到此層級以上顯示樹木點位，以下顯示場域標籤 */
const TREE_ZOOM = 15;
const TAIWAN: L.LatLngBoundsExpression = [
  [22.75, 120.0],
  [25.15, 121.55],
];

interface LayerState {
  boundary: boolean;
  zones: boolean;
  trees: boolean;
  colorBy: 'health' | 'species';
  soil: boolean;
  camera: boolean;
  irrigation: boolean;
}

const HEALTH_STYLE: Record<Tree['health'], L.CircleMarkerOptions> = {
  healthy: { radius: 3.5, fillColor: '#ffffff', fillOpacity: 1, stroke: false },
  attention: { radius: 5.5, fillColor: '#ffd230', fillOpacity: 1, color: '#ffffff', weight: 1.5 },
  abnormal: { radius: 6, fillColor: '#fb2c36', fillOpacity: 1, color: '#ffffff', weight: 1.5 },
};

const siteStatus = (s: Site) => {
  const abn = treesOf(s.id).filter((t) => t.health === 'abnormal').length;
  const rate = s.plantedCount / s.targetCount;
  return { abn, rate, color: abn > 0 ? 'error' : rate < 1 ? 'warning' : 'ok' };
};

export function MapPage() {
  const mapEl = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const groups = useRef<Record<string, L.LayerGroup>>({});
  const renderer = useRef(L.canvas({ tolerance: 6 }));

  const [zoom, setZoom] = useState(8);
  const [siteId, setSiteId] = useState<string | null>(null);
  const [treeId, setTreeId] = useState<string | null>(null);
  const [panel, setPanel] = useState<'overview' | 'site' | 'tree' | null>('overview');
  const [basemap, setBasemap] = useState<Basemap>('photo');
  const [layers, setLayers] = useState<LayerState>({ boundary: false, zones: false, trees: true, colorBy: 'health', soil: false, camera: false, irrigation: false });
  const [layerOpen, setLayerOpen] = useState(false);
  const [siteMenu, setSiteMenu] = useState(false);
  const [query, setQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  /* 量測 */
  const [measure, setMeasure] = useState<null | 'distance' | 'area'>(null);
  const [mpts, setMpts] = useState<L.LatLng[]>([]);
  const [mdone, setMdone] = useState(false);
  const [hover, setHover] = useState<L.LatLng | null>(null);
  const clickRef = useRef<(ll: L.LatLng) => void>(() => {});
  const finishRef = useRef<() => void>(() => {});
  const measuringRef = useRef(false);
  measuringRef.current = !!measure && !mdone;

  const site = siteById(siteId);
  const tree = TREES.find((t) => t.id === treeId) ?? null;
  const showTrees = zoom >= TREE_ZOOM;

  /* ---------- 地圖初始化 ---------- */
  useEffect(() => {
    if (!mapEl.current || mapRef.current) return;
    const map = L.map(mapEl.current, { zoomControl: false, attributionControl: false, minZoom: 7, maxZoom: 20, zoomSnap: 0.25 });
    map.fitBounds(TAIWAN, { paddingTopLeft: [24, 96], paddingBottomRight: [380, 24] });
    L.control.zoom({ position: 'bottomright', zoomInTitle: '放大', zoomOutTitle: '縮小' }).addTo(map);
    L.control.scale({ position: 'bottomleft', imperial: false }).addTo(map);
    ['base', 'pills', 'pins', 'boundary', 'zones', 'trees', 'highlight', 'devices', 'measure'].forEach((k) => (groups.current[k] = L.layerGroup().addTo(map)));
    map.on('zoomend', () => setZoom(map.getZoom()));
    map.on('moveend', () => setZoom(map.getZoom()));
    map.on('click', (e: L.LeafletMouseEvent) => clickRef.current(e.latlng));
    map.on('dblclick', () => finishRef.current());
    let raf = 0;
    map.on('mousemove', (e: L.LeafletMouseEvent) => {
      if (!measuringRef.current) return;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => setHover(e.latlng));
    });
    setZoom(map.getZoom());
    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  /* ---------- 底圖 ---------- */
  useEffect(() => {
    const g = groups.current.base;
    if (!g) return;
    g.clearLayers();
    BASEMAPS[basemap].layers.forEach((layer) => L.tileLayer(NLSC(layer), { maxZoom: 20, maxNativeZoom: 19 }).addTo(g));
  }, [basemap]);

  /* ---------- 動作 ---------- */
  const focusSite = useCallback((id: string) => {
    const map = mapRef.current;
    const ts = treesOf(id);
    const s = siteById(id);
    if (!map || !s) return;
    setSiteId(id);
    setTreeId(null);
    setPanel('site');
    if (ts.length) {
      map.flyToBounds(L.latLngBounds(ts.map((t) => [t.lat, t.lng])), { paddingTopLeft: [40, 100], paddingBottomRight: [420, 60], maxZoom: 19, duration: 1.2 });
    } else {
      map.flyTo([s.lat, s.lng], 18, { duration: 1.2 });
    }
  }, []);

  const focusTree = useCallback((t: Tree, fly = false) => {
    setSiteId(t.siteId);
    setTreeId(t.id);
    setPanel('tree');
    const map = mapRef.current;
    if (map && fly) map.flyTo([t.lat, t.lng], 19, { duration: 1 });
  }, []);

  const showOverview = useCallback(() => {
    setSiteId(null);
    setTreeId(null);
    setPanel('overview');
    mapRef.current?.flyToBounds(TAIWAN, { paddingTopLeft: [24, 96], paddingBottomRight: [380, 24], duration: 1 });
  }, []);

  /* ---------- 場域標籤（全台總覽，縮小時） ---------- */
  useEffect(() => {
    const map = mapRef.current;
    const g = groups.current.pills;
    if (!map || !g) return;
    g.clearLayers();
    if (showTrees) return;
    // 距離太近的場域合併為「XX市 N 個場域」
    const pts = SITES.map((s) => ({ s, p: map.latLngToContainerPoint([s.lat, s.lng]) }));
    const used = new Set<string>();
    const clusters: Site[][] = [];
    pts.forEach((a) => {
      if (used.has(a.s.id)) return;
      const c = pts.filter((b) => !used.has(b.s.id) && b.s.city === a.s.city && a.p.distanceTo(b.p) < 32).map((b) => b.s);
      c.forEach((x) => used.add(x.id));
      clusters.push(c);
    });
    // 右側有其他標籤靠太近時，此標籤改放在點的左邊，避免重疊
    const centers = clusters.map((c) =>
      map.latLngToContainerPoint([c.reduce((v, s) => v + s.lat, 0) / c.length, c.reduce((v, s) => v + s.lng, 0) / c.length]),
    );
    const side = (i: number) =>
      centers.some((p, j) => j !== i && p.x > centers[i].x && p.x - centers[i].x < 160 && Math.abs(p.y - centers[i].y) < 36) ? 'is-left' : '';
    clusters.forEach((c, ci) => {
      if (c.length === 1) {
        const s = c[0];
        const st = siteStatus(s);
        const html = `<div class="mp-pill-wrap"><div class="mp-pill ${side(ci)}"><b>${s.name}</b><span class="mp-pill__pct ${st.rate < 1 ? 'is-warn' : ''}">${Math.round(st.rate * 100)}%</span>${st.abn ? `<span class="mp-pill__badge">${st.abn}</span>` : ''}</div><span class="mp-pill__dot is-${st.color}"></span></div>`;
        L.marker([s.lat, s.lng], { icon: L.divIcon({ html, className: 'mp-divicon', iconSize: [0, 0] }), riseOnHover: true })
          .on('click', () => focusSite(s.id))
          .addTo(g);
      } else {
        const lat = c.reduce((v, s) => v + s.lat, 0) / c.length;
        const lng = c.reduce((v, s) => v + s.lng, 0) / c.length;
        const below = c.filter((s) => s.plantedCount < s.targetCount).length;
        const abn = c.some((s) => siteStatus(s).abn > 0);
        const html = `<div class="mp-pill-wrap"><div class="mp-pill ${side(ci)}"><b>${c[0].city} ${c.length} 個場域</b>${below ? `<span class="mp-pill__warn">${below} 個未達標</span>` : ''}</div><span class="mp-pill__dot is-${abn ? 'error' : below ? 'warning' : 'ok'}"></span></div>`;
        L.marker([lat, lng], { icon: L.divIcon({ html, className: 'mp-divicon', iconSize: [0, 0] }) })
          .on('click', () => map.flyToBounds(L.latLngBounds(c.map((s) => [s.lat, s.lng])).pad(0.6), { maxZoom: 13, duration: 1 }))
          .addTo(g);
      }
    });
  }, [zoom, showTrees, focusSite]);

  /* ---------- 場域地標（放大時） ---------- */
  useEffect(() => {
    const g = groups.current.pins;
    if (!g) return;
    g.clearLayers();
    if (!showTrees) return;
    SITES.forEach((s) => {
      const active = s.id === siteId;
      const html = `<div class="mp-pin ${active ? 'is-active' : ''}"><span class="mp-pin__label">${s.name}</span><svg viewBox="0 0 24 32" class="mp-pin__icon"><path d="M12 0C5.4 0 0 5.3 0 11.9 0 20.8 12 32 12 32s12-11.2 12-20.1C24 5.3 18.6 0 12 0z" fill="#7ccf00" stroke="#fff" stroke-width="1.5"/><circle cx="12" cy="12" r="4.5" fill="#fff"/></svg></div>`;
      L.marker([s.lat, s.lng], { icon: L.divIcon({ html, className: 'mp-divicon', iconSize: [0, 0] }), zIndexOffset: 1000 })
        .on('click', () => focusSite(s.id))
        .addTo(g);
    });
  }, [showTrees, siteId, focusSite]);

  /* ---------- 樹木點位 ---------- */
  useEffect(() => {
    const g = groups.current.trees;
    if (!g) return;
    g.clearLayers();
    if (!showTrees || !layers.trees) return;
    const ordered = [...TREES].sort((a, b) => (a.health === 'healthy' ? 0 : 1) - (b.health === 'healthy' ? 0 : 1));
    ordered.forEach((t) => {
      const opt: L.CircleMarkerOptions =
        layers.colorBy === 'health'
          ? HEALTH_STYLE[t.health]
          : { radius: 4.5, fillColor: speciesColor(t.species), fillOpacity: 1, color: '#ffffff', weight: 1 };
      L.circleMarker([t.lat, t.lng], { ...opt, renderer: renderer.current, bubblingMouseEvents: false })
        .bindTooltip(`${t.species} ${t.id.slice(-4)}`, { direction: 'top', offset: [0, -6], className: 'mp-tip' })
        .on('click', () => (measuringRef.current ? clickRef.current(L.latLng(t.lat, t.lng)) : focusTree(t)))
        .addTo(g);
    });
  }, [showTrees, layers.trees, layers.colorBy, focusTree]);

  /* ---------- 選中樹木的標示 ---------- */
  useEffect(() => {
    const g = groups.current.highlight;
    if (!g) return;
    g.clearLayers();
    if (!tree || !showTrees) return;
    L.circleMarker([tree.lat, tree.lng], { radius: 11, color: '#ffffff', weight: 2.5, fillColor: '#7ccf00', fillOpacity: 1, renderer: renderer.current, interactive: false }).addTo(g);
    L.marker([tree.lat, tree.lng], {
      icon: L.divIcon({ html: `<span class="mp-tree-label">${tree.species} ${tree.id.slice(-4)}</span>`, className: 'mp-divicon', iconSize: [0, 0] }),
      interactive: false,
    }).addTo(g);
  }, [tree, showTrees]);

  /* ---------- 場域範圍／分區界線 ---------- */
  useEffect(() => {
    const gb = groups.current.boundary;
    const gz = groups.current.zones;
    if (!gb || !gz) return;
    gb.clearLayers();
    gz.clearLayers();
    if (!showTrees) return;
    SITES.forEach((s) => {
      const ts = treesOf(s.id);
      if (layers.boundary && ts.length > 2) {
        L.polygon(
          convexHull(ts.map((t) => [t.lat, t.lng])),
          { color: '#7ccf00', weight: 2, dashArray: '6 4', fillColor: '#7ccf00', fillOpacity: 0.06, interactive: false },
        ).addTo(gb);
      }
      if (layers.zones) {
        s.zones.forEach((z) => {
          const zt = ts.filter((t) => t.zone === z);
          if (zt.length < 3) return;
          const poly = L.polygon(convexHull(zt.map((t) => [t.lat, t.lng])), { color: '#ffffff', weight: 1.5, fillOpacity: 0, interactive: false }).addTo(gz);
          L.marker(poly.getBounds().getCenter(), { icon: L.divIcon({ html: `<span class="mp-zone-label">${z}</span>`, className: 'mp-divicon', iconSize: [0, 0] }), interactive: false }).addTo(gz);
        });
      }
    });
  }, [showTrees, layers.boundary, layers.zones]);

  /* ---------- 設備 ---------- */
  useEffect(() => {
    const g = groups.current.devices;
    if (!g) return;
    g.clearLayers();
    if (!showTrees) return;
    const on: Record<DeviceType, boolean> = { soil: layers.soil, camera: layers.camera, irrigation: layers.irrigation };
    const icon: Record<DeviceType, string> = { soil: 'sensors', camera: 'videocam', irrigation: 'water_drop' };
    SITES.forEach((s) =>
      devicesOf(s.id)
        .filter((d) => on[d.type])
        .forEach((d) => {
          L.marker([d.lat, d.lng], {
            icon: L.divIcon({ html: `<span class="mp-device"><span class="material-symbols-outlined">${icon[d.type]}</span></span>`, className: 'mp-divicon', iconSize: [0, 0] }),
          })
            .bindTooltip(d.name, { direction: 'top', offset: [0, -14], className: 'mp-tip' })
            .addTo(g);
        }),
    );
  }, [showTrees, layers.soil, layers.camera, layers.irrigation]);

  /* ---------- 量測：點擊新增節點、雙擊或按 ✓ 完成 ---------- */
  const finishMeasure = useCallback(() => {
    setMpts((p) => {
      const ok = measure === 'distance' ? p.length >= 2 : p.length >= 3;
      if (ok) setMdone(true);
      return p;
    });
    setHover(null);
  }, [measure]);

  finishRef.current = () => {
    if (measure && !mdone) finishMeasure();
  };
  clickRef.current = (ll: L.LatLng) => {
    const map = mapRef.current;
    if (!measure || mdone || !map) return;
    if (measure === 'area' && mpts.length >= 3 && map.latLngToContainerPoint(mpts[0]).distanceTo(map.latLngToContainerPoint(ll)) < 14) {
      setMdone(true);
      setHover(null);
      return;
    }
    // 雙擊時會先觸發兩次單擊，略過與上一點重疊的點
    const last = mpts[mpts.length - 1];
    if (last && map.latLngToContainerPoint(last).distanceTo(map.latLngToContainerPoint(ll)) < 4) return;
    setMpts((p) => [...p, ll]);
  };

  const startMeasure = (m: 'distance' | 'area') => {
    const next = measure === m ? null : m;
    setMeasure(next);
    setMpts([]);
    setMdone(false);
    setHover(null);
    setLayerOpen(false);
  };
  const clearMeasure = () => {
    setMpts([]);
    setMdone(false);
    setHover(null);
  };

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (measure) map.doubleClickZoom.disable();
    else map.doubleClickZoom.enable();
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setMeasure(null);
    document.addEventListener('keydown', esc);
    return () => document.removeEventListener('keydown', esc);
  }, [measure]);

  const distances = mpts.slice(1).map((p, i) => mpts[i].distanceTo(p));
  const totalDistance = distances.reduce((a, b) => a + b, 0);
  const area = measure === 'area' ? polygonArea(mpts) : 0;
  const areaTrees = useMemo(() => (measure === 'area' && mdone ? TREES.filter((t) => inPolygon(t, mpts)) : []), [measure, mdone, mpts]);
  const fmtLen = (m: number) => (m >= 1000 ? `${(m / 1000).toFixed(2)} km` : `${m.toFixed(1)} m`);

  useEffect(() => {
    const map = mapRef.current;
    const g = groups.current.measure;
    if (!map || !g) return;
    g.clearLayers();
    if (!measure || !mpts.length) return;
    const line = !mdone && hover ? [...mpts, hover] : mpts;
    const stroke = { color: '#7ccf00', weight: 2.5, dashArray: '6 6', interactive: false };
    if (measure === 'area' && (mdone || line.length >= 3)) {
      L.polygon(line, { ...stroke, dashArray: mdone ? undefined : '6 6', fillColor: '#ffffff', fillOpacity: 0.35 }).addTo(g);
    } else {
      L.polyline(line, stroke).addTo(g);
    }
    // 線段長度（沿線方向旋轉）
    if (measure === 'distance') {
      const segs = line.slice(1).map((p, i) => [line[i], p] as const);
      segs.forEach(([a, b]) => {
        const pa = map.latLngToContainerPoint(a);
        const pb = map.latLngToContainerPoint(b);
        let deg = (Math.atan2(pb.y - pa.y, pb.x - pa.x) * 180) / Math.PI;
        if (deg > 90) deg -= 180;
        if (deg < -90) deg += 180;
        const mid = L.latLng((a.lat + b.lat) / 2, (a.lng + b.lng) / 2);
        L.marker(mid, {
          icon: L.divIcon({ className: 'mp-divicon', iconSize: [0, 0], html: `<span class="mp-seg" style="transform:translate(-50%,-50%) rotate(${deg}deg)">${fmtLen(a.distanceTo(b))}</span>` }),
          interactive: false,
        }).addTo(g);
      });
    }
    // 節點與座標
    mpts.forEach((p, i) => {
      L.circleMarker(p, { radius: i === 0 && measure === 'area' && !mdone ? 6 : 4.5, color: '#7ccf00', weight: 2, fillColor: '#ffffff', fillOpacity: 1, interactive: false }).addTo(g);
      L.marker(p, {
        icon: L.divIcon({ className: 'mp-divicon', iconSize: [0, 0], html: `<span class="mp-coord">${p.lng.toFixed(4)}, ${p.lat.toFixed(4)}</span>` }),
        interactive: false,
      }).addTo(g);
    });
  }, [measure, mpts, mdone, hover, zoom]);

  /* ---------- 搜尋 ---------- */
  const results = useMemo(() => {
    const q = query.trim();
    if (!q) return { sites: [] as Site[], trees: [] as Tree[] };
    return {
      sites: SITES.filter((s) => s.name.includes(q) || s.district.includes(q) || s.city.includes(q)).slice(0, 5),
      trees: TREES.filter((t) => t.id.toLowerCase().includes(q.toLowerCase()) || t.species.includes(q)).slice(0, 8),
    };
  }, [query]);

  /* ---------- 圖例 ---------- */
  const legendTrees = site ? treesOf(site.id) : TREES;
  const hc = healthCount(legendTrees);

  return (
    <div className="mp">
      <div ref={mapEl} className={`mp-map ${measure && !mdone ? 'is-measuring' : ''}`} />

      {/* 左上工具列 */}
      <div className="mp-toolbar">
        <div className="mp-site-select">
          <button type="button" className="mp-site-select__btn" aria-expanded={siteMenu} onClick={() => setSiteMenu((o) => !o)}>
            <span>{site ? site.name : '全部場域'}</span>
            <Icon name="keyboard_arrow_down" rounded weight={300} size={20} />
          </button>
          {siteMenu && (
            <Menu className="mp-dropdown" onMouseLeave={() => setSiteMenu(false)}>
              <MenuItem
                selected={!site}
                onClick={() => {
                  setSiteMenu(false);
                  showOverview();
                }}
              >
                全部場域
              </MenuItem>
              {SITES.map((s) => (
                <MenuItem
                  key={s.id}
                  selected={s.id === siteId}
                  supporting={`${s.city}${s.district}`}
                  onClick={() => {
                    setSiteMenu(false);
                    focusSite(s.id);
                  }}
                >
                  {s.name}
                </MenuItem>
              ))}
            </Menu>
          )}
        </div>
        <div className="mp-search">
          <Icon name="search" size={18} />
          <input
            placeholder="樹木編號/樹種/場域"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSearchOpen(true);
            }}
            onFocus={() => setSearchOpen(true)}
            onBlur={() => window.setTimeout(() => setSearchOpen(false), 150)}
          />
          {query && (
            <button type="button" className="mp-icon-btn is-dark" aria-label="清除搜尋" onClick={() => setQuery('')}>
              <Icon name="mingcute:close-line" size={16} />
            </button>
          )}
          {searchOpen && query.trim() && (
            <Menu className="mp-dropdown mp-search__results">
              {results.sites.length + results.trees.length === 0 && <div className="mp-search__empty">找不到符合的場域或樹木</div>}
              {results.sites.map((s) => (
                <MenuItem key={s.id} icon="hugeicons:maps-location-01" supporting={`${s.city}${s.district}`} onClick={() => focusSite(s.id)}>
                  {s.name}
                </MenuItem>
              ))}
              {results.trees.map((t) => (
                <MenuItem key={t.id} icon="hugeicons:tree-02" supporting={`${t.id}・${siteById(t.siteId)?.name}`} onClick={() => focusTree(t, true)}>
                  {t.species}
                </MenuItem>
              ))}
            </Menu>
          )}
        </div>
        <span className="mp-toolbar__divider" />
        <button type="button" title="圖層" aria-label="圖層" className={`mp-tool ${layerOpen ? 'is-active' : ''}`} onClick={() => setLayerOpen((o) => !o)}>
          <Icon name="hugeicons:layers-01" size={20} />
        </button>
        <button type="button" title="距離量測" aria-label="距離量測" className={`mp-tool ${measure === 'distance' ? 'is-active' : ''}`} onClick={() => startMeasure('distance')}>
          <Icon name="straighten" size={20} />
        </button>
        <button type="button" title="面積量測" aria-label="面積量測" className={`mp-tool ${measure === 'area' ? 'is-active' : ''}`} onClick={() => startMeasure('area')}>
          <Icon name="activity_zone" size={20} />
        </button>
      </div>

      {/* 圖層面板 */}
      {layerOpen && (
        <LayerPanel
          basemap={basemap}
          onBasemap={setBasemap}
          layers={layers}
          onLayers={(p) => setLayers((l) => ({ ...l, ...p }))}
          onClose={() => setLayerOpen(false)}
          hint={!showTrees}
        />
      )}

      {/* 左上場域卡（點樹木時） */}
      {panel === 'tree' && site && (
        <div className="mp-site-card-wrap">
          <SiteCard site={site} onClick={() => focusSite(site.id)} />
        </div>
      )}

      {/* 量測工具列（下方） */}
      {measure && (
        <div className="mp-measure">
          <Icon name={measure === 'distance' ? 'straighten' : 'activity_zone'} size={20} />
          <div className="mp-measure__text">
            <strong>{measure === 'distance' ? '量距離' : '量面積'}</strong>
            <span>
              {mdone
                ? '量測完成，可清除後重新量測'
                : measure === 'distance'
                  ? '點擊地圖新增節點，雙擊或按 ✓ 結束'
                  : '點擊地圖新增頂點，點擊起點完成範圍'}
            </span>
          </div>
          <div className="mp-measure__value">
            <span>{measure === 'distance' ? (distances.length > 1 ? '總長度' : '長度') : '面積'}</span>
            <strong>{measure === 'distance' ? fmtLen(totalDistance) : `${fmt(Math.round(area))} m²`}</strong>
          </div>
          <button type="button" className="mp-icon-btn is-danger" title="清除" aria-label="清除量測" onClick={clearMeasure} disabled={!mpts.length}>
            <Icon name="custom:trash-2" size={20} />
          </button>
          {!mdone ? (
            <button type="button" className="mp-icon-btn is-ok" title="完成" aria-label="完成量測" onClick={finishMeasure}>
              <Icon name="mingcute:check-line" size={22} />
            </button>
          ) : (
            <button type="button" className="mp-icon-btn" title="結束量測" aria-label="結束量測" onClick={() => setMeasure(null)}>
              <Icon name="mingcute:close-line" size={20} />
            </button>
          )}
        </div>
      )}

      {/* 右側資訊面板 */}
      <div className="mp-side">
        {measure === 'area' && mdone && <AreaPanel area={area} trees={areaTrees} onClose={() => setMeasure(null)} />}
        {!(measure === 'area' && mdone) && panel === 'overview' && <OverviewPanel onSelectSite={focusSite} />}
        {!(measure === 'area' && mdone) && panel === 'site' && site && <SitePanel site={site} onClose={() => setPanel(null)} />}
        {!(measure === 'area' && mdone) && panel === 'tree' && tree && <TreePanel tree={tree} onClose={() => (site ? (setTreeId(null), setPanel('site')) : setPanel(null))} />}
        {!panel && !(measure === 'area' && mdone) && (
          <button type="button" className="mp-reopen" onClick={() => setPanel(site ? 'site' : 'overview')}>
            <Icon name="keyboard_arrow_left" rounded size={20} />
            {site ? site.name : '全台場域總覽'}
          </button>
        )}
      </div>

      {/* 左下圖例 */}
      <div className="mp-legend">
        {!showTrees ? (
          <>
            <span><i className="mp-dot is-ok" />已達標</span>
            <span><i className="mp-dot is-warning" />未達標</span>
            <span><i className="mp-dot is-error" />有異常樹木</span>
            <span><i className="mp-dot is-badge">1</i>異常樹木數</span>
          </>
        ) : layers.colorBy === 'health' ? (
          <div className="mp-legend__row">
            <span><i className="mp-dot is-healthy" />健康 {hc.healthy}</span>
            <span><i className="mp-dot is-warning" />需注意 {hc.attention}</span>
            <span><i className="mp-dot is-error" />異常 {hc.abnormal}</span>
          </div>
        ) : (
          speciesCount(legendTrees)
            .slice(0, 14)
            .map(([sp, n]) => (
              <span key={sp}>
                <i className="mp-dot" style={{ background: speciesColor(sp) }} />
                {sp} {n}
              </span>
            ))
        )}
      </div>
      <div className="mp-attribution">圖資來源：內政部國土測繪中心</div>
    </div>
  );
}

/* ---------- 圖層設定 ---------- */
function LayerPanel({
  basemap,
  onBasemap,
  layers,
  onLayers,
  onClose,
  hint,
}: {
  basemap: Basemap;
  onBasemap: (b: Basemap) => void;
  layers: LayerState;
  onLayers: (p: Partial<LayerState>) => void;
  onClose: () => void;
  hint: boolean;
}) {
  const Eye = ({ on, label, onToggle, trailing }: { on: boolean; label: string; onToggle: () => void; trailing?: ReactNode }) => (
    <button type="button" className={`mp-layer-row ${on ? '' : 'is-off'}`} onClick={onToggle}>
      <Icon name={on ? 'visibility' : 'visibility_off'} size={18} />
      <span>{label}</span>
      {trailing}
    </button>
  );
  return (
    <div className="mp-layers">
      <header className="mp-layers__head">
        <strong>圖層</strong>
        <button type="button" className="mp-icon-btn" aria-label="關閉圖層" onClick={onClose}>
          <Icon name="mingcute:close-line" size={18} />
        </button>
      </header>
      <div className="mp-layers__group">
        <span className="mp-layers__title">底圖</span>
        {(Object.keys(BASEMAPS) as Basemap[]).map((b) => (
          <button key={b} type="button" className={`mp-layer-row ${basemap === b ? 'is-selected' : 'is-off'}`} onClick={() => onBasemap(b)}>
            <Icon name={basemap === b ? 'visibility' : 'visibility_off'} size={18} />
            <span>{BASEMAPS[b].label}</span>
          </button>
        ))}
      </div>
      <div className="mp-layers__group">
        <span className="mp-layers__title">圖資</span>
        <Eye on={layers.boundary} label="場域範圍" onToggle={() => onLayers({ boundary: !layers.boundary })} />
        <Eye on={layers.zones} label="分區界線" onToggle={() => onLayers({ zones: !layers.zones })} />
      </div>
      <div className="mp-layers__group">
        <span className="mp-layers__title">點位資料</span>
        <Eye on={layers.trees} label="樹木點位" onToggle={() => onLayers({ trees: !layers.trees })} />
        <div className="mp-layer-radio">
          {(
            [
              ['species', '依樹種'],
              ['health', '依健康狀態'],
            ] as const
          ).map(([k, label]) => (
            <label key={k}>
              <input type="radio" name="colorBy" checked={layers.colorBy === k} onChange={() => onLayers({ colorBy: k })} />
              <span className="ow-radio" aria-hidden="true" />
              {label}
            </label>
          ))}
        </div>
        <span className="mp-layers__sub">設備</span>
        {(['soil', 'camera', 'irrigation'] as DeviceType[]).map((d) => (
          <Eye
            key={d}
            on={layers[d]}
            label={DEVICE_LABEL[d]}
            onToggle={() => onLayers({ [d]: !layers[d] } as Partial<LayerState>)}
            trailing={
              <span className="mp-device is-small">
                <span className="material-symbols-outlined">{{ soil: 'sensors', camera: 'videocam', irrigation: 'water_drop' }[d]}</span>
              </span>
            }
          />
        ))}
      </div>
      {hint && <p className="mp-layers__hint">放大至場域範圍即可看到點位與設備</p>}
    </div>
  );
}
