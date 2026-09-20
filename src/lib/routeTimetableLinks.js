// 站場資訊營運路線官方時刻表連結（首頁與內頁共用同一份邏輯）
// 資料來源：時刻表連結總覽.xlsx（source = gdbus_official, status = active）
// 匯入筆數：80，匯入成功：80，重複跳過：0，無效連結：0

const BASE = 'http://www.gdbus.com.tw/route/timemap/';

// [路線顯示名稱, 時刻表檔名]
const RAW_ENTRIES = [
  ['6', '6.htm'],
  ['6(建南路發車)', '6.htm'],
  ['7A', '7.htm'],
  ['7C', '7c.htm'],
  ['7D', '7d.htm'],
  ['12', '12.htm'],
  ['12延駛飛機路', '12.htm'],
  ['29', '29.htm'],
  ['29區間車', '29.htm'],
  ['30', '30.htm'],
  ['35', '35.htm'],
  ['36', '36.htm'],
  ['38A', '38.htm'],
  ['38B(去繞鼓山三路)', '38.htm'],
  ['38C(返繞鼓山三路)', '38.htm'],
  ['39', '39.htm'],
  ['50 五福幹線', '50.htm'],
  ['52A', '52.htm'],
  ['52C', '52.htm'],
  ['53', '53.htm'],
  ['56A', '56.htm'],
  ['56B', '56.htm'],
  ['63北', '63N.htm'],
  ['63南', '63S.htm'],
  ['69A 小港幹線', '69.htm'],
  ['69B 小港幹線（繞駛明鳳）', '69.htm'],
  ['69C 小港幹線（繞駛學明）', '69.htm'],
  ['70A 三多幹線（部分延駛澄清湖）', '70.htm'],
  ['70B 三多幹線（延駛鎮州路）', '70.htm'],
  ['70D三多幹線（延駛仁美）', '70.htm'],
  ['73', '73.htm'],
  ['81', '81.htm'],
  ['88建國幹線', '88.htm'],
  ['88建國幹線延駛', '88.htm'],
  ['205中華幹線', '205.htm'],
  ['214', '214.htm'],
  ['217A 新昌幹線', '217.htm'],
  ['217B 新昌幹線', '217.htm'],
  ['217D 新昌幹線（高應大發車）', '217.htm'],
  ['217E 新昌幹線（大華里發車）', '217.htm'],
  ['218A 內惟幹線', '218.htm'],
  ['218B 內惟幹線（繞駛合群社區）', '218.htm'],
  ['219A', '219.htm'],
  ['219B', '219.htm'],
  ['245', '245.htm'],
  ['紅1', 'r1.htm'],
  ['紅1（延駛中鋼公司）', 'r1.htm'],
  ['紅1區間', 'r1.htm'],
  ['紅2', 'r2.htm'],
  ['紅3 林園幹線', 'r3.htm'],
  ['紅3 林園幹線延駛', 'r3.htm'],
  ['紅3 中芸接駁線', 'r3.htm'],
  ['紅3鳳林接駁線', 'r3.htm'],
  ['紅5', 'r5.htm'],
  ['紅6', 'r6.htm'],
  ['紅8A', 'r8.htm'],
  ['紅8B(去繞昭明)', 'r8.htm'],
  ['紅8C(返繞昭明)', 'r8.htm'],
  ['紅8E', 'r8.htm'],
  ['紅9旗津幹線', 'r9.htm'],
  ['紅21', 'r21.htm'],
  ['紅27', 'r27.htm'],
  ['紅57', 'r57.htm'],
  ['紅57區間車', 'r571.htm'],
  ['紅70A', 'r70.htm'],
  ['紅70B(延駛隆後宮)', 'r70.htm'],
  ['紅71A', 'r71.htm'],
  ['紅71B1', 'r71.htm'],
  ['紅71B2', 'r71.htm'],
  ['紅71C', 'r71.htm'],
  ['紅71D', 'r71.htm'],
  ['紅73A', 'r73.htm'],
  ['紅73C', 'r73.htm'],
  ['橘1', 'o1.htm'],
  ['橘1延', 'o1.htm'],
  ['橘8', 'o8.htm'],
  ['黃2 果貿公園接駁車', 'y2.htm'],
  ['黃2A(部分繞駛圓山飯店)', 'y2.htm'],
  ['黃2B', 'y2.htm'],
  ['黃2C', 'y2.htm'],
];

const normalize = (s) =>
  String(s).trim().toLowerCase().replace(/\s/g, '').replace(/（/g, '(').replace(/）/g, ')');

const ENTRIES = RAW_ENTRIES.map(([route, file]) => ({ route: normalize(route), url: BASE + file }));

const EXACT_MAP = {};
for (const e of ENTRIES) {
  if (!EXACT_MAP[e.route]) EXACT_MAP[e.route] = e.url;
}

// 取得路線官方時刻表連結，比對順序：
// 1. 完全相同
// 2. 幹線(代碼) 形式：拆出幹線名 + 代碼，比對同時包含兩者的資料
// 3. 去除結尾括號註記後比對（例：紅6（代駛）→ 紅6）
// 4. 基礎路線 + 單一英文字母後綴（例：7→7A、38→38A、紅8→紅8A）
// 5. 輸入為某筆資料的前綴（例：紅57區間 → 紅57區間車）
// 6. 某筆資料為輸入的前綴（例：63北環 → 63北）
export const getRouteTimetableUrl = (input) => {
  const n = normalize(input);
  if (!n) return null;

  if (EXACT_MAP[n]) return EXACT_MAP[n];

  const m = n.match(/^(.+幹線)\((.+)\)$/);
  if (m) {
    const name = m[1];
    const code = m[2];
    const hit = ENTRIES.find((e) => e.route.includes(code) && e.route.includes(name));
    if (hit) return hit.url;
  }

  const stripped = n.replace(/\(.*\)$/, '');
  if (stripped && stripped !== n && EXACT_MAP[stripped]) return EXACT_MAP[stripped];

  const baseLetter = ENTRIES.find(
    (e) => e.route.length === n.length + 1 && e.route.startsWith(n) && /[a-z]/.test(e.route.slice(-1))
  );
  if (baseLetter) return baseLetter.url;

  // 5. 輸入為某筆資料的前綴（例：紅57區間 → 紅57區間車），取最長命中避免誤抓
  const prefixHit = ENTRIES.filter((e) => e.route.startsWith(n) && e.route !== n)
    .sort((a, b) => b.route.length - a.route.length)[0];
  if (prefixHit) return prefixHit.url;

  // 6. 某筆資料為輸入的前綴（例：63北環 → 63北），取最長命中避免誤抓（例：63北環 不應命中 6）
  const inputPrefixHit = ENTRIES.filter((e) => n.startsWith(e.route) && e.route !== n)
    .sort((a, b) => b.route.length - a.route.length)[0];
  if (inputPrefixHit) return inputPrefixHit.url;

  // 中華幹線(205) 變體相容：中華幹線(205) / 中華幹線 205 / 205中華幹線 / 205 中華幹線
  if (n.includes('中華幹線') && n.includes('205')) return BASE + '205.htm';

  return null;
};