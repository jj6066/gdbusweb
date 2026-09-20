/**
 * 共用個資遮蔽函式
 * 僅用於前台顯示層（案件查詢追蹤、忘記案件編號候選清單、小港 AI 案件進度）。
 * 後台管理員與資料庫保留完整原始資料，本模組不會修改任何原始資料。
 */

const M = '＊';
const rep = (n) => M.repeat(Math.max(0, n));

function escapeRegExp(s) {
  return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * 電話遮蔽
 * 手機 0912345678 → 0912＊＊＊678
 * 市話 073661986  → 07＊＊＊1986
 */
export function maskPhone(phone) {
  if (phone == null || phone === '') return '未提供';
  const p = String(phone).replace(/\D/g, '');
  if (p.length === 0) return '未提供';
  if (p.length >= 10) return p.slice(0, 4) + rep(3) + p.slice(-3);
  if (p.length >= 8) return p.slice(0, 2) + rep(p.length - 6) + p.slice(-4);
  if (p.length <= 3) return rep(p.length);
  return p.slice(0, 2) + rep(p.length - 3) + p.slice(-1);
}

/**
 * 身分證遮蔽
 * 完整 A123456789 → A1＊＊＊＊6789
 * 後四碼 6789    → ＊＊89
 */
export function maskIdNumber(id) {
  if (!id) return '';
  const s = String(id).trim();
  if (s.length === 0) return '';
  if (s.length <= 4) return rep(Math.max(s.length - 2, 2)) + s.slice(-2);
  return s.slice(0, 2) + rep(s.length - 6) + s.slice(-4);
}

/**
 * 票卡號碼／交易序號遮蔽
 * 長度 > 6：前 3 碼 + 後 3 碼，中間全遮蔽
 * 156123456789596 → 156＊＊＊＊＊＊＊＊＊596
 * 長度 <= 6：至少遮蔽中間 2 碼
 */
export function maskCardNumber(card) {
  if (!card) return '';
  const s = String(card).trim();
  if (s.length === 0) return '';
  if (s.length > 6) return s.slice(0, 3) + rep(s.length - 6) + s.slice(-3);
  if (s.length <= 2) return rep(s.length);
  if (s.length === 3) return s.slice(0, 1) + rep(1) + s.slice(-1);
  return s.slice(0, 1) + rep(s.length - 2) + s.slice(-1);
}

/**
 * 生日遮蔽
 * 1990/05/22 → 1990/＊＊/＊＊
 * 079/05/22  → 079/＊＊/＊＊
 * MMDD 0522   → ＊＊22
 */
export function maskBirthday(date) {
  if (!date) return '';
  const s = String(date).trim();
  if (s.length === 0) return '';
  if (/^\d{4}$/.test(s)) return rep(2) + s.slice(-2);
  const m = s.match(/^(\d{2,4})[\/\-](\d{1,2})[\/\-](\d{1,2})$/);
  if (m) return `${m[1]}/${rep(2)}/${rep(2)}`;
  if (s.length <= 4) return rep(s.length);
  const half = Math.ceil(s.length / 2);
  return s.slice(0, half) + rep(s.length - half);
}

/**
 * Email 遮蔽
 * example123@gmail.com → ex＊＊＊23@gmail.com
 */
export function maskEmail(email) {
  if (!email) return '';
  const s = String(email).trim();
  const at = s.indexOf('@');
  if (at < 0) return s;
  const local = s.slice(0, at);
  const domain = s.slice(at);
  if (local.length <= 2) return rep(local.length) + domain;
  if (local.length <= 4) return local.slice(0, 1) + rep(local.length - 2) + local.slice(-1) + domain;
  return local.slice(0, 2) + rep(local.length - 4) + local.slice(-2) + domain;
}

/**
 * 金額遮蔽（描述中金額關鍵字附近的數字 → ＊＊）
 * 扣款金額：60 → 扣款金額：＊＊
 * 被扣 30 元  → 被扣 ＊＊ 元
 * 退款15元    → 退款＊＊元
 * 補扣 15     → 補扣 ＊＊
 */
const AMOUNT_KEYWORDS = ['扣款金額', '交易金額', '金額', '票價', '被扣', '扣了', '退款', '補扣'];
export function maskAmountsInText(text) {
  if (!text) return text;
  const re = new RegExp('(' + AMOUNT_KEYWORDS.map(escapeRegExp).join('|') + ')([：:\\s]*)\\d+(\\s*元?)', 'g');
  return String(text).replace(re, (_m, kw, sep, unit) => kw + sep + '＊＊' + unit);
}

/**
 * 描述內敏感資訊遮蔽
 * 套用順序：金額 → Email → 身分證 → 長數字(票卡/交易序號) → 手機 → 市話 → 生日
 * 案件編號（CP-YYYYMMDD-三碼）不會被誤遮蔽。
 */
export function maskSensitiveInText(text) {
  if (!text) return text;
  let s = String(text);
  s = maskAmountsInText(s);
  s = s.replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, (e) => maskEmail(e));
  s = s.replace(/\b[A-Z]\d{9}\b/g, (e) => maskIdNumber(e));
  s = s.replace(/\d{12,}/g, (e) => maskCardNumber(e));
  s = s.replace(/09\d{8}/g, (e) => maskPhone(e));
  s = s.replace(/0\d{1,2}-?\d{6,8}/g, (e) => maskPhone(e));
  s = s.replace(/\d{2,4}[\/\-]\d{1,2}[\/\-]\d{1,2}/g, (e) => maskBirthday(e));
  return s;
}

/**
 * 案件編號遮蔽（僅用於忘記案件編號候選清單）
 * CP-20260828-001 → CP-20260828-***
 * 正常案件查詢追蹤中案件編號完整顯示，不使用此函式。
 */
export function maskCaseNumber(cn) {
  if (!cn) return '—';
  const s = String(cn);
  if (s.length <= 3) return rep(s.length);
  return s.slice(0, -3) + '***';
}

/**
 * 整筆案件前台遮蔽（回傳副本，不修改原始資料）
 * case_number 保持完整；路線、站牌、狀態、日期等公開營運資訊不遮蔽。
 */
export function maskCaseForPublic(caseData) {
  if (!caseData) return caseData;
  return {
    ...caseData,
    contact_phone: maskPhone(caseData.contact_phone),
    contact_email: maskEmail(caseData.contact_email),
    card_number: maskCardNumber(caseData.card_number),
    id_last_four: maskIdNumber(caseData.id_last_four),
    birthday_four_digits: maskBirthday(caseData.birthday_four_digits),
    description: maskSensitiveInText(caseData.description),
    reply_message: maskSensitiveInText(caseData.reply_message),
    note: maskSensitiveInText(caseData.note),
  };
}