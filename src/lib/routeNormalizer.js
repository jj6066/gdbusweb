/**
 * 港都客運路線標準化與模糊比對工具
 * 支援：紅57 / R57 / red57 / 橘1 / O1 / 黃2 / Y2 / 50路 / 五福幹線 / 205中華幹線 等
 * 支援支線、區間車、延駛、去繞、返繞等多版本比對
 *
 * routeList 格式（gdbusRouteOptions）：
 *   { route_option_id, route_code, route_display_name, route_group, route_variant, operator, sort_order, aliases }
 */

// ── 顏色前綴標準化（統一轉成中文前綴）──────────────────────
const COLOR_PATTERNS = [
  { re: /^(紅|RED|R)(\d)/i,    prefix: '紅' },
  { re: /^(橘|ORANGE|O)(\d)/i, prefix: '橘' },
  { re: /^(黃|YELLOW|Y)(\d)/i, prefix: '黃' },
  { re: /^(藍|BLUE|BL)(\d)/i,  prefix: '藍' },
  { re: /^(綠|GREEN|GR)(\d)/i, prefix: '綠' },
  { re: /^(紫|PURPLE|P)(\d)/i, prefix: '紫' },
];

// ── 幹線名稱 → 路線號碼對應（使用者只輸入幹線名時用來反查）──
const TRUNK_LINE_MAP = {
  '五福幹線': '50',
  '建國幹線': '88',
  '中華幹線': '205',
  '小港幹線': '69',
  '內惟幹線': '218',
  '三多幹線': '70',
  '林園幹線': '紅3',
  '旗津幹線': '紅9',
  '新昌幹線': '217',
};

// ── 全形數字轉半形 ─────────────────────────────────────────
const toHalfWidth = (str) =>
  str.replace(/[０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xFEE0));

/**
 * normalizeRouteInput(input)
 * 將各種使用者輸入格式統一成可比對的標準字串。
 */
export function normalizeRouteInput(input) {
  if (!input) return '';
  let s = input.trim();
  s = toHalfWidth(s);
  s = s.replace(/\u3000/g, ' ');
  s = s.replace(/\s+/g, ' ').trim();

  // 先嘗試幹線名稱純文字反查
  for (const [name, num] of Object.entries(TRUNK_LINE_MAP)) {
    if (s === name) return num;
  }

  s = s.replace(/\s+/g, '');
  s = s.replace(/([路號])$/, '');
  s = s.toUpperCase();

  // 顏色前綴標準化
  for (const { re, prefix } of COLOR_PATTERNS) {
    const m = s.match(re);
    if (m) {
      s = prefix + s.slice(m[1].length);
      break;
    }
  }

  return s;
}

// ── 工具：取得 route_display_name 的精簡比對鍵 ──
const displayKey = (r) => (r.route_display_name || '').replace(/\s+/g, '').toUpperCase();
const codeKey = (r) => (r.route_code || '').replace(/\s+/g, '').toUpperCase();
const groupKey = (r) => (r.route_group || '').replace(/\s+/g, '').toUpperCase();

// ── 去括號比對（用於支線關鍵字比對）──
const stripParens = (s) => s.replace(/[()（）]/g, '');

/**
 * fuzzyMatchRoute(input, routeList)
 *
 * 從 gdbusRouteOptions 清單中找出最吻合 input 的路線。
 *
 * 回傳：
 *   { routeName: string, candidates: [...] }   → 唯一比對（routeName = route_display_name）
 *   { routeName: null,   candidates: [...] }   → 多筆，需使用者選擇
 *   null                                        → 完全找不到
 */
export function fuzzyMatchRoute(input, routeList) {
  if (!input || !routeList?.length) return null;

  const norm = normalizeRouteInput(input);
  const normUpper = norm.toUpperCase();
  const rawUpper = input.trim().toUpperCase();
  const normStripped = stripParens(normUpper);

  // ── 1. 完全精確比對 route_display_name ──
  const exact = routeList.find(r => displayKey(r) === normUpper || r.route_display_name === input.trim());
  if (exact) return { routeName: exact.route_display_name, candidates: [exact] };

  // ── 2. 別名完全比對 ──
  const aliasMatch = routeList.filter(r =>
    r.aliases?.some(a => {
      const aNorm = normalizeRouteInput(a).toUpperCase();
      return aNorm === normUpper || a.toUpperCase() === rawUpper;
    })
  );
  if (aliasMatch.length === 1) return { routeName: aliasMatch[0].route_display_name, candidates: aliasMatch };
  if (aliasMatch.length > 1) return { routeName: null, candidates: aliasMatch };

  // ── 3. route_code 完全比對（多筆 → 需選擇）──
  const codeExact = routeList.filter(r => codeKey(r) === normUpper);
  if (codeExact.length === 1) return { routeName: codeExact[0].route_display_name, candidates: codeExact };
  if (codeExact.length > 1) return { routeName: null, candidates: codeExact };

  // ── 4. route_group 完全比對（例如「217」比對 group「217」）──
  const groupExact = routeList.filter(r => groupKey(r) === normUpper);
  if (groupExact.length === 1) return { routeName: groupExact[0].route_display_name, candidates: groupExact };
  if (groupExact.length > 1) return { routeName: null, candidates: groupExact };

  // ── 5. 輸入以 route_code 開頭 + 變體文字（例如「70B延駛鎮州路」以「70B」開頭）──
  const codePrefixMatches = routeList.filter(r => {
    const c = codeKey(r);
    return c.length > 0 && c.length < normUpper.length && normUpper.startsWith(c);
  });
  if (codePrefixMatches.length >= 1) {
    // 用剩餘文字比對 route_display_name（去括號去空白）
    const narrowed = codePrefixMatches.filter(r => {
      const d = stripParens(displayKey(r));
      const remaining = stripParens(normUpper.slice(codeKey(r).length));
      if (!remaining) return false;
      return d.includes(remaining) || remaining.includes(stripParens(r.route_variant || '').toUpperCase());
    });
    if (narrowed.length === 1) return { routeName: narrowed[0].route_display_name, candidates: narrowed };
    if (narrowed.length > 1) return { routeName: null, candidates: narrowed };
    // 無法縮小，回傳所有 code 前綴比對
    return { routeName: null, candidates: codePrefixMatches };
  }

  // ── 6. route_code 前綴比對（例如「217」是「217A」的前綴）──
  const codeStartsWith = routeList.filter(r => {
    const c = codeKey(r);
    return c.startsWith(normUpper) || normUpper.startsWith(c);
  });
  if (codeStartsWith.length === 1) return { routeName: codeStartsWith[0].route_display_name, candidates: codeStartsWith };
  if (codeStartsWith.length > 1) return { routeName: null, candidates: codeStartsWith };

  // ── 7. route_group 前綴比對 ──
  const groupStartsWith = routeList.filter(r => {
    const g = groupKey(r);
    return g.startsWith(normUpper) || normUpper.startsWith(g);
  });
  if (groupStartsWith.length === 1) return { routeName: groupStartsWith[0].route_display_name, candidates: groupStartsWith };
  if (groupStartsWith.length > 1) return { routeName: null, candidates: groupStartsWith };

  // ── 8. 幹線名稱包含比對 ──
  for (const [trunkName] of Object.entries(TRUNK_LINE_MAP)) {
    if (normUpper.includes(trunkName.toUpperCase()) || input.includes(trunkName)) {
      const trunkMatches = routeList.filter(r => r.route_display_name.includes(trunkName));
      if (trunkMatches.length === 1) return { routeName: trunkMatches[0].route_display_name, candidates: trunkMatches };
      if (trunkMatches.length > 1) return { routeName: null, candidates: trunkMatches };
    }
  }

  // ── 9. 通用包含比對（display_name 去括號後比對）──
  const partialMatch = routeList.filter(r => {
    const d = displayKey(r);
    const dStripped = stripParens(d);
    return d.includes(normUpper) || normUpper.includes(d)
      || dStripped.includes(normStripped) || normStripped.includes(dStripped);
  });
  if (partialMatch.length === 1) return { routeName: partialMatch[0].route_display_name, candidates: partialMatch };
  if (partialMatch.length > 1) return { routeName: null, candidates: partialMatch };

  // ── 10. 原始輸入包含比對 ──
  const rawMatch = routeList.filter(r => {
    const d = displayKey(r);
    return d.includes(rawUpper) || rawUpper.includes(d);
  });
  if (rawMatch.length === 1) return { routeName: rawMatch[0].route_display_name, candidates: rawMatch };
  if (rawMatch.length > 1) return { routeName: null, candidates: rawMatch };

  return null;
}