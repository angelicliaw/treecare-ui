import { useState } from 'react';
import { Card, Input, Select } from '../../components';
import { LANDS } from './data';

const CITIES = ['全部縣市', ...new Set(LANDS.map((l) => l.city))];

/** 植栽履歷各分頁共用的選取土地（切換分頁、返回列表時保留） */
let current = LANDS[0].id;
export const getCurrentLand = () => current;
export const setCurrentLand = (id: string) => {
  current = id;
};

/** 左側土地清單：縣市篩選、搜尋土地名稱 */
export function LandPanel({ value, onChange, count }: { value: string; onChange: (id: string) => void; count?: (id: string) => number }) {
  const [city, setCity] = useState('全部縣市');
  const [kw, setKw] = useState('');
  const lands = LANDS.filter((l) => (city === '全部縣市' || l.city === city) && l.name.includes(kw.trim()));
  return (
    <Card className="pt-lands">
      <Select options={CITIES.map((c) => ({ value: c, label: c }))} value={city} onChange={setCity} size="small" />
      <Input size="small" leadingIcon="search" placeholder="搜尋土地名稱" value={kw} onChange={(e) => setKw(e.target.value)} clearable={!!kw} onClear={() => setKw('')} />
      <ul className="pt-lands__list">
        {lands.map((l) => (
          <li key={l.id}>
            <button
              type="button"
              className={l.id === value ? 'is-active' : ''}
              onClick={() => {
                setCurrentLand(l.id);
                onChange(l.id);
              }}
            >
              {l.name}
              {count && <span>{count(l.id)}</span>}
            </button>
          </li>
        ))}
        {!lands.length && <li className="pt-lands__empty">查無符合的土地</li>}
      </ul>
    </Card>
  );
}
