import { useEffect, useId, useRef, useState } from 'react';

/**
 * 輕量 SVG 圖表（單一數列，主題綠）
 * - 折線：2px 線、8px 空心點、面積漸層；滑過顯示垂直虛線＋提示框
 * - 長條：頂端 4px 圓角貼齊基線、條與條間留空隙；滑過顯示提示框
 */

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [w, setW] = useState(600);
  useEffect(() => {
    if (!ref.current) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(240, e.contentRect.width)));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  return { ref, w };
}

/** 美觀刻度：回傳 [min, max, step] */
function niceScale(lo: number, hi: number, count = 4, zero = false) {
  if (zero) lo = Math.min(0, lo);
  if (hi === lo) hi = lo + 1;
  const raw = (hi - lo) / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? raw;
  return [Math.floor(lo / step) * step, Math.ceil(hi / step) * step, step] as const;
}
const tickText = (v: number, step: number) => (v === 0 ? '0' : step >= 1000 && v % 1000 === 0 ? `${v / 1000}k` : step < 1 ? v.toFixed(1) : String(Math.round(v * 10) / 10));

export interface Point {
  label: string; // X 軸文字
  title: string; // 提示框標題（完整日期）
  value: number;
}

interface ChartProps {
  data: Point[];
  height?: number;
  seriesName: string;
  unit: string;
  zero?: boolean;
  /** 只顯示部分 X 軸文字（例如每 7 天一個） */
  labelEvery?: number;
  /** 強調的長條（例如今天） */
  highlight?: number;
  /** 預設停留的資料點 */
  defaultHover?: number;
}

function Tooltip({ x, y, w, title, name, value }: { x: number; y: number; w: number; title: string; name: string; value: string }) {
  const tw = 180;
  const left = Math.min(Math.max(x - tw / 2, 0), w - tw);
  return (
    <div className="cr-tip" style={{ left, top: Math.max(0, y - 92), width: tw }}>
      <span className="cr-tip__title">{title}</span>
      <span className="cr-tip__row">
        <i />
        {name}
        <b>{value}</b>
      </span>
    </div>
  );
}

export function LineChart({ data, height = 360, seriesName, unit, zero, labelEvery = 1, defaultHover }: ChartProps) {
  const { ref, w } = useWidth<HTMLDivElement>();
  const gid = useId().replace(/:/g, '');
  const [hover, setHover] = useState<number | null>(defaultHover ?? null);
  useEffect(() => setHover(defaultHover ?? null), [data, defaultHover]);
  const pad = { l: 40, r: 32, t: 16, b: 36 };
  const vals = data.map((d) => d.value);
  const [lo, hi, step] = niceScale(Math.min(...vals), Math.max(...vals), 4, zero);
  const iw = w - pad.l - pad.r;
  const ih = height - pad.t - pad.b;
  const x = (i: number) => pad.l + (data.length <= 1 ? iw / 2 : (iw * i) / (data.length - 1));
  const y = (v: number) => pad.t + ih - ((v - lo) / (hi - lo)) * ih;
  const line = data.map((d, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(d.value).toFixed(1)}`).join('');
  const area = `${line}L${x(data.length - 1)},${pad.t + ih}L${x(0)},${pad.t + ih}Z`;
  const ticks = Array.from({ length: Math.round((hi - lo) / step) + 1 }, (_, i) => lo + i * step);
  const onMove = (e: React.MouseEvent<SVGRectElement>) => {
    const b = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - b.left;
    setHover(Math.max(0, Math.min(data.length - 1, Math.round(((px - 0) / b.width) * (data.length - 1)))));
  };
  return (
    <div ref={ref} className="cr-chart" style={{ height }}>
      <svg width={w} height={height} role="img" aria-label={`${seriesName}折線圖`}>
        <defs>
          <linearGradient id={`g${gid}`} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="var(--color-link-filled-pressed)" stopOpacity="0.28" />
            <stop offset="100%" stopColor="var(--color-link-filled-pressed)" stopOpacity="0" />
          </linearGradient>
        </defs>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={w - pad.r + 16} y1={y(t)} y2={y(t)} className="cr-grid" />
            <text x={pad.l - 12} y={y(t)} className="cr-axis" textAnchor="end" dominantBaseline="middle">
              {tickText(t, step)}
            </text>
          </g>
        ))}
        {data.map(
          (d, i) =>
            (i % labelEvery === 0 || i === data.length - 1) && (
              <text key={i} x={x(i)} y={height - 10} className="cr-axis" textAnchor="middle">
                {d.label}
              </text>
            ),
        )}
        <path d={area} fill={`url(#g${gid})`} />
        <path d={line} className="cr-line" />
        {hover != null && <line x1={x(hover)} x2={x(hover)} y1={pad.t} y2={pad.t + ih} className="cr-cross" />}
        {data.map((d, i) => (
          <circle key={i} cx={x(i)} cy={y(d.value)} r={hover === i ? 5.5 : 4} className="cr-dot" />
        ))}
        <rect x={pad.l - 10} y={pad.t} width={iw + 20} height={ih} fill="transparent" onMouseMove={onMove} onMouseLeave={() => setHover(defaultHover ?? null)} />
      </svg>
      {hover != null && data[hover] && <Tooltip x={x(hover)} y={y(data[hover].value)} w={w} title={data[hover].title} name={seriesName} value={`${data[hover].value}${unit}`} />}
    </div>
  );
}

export function BarChart({ data, height = 360, seriesName, unit, labelEvery = 1, highlight, defaultHover }: ChartProps) {
  const { ref, w } = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(defaultHover ?? null);
  useEffect(() => setHover(defaultHover ?? null), [data, defaultHover]);
  const pad = { l: 40, r: 16, t: 16, b: 32 };
  const vals = data.map((d) => d.value);
  const [lo, hi, step] = niceScale(0, Math.max(1, ...vals), 5, true);
  const iw = w - pad.l - pad.r;
  const ih = height - pad.t - pad.b;
  const slot = iw / Math.max(1, data.length);
  const bw = Math.max(4, Math.min(14, slot - 2));
  const x = (i: number) => pad.l + slot * i + slot / 2;
  const y = (v: number) => pad.t + ih - ((v - lo) / (hi - lo)) * ih;
  const ticks = Array.from({ length: Math.round((hi - lo) / step) + 1 }, (_, i) => lo + i * step);
  return (
    <div ref={ref} className="cr-chart" style={{ height }}>
      <svg width={w} height={height} role="img" aria-label={`${seriesName}長條圖`}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={w - pad.r} y1={y(t)} y2={y(t)} className="cr-grid" />
            <text x={pad.l - 12} y={y(t)} className="cr-axis" textAnchor="end" dominantBaseline="middle">
              {tickText(t, step)}
            </text>
          </g>
        ))}
        {data.map((d, i) => {
          const h = Math.max(0, pad.t + ih - y(d.value));
          const r = Math.min(4, h, bw / 2);
          const x0 = x(i) - bw / 2;
          const yt = pad.t + ih - h;
          return (
            <g key={i}>
              {(i % labelEvery === 0 || i === data.length - 1) && (
                <text x={x(i)} y={height - 8} className="cr-axis" textAnchor="middle">
                  {d.label}
                </text>
              )}
              {h > 0 && (
                <path
                  d={`M${x0},${pad.t + ih}V${yt + r}Q${x0},${yt} ${x0 + r},${yt}H${x0 + bw - r}Q${x0 + bw},${yt} ${x0 + bw},${yt + r}V${pad.t + ih}Z`}
                  className={`cr-bar ${i === highlight ? 'is-strong' : ''} ${hover === i ? 'is-hover' : ''}`}
                />
              )}
              <rect x={x(i) - slot / 2} y={pad.t} width={slot} height={ih} fill="transparent" onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(defaultHover ?? null)} />
            </g>
          );
        })}
      </svg>
      {hover != null && data[hover] && <Tooltip x={x(hover)} y={y(data[hover].value)} w={w} title={data[hover].title} name={seriesName} value={`${data[hover].value.toLocaleString('en-US')}${unit}`} />}
    </div>
  );
}
