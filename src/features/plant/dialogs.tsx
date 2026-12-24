import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Button, Data, DatePicker, Dialog, Divider, Icon, IconButton, Input, Select, Tag, useToast } from '../../components';
import {
  CATEGORIES,
  LANDS,
  NURSERIES,
  SPECIES,
  distance,
  insideLand,
  landBoundary,
  landName,
  nextTreeNo,
  suggestPoint,
  todayIso,
  treeStore,
  useTrees,
  zonesOf,
  type PlantTree,
} from './data';
import { PickMap, type MapMarker } from './PickMap';
import '../land/LandPage.css';

const opts = (list: string[]) => list.map((v) => ({ value: v, label: v }));
const landOpts = LANDS.map((l) => ({ value: l.id, label: l.name }));

function Grid({ children, cols = 2 }: { children: ReactNode; cols?: number }) {
  return <div className={`ld-grid ld-grid--${cols}`}>{children}</div>;
}
function SubTitle({ children, extra }: { children: ReactNode; extra?: ReactNode }) {
  return (
    <h3 className="ld-subtitle pt-subtitle">
      {children}
      {extra && <span className="ld-spacer" />}
      {extra}
    </h3>
  );
}

function newTree(p: Partial<PlantTree> & Pick<PlantTree, 'id' | 'siteId' | 'zone' | 'lat' | 'lng'>): PlantTree {
  return {
    species: '',
    category: '喬木',
    height: 1.5,
    dbh: 3,
    health: 'healthy',
    source: '',
    plantedDate: todayIso(),
    latestGrowth: null,
    ...p,
  };
}

/* ---------- 手動新增／編輯樹木 ---------- */
export function TreeFormDialog({ open, tree, siteId, onClose }: { open: boolean; tree: PlantTree | null; siteId: string; onClose: () => void }) {
  const toast = useToast();
  const all = useTrees();
  const editing = !!tree;
  const [f, setF] = useState<PlantTree>(() => newTree({ id: '', siteId, zone: 'A區', lat: 0, lng: 0 }));
  const [tried, setTried] = useState(false);
  const [picking, setPicking] = useState(false);

  useEffect(() => {
    if (!open) return;
    const zone = zonesOf(siteId)[0];
    setF(tree ? { ...tree } : newTree({ id: nextTreeNo(siteId), siteId, zone, ...suggestPoint(siteId, zone, Date.now() % 97) }));
    setTried(false);
    setPicking(false);
  }, [open, tree, siteId]);

  const set = (p: Partial<PlantTree>) => setF((x) => ({ ...x, ...p }));
  const err = (v: unknown) => (tried && !v ? '必填' : undefined);
  const siteTrees = useMemo(() => all.filter((t) => t.siteId === f.siteId && t.id !== f.id), [all, f.siteId, f.id]);

  const save = () => {
    setTried(true);
    if ([f.siteId, f.zone, f.id, f.species, f.category, f.source, f.plantedDate, f.lng, f.lat].some((v) => !v)) return toast('請填寫必填欄位', 'warning');
    if (!editing && all.some((t) => t.id === f.id)) return toast('樹木編號已存在', 'error');
    if (editing) treeStore.update(f);
    else treeStore.add([f]);
    toast(editing ? '儲存變更' : '新增成功');
    onClose();
  };

  return (
    <Dialog open={open} title={editing ? '編輯樹木資訊' : '手動新增樹木編號'} width={640} primaryText={editing ? '儲存' : '新增'} onClose={onClose} onPrimary={save}>
      <SubTitle>基本資料</SubTitle>
      <Grid>
        <Select
          label="所屬土地"
          required
          disabled={editing}
          options={landOpts}
          value={f.siteId}
          onChange={(id) => {
            const zone = zonesOf(id)[0];
            set({ siteId: id, zone, id: nextTreeNo(id), ...suggestPoint(id, zone) });
          }}
        />
        <Select label="分區" required options={opts(zonesOf(f.siteId))} value={f.zone} onChange={(zone) => set({ zone })} />
      </Grid>
      <Input label="樹木編號" required disabled={editing} value={f.id} error={err(f.id)} onChange={(e) => set({ id: e.target.value.trim() })} />
      <Grid>
        <Select label="樹種" required placeholder="請選擇樹種" options={opts(SPECIES)} value={f.species || null} error={err(f.species)} onChange={(species) => set({ species })} />
        <Select label="植栽類別" required options={opts(CATEGORIES)} value={f.category} onChange={(category) => set({ category })} />
        <Select label="苗源" required placeholder="請選擇苗源批號" options={opts(NURSERIES)} value={f.source || null} error={err(f.source)} onChange={(source) => set({ source })} />
        <DatePicker label="種植日期" required value={f.plantedDate || null} error={err(f.plantedDate)} onChange={(plantedDate) => set({ plantedDate })} />
      </Grid>
      <Divider />
      <SubTitle
        extra={
          <Button variant="text" size="small" leftIcon={picking ? undefined : 'hugeicons:location-06'} onClick={() => setPicking((v) => !v)}>
            {picking ? '收合地圖' : '在地圖上選點'}
          </Button>
        }
      >
        點位
      </SubTitle>
      {picking && (
        <>
          <p className="ld-muted">點擊地圖或拖曳定位點設定位置</p>
          <PickMap className="pt-map--form" trees={siteTrees} pin={{ lat: f.lat, lng: f.lng }} pinLabel={f.id.split('-').pop()} onPick={(p) => set(p)} />
        </>
      )}
      <Grid>
        <Input label="經度（E）" required inputMode="decimal" value={f.lng ? String(f.lng) : ''} error={err(f.lng)} onChange={(e) => set({ lng: Number(e.target.value) || 0 })} />
        <Input label="緯度（N）" required inputMode="decimal" value={f.lat ? String(f.lat) : ''} error={err(f.lat)} onChange={(e) => set({ lat: Number(e.target.value) || 0 })} />
      </Grid>
    </Dialog>
  );
}

/* ---------- 自動編號 ---------- */
interface AutoRow {
  category: string;
  species: string;
  source: string;
  date: string;
  qty: string;
}
const emptyRow = (): AutoRow => ({ category: '喬木', species: '', source: '', date: todayIso(), qty: '' });

export function AutoNumberDialog({ open, siteId, onClose }: { open: boolean; siteId: string; onClose: () => void }) {
  const toast = useToast();
  const [land, setLand] = useState(siteId);
  const [zone, setZone] = useState('A區');
  const [rows, setRows] = useState<AutoRow[]>([emptyRow()]);
  const [tried, setTried] = useState(false);

  useEffect(() => {
    if (!open) return;
    setLand(siteId);
    setZone(zonesOf(siteId)[0]);
    setRows([emptyRow()]);
    setTried(false);
  }, [open, siteId]);

  const setRow = (i: number, p: Partial<AutoRow>) => setRows((rs) => rs.map((r, j) => (j === i ? { ...r, ...p } : r)));
  const err = (v: unknown) => (tried && !v ? '必填' : undefined);
  const total = rows.reduce((s, r) => s + (Number(r.qty) || 0), 0);
  const first = nextTreeNo(land);
  const last = total ? nextTreeNo(land, total - 1) : null;

  const submit = () => {
    setTried(true);
    if (rows.some((r) => !r.category || !r.species || !r.source || !r.date || !(Number(r.qty) > 0))) return toast('請填寫必填欄位', 'warning');
    let n = 0;
    const list: PlantTree[] = [];
    rows.forEach((r) => {
      for (let k = 0; k < Number(r.qty); k++, n++) {
        list.push(newTree({ id: nextTreeNo(land, n), siteId: land, zone, species: r.species, category: r.category, source: r.source, plantedDate: r.date, ...suggestPoint(land, zone, n + 1) }));
      }
    });
    treeStore.add(list);
    toast(`新增成功，已產生 ${list.length} 筆樹木編號`);
    onClose();
  };

  return (
    <Dialog open={open} title="自動編號" width={720} primaryText="產生編號" onClose={onClose} onPrimary={submit}>
      <SubTitle>編號設定</SubTitle>
      <Grid>
        <Select
          label="所屬土地"
          required
          options={landOpts}
          value={land}
          onChange={(id) => {
            setLand(id);
            setZone(zonesOf(id)[0]);
          }}
        />
        <Select label="分區" required options={opts(zonesOf(land))} value={zone} onChange={setZone} />
      </Grid>
      <Grid>
        <Data label="編號前綴" layout="column" value={`${land}-`} />
        <Data label="預計產生編號" layout="column" value={last ? `${first} ～ ${last}（共 ${total} 筆）` : '—'} />
      </Grid>
      <Divider />
      <SubTitle>樹木資訊</SubTitle>
      {rows.map((r, i) => (
        <div key={i} className="pt-auto-row">
          {i > 0 && <Divider />}
          <Grid>
            <Select label="植栽類別" required options={opts(CATEGORIES)} value={r.category} onChange={(category) => setRow(i, { category })} />
            <Select label="樹種" required placeholder="請選擇樹種" options={opts(SPECIES)} value={r.species || null} error={err(r.species)} onChange={(species) => setRow(i, { species })} />
          </Grid>
          <div className="pt-auto-row__line">
            <Grid cols={3}>
              <Select label="苗源" required placeholder="請選擇苗源" options={opts(NURSERIES)} value={r.source || null} error={err(r.source)} onChange={(source) => setRow(i, { source })} />
              <DatePicker label="種植日期" required value={r.date || null} onChange={(date) => setRow(i, { date })} />
              <Input label="數量" required inputMode="numeric" unit="棵" placeholder="請輸入" value={r.qty} error={tried && !(Number(r.qty) > 0) ? '必填' : undefined} onChange={(e) => setRow(i, { qty: e.target.value.replace(/\D/g, '') })} />
            </Grid>
            {rows.length > 1 && <IconButton icon="custom:trash-2" label="刪除" onClick={() => setRows((rs) => rs.filter((_, j) => j !== i))} />}
          </div>
        </div>
      ))}
      <Button variant="text" leftIcon="mingcute:add-line" className="ld-add" onClick={() => setRows((rs) => [...rs, emptyRow()])}>
        新增
      </Button>
    </Dialog>
  );
}

/* ---------- 編輯樹木位置 ---------- */
export function LocationDialog({ tree, onClose }: { tree: PlantTree | null; onClose: () => void }) {
  const toast = useToast();
  const all = useTrees();
  const [p, setP] = useState({ lat: 0, lng: 0 });
  useEffect(() => {
    if (tree) setP({ lat: +tree.lat.toFixed(6), lng: +tree.lng.toFixed(6) });
  }, [tree]);
  const others = useMemo(() => (tree ? all.filter((t) => t.siteId === tree.siteId && t.id !== tree.id) : []), [all, tree]);
  if (!tree) return null;
  const moved = distance(tree, p);

  const save = () => {
    if (!p.lat || !p.lng) return toast('請填寫必填欄位', 'warning');
    if (!insideLand(tree.siteId, p)) return toast('座標超出土地範圍', 'error');
    treeStore.update({ ...tree, ...p });
    toast('儲存變更');
    onClose();
  };

  return (
    <Dialog open title="編輯樹木位置" width={1080} primaryText="儲存" onClose={onClose} onPrimary={save}>
      <div className="pt-loc">
        <div className="pt-loc__map">
          <span className="pt-map-hint">拖曳定位點，或於右側輸入座標</span>
          <PickMap trees={others} pin={p} pinLabel={tree.id.split('-').pop()} onPick={setP} />
        </div>
        <div className="pt-loc__side">
          <SubTitle>樹木資訊</SubTitle>
          <Data label="樹木編號" value={tree.id} />
          <Data label="樹種" value={tree.species} />
          <Data label="所屬土地／分區" value={`${landName(tree.siteId)}／${tree.zone}`} />
          <Divider />
          <SubTitle>原座標</SubTitle>
          <Data label="經度（E）" value={tree.lng.toFixed(6)} />
          <Data label="緯度（N）" value={tree.lat.toFixed(6)} />
          <Divider />
          <SubTitle>新座標</SubTitle>
          <Input label="經度（E）" required inputMode="decimal" value={String(p.lng)} onChange={(e) => setP((x) => ({ ...x, lng: Number(e.target.value) || 0 }))} />
          <Input label="緯度（N）" required inputMode="decimal" value={String(p.lat)} onChange={(e) => setP((x) => ({ ...x, lat: Number(e.target.value) || 0 }))} />
          <Data label="移動距離" value={`${moved < 100 ? moved.toFixed(1) : Math.round(moved)} m`} />
        </div>
      </div>
    </Dialog>
  );
}

/* ---------- 匯入樹木點位（上傳 → 預覽與檢核） ---------- */
type CheckResult = '可匯入' | '座標重複' | '超出範圍';
const CHECK_COLOR: Record<CheckResult, 'success' | 'warning' | 'error'> = { 可匯入: 'success', 座標重複: 'warning', 超出範圍: 'error' };

function mockImport(siteId: string, zone: string, all: PlantTree[]) {
  const base = suggestPoint(siteId, zone, 7);
  const rows: { no: number; lng: number; lat: number; result: CheckResult }[] = [];
  for (let i = 0; i < 10; i++) {
    rows.push({ no: i + 1, lng: +(base.lng + (i % 4) * 0.00009).toFixed(6), lat: +(base.lat - Math.floor(i / 4) * 0.00008).toFixed(6), result: '可匯入' });
  }
  // 示範檢核：最靠近匯入範圍的既有樹木＝座標重複；最近的土地邊界外側＝超出範圍
  const near = (q: { lat: number; lng: number }) => distance(q, base);
  // 與匯入點保持距離，避免地圖上標記重疊
  const pool = all.filter((t) => t.siteId === siteId && rows.every((r) => distance(t, r) > 7));
  const dup = pool.reduce<PlantTree | null>((m, t) => (!m || near(t) < near(m) ? t : m), null);
  if (dup) rows.push({ no: 11, lng: +dup.lng.toFixed(6), lat: +dup.lat.toFixed(6), result: '座標重複' });
  const b = landBoundary(siteId);
  const edge = b.length ? b.reduce((m, q) => (near(q) < near(m) ? q : m)) : base;
  const c = b.length ? { lat: b.reduce((x, q) => x + q.lat, 0) / b.length, lng: b.reduce((x, q) => x + q.lng, 0) / b.length } : base;
  const k = 0.00012 / (Math.hypot(edge.lat - c.lat, edge.lng - c.lng) || 1);
  rows.push({ no: rows.length + 1, lng: +(edge.lng + (edge.lng - c.lng) * k).toFixed(6), lat: +(edge.lat + (edge.lat - c.lat) * k).toFixed(6), result: '超出範圍' });
  return rows;
}

export function ImportTreesDialog({ open, siteId, onClose }: { open: boolean; siteId: string; onClose: () => void }) {
  const toast = useToast();
  const all = useTrees();
  const input = useRef<HTMLInputElement>(null);
  const [step, setStep] = useState<1 | 2>(1);
  const [land, setLand] = useState(siteId);
  const [zone, setZone] = useState('A區');
  const [file, setFile] = useState<File | null>(null);
  const [drag, setDrag] = useState(false);
  const [rows, setRows] = useState<ReturnType<typeof mockImport>>([]);

  useEffect(() => {
    if (!open) return;
    setStep(1);
    setLand(siteId);
    setZone(zonesOf(siteId)[0]);
    setFile(null);
  }, [open, siteId]);

  const next = () => {
    if (!file) return toast('請先選擇檔案', 'warning');
    if (!/\.(csv|xlsx|xls|geojson|json|kml)$/i.test(file.name)) return toast('檔案格式錯誤', 'error');
    setRows(mockImport(land, zone, all));
    setStep(2);
  };

  const ok = rows.filter((r) => r.result === '可匯入');
  const count = (r: CheckResult) => rows.filter((x) => x.result === r).length;
  const sorted = [...rows].sort((a, b) => Number(a.result === '可匯入') - Number(b.result === '可匯入') || a.no - b.no);
  const markers: MapMarker[] = useMemo(
    () => rows.map((r) => ({ key: String(r.no), lat: r.lat, lng: r.lng, label: String(r.no), tone: r.result === '可匯入' ? 'ok' : r.result === '座標重複' ? 'warning' : 'error' })),
    [rows],
  );
  const siteTrees = useMemo(() => all.filter((t) => t.siteId === land), [all, land]);

  const doImport = () => {
    // 示範：樹種與苗源沿用該分區最常見的設定（實際由匯入檔案欄位帶入）
    const ref = all.find((t) => t.siteId === land && t.zone === zone);
    const list = ok.map((r, i) =>
      newTree({ id: nextTreeNo(land, i), siteId: land, zone, lat: r.lat, lng: r.lng, species: ref?.species ?? SPECIES[0], category: ref?.category ?? '喬木', source: ref?.source ?? NURSERIES[0] }),
    );
    treeStore.add(list);
    toast(`匯入成功，共 ${list.length} 筆${rows.length > list.length ? `（略過 ${rows.length - list.length} 筆）` : ''}`);
    onClose();
  };

  if (!open) return null;
  if (step === 1)
    return (
      <Dialog open title="匯入樹木點位" width={560} primaryText="下一步" onClose={onClose} onPrimary={next}>
        <Grid>
          <Select
            label="所屬土地"
            required
            options={landOpts}
            value={land}
            onChange={(id) => {
              setLand(id);
              setZone(zonesOf(id)[0]);
            }}
          />
          <Select label="分區" required options={opts(zonesOf(land))} value={zone} onChange={setZone} />
        </Grid>
        <div className="ld-import__hint">
          <span>
            請依照 [範例檔案] 欄位填寫，
            <br />
            支援 CSV、XLSX、GeoJSON、KML。
          </span>
          <Button variant="text" leftIcon="hugeicons:download-02" onClick={() => toast('已下載範例檔案（示範）', 'info')}>
            下載範例檔案
          </Button>
        </div>
        <button
          type="button"
          className={`ld-drop ${drag ? 'is-drag' : ''}`}
          onClick={() => input.current?.click()}
          onDragOver={(e) => (e.preventDefault(), setDrag(true))}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDrag(false);
            if (e.dataTransfer.files[0]) setFile(e.dataTransfer.files[0]);
          }}
        >
          <Icon name="hugeicons:cloud-upload" size={20} />
          拖曳或點擊上傳
          <input ref={input} type="file" hidden accept=".csv,.xlsx,.xls,.geojson,.json,.kml" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
        </button>
        {file && (
          <div className="ld-file">
            <Icon name="attach_file" size={18} />
            <span>{file.name}</span>
            <IconButton icon="hugeicons:download-02" label="下載" tone="theme" size={18} />
            <IconButton icon="mingcute:close-line" label="移除" tone="danger" size={18} onClick={() => setFile(null)} />
          </div>
        )}
      </Dialog>
    );

  return (
    <Dialog open title="匯入樹木點位" width={1120} primaryText="匯入" secondaryText="上一步" onSecondary={() => setStep(1)} onClose={onClose} onPrimary={doImport} primaryDisabled={!ok.length}>
      <div className="pt-check">
        <b>檢核結果</b>
        <Tag color="inactive">共 {rows.length} 筆</Tag>
        <Tag color="success">可匯入 {ok.length}</Tag>
        {count('座標重複') > 0 && <Tag color="warning">座標重複 {count('座標重複')}</Tag>}
        {count('超出範圍') > 0 && <Tag color="error">超出土地範圍 {count('超出範圍')}</Tag>}
        <span className="ld-spacer" />
        <span className="ld-muted">
          {landName(land)}／{zone}，僅匯入「可匯入」的點位
        </span>
      </div>
      <div className="pt-preview">
        <PickMap trees={siteTrees} markers={markers} />
        <div className="pt-preview__table">
          <table className="ld-mini-table">
            <thead>
              <tr>
                <th>序號</th>
                <th>經度（E）</th>
                <th>緯度（N）</th>
                <th>檢核結果</th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((r) => (
                <tr key={r.no}>
                  <td>{r.no}</td>
                  <td>{r.lng.toFixed(6)}</td>
                  <td>{r.lat.toFixed(6)}</td>
                  <td>
                    <Tag color={CHECK_COLOR[r.result]} dot>
                      {r.result}
                    </Tag>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </Dialog>
  );
}
