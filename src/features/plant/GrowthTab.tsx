import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, Card, ConfirmDialog, DateRangePicker, FilterTitle, IconButton, Pagination, Table, Tag, useToast, type TableColumn } from '../../components';
import { useAuth } from '../../app/auth';
import { ymd } from './data';
import { SURVEY_COLOR, surveyStore, useSurveys, type Survey } from './growth';
import { LandPanel, getCurrentLand } from './LandPanel';
import { GrowthReportDialog } from './GrowthReport';

/** 植栽履歷｜生長勢調查紀錄（廠商：新增／繼續填寫／修正；管理員：檢視） */
export function GrowthTab() {
  const navigate = useNavigate();
  const toast = useToast();
  const { user } = useAuth();
  const isVendor = user?.roleKey === 'vendor';
  const surveys = useSurveys();
  const [land, setLand] = useState(getCurrentLand);
  const [range, setRange] = useState<{ start: string | null; end: string | null }>({ start: '2026-05-01', end: '2026-12-31' });
  const [sort, setSort] = useState<{ key: 'id' | 'date'; dir: 'asc' | 'desc' }>({ key: 'date', dir: 'desc' });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [del, setDel] = useState<Survey | null>(null);
  const [report, setReport] = useState(false);

  const rows = useMemo(() => {
    const r = surveys.filter(
      (s) => s.siteId === land && (isVendor || s.status !== '草稿') && (!range.start || s.date >= range.start) && (!range.end || s.date <= range.end),
    );
    return [...r].sort((a, b) => (sort.dir === 'asc' ? 1 : -1) * a[sort.key].localeCompare(b[sort.key]));
  }, [surveys, land, isVendor, range, sort]);
  const paged = rows.slice((page - 1) * pageSize, page * pageSize);
  const cycle = (key: 'id' | 'date') => setSort((s) => (s.key !== key ? { key, dir: 'desc' } : { key, dir: s.dir === 'asc' ? 'desc' : 'asc' }));
  const count = (id: string) => surveys.filter((s) => s.siteId === id && (isVendor || s.status !== '草稿')).length;

  const columns: TableColumn<Survey>[] = [
    { key: 'id', title: <FilterTitle title="調查編號" sort={sort.key === 'id' ? sort.dir : null} onSort={() => cycle('id')} />, width: 220 },
    { key: 'date', title: <FilterTitle title="調查日期" sort={sort.key === 'date' ? sort.dir : null} onSort={() => cycle('date')} />, width: 124, render: (s) => ymd(s.date) },
    { key: 'vendor', title: '廠商名稱', width: 192 },
    { key: 'surveyors', title: '調查人員', width: 144 },
    {
      key: 'status',
      title: '狀態',
      width: 96,
      // 管理員：只標示退回，其餘不顯示（對應 Figma）
      render: (s) => (isVendor || s.status === '退回' ? <Tag color={SURVEY_COLOR[s.status]}>{s.status}</Tag> : null),
    },
    ...(isVendor
      ? [
          {
            key: 'action',
            title: '處理',
            width: 112,
            render: (s: Survey) =>
              s.status === '草稿' ? (
                <Button size="small" variant="outlined" block onClick={() => navigate(`/plant/growth/${s.id}/edit`)}>
                  繼續填寫
                </Button>
              ) : s.status === '退回' ? (
                <Button size="small" variant="outlined" block onClick={() => navigate(`/plant/growth/${s.id}/edit`)}>
                  修正
                </Button>
              ) : null,
          },
        ]
      : []),
    {
      key: 'op',
      title: '操作',
      width: isVendor ? 112 : 72,
      sticky: 'right',
      render: (s) => (
        <span className="ow-table__actions">
          <IconButton icon="hugeicons:view" label="檢視" onClick={() => navigate(`/plant/growth/${s.id}`)} />
          {isVendor && <IconButton icon="hugeicons:pen-01" label="編輯" onClick={() => navigate(`/plant/growth/${s.id}/edit`)} />}
          {isVendor && <IconButton icon="hugeicons:delete-02" label="刪除" tone="danger" onClick={() => setDel(s)} />}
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
          setPage(1);
        }}
        count={count}
      />
      <div className="pt-main">
        <div className="ld-toolbar">
          <DateRangePicker
            start={range.start}
            end={range.end}
            onChange={(r) => {
              setRange(r);
              setPage(1);
            }}
            className="pt-range"
          />
          <span className="ld-spacer" />
          <Button variant="outlined" leftIcon="hugeicons:download-02" onClick={() => setReport(true)}>
            預覽匯出
          </Button>
          {isVendor && (
            <Button leftIcon="mingcute:add-line" onClick={() => navigate(`/plant/growth/new?land=${land}`)}>
              生長勢調查
            </Button>
          )}
        </div>
        <Card className="pt-table-card">
          <Table columns={columns} data={paged} rowKey={(s) => s.id} empty={<span className="ld-muted">此期間沒有生長勢調查紀錄</span>} />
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

      <GrowthReportDialog open={report} siteId={land} onClose={() => setReport(false)} />
      <ConfirmDialog
        open={!!del}
        danger
        title="確定刪除此調查紀錄？"
        description={del ? `刪除後將無法復原，請確認是否刪除「${del.id}」。` : null}
        confirmText="刪除"
        onCancel={() => setDel(null)}
        onConfirm={() => {
          if (del) surveyStore.remove(del.id);
          toast('刪除成功');
          setDel(null);
        }}
      />
    </div>
  );
}
