import { useEffect, useMemo, useState } from 'react';
import { Button, Card, ConfirmDialog, Data, DatePicker, DateRangePicker, Dialog, FilterTitle, IconButton, Input, Pagination, Select, Table, useToast, type TableColumn } from '../../components';
import { useAuth } from '../../app/auth';
import { VENDORS } from '../land/data';
import { landName } from '../plant/data';
import {
  VEHICLE_TYPES,
  fmt,
  lastOdometer,
  newTripId,
  realToday,
  tripKm,
  tripStore,
  tripTotal,
  useTrips,
  useVehicles,
  vehicleByPlate,
  vehicleLabel,
  vehicleStore,
  vehiclesOf,
  vendorLands,
  ymd,
  type TripRow,
  type Vehicle,
  type VehicleTrip,
} from './data';
import { vendorOfUser } from './DailyForm';
import { AttExportDialog, vehicleSheet, type VehicleReport } from './reports';
import { CellSelect, NumCell } from './widgets';

type SortKey = 'date' | 'vendor' | 'land';

/** 出勤管理｜車輛出勤紀錄（廠商：新增、編輯、刪除；管理員：檢視、綁定車輛） */
export function VehicleTab() {
  const toast = useToast();
  const { user } = useAuth();
  const isVendor = user?.roleKey === 'vendor';
  const myVendor = vendorOfUser(user?.org);
  const all = useTrips();
  useVehicles();
  const [range, setRange] = useState<{ start: string | null; end: string | null }>({ start: '2026-12-01', end: '2026-12-31' });
  const [vendor, setVendor] = useState('全部');
  const [sort, setSort] = useState<{ key: SortKey; dir: 'asc' | 'desc' }>({ key: 'date', dir: 'desc' });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [view, setView] = useState<VehicleTrip | null>(null);
  const [edit, setEdit] = useState<VehicleTrip | 'new' | null>(null);
  const [del, setDel] = useState<VehicleTrip | null>(null);
  const [bind, setBind] = useState(false);
  const [exp, setExp] = useState(false);

  const rows = useMemo(() => {
    const r = all.filter((t) => (isVendor ? t.vendor === myVendor : vendor === '全部' || t.vendor === vendor) && (!range.start || t.date >= range.start) && (!range.end || t.date <= range.end));
    const get = (t: VehicleTrip) => (sort.key === 'date' ? t.date : sort.key === 'vendor' ? t.vendor : landName(t.siteId));
    return [...r].sort((a, b) => (sort.dir === 'asc' ? 1 : -1) * (get(a).localeCompare(get(b), 'zh-Hant') || a.date.localeCompare(b.date)));
  }, [all, isVendor, myVendor, vendor, range, sort]);
  const paged = rows.slice((page - 1) * pageSize, page * pageSize);
  const title = (key: SortKey, text: string) => <FilterTitle title={text} sort={sort.key === key ? sort.dir : null} onSort={() => setSort((s) => ({ key, dir: s.key === key && s.dir === 'desc' ? 'asc' : 'desc' }))} />;

  const columns: TableColumn<VehicleTrip>[] = [
    { key: 'date', title: title('date', '日期'), width: 140, render: (t) => ymd(t.date) },
    { key: 'vendor', title: title('vendor', '廠商'), render: (t) => t.vendor },
    { key: 'land', title: title('land', '出勤土地'), render: (t) => landName(t.siteId) },
    { key: 'cars', title: '出勤車輛', width: 220, render: (t) => t.rows.map((r) => vehicleByPlate(r.plate)?.name ?? r.plate).join('、') },
    { key: 'km', title: '行駛里程', width: 110, align: 'right', render: (t) => `${fmt(tripTotal(t))} km` },
    {
      key: 'op',
      title: '動作',
      width: isVendor ? 116 : 72,
      sticky: 'right',
      render: (t) => (
        <span className="ow-table__actions">
          <IconButton icon="hugeicons:view" label="檢視" onClick={() => setView(t)} />
          {isVendor && <IconButton icon="hugeicons:pen-01" label="編輯" onClick={() => setEdit(t)} />}
          {isVendor && <IconButton icon="hugeicons:delete-02" label="刪除" tone="danger" onClick={() => setDel(t)} />}
        </span>
      ),
    },
  ];

  return (
    <>
      <div className="ld-toolbar">
        <DateRangePicker start={range.start} end={range.end} onChange={(v) => (setRange(v), setPage(1))} className="pt-range" />
        {!isVendor && <Select size="small" className="at-vendor-select" options={[{ value: '全部', label: '全部廠商' }, ...VENDORS.map((v) => ({ value: v, label: v }))]} value={vendor} onChange={(v) => (setVendor(v), setPage(1))} />}
        <span className="ld-spacer" />
        {!isVendor && (
          <Button variant="outlined" onClick={() => setBind(true)}>
            綁定車輛
          </Button>
        )}
        <Button variant="outlined" leftIcon="hugeicons:download-02" onClick={() => setExp(true)}>
          預覽匯出
        </Button>
        {isVendor && <Button onClick={() => setEdit('new')}>新增出勤車輛</Button>}
      </div>
      <Card className="pt-table-card">
        <Table columns={columns} data={paged} rowKey={(t) => t.id} empty={<span className="ld-muted">此期間沒有車輛出勤紀錄</span>} />
        <Pagination total={rows.length} page={page} pageSize={pageSize} jumper onChange={setPage} onPageSizeChange={(n) => (setPageSize(n), setPage(1))} />
      </Card>
      <TripView trip={view} onClose={() => setView(null)} />
      {isVendor && <TripDialog trip={edit} vendor={myVendor} onClose={() => setEdit(null)} />}
      {!isVendor && <BindDialog open={bind} onClose={() => setBind(false)} />}
      <VehicleExport open={exp} vendor={isVendor ? myVendor : null} onClose={() => setExp(false)} />
      <ConfirmDialog
        open={!!del}
        danger
        title="確定刪除這筆車輛出勤？"
        description={del ? `${ymd(del.date)}・${landName(del.siteId)}，共 ${del.rows.length} 台車，刪除後將無法復原。` : null}
        confirmText="刪除"
        onCancel={() => setDel(null)}
        onConfirm={() => {
          if (del) tripStore.remove(del.id);
          toast('刪除成功');
          setDel(null);
        }}
      />
    </>
  );
}

/* ---------- 檢視 ---------- */
function TripView({ trip, onClose }: { trip: VehicleTrip | null; onClose: () => void }) {
  return (
    <Dialog open={!!trip} title="出勤車輛" width={720} secondaryText={null} onClose={onClose}>
      {trip && (
        <>
          <div className="ld-grid ld-grid--3">
            <Data layout="column" label="廠商名稱" value={trip.vendor} />
            <Data layout="column" label="出勤日期" value={ymd(trip.date)} />
            <Data layout="column" label="出勤土地" value={landName(trip.siteId)} />
          </div>
          <hr className="at-hr" />
          <div className="at-head">
            <h3>出勤車輛</h3>
            <span className="at-head__extra">（{trip.rows.length} 台）</span>
          </div>
          <table className="ld-mini-table at-mini">
            <thead>
              <tr>
                <th>車輛</th>
                <th>車牌</th>
                <th className="r">起始里程</th>
                <th className="r">結束里程</th>
                <th className="r">行駛里程</th>
              </tr>
            </thead>
            <tbody>
              {trip.rows.map((r, i) => (
                <tr key={i}>
                  <td>{vehicleByPlate(r.plate)?.name ?? '—'}</td>
                  <td>{r.plate}</td>
                  <td className="r">{fmt(r.start ?? 0)} km</td>
                  <td className="r">{fmt(r.end ?? 0)} km</td>
                  <td className="r">{fmt(tripKm(r))} km</td>
                </tr>
              ))}
              <tr className="at-mini__total">
                <td colSpan={4}>合計</td>
                <td className="r">{fmt(tripTotal(trip))} km</td>
              </tr>
            </tbody>
          </table>
        </>
      )}
    </Dialog>
  );
}

/* ---------- 新增／編輯出勤車輛 ---------- */
function TripDialog({ trip, vendor, onClose }: { trip: VehicleTrip | 'new' | null; vendor: string; onClose: () => void }) {
  const toast = useToast();
  const isNew = trip === 'new';
  const [date, setDate] = useState(realToday());
  const [siteId, setSiteId] = useState('');
  const [rows, setRows] = useState<TripRow[]>([]);
  const [tried, setTried] = useState(false);
  const cars = vehiclesOf(vendor);
  useEffect(() => {
    if (!trip) return;
    setTried(false);
    if (trip === 'new') {
      setDate(realToday());
      setSiteId(vendorLands(vendor)[0] ?? '');
      setRows([{ plate: '', start: null, end: null }]);
    } else {
      setDate(trip.date);
      setSiteId(trip.siteId);
      setRows(structuredClone(trip.rows));
    }
  }, [trip, vendor]);
  const editingId = trip && trip !== 'new' ? trip.id : undefined;
  const setRow = (i: number, p: Partial<TripRow>) => setRows(rows.map((r, j) => (j === i ? { ...r, ...p } : r)));
  const tooFar = (r: TripRow) => r.start != null && r.end != null && r.end - r.start > 1000;
  const rowBad = (r: TripRow) => !r.plate || r.start == null || r.end == null || r.end < r.start || tooFar(r);
  const filled = rows.filter((r) => r.plate || r.start != null || r.end != null);
  const bad = !date || !siteId || !filled.length || filled.some(rowBad);
  return (
    <Dialog
      open={!!trip}
      title={isNew ? '新增出勤車輛' : '編輯出勤車輛'}
      width={720}
      primaryText={isNew ? '新增' : '儲存'}
      onPrimary={() => {
        setTried(true);
        if (bad) return;
        tripStore.upsert({ id: editingId ?? newTripId(date), date, vendor, siteId, rows: filled });
        toast(isNew ? '出勤車輛新增成功' : '儲存變更');
        onClose();
      }}
      onClose={onClose}
    >
      <div className="ld-grid ld-grid--3 at-trip-head">
        <Data layout="column" label="廠商名稱" value={vendor} />
        <DatePicker label="出勤日期" required value={date} error={tried && !date ? '請選擇日期' : undefined} onChange={setDate} />
        <Select label="出勤土地" required options={vendorLands(vendor).map((id) => ({ value: id, label: landName(id) }))} value={siteId || null} error={tried && !siteId ? '請選擇土地' : undefined} onChange={setSiteId} />
      </div>
      <hr className="at-hr" />
      <div className="at-head">
        <h3>出勤車輛</h3>
      </div>
      <div className="at-rows at-rows--trip">
        <div className="at-row at-row--head">
          <span>車輛</span>
          <span>起始里程</span>
          <span>結束里程</span>
          <span />
        </div>
        {rows.map((r, i) => (
          <div key={i} className="at-row">
            <CellSelect
              value={r.plate}
              placeholder="請選擇車輛"
              options={cars.map((v) => ({ value: v.plate, label: vehicleLabel(v.plate) }))}
              disabledValues={rows.map((x) => x.plate)}
              error={tried && !r.plate && (filled.includes(r) || !filled.length)}
              onChange={(plate) => setRow(i, { plate, start: r.start ?? lastOdometer(plate, date, editingId) })}
            />
            <NumCell value={r.start} unit="km" error={tried && filled.includes(r) && r.start == null} onChange={(start) => setRow(i, { start })} />
            <NumCell value={r.end} unit="km" error={tried && filled.includes(r) && (r.end == null || (r.start != null && r.end < r.start) || tooFar(r))} onChange={(end) => setRow(i, { end })} />
            <IconButton icon="custom:trash-2" label="刪除" onClick={() => setRows(rows.filter((_, j) => j !== i))} />
          </div>
        ))}
      </div>
      <Button variant="text" size="small" leftIcon="mingcute:add-line" className="ld-add" disabled={rows.length >= cars.length} onClick={() => setRows([...rows, { plate: '', start: null, end: null }])}>
        新增
      </Button>
      <p className="at-hint">選擇車輛後會帶入上次的結束里程；結束里程不可小於起始里程。</p>
      {tried && rows.some((r) => r.start != null && r.end != null && r.end < r.start) && <span className="pt-err">結束里程不可小於起始里程</span>}
      {tried && rows.some(tooFar) && <span className="pt-err">單日行駛超過 1,000 km，請確認里程是否輸入錯誤</span>}
    </Dialog>
  );
}

/* ---------- 綁定車輛（管理員） ---------- */
function BindDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const toast = useToast();
  const [vendor, setVendor] = useState(VENDORS[0]);
  const [rows, setRows] = useState<Vehicle[]>([]);
  const [tried, setTried] = useState(false);
  useEffect(() => {
    if (open) {
      setRows(structuredClone(vehiclesOf(vendor)));
      setTried(false);
    }
  }, [open, vendor]);
  const plateOk = (p: string) => /^[A-Z0-9]{2,4}-[A-Z0-9]{3,4}$/.test(p);
  const dup = (p: string) => rows.filter((r) => r.plate === p).length > 1 || vehicleStore.get().some((v) => v.vendor !== vendor && v.plate === p);
  const bad = rows.some((r) => !r.name || !plateOk(r.plate) || dup(r.plate));
  return (
    <Dialog
      open={open}
      title="綁定車輛"
      width={640}
      primaryText="儲存"
      onPrimary={() => {
        setTried(true);
        if (bad) return;
        vehicleStore.set(vendor, rows);
        toast('儲存變更');
        onClose();
      }}
      onClose={onClose}
    >
      <Select label="廠商" required options={VENDORS.map((v) => ({ value: v, label: v }))} value={vendor} onChange={setVendor} />
      <hr className="at-hr" />
      <div className="at-head">
        <h3>綁定車輛</h3>
        <span className="at-head__extra">廠商新增出勤車輛時，只能選擇這裡綁定的車輛</span>
      </div>
      <div className="at-rows at-rows--bind">
        <div className="at-row at-row--head">
          <span>車輛</span>
          <span>車牌</span>
          <span />
        </div>
        {rows.map((r, i) => (
          <div key={i} className="at-row">
            <CellSelect value={r.name} placeholder="請選擇車輛" options={VEHICLE_TYPES} error={tried && !r.name} onChange={(name) => setRows(rows.map((x, j) => (j === i ? { ...x, name } : x)))} />
            <Input
              placeholder="請輸入車牌，例：ABC-1234"
              value={r.plate}
              error={tried && (!plateOk(r.plate) || dup(r.plate)) ? (dup(r.plate) ? '車牌重複' : '格式：ABC-1234') : undefined}
              onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, plate: e.target.value.toUpperCase() } : x)))}
            />
            <IconButton icon="custom:trash-2" label="刪除" onClick={() => setRows(rows.filter((_, j) => j !== i))} />
          </div>
        ))}
        {!rows.length && <span className="ld-muted at-rows__empty">尚未綁定車輛</span>}
      </div>
      <Button variant="text" size="small" leftIcon="mingcute:add-line" className="ld-add" onClick={() => setRows([...rows, { name: '', plate: '', vendor }])}>
        新增
      </Button>
    </Dialog>
  );
}

/* ---------- 預覽匯出 ---------- */
const REPORTS: VehicleReport[] = ['車輛出勤明細表', '車輛出勤統計表', '車輛里程年報表'];
const RANGE: Record<VehicleReport, { start: string; end: string }> = {
  車輛出勤明細表: { start: '2026-12-20', end: '2026-12-22' },
  車輛出勤統計表: { start: '2026-12-01', end: '2026-12-31' },
  車輛里程年報表: { start: '2026-01-01', end: '2026-12-31' },
};
function VehicleExport({ open, vendor, onClose }: { open: boolean; vendor: string | null; onClose: () => void }) {
  const admin = vendor == null;
  const [type, setType] = useState<VehicleReport>(admin ? '車輛出勤統計表' : '車輛出勤明細表');
  const [v, setV] = useState(admin ? '全部' : vendor);
  const [plate, setPlate] = useState('全部');
  const [range, setRange] = useState<{ start: string | null; end: string | null }>(RANGE[type]);
  const scopeVendor = admin ? v : vendor;
  const cars = scopeVendor === '全部' ? VENDORS.flatMap(vehiclesOf) : vehiclesOf(scopeVendor);
  const sheet = useMemo(() => (open && range.start && range.end ? vehicleSheet({ type, vendor: scopeVendor, plate, start: range.start, end: range.end }) : null), [open, type, scopeVendor, plate, range]);
  return (
    <AttExportDialog
      open={open}
      onClose={onClose}
      sheet={sheet}
      filters={
        <>
          <Select
            label="報表類型"
            required
            options={REPORTS.map((r) => ({ value: r, label: r }))}
            value={type}
            onChange={(t) => {
              setType(t);
              setRange(RANGE[t]);
            }}
          />
          {admin && (
            <Select
              label="廠商"
              required
              options={[{ value: '全部', label: '全部' }, ...VENDORS.map((x) => ({ value: x, label: x }))]}
              value={v}
              onChange={(x) => {
                setV(x);
                setPlate('全部');
              }}
            />
          )}
          <Select label="車輛" required options={[{ value: '全部', label: '全部車輛' }, ...cars.map((c) => ({ value: c.plate, label: vehicleLabel(c.plate) }))]} value={plate} onChange={setPlate} />
          <DateRangePicker label={type === '車輛里程年報表' ? '日期（以起始年度計算）' : '日期'} required size="large" start={range.start} end={range.end} onChange={setRange} />
        </>
      }
    />
  );
}
