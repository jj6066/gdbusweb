import { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client.js';
import { findRouteOption } from '@/lib/gdbusRouteOptions.js';

/**
 * Given a route display name (from gdbusRouteOptions), returns the list of directions.
 * 支線（有 route_variant）僅用精確 route_name 比對，不回退到主線。
 * 主線可回退到 route_original / route_code 比對。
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

    const option = findRouteOption(routeDisplayName);
    const isVariant = !!option?.route_variant;
    const routeCode = option?.route_code || routeDisplayName;

    const tryQuery = async () => {
      // 1. 精確 route_name 比對
      let records = [];
      try {
        records = await base44.entities.BusStop.filter({ route_name: routeDisplayName });
      } catch { records = []; }

      // 2. 支線：合併主線（route_code）缺少的方向，確保方向下拉顯示完整
      if (isVariant && records.length > 0) {
        try {
          const parentRecords = await base44.entities.BusStop.filter({ route_original: routeCode, company: '港都客運' });
          const variantDirs = new Set(records.map(r => r.direction_type));
          const parentOnlyDirs = parentRecords.filter(r => !variantDirs.has(r.direction_type));
          records = [...records, ...parentOnlyDirs];
        } catch { /* ignore */ }
      }

      // 3. 主線回退：route_original 比對（支線不回退）
      if (records.length === 0 && !isVariant) {
        try {
          records = await base44.entities.BusStop.filter({ route_original: routeCode, company: '港都客運' });
        } catch { records = []; }
      }

      // 4. 主線回退：route_name 比對 route_code
      if (records.length === 0 && !isVariant && routeCode !== routeDisplayName) {
        try {
          records = await base44.entities.BusStop.filter({ route_name: routeCode });
        } catch { records = []; }
      }

      return records;
    };

    tryQuery()
      .then(records => {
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
            displayLabel = '方向資料待補';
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
      .finally(() => setLoading(false));
  }, [routeDisplayName]);

  return { directions, loading };
}