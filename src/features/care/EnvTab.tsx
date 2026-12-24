import { useMemo, useState } from 'react';
import { Alert, Button, Card, DateRangePicker, Icon, Segmented } from '../../components';
import { siteById } from '../map/data';
import { landName } from '../plant/data';
import { LandPanel, getCurrentLand } from '../plant/LandPanel';
import { BarChart, LineChart, type Point } from './charts';
import { STATION, SKY_ICON, SKY_LABEL, addDays, careAdvice, daysBetween, forecastOf, md, todayIso, weatherOn, ymd } from './data';
import { ExportDialog } from './Export';

type Metric = 'temp' | 'rain' | 'humidity';
const METRICS: { key: Metric; label: string }[] = [
  { key: 'temp', label: '氣溫' },
  { key: 'rain', label: '降雨量' },
  { key: 'humidity', label: '濕度' },
];

/** 智慧養護｜環境監測（氣溫／降雨量／濕度） */
export function EnvTab() {
  const today = todayIso();
  const [land, setLand] = useState(getCurrentLand);
  const [range, setRange] = useState<{ start: string | null; end: string | null }>({ start: addDays(today, -29), end: today });
  const [metric, setMetric] = useState<Metric>('temp');
  const [alertOpen, setAlertOpen] = useState(true);
  const [exp, setExp] = useState(false);

  const end = range.end && range.end < today ? range.end : today;
  const city = siteById(land)?.city ?? '桃園市';
  const now = weatherOn(land, end, today);
  const fc = forecastOf(land, today);
  const { tips, alert } = careAdvice(land, today);
  const week = useMemo(() => Array.from({ length: 7 }, (_, i) => weatherOn(land, addDays(end, i - 6), today)), [land, end, today]);
  const avg = (k: 'temp' | 'humidity' | 'rain') => week.reduce((s, d) => s + d[k], 0) / week.length;

  const series: Point[] = week.map((d) => ({
    label: d.date === today ? '今天' : md(d.date),
    title: ymd(d.date),
    value: metric === 'temp' ? d.temp : metric === 'rain' ? d.rain : d.humidity,
  }));
  const head =
    metric === 'temp'
      ? { title: '近 7 天趨勢', value: `${now.temp}°C`, sub: `今日均溫・較 7 天平均 ${now.temp >= avg('temp') ? '↑' : '↓'} ${Math.abs(now.temp - avg('temp')).toFixed(1)}°C` }
      : metric === 'rain'
        ? { title: '近 7 天降雨量', value: `${week.reduce((s, d) => s + d.rain, 0).toFixed(1)} mm`, sub: `7 天累積・今日 ${now.rain} mm・降雨 ${week.filter((d) => d.rain > 0).length} 天` }
        : { title: '近 7 天濕度', value: `${now.humidity}%`, sub: `今日平均・較 7 天平均 ${now.humidity >= avg('humidity') ? '↑' : '↓'} ${Math.abs(now.humidity - avg('humidity')).toFixed(0)}%` };

  const fcMin = Math.min(...fc.map((f) => f.min));
  const fcMax = Math.max(...fc.map((f) => f.max));
  const span = fcMax - fcMin || 1;

  /* 報表：期間內每日資料 */
  const start = range.start ?? addDays(end, -29);
  const days = Array.from({ length: Math.max(1, Math.min(62, daysBetween(start, end) + 1)) }, (_, i) => weatherOn(land, addDays(start, i), today));

  return (
    <div className="pt-layout">
      <LandPanel value={land} onChange={setLand} />
      <div className="pt-main">
        <div className="ld-toolbar">
          <DateRangePicker start={range.start} end={range.end} onChange={setRange} className="pt-range" />
          <span className="cr-source">
            <Icon name="sync" size={16} />
            資料來源：中央氣象署・觀測站 {STATION[city] ?? '—'}・更新於 {ymd(today)} 17:00
          </span>
          <span className="ld-spacer" />
          <Button variant="outlined" leftIcon="hugeicons:download-02" onClick={() => setExp(true)}>
            預覽匯出
          </Button>
        </div>
        {alert && alertOpen && (
          <Alert type="warning" title={alert.title} onClose={() => setAlertOpen(false)}>
            {alert.text}
          </Alert>
        )}

        <div className="cr-env-top">
          <Card className="cr-now">
            <Icon name={SKY_ICON[now.sky]} size={64} weight={300} className="cr-now__icon" />
            <div className="cr-now__main">
              <span className="ld-muted">{end === today ? '目前氣溫' : `${ymd(end)} 均溫`}</span>
              <span className="cr-now__temp">
                {now.temp.toFixed(1)}
                <small>°C</small>
              </span>
              <span className="cr-now__sub">
                {SKY_LABEL[now.sky]}・體感 {Math.round(now.temp - (now.wind > 3 ? 1 : 0))}°C
              </span>
              <span className="ld-muted">
                最高 {now.max}° / 最低 {now.min}°
              </span>
            </div>
            <div className="cr-now__stats">
              {[
                ['wb_sunny', '日照時數', now.sun, 'hr'],
                ['rainy', '累積雨量', now.rain, 'mm'],
                ['humidity_percentage', '相對濕度', now.humidity, '%'],
                ['air', '風速', now.wind, 'm/s'],
              ].map(([icon, label, v, unit]) => (
                <span key={label as string} className="cr-stat">
                  <span className="cr-stat__label">
                    <Icon name={icon as string} size={16} />
                    {label}
                  </span>
                  <span className="cr-stat__value">
                    <b>{v}</b>
                    {unit}
                  </span>
                </span>
              ))}
            </div>
          </Card>
          <Card className="cr-tips">
            <h3>今日養護建議</h3>
            {tips.map((t) => (
              <div key={t.title} className={`cr-tip-row ${t.tone === 'warning' ? 'is-warning' : ''}`}>
                <Icon name={t.icon} size={20} />
                <b>{t.title}</b>
                <span>{t.desc}</span>
              </div>
            ))}
          </Card>
        </div>

        <div className="cr-env-bottom">
          <Card className="cr-trend">
            <div className="cr-trend__head">
              <div>
                <h3>{head.title}</h3>
                <span className="cr-trend__value">
                  <b>{head.value}</b>
                  <span className="ld-muted">{head.sub}</span>
                </span>
              </div>
              <Segmented items={METRICS} value={metric} onChange={setMetric} />
            </div>
            {metric === 'rain' ? (
              <BarChart key={land + metric} data={series} height={360} seriesName="日雨量" unit=" mm" defaultHover={3} highlight={6} />
            ) : (
              <LineChart key={land + metric} data={series} height={360} seriesName={metric === 'temp' ? '日均溫' : '相對濕度'} unit={metric === 'temp' ? '°C' : '%'} defaultHover={3} />
            )}
          </Card>
          <Card className="cr-forecast">
            <h3>未來 7 天</h3>
            <ul>
              {fc.map((f) => (
                <li key={f.date} className={f.label === '今天' ? 'is-today' : ''}>
                  <span className="cr-fc__day">{f.label}</span>
                  <Icon name={SKY_ICON[f.sky]} size={20} weight={300} className="cr-fc__icon" />
                  <span className={`cr-fc__pop ${f.pop >= 50 ? 'is-high' : ''}`}>{f.pop}%</span>
                  <span className="cr-fc__min">{f.min}°</span>
                  <span className="cr-fc__bar">
                    <i style={{ left: `${((f.min - fcMin) / span) * 100}%`, width: `${((f.max - f.min) / span) * 100}%` }} />
                  </span>
                  <span className="cr-fc__max">{f.max}°</span>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
      <ExportDialog
        open={exp}
        onClose={() => setExp(false)}
        table={{
          title: '環境監測報表',
          info: [
            ['土地', `${landName(land)}（${land}）`],
            ['期間', `${ymd(start)} – ${ymd(end)}（${days.length} 天）`],
            ['觀測站', `中央氣象署 ${STATION[city] ?? '—'}`],
            [
              '期間摘要',
              `平均氣溫 ${(days.reduce((s, d) => s + d.temp, 0) / days.length).toFixed(1)}°C，累積雨量 ${days.reduce((s, d) => s + d.rain, 0).toFixed(1)} mm，平均濕度 ${Math.round(days.reduce((s, d) => s + d.humidity, 0) / days.length)}%`,
            ],
          ],
          columns: [{ title: '日期' }, { title: '天氣' }, { title: '均溫（°C）', align: 'right' }, { title: '最高／最低', align: 'right' }, { title: '雨量（mm）', align: 'right' }, { title: '濕度（%）', align: 'right' }, { title: '日照（hr）', align: 'right' }, { title: '風速（m/s）', align: 'right' }],
          rows: days.map((d) => [ymd(d.date), SKY_LABEL[d.sky], d.temp.toFixed(1), `${d.max} / ${d.min}`, d.rain.toFixed(1), d.humidity, d.sun, d.wind]),
          footnote: '資料為原型模擬，實際應串接中央氣象署開放資料',
        }}
      />
    </div>
  );
}
