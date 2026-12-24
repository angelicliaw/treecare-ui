import { useMemo, useState } from 'react';
import { Card, Data, DateRangePicker, Dialog, FilterTitle, Icon, IconButton, Pagination, Table, Button, type TableColumn } from '../../components';
import { landName } from '../plant/data';
import { LandPanel, getCurrentLand } from '../plant/LandPanel';
import { BarChart, type Point } from './charts';
import { WORK_ICON, addDays, daysBetween, md, todayIso, weatherOn, workLogs, workNote, ymd, type WorkLog } from './data';
import { ExportDialog } from './Export';

type SortKey = 'date' | 'zones' | 'type' | 'qty' | 'people' | 'executor';

function Kpi({ icon, label, value, unit, change }: { icon: string; label: string; value: number; unit: string; change: number | null }) {
  return (
    <Card className="cr-kpi">
      <span className="cr-kpi__label">
        <span className="cr-kpi__icon">
          <Icon name={icon} size={18} />
        </span>
        {label}
      </span>
      <span className="cr-kpi__value">
        <b>{value.toLocaleString('en-US')}</b>
        <small>{unit}</small>
      </span>
      <span className="cr-kpi__change">{change == null ? '前期無資料' : <><em>{change >= 0 ? '↑' : '↓'} {Math.abs(change)}%</em> 較前期</>}</span>
    </Card>
  );
}

/** 智慧養護｜養護統計（資料來源：出勤管理的每日收工記錄） */
export function StatsTab() {
  const today = todayIso();
  const [land, setLand] = useState(getCurrentLand);
  const [range, setRange] = useState<{ start: string | null; end: string | null }>({ start: '2026-12-01', end: today > '2026-12-22' ? '2026-12-22' : today });
  const [sort, setSort] = useState<{ key: SortKey; dir: 'asc' | 'desc' }>({ key: 'date', dir: 'desc' });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [log, setLog] = useState<WorkLog | null>(null);
  const [exp, setExp] = useState(false);

  const start = range.start ?? addDays(today, -21);
  const end = range.end ?? today;
  const len = Math.max(0, daysBetween(start, end)) + 1;
  const logs = useMemo(() => workLogs(land, start, end), [land, start, end]);
  const prev = useMemo(() => workLogs(land, addDays(start, -len), addDays(start, -1)), [land, start, len]);

  const water = (l: WorkLog[]) => l.filter((x) => x.type === '澆水').reduce((s, x) => s + x.qty, 0);
  const people = (l: WorkLog[]) => l.reduce((s, x) => s + x.people, 0);
  const pct = (a: number, b: number) => (b ? Math.round(((a - b) / b) * 100) : null);
  const kpis = [
    { icon: 'water_drop', label: '澆水總量', value: water(logs), unit: 'L', change: pct(water(logs), water(prev)) },
    { icon: 'assignment', label: '作業總次數', value: logs.length, unit: '次', change: pct(logs.length, prev.length) },
    { icon: 'groups', label: '出勤人次', value: people(logs), unit: '人次', change: pct(people(logs), people(prev)) },
  ];

  /* 每日澆水量 */
  const daily: Point[] = Array.from({ length: len }, (_, i) => {
    const d = addDays(start, i);
    return { label: md(d), title: ymd(d), value: logs.filter((x) => x.date === d && x.type === '澆水').reduce((s, x) => s + x.qty, 0) };
  });
  const lastWater = daily.map((d) => d.value > 0).lastIndexOf(true);

  /* 降雨暫停澆水：期間內最長一段「未澆水且有降雨」的連續日期 */
  const dayList = Array.from({ length: len }, (_, i) => addDays(start, i));
  const watered = new Set(logs.filter((x) => x.type === '澆水').map((x) => x.date));
  let best: string[] = [];
  let cur: string[] = [];
  dayList.forEach((d) => {
    if (!watered.has(d) && d > (dayList.find((x) => watered.has(x)) ?? d)) cur.push(d);
    else {
      if (cur.length > best.length) best = cur;
      cur = [];
    }
  });
  if (cur.length > best.length && dayList.some((d) => d > cur[cur.length - 1] && watered.has(d))) best = cur;
  const rainy = best.length >= 3 && best.some((d) => weatherOn(land, d).rain > 0) ? best : [];
  const pause = rainy.length ? `${md(rainy[0])}–${md(rainy[rainy.length - 1])}` : '';

  /* 作業類型分布 */
  const byType = Object.entries(logs.reduce<Record<string, number>>((m, x) => ((m[x.type] = (m[x.type] ?? 0) + 1), m), {})).sort((a, b) => b[1] - a[1]);
  const top = byType.slice(0, 5);
  const rest = byType.slice(5);
  const dist = rest.length ? [...top, [`其他（${rest.map(([k]) => k).join('、')}）`, rest.reduce((s, [, n]) => s + n, 0)] as [string, number]] : top;
  const maxN = Math.max(1, ...dist.map(([, n]) => n));

  /* 摘要 */
  const weedZones = logs.filter((x) => x.type === '除草').reduce<Record<string, number>>((m, x) => ((m[x.zones] = (m[x.zones] ?? 0) + 1), m), {});
  const weedTop = Object.entries(weedZones).sort((a, b) => b[1] - a[1])[0];
  const summary = [
    pause
      ? `${pause} 累積降雨 ${rainy.reduce((s, d) => s + weatherOn(land, d).rain, 0).toFixed(1)} mm，期間暫停澆水，澆水量較前期${(kpis[0].change ?? 0) < 0 ? '減少' : '增加'} ${Math.abs(kpis[0].change ?? 0)}%。`
      : `期間澆水 ${logs.filter((x) => x.type === '澆水').length} 次，澆水量較前期${(kpis[0].change ?? 0) < 0 ? '減少' : '增加'} ${Math.abs(kpis[0].change ?? 0)}%。`,
    weedTop ? `除草集中在 ${weedTop[0]}（${weedTop[1]} 次）${byType.find(([k]) => k === '支架調整') ? '，支架調整與颱風後巡檢的異常紀錄相符' : ''}。` : '期間沒有除草作業。',
  ];

  const rows = useMemo(() => {
    return [...logs].sort((a, b) => {
      const va = a[sort.key];
      const vb = b[sort.key];
      const c = typeof va === 'number' ? va - (vb as number) : String(va).localeCompare(String(vb));
      return (sort.dir === 'asc' ? 1 : -1) * c;
    });
  }, [logs, sort]);
  const paged = rows.slice((page - 1) * pageSize, page * pageSize);
  const cycle = (key: SortKey) => setSort((s) => (s.key === key ? { key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: 'asc' }));
  const th = (key: SortKey, title: string) => <FilterTitle title={title} sort={sort.key === key ? sort.dir : null} onSort={() => cycle(key)} />;
  const columns: TableColumn<WorkLog>[] = [
    { key: 'date', title: th('date', '日期'), width: 128, render: (l) => ymd(l.date) },
    { key: 'zones', title: th('zones', '分區'), width: 120 },
    { key: 'type', title: th('type', '作業類型'), width: 128 },
    { key: 'qty', title: th('qty', '數量／用量'), width: 144, render: (l) => l.qtyText },
    { key: 'people', title: th('people', '出勤人數'), width: 112 },
    { key: 'executor', title: th('executor', '執行人員'), width: 200 },
    { key: 'op', title: '日誌', width: 72, sticky: 'right', render: (l) => <IconButton icon="hugeicons:view" label="查看日誌" onClick={() => setLog(l)} /> },
  ];

  return (
    <div className="pt-layout">
      <LandPanel value={land} onChange={(id) => (setLand(id), setPage(1))} />
      <div className="pt-main">
        <div className="ld-toolbar">
          <DateRangePicker start={range.start} end={range.end} onChange={(v) => (setRange(v), setPage(1))} className="pt-range" />
          <span className="cr-source">
            <Icon name="sync" size={16} />
            資料來源：出勤管理｜每日收工記錄（僅供檢視）
          </span>
          <span className="ld-spacer" />
          <Button variant="outlined" leftIcon="hugeicons:download-02" onClick={() => setExp(true)}>
            預覽匯出
          </Button>
        </div>

        <div className="cr-kpis">
          {kpis.map((k) => (
            <Kpi key={k.label} {...k} />
          ))}
          <Card className="cr-summary">
            <h3>
              <Icon name="lightbulb" size={18} />
              期間摘要
            </h3>
            <ul>
              {summary.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ul>
          </Card>
        </div>

        <div className="cr-stats-mid">
          <Card className="cr-trend">
            <div className="cr-trend__head">
              <div>
                <h3>每日澆水量</h3>
                <span className="cr-trend__value">
                  <b>{Math.round(water(logs) / len).toLocaleString('en-US')} L</b>
                  <span className="ld-muted">日平均{pause ? `・${pause} 降雨期間暫停` : ''}</span>
                </span>
              </div>
            </div>
            <BarChart key={land + start + end} data={daily} height={200} seriesName="澆水量" unit=" L" labelEvery={7} highlight={lastWater} />
          </Card>
          <Card className="cr-dist">
            <h3>作業類型分布</h3>
            <span className="ld-muted">期間共 {logs.length} 次</span>
            <ul>
              {dist.map(([k, n]) => (
                <li key={k}>
                  <span className="cr-dist__label">
                    {WORK_ICON[k] && <Icon name={WORK_ICON[k]} size={16} />}
                    {k}
                    <b>{n} 次</b>
                  </span>
                  <span className="cr-dist__bar">
                    <i style={{ width: `${(n / maxN) * 100}%` }} />
                  </span>
                </li>
              ))}
              {!dist.length && <li className="ld-muted">期間沒有作業紀錄</li>}
            </ul>
          </Card>
        </div>

        <Card className="pt-table-card">
          <Table columns={columns} data={paged} rowKey={(l) => l.key} empty={<span className="ld-muted">此期間沒有作業紀錄</span>} />
          <Pagination total={rows.length} page={page} pageSize={pageSize} jumper onChange={setPage} onPageSizeChange={(n) => (setPageSize(n), setPage(1))} />
        </Card>
      </div>

      <Dialog open={!!log} title="作業日誌" width={560} secondaryText={null} onClose={() => setLog(null)}>
        {log && (
          <>
            <Data label="日期" value={ymd(log.date)} />
            <Data label="土地" value={landName(log.siteId)} />
            <Data label="分區" value={log.zones} />
            <Data label="作業類型" value={log.type} />
            <Data label="數量／用量" value={log.qtyText} />
            <Data label="出勤人數" value={`${log.people} 人`} />
            <Data label="執行人員" value={log.executor} />
            <Data label="當日天氣" value={`${weatherOn(log.siteId, log.date).temp}°C・雨量 ${weatherOn(log.siteId, log.date).rain} mm`} />
            <Data label="作業說明" value={log.note || workNote(log)} />
            <p className="ld-muted">來源：出勤管理｜每日收工記錄。若需修改，請至出勤管理調整。</p>
          </>
        )}
      </Dialog>
      <ExportDialog
        open={exp}
        onClose={() => setExp(false)}
        table={{
          title: '養護統計報表',
          info: [
            ['土地', `${landName(land)}（${land}）`],
            ['期間', `${ymd(start)} – ${ymd(end)}（${len} 天）`],
            ['統計', `澆水總量 ${water(logs).toLocaleString('en-US')} L・作業 ${logs.length} 次・出勤 ${people(logs)} 人次`],
            ['作業類型', byType.map(([k, n]) => `${k} ${n} 次`).join('、') || '—'],
          ],
          columns: [{ title: '日期' }, { title: '分區' }, { title: '作業類型' }, { title: '數量／用量', align: 'right' }, { title: '出勤人數', align: 'right' }, { title: '執行人員' }],
          rows: [...logs].reverse().map((l) => [ymd(l.date), l.zones, l.type, l.qtyText, l.people, l.executor]),
          footnote: '資料來源：出勤管理｜每日收工記錄',
        }}
      />
    </div>
  );
}
