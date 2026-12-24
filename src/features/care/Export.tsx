import { useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Dialog, useToast } from '../../components';
import { todayIso, ymd } from './data';
import '../plant/PlantPage.css';

export interface ReportTable {
  title: string;
  info: [string, ReactNode][];
  columns: { title: string; align?: 'right' }[];
  rows: ReactNode[][];
  footnote?: string;
}

function Sheet({ t }: { t: ReportTable }) {
  return (
    <div className="pt-report">
      <table>
        <tbody>
          <tr>
            <th colSpan={t.columns.length} className="pt-report__title">
              {t.title}
            </th>
          </tr>
          {t.info.map(([k, v]) => (
            <tr key={k}>
              <th>{k}</th>
              <td colSpan={t.columns.length - 1}>{v}</td>
            </tr>
          ))}
          <tr className="pt-report__head">
            {t.columns.map((c) => (
              <th key={c.title} className={c.align === 'right' ? 'r' : ''}>
                {c.title}
              </th>
            ))}
          </tr>
          {t.rows.length ? (
            t.rows.map((r, i) => (
              <tr key={i}>
                {r.map((v, k) => (
                  <td key={k} className={t.columns[k]?.align === 'right' ? 'r' : ''}>
                    {v}
                  </td>
                ))}
              </tr>
            ))
          ) : (
            <tr>
              <td colSpan={t.columns.length}>此期間沒有資料</td>
            </tr>
          )}
        </tbody>
      </table>
      <p className="pt-report__foot">
        {t.footnote ? `${t.footnote}・` : ''}列印日期 {ymd(todayIso())}
      </p>
    </div>
  );
}

/** 預覽匯出：預覽報表，匯出 PDF 走瀏覽器列印 */
export function ExportDialog({ open, table, filters, onClose }: { open: boolean; table: ReportTable; filters?: ReactNode; onClose: () => void }) {
  const toast = useToast();
  const [printing, setPrinting] = useState(false);
  useEffect(() => {
    if (!printing) return;
    document.body.classList.add('pt-printing');
    const done = () => {
      document.body.classList.remove('pt-printing');
      setPrinting(false);
    };
    window.addEventListener('afterprint', done, { once: true });
    const t = setTimeout(() => window.print(), 50);
    return () => {
      clearTimeout(t);
      window.removeEventListener('afterprint', done);
      document.body.classList.remove('pt-printing');
    };
  }, [printing]);
  if (!open) return null;
  return (
    <>
      <Dialog
        open
        title="預覽匯出"
        width={1040}
        primaryText="匯出 PDF"
        onPrimary={() => {
          toast('請在列印視窗選擇「另存為 PDF」', 'info');
          setPrinting(true);
        }}
        onClose={onClose}
      >
        {filters}
        <div className="pt-report-stage">
          <Sheet t={table} />
        </div>
      </Dialog>
      {printing &&
        createPortal(
          <div className="pt-print-root">
            <Sheet t={table} />
          </div>,
          document.body,
        )}
    </>
  );
}
