// 統一公告資料來源
// 每則公告包含完整欄位：id, slug, title, category, publish_date, sort_date, summary, content, image_urls, status, is_published
// 首頁「最新公告」只顯示最新 5 則；其餘公告保留在 /route-alerts 公告總覽頁查詢

const rocToIsoDate = (rocDate) => {
  const parts = rocDate.split('/');
  if (parts.length !== 3) return rocDate;
  const year = parseInt(parts[0], 10) + 1911;
  return `${year}-${parts[1].padStart(2, '0')}-${parts[2].padStart(2, '0')}`;
};

export const allAnnouncements = [
  // ── 本次新增公告（最新）──
  {
    id: 'ann-2026-0801-001',
    slug: 'fengshan-transfer-station-adjustment-1150801',
    title: '鳳山轉運站（捷運大東站）公車路線／站位調整',
    category: '路線資訊',
    publish_date: '115/08/01',
    sort_date: '2026-08-01',
    summary: '115年08月01日（週日）起，鳳山轉運站（捷運大東站）搭乘站位調整至光遠路上，配合此次調整，建國幹線88路更改為保華站發車，橘8路調整行駛路線，班次皆有所調整，詳見下方路線圖與時刻表，敬請提早候車。',
    content: '115年08月01日（週日）起，鳳山轉運站（捷運大東站）搭乘站位調整至光遠路上，配合此次調整，建國幹線88路更改為保華站發車，橘8路調整行駛路線，班次皆有所調整，詳見下方路線圖與時刻表，敬請提早候車。\n\n若有行車問題，請撥打（07）366-1986，謝謝。',
    image_urls: [
      '/assets/base44-backup/placeholder.png0dde9fe4e_2026-08-03124223.png',
      '/assets/base44-backup/placeholder.png83c3f7c33_2026-08-03124255.png',
    ],
    external_links: [],
    status: 'active',
    is_published: true,
  },
  {
    id: 'ann-2026-0730-001',
    slug: 'xiaogang-main-line-69-schedule-1150801',
    title: '小港幹線69路 1150801起時刻表',
    category: '路線資訊',
    publish_date: '115/07/30',
    sort_date: '2026-07-30',
    summary: '115年08月01日（週日）起，小港幹線69路配合近期路況調整站站時刻表，平常日部分發車時刻有所調整，詳見時刻表，敬請提早候車。',
    content: '115年08月01日（週日）起，小港幹線69路配合近期路況調整站站時刻表，平常日部分發車時刻有所調整，詳見時刻表，敬請提早候車。\n\n若有行車問題，請撥打（07）366-1986，謝謝。',
    image_urls: [],
    external_links: [{ url: 'http://www.gdbus.com.tw/route/timemap/0new/1150801/69.htm', label: '查看69路完整時刻表' }],
    status: 'active',
    is_published: true,
  },
  {
    id: 'ann-2026-0730-002',
    slug: 'red-8-schedule-1150801',
    title: '紅8路 1150801起時刻表',
    category: '路線資訊',
    publish_date: '115/07/30',
    sort_date: '2026-07-30',
    summary: '紅8路配合近期路況調整站站時刻表，詳見時刻表，敬請提早候車。',
    content: '紅8路配合近期路況調整站站時刻表，詳見時刻表，敬請提早候車。\n\n若有行車問題，請撥打（07）366-1986，謝謝。',
    image_urls: [],
    external_links: [{ url: 'http://www.gdbus.com.tw/route/timemap/0new/1150801/r8.htm', label: '查看紅8路完整時刻表' }],
    status: 'active',
    is_published: true,
  },
  {
    id: 'ann-2026-0729-001',
    slug: 'neiwei-main-line-218-housheng-li-stop',
    title: '內惟幹線218路新增「厚生里」站點',
    category: '路線資訊',
    publish_date: '115/07/29',
    sort_date: '2026-07-29',
    summary: '內惟幹線218路新增「厚生里」站點，歡迎多加利用。',
    content: '內惟幹線218路新增「厚生里」站點，歡迎多加利用。',
    image_urls: ['/assets/base44-backup/placeholder.png535dfe910_2026-08-03124154.png'],
    external_links: [{ url: 'http://www.gdbus.com.tw/route/timemap/0new/1150801/218.htm', label: '查看218路完整時刻表' }],
    status: 'active',
    is_published: true,
  },

  // ── 既有公告（路線資訊）──
  {
    id: 'ann-301',
    slug: '217a-218b-39-245-junxiao-road-stop-1150612',
    title: '217A、218B、39、245路 去程軍校路站不停靠',
    category: '路線資訊',
    publish_date: '115/06/12',
    sort_date: '2026-06-12',
    summary: '115年06月15日(週一)起，配合南向軍校路站位南遷，217A路、218B路、39路、245路去程軍校路站不再停靠，請改由前後站點搭乘，造成不便敬請見諒。',
    content: '115年06月15日(週一)起，配合南向軍校路站位南遷，217A路、218B路、39路、245路去程軍校路站不再停靠，請改由前後站點搭乘，造成不便敬請見諒。\n如有行車問題，請撥打 (07)366-1986，謝謝。',
    image_urls: [],
    status: 'active',
    is_published: true,
  },
  {
    id: 'ann-302',
    slug: 'route-29-holiday-shuttle-1150601',
    title: '29路 假日部分班次調整為區間車',
    category: '路線資訊',
    publish_date: '115/06/01',
    sort_date: '2026-06-01',
    summary: '115年06月06日(週六)起，29路配合勤務需求假日部分班次由主線調整為區間車，詳見時刻表，敬請提早候車。',
    content: '115年06月06日(週六)起，29路配合勤務需求假日部分班次由主線調整為區間車，詳見時刻表，敬請提早候車。\n如有行車問題，請撥打 (07)366-1986，謝謝。',
    image_urls: [],
    status: 'active',
    is_published: true,
  },
  {
    id: 'ann-303',
    slug: 'red-1-departure-time-adjust-1150519',
    title: '紅1路 發車時刻調整',
    category: '路線資訊',
    publish_date: '115/05/19',
    sort_date: '2026-05-19',
    summary: '115年05月25日(週一)起，紅1路配合近期路況調整部分發車時刻與站站時刻表，詳見時刻表，敬請提早候車。',
    content: '115年05月25日(週一)起，紅1路配合近期路況調整部分發車時刻與站站時刻表，詳見時刻表，敬請提早候車。\n如有行車問題，請撥打 (07)366-1986，謝謝。',
    image_urls: [],
    status: 'active',
    is_published: true,
  },
  {
    id: 'ann-304',
    slug: 'route-205-schedule-adjust-1150515',
    title: '中華幹線205路 站站時刻表調整',
    category: '路線資訊',
    publish_date: '115/05/15',
    sort_date: '2026-05-15',
    summary: '115年05月18日(週一)起，中華幹線205路配合近期路況調整站站時刻表，詳見時刻表，敬請提早候車。',
    content: '115年05月18日(週一)起，中華幹線205路配合近期路況調整站站時刻表，詳見時刻表，敬請提早候車。\n如有行車問題，請撥打 (07)366-1986，謝謝。',
    image_urls: [],
    status: 'active',
    is_published: true,
  },
  {
    id: 'ann-305',
    slug: 'route-88-schedule-change-1150508',
    title: '建國幹線88路 班次及時刻表異動',
    category: '路線資訊',
    publish_date: '115/05/08',
    sort_date: '2026-05-08',
    summary: '115年05月11日(週一)起，建國幹線88路發車班次部分異動並配合近期路況調整站站時刻表，詳見時刻表，敬請提早候車。',
    content: '115年05月11日(週一)起，建國幹線88路發車班次部分異動並配合近期路況調整站站時刻表，詳見時刻表，敬請提早候車。\n如有行車問題，請撥打 (07)366-1986，謝謝。',
    image_urls: [],
    status: 'active',
    is_published: true,
  },
  {
    id: 'ann-306',
    slug: 'route-50-red1-adjust-1150424',
    title: '五福幹線50路、紅1路 路線及班次調整',
    category: '路線資訊',
    publish_date: '115/04/24',
    sort_date: '2026-04-24',
    summary: '115年05月01日(週五)起，五福幹線50路發車班次部分異動並配合近期路況調整站站時刻表；紅1路調整發車站點為小港站、調整行駛路線與發車時刻，敬請提早候車。',
    content: '115年05月01日(週五)起，五福幹線50路發車班次部分異動並配合近期路況調整站站時刻表，敬請提早候車。\n115年05月01日(週五)起，紅1路調整發車站點為小港站、調整行駛路線與發車時刻，敬請提早候車。\n配合長期工程，西向民眾服務站不停靠，12路延駛與黃2B調整行駛路線。\n如有行車問題，請撥打 (07)366-1986，謝謝。',
    image_urls: [],
    status: 'active',
    is_published: true,
  },
  {
    id: 'ann-307',
    slug: 'route-218-219-schedule-adjust-1150415',
    title: '內惟幹線218路、219路 班次調整',
    category: '路線資訊',
    publish_date: '115/04/15',
    sort_date: '2026-04-15',
    summary: '115年04月20日(週一)起，因人力因素配合運力檢討，內惟幹線218路、219路調整發車班次，詳見時刻表，敬請提早候車。',
    content: '115年04月20日(週一)起，因人力因素配合運力檢討，內惟幹線218路、219路調整發車班次，詳見時刻表，敬請提早候車。\n如有行車問題，請撥打 (07)366-1986，謝謝。',
    image_urls: [],
    status: 'active',
    is_published: true,
  },
  {
    id: 'ann-308',
    slug: 'route-214-schedule-adjust-1150407',
    title: '214路 班次調整',
    category: '路線資訊',
    publish_date: '115/04/07',
    sort_date: '2026-04-07',
    summary: '115年04月13日(週一)起，因人力因素配合運力檢討，214路調整發車班次，詳見時刻表，敬請提早候車。',
    content: '115年04月13日(週一)起，因人力因素配合運力檢討，214路調整發車班次，詳見時刻表，敬請提早候車。\n如有行車問題，請撥打 (07)366-1986，謝謝。',
    image_urls: [],
    status: 'active',
    is_published: true,
  },

  // ── 既有公告（改道資訊）──
  {
    id: 'ann-201',
    slug: 'route-7-shude-campus-stop-1150610',
    title: '7路 樹德科技大學(校區)站暫時不停靠',
    category: '改道資訊',
    publish_date: '115/06/10',
    sort_date: '2026-06-10',
    summary: '115年06月13日(週六)06:00至15:00止，受校園管制影響，7路全路線不停靠樹德科技大學(校區)站，請改利用校外站點搭乘。',
    content: '115年06月13日(週六)06:00至15:00止，受校園管制影響，7路全路線不停靠樹德科技大學(校區)站。\n請改利用校外站點搭乘，造成不便敬請見諒。\n實際改道方式依現場管制為主，恢復停靠配合實際管制時間。\n如有行車問題，請撥打 (07)366-1986，謝謝。',
    image_urls: [],
    status: 'active',
    is_published: true,
  },
  {
    id: 'ann-202',
    slug: 'jianguo-linsen-west-stop-1150514',
    title: '建國林森路口 西向站位不停靠',
    category: '改道資訊',
    publish_date: '115/05/14',
    sort_date: '2026-05-14',
    summary: '即日起，受工程影響，36、建國幹線88、中華幹線205、內惟幹線218、紅27路之「建國林森路口」西向站位不停靠，請改利用前後站點。',
    content: '即日起，受工程影響，以下路線有站位不停靠的情形：\n影響路線：36、建國幹線88、中華幹線205、內惟幹線218、紅27\n影響站位：建國林森路口 西向站位\n請改利用前後站點，造成不便敬請見諒。\n如有行車問題，請撥打 (07)366-1986，謝謝。',
    image_urls: [],
    status: 'active',
    is_published: true,
  },
  {
    id: 'ann-203',
    slug: 'red-70-71-73-activity-stop-1150504',
    title: '紅70、71、73路 因活動管制不停靠部分站位',
    category: '改道資訊',
    publish_date: '115/05/04',
    sort_date: '2026-05-04',
    summary: '115年05月07日(週四)18:00起至115年05月10日(週日)08:00止，受籃籗會活動影響，紅70、71、73路部分站位不停靠。',
    content: '115年05月07日(週四)18:00起至115年05月10日(週日)08:00止，受籃籗會活動影響：\n紅70路：不停靠 岡山農工(河華路)、牧人館 等2站\n紅71路：不停靠 牧人館站\n紅73路：不停靠 柳橋西路、樂安醫院、育英路 等3站\n115年05月09日(週六)12:00起至收班，橘1延駛：不停靠 山海宮、慈德宮 等2站\n造成不便敬請見諒。\n如有行車問題，請撥打 (07)366-1986，謝謝。',
    image_urls: [],
    status: 'active',
    is_published: true,
  },

  // ── 既有公告（活動資訊）──
  {
    id: 'ann-401',
    slug: 'route-52-dog-friendly-bus-1150424',
    title: '52路 假日狗狗友善公車試辦',
    category: '活動資訊',
    publish_date: '115/04/24',
    sort_date: '2026-04-24',
    summary: '115年05月01日(週五)起，52路假日部分班次試辦狗狗友善公車。免裝籠，只要牽繫繩就可上車；一人限帶一位毛小孩。',
    content: '115年05月01日(週五)起，52路假日部分班次試辦狗狗友善公車。\n☞ 免裝籠，只要牽繫繩就可上車\n☞ 一人限帶一位毛小孩，請隨身攜帶清潔用品，維護車內整潔\n詳細搭乘規範請參閱：高雄市狗狗友善公車乘車規範\n如有行車問題，請撥打 (07)366-1986，謝謝。',
    image_urls: [],
    status: 'active',
    is_published: true,
  },
];

// 依日期由新到舊排序
export const getSortedAnnouncements = () => {
  return [...allAnnouncements].sort((a, b) => {
    const dateA = a.sort_date || rocToIsoDate(a.publish_date);
    const dateB = b.sort_date || rocToIsoDate(b.publish_date);
    return dateB.localeCompare(dateA);
  });
};

// 取得最新 N 則（首頁用）
export const getLatestAnnouncements = (n = 5) => {
  return getSortedAnnouncements().slice(0, n);
};

// 依 slug 查詢單則公告（詳細頁用）
export const getAnnouncementBySlug = (slug) => {
  return allAnnouncements.find(a => a.slug === slug);
};