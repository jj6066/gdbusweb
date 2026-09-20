// 廣達巴士乘客服務平台 - 範例資料

export const busRoutes = [
  { id: '7', name: '7路' },
  { id: '12', name: '12路' },
  { id: '29', name: '29路' },
  { id: '36', name: '36路' },
  { id: '39', name: '39路' },
  { id: '50', name: '五福幹線50路' },
  { id: '52', name: '52路' },
  { id: '88', name: '建國幹線88路' },
  { id: '205', name: '中華幹線205路' },
  { id: '214', name: '214路' },
  { id: '217A', name: '217A路' },
  { id: '218', name: '內惟幹線218路' },
  { id: '218B', name: '218B路' },
  { id: '219', name: '219路' },
  { id: '245', name: '245路' },
  { id: '紅1', name: '紅1路' },
  { id: '紅27', name: '紅27路' },
  { id: '紅70', name: '紅70路' },
  { id: '紅71', name: '紅71路' },
  { id: '紅73', name: '紅73路' },
  { id: '橘1', name: '橘1路' },
  { id: '黃2B', name: '黃2B路' },
];

export const busArrivals = [
  { routeId: '101', direction: '往大學校區', nextArrival: '3分鐘', vehicleId: 'GD-1042', location: '第5-6站之間', lastUpdated: '10秒前', status: 'on-time', alternativeRoutes: ['305', '510'] },
  { routeId: '101', direction: '往中央車站', nextArrival: '8分鐘', vehicleId: 'GD-1038', location: '第12站', lastUpdated: '25秒前', status: 'on-time', alternativeRoutes: ['510'] },
  { routeId: '202', direction: '往市政府', nextArrival: '12分鐘', vehicleId: 'GD-2015', location: '第8-9站之間', lastUpdated: '15秒前', status: 'delayed', delay: '5分鐘', alternativeRoutes: ['408'] },
  { routeId: '202', direction: '往機場航廈', nextArrival: '6分鐘', vehicleId: 'GD-2023', location: '第18站', lastUpdated: '5秒前', status: 'on-time', alternativeRoutes: [] },
  { routeId: '305', direction: '往科技園區', nextArrival: '1分鐘', vehicleId: 'GD-3007', location: '即將到站', lastUpdated: '3秒前', status: 'on-time', alternativeRoutes: ['101'] },
  { routeId: '408', direction: '往購物中心', nextArrival: '18分鐘', vehicleId: 'GD-4011', location: '第3站', lastUpdated: '30秒前', status: 'delayed', delay: '8分鐘', alternativeRoutes: ['202'] },
  { routeId: '510', direction: '往中央車站', nextArrival: '5分鐘', vehicleId: 'GD-5019', location: '第14-15站之間', lastUpdated: '12秒前', status: 'on-time', alternativeRoutes: ['101'] },
  { routeId: '612', direction: '往南醫院', nextArrival: '22分鐘', vehicleId: 'GD-6003', location: '第2站', lastUpdated: '45秒前', status: 'cancelled', alternativeRoutes: ['408', '510'] },
];

export const serviceAlerts = [
  { id: 1, type: 'delay', route: '202', title: '202路班車誤點', message: '因中正路道路施工，202路目前誤點5至10分鐘，請旅客耐心等候。', time: '2小時前', severity: 'warning' },
  { id: 2, type: 'cancellation', route: '612', title: '612路部分停駛', message: '612路因水管破裂，北公園至中央大道路段暫停服務，預計下午4點恢復。', time: '1小時前', severity: 'error' },
  { id: 3, type: 'route-change', route: '305', title: '305路臨時改道', message: '305路改經橡樹街行駛，松樹大道及榆樹路站暫時遷移，請注意候車位置。', time: '3小時前', severity: 'info' },
  { id: 4, type: 'stop-change', route: '101', title: '站牌遷移公告', message: '101路「圖書館」站因人行道修繕，暫時北移50公尺，請旅客注意。', time: '5小時前', severity: 'info' },
];

export const sampleCases = [
  { caseId: 'CS-2026-001', category: '班車誤點', route: '202', date: '2026-06-01', status: 'replied', description: '公車在市政府站誤點20分鐘。', timeline: [
    { status: '已受理', date: '2026-06-01 10:30', note: '案件已受理並登錄。' },
    { status: '已分配', date: '2026-06-01 11:00', note: '已分配至營運團隊。' },
    { status: '審查中', date: '2026-06-02 09:15', note: '正與路線調度中心進行調查。' },
    { status: '已回覆', date: '2026-06-03 14:00', note: '對於造成的不便深感抱歉。此次誤點係因道路施工所致，我們已調整班次時刻。' },
  ]},
  { caseId: 'CS-2026-002', category: '駕駛服務態度', route: '101', date: '2026-06-03', status: 'under-review', description: '駕駛拒絕為輪椅乘客放下踏板。', timeline: [
    { status: '已受理', date: '2026-06-03 16:45', note: '案件已受理並登錄。' },
    { status: '已分配', date: '2026-06-03 17:00', note: '已分配至駕駛督導部門。' },
    { status: '審查中', date: '2026-06-04 10:00', note: '正在調閱監視器影像並約談相關駕駛。' },
  ]},
  { caseId: 'CS-2026-003', category: '票卡扣款問題', route: '408', date: '2026-06-05', status: 'received', description: '上車刷卡時被重複扣款。', timeline: [
    { status: '已受理', date: '2026-06-05 08:20', note: '案件已受理並登錄。' },
  ]},
];

export const lostItems = [
  { id: 1, item: '黑色皮夾', type: '錢包／皮夾', route: '101', foundDate: '2026-06-04', location: '中央車站失物招領處', description: '黑色對折皮夾，內側壓有英文縮寫字樣。', contact: '請致電 07-366-1986 或至各站服務處洽詢。', claimed: false, image_url: '/assets/base44-backup/placeholder.png' },
  { id: 2, item: '深藍色折疊雨傘', type: '雨傘', route: '305', foundDate: '2026-06-03', location: '科技園區總站服務處', description: '海軍藍折疊傘，黑色握把附繫繩，傘布為深藍色。', contact: '請致電 07-366-1986 或至各站服務處洽詢。', claimed: false, image_url: '/assets/base44-backup/placeholder.pnge952981f8_.png' },
  { id: 3, item: '學生證', type: '證件／卡片', route: '101', foundDate: '2026-06-05', location: '中央車站失物招領處', description: '大學學生證，卡面為藍色，姓名及學號已遮蔽，請持相關資料至服務處認領。', contact: '請致電 07-366-1986 或至各站服務處洽詢。', claimed: false, image_url: '/assets/base44-backup/placeholder.pngb89354c8f_.png' },
  { id: 4, item: '紅色後背包', type: '包包', route: '202', foundDate: '2026-06-02', location: '機場航廈服務處', description: '紅色登山後背包，左側袋有水壺夾層，背帶有調節扣。', contact: '請致電 07-366-1986 或至各站服務處洽詢。', claimed: true, image_url: 'https://images.unsplash.com/photo-1548036328-c9fa89d128fa?w=400&h=400&fit=crop' },
  { id: 5, item: '銀色細框眼鏡', type: '眼鏡', route: '510', foundDate: '2026-06-05', location: '東郊調度站', description: '銀色細框近視眼鏡，方形大框造型，鏡腳有矽膠防滑套。', contact: '請致電 07-366-1986 或至各站服務處洽詢。', claimed: false, image_url: '/assets/base44-backup/placeholder.png34f65de99_.png' },
  { id: 6, item: '白色 USB-C 充電線', type: '電子產品', route: '408', foundDate: '2026-06-04', location: '購物中心總站', description: '白色 USB-C to USB-C 充電線，線長約 2 米，兩端接頭完整。', contact: '請致電 07-366-1986 或至各站服務處洽詢。', claimed: false, image_url: '/assets/base44-backup/placeholder.pngda419227a_usb-c.png' },
  { id: 7, item: '黑色皮質鑰匙圈（附鑰匙）', type: '鑰匙', route: '88', foundDate: '2026-06-06', location: '建國幹線88路終點站服務處', description: '黑色皮質鑰匙圈，附三支鑰匙及一個汽車遙控鑰匙。', contact: '請致電 07-366-1986 或至各站服務處洽詢。', claimed: false, image_url: '/assets/base44-backup/placeholder.png3e0f0cd79_.png' },
  { id: 8, item: '黑色棒球帽', type: '衣物', route: '50', foundDate: '2026-06-06', location: '五福幹線50路終點站服務處', description: '全黑棉質棒球帽，帽沿無圖案，帽圍調節扣完整。', contact: '請致電 07-366-1986 或至各站服務處洽詢。', claimed: false, image_url: '/assets/base44-backup/placeholder.png4a65100f4_.png' },
];

export const announcements = [
  {
    id: 1,
    tag: '路線資訊',
    tagColor: 'bg-blue-100 text-blue-700',
    title: '217A、218B、39、245路 軍校路站不停靠',
    message: '115年06月15日(週一)起，配合南向軍校路站位南遷，217A路、218B路、39路、245路去程軍校路站不再停靠，請改由前後站點搭乘，造成不便敬請見諒。如有行車問題，請撥打 (07)366-1986。',
    date: '115/06/12',
  },
  {
    id: 2,
    tag: '改道資訊',
    tagColor: 'bg-amber-100 text-amber-700',
    title: '7路 樹德科技大學(校區)站不停靠',
    message: '115年06月13日(週六)06:00至15:00止，受校園管制影響，7路全路線不停靠樹德科技大學(校區)站，請改利用校外站點搭乘。實際改道方式依現場管制為主，如有行車問題，請撥打 (07)366-1986。',
    date: '115/06/10',
  },
  {
    id: 3,
    tag: '路線資訊',
    tagColor: 'bg-blue-100 text-blue-700',
    title: '29路 假日部分班次調整為區間車',
    message: '115年06月06日(週六)起，29路配合勤務需求假日部分班次由主線調整為區間車，詳見時刻表，敬請提早候車。如有行車問題，請撥打 (07)366-1986。',
    date: '115/06/01',
  },
  {
    id: 4,
    tag: '路線資訊',
    tagColor: 'bg-blue-100 text-blue-700',
    title: '紅1路 發車時刻調整',
    message: '115年05月25日(週一)起，紅1路配合近期路況調整部分發車時刻與站站時刻表，詳見時刻表，敬請提早候車。如有行車問題，請撥打 (07)366-1986。',
    date: '115/05/19',
  },
  {
    id: 5,
    tag: '改道資訊',
    tagColor: 'bg-amber-100 text-amber-700',
    title: '建國林森路口 西向站位不停靠',
    message: '即日起，受工程影響，36、建國幹線88、中華幹線205、內惟幹線218、紅27路之「建國林森路口」西向站位不停靠，請改利用前後站點。如有行車問題，請撥打 (07)366-1986。',
    date: '115/05/14',
  },
  {
    id: 6,
    tag: '路線資訊',
    tagColor: 'bg-emerald-100 text-emerald-700',
    title: '52路 假日狗狗友善公車試辦',
    message: '115年05月01日(週五)起，52路假日部分班次試辦狗狗友善公車。免裝籠，只要牽繫繩就可上車；一人限帶一位毛小孩，請隨身攜帶清潔用品維護車內整潔。如有行車問題，請撥打 (07)366-1986。',
    date: '115/04/24',
  },
];

export const routeAlerts = [
  // 最新消息
  {
    id: 101,
    category: '最新消息',
    date: '115/06/12',
    title: '217A、218B、39、245路 軍校路站不停靠',
    message: '115年06月15日(週一)起，配合南向軍校路站位南遷，217A路、218B路、39路、245路去程軍校路站不再停靠，請改由前後站點搭乘，造成不便敬請見諒。\n如有行車問題，請撥打 (07)366-1986，謝謝。',
  },
  {
    id: 102,
    category: '最新消息',
    date: '115/06/10',
    title: '7路 樹德科技大學(校區)站不停靠',
    message: '115年06月13日(週六)06:00至15:00止，受校園管制影響，7路全路線不停靠樹德科技大學(校區)站，請改利用校外站點搭乘。\n實際改道方式依現場管制為主，恢復停靠配合實際管制時間。\n如有行車問題，請撥打 (07)366-1986，謝謝。',
  },
  {
    id: 103,
    category: '最新消息',
    date: '115/06/01',
    title: '29路 假日部分班次調整為區間車',
    message: '115年06月06日(週六)起，29路配合勤務需求假日部分班次由主線調整為區間車，詳見時刻表，敬請提早候車。\n如有行車問題，請撥打 (07)366-1986，謝謝。',
  },
  // 改道資訊
  {
    id: 201,
    category: '改道資訊',
    date: '115/06/10',
    title: '7路 樹德科技大學(校區)站暫時不停靠',
    message: '115年06月13日(週六)06:00至15:00止，受校園管制影響，7路全路線不停靠樹德科技大學(校區)站。\n請改利用校外站點搭乘，造成不便敬請見諒。\n實際改道方式依現場管制為主，恢復停靠配合實際管制時間。\n如有行車問題，請撥打 (07)366-1986，謝謝。',
  },
  {
    id: 202,
    category: '改道資訊',
    date: '115/05/14',
    title: '建國林森路口 西向站位不停靠',
    message: '即日起，受工程影響，以下路線有站位不停靠的情形：\n影響路線：36、建國幹線88、中華幹線205、內惟幹線218、紅27\n影響站位：建國林森路口 西向站位\n請改利用前後站點，造成不便敬請見諒。\n如有行車問題，請撥打 (07)366-1986，謝謝。',
  },
  {
    id: 203,
    category: '改道資訊',
    date: '115/05/04',
    title: '紅70、71、73路 因活動管制不停靠部分站位',
    message: '115年05月07日(週四)18:00起至115年05月10日(週日)08:00止，受籃籗會活動影響：\n紅70路：不停靠 岡山農工(河華路)、牧人館 等2站\n紅71路：不停靠 牧人館站\n紅73路：不停靠 柳橋西路、樂安醫院、育英路 等3站\n115年05月09日(週六)12:00起至收班，橘1延駛：不停靠 山海宮、慈德宮 等2站\n造成不便敬請見諒。\n如有行車問題，請撥打 (07)366-1986，謝謝。',
  },
  // 路線資訊
  {
    id: 301,
    category: '路線資訊',
    date: '115/06/12',
    title: '217A、218B、39、245路 去程軍校路站不停靠',
    message: '115年06月15日(週一)起，配合南向軍校路站位南遷，217A路、218B路、39路、245路去程軍校路站不再停靠，請改由前後站點搭乘，造成不便敬請見諒。\n如有行車問題，請撥打 (07)366-1986，謝謝。',
  },
  {
    id: 302,
    category: '路線資訊',
    date: '115/06/01',
    title: '29路 假日部分班次調整為區間車',
    message: '115年06月06日(週六)起，29路配合勤務需求假日部分班次由主線調整為區間車，詳見時刻表，敬請提早候車。\n如有行車問題，請撥打 (07)366-1986，謝謝。',
  },
  {
    id: 303,
    category: '路線資訊',
    date: '115/05/19',
    title: '紅1路 發車時刻調整',
    message: '115年05月25日(週一)起，紅1路配合近期路況調整部分發車時刻與站站時刻表，詳見時刻表，敬請提早候車。\n如有行車問題，請撥打 (07)366-1986，謝謝。',
  },
  {
    id: 304,
    category: '路線資訊',
    date: '115/05/15',
    title: '中華幹線205路 站站時刻表調整',
    message: '115年05月18日(週一)起，中華幹線205路配合近期路況調整站站時刻表，詳見時刻表，敬請提早候車。\n如有行車問題，請撥打 (07)366-1986，謝謝。',
  },
  {
    id: 305,
    category: '路線資訊',
    date: '115/05/08',
    title: '建國幹線88路 班次及時刻表異動',
    message: '115年05月11日(週一)起，建國幹線88路發車班次部分異動並配合近期路況調整站站時刻表，詳見時刻表，敬請提早候車。\n如有行車問題，請撥打 (07)366-1986，謝謝。',
  },
  {
    id: 306,
    category: '路線資訊',
    date: '115/04/24',
    title: '五福幹線50路、紅1路 路線及班次調整',
    message: '115年05月01日(週五)起，五福幹線50路發車班次部分異動並配合近期路況調整站站時刻表，敬請提早候車。\n115年05月01日(週五)起，紅1路調整發車站點為小港站、調整行駛路線與發車時刻，敬請提早候車。\n配合長期工程，西向民眾服務站不停靠，12路延駛與黃2B調整行駛路線。\n如有行車問題，請撥打 (07)366-1986，謝謝。',
  },
  {
    id: 307,
    category: '路線資訊',
    date: '115/04/15',
    title: '內惟幹線218路、219路 班次調整',
    message: '115年04月20日(週一)起，因人力因素配合運力檢討，內惟幹線218路、219路調整發車班次，詳見時刻表，敬請提早候車。\n如有行車問題，請撥打 (07)366-1986，謝謝。',
  },
  {
    id: 308,
    category: '路線資訊',
    date: '115/04/07',
    title: '214路 班次調整',
    message: '115年04月13日(週一)起，因人力因素配合運力檢討，214路調整發車班次，詳見時刻表，敬請提早候車。\n如有行車問題，請撥打 (07)366-1986，謝謝。',
  },
  // 活動資訊
  {
    id: 401,
    category: '活動資訊',
    date: '115/04/24',
    title: '52路 假日狗狗友善公車試辦',
    message: '115年05月01日(週五)起，52路假日部分班次試辦狗狗友善公車。\n☞ 免裝籠，只要牽繫繩就可上車\n☞ 一人限帶一位毛小孩，請隨身攜帶清潔用品，維護車內整潔\n詳細搭乘規範請參閱：高雄市狗狗友善公車乘車規範\n如有行車問題，請撥打 (07)366-1986，謝謝。',
  },
];

// CP: 公車服務問題類別
export const cpCategories = [
  '司機服務態度',
  '危險駕駛',
  '未依站停靠',
  '過站不停',
  '班車誤點',
  '班車未發車',
  '車內環境問題',
  '車輛設備異常',
  '路線或站牌資訊錯誤',
  '其他公車服務問題',
];

// LB: 低地板公車申請類別
export const lbCategories = [
  '預約低地板公車',
  '輪椅乘客搭乘需求',
  '無障礙乘車需求',
  '低地板公車未依需求提供',
  '其他無障礙服務需求',
];

// LF: 遺失物通報類別
export const lfCategories = [
  '遺失物通報',
  '查詢遺失物',
  '補充遺失物資料',
  '領回遺失物',
];

// RF: 票卡與扣款問題類別
export const rfCategories = [
  '重複扣款',
  '扣款金額異常',
  '忘記下車感應',
  '票卡被鎖卡',
  '票卡退費',
  '學生票優惠異常',
  '敬老卡、博愛卡扣款異常',
  '電子票證感應異常',
  '其他票卡問題',
];

// 保留向後相容
export const problemCategories = cpCategories;

export const cardTypes = [
  '一卡通 (iPASS)',
  '悠遊卡',
  'icash 2.0',
  '數位學生證',
  '敬老卡',
  '博愛卡',
  '博愛陪伴卡',
  '不確定票卡種類',
];

export const ticketIssueTypes = rfCategories;

export const itemTypes = [
  '全部類別',
  '錢包／皮夾',
  '包包',
  '雨傘',
  '電子產品',
  '證件／卡片',
  '眼鏡',
  '衣物',
  '鑰匙',
  '其他',
];

export const busStops = [
  '中央車站', '圖書館', '市政府', '大學校區', '機場航廈',
  '港灣區', '科技園區', '舊城區', '購物中心', '東郊',
  '北公園', '南醫院', '松樹大道', '橡樹街', '榆樹路',
  '市場廣場', '河濱公園', '體育館', '博物館區', '會議中心',
];