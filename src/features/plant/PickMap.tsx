import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { PlantTree } from './data';

const NLSC = (layer: string) => `https://wmts.nlsc.gov.tw/wmts/${layer}/default/GoogleMapsCompatible/{z}/{y}/{x}`;
const DOT: Record<string, string> = { healthy: '#ffffff', attention: '#f0c800', abnormal: '#e7000b' };

export interface MapMarker {
  key: string;
  lat: number;
  lng: number;
  label: string;
  tone: 'ok' | 'warning' | 'error';
}

/**
 * 小型地圖（正射影像）｜編輯樹木位置、在地圖上選點、匯入點位預覽共用
 * - trees：背景樹木點位（白＝健康、黃＝需注意、紅＝異常）
 * - pin：可拖曳的定位點；點擊地圖也會移動定位點
 * - markers：編號標記（匯入預覽）
 */
export function PickMap({
  trees,
  pin,
  pinLabel,
  onPick,
  markers,
  className = '',
}: {
  trees: PlantTree[];
  pin?: { lat: number; lng: number } | null;
  pinLabel?: string;
  onPick?: (p: { lat: number; lng: number }) => void;
  markers?: MapMarker[];
  className?: string;
}) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const treeLayer = useRef<L.LayerGroup | null>(null);
  const markLayer = useRef<L.LayerGroup | null>(null);
  const pinRef = useRef<L.Marker | null>(null);
  const pickRef = useRef(onPick);
  pickRef.current = onPick;

  /* 建立地圖 */
  useEffect(() => {
    if (!el.current) return;
    const m = L.map(el.current, { zoomControl: true, attributionControl: false, doubleClickZoom: false, maxZoom: 21 });
    L.tileLayer(NLSC('PHOTO2'), { maxZoom: 21, maxNativeZoom: 19 }).addTo(m);
    treeLayer.current = L.layerGroup().addTo(m);
    markLayer.current = L.layerGroup().addTo(m);
    m.on('click', (e: L.LeafletMouseEvent) => pickRef.current?.({ lat: +e.latlng.lat.toFixed(6), lng: +e.latlng.lng.toFixed(6) }));
    map.current = m;
    const first = pin ?? markers?.[0] ?? trees[0];
    if (first) m.setView([first.lat, first.lng], 19);
    // 彈窗開啟動畫結束後重新計算尺寸
    const t = setTimeout(() => m.invalidateSize(), 60);
    return () => {
      clearTimeout(t);
      m.remove();
      map.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* 背景樹木 */
  useEffect(() => {
    const g = treeLayer.current;
    if (!g) return;
    g.clearLayers();
    const renderer = L.canvas({ padding: 0.3 });
    trees.forEach((t) =>
      L.circleMarker([t.lat, t.lng], {
        renderer,
        radius: t.health === 'healthy' ? 3 : 5,
        color: t.health === 'healthy' ? '#ffffff' : '#ffffff',
        weight: t.health === 'healthy' ? 0 : 1.5,
        fillColor: DOT[t.health],
        fillOpacity: 0.95,
        interactive: false,
      }).addTo(g),
    );
  }, [trees]);

  /* 定位點 */
  useEffect(() => {
    const m = map.current;
    if (!m) return;
    if (!pin) {
      pinRef.current?.remove();
      pinRef.current = null;
      return;
    }
    const icon = L.divIcon({
      className: 'pt-pin',
      html: `${pinLabel ? `<span class="pt-pin__label">${pinLabel}</span>` : ''}<span class="pt-pin__head"></span>`,
      iconSize: [40, 52],
      iconAnchor: [20, 50],
    });
    if (!pinRef.current) {
      pinRef.current = L.marker([pin.lat, pin.lng], { icon, draggable: !!onPick, zIndexOffset: 1000 }).addTo(m);
      pinRef.current.on('dragend', () => {
        const ll = pinRef.current!.getLatLng();
        pickRef.current?.({ lat: +ll.lat.toFixed(6), lng: +ll.lng.toFixed(6) });
      });
    } else {
      pinRef.current.setLatLng([pin.lat, pin.lng]);
      pinRef.current.setIcon(icon);
    }
    if (!m.getBounds().pad(-0.1).contains([pin.lat, pin.lng])) m.panTo([pin.lat, pin.lng]);
  }, [pin?.lat, pin?.lng, pinLabel, onPick]);

  /* 編號標記 */
  useEffect(() => {
    const g = markLayer.current;
    const m = map.current;
    if (!g || !m) return;
    g.clearLayers();
    if (!markers?.length) return;
    markers.forEach((k) =>
      L.marker([k.lat, k.lng], {
        icon: L.divIcon({ className: `pt-num pt-num--${k.tone}`, html: k.label, iconSize: [22, 22], iconAnchor: [11, 11] }),
        interactive: false,
        zIndexOffset: k.tone === 'ok' ? 0 : 500,
      }).addTo(g),
    );
    m.fitBounds(L.latLngBounds(markers.map((k) => [k.lat, k.lng])), { padding: [60, 60], maxZoom: 19 });
  }, [markers]);

  return <div ref={el} className={`pt-map ${className}`} />;
}
