/**
 * useGDBusRoutes — 港都客運路線資料共用 hook
 *
 * 使用 gdbusRouteOptions 作為唯一前台路線清單來源。
 * 所有下拉式選單、小港 AI 路線選項都使用同一份資料。
 *
 * 提供：
 *   routes               → [{ id, name }] 供下拉選單使用（依 sort_order 排序）
 *   loading              → 載入狀態
 *   getRouteList()       → 取得完整 gdbusRouteOptions 清單
 *   resolveRoute(input)  → 解析使用者輸入，回傳 { valid, routeName, candidates, needSelection }
 *   fetchDirections(name)→ 取得指定路線的方向清單
 *   fetchStops(name)     → 取得指定路線的站牌清單
 */

import { useState, useEffect, useRef } from 'react';
import { base44 } from '@/api/base44Client.js';
import { fuzzyMatchRoute } from '@/lib/routeNormalizer.js';
import { gdbusRouteOptions, findRouteOption } from '@/lib/gdbusRouteOptions.js';

export function useGDBusRoutes() {
  const [routes, setRoutes] = useState([]);
  const [loading, setLoading] = useState(true);
  const _stopCache = useRef({});

  useEffect(() => {
    // 使用靜態清單，不需非同步載入
    setRoutes(gdbusRouteOptions.map(r => ({ id: r.route_display_name, name: r.route_display_name })));
    setLoading(false);
  }, []);

  /** 取得港都客運路線清單（gdbusRouteOptions） */
  const getRouteList = async () => gdbusRouteOptions;

  /**
   * 解析使用者輸入的路線字串
   * @returns {
   *   valid: boolean,
   *   routeName: string|null,    // 唯一比對時有值（route_display_name）
   *   candidates: Array,         // 所有候選路線
   *   needSelection: boolean,    // 需要使用者選擇
   * }
   */
  const resolveRoute = async (userInput) => {
    if (!userInput) return { valid: false, candidates: [], needSelection: false };
    const result = fuzzyMatchRoute(userInput, gdbusRouteOptions);
    if (!result) return { valid: false, candidates: [], needSelection: false };
    if (result.routeName) {
      return { valid: true, routeName: result.routeName, candidates: result.candidates, needSelection: false };
    }
    return { valid: false, routeName: null, candidates: result.candidates, needSelection: true };
  };

  /**
   * 依 route_display_name 查詢 BusStop 站牌資料
   * 支線（有 route_variant）僅用精確 route_name 比對，不回退到主線
   * 主線可回退到 route_original / route_code 比對
   */
  const queryBusStops = async (routeDisplayName) => {
    const option = findRouteOption(routeDisplayName);
    if (!option) return [];
    const isVariant = !!option.route_variant;
    const cacheKey = routeDisplayName;
    if (_stopCache.current[cacheKey]) return _stopCache.current[cacheKey];

    let records = [];
    // 1. 精確 route_name 比對
    try {
      records = await base44.entities.BusStop.filter({ route_name: routeDisplayName });
    } catch { records = []; }

    // 2. 支線：合併主線（route_code）缺少的方向，確保方向下拉顯示完整
    if (isVariant && records.length > 0) {
      try {
        const parentRecords = await base44.entities.BusStop.filter({ route_original: option.route_code, company: '港都客運' });
        const variantDirs = new Set(records.map(r => r.direction_type));
        const parentOnlyDirs = parentRecords.filter(r => !variantDirs.has(r.direction_type));
        records = [...records, ...parentOnlyDirs];
      } catch { /* ignore */ }
    }

    // 3. 主線回退：route_original 比對（支線不回退，避免主線站牌套到支線）
    if (records.length === 0 && !isVariant) {
      try {
        records = await base44.entities.BusStop.filter({ route_original: option.route_code, company: '港都客運' });
      } catch { records = []; }
    }

    // 4. 主線回退：route_name 比對 route_code
    if (records.length === 0 && !isVariant && option.route_code !== routeDisplayName) {
      try {
        records = await base44.entities.BusStop.filter({ route_name: option.route_code });
      } catch { records = []; }
    }

    _stopCache.current[cacheKey] = records;
    return records;
  };

  /**
   * 取得指定路線的方向清單
   * @returns Array<{ directionType, directionName, displayLabel }>
   */
  const fetchDirections = async (routeDisplayName) => {
    if (!routeDisplayName) return [];
    const records = await queryBusStops(routeDisplayName);
    if (!records || records.length === 0) return [];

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
    return Object.values(dirMap).map(dir => {
      let displayLabel = '';
      const rawName = (dir.directionName || '').trim();
      const isGoReturnName = rawName === '去程' || rawName === '回程' || rawName === '返程';
      if (rawName && !isGoReturnName) {
        displayLabel = rawName.startsWith('往') ? rawName : `往${rawName}`;
      } else if (dir.directionLabel) {
        const parts = dir.directionLabel.split('｜');
        const after = parts[parts.length - 1]?.trim();
        if (after?.startsWith('往')) displayLabel = after;
        else if (after && after !== '去程' && after !== '回程' && after !== '返程') displayLabel = `往${after}`;
      }
      return {
        directionType: dir.directionType,
        directionName: dir.directionName,
        displayLabel: displayLabel || '方向資料待補',
      };
    });
  };

  /**
   * 取得指定路線的站牌清單（已排序、去重）
   * @returns Array<string>
   */
  const fetchStops = async (routeDisplayName) => {
    if (!routeDisplayName) return [];
    const records = await queryBusStops(routeDisplayName);
    if (!records || records.length === 0) return [];
    const seen = new Set();
    const stops = [];
    records
      .sort((a, b) => (a.stop_order ?? 999) - (b.stop_order ?? 999))
      .forEach(r => {
        if (r.stop_name && !seen.has(r.stop_name)) { seen.add(r.stop_name); stops.push(r.stop_name); }
      });
    return stops;
  };

  /**
   * 依指定路線 + 方向取得站牌清單（含 stop_order、stop_key，已排序、不合併同名站）
   * 與 fetchStopsByDirection 的差異：不對 stop_name 去重，保留同名不同站序的站牌。
   * 供小港 AI 站牌選項使用，確保同名站牌（如「1 保華站」「67 保華站」）不會被合併。
   * @returns Array<{ stop_order, stop_name, stop_key, is_partial_service, partial_service_note }>
   */
  const fetchStopsByDirectionRaw = async (routeDisplayName, directionType) => {
    if (!routeDisplayName || !directionType) return [];
    const records = await queryBusStops(routeDisplayName);
    if (!records || records.length === 0) return [];
    return records
      .filter(r => (r.direction_type || '未知') === directionType)
      .sort((a, b) => (a.stop_order ?? 999) - (b.stop_order ?? 999))
      .map(r => ({
        stop_order: r.stop_order ?? null,
        stop_name: r.stop_name,
        stop_key: r.stop_key || '',
        is_partial_service: !!r.is_partial_service,
        partial_service_note: r.partial_service_note || '',
      }));
  };

  /**
   * 依指定路線 + 方向取得站牌清單（含 stop_order，已排序、去重）
   * @returns Array<{ stop_order, stop_name }>
   */
  const fetchStopsByDirection = async (routeDisplayName, directionType) => {
    if (!routeDisplayName || !directionType) return [];
    const records = await queryBusStops(routeDisplayName);
    if (!records || records.length === 0) return [];
    const seen = new Set();
    const stops = [];
    records
      .filter(r => (r.direction_type || '未知') === directionType)
      .sort((a, b) => (a.stop_order ?? 999) - (b.stop_order ?? 999))
      .forEach(r => {
        if (r.stop_name && !seen.has(r.stop_name)) {
          seen.add(r.stop_name);
          stops.push({
            stop_order: r.stop_order ?? null,
            stop_name: r.stop_name,
            is_partial_service: !!r.is_partial_service,
            partial_service_note: r.partial_service_note || '',
          });
        }
      });
    return stops;
  };

  return { getRouteList, resolveRoute, fetchDirections, fetchStops, fetchStopsByDirection, fetchStopsByDirectionRaw, routes, loading };
}