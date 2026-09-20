// 固定改道資訊
// 固定週期或固定時段會發生的改道資訊，與臨時改道資訊區隔
// category = 固定改道資訊, change_type = fixed_detour, status = active

export const fixedDetourData = [
  {
    id: 'fd-001',
    detour_date: '星期一',
    route: '69',
    time: '18時至收班',
    detour_route: '原線 → 孔鳳路 → 桂華街 → 德仁路 → 原線',
    affected_stops: '桂林、桂林路、桂林國小站',
    status: '固定實施',
    note: '',
  },
  {
    id: 'fd-002',
    detour_date: '星期二',
    route: '214',
    time: '18時至收班',
    detour_route: '原線 → 草衙一路 → 新衙路 → 新生路 → 原線',
    affected_stops: '德昌路（德昌街）、同安路、鎮中路口、前鎮行政中心站、興仁國中、興仁公園、興仁路站',
    status: '固定實施',
    note: '',
  },
  {
    id: 'fd-003',
    detour_date: '每週四',
    route: '214',
    time: '18時至收班',
    detour_route: '原線 → 草衙一路 → 新衙路 → 新生路 → 原線',
    affected_stops: '德昌路（德昌街）、同安路、鎮中路口、前鎮行政中心站、興仁國中、興仁公園、興仁路站',
    status: '固定實施',
    note: '',
  },
  {
    id: 'fd-004',
    detour_date: '每週四',
    route: '紅2',
    time: '17時至收班',
    detour_route: '原線 → 中心路 → 鳳林路鳳城街 → 鳳華路 → 原線',
    affected_stops: '大林蒲煉油廠、鳳北路、觀音寺、鳳北路口、鳳林國小（鳳林路）、鳳林國小（鳳西街）、鳳源里、鳳西街、大林浦、鳳林宮站',
    status: '固定實施',
    note: '',
  },
  {
    id: 'fd-005',
    detour_date: '每日',
    route: '紅2、紅8',
    time: '15:00～19:00',
    detour_route: '去程：原線 → 右轉店中路 → 右轉店北路 → 右轉立群路 → 左轉沿海一路 → 原線\n返程：原線 → 漢民路直行 → 原線',
    affected_stops: '去程：紹興街站\n返程：小港捷運站',
    status: '固定實施',
    note: '',
  },
];

// 搜尋固定改道資訊（可搜尋路線、改道日期、影響站點、改道路線關鍵字）
export const searchFixedDetour = (keyword) => {
  if (!keyword || !keyword.trim()) return fixedDetourData;
  const kw = keyword.trim().toLowerCase();
  return fixedDetourData.filter((d) => {
    const haystack = [d.route, d.detour_date, d.time, d.detour_route, d.affected_stops, d.status]
      .join(' ')
      .toLowerCase();
    return haystack.includes(kw);
  });
};