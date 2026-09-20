// 客服案件建立輔助函式 - Base44 SDK 脫離版
// 在本地開發模式，使用 localStorage 中的模擬資料而非外部 SDK

/**
 * 案件類型標籤
 */
const CASE_TYPE_LABELS = {
  CP: '公車服務問題',
  LB: '低地板公車申請',
  LF: '遺失物通報',
  RF: '票卡問題',
};

/**
 * 建立客服案件
 *
 在本地開發模式，使用 localStorage 中的模擬 ServiceCase 資料庫建立新案件。
 真實部署時應改用雲端後端 API（如 Supabase、Firebase 等）。
 *
 * @param {Object} caseData - 案件資料
 * @param {string} caseData.case_type - 案件類型代碼 CP/LB/LF/RF
 * @param {string} [caseData.case_source] - 案件來源 manual_form/ai_chat/backend
 * @param {string} [caseData.case_number] - 指定案件編號（後台手動輸入時用）；未提供則自動產生
 * @param {string} caseData.contact_name - 聯絡姓名
 * @param {string} caseData.contact_phone - 聯絡電話
 * @param {string} [caseData.contact_email] - 聯絡信箱（選填）
 * @param {string} [caseData.route] - 路線
 * @param {string} [caseData.category] - 問題類別
 * @param {string} [caseData.issue_subtype] - 問題子類型
 * @param {string} [caseData.description] - 案件說明
 * @param {string} [caseData.incident_date] - 事件日期
 * @param {string} [caseData.incident_time] - 事件時間
 * @param {string} [caseData.bus_direction] - 行駛方向
 * @param {string} [caseData.bus_direction_label] - 行駛方向顯示文字
 * @param {string} [caseData.boarding_stop] - 上車站
 * @param {string} [caseData.alighting_stop] - 下車站
 * @param {string} [caseData.card_type] - 票卡種類
 * @param {string} [caseData.card_number] - 卡片號碼
 * @param {string} [caseData.card_registration_type] - 票卡記名狀態 registered/anonymous/unknown
 * @param {string} [caseData.id_last_four] - 身分證後四碼
 * @param {string} [caseData.birthday_four_digits] - 生日四碼 MMDD
 * @param {string} [caseData.lost_item_name] - 遺失物名稱
 * @param {string} [caseData.lost_item_feature] - 遺失物特徵
 * @param {string} [caseData.accessibility_need] - 無障礙需求
 * @param {string} [caseData.note] - 內部備註
 * @param {string} [caseData.created_by_admin_name] - 後台建立者名稱
 * @param {Array} [caseData.attachments] - 附件陣列
 * @returns {{case_number: string, case_id: string}} 建立結果，包含案件編號與 ID
 */
export async function createCustomerCase(caseData) {
  const {
    case_type,
    case_source = 'manual_form',
    contact_name,
    contact_phone,
    case_number: providedNumber,
    ...rest
  } = caseData;

  if (!case_type) throw new Error('case_type 為必填欄位');
  if (!contact_name?.trim()) throw new Error('聯絡姓名為必填欄位');
  if (!contact_phone?.trim()) throw new Error('聯絡電話為必填欄位');

  const basePayload = {
    case_type,
    case_type_label: CASE_TYPE_LABELS[case_type] || case_type,
    case_source,
    status: '已收到案件',
    contact_name: contact_name.trim(),
    contact_phone: contact_phone.trim(),
    ...rest,
  };

  // 檢查是否提供了特定的案件編號
  if (providedNumber) {
    const case_number = providedNumber.trim();
    // 在本地模式下檢查 localStorage 中是否已存在相同案號
    const storageKey = 'gdbusweb_service_cases';
    let existingCases = JSON.parse(localStorage.getItem(storageKey) || '[]');
    const existing = existingCases.find(c => c.case_number === case_number);

    if (existing) {
      throw new Error('此案件編號已存在，請改用其他案件編號或重新取得下一個編號。');
    }

    // 建立新案件
    const newCase = {
      id: Date.now().toString(),
      case_number,
      status: 'open',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      ...basePayload,
    };

    existingCases.push(newCase);
    localStorage.setItem(storageKey, JSON.stringify(existingCases));

    return { case_number, case_id: newCase.id };
  }

  // 自動產生案件編號（當日最大流水號 + 1，使用 localStorage mock）
  let case_number = null;
  let created = null;

  for (let attempt = 0; attempt < 5; attempt++) {
    // 使用 localStorage 嘗試產生唯一案號：CASE-YYYYMMDD-流水號
    const timestampPart = new Date().toISOString().slice(0,10).replace(/-/g,'');
    const randomSuffix = Math.floor(Math.random() * 10000).toString().padStart(4,'0');
    case_number = `CASE-${timestampPart}-${randomSuffix}`;

    // 檢查 localStorage 中是否已存在相同案號
    let existingCases = JSON.parse(localStorage.getItem('gdbusweb_service_cases') || '[]');
    const existing = existingCases.find(c => c.case_number === case_number);

    if (existing) continue; // 重試產生新編號

    try {
      // 建立新案件
      const newCase = {
        id: Date.now().toString(),
        case_number,
        status: 'open',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        ...basePayload,
      };

      existingCases.push(newCase);
      localStorage.setItem('gdbusweb_service_cases', JSON.stringify(existingCases));

      created = newCase;
      break;
    } catch (err) {
      if (attempt === 4) throw err;
    }
  }

  if (!created) throw new Error('案件編號產生失敗，請稍後再試。');
  return { case_number, case_id: created.id };
}