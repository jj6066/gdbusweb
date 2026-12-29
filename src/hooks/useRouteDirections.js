import { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client.js';

/**
 * Read route directions from the PostgreSQL-backed station API.
 * 支線（有 route_variant）僅用精確 route_name 比對，不回退到主線。
 * 不回退或合併其他路線的站牌。
 *
 * Priority for displayLabel:
 *   1. direction_name from BusStop data (e.g. "往建軍站") — this is the official name
 *   2. direction_label parsed (e.g. "去程｜往建軍站" → "往建軍站")
 *   3. "方向資料待補" — never fabricate a name
 *
 * Each direction: { directionType, directionName, displayLabel }
 */
export function useRouteDirections(routeDisplayName) {
  const [directions, setDirections] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!routeDisplayName) {
      setDirections([]);
      return;
    }
    setLoading(true);

    let alive=true;
    const tryQuery=()=>base44.entities.BusStop.filter({route_name:routeDisplayName});

    tryQuery()
      .then(records => {
        if(!alive)return;
        if (!records || records.length === 0) {
          setDirections([]);
          return;
        }
        const dirMap = {};
        records.forEach(r => {
          const key = r.direction_type || '未知';
          if (!dirMap[key]) {
            dirMap[key] = {
              directionType: key,
              directionName: r.direction_name || '',
              directionLabel: r.direction_label || '',
            };
          }
        });

        const result = Object.values(dirMap).map(dir => {
          let displayLabel = '';
          const rawName = (dir.directionName || '').trim();
          // 「去程/回程/返程」不是方向名稱，不加上「往」前綴
          const isGoReturn = rawName === '去程' || rawName === '回程' || rawName === '返程';
          if (rawName && !isGoReturn) {
            displayLabel = rawName.startsWith('往') ? rawName : `往${rawName}`;
          } else if (dir.directionLabel) {
            const parts = dir.directionLabel.split('｜');
            const afterPipe = parts[parts.length - 1]?.trim();
            if (afterPipe && afterPipe.startsWith('往')) {
              displayLabel = afterPipe;
            } else if (afterPipe && afterPipe !== '去程' && afterPipe !== '回程' && afterPipe !== '返程') {
              displayLabel = `往${afterPipe}`;
            }
          }
          if (!displayLabel) {
            displayLabel = dir.directionLabel || '方向資料待補';
          }
          return {
            directionType: dir.directionType,
            directionName: dir.directionName,
            displayLabel,
          };
        });

        result.sort((a, b) => {
          const order = { '去程': 0, '回程': 1 };
          const oa = order[a.directionType] ?? 2;
          const ob = order[b.directionType] ?? 2;
          if (oa !== ob) return oa - ob;
          return a.directionType.localeCompare(b.directionType, 'zh-TW');
        });

        setDirections(result);
      })
      .catch(()=>{if(alive)setDirections([]);})
      .finally(() => {if(alive)setLoading(false);});
    return()=>{alive=false;};
  }, [routeDisplayName]);

  return { directions, loading };
}