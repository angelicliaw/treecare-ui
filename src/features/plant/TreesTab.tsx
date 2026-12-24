import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, Card, ConfirmDialog, FilterTitle, IconButton, Menu, MenuItem, Pagination, Table, useToast, type TableColumn } from '../../components';
import { downloadCsv } from '../land/data';
import { landName, treeStore, useTrees, ymd, type PlantTree } from './data';
import { useSurveys } from './growth';
import { LandPanel, getCurrentLand } from './LandPanel';
import { AutoNumberDialog, ImportTreesDialog, LocationDialog, TreeFormDialog } from './dialogs';


/** 植栽履歷｜樹木資訊：左側土地清單＋右側樹木表格 */
export function TreesTab() {
  const navigate = useNavigate();
  const toast = useToast();
  const trees = useTrees();
  const surveys = useSurveys();
  const [land, setLandState] = useState(getCurrentLand);
  const setLand = (id: string) => {
    setLandState(id);
    setSpecies(null);
    setPage(1);
  };
  const [species, setSpecies] = useState<string | null>(null);
  const latest = useMemo(() => {
    const m: Record<string, string> = {};
    surveys.forEach((s) => s.status === '完成' && (!m[s.siteId] || s.date > m[s.siteId]) && (m[s.siteId] = s.date));
    return m;
  }, [surveys]);
  const [idSearch, setIdSearch] = useState('');
  const [sort, setSort] = useState<{ key: 'id' | 'plantedDate'; dir: 'asc' | 'desc' } | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [menu, setMenu] = useState(false);
  const [form, setForm] = useState<{ open: boolean; tree: PlantTree | null }>({ open: false, tree: null });
  const [auto, setAuto] = useState(false);
  const [imp, setImp] = useState(false);
  const [loc, setLoc] = useState<PlantTree | null>(null);
  const [del, setDel] = useState<PlantTree | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menu) return;
    const close = (e: MouseEvent) => !menuRef.current?.contains(e.target as Node) && setMenu(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [menu]);

  const rows = useMemo(() => {
    let r = trees.filter((t) => t.siteId === land && (!species || t.species === species) && t.id.toLowerCase().includes(idSearch.trim().toLowerCase()));
    if (sort) r = [...r].sort((a, b) => (sort.dir === 'asc' ? 1 : -1) * a[sort.key].localeCompare(b[sort.key]));
    return r;
  }, [trees, land, species, idSearch, sort]);
  // 樹種選項：只列出這塊土地有的樹種，依株數多到少排序
  const speciesOptions = useMemo(() => {
    const m = new Map<string, number>();
    trees.forEach((t) => t.siteId === land && m.set(t.species, (m.get(t.species) ?? 0) + 1));
    return [...m.entries()].sort((a, b) => b[1] - a[1]).map(([k]) => k);
  }, [trees, land]);
  const paged = rows.slice((page - 1) * pageSize, page * pageSize);
  const cycle = (key: 'id' | 'plantedDate') => setSort((s) => (s?.key !== key ? { key, dir: 'asc' } : s.dir === 'asc' ? { key, dir: 'desc' } : null));

  const columns: TableColumn<PlantTree>[] = [
    {
      key: 'id',
      title: <FilterTitle title="樹木編號" search={idSearch} onSearch={(v) => (setIdSearch(v), setPage(1))} sort={sort?.key === 'id' ? sort.dir : null} onSort={() => cycle('id')} />,
      width: 168,
    },
    { key: 'zone', title: '分區', width: 72 },
    { key: 'category', title: '植栽類別', width: 96 },
    {
      key: 'species',
      title: <FilterTitle title="樹種" options={speciesOptions} value={species} onChange={(v) => (setSpecies(v), setPage(1))} />,
      width: 120,
    },
    { key: 'source', title: '苗源', width: 176, render: (t) => <span className="pt-source">{t.source.replace('｜', ' ｜ ')}</span> },
    { key: 'land', title: '所屬土地', width: 112, render: (t) => landName(t.siteId) },
    {
      key: 'plantedDate',
      title: <FilterTitle title="種植日期" sort={sort?.key === 'plantedDate' ? sort.dir : null} onSort={() => cycle('plantedDate')} />,
      width: 120,
      render: (t) => ymd(t.plantedDate),
    },
    { key: 'latestGrowth', title: '最新生長勢調查', width: 140, render: (t) => ymd(latest[t.siteId]) },
    {
      key: 'op',
      title: '操作',
      width: 140,
      sticky: 'right',
      render: (t) => (
        <span className="ow-table__actions">
          <IconButton icon="hugeicons:view" label="檢視" onClick={() => navigate(`/plant/trees/${t.id}`)} />
          <IconButton icon="hugeicons:location-06" label="編輯位置" onClick={() => setLoc(t)} />
          <IconButton icon="hugeicons:pen-01" label="編輯" onClick={() => setForm({ open: true, tree: t })} />
          <IconButton icon="hugeicons:delete-02" label="刪除" tone="danger" onClick={() => setDel(t)} />
        </span>
      ),
    },
  ];

  const exportCsv = () => {
    const name = `樹木資訊_${landName(land)}.csv`;
    downloadCsv(
      name,
      ['樹木編號', '分區', '植栽類別', '樹種', '苗源', '所屬土地', '種植日期', '最新生長勢調查', '經度', '緯度'],
      rows.map((t) => [t.id, t.zone, t.category, t.species, t.source, landName(t.siteId), ymd(t.plantedDate), ymd(latest[t.siteId]), t.lng, t.lat]),
    );
    toast(`已匯出 ${name}`);
  };

  return (
    <div className="pt-layout">
      <LandPanel value={land} onChange={setLand} count={(id) => trees.filter((t) => t.siteId === id).length} />

      <div className="pt-main">
        <div className="ld-toolbar">
          <span className="ld-spacer" />
          <Button variant="outlined" leftIcon="hugeicons:download-02" onClick={exportCsv}>
            匯出
          </Button>
          <Button variant="tonal" leftIcon="hugeicons:cloud-upload" onClick={() => setImp(true)}>
            匯入樹木點位
          </Button>
          <div className="pt-dropdown" ref={menuRef}>
            <Button rightIcon="keyboard_arrow_down" onClick={() => setMenu((v) => !v)}>
              新增樹木編號
            </Button>
            {menu && (
              <Menu className="pt-dropdown__menu">
                <MenuItem
                  onClick={() => {
                    setMenu(false);
                    setForm({ open: true, tree: null });
                  }}
                >
                  手動新增
                </MenuItem>
                <MenuItem
                  onClick={() => {
                    setMenu(false);
                    setAuto(true);
                  }}
                >
                  自動編號
                </MenuItem>
              </Menu>
            )}
          </div>
        </div>
        <Card className="pt-table-card">
          <Table columns={columns} data={paged} rowKey={(t) => t.id} empty={idSearch || species ? <span className="ld-muted">查無符合條件的樹木</span> : undefined} />
          <Pagination
            total={rows.length}
            page={page}
            pageSize={pageSize}
            jumper
            onChange={setPage}
            onPageSizeChange={(n) => {
              setPageSize(n);
              setPage(1);
            }}
          />
        </Card>
      </div>

      <TreeFormDialog open={form.open} tree={form.tree} siteId={land} onClose={() => setForm({ open: false, tree: null })} />
      <AutoNumberDialog open={auto} siteId={land} onClose={() => setAuto(false)} />
      <ImportTreesDialog open={imp} siteId={land} onClose={() => setImp(false)} />
      <LocationDialog tree={loc} onClose={() => setLoc(null)} />
      <ConfirmDialog
        open={!!del}
        danger
        title="確定刪除此樹木？"
        description={del ? `刪除後將無法復原，請確認是否刪除「${del.id}」。` : null}
        confirmText="刪除"
        onCancel={() => setDel(null)}
        onConfirm={() => {
          if (del) treeStore.remove(del.id);
          toast('刪除成功');
          setDel(null);
        }}
      />
    </div>
  );
}
