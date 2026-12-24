import { useMemo, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import {
  Button,
  Card,
  ConfirmDialog,
  FilterTitle,
  IconButton,
  PageTitle,
  Pagination,
  Segmented,
  Table,
  Tabs,
  Tag,
  useToast,
  type TableColumn,
} from '../../components';
import { useAuth } from '../../app/auth';
import { EXEC_COLOR, EXEC_STATUSES, PLANT_CATS, downloadCsv, fmt, landStore, pct, useLands, ymd, type Land, type PlantCat } from './data';
import { FlowDialog, ImportDialog, LandDetailDialog, LandFormDialog, PlantingDialog } from './dialogs';
import './LandPage.css';

const TABS = [
  { key: 'list', label: '土地總覽' },
  { key: 'planting', label: '土地種植進度' },
  { key: 'execution', label: '土地執行狀況' },
] as const;
type TabKey = (typeof TABS)[number]['key'];

const TYPE_CHIPS = ['全部', '海岸林', '都市林', '山坡林地', '埤塘圳溝', '其他'];
const PLANT_CHIPS = ['全部', ...PLANT_CATS];
const EXEC_CHIPS = ['全部', ...EXEC_STATUSES];

/** 土地總覽｜三個分頁：土地總覽、土地種植進度、土地執行狀況 */
export function LandPage() {
  const { tab: tabParam } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const toast = useToast();
  const lands = useLands();
  const isAdmin = user?.roleKey === 'admin';

  const tab = (TABS.find((t) => t.key === tabParam)?.key ?? 'list') as TabKey;

  // 篩選
  const [chip, setChip] = useState<Record<TabKey, string>>({ list: '全部', planting: '全部', execution: '全部' });
  const [city, setCity] = useState<string | null>(null);
  const [district, setDistrict] = useState<string | null>(null);
  const [name, setName] = useState<string | null>(null);
  const [idSearch, setIdSearch] = useState('');
  const [sort, setSort] = useState<'asc' | 'desc' | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // 彈窗
  const [form, setForm] = useState<{ open: boolean; land: Land | null }>({ open: false, land: null });
  const [plantForm, setPlantForm] = useState<{ open: boolean; land: Land | null }>({ open: false, land: null });
  const [importOpen, setImportOpen] = useState(false);
  const [detail, setDetail] = useState<Land | null>(null);
  const [flow, setFlow] = useState<Land | null>(null);
  const [del, setDel] = useState<Land | null>(null);

  const rows = useMemo(() => {
    let r = lands.filter(
      (l) =>
        (!city || l.city === city) &&
        (!district || l.district === district) &&
        (!name || l.name === name) &&
        (!idSearch || l.id.toLowerCase().includes(idSearch.toLowerCase())),
    );
    const c = chip[tab];
    if (c !== '全部') {
      if (tab === 'list') r = r.filter((l) => l.mainType === c || l.subType === c);
      if (tab === 'execution') r = r.filter((l) => l.status === c);
    }
    if (sort) r = [...r].sort((a, b) => (sort === 'asc' ? 1 : -1) * a.id.localeCompare(b.id));
    return r;
  }, [lands, city, district, name, idSearch, chip, tab, sort]);

  if (tabParam && tabParam !== tab) return <Navigate to={`/land/${tab}`} replace />;

  const paged = rows.slice((page - 1) * pageSize, page * pageSize);
  const uniq = (k: keyof Land) => [...new Set(lands.map((l) => String(l[k])))];

  /* 共用欄位 */
  const base: TableColumn<Land>[] = [
    { key: 'city', title: <FilterTitle title="縣市" options={uniq('city')} value={city} onChange={setCity} />, width: 96 },
    { key: 'district', title: <FilterTitle title="行政區" options={uniq('district')} value={district} onChange={setDistrict} />, width: 104 },
    {
      key: 'id',
      title: <FilterTitle title="土地編號" search={idSearch} onSearch={setIdSearch} sort={sort} onSort={() => setSort((s) => (s === 'asc' ? 'desc' : s === 'desc' ? null : 'asc'))} />,
      width: 128,
    },
    { key: 'name', title: <FilterTitle title="土地名稱" options={uniq('name')} value={name} onChange={setName} />, width: 168 },
  ];
  const ops = (onEdit: (l: Land) => void, detailOf: (l: Land) => void): TableColumn<Land> => ({
    key: 'op',
    title: '操作',
    width: 120,
    sticky: 'right',
    render: (l) => (
      <span className="ow-table__actions">
        <IconButton icon="hugeicons:view" label="檢視" onClick={() => detailOf(l)} />
        {isAdmin && <IconButton icon="hugeicons:pen-01" label="編輯" onClick={() => onEdit(l)} />}
        {isAdmin && <IconButton icon="hugeicons:delete-02" label="刪除" tone="danger" onClick={() => setDel(l)} />}
      </span>
    ),
  });

  /* 各分頁欄位 */
  const listCols: TableColumn<Land>[] = [
    ...base,
    { key: 'mainType', title: '主類型', width: 104 },
    { key: 'subType', title: '次類型', width: 104 },
    { key: 'plannedArea', title: '預估面積（m²）', width: 140, render: (l) => fmt(l.plannedArea) },
    { key: 'plantedArea', title: '已種植面積（m²）', width: 140, render: (l) => fmt(l.plantedArea) },
    ops((l) => setForm({ open: true, land: l }), setDetail),
  ];

  const plantCats: PlantCat[] = chip.planting === '全部' ? [...PLANT_CATS] : [chip.planting as PlantCat];
  const plantingCols: TableColumn<Land>[] = [
    ...base.map((c) => ({ ...c, sticky: 'left' as const })),
    ...plantCats.flatMap((c) => [
      { key: `${c}-p`, title: `預估${c}種植量（棵）`, width: 168, render: (l: Land) => fmt(l.planting[c].planned) },
      { key: `${c}-d`, title: `已完成${c}種植量（棵）`, width: 180, render: (l: Land) => fmt(l.planting[c].done) },
      { key: `${c}-r`, title: `${c}完成率`, width: 104, render: (l: Land) => pct(l.planting[c].done, l.planting[c].planned) },
    ]),
    ops((l) => setPlantForm({ open: true, land: l }), setDetail),
  ];

  const execCols: TableColumn<Land>[] = [
    ...base,
    { key: 'status', title: '執行狀況', width: 104, render: (l) => <Tag color={EXEC_COLOR[l.status]}>{l.status}</Tag> },
    {
      key: 'flow',
      title: '流程規劃',
      width: 104,
      render: (l) => (
        <Button size="small" variant="outlined" onClick={() => setFlow(l)}>
          流程規劃
        </Button>
      ),
    },
    { key: 'ps', title: '預計執行期程起日', width: 144, render: (l) => ymd(l.planned.start) },
    { key: 'pe', title: '預計執行期程迄日', width: 144, render: (l) => ymd(l.planned.end) },
    { key: 'as', title: '實際執行期程起日', width: 144, render: (l) => ymd(l.actual[0]?.start) },
    { key: 'ae', title: '實際執行期程迄日', width: 144, render: (l) => (l.actual.length && l.actual.every((a) => a.end) ? ymd(l.actual[l.actual.length - 1].end) : '—') },
    ops((l) => setFlow(l), setDetail),
  ];

  const columns = tab === 'list' ? listCols : tab === 'planting' ? plantingCols : execCols;
  const chips = tab === 'list' ? TYPE_CHIPS : tab === 'planting' ? PLANT_CHIPS : EXEC_CHIPS;

  const exportCsv = () => {
    const label = TABS.find((t) => t.key === tab)!.label;
    const head = ['縣市', '行政區', '土地編號', '土地名稱'];
    const baseRow = (l: Land) => [l.city, l.district, l.id, l.name];
    if (tab === 'list') downloadCsv(`${label}.csv`, [...head, '主類型', '次類型', '預估面積（m²）', '已種植面積（m²）'], rows.map((l) => [...baseRow(l), l.mainType, l.subType, l.plannedArea, l.plantedArea]));
    if (tab === 'planting')
      downloadCsv(
        `${label}.csv`,
        [...head, ...plantCats.flatMap((c) => [`預估${c}種植量`, `已完成${c}種植量`, `${c}完成率`])],
        rows.map((l) => [...baseRow(l), ...plantCats.flatMap((c) => [l.planting[c].planned, l.planting[c].done, pct(l.planting[c].done, l.planting[c].planned)])]),
      );
    if (tab === 'execution')
      downloadCsv(
        `${label}.csv`,
        [...head, '執行狀況', '預計起日', '預計迄日', '實際起日', '實際迄日'],
        rows.map((l) => [...baseRow(l), l.status, ymd(l.planned.start), ymd(l.planned.end), ymd(l.actual[0]?.start), ymd(l.actual[l.actual.length - 1]?.end)]),
      );
    toast(`已匯出 ${label}.csv`);
  };

  return (
    <>
      <PageTitle title="土地總覽" />
      <Tabs
        items={TABS.map((t) => ({ key: t.key, label: t.label }))}
        value={tab}
        onChange={(k) => {
          setPage(1);
          navigate(`/land/${k}`);
        }}
      />
      <Card className="ld-card">
        <div className="ld-toolbar">
          <Segmented
            items={chips.map((c) => ({ key: c, label: c }))}
            value={chip[tab]}
            onChange={(c) => {
              setChip((x) => ({ ...x, [tab]: c }));
              setPage(1);
            }}
          />
          <span className="ld-spacer" />
          <Button size="medium" variant="outlined" leftIcon="hugeicons:download-02" onClick={exportCsv}>
            匯出
          </Button>
          {isAdmin && tab !== 'execution' && (
            <Button variant="tonal" leftIcon="hugeicons:cloud-upload" onClick={() => setImportOpen(true)}>
              匯入
            </Button>
          )}
          {isAdmin && tab === 'list' && (
            <Button leftIcon="mingcute:add-line" onClick={() => setForm({ open: true, land: null })}>
              新增土地
            </Button>
          )}
          {isAdmin && tab === 'planting' && (
            <Button leftIcon="mingcute:add-line" onClick={() => setPlantForm({ open: true, land: null })}>
              新增土地種植量
            </Button>
          )}
        </div>
        <Table columns={columns} data={paged} rowKey={(l) => l.id} />
        <Pagination
          total={rows.length}
          page={page}
          pageSize={pageSize}
          onChange={setPage}
          onPageSizeChange={(n) => {
            setPageSize(n);
            setPage(1);
          }}
        />
      </Card>

      <LandFormDialog open={form.open} land={form.land} onClose={() => setForm({ open: false, land: null })} />
      <PlantingDialog open={plantForm.open} land={plantForm.land} onClose={() => setPlantForm({ open: false, land: null })} />
      <ImportDialog open={importOpen} title={tab === 'planting' ? '匯入土地種植量' : '匯入土地資料'} onClose={() => setImportOpen(false)} />
      <LandDetailDialog land={detail} variant={tab === 'list' ? 'all' : tab} onClose={() => setDetail(null)} />
      <FlowDialog land={flow} vendorMode={!isAdmin} onClose={() => setFlow(null)} />
      <ConfirmDialog
        open={!!del}
        danger
        title="確定刪除此土地？"
        description={del ? `刪除後將無法復原，請確認是否刪除「${del.name}（${del.id}）」。` : null}
        confirmText="刪除"
        onCancel={() => setDel(null)}
        onConfirm={() => {
          if (del) landStore.remove(del.id);
          setDel(null);
          toast('已刪除');
        }}
      />
    </>
  );
}
