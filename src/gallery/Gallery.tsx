import { useState, type ReactNode } from 'react';
import {
  Alert,
  AppShell,
  Button,
  Card,
  Checkbox,
  Collapse,
  ConfirmDialog,
  Data,
  DatePicker,
  DateRangePicker,
  Dialog,
  Divider,
  EmptyState,
  IconButton,
  Input,
  Pagination,
  PageTitle,
  RadioGroup,
  Section,
  Segmented,
  Select,
  StatusTag,
  Stepper,
  Table,
  Tabs,
  Tag,
  Textarea,
  Timeline,
  useToast,
  Icon,
  HUGE_ICON_NAMES,
  SVG_ICON_NAMES,
  type NavKey,
} from '../components';
import { colorTokens, radiusTokens, spacingTokens, textStyles } from '../tokens/tokens';
import './Gallery.css';

/** Figma UI Design 頁實際使用的 MaterialSymbols（45 個） */
const MATERIAL_USED = ["activity_zone", "add", "admin_panel_settings", "air", "arrow_drop_down", "arrow_outward", "assignment", "assignment_turned_in", "attach_file", "calendar_today", "check_indeterminate_small", "check_small", "clear_day", "close", "cloud_upload", "construction", "content_cut", "device_thermostat", "download", "eco", "error", "flag", "group", "groups", "humidity_percentage", "keyboard_arrow_down", "keyboard_arrow_left", "keyboard_arrow_right", "language", "lightbulb", "logout", "map", "menu", "nest_eco_leaf", "partly_cloudy_day", "psychiatry", "rainy", "refresh", "search", "sensors", "straighten", "videocam", "visibility", "visibility_off", "water_drop"];

const ROLES = ['系統管理者', '主管', '廠商', '其他'].map((v) => ({ value: v, label: v }));
const AREAS = ['全部', '北區', '中區', '南區'].map((v) => ({ value: v, label: v }));

interface UserRow {
  account: string;
  name: string;
  role: string;
  area: string;
  email: string;
  phone: string;
}
const USERS: UserRow[] = [
  { account: 'admin01', name: '林益凡', role: '系統管理者', area: '全部', email: 'yifan.lin@treecare.gov.tw', phone: '02-2345-6789' },
  { account: 'sup_north', name: '王小明', role: '主管', area: '北區', email: 'xiaoming.wang@treecare.gov.tw', phone: '0912-345-678' },
  { account: 'lvye01', name: '李志偉', role: '廠商', area: '北區', email: 'zhiwei.li@lvye.com.tw', phone: '0933-678-901' },
  { account: 'qingsong01', name: '張文彬', role: '廠商', area: '中區', email: 'wenbin.zhang@qingsong.com.tw', phone: '0955-789-012' },
];

const SECTIONS = [
  ['color', '色彩'],
  ['type', '字級'],
  ['space', '間距與圓角'],
  ['icon', '圖示'],
  ['button', '按鈕'],
  ['tag', '標籤與狀態'],
  ['form', '表單'],
  ['data', '資料顯示'],
  ['table', '表格與分頁'],
  ['nav', '導覽'],
  ['feedback', '回饋'],
  ['example', '範例：用戶管理'],
] as const;

function Block({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <Card className="gl-block">
      <h2 id={id} className="gl-block__title">
        {title}
      </h2>
      {children}
    </Card>
  );
}

function Row({ label, children }: { label?: string; children: ReactNode }) {
  return (
    <div className="gl-row">
      {label && <div className="gl-row__label">{label}</div>}
      <div className="gl-row__items">{children}</div>
    </div>
  );
}

export function Gallery() {
  const toast = useToast();
  const [nav, setNav] = useState<NavKey>('users');
  const [tab, setTab] = useState('a');
  const [seg, setSeg] = useState('temp');
  const [role, setRole] = useState<string | null>(null);
  const [date, setDate] = useState<string | null>('2026-12-31');
  const [range, setRange] = useState<{ start: string | null; end: string | null }>({ start: '2026-05-01', end: '2026-12-31' });
  const [radio, setRadio] = useState('fix');
  const [check, setCheck] = useState(true);
  const [page, setPage] = useState(1);
  const [users, setUsers] = useState(USERS);
  const [addOpen, setAddOpen] = useState(false);
  const [del, setDel] = useState<UserRow | null>(null);
  const [alertOpen, setAlertOpen] = useState(true);

  return (
    <AppShell active={nav} onNavigate={setNav} user={{ name: '林益凡', role: '系統管理者', account: 'admin01', org: '全部區域' }} onLogout={() => toast('已登出（示範）', 'info')}>
      <PageTitle title="設計系統｜元件總覽" actions={<Tag color="theme">Onework UI Kit・Light／Theme 綠</Tag>} />
      <nav className="gl-toc">
        {SECTIONS.map(([id, t]) => (
          <a key={id} href={`#${id}`}>
            {t}
          </a>
        ))}
      </nav>

      <Block id="color" title="色彩 Color">
        {Object.entries(colorTokens).map(([group, list]) => (
          <Row key={group} label={group}>
            {list.map((c) => (
              <div key={c.name} className="gl-swatch">
                <span className="gl-swatch__chip" style={{ background: `var(${c.var})` }} />
                <span className="gl-swatch__name">{c.name}</span>
                <code>{c.value}</code>
              </div>
            ))}
          </Row>
        ))}
      </Block>

      <Block id="type" title="字級 Typography（Rubik ＋ 系統中文字體）">
        {textStyles.map(([name, cls, spec]) => (
          <div key={name} className="gl-type">
            <span className="gl-type__meta">
              {name}
              <code>{spec}</code>
            </span>
            <span className={`text-${cls}`}>樹木智能管理養護平台 Tree Care 2026</span>
          </div>
        ))}
      </Block>

      <Block id="space" title="間距與圓角 Spacing / Radius">
        <Row label="spacing">
          {spacingTokens.slice(0, 22).map((s) => (
            <div key={s.name} className="gl-space">
              <span className="gl-space__bar" style={{ width: s.value }} />
              <code>
                {s.var} {s.value}
              </code>
            </div>
          ))}
        </Row>
        <Row label="radius">
          {radiusTokens.map((r) => (
            <div key={r.name} className="gl-radius">
              <span style={{ borderRadius: Math.min(r.value, 32) }} />
              <code>{r.value}</code>
            </div>
          ))}
        </Row>
      </Block>

      <Block id="icon" title="圖示 Icon（與 Figma 同名、同來源）">
        {[
          ['MaterialSymbols', MATERIAL_USED],
          ['hugeicons', HUGE_ICON_NAMES],
          ['mingcute ／ Onework', SVG_ICON_NAMES],
        ].map(([label, names]) => (
          <Row key={label as string} label={label as string}>
            {(names as string[]).map((n) => (
              <div key={n} className="gl-icon" title={n}>
                <Icon name={n} size={24} />
                <code>{n.replace(/^(hugeicons|mingcute|custom):/, '')}</code>
              </div>
            ))}
          </Row>
        ))}
      </Block>

      <Block id="button" title="按鈕 Button">
        <Row label="Medium">
          <Button>送出審核結果</Button>
          <Button variant="tonal">預覽匯出</Button>
          <Button variant="outlined">取消</Button>
          <Button variant="standard">取消</Button>
          <Button variant="danger">刪除</Button>
          <Button leftIcon="mingcute:add-line">新增用戶</Button>
          <Button disabled>停用</Button>
        </Row>
        <Row label="Small / Text">
          <Button size="small" variant="outlined">
            審核
          </Button>
          <Button size="small" variant="text" leftIcon="flag">
            標記
          </Button>
          <Button size="small" variant="text">
            編輯
          </Button>
          <Button size="large">Large 按鈕</Button>
        </Row>
        <Row label="IconButton">
          <IconButton icon="hugeicons:view" label="檢視" />
          <IconButton icon="hugeicons:pen-01" label="編輯" />
          <IconButton icon="hugeicons:delete-02" label="刪除" tone="danger" />
          <IconButton icon="custom:trash-2" label="刪除（Onework）" tone="danger" />
        </Row>
      </Block>

      <Block id="tag" title="標籤 Tag ／ 流程狀態">
        <Row label="顏色">
          {(['theme', 'success', 'warning', 'error', 'inactive', 'blue', 'green', 'cyan', 'purple'] as const).map((c) => (
            <Tag key={c} color={c}>
              {c}
            </Tag>
          ))}
          <Tag color="error" dot={false}>
            無圓點
          </Tag>
        </Row>
        <Row label="狀態">
          {['草稿', '待審核', '退回修正', '待重審', '待改善', '待確認改善', '已完成', '需修正', '需改善'].map((s) => (
            <StatusTag key={s} status={s} />
          ))}
        </Row>
      </Block>

      <Block id="form" title="表單 Form">
        <div className="gl-grid">
          <Input label="用戶名稱" required placeholder="請輸入用戶名稱" />
          <Input label="密碼" required type="password" placeholder="請輸入密碼" help="至少 8 碼，需包含英文與數字" />
          <Input label="出勤時數" defaultValue="8" unit="小時" />
          <Input label="錯誤狀態" defaultValue="abc" error="格式錯誤" />
          <Select label="角色" required options={ROLES} value={role} onChange={setRole} placeholder="請選擇角色" />
          <Select label="區域（停用）" options={AREAS} value="北區" disabled />
          <DatePicker label="改善期限" required value={date} onChange={setDate} />
          <Input label="停用" defaultValue="lvye01" disabled />
        </div>
        <Row label="篩選列（Small）">
          <Input size="small" leadingIcon="search" placeholder="搜尋帳號或用戶名稱" className="gl-w280" />
          <Select size="small" options={ROLES} placeholder="全部角色" className="gl-w200" />
          <DateRangePicker start={range.start} end={range.end} onChange={setRange} className="gl-w280" />
        </Row>
        <Textarea label="說明" required placeholder="請輸入說明" />
        <Row label="選項">
          <RadioGroup
            name="type"
            label="問題類型"
            required
            value={radio}
            onChange={setRadio}
            options={[
              { value: 'fix', label: '需修正（資料有缺或有誤）' },
              { value: 'improve', label: '需改善（現場需處理）' },
            ]}
          />
          <Checkbox checked={check} onChange={setCheck}>
            病蟲害
          </Checkbox>
        </Row>
      </Block>

      <Block id="data" title="資料顯示 Data ／ Section ／ Collapse">
        <Section title="基本資訊" extra="（唯讀以純文字呈現）" actions={<Button size="small" variant="text" leftIcon="flag">標記</Button>}>
          <div className="gl-grid gl-grid--3">
            <Data label="巡檢類型" value="日常巡檢" />
            <Data label="土地名稱" value="北苑公園" />
            <Data label="苗木死亡量" value="1" unit="棵" />
          </div>
        </Section>
        <Divider />
        <div className="gl-grid">
          <Data layout="column" label="帳號" value="lvye01" />
          <Data layout="column" label="電子郵件" value="zhiwei.li@lvye.com.tw" />
        </div>
        <Collapse
          defaultOpen={['a']}
          items={[
            { key: 'a', title: '開花／結果', content: <Data label="A 區苦楝進入盛花期" value="查看圖片" /> },
            { key: 'b', title: '生態現象', content: <EmptyState text="尚無資料" /> },
          ]}
        />
      </Block>

      <Block id="table" title="表格 Table ／ 分頁 Pagination">
        <Table
          rowKey={(r) => r.account}
          data={users}
          rowTone={(r) => (r.account === 'lvye01' ? 'error' : undefined)}
          columns={[
            { key: 'account', title: '帳號', width: 140, sortable: true },
            { key: 'name', title: '用戶名稱', width: 120 },
            { key: 'role', title: '角色', width: 120, filterable: true },
            { key: 'area', title: '區域', width: 100, filterable: true },
            { key: 'email', title: '電子郵件' },
            { key: 'phone', title: '聯絡電話', width: 140 },
            {
              key: 'op',
              title: '操作',
              width: 96,
              sticky: 'right',
              render: (r) => (
                <span className="ow-table__actions">
                  <IconButton icon="hugeicons:pen-01" label="編輯" />
                  <IconButton icon="hugeicons:delete-02" label="刪除" tone="danger" onClick={() => setDel(r)} />
                </span>
              ),
            },
          ]}
        />
        <Pagination total={users.length} page={page} pageSize={10} onChange={setPage} />
        <Table rowKey={(r: UserRow) => r.account} data={[]} columns={[{ key: 'account', title: '帳號' }, { key: 'name', title: '用戶名稱' }]} />
      </Block>

      <Block id="nav" title="導覽 Tabs ／ Segmented ／ Stepper ／ Timeline">
        <Tabs
          value={tab}
          onChange={setTab}
          items={[
            { key: 'a', label: '巡檢報告', count: 5 },
            { key: 'b', label: '生長勢調查', count: 4 },
            { key: 'c', label: '每日收工', count: 3 },
          ]}
        />
        <Segmented
          value={seg}
          onChange={setSeg}
          items={[
            { key: 'temp', label: '氣溫' },
            { key: 'rain', label: '降雨量' },
            { key: 'hum', label: '濕度' },
          ]}
        />
        <Stepper current={1} steps={[{ label: '基本資訊' }, { label: '調查項目' }, { label: '影像記錄' }, { label: '異常樹木' }]} />
        <Timeline
          items={[
            { label: '送出報告', time: '2026/12/22 15:20・李志偉（綠野景觀）' },
            { label: '退回修正', time: '2026/12/23 09:10・王小明', detail: '需修正 2 項、需改善 2 項' },
            { label: '修正後重新送出', time: '2026/12/23 14:30・李志偉（綠野景觀）' },
          ]}
        />
      </Block>

      <Block id="feedback" title="回饋 Alert ／ Toast ／ Dialog">
        {alertOpen && (
          <Alert type="notice" title="低溫特報" onClose={() => setAlertOpen(false)}>
            受大陸冷氣團影響，12/24–12/26 清晨低溫可能降至 10°C 以下。
          </Alert>
        )}
        <Alert type="error" title="需修正 2 項">
          請修正下方標紅的項目後重新送出。（王小明・2026/12/23 09:10）
        </Alert>
        <Alert type="info" variant="filled" title="Filled">
          實心樣式
        </Alert>
        <Row>
          <Button variant="tonal" onClick={() => toast('標記完成')}>
            顯示成功提示
          </Button>
          <Button variant="tonal" onClick={() => toast('送出失敗，請稍後再試', 'error')}>
            顯示失敗提示
          </Button>
          <Button variant="outlined" onClick={() => setAddOpen(true)}>
            開啟表單彈窗
          </Button>
          <Button variant="danger" onClick={() => setDel(USERS[2])}>
            開啟刪除確認
          </Button>
        </Row>
      </Block>

      <Block id="example" title="範例：用戶管理（元件組合）">
        <PageTitle title="用戶管理" actions={<Button onClick={() => setAddOpen(true)}>新增用戶</Button>} />
        <div className="gl-filters">
          <Input size="small" leadingIcon="search" placeholder="搜尋帳號或用戶名稱" className="gl-w280" />
          <Select size="small" options={ROLES} placeholder="全部角色" className="gl-w200" />
          <Select size="small" options={AREAS} placeholder="全部區域" className="gl-w200" />
        </div>
        <p className="gl-note">上方「表格」區塊即為此頁的列表；點刪除圖示會跳出共用刪除確認，確認後真的移除該列並顯示提示。</p>
      </Block>

      <Dialog
        open={addOpen}
        title="新增用戶"
        width={640}
        primaryText="新增"
        onClose={() => setAddOpen(false)}
        onPrimary={() => {
          setAddOpen(false);
          toast('新增成功');
        }}
      >
        <div className="gl-grid">
          <Input label="用戶名稱" required placeholder="請輸入用戶名稱" />
          <Input label="帳號" required placeholder="請輸入帳號" />
          <Input label="密碼" required type="password" placeholder="請輸入密碼" help="至少 8 碼，需包含英文與數字" />
          <span />
          <Input label="電子郵件" required placeholder="請輸入電子郵件" />
          <Input label="聯絡電話" required placeholder="請輸入聯絡電話" />
          <Select label="角色" required options={ROLES} placeholder="請選擇角色" />
          <Select label="區域" required options={AREAS} placeholder="請選擇區域" />
        </div>
      </Dialog>

      <ConfirmDialog
        open={!!del}
        danger
        title="確定刪除此用戶？"
        description={del ? `刪除後將無法復原，請確認是否刪除「${del.name}（${del.account}）」。` : null}
        confirmText="刪除"
        onCancel={() => setDel(null)}
        onConfirm={() => {
          setUsers((u) => u.filter((x) => x.account !== del?.account));
          setDel(null);
          toast('已刪除');
        }}
      />
    </AppShell>
  );
}
