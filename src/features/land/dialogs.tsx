import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Button,
  Data,
  DatePicker,
  DateRangePicker,
  Dialog,
  Divider,
  Icon,
  IconButton,
  Input,
  Select,
  Tag,
  Timeline,
  useToast,
} from '../../components';
import {
  AGENCIES,
  CITIES,
  EXEC_COLOR,
  FLOW_NAMES,
  MAIN_TYPES,
  OFFICERS,
  PLANT_CATS,
  SUB_TYPES,
  VENDORS,
  emptyLand,
  fmt,
  landStore,
  nextLandId,
  pct,
  useLands,
  ymd,
  type Land,
  type PlantCat,
} from './data';

const opts = (list: string[]) => list.map((v) => ({ value: v, label: v }));
const num = (v: string) => (v === '' ? 0 : Number(v.replace(/,/g, '')) || 0);

function Grid({ children, cols = 2 }: { children: ReactNode; cols?: number }) {
  return <div className={`ld-grid ld-grid--${cols}`}>{children}</div>;
}
function SubTitle({ children, extra }: { children: ReactNode; extra?: ReactNode }) {
  return (
    <h3 className="ld-subtitle">
      {children}
      {extra}
    </h3>
  );
}

/* ---------- 新增／編輯土地 ---------- */
export function LandFormDialog({ open, land, onClose }: { open: boolean; land: Land | null; onClose: () => void }) {
  const toast = useToast();
  const [f, setF] = useState<Land>(emptyLand());
  const [tried, setTried] = useState(false);
  const editing = !!land;

  useEffect(() => {
    if (open) {
      setF(land ? structuredClone(land) : { ...emptyLand(), city: '桃園市', district: '龍潭區', id: nextLandId('桃園市', '龍潭區') });
      setTried(false);
    }
  }, [open, land]);

  const set = (p: Partial<Land>) => setF((x) => ({ ...x, ...p }));
  const err = (v: unknown) => (tried && !v ? '必填' : undefined);
  const save = () => {
    setTried(true);
    const required = [f.city, f.district, f.id, f.name, f.mainType, f.subType, f.plannedArea, f.agency, f.vendor, f.officer];
    if (required.some((v) => !v)) return toast('請填寫必填欄位', 'warning');
    landStore.upsert(f);
    toast(editing ? '儲存成功' : '新增成功');
    onClose();
  };

  return (
    <Dialog open={open} title={editing ? '編輯土地' : '新增土地'} width={640} primaryText={editing ? '儲存' : '新增'} onClose={onClose} onPrimary={save}>
      <Grid>
        <Select
          label="縣市"
          required
          options={opts(Object.keys(CITIES))}
          value={f.city}
          error={err(f.city)}
          onChange={(city) => set({ city, district: CITIES[city][0], id: editing ? f.id : nextLandId(city, CITIES[city][0]) })}
        />
        <Select
          label="行政區"
          required
          options={opts(CITIES[f.city] ?? [])}
          value={f.district}
          error={err(f.district)}
          onChange={(district) => set({ district, id: editing ? f.id : nextLandId(f.city, district) })}
        />
        <Input label="土地編號" required value={f.id} error={err(f.id)} disabled={editing} onChange={(e) => set({ id: e.target.value })} />
        <Input label="土地名稱" required placeholder="請輸入土地名稱" value={f.name} error={err(f.name)} onChange={(e) => set({ name: e.target.value })} />
        <Select label="主類型" required placeholder="請選擇主類型" options={opts(MAIN_TYPES)} value={f.mainType} error={err(f.mainType)} onChange={(mainType) => set({ mainType })} />
        <Select label="次類型" required placeholder="請選擇次類型" options={opts(SUB_TYPES)} value={f.subType} error={err(f.subType)} onChange={(subType) => set({ subType })} />
        <Input label="面積（m²）" required placeholder="請輸入" inputMode="numeric" value={f.plannedArea ? String(f.plannedArea) : ''} error={err(f.plannedArea)} onChange={(e) => set({ plannedArea: num(e.target.value) })} />
        <Input label="海岸線長度（公尺）" placeholder="請輸入" inputMode="numeric" value={f.coastline ? String(f.coastline) : ''} onChange={(e) => set({ coastline: e.target.value ? num(e.target.value) : null })} />
      </Grid>
      <Select label="公單位" required options={opts(AGENCIES)} value={f.agency} error={err(f.agency)} onChange={(agency) => set({ agency })} />
      <Grid>
        <Select label="廠商" required options={opts(VENDORS)} value={f.vendor} error={err(f.vendor)} onChange={(vendor) => set({ vendor })} />
        <Select label="承辦" required options={opts(OFFICERS)} value={f.officer} error={err(f.officer)} onChange={(officer) => set({ officer })} />
      </Grid>
    </Dialog>
  );
}

/* ---------- 匯入土地資料 ---------- */
export function ImportDialog({ open, title, onClose }: { open: boolean; title: string; onClose: () => void }) {
  const toast = useToast();
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [drag, setDrag] = useState(false);
  useEffect(() => {
    if (open) setFile(null);
  }, [open]);

  const submit = () => {
    if (!file) return toast('請先選擇檔案', 'warning');
    if (!/\.(xlsx|xls|csv)$/i.test(file.name)) return toast('檔案格式錯誤', 'error');
    toast('匯入成功');
    onClose();
  };

  return (
    <Dialog open={open} title={title} width={560} primaryText="匯入" onClose={onClose} onPrimary={submit}>
      <div className="ld-import__hint">
        <span>
          請依照 [範例檔案] 之欄位格式填寫，
          <br />
          避免匯入失敗。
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
        <input ref={input} type="file" hidden accept=".xlsx,.xls,.csv" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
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
}

/* ---------- 土地詳細資訊 ---------- */
export function LandDetailDialog({ land, variant, onClose }: { land: Land | null; variant: 'all' | 'planting' | 'execution'; onClose: () => void }) {
  if (!land) return null;
  const areaRate = land.plannedArea ? Math.round((land.plantedArea / land.plannedArea) * 100) : 0;
  const steps = [...land.flow].sort((a, b) => b.date.localeCompare(a.date));
  const timeline = steps.map((s) => ({
    label: s.name === '移交日期' ? '移交' : s.name,
    time: ymd(s.date),
    detail: (
      <span className="ld-tl">
        <span>承辦</span>
        <b>{s.owner ?? land.officer}</b>
        <span>說明</span>
        <b>{s.note ?? '—'}</b>
      </span>
    ),
  }));
  // 實際執行期間插入在時間軸中
  if (land.actual.length) {
    const first = land.actual[0];
    const last = land.actual[land.actual.length - 1];
    const item = {
      label: '實際執行',
      time: `${ymd(first.start)} – ${ymd(last.end)}`,
      detail: (
        <span className="ld-tl">
          <span>預計期程</span>
          <b>
            {ymd(land.planned.start)} – {ymd(land.planned.end)}
          </b>
          <span>說明</span>
          <b>依 {land.actual.map((a) => a.zone).join('、')} 分區施作</b>
        </span>
      ),
    };
    const idx = steps.findIndex((s) => s.date < first.start);
    timeline.splice(idx === -1 ? timeline.length : idx, 0, item);
  }

  return (
    <Dialog open title="土地詳細資訊" width={640} secondaryText={null} onClose={onClose}>
      <SubTitle>基本資料</SubTitle>
      <Grid>
        <Data label="縣市" value={land.city} />
        <Data label="行政區" value={land.district} />
        <Data label="土地編號" value={land.id} />
        <Data label="土地名稱" value={land.name} />
        <Data label="主類型" value={land.mainType} />
        <Data label="次類型" value={land.subType} />
        <Data label="海岸線長度" value={land.coastline ? `${fmt(land.coastline)} m` : '—'} />
        <Data label="公單位" value={land.agency} />
        <Data label="廠商" value={land.vendor} />
        <Data label="承辦" value={land.officer} />
      </Grid>
      {variant !== 'execution' && (
        <>
          <Divider />
          <SubTitle>面積</SubTitle>
          <Grid cols={3}>
            <Data layout="column" label="預估面積" value={`${fmt(land.plannedArea)} m²`} />
            <Data layout="column" label="已種植面積" value={`${fmt(land.plantedArea)} m²`} />
            <Data layout="column" label="面積完成率" value={`${areaRate}%`} />
          </Grid>
          <Divider />
          <SubTitle>種植進度</SubTitle>
          <table className="ld-mini-table">
            <thead>
              <tr>
                <th>類別</th>
                <th>預估（棵）</th>
                <th>已完成（棵）</th>
                <th>完成率</th>
                {variant === 'all' && <th>單位面積（m²／棵）</th>}
              </tr>
            </thead>
            <tbody>
              {PLANT_CATS.map((c) => {
                const p = land.planting[c];
                return (
                  <tr key={c}>
                    <td>{c}</td>
                    <td>{fmt(p.planned)}</td>
                    <td>{fmt(p.done)}</td>
                    <td>{pct(p.done, p.planned)}</td>
                    {variant === 'all' && <td>{p.unitArea}</td>}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </>
      )}
      {variant !== 'planting' && (
        <>
          <Divider />
          <SubTitle extra={<Tag color={EXEC_COLOR[land.status]}>{land.status}</Tag>}>執行狀況</SubTitle>
          {timeline.length ? <Timeline items={timeline} /> : <p className="ld-muted">尚未規劃流程</p>}
        </>
      )}
    </Dialog>
  );
}

/* ---------- 新增／編輯土地種植量 ---------- */
export function PlantingDialog({ open, land, onClose }: { open: boolean; land: Land | null; onClose: () => void }) {
  const toast = useToast();
  const lands = useLands();
  const [id, setId] = useState<string | null>(null);
  const [form, setForm] = useState<Record<PlantCat, { planned: string; unitArea: string }>>(() => blankPlanting());
  useEffect(() => {
    if (!open) return;
    setId(land?.id ?? null);
    setForm(land ? fromLand(land) : blankPlanting());
  }, [open, land]);
  const target = lands.find((l) => l.id === id) ?? null;

  const save = () => {
    if (!target) return toast('請選擇土地', 'warning');
    if (PLANT_CATS.some((c) => form[c].planned === '' || form[c].unitArea === '')) return toast('請輸入種植量', 'warning');
    const planting = { ...target.planting };
    PLANT_CATS.forEach((c) => (planting[c] = { ...planting[c], planned: num(form[c].planned), unitArea: num(form[c].unitArea) }));
    landStore.upsert({ ...target, planting });
    toast(land ? '儲存成功' : '新增成功');
    onClose();
  };

  return (
    <Dialog open={open} title={land ? '編輯土地種植量' : '新增土地種植量'} width={640} primaryText={land ? '儲存' : '新增'} onClose={onClose} onPrimary={save}>
      <Select
        label="土地名稱"
        required
        placeholder="請選擇土地"
        options={lands.map((l) => ({ value: l.id, label: l.name }))}
        value={id}
        disabled={!!land}
        onChange={(v) => {
          setId(v);
          const l = lands.find((x) => x.id === v);
          if (l) setForm(fromLand(l));
        }}
      />
      {target && (
        <Grid>
          <Data label="縣市" value={target.city} />
          <Data label="行政區" value={target.district} />
          <Data label="土地編號" value={target.id} />
          <Data label="主類型" value={target.mainType} />
        </Grid>
      )}
      <Divider />
      <SubTitle>種植量</SubTitle>
      <Grid>
        {PLANT_CATS.map((c) => (
          <PlantRow key={c} cat={c} value={form[c]} onChange={(v) => setForm((x) => ({ ...x, [c]: v }))} />
        ))}
      </Grid>
    </Dialog>
  );
}

function PlantRow({ cat, value, onChange }: { cat: PlantCat; value: { planned: string; unitArea: string }; onChange: (v: { planned: string; unitArea: string }) => void }) {
  return (
    <>
      <Input label={`預估${cat}種植量`} required unit="棵" inputMode="numeric" value={value.planned} onChange={(e) => onChange({ ...value, planned: e.target.value })} />
      <Input label={`${cat}單位面積`} required unit="m²／棵" inputMode="decimal" value={value.unitArea} onChange={(e) => onChange({ ...value, unitArea: e.target.value })} />
    </>
  );
}

const blankPlanting = () => Object.fromEntries(PLANT_CATS.map((c) => [c, { planned: '', unitArea: '' }])) as Record<PlantCat, { planned: string; unitArea: string }>;
const fromLand = (l: Land) =>
  Object.fromEntries(PLANT_CATS.map((c) => [c, { planned: String(l.planting[c].planned), unitArea: String(l.planting[c].unitArea) }])) as Record<PlantCat, { planned: string; unitArea: string }>;

/* ---------- 流程規劃 ---------- */
/** 流程規劃｜vendorMode：廠商只能填寫實際執行時程，預計時程與流程為唯讀 */
export function FlowDialog({ land, onClose, vendorMode = false }: { land: Land | null; onClose: () => void; vendorMode?: boolean }) {
  const toast = useToast();
  const [f, setF] = useState<Land | null>(null);
  useEffect(() => setF(land ? structuredClone(land) : null), [land]);
  if (!land || !f) return null;
  const set = (p: Partial<Land>) => setF((x) => (x ? { ...x, ...p } : x));

  const save = () => {
    if (!f.planned.start || !f.planned.end || f.actual.some((a) => !a.start) || f.flow.some((s) => !s.name || !s.date)) return toast('請填寫必填欄位', 'warning');
    const handed = f.flow.some((s) => s.name === '移交日期');
    const finished = f.actual.length > 0 && f.actual.every((a) => a.end);
    // 有移交日期＝已移交；實際執行都已結束＝待移交；原本延宕的維持延宕；其餘有實際執行＝執行中
    const status = handed ? '已移交' : finished ? '待移交' : f.status === '延宕' ? '延宕' : f.actual.length ? '執行中' : f.status;
    landStore.upsert({ ...f, status });
    toast('儲存變更');
    onClose();
  };

  return (
    <Dialog open title="流程規劃" width={640} primaryText="儲存" onClose={onClose} onPrimary={save}>
      <SubTitle>土地資訊</SubTitle>
      <Grid>
        <Data label="縣市" value={f.city} />
        <Data label="行政區" value={f.district} />
        <Data label="土地編號" value={f.id} />
        <Data label="土地名稱" value={f.name} />
      </Grid>
      <Divider />
      <SubTitle>執行時程</SubTitle>
      {vendorMode ? (
        <Grid>
          <Data label="預計執行時程" value={`${ymd(f.planned.start)} – ${ymd(f.planned.end)}`} />
        </Grid>
      ) : (
      <DateRangePicker
        label="預計執行時程"
        required
        size="large"
        start={f.planned.start || null}
        end={f.planned.end || null}
        onChange={(r) => set({ planned: { start: r.start ?? '', end: r.end ?? '' } })}
      />
      )}
      {f.actual.map((a, i) => (
        <div key={i} className="ld-flow-row">
          <DateRangePicker
            label={`實際執行時程（${i + 1}）`}
            required
            size="large"
            className="ld-flow-row__range"
            start={a.start || null}
            end={a.end}
            onChange={(r) => set({ actual: f.actual.map((x, j) => (j === i ? { ...x, start: r.start ?? '', end: r.end } : x)) })}
          />
          <Input label="土地分區" placeholder="例：A、B區" value={a.zone} onChange={(e) => set({ actual: f.actual.map((x, j) => (j === i ? { ...x, zone: e.target.value } : x)) })} />
          <IconButton icon="custom:trash-2" label="刪除" onClick={() => set({ actual: f.actual.filter((_, j) => j !== i) })} />
        </div>
      ))}
      <Button variant="text" leftIcon="mingcute:add-line" className="ld-add" onClick={() => set({ actual: [...f.actual, { start: '', end: null, zone: '' }] })}>
        新增實際執行時程
      </Button>
      <Divider />
      <SubTitle>流程</SubTitle>
      {vendorMode ? (
        f.flow.length ? (
          <Grid>
            {f.flow.map((s, i) => (
              <Data key={i} label={s.name} value={ymd(s.date)} />
            ))}
          </Grid>
        ) : (
          <span className="ld-muted">尚無流程紀錄</span>
        )
      ) : (
      <>
      {f.flow.map((s, i) => (
        <div key={i} className="ld-flow-row ld-flow-row--step">
          <Select label="流程" required options={opts(FLOW_NAMES)} value={s.name} onChange={(name) => set({ flow: f.flow.map((x, j) => (j === i ? { ...x, name } : x)) })} />
          <DatePicker label="日期" required value={s.date || null} onChange={(date) => set({ flow: f.flow.map((x, j) => (j === i ? { ...x, date } : x)) })} />
          <IconButton icon="custom:trash-2" label="刪除" onClick={() => set({ flow: f.flow.filter((_, j) => j !== i) })} />
        </div>
      ))}
      <Button variant="text" leftIcon="mingcute:add-line" className="ld-add" onClick={() => set({ flow: [...f.flow, { name: '', date: '', owner: f.officer }] })}>
        新增流程
      </Button>
      </>
      )}
    </Dialog>
  );
}
