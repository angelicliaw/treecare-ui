import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, Card, ConfirmDialog, DateRangePicker, FilterTitle, IconButton, Menu, MenuItem, Pagination, Table, Tag, useToast, type TableColumn } from '../../components';
import { useAuth } from '../../app/auth';
import { ymd } from './data';
import { IMPROVE_COLOR, REPORT_COLOR, TYPE_LABEL, reportStore, useReports, type InspType, type Report } from './inspection';
import { LandPanel, getCurrentLand } from './LandPanel';
import { InspReportDialog } from './InspReport';

/** 植栽履歷｜巡檢報告列表（廠商：新增、繼續填寫、修正、改善回報；管理員：檢視） */
export function InspectionTab() {
  const navigate = useNavigate();
  const toast = useToast();
  const { user } = useAuth();
  const isVendor = user?.roleKey === 'vendor';
  const reports = useReports();
  const [land, setLand] = useState(getCurrentLand);
  const [range, setRange] = useState<{ start: string | null; end: string | null }>({ start: '2026-05-01', end: '2026-12-31' });
  const [type, setType] = useState<string | null>(null);
  const [sort, setSort] = useState<{ key: 'id' | 'date'; dir: 'asc' | 'desc' }>({ key: 'date', dir: 'desc' });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [menu, setMenu] = useState(false);
  const [del, setDel] = useState<Report | null>(null);
  const [report, setReport] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!menu) return;
    const close = (e: MouseEvent) => !menuRef.current?.contains(e.target as Node) && setMenu(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [menu]);

  const rows = useMemo(() => {
    const r = reports.filter(
      (x) => x.siteId === land && (!type || TYPE_LABEL[x.type] === type) && (!range.start || x.date >= range.start) && (!range.end || x.date <= range.end),
    );
    return [...r].sort((a, b) => (sort.dir === 'asc' ? 1 : -1) * (a[sort.key].localeCompare(b[sort.key]) || a.id.localeCompare(b.id)));
  }, [reports, land, type, range, sort]);
  const paged = rows.slice((page - 1) * pageSize, page * pageSize);
  const cycle = (key: 'id' | 'date') => setSort((s) => (s.key !== key ? { key, dir: 'desc' } : { key, dir: s.dir === 'asc' ? 'desc' : 'asc' }));
  const go = (r: Report, path = '') => navigate(`/plant/inspection/${r.id}${path}`);

  const action = (r: Report) => {
    if (r.status === '草稿') return { label: '繼續填寫', path: '/edit' };
    if (r.status === '退回') return { label: '修正', path: '/fix' };
    if (r.improve?.status === '待改善') return { label: '改善', path: '/improve' };
    return null;
  };

  const columns: TableColumn<Report>[] = [
    { key: 'id', title: <FilterTitle title="巡檢編號" sort={sort.key === 'id' ? sort.dir : null} onSort={() => cycle('id')} />, width: 208 },
    { key: 'date', title: <FilterTitle title="日期" sort={sort.key === 'date' ? sort.dir : null} onSort={() => cycle('date')} />, width: 104, render: (r) => ymd(r.date) },
    {
      key: 'type',
      title: <FilterTitle title="巡檢類型" options={Object.values(TYPE_LABEL)} value={type} onChange={(v) => (setType(v), setPage(1))} />,
      width: 104,
      render: (r) => TYPE_LABEL[r.type],
    },
    { key: 'vendor', title: '廠商', width: 156 },
    { key: 'status', title: '報告狀態', width: 92, render: (r) => <Tag color={REPORT_COLOR[r.status]}>{r.status}</Tag> },
    {
      key: 'improve',
      title: '改善狀態',
      width: 112,
      render: (r) =>
        r.improve ? <Tag color={IMPROVE_COLOR[r.improve.status]}>{r.improve.status === '無需改善' ? '無需改善' : `${r.improve.status} ${r.improve.items.length}`}</Tag> : <span className="ld-muted">—</span>,
    },
    ...(isVendor
      ? [
          {
            key: 'act',
            title: '處理',
            width: 100,
            render: (r: Report) => {
              const a = action(r);
              return a ? (
                <Button size="small" variant="outlined" block onClick={() => go(r, a.path)}>
                  {a.label}
                </Button>
              ) : null;
            },
          },
        ]
      : []),
    {
      key: 'op',
      title: '操作',
      width: isVendor ? 108 : 72,
      sticky: 'right',
      render: (r) => (
        <span className="ow-table__actions">
          <IconButton icon="hugeicons:view" label="檢視" onClick={() => go(r)} />
          {isVendor && (
            <IconButton
              icon="hugeicons:pen-01"
              label={r.status === '草稿' ? '編輯' : '已送出的報告無法編輯'}
              title={r.status === '草稿' ? '編輯' : r.status === '退回' ? '請點「修正」' : '已送出的報告無法編輯'}
              disabled={r.status === '已送出'}
              onClick={() => go(r, r.status === '退回' ? '/fix' : '/edit')}
            />
          )}
          {isVendor && (
            <IconButton icon="hugeicons:delete-02" label="刪除" title={r.status === '草稿' ? '刪除' : '只能刪除草稿'} tone="danger" disabled={r.status !== '草稿'} onClick={() => setDel(r)} />
          )}
        </span>
      ),
    },
  ];

  const create = (t: InspType) => {
    setMenu(false);
    navigate(`/plant/inspection/new/${t}?land=${land}`);
  };

  return (
    <div className="pt-layout">
      <LandPanel
        value={land}
        onChange={(id) => {
          setLand(id);
          setPage(1);
        }}
        count={(id) => reports.filter((r) => r.siteId === id).length}
      />
      <div className="pt-main">
        <div className="ld-toolbar">
          <DateRangePicker start={range.start} end={range.end} onChange={(v) => (setRange(v), setPage(1))} className="pt-range" />
          <span className="ld-spacer" />
          <Button variant="outlined" leftIcon="hugeicons:download-02" onClick={() => setReport(true)}>
            預覽匯出
          </Button>
          {isVendor && (
            <div className="pt-dropdown" ref={menuRef}>
              <Button rightIcon="keyboard_arrow_down" onClick={() => setMenu((v) => !v)}>
                新增巡檢
              </Button>
              {menu && (
                <Menu className="pt-dropdown__menu">
                  <MenuItem onClick={() => create('daily')}>日常巡檢</MenuItem>
                  <MenuItem onClick={() => create('typhoon')}>防颱巡檢</MenuItem>
                  <MenuItem onClick={() => create('disaster')}>災損調查</MenuItem>
                </Menu>
              )}
            </div>
          )}
        </div>
        <Card className="pt-table-card">
          <Table columns={columns} data={paged} rowKey={(r) => r.id} empty={<span className="ld-muted">此期間沒有巡檢報告</span>} />
          <Pagination total={rows.length} page={page} pageSize={pageSize} jumper onChange={setPage} onPageSizeChange={(n) => (setPageSize(n), setPage(1))} />
        </Card>
      </div>
      <InspReportDialog open={report} siteId={land} onClose={() => setReport(false)} />
      <ConfirmDialog
        open={!!del}
        danger
        title="確定刪除此草稿？"
        description={del ? `刪除後將無法復原，請確認是否刪除「${del.id}」。` : null}
        confirmText="刪除"
        onCancel={() => setDel(null)}
        onConfirm={() => {
          if (del) reportStore.remove(del.id);
          toast('刪除成功');
          setDel(null);
        }}
      />
    </div>
  );
}
