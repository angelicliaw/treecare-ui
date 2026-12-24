import { useRef, useState, type ReactNode } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { Card, Data, Dialog, Icon, PageTitle, Select, Tag, useToast } from '../../components';
import { treePhoto } from '../map/data';
import { inspectionRecords, landName, useTrees, ymd } from './data';
import { GRADE_COLOR, GRADE_LABEL, growthRecords, useSurveys } from './growth';

/** 照片列：4 張紀錄照＋新增；點擊放大 */
function Photos({ title, base, seed }: { title: string; base: string; seed: number }) {
  const toast = useToast();
  const input = useRef<HTMLInputElement>(null);
  const [extra, setExtra] = useState<string[]>([]);
  const [view, setView] = useState<string | null>(null);
  const positions = ['50% 50%', '30% 40%', '70% 60%', '50% 20%'];
  const shots = positions.map((pos, i) => ({ src: base, pos: positions[(i + seed) % 4] ?? pos }));
  return (
    <div className="pt-photos">
      <span className="pt-photos__label">{title}</span>
      <div className="pt-photos__row">
        {shots.map((s, i) => (
          <button key={i} type="button" className="pt-photo" onClick={() => setView(s.src)} aria-label={`${title} ${i + 1}`}>
            <img src={s.src} alt="" style={{ objectPosition: s.pos }} />
          </button>
        ))}
        {extra.map((src, i) => (
          <button key={`x${i}`} type="button" className="pt-photo" onClick={() => setView(src)} aria-label={`${title} 新增 ${i + 1}`}>
            <img src={src} alt="" />
          </button>
        ))}
        <button type="button" className="pt-photo pt-photo--add" aria-label={`新增${title}`} onClick={() => input.current?.click()}>
          <Icon name="mingcute:add-line" size={20} />
        </button>
        <input
          ref={input}
          type="file"
          accept="image/*"
          multiple
          hidden
          onChange={(e) => {
            const files = [...(e.target.files ?? [])];
            if (!files.length) return;
            setExtra((x) => [...x, ...files.map((f) => URL.createObjectURL(f))]);
            toast(`已新增 ${files.length} 張照片`);
            e.target.value = '';
          }}
        />
      </div>
      <Dialog open={!!view} title={title} width={720} secondaryText={null} onClose={() => setView(null)}>
        {view && <img className="pt-photo-view" src={view} alt="" />}
      </Dialog>
    </div>
  );
}

function Block({ title, extra, children }: { title: string; extra?: ReactNode; children: ReactNode }) {
  return (
    <Card className="pt-block">
      <div className="pt-block__head">
        <h2>{title}</h2>
        <span className="ld-spacer" />
        {extra}
      </div>
      {children}
    </Card>
  );
}

/** 檢視樹木資訊 */
export function TreeDetailPage() {
  const { treeId } = useParams();
  const navigate = useNavigate();
  const trees = useTrees();
  useSurveys();
  const t = trees.find((x) => x.id === treeId);
  const growth = t ? growthRecords(t) : [];
  const insp = t ? inspectionRecords(t) : [];
  const [gi, setGi] = useState(0);
  const [ii, setIi] = useState(0);
  if (!t) return <Navigate to="/plant/trees" replace />;
  const g = growth[gi];
  const s = insp[ii];
  const photo = treePhoto(t);

  return (
    <>
      <PageTitle title={t.id} back={{ label: '返回樹木資訊', onClick: () => navigate('/plant/trees') }} />
      <div className="pt-detail">
        <Block title="基本資料">
          <div className="ld-grid ld-grid--3">
            <Data label="樹木編號" value={t.id} />
            <Data label="樹種" value={t.species} />
            <Data label="苗源" value={t.source.replace('｜', ' ｜ ')} />
            <Data label="種植日期" value={ymd(t.plantedDate)} />
            <Data label="所屬土地" value={landName(t.siteId)} />
            <Data label="分區" value={t.zone} />
          </div>
        </Block>

        <Block
          title="生長勢調查"
          extra={
            growth.length > 0 && (
              <Select size="small" className="pt-date-select" options={growth.map((r, i) => ({ value: String(i), label: ymd(r.date) }))} value={String(gi)} onChange={(v) => setGi(Number(v))} />
            )
          }
        >
          {g ? (
            <>
              <div className="ld-grid ld-grid--3">
                <Data label="廠商" value={g.vendor} />
                <Data label="調查人員" value={g.surveyor} />
                <Data
                  label="碳存吸量"
                  value={
                    <>
                      {g.carbon} kg CO<sub>2</sub>e
                    </>
                  }
                />
                <Data label="株高" value={`${g.height} m`} />
                <Data label="米徑／地徑" value={`${g.dbh} cm`} />
                <Data label="冠幅" value={`${g.crown} m`} />
                <Data label="生長狀態" value={<Tag color={GRADE_COLOR[g.grade]}>{`${GRADE_LABEL[g.grade]} ${g.grade}`}</Tag>} />
              </div>
              <Photos key={`g${gi}`} title="調查照片" base={photo} seed={gi} />
            </>
          ) : (
            <p className="ld-muted">尚無已完成的生長勢調查</p>
          )}
        </Block>

        <Block
          title="巡檢結果"
          extra={<Select size="small" className="pt-date-select" options={insp.map((r, i) => ({ value: String(i), label: ymd(r.date) }))} value={String(ii)} onChange={(v) => setIi(Number(v))} />}
        >
          <div className="ld-grid ld-grid--3">
            <Data label="廠商" value={s.vendor} />
            <Data label="廠商巡檢人員" value={s.inspector} />
            <Data label="TSMC巡檢人員" value={s.ownerInspector} />
            <Data label="健康狀態" value={<Tag color={s.health === '異常' ? 'error' : 'success'}>{s.health}</Tag>} />
            <Data label="異常項目" value={s.issues} />
          </div>
          <Photos key={`i${ii}`} title="巡檢照片" base={photo} seed={ii + 1} />
        </Block>
      </div>
    </>
  );
}
