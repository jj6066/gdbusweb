import {base44} from '@/api/base44Client.js';
/**
 * fareMatrix.js
 * 共用函式：依路線、上下車站查詢段數（一段票 / 兩段票）
 * 資料來源：RouteFareMatrix entity（可擴充多路線）
 */
// ── Base44 SDK 已移除 - 檢查本地緩存的費率表資料 ─────────────────
// 在本地開發模式，我們使用預設/種子費率表數據而非外部 SDK

// ── 站名標準化 ──────────────────────────────────────────────
export function normalizeStopName(name) {
  if (!name) return '';
  return name
    .trim()
    .replace(/\s+/g, '')
    .replace(/（/g, '(')
    .replace(/）/g, ')')
    .replace(/，/g, ',')
    .replace(/。/g, '')
    .toLowerCase();
}

/**
 * 站名比對（嚴格模式）
 *
 * 比對原則：
 *   1. 全形/半形轉換
 *   2. 括號格式統一（（）→ ()）
 *   3. 去除前後空白
 *   4. 標點差異處理（，→ , 。→ 空字串）
 *   5. 格式標準化後「完全相符」才算比對成功
 *
 * 不可以自動合併不同站牌：
 *   - 加昌站 ≠ 加昌路
 *   - XX站 ≠ XX路
 *   - XX路口 ≠ XX站
 *   - 括號內容不同的同名站（如 高師大燕巢校區(致理大樓) ≠ 高師大燕巢校區(歸燕食巢)）也不可合併
 *
 * 相似但不完全相同的站名會標記 needs_review，僅供人工確認，不自動替代。
 */
export function fuzzyMatchStop(input, candidates) {
  const norm = normalizeStopName(input);

  // 1. 格式標準化後完全相符 → 確定比對成功
  const exact = candidates.find(c => normalizeStopName(c) === norm);
  if (exact) return { matched: [exact], ambiguous: false, needsReview: false };

  // 2. 不完全相符 → 偵測相似站名僅供人工確認（不自動合併）
  const stripParen = s => s.replace(/\(.*?\)/g, '');
  const inputBase = normalizeStopName(stripParen(input));
  const similar = candidates.filter(c => {
    const cn = normalizeStopName(c);
    if (cn === norm) return false; // 已在 step 1 處理
    const candBase = normalizeStopName(stripParen(c));
    if (!inputBase || !candBase || inputBase.length < 2) return false;
    // 去括號主體相同或包含關係 → 視為「相似」，但不自動合併
    return inputBase === candBase || candBase.includes(inputBase) || inputBase.includes(candBase);
  });

  return {
    matched: [],
    ambiguous: false,
    needsReview: similar.length > 0,
    reviewCandidates: similar,
  };
}

// ── 路線識別：支援已匯入三角費率表的所有路線 ─────────────────
const ROUTE_ALIASES = {
  '6': ['6', '6路', '6路環狀線', '6環狀線', '六路', '六路環狀線'],
  '35': ['35', '35路', '35路環狀線', '35環狀線'],
  '30': ['30', '30路', '30路環狀線', '30環狀線'],
  '29': ['29', '29路', '29路環狀線', '29環狀線'],
  '29區間車': ['29區間車', '29區間'],
  '12': ['12', '12路', '12路環狀線', '12環狀線'],
  '12延駛飛機路': ['12延駛飛機路', '12延駛', '12飛機路'],
  '7D': ['7D', '7D路'],
  '7C': ['7C', '7C路'],
  '7A': ['7A', '7A路'],
  '36': ['36', '36路', '36路環狀線', '36環狀線'],
  '38A': ['38A', '38A路'],
  '38B': ['38B', '38B路'],
  '38C': ['38C', '38C路'],
  '39': ['39', '39路', '39路環狀線', '39環狀線'],
  '50五福幹線': ['50五福幹線', '50', '50路', '五福幹線', '50五福幹線'],
  '69A小港幹線': ['69A小港幹線', '69A', '69A路', '小港幹線'],
  '69B小港幹線_繞駛明鳳': ['69B小港幹線_繞駛明鳳', '69B', '69B路', '69B明鳳', '69B繞駛明鳳'],
  '69C小港幹線_繞駛學明': ['69C小港幹線_繞駛學明', '69C', '69C路', '69C學明', '69C繞駛學明'],
  '70A三多幹線_部分延駛澄清湖': ['70A三多幹線_部分延駛澄清湖', '70A', '70A路', '70A三多幹線', '三多幹線'],
  '70B三多幹線_延駛鎮州路': ['70B三多幹線_延駛鎮州路', '70B', '70B路', '70B三多幹線'],
  '70D': ['70D', '70D路', '70D三多幹線', '70D三多幹線(延駛仁美)', '70D 三多幹線（延駛仁美）', '三多幹線延駛仁美'],
  '73': ['73', '73路'],
  '63': ['63', '63路'],
  '63北': ['63北', '63北路', '63北'],
  '63南': ['63南', '63南路', '63南'],
  '88延駛': ['88延駛', '88延駛建國幹線', '88(延駛)', '建國幹線延駛'],
  '黃2果嶺公園接駁線': ['黃2果嶺公園接駁線', '黃2', '黃2路', '果嶺公園接駁車', '黃2果嶺公園接駁車'],
  '205': ['205', '205路', '205路環狀線'],
  '214': ['214', '214路', '214路環狀線'],
  '217A': ['217A', '217A路'],
  '217B': ['217B', '217B路'],
  '217D': ['217D', '217D路'],
  '217E': ['217E', '217E路'],
  '218A': ['218A', '218A路'],
  '218B': ['218B', '218B路'],
  '219A': ['219A', '219A路'],
  '219B': ['219B', '219B路'],
  '245': ['245', '245路', '245路環狀線'],
  '紅1': ['紅1', '紅1路'],
  '紅1(延駛中鋼公司)': ['紅1(延駛中鋼公司)', '紅1延駛中鋼', '紅1延駛'],
  '紅1區間車': ['紅1區間車', '紅1區間'],
  '紅2': ['紅2', '紅2路'],
  '紅3林園幹線': ['紅3林園幹線', '紅3', '紅3路', '紅3林園'],
  '紅3林園幹線延駛': ['紅3林園幹線延駛', '紅3延駛', '紅3林園延駛'],
  '紅3鳳林接駁線': ['紅3鳳林接駁線', '紅3鳳林接駁', '紅3鳳林'],
  '紅3中芸接駁線': ['紅3中芸接駁線', '紅3中芸接駁', '紅3中芸'],
  '紅5': ['紅5', '紅5路'],
  '紅6': ['紅6', '紅6路', 'R6', 'red6'],
  '紅8A': ['紅8A', '紅8A路'],
  '紅8B(去繞昭明)': ['紅8B(去繞昭明)', '紅8B', '紅8B路', '紅8B去繞昭明'],
  '紅8C(返繞昭明)': ['紅8C(返繞昭明)', '紅8C', '紅8C路', '紅8C返繞昭明'],
  '紅8E': ['紅8E', '紅8E路'],
  '紅9A旗津幹線': ['紅9A旗津幹線', '紅9A', '紅9A路', '紅9旗津幹線', '旗津幹線'],
  '紅21': ['紅21', '紅21路'],
  '紅27': ['紅27', '紅27路'],
  '紅57': ['紅57', '紅57路'],
  '紅57區間車': ['紅57區間車', '紅57區間'],
  '紅70A': ['紅70A', '紅70A路'],
  '紅70B_延駛隆后宮': ['紅70B_延駛隆后宮', '紅70B', '紅70B延駛隆后宮', '紅70B隆后宮', '紅70B(延駛隆后宮)'],
  '紅71A': ['紅71A', '紅71A路'],
  '紅71B1': ['紅71B1', '紅71B1路'],
  '紅71B2': ['紅71B2', '紅71B2路'],
  '紅71C': ['紅71C', '紅71C路'],
  '紅71D': ['紅71D', '紅71D路'],
};

export function resolveRouteId(routeInput) {
  const norm = (routeInput || '').trim().replace(/\s+/g, '');
  // 第一輪：精確比對（避免「紅21」被「紅2」的包含比對誤匹配）
  for (const [id, aliases] of Object.entries(ROUTE_ALIASES)) {
    if (aliases.some(a => a === norm)) {
      return id;
    }
  }
  // 第二輪：包含比對（模糊搜尋回退）
  for (const [id, aliases] of Object.entries(ROUTE_ALIASES)) {
    if (aliases.some(a => norm.includes(a) || a.includes(norm))) {
      return id;
    }
  }
  return null;
}

// ── 主查詢函式 ──────────────────────────────────────────────
/**
 * getFareSegmentByStops(routeInput, originInput, destinationInput)
 *
 * 回傳：
 * {
 *   route_name, route_display_name, operator,
 *   origin_stop_name, destination_stop_name,
 *   full_fare_amount, fare_segment_count, fare_segment_label,
 *   fare_check_result, fare_check_reason,
 *   fare_rule_source,
 *   status: 'matched' | 'no_data' | 'needs_review' | 'no_route'
 *   review_candidates?: string[]
 *   needs_review_type?: 'origin' | 'destination'
 * }
 */
export async function getFareSegmentByStops(routeInput, originInput, destinationInput) {
  let routeId = resolveRouteId(routeInput);

  // 回退：直接用輸入作為 route_id 查詢（支援未列在 ROUTE_ALIASES 但已匯入的路線）
  if (!routeId) {
    try {
      const direct = await base44.entities.RouteFareMatrix.filter({ route_id: routeInput, fare_data_status: 'active' });
      if (direct.length > 0) routeId = routeInput;
    } catch { /* ignore */ }
  }

  if (!routeId) {
    return {
      status: 'no_route',
      fare_check_result: 'no_data',
      fare_check_reason: `目前三角費率表資料正在重新整理，暫時無法直接判斷此區間是一段票或兩段票。您仍可以建立票卡問題案件，由客服人員協助查詢。`,
    };
  }

  // 紅6：全程一段票，不論上下車站
  if (routeId === '紅6') {
    return {
      status: 'matched',
      route_name: '紅6',
      route_display_name: '紅6',
      operator: '港都客運',
      origin_stop_name: originInput,
      destination_stop_name: destinationInput,
      full_fare_amount: 15,
      fare_segment_count: 1,
      fare_segment_label: '一段票',
      fare_check_result: 'likely_one_section',
      fare_check_reason: `紅6路全程採一段票收費，不論上下車站，全票基準為 15 元。`,
      fare_rule_source: '港都客運紅6路全程一段票',
    };
  }

  // 從 entity 撈出該路線所有站對站資料
  let records = [];
  try {
    records = await base44.entities.RouteFareMatrix.filter({
      route_id: routeId,
      fare_data_status: 'active',
    });
  } catch (e) {
    return {
      status: 'no_data',
      fare_check_result: 'no_data',
      fare_check_reason: '查詢票價資料時發生錯誤，無法判斷段數。',
    };
  }

  if (!records || records.length === 0) {
    return {
      status: 'no_data',
      fare_check_result: 'no_data',
      fare_check_reason: `目前三角費率表資料正在重新整理，暫時無法直接判斷此區間是一段票或兩段票。您仍可以建立票卡問題案件，由客服人員協助查詢。`,
    };
  }

  // 取出所有站名清單
  const allStops = Array.from(new Set([
    ...records.map(r => r.origin_stop_name),
    ...records.map(r => r.destination_stop_name),
  ]));

  // 站名比對（嚴格模式：格式標準化後完全相符才算比對成功，不自動合併不同站牌）
  const originMatch = fuzzyMatchStop(originInput, allStops);
  const destMatch = fuzzyMatchStop(destinationInput, allStops);

  // 上車站：無完全相符
  if (originMatch.matched.length === 0) {
    if (originMatch.needsReview) {
      return {
        status: 'needs_review',
        needs_review_type: 'origin',
        review_candidates: originMatch.reviewCandidates,
        fare_check_result: 'no_data',
        fare_check_reason: `上車站「${originInput}」與三角費率表中的站名相似但不完全相同（如：${originMatch.reviewCandidates.join('、')}），需人工確認，暫不自動判斷段數。您仍可以送出票卡問題案件，由客服人員協助查詢。`,
      };
    }
    return {
      status: 'no_data',
      fare_check_result: 'no_data',
      fare_check_reason: `目前三角費率表中找不到完全相符的上車站「${originInput}」，無法直接判斷一段票或兩段票。這可能是費率表資料尚未完整，或站名需要人工確認。您仍可以送出票卡問題案件，由客服人員協助查詢。`,
    };
  }

  // 下車站：無完全相符
  if (destMatch.matched.length === 0) {
    if (destMatch.needsReview) {
      return {
        status: 'needs_review',
        needs_review_type: 'destination',
        review_candidates: destMatch.reviewCandidates,
        fare_check_result: 'no_data',
        fare_check_reason: `下車站「${destinationInput}」與三角費率表中的站名相似但不完全相同（如：${destMatch.reviewCandidates.join('、')}），需人工確認，暫不自動判斷段數。您仍可以送出票卡問題案件，由客服人員協助查詢。`,
      };
    }
    return {
      status: 'no_data',
      fare_check_result: 'no_data',
      fare_check_reason: `目前三角費率表中找不到完全相符的下車站「${destinationInput}」，無法直接判斷一段票或兩段票。這可能是費率表資料尚未完整，或站名需要人工確認。您仍可以送出票卡問題案件，由客服人員協助查詢。`,
    };
  }

  const originName = originMatch.matched[0];
  const destName = destMatch.matched[0];

  // 查詢對應票價（對稱表，兩個方向都查）
  const record = records.find(r =>
    (r.origin_stop_name === originName && r.destination_stop_name === destName) ||
    (r.origin_stop_name === destName && r.destination_stop_name === originName)
  );

  if (!record) {
    return {
      status: 'no_data',
      route_name: routeId,
      route_display_name: `${routeId} 路環狀線`,
      origin_stop_name: originName,
      destination_stop_name: destName,
      fare_check_result: 'no_data',
      fare_check_reason: `目前三角費率表尚未找到 ${originName} 至 ${destName} 的完全相符站對站資料，無法直接判斷一段票或兩段票。您仍可以送出票卡問題案件，由客服人員協助查詢。`,
    };
  }

  const seg = record.fare_segment_count;
  const label = record.fare_segment_label;
  const amount = record.full_fare_amount;
  const source = record.fare_rule_source || `港都客運 ${routeId}路三角費率表`;
  const displayName = record.route_display_name || `${routeId} 路環狀線`;

  // fallback：若 fare_segment_count 為 null，依 full_fare_amount 判斷（15→1，30→2）
  const resolvedSeg = seg != null ? seg : (amount === 30 ? 2 : amount === 15 ? 1 : null);
  const resolvedLabel = label || (resolvedSeg === 2 ? '兩段票' : resolvedSeg === 1 ? '一段票' : null);

  let result, reason;
  if (resolvedSeg === 2) {
    result = 'possible_two_section';
    reason = `依據 ${displayName}站對站全票三角費率表，${originName} 至 ${destName} 的全票基準為 ${amount} 元，因此初步判斷為兩段票。`;
  } else if (resolvedSeg === 1) {
    result = 'likely_one_section';
    reason = `依據 ${displayName}站對站全票三角費率表，${originName} 至 ${destName} 的全票基準為 ${amount} 元，因此初步判斷為一段票。`;
  } else {
    result = 'no_data';
    reason = `此站對站區間票價資料待確認，無法直接判斷段數。`;
  }

  return {
    status: 'matched',
    route_name: record.route_name,
    route_display_name: displayName,
    operator: record.operator || '港都客運',
    origin_stop_name: originName,
    destination_stop_name: destName,
    full_fare_amount: amount,
    fare_segment_count: resolvedSeg,
    fare_segment_label: resolvedLabel,
    fare_check_result: result,
    fare_check_reason: reason,
    fare_rule_source: source,
  };
}

/**
 * buildFareSegmentCaseDesc(fareResult, issueType)
 * 生成案件描述中的段數初步判斷摘要段落
 */
export function buildFareSegmentCaseDesc(fareResult, issueType) {
  if (!fareResult || fareResult.status === 'no_route') return '';
  const { route_display_name, origin_stop_name, destination_stop_name, fare_segment_label, full_fare_amount, fare_check_reason, fare_rule_source } = fareResult;
  if (fareResult.status === 'no_data' || fareResult.status === 'needs_review') {
    return `系統已嘗試依三角費率表進行初步確認，但目前尚未找到此站對站區間的完全相符資料，無法直接判斷一段票或兩段票。${fareResult.fare_check_reason || ''}`;
  }
  return `系統已依${route_display_name}站對站三角費率表進行初步判斷：上車站為${origin_stop_name}，下車站為${destination_stop_name}。依全票三角費率表，此區間全票基準為 ${full_fare_amount} 元，初步判斷為${fare_segment_label}。${issueType ? `乘客反映${issueType}，` : ''}乘客仍選擇建立票卡問題案件，請客服人員協助查詢實際刷卡紀錄、卡種與交易資料。（資料來源：${fare_rule_source || '港都客運三角費率表'}）`;
}