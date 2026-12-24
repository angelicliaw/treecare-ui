import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Button, Checkbox, Data, Dialog, Field, Icon, Menu, MenuItem, useToast } from '../../components';
import { useAuth } from '../../app/auth';
import type { PlantTree } from './data';
import { ISSUE_TREE } from './inspection';
import { focusOf } from './inspPhotos';

/* ---------- 浮層定位（固定在欄位下方） ---------- */
function usePop() {
  const anchor = useRef<HTMLDivElement>(null);
  const pop = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ top: number; left: number; width: number } | null>(null);
  const open = () => {
    const b = anchor.current?.getBoundingClientRect();
    if (b) setPos({ top: b.bottom + 4, left: b.left, width: b.width });
  };
  const close = () => setPos(null);
  useEffect(() => {
    if (!pos) return;
    const onDown = (e: MouseEvent) => !anchor.current?.contains(e.target as Node) && !pop.current?.contains(e.target as Node) && close();
    const onScroll = (e: Event) => !pop.current?.contains(e.target as Node) && close();
    document.addEventListener('mousedown', onDown);
    window.addEventListener('scroll', onScroll, true);
    return () => {
      document.removeEventListener('mousedown', onDown);
      window.removeEventListener('scroll', onScroll, true);
    };
  }, [pos]);
  return { anchor, pop, pos, open, close, toggle: () => (pos ? close() : open()) };
}

/* ---------- 多選下拉（巡檢分區） ---------- */
export function MultiSelect({ label, required, options, value, onChange, error, placeholder = '請選擇' }: { label?: ReactNode; required?: boolean; options: string[]; value: string[]; onChange: (v: string[]) => void; error?: ReactNode; placeholder?: string }) {
  const p = usePop();
  const text = value.length ? `${value.map((v) => v.replace('區', '')).join('、')} 區` : '';
  return (
    <Field label={label} required={required} error={error}>
      <div ref={p.anchor} className={`ow-control pt-ms ${error ? 'is-error' : ''}`} role="button" tabIndex={0} onClick={p.toggle} onKeyDown={(e) => e.key === 'Enter' && p.toggle()}>
        <span className={`ow-control__input ${text ? '' : 'is-placeholder'}`}>{text || placeholder}</span>
        <Icon name="keyboard_arrow_down" size={20} className="pt-ms__arrow" />
      </div>
      {p.pos &&
        createPortal(
          <div ref={p.pop} className="pt-pop" style={{ top: p.pos.top, left: p.pos.left, width: p.pos.width }}>
            <Menu>
              <div className="pt-ms__all">
                <Checkbox checked={value.length === options.length} onChange={(c) => onChange(c ? [...options] : [])}>
                  全部分區
                </Checkbox>
              </div>
              {options.map((o) => (
                <div key={o} className="pt-ms__opt">
                  <Checkbox checked={value.includes(o)} onChange={(c) => onChange(c ? options.filter((x) => x === o || value.includes(x)) : value.filter((x) => x !== o))}>
                    {o}
                  </Checkbox>
                </div>
              ))}
            </Menu>
          </div>,
          document.body,
        )}
    </Field>
  );
}

/* ---------- 樹木選擇（可輸入編號搜尋） ---------- */
export function TreePicker({ trees, value, exclude, onChange }: { trees: PlantTree[]; value: string; exclude: string[]; onChange: (id: string) => void }) {
  const p = usePop();
  const [kw, setKw] = useState('');
  const list = useMemo(() => trees.filter((t) => !exclude.includes(t.id) && t.id.toLowerCase().includes(kw.trim().toLowerCase())).slice(0, 30), [trees, exclude, kw]);
  return (
    <div ref={p.anchor} className="pt-picker">
      <input
        className="pt-picker__input"
        placeholder="請選擇樹木"
        value={p.pos ? kw : value}
        onFocus={() => {
          setKw('');
          p.open();
        }}
        onChange={(e) => setKw(e.target.value)}
      />
      <Icon name="keyboard_arrow_down" size={18} className="pt-picker__arrow" />
      {p.pos &&
        createPortal(
          <div ref={p.pop} className="pt-pop" style={{ top: p.pos.top, left: p.pos.left, width: Math.max(220, p.pos.width) }}>
            <Menu className="pt-pop__scroll">
              {list.map((t) => (
                <MenuItem
                  key={t.id}
                  supporting={t.species}
                  onClick={() => {
                    onChange(t.id);
                    p.close();
                  }}
                >
                  {t.id}
                </MenuItem>
              ))}
              {!list.length && <div className="pt-pop__empty">查無符合的樹木</div>}
            </Menu>
          </div>,
          document.body,
        )}
    </div>
  );
}

/* ---------- 小型下拉（表格內狀態） ---------- */
export function MiniSelect({ value, options, placeholder = '請選擇', onChange }: { value: string; options: string[]; placeholder?: string; onChange: (v: string) => void }) {
  const p = usePop();
  return (
    <div ref={p.anchor} className="pt-picker" role="button" tabIndex={0} onClick={(e) => p.anchor.current?.contains(e.target as Node) && p.toggle()}>
      <span className={`pt-picker__input ${value ? '' : 'is-placeholder'}`}>{value || placeholder}</span>
      <Icon name="keyboard_arrow_down" size={18} className="pt-picker__arrow" />
      {p.pos &&
        createPortal(
          <div ref={p.pop} className="pt-pop" style={{ top: p.pos.top, left: p.pos.left, width: Math.max(140, p.pos.width) }}>
            <Menu>
              {options.map((o) => (
                <MenuItem
                  key={o}
                  selected={o === value}
                  onClick={() => {
                    onChange(o);
                    p.close();
                  }}
                >
                  {o}
                </MenuItem>
              ))}
            </Menu>
          </div>,
          document.body,
        )}
    </div>
  );
}

/* ---------- 異常項目：三層選單（日常巡檢）或單層多選（災損） ---------- */
export function IssuePicker({ value, onChange, flat }: { value: string[]; onChange: (v: string[]) => void; flat?: string[] }) {
  const p = usePop();
  const cats = Object.keys(ISSUE_TREE);
  const [cat, setCat] = useState(cats[0]);
  const parts = Object.keys(ISSUE_TREE[cat]);
  const [part, setPart] = useState(parts[0]);
  const toggle = (v: string) => onChange(value.includes(v) ? value.filter((x) => x !== v) : [...value, v]);
  const partOf = (c: string) => Object.keys(ISSUE_TREE[c]);
  const catState = (c: string) => (partOf(c).some((pt) => value.some((v) => v.startsWith(pt + '：'))) ? 'some' : 'none');
  const partState = (pt: string) => (value.some((v) => v.startsWith(pt + '：')) ? 'some' : 'none');
  return (
    <div ref={p.anchor} className="pt-issue" role="button" tabIndex={0} onClick={(e) => {
        // 浮層透過 portal 渲染，React 事件仍會冒泡到這裡：只處理欄位本身的點擊
        if (!p.anchor.current?.contains(e.target as Node) || (e.target as HTMLElement).closest('.pt-chip__x')) return;
        p.toggle();
      }}>
      {value.length ? (
        value.map((v) => (
          <span key={v} className="pt-chip">
            {v.replace('：', '／')}
            <button type="button" className="pt-chip__x" aria-label={`移除 ${v}`} onClick={() => toggle(v)}>
              <Icon name="mingcute:close-line" size={12} />
            </button>
          </span>
        ))
      ) : (
        <span className="is-placeholder">{flat ? '請選擇損害類型' : '請選擇異常項目'}</span>
      )}
      {p.pos &&
        createPortal(
          <div ref={p.pop} className="pt-pop pt-cascader" style={{ top: p.pos.top, left: p.pos.left }}>
            {flat ? (
              <Menu>
                {flat.map((o) => (
                  <div key={o} className="pt-ms__opt">
                    <Checkbox checked={value.includes(o)} onChange={() => toggle(o)}>
                      {o}
                    </Checkbox>
                  </div>
                ))}
              </Menu>
            ) : (
              <div className="pt-cascader__cols">
                <ul>
                  {cats.map((c) => (
                    <li key={c} className={c === cat ? 'is-active' : ''} onMouseEnter={() => (setCat(c), setPart(partOf(c)[0]))} onClick={() => (setCat(c), setPart(partOf(c)[0]))}>
                      <span className={`pt-cascader__mark is-${catState(c)}`} />
                      {c}
                      <Icon name="keyboard_arrow_right" size={16} />
                    </li>
                  ))}
                </ul>
                <ul>
                  {parts.map((pt) => (
                    <li key={pt} className={pt === part ? 'is-active' : ''} onMouseEnter={() => setPart(pt)} onClick={() => setPart(pt)}>
                      <span className={`pt-cascader__mark is-${partState(pt)}`} />
                      {pt}
                      <Icon name="keyboard_arrow_right" size={16} />
                    </li>
                  ))}
                </ul>
                <ul>
                  {(ISSUE_TREE[cat][part] ?? []).map((s) => (
                    <li key={s}>
                      <Checkbox checked={value.includes(`${part}：${s}`)} onChange={() => toggle(`${part}：${s}`)}>
                        {s}
                      </Checkbox>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>,
          document.body,
        )}
    </div>
  );
}

/* ---------- 上傳影像 ---------- */
interface Pending {
  file: File;
  url: string;
  progress: number;
}
export function UploadDialog({ open, info, onClose, onDone }: { open: boolean; info: { label: string; value: string }[]; onClose: () => void; onDone: (urls: string[]) => void }) {
  const toast = useToast();
  const input = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<Pending[]>([]);
  const [drag, setDrag] = useState(false);
  useEffect(() => {
    if (open) setFiles([]);
  }, [open]);
  // 模擬上傳進度
  useEffect(() => {
    if (!files.some((f) => f.progress < 100)) return;
    const t = setInterval(() => setFiles((fs) => fs.map((f) => (f.progress < 100 ? { ...f, progress: Math.min(100, f.progress + 20) } : f))), 160);
    return () => clearInterval(t);
  }, [files]);

  const add = (list: FileList | File[]) => {
    const arr = [...list];
    const bad = arr.filter((f) => !/\.(jpe?g|png)$/i.test(f.name));
    const big = arr.filter((f) => f.size > 10 * 1024 * 1024);
    if (bad.length) toast('影像格式錯誤', 'error');
    if (big.length) toast('單張需在10MB以內', 'warning');
    const ok = arr.filter((f) => !bad.includes(f) && !big.includes(f));
    setFiles((fs) => {
      const room = Math.max(0, 10 - fs.length);
      if (ok.length > room) toast('最多 10 張', 'warning');
      return [...fs, ...ok.slice(0, room).map((file) => ({ file, url: URL.createObjectURL(file), progress: 0 }))];
    });
  };
  const size = (n: number) => (n > 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
  const confirm = () => {
    if (!files.length) return toast('請選擇影像', 'warning');
    if (files.some((f) => f.progress < 100)) return toast('影像上傳中，請稍候', 'info');
    onDone(files.map((f) => f.url));
    toast(`已上傳 ${files.length} 張影像`);
    onClose();
  };

  if (!open) return null;
  return (
    <Dialog open title="上傳影像" width={640} primaryText="確認上傳" onPrimary={confirm} onClose={onClose}>
      {info.map((i) => (
        <Data key={i.label} label={i.label} value={i.value} />
      ))}
      <button
        type="button"
        className={`ld-drop pt-upload-drop ${drag ? 'is-drag' : ''}`}
        onClick={() => input.current?.click()}
        onDragOver={(e) => (e.preventDefault(), setDrag(true))}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          add(e.dataTransfer.files);
        }}
      >
        <Icon name="hugeicons:cloud-upload" size={24} />
        <span className="ld-muted">支援 JPG、PNG・單張 10 MB 以內・最多 10 張</span>
        <input ref={input} type="file" hidden multiple accept=".jpg,.jpeg,.png" onChange={(e) => (e.target.files && add(e.target.files), (e.target.value = ''))} />
      </button>
      {files.length > 0 && (
        <>
          <span className="ld-muted">已選擇 {files.length} 張</span>
          <div className="pt-upload-grid">
            {files.map((f, i) => (
              <div key={f.url} className="pt-upload-item">
                <div className="pt-upload-thumb">
                  <img src={f.url} alt="" />
                  {f.progress < 100 && (
                    <span className="pt-upload-bar">
                      <span style={{ width: `${f.progress}%` }} />
                    </span>
                  )}
                  <button type="button" className="pt-upload-x" aria-label="移除" onClick={() => setFiles((fs) => fs.filter((_, j) => j !== i))}>
                    <Icon name="mingcute:close-line" size={14} />
                  </button>
                </div>
                <span className="pt-upload-name">{f.file.name}</span>
                <span className={f.progress < 100 ? 'pt-upload-progress' : 'ld-muted'}>{f.progress < 100 ? `上傳中 ${f.progress}%` : size(f.file.size)}</span>
              </div>
            ))}
          </div>
        </>
      )}
    </Dialog>
  );
}

/* ---------- 查看影像（輪播＋縮圖） ---------- */
export function PhotoViewer({ open, title, photos, fallback, onClose }: { open: boolean; title: string; photos: string[]; fallback?: string; onClose: () => void }) {
  const toast = useToast();
  const { user } = useAuth();
  const [i, setI] = useState(0);
  useEffect(() => {
    if (open) setI(0);
  }, [open]);
  if (!open) return null;
  const src = (p: string) => p || fallback || '';
  const cur = photos[i] ?? '';
  return (
    <Dialog open title="查看影像" width={880} secondaryText={null} onClose={onClose}>
      <div className="pt-viewer__head">
        <b>{title}</b>
        <span className="ld-spacer" />
        <Button
          variant="outlined"
          size="small"
          leftIcon="hugeicons:download-02"
          onClick={() => {
            if (!src(cur)) return toast('示意影像無法下載', 'info');
            const a = document.createElement('a');
            a.href = src(cur);
            a.download = `IMG_${2031 + i}.jpg`;
            a.click();
          }}
        >
          下載
        </Button>
      </div>
      <div className="pt-viewer__stage">
        {src(cur) ? (
          <>
            {/* 完整呈現照片（直式也不裁切），背景以同一張照片模糊填滿 */}
            <span className="pt-viewer__backdrop" style={{ backgroundImage: `url("${src(cur)}")` }} />
            <img src={src(cur)} alt="" className="pt-viewer__img" />
          </>
        ) : (
          <Icon name="hugeicons:image-01" size={48} />
        )}
        {photos.length > 1 && (
          <>
            <button type="button" className="pt-viewer__nav is-prev" aria-label="上一張" onClick={() => setI((i - 1 + photos.length) % photos.length)}>
              <Icon name="keyboard_arrow_left" size={24} />
            </button>
            <button type="button" className="pt-viewer__nav is-next" aria-label="下一張" onClick={() => setI((i + 1) % photos.length)}>
              <Icon name="keyboard_arrow_right" size={24} />
            </button>
          </>
        )}
        <span className="pt-viewer__count">
          {i + 1} / {photos.length}
        </span>
      </div>
      <div className="pt-viewer__thumbs">
        {photos.map((p, k) => (
          <button key={k} type="button" className={`pt-viewer__thumb ${k === i ? 'is-active' : ''}`} onClick={() => setI(k)} aria-label={`第 ${k + 1} 張`}>
            {src(p) ? <img src={src(p)} alt="" style={{ objectPosition: p ? focusOf(p) : `${30 + ((k * 23) % 50)}% 50%` }} /> : <Icon name="hugeicons:image-01" size={20} />}
          </button>
        ))}
      </div>
      <span className="ld-muted">
        {cur && !cur.startsWith('blob:') ? decodeURIComponent(cur.split('/').pop() ?? '').replace(/-[\w-]{8}\.jpg$/, '.jpg') : `IMG_${2031 + i}.jpg`}・上傳者 {user?.roleKey === 'vendor' ? user.name : '李志偉'}・2026/12/22 09:42
      </span>
    </Dialog>
  );
}

/* ---------- 簽名確認 ---------- */
export function SignatureDialog({ open, info, onClose, onConfirm }: { open: boolean; info: { label: string; value: string }[]; onClose: () => void; onConfirm: (image: string) => void }) {
  const toast = useToast();
  const canvas = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const [signed, setSigned] = useState(false);
  const [agree, setAgree] = useState(false);
  const [time, setTime] = useState('');

  useEffect(() => {
    if (!open) return;
    setSigned(false);
    setAgree(false);
    setTime('');
  }, [open]);

  const ctx = () => canvas.current?.getContext('2d') ?? null;
  const point = (e: React.PointerEvent) => {
    const b = canvas.current!.getBoundingClientRect();
    return { x: ((e.clientX - b.left) / b.width) * canvas.current!.width, y: ((e.clientY - b.top) / b.height) * canvas.current!.height };
  };
  const down = (e: React.PointerEvent) => {
    const c = ctx();
    if (!c) return;
    drawing.current = true;
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    const p = point(e);
    c.lineWidth = 2.5;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.strokeStyle = '#101828';
    c.beginPath();
    c.moveTo(p.x, p.y);
  };
  const move = (e: React.PointerEvent) => {
    if (!drawing.current) return;
    const c = ctx();
    const p = point(e);
    c?.lineTo(p.x, p.y);
    c?.stroke();
    if (!signed) {
      setSigned(true);
      const d = new Date();
      setTime(`${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`);
    }
  };
  const clear = () => {
    const c = ctx();
    if (c && canvas.current) c.clearRect(0, 0, canvas.current.width, canvas.current.height);
    setSigned(false);
    setTime('');
  };
  const confirm = () => {
    if (!agree) return toast('請勾選確認巡檢內容屬實', 'warning');
    if (!signed) return toast('請簽名', 'warning');
    onConfirm(canvas.current?.toDataURL() ?? '');
  };

  if (!open) return null;
  return (
    <Dialog open title="簽名確認" width={560} primaryText="確認送出" onPrimary={confirm} onClose={onClose}>
      {info.map((i) => (
        <Data key={i.label} label={i.label} value={i.value} />
      ))}
      <Checkbox checked={agree} onChange={setAgree}>
        本人確認以上巡檢內容屬實
      </Checkbox>
      <div className="pt-sign__head">
        <span className="ld-muted">請在下方框內簽名</span>
        <Button variant="text" size="small" onClick={clear}>
          清除
        </Button>
      </div>
      <div className="pt-sign">
        <canvas ref={canvas} width={1040} height={300} onPointerDown={down} onPointerMove={move} onPointerUp={() => (drawing.current = false)} onPointerLeave={() => (drawing.current = false)} />
        <span className="pt-sign__line" />
      </div>
      <span className="pt-sign__time">{time || ' '}</span>
    </Dialog>
  );
}

/* ---------- 影像按鈕 ---------- */
export function PhotoButton({ photos, onUpload, onView, filled }: { photos: string[]; onUpload?: () => void; onView?: () => void; filled?: boolean }) {
  if (onUpload)
    return (
      <Button size="small" variant={filled ? 'filled' : 'outlined'} leftIcon="hugeicons:cloud-upload" onClick={onUpload} className="pt-photo-btn">
        {filled ? '上傳照片' : photos.length ? `上傳（${photos.length}）` : '上傳'}
      </Button>
    );
  return photos.length ? (
    <Button size="small" variant="outlined" onClick={onView} className="pt-photo-btn">
      查看（{photos.length}）
    </Button>
  ) : (
    <span className="ld-muted">—</span>
  );
}

