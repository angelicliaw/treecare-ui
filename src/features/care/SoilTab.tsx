import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Button, Card, ConfirmDialog, DatePicker, DateRangePicker, Dialog, FilterTitle, IconButton, Input, Pagination, Select, Table, Tag, Textarea, useToast, type TableColumn } from '../../components';
import { landName } from '../plant/data';
import { LandPanel, getCurrentLand } from '../plant/LandPanel';
import {
  EC_MAX,
  PH_RANGE,
  SOIL_COLOR,
  SOIL_INSPECTORS,
  SOIL_TYPES,
  WATER_LEVELS,
  ecLabel,
  ecOut,
  phLabel,
  phOut,
  previousOf,
  samplesOf,
  soilAdvice,
  soilStatus,
  soilStore,
  todayIso,
  useSoil,
  ymd,
  zoneText,
  type SoilTest,
} from './data';
import { ExportDialog } from './Export';

const NLSC = 'https://wmts.nlsc.gov.tw/wmts/PHOTO2/default/GoogleMapsCompatible/{z}/{y}/{x}';
const opts = (l: string[]) => l.map((v) => ({ value: v, label: v }));

/* ---------- 採樣點地圖 ---------- */
function SoilMap({ siteId, selected, onSelect }: { siteId: string; selected: string; onSelect: (id: string) => void }) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const layer = useRef<L.LayerGroup | null>(null);
  const pick = useRef(onSelect);
  pick.current = onSelect;
  const samples = useMemo(() => samplesOf(siteId), [siteId]);

  useEffect(() => {
    if (!el.current) return;
    const m = L.map(el.current, { zoomControl: false, attributionControl: false, maxZoom: 21 });
    L.tileLayer(NLSC, { maxZoom: 21, maxNativeZoom: 19 }).addTo(m);
    L.control.zoom({ position: 'bottomright' }).addTo(m);
    layer.current = L.layerGroup().addTo(m);
    map.current = m;
    return () => {
      m.remove();
      map.current = null;
    };
  }, []);

  /* 切換土地：重新對焦 */
  useEffect(() => {
    const m = map.current;
    if (!m) return;
    // 以採樣點範圍對焦（上方多留空間給點位標籤）；小面積土地可放大到 21 級，點位才不會疊在一起
    const all = samples.map((s) => [s.lat, s.lng] as [number, number]);
    if (all.length) m.fitBounds(L.latLngBounds(all), { paddingTopLeft: [80, 110], paddingBottomRight: [80, 50], maxZoom: 21 });
    setTimeout(() => m.invalidateSize(), 50);
  }, [siteId, samples]);

  useEffect(() => {
    const g = layer.current;
    if (!g) return;
    g.clearLayers();
    samples.forEach((s) => {
      const on = s.id === selected;
      L.marker([s.lat, s.lng], {
        icon: L.divIcon({ className: `cr-pin ${on ? 'is-on' : ''}`, html: `<span>${s.id}</span><i></i>`, iconSize: on ? [100, 58] : [66, 40], iconAnchor: on ? [50, 58] : [33, 40] }),
        zIndexOffset: on ? 1000 : 0,
        title: s.zone ? `${s.id}（${s.zone}）` : s.id,
      })
        .on('click', () => pick.current(s.id))
        .addTo(g);
    });
  }, [samples, selected]);

  return (
    <div className="cr-map">
      <div ref={el} className="cr-map__el" />
      <span className="cr-map__hint">採樣點 {samples.length} 處・點選 看檢測結果</span>
    </div>
  );
}

/* ---------- 量測條：建議範圍＋目前數值 ---------- */
function Gauge({ value, min, max, from, to }: { value: number; min: number; max: number; from: number; to: number }) {
  const p = (v: number) => `${Math.max(0, Math.min(100, ((v - min) / (max - min)) * 100))}%`;
  const out = value < from || value > to;
  return (
    <span className="cr-gauge" aria-hidden="true">
      <span className="cr-gauge__ok" style={{ left: p(from), width: `calc(${p(to)} - ${p(from)})` }} />
      <span className={`cr-gauge__mark ${out ? 'is-out' : ''}`} style={{ left: p(value) }} />
    </span>
  );
}

function Detail({ t, all }: { t: SoilTest | null; all: SoilTest[] }) {
  if (!t) return <Card className="cr-detail cr-detail--empty">請在地圖上點選採樣點</Card>;
  const prev = previousOf(t, all);
  const status = soilStatus(t);
  const sample = samplesOf(t.siteId).find((s) => s.id === t.sample);
  const diff = (a: number, b: number | undefined, digits: number) => {
    if (b == null) return '首次檢測';
    const d = +(a - b).toFixed(digits);
    return d === 0 ? '與前次相同' : `較前次 ${d > 0 ? '↑' : '↓'} ${Math.abs(d).toFixed(digits)}`;
  };
  return (
    <Card className="cr-detail">
      <div className="cr-detail__head">
        <div>
          <b>
            {t.sample}
            {sample?.zone ? `｜${zoneText(sample.zone)}` : ''}
          </b>
          <span className="ld-muted">
            {ymd(t.date)} 檢測・{t.inspector}
          </span>
        </div>
        <Tag color={SOIL_COLOR[status]}>{status}</Tag>
      </div>
      <div className="cr-metrics">
        <div className={`cr-metric ${phOut(t.ph) ? 'is-out' : ''}`}>
          <span className="cr-metric__top">
            pH<em>{phLabel(t.ph)}</em>
          </span>
          <span className="cr-metric__value">
            <b>{t.ph.toFixed(1)}</b>
            <small>{diff(t.ph, prev?.ph, 1)}</small>
          </span>
          <Gauge value={t.ph} min={4} max={9} from={PH_RANGE[0]} to={PH_RANGE[1]} />
          <span className="ld-muted">
            建議 {PH_RANGE[0]}–{PH_RANGE[1]}
          </span>
        </div>
        <div className={`cr-metric ${ecOut(t.ec) ? 'is-out' : ''}`}>
          <span className="cr-metric__top">
            EC<em>{ecLabel(t.ec)}</em>
          </span>
          <span className="cr-metric__value">
            <b>{t.ec.toFixed(2)}</b>
            <span className="cr-metric__unit">dS/m</span>
            <small>{diff(t.ec, prev?.ec, 2)}</small>
          </span>
          <Gauge value={t.ec} min={0} max={3} from={0} to={EC_MAX} />
          <span className="ld-muted">建議 0–{EC_MAX} dS/m</span>
        </div>
      </div>
      <div className="cr-props">
        <span>
          <small>土性</small>
          <b>{t.soilType}</b>
        </span>
        <span>
          <small>保水性</small>
          <b>{t.water}</b>
        </span>
        <span>
          <small>硬度</small>
          <b>{t.hardness} mm</b>
        </span>
      </div>
      <p className="cr-advice">{t.note || soilAdvice(t, prev)}</p>
    </Card>
  );
}

/* ---------- 新增／編輯土壤檢測 ---------- */
function SoilDialog({ open, siteId, test, onClose, onSaved }: { open: boolean; siteId: string; test: SoilTest | null; onClose: () => void; onSaved: (t: SoilTest) => void }) {
  const toast = useToast();
  const input = useRef<HTMLInputElement>(null);
  const samples = samplesOf(siteId);
  const blank = (): SoilTest => ({ key: '', siteId, sample: samples[0].id, date: todayIso(), soilType: '', water: '', hardness: NaN, ph: NaN, ec: NaN, inspector: '', note: '' });
  const [f, setF] = useState<SoilTest>(blank);
  const [tried, setTried] = useState(false);
  useEffect(() => {
    if (!open) return;
    setF(test ? { ...test } : blank());
    setTried(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, test, siteId]);
  if (!open) return null;
  const set = (p: Partial<SoilTest>) => setF((x) => ({ ...x, ...p }));
  const err = (v: unknown) => (tried && (v === '' || v == null || (typeof v === 'number' && Number.isNaN(v))) ? '必填' : undefined);
  const num = (v: string) => (v.trim() === '' ? NaN : Number(v));
  const save = () => {
    setTried(true);
    if ([f.sample, f.date, f.soilType, f.water, f.inspector].some((v) => !v) || [f.hardness, f.ph, f.ec].some((v) => Number.isNaN(v))) return toast('請填寫必填欄位', 'warning');
    if (f.ph < 0 || f.ph > 14) return toast('pH 值需介於 0–14', 'warning');
    const key = `${siteId}|${f.sample}|${f.date}`;
    if (key !== test?.key && soilStore.get().some((x) => x.key === key)) return toast('此採樣點當天已有檢測紀錄', 'error');
    if (test && test.key !== key) soilStore.remove(test.key);
    const saved = { ...f, key, ph: +f.ph.toFixed(1), ec: +f.ec.toFixed(2) };
    soilStore.upsert(saved);
    toast(test ? '儲存變更' : '新增成功');
    onSaved(saved);
    onClose();
  };
  return (
    <Dialog open title={test ? '編輯土壤檢測' : '新增土壤檢測'} width={720} primaryText={test ? '儲存' : '新增'} onPrimary={save} onClose={onClose}>
      <div className="ld-grid ld-grid--2">
        <Select label="採樣點" required options={samples.map((s) => ({ value: s.id, label: s.zone ? `${s.id}（${zoneText(s.zone)}）` : s.id }))} value={f.sample} onChange={(sample) => set({ sample })} />
        <DatePicker label="檢測日期" required value={f.date} error={err(f.date)} onChange={(date) => set({ date })} />
        <Select label="土性" required placeholder="請選擇土性" options={opts(SOIL_TYPES)} value={f.soilType || null} error={err(f.soilType)} onChange={(soilType) => set({ soilType })} />
        <Select label="保水性" required placeholder="請選擇" options={opts(WATER_LEVELS)} value={f.water || null} error={err(f.water)} onChange={(water) => set({ water })} />
        <Input label="硬度" required unit="mm" inputMode="decimal" placeholder="請輸入" value={Number.isNaN(f.hardness) ? '' : f.hardness} error={err(f.hardness)} onChange={(e) => set({ hardness: num(e.target.value) })} />
        <Input label="pH 值" required inputMode="decimal" placeholder="請輸入" value={Number.isNaN(f.ph) ? '' : f.ph} error={err(f.ph)} onChange={(e) => set({ ph: num(e.target.value) })} />
        <Input label="EC 值" required unit="dS/m" inputMode="decimal" placeholder="請輸入" value={Number.isNaN(f.ec) ? '' : f.ec} error={err(f.ec)} onChange={(e) => set({ ec: num(e.target.value) })} />
        <Select label="檢測人員" required placeholder="請選擇" options={opts(SOIL_INSPECTORS)} value={f.inspector || null} error={err(f.inspector)} onChange={(inspector) => set({ inspector })} />
      </div>
      <div className="cr-upload">
        <span className="ow-field__label">檢測報告（選填）</span>
        <span className="cr-upload__row">
          <Button size="small" variant="outlined" leftIcon="hugeicons:cloud-upload" onClick={() => input.current?.click()}>
            上傳檔案
          </Button>
          {f.report && (
            <>
              <span>{f.report}</span>
              <IconButton icon="mingcute:close-line" label="移除檔案" tone="danger" size={18} onClick={() => set({ report: undefined })} />
            </>
          )}
        </span>
        <span className="ld-muted">支援 PDF、JPG、PNG，單檔 10 MB 以內</span>
        <input
          ref={input}
          type="file"
          hidden
          accept=".pdf,.jpg,.jpeg,.png"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (!file) return;
            if (!/\.(pdf|jpe?g|png)$/i.test(file.name)) return toast('檔案格式錯誤', 'error');
            if (file.size > 10 * 1024 * 1024) return toast('單檔需在 10 MB 以內', 'warning');
            set({ report: file.name });
          }}
        />
      </div>
      <Textarea label="備註" placeholder="請輸入備註（選填），留空時以系統建議顯示" value={f.note} onChange={(e) => set({ note: e.target.value })} />
    </Dialog>
  );
}

/* ======================================================================
 * 土壤監測
 * ==================================================================== */
type SortKey = 'sample' | 'zone' | 'date' | 'soilType' | 'water' | 'hardness' | 'ph' | 'ec' | 'inspector';

export function SoilTab() {
  const toast = useToast();
  const all = useSoil();
  const [land, setLand] = useState(getCurrentLand);
  const [range, setRange] = useState<{ start: string | null; end: string | null }>({ start: '2026-01-01', end: '2026-12-31' });
  const [sel, setSel] = useState<string | null>(null); // 選取的檢測 key
  const [sort, setSort] = useState<{ key: SortKey; dir: 'asc' | 'desc' }>({ key: 'date', dir: 'desc' });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [form, setForm] = useState<{ open: boolean; test: SoilTest | null }>({ open: false, test: null });
  const [del, setDel] = useState<SoilTest | null>(null);
  const [exp, setExp] = useState(false);
  const zoneOf = (id: string) => samplesOf(land).find((s) => s.id === id)?.zone ?? '';

  const inRange = useMemo(() => all.filter((t) => t.siteId === land && (!range.start || t.date >= range.start) && (!range.end || t.date <= range.end)), [all, land, range]);
  const rows = useMemo(() => {
    const val = (t: SoilTest) => (sort.key === 'zone' ? zoneOf(t.sample) : t[sort.key]);
    return [...inRange].sort((a, b) => {
      const va = val(a);
      const vb = val(b);
      const c = typeof va === 'number' ? va - (vb as number) : String(va).localeCompare(String(vb));
      return (sort.dir === 'asc' ? 1 : -1) * c || a.sample.localeCompare(b.sample);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inRange, sort]);
  const paged = rows.slice((page - 1) * pageSize, page * pageSize);

  /* 預設選取：最近一次檢測中最需要注意的採樣點 */
  const latestDate = inRange.reduce((m, t) => (t.date > m ? t.date : m), '');
  const latest = inRange.filter((t) => t.date === latestDate);
  const fallback = [...latest].sort((a, b) => ['異常', '需注意', '正常'].indexOf(soilStatus(a)) - ['異常', '需注意', '正常'].indexOf(soilStatus(b)) || a.sample.localeCompare(b.sample))[0];
  const current = inRange.find((t) => t.key === sel) ?? fallback ?? null;
  const pickSample = (id: string) => {
    const t = inRange.filter((x) => x.sample === id).sort((a, b) => b.date.localeCompare(a.date))[0];
    if (t) setSel(t.key);
    else toast(`${id} 在此期間沒有檢測紀錄`, 'info');
  };

  const cycle = (key: SortKey) => setSort((s) => (s.key === key ? { key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: 'asc' }));
  const th = (key: SortKey, title: string) => <FilterTitle title={title} sort={sort.key === key ? sort.dir : null} onSort={() => cycle(key)} />;
  const columns: TableColumn<SoilTest>[] = [
    { key: 'sample', title: th('sample', '採樣點'), width: 96 },
    { key: 'zone', title: th('zone', '分區'), width: 84, render: (t) => zoneText(zoneOf(t.sample)) },
    { key: 'date', title: th('date', '檢測日期'), width: 120, render: (t) => ymd(t.date) },
    { key: 'soilType', title: th('soilType', '土性'), width: 108 },
    { key: 'water', title: th('water', '保水性'), width: 92 },
    { key: 'hardness', title: th('hardness', '硬度'), width: 92, render: (t) => `${t.hardness} mm` },
    { key: 'ph', title: th('ph', 'pH'), width: 80, render: (t) => <span className={phOut(t.ph) ? 'cr-out' : ''}>{t.ph.toFixed(1)}</span> },
    { key: 'ec', title: th('ec', 'EC'), width: 116, render: (t) => <span className={ecOut(t.ec) ? 'cr-out' : ''}>{t.ec.toFixed(2)} dS/m</span> },
    { key: 'inspector', title: th('inspector', '檢測人員'), width: 112 },
    {
      key: 'op',
      title: '操作',
      width: 124,
      sticky: 'right',
      render: (t) => (
        <span className="ow-table__actions">
          <IconButton
            icon="hugeicons:view"
            label="檢視"
            onClick={() => {
              setSel(t.key);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
          <IconButton icon="hugeicons:pen-01" label="編輯" onClick={() => setForm({ open: true, test: t })} />
          <IconButton icon="hugeicons:delete-02" label="刪除" tone="danger" onClick={() => setDel(t)} />
        </span>
      ),
    },
  ];

  return (
    <div className="pt-layout">
      <LandPanel
        value={land}
        onChange={(id) => {
          setLand(id);
          setSel(null);
          setPage(1);
        }}
      />
      <div className="pt-main">
        <div className="ld-toolbar">
          <DateRangePicker start={range.start} end={range.end} onChange={(v) => (setRange(v), setPage(1), setSel(null))} className="pt-range" />
          <span className="ld-spacer" />
          <Button variant="outlined" leftIcon="hugeicons:download-02" onClick={() => setExp(true)}>
            預覽匯出
          </Button>
          <Button leftIcon="mingcute:add-line" onClick={() => setForm({ open: true, test: null })}>
            新增檢測
          </Button>
        </div>
        <div className="cr-soil-top">
          <SoilMap siteId={land} selected={current?.sample ?? ''} onSelect={pickSample} />
          <Detail t={current} all={all} />
        </div>
        <Card className="pt-table-card">
          <Table
            columns={columns}
            data={paged}
            rowKey={(t) => t.key}
            rowTone={(t) => (t.key === current?.key ? 'theme' : undefined)}
            empty={<span className="ld-muted">此期間沒有土壤檢測紀錄</span>}
          />
          <Pagination total={rows.length} page={page} pageSize={pageSize} jumper onChange={setPage} onPageSizeChange={(n) => (setPageSize(n), setPage(1))} />
        </Card>
      </div>

      <SoilDialog open={form.open} siteId={land} test={form.test} onClose={() => setForm({ open: false, test: null })} onSaved={(t) => setSel(t.key)} />
      <ConfirmDialog
        open={!!del}
        danger
        title="確定刪除此檢測紀錄？"
        description={del ? `刪除後將無法復原，請確認是否刪除「${del.sample}・${ymd(del.date)}」的檢測紀錄。` : null}
        confirmText="刪除"
        onCancel={() => setDel(null)}
        onConfirm={() => {
          if (del) soilStore.remove(del.key);
          toast('刪除成功');
          setDel(null);
        }}
      />
      <ExportDialog
        open={exp}
        onClose={() => setExp(false)}
        table={{
          title: '土壤檢測報表',
          info: [
            ['土地', `${landName(land)}（${land}）`],
            ['期間', `${ymd(range.start)} – ${ymd(range.end)}`],
            ['檢測筆數', `${rows.length} 筆，需注意 ${rows.filter((t) => soilStatus(t) !== '正常').length} 筆`],
          ],
          columns: [{ title: '採樣點' }, { title: '分區' }, { title: '檢測日期' }, { title: '土性' }, { title: '保水性' }, { title: '硬度', align: 'right' }, { title: 'pH', align: 'right' }, { title: 'EC（dS/m）', align: 'right' }, { title: '狀態' }],
          rows: [...rows]
            .sort((a, b) => a.date.localeCompare(b.date) || a.sample.localeCompare(b.sample))
            .map((t) => [t.sample, zoneOf(t.sample), ymd(t.date), t.soilType, t.water, `${t.hardness} mm`, t.ph.toFixed(1), t.ec.toFixed(2), soilStatus(t)]),
          footnote: `pH 建議 ${PH_RANGE[0]}–${PH_RANGE[1]}，EC 建議 ${EC_MAX} dS/m 以下`,
        }}
      />
    </div>
  );
}
