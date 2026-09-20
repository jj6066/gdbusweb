/**
 * 小港 AI 常見 QA 互動知識庫
 * 來源：小港AI常見QA互動知識庫_更新版_班次導向客訴協助.pdf
 * 注意：票卡票價以系統最新校正規則為準，不以 PDF 舊版本為準。
 */

// ── 一、客訴協助 ──────────────────────────────────
export const COMPLAINT_QA = [
  {
    qa_id: 'CP-01',
    qa_category: 'complaint',
    qa_title: '司機態度問題',
    icon: '😤',
    user_keywords: ['司機態度不好', '司機口氣很差', '司機罵人', '司機不耐煩', '司機服務態度不好', '司機對老人很兇', '態度'],
    ai_reply: `很抱歉讓您有不好的乘車感受。若您遇到駕駛服務態度、溝通語氣或服務方式上的問題，我可以先協助您整理資訊，方便客服後續查明。

請盡量提供：
• 路線與行駛方向
• 上車站或下車站
• 搭乘日期與時間
• 車號（如記得）
• 事情發生的經過`,
    follow_up_actions: ['已解決，返回主選單', '建立客訴協助表單', '我想補充更多資訊'],
    case_type_if_unresolved: 'CP',
    form_target_if_unresolved: 'complaint',
    issue_category: '客訴協助',
    issue_subtype: '司機態度問題',
    source_file_name: '小港AI常見QA互動知識庫_更新版_班次導向客訴協助.pdf',
    is_active: true,
  },
  {
    qa_id: 'CP-02',
    qa_category: 'complaint',
    qa_title: '危險駕駛、急煞、急轉彎',
    icon: '⚠️',
    user_keywords: ['司機開很快', '司機急煞', '司機急轉彎', '車子很晃', '差點跌倒', '危險駕駛', '急煞', '急轉'],
    ai_reply: `安全是很重要的事情。若您遇到急煞、急轉彎、車速過快、行車不穩或疑似危險駕駛情形，建議建立案件讓客服協助查明。

若當下有人受傷或需要緊急協助，請優先尋求現場協助或撥打緊急電話。

請盡量提供：
• 路線與方向
• 發生日期與時間
• 車號（如記得）
• 事情發生的經過`,
    follow_up_actions: ['建立客訴協助表單', '我想補充車號或時間', '返回主選單'],
    case_type_if_unresolved: 'CP',
    form_target_if_unresolved: 'complaint',
    issue_category: '客訴協助',
    issue_subtype: '危險駕駛',
    source_file_name: '小港AI常見QA互動知識庫_更新版_班次導向客訴協助.pdf',
    is_active: true,
  },
  {
    qa_id: 'CP-03',
    qa_category: 'complaint',
    qa_title: '過站不停',
    icon: '🚌',
    user_keywords: ['公車過站不停', '我招手但公車沒停', '司機沒看到我', '公車直接開走', '在站牌等車但沒停', '過站', '沒停'],
    ai_reply: `若您在站牌候車，且已明確招手，但車輛未停靠，我可以協助您建立客訴協助表單，讓客服進一步查詢。

請盡量提供：
• 路線與方向
• 候車站牌名稱
• 發生日期與時間
• 車號（如記得）
• 當時是否有招手或現場是否有其他乘客`,
    follow_up_actions: ['建立客訴協助表單', '我想先查站牌資訊', '返回主選單'],
    case_type_if_unresolved: 'CP',
    form_target_if_unresolved: 'complaint',
    issue_category: '客訴協助',
    issue_subtype: '過站不停',
    source_file_name: '小港AI常見QA互動知識庫_更新版_班次導向客訴協助.pdf',
    is_active: true,
  },
  {
    qa_id: 'CP-04',
    qa_category: 'complaint',
    qa_title: '未依規定停靠或停靠位置不當',
    icon: '🚏',
    user_keywords: ['司機沒有靠站', '停太遠', '沒有停在站牌', '沒有讓我上下車', '車停得太外面', '停靠位置不當', '靠站'],
    ai_reply: `若車輛未依規定停靠站牌，或停靠位置造成乘客上下車不便，可以建立客訴協助表單由客服協助查明。

請盡量提供：
• 路線與方向
• 站牌名稱
• 發生日期與時間
• 車號（如記得）
• 當時的情況`,
    follow_up_actions: ['建立客訴協助表單', '我想補充照片或影片', '返回主選單'],
    case_type_if_unresolved: 'CP',
    form_target_if_unresolved: 'complaint',
    issue_category: '客訴協助',
    issue_subtype: '未依規定停靠',
    source_file_name: '小港AI常見QA互動知識庫_更新版_班次導向客訴協助.pdf',
    is_active: true,
  },
  {
    qa_id: 'CP-05',
    qa_category: 'complaint',
    qa_title: '車內環境問題',
    icon: '🪑',
    user_keywords: ['車上很髒', '車內有異味', '冷氣太冷', '冷氣不冷', '座椅髒', '車內環境不好', '異味', '清潔'],
    ai_reply: `若您發現車內清潔、異味、冷氣、座椅或其他車內環境問題，可以提供路線、時間與車號，客服會協助反映處理。

如果有照片，也可以上傳作為補充資料。`,
    follow_up_actions: ['建立客訴協助表單', '上傳照片或影片', '返回主選單'],
    case_type_if_unresolved: 'CP',
    form_target_if_unresolved: 'complaint',
    issue_category: '客訴協助',
    issue_subtype: '車內環境問題',
    source_file_name: '小港AI常見QA互動知識庫_更新版_班次導向客訴協助.pdf',
    is_active: true,
  },
  {
    qa_id: 'CP-06',
    qa_category: 'complaint',
    qa_title: '車輛設備問題',
    icon: '🔧',
    user_keywords: ['刷卡機壞掉', '到站播報壞掉', '車上螢幕壞掉', '車門怪怪的', '座椅壞掉', '設備故障', '播報異常'],
    ai_reply: `若車上設備異常，例如刷卡機、到站播報、車內螢幕、車門、座椅或其他設備問題，可以建立客訴協助表單協助通報。

請盡量提供：
• 路線與方向
• 搭乘時間
• 車號（如記得）
• 設備異常的情形`,
    follow_up_actions: ['建立客訴協助表單', '上傳照片或影片', '返回主選單'],
    case_type_if_unresolved: 'CP',
    form_target_if_unresolved: 'complaint',
    issue_category: '客訴協助',
    issue_subtype: '車輛設備問題',
    source_file_name: '小港AI常見QA互動知識庫_更新版_班次導向客訴協助.pdf',
    is_active: true,
  },
  {
    qa_id: 'CP-07',
    qa_category: 'complaint',
    qa_title: '服務建議',
    icon: '💡',
    user_keywords: ['我想建議', '希望改善服務', '希望增加服務', '希望調整', '想反映意見', '建議', '改善'],
    ai_reply: `謝謝您的建議。若您希望提出服務改善、路線服務、班次安排、站牌資訊或乘車體驗相關建議，我可以協助您建立客訴協助表單。

請簡單描述希望改善的內容，並提供相關路線、站牌或時段。`,
    follow_up_actions: ['建立客訴協助表單', '我想補充路線或站牌', '返回主選單'],
    case_type_if_unresolved: 'CP',
    form_target_if_unresolved: 'complaint',
    issue_category: '客訴協助',
    issue_subtype: '服務建議',
    source_file_name: '小港AI常見QA互動知識庫_更新版_班次導向客訴協助.pdf',
    is_active: true,
  },
];

// ── 二、票卡問題 ──────────────────────────────────
// 注意：票價以系統最新校正規則為準，不以 PDF 舊版本為準。
// 一段票：全票15元 / 半票8元 / 學生電子票證10元 / 學生投現15元
// 兩段票：全票30元 / 半票16元 / 學生電子票證20元 / 學生投現30元
export const FARE_CARD_QA = [
  {
    qa_id: 'RF-01',
    qa_category: 'fare_card',
    qa_title: '為什麼扣 30 元',
    icon: '💰',
    user_keywords: ['為什麼扣30', '為什麼被扣30元', '公車怎麼扣兩段', '票價怎麼變貴', '扣款比以前多', '30元', '扣三十'],
    ai_reply: `扣款 30 元可能是正常的兩段票。高雄市公車部分路線會依搭乘區間判斷一段票或兩段票。

✅ 票價參考（以最新校正規則為準）：

一段票：全票 15 元 ／ 半票 8 元 ／ 學生電子票證 10 元 ／ 學生投現 15 元
兩段票：全票 30 元 ／ 半票 16 元 ／ 學生電子票證 20 元 ／ 學生投現 30 元

若您想確認是否屬於兩段票區間，可以提供路線、方向、上下車站，我會先用站對站票價資料做初步判斷。`,
    follow_up_actions: ['開始確認扣款狀況', '建立票卡問題案件', '返回主選單'],
    case_type_if_unresolved: 'RF',
    form_target_if_unresolved: 'ticket_issue',
    issue_category: '票卡問題',
    issue_subtype: '為什麼扣30元',
    action_type: 'fare_check', // 觸發扣款確認流程
    source_file_name: '小港AI常見QA互動知識庫_更新版_班次導向客訴協助.pdf',
    is_active: true,
  },
  {
    qa_id: 'RF-02',
    qa_category: 'fare_card',
    qa_title: '重複扣款',
    icon: '🔁',
    user_keywords: ['被扣兩次', '重複扣款', '刷一次扣兩次', '一卡通被扣兩次', '悠遊卡重複扣款', '重複', '扣兩次'],
    ai_reply: `重複扣款可能與以下原因有關：
• 上下車刷卡問題
• 前次交易未完成（造成鎖卡補扣）
• 兩段票計費區間
• 行動支付後台補扣

我可以先協助您確認基本狀況。請提供路線、方向、上車站、下車站、扣款次數、每次扣款金額、票卡類型與搭乘日期時間。`,
    follow_up_actions: ['開始確認扣款狀況', '直接建立票卡問題案件', '返回主選單'],
    case_type_if_unresolved: 'RF',
    form_target_if_unresolved: 'ticket_issue',
    issue_category: '票卡問題',
    issue_subtype: '重複扣款',
    action_type: 'fare_check',
    source_file_name: '小港AI常見QA互動知識庫_更新版_班次導向客訴協助.pdf',
    is_active: true,
  },
  {
    qa_id: 'RF-03',
    qa_category: 'fare_card',
    qa_title: '扣款金額異常',
    icon: '❓',
    user_keywords: ['扣款不對', '扣太多', '金額怪怪的', '票價不正確', '刷卡金額異常', '金額異常', '扣錯'],
    ai_reply: `扣款金額異常可能與以下原因有關：
• 搭乘區間（一段票或兩段票）
• 票種（全票、半票、學生票、社福卡）
• 上下車是否都有刷卡
• 前次交易是否完成
• 卡種優惠或後台補扣

確認後若仍無法判斷，可以建立票卡問題案件。`,
    follow_up_actions: ['開始確認扣款狀況', '建立票卡問題案件', '查看票價 Q&A'],
    case_type_if_unresolved: 'RF',
    form_target_if_unresolved: 'ticket_issue',
    issue_category: '票卡問題',
    issue_subtype: '扣款金額異常',
    action_type: 'fare_check',
    source_file_name: '小港AI常見QA互動知識庫_更新版_班次導向客訴協助.pdf',
    is_active: true,
  },
  {
    qa_id: 'RF-04',
    qa_category: 'fare_card',
    qa_title: '上下車刷卡問題',
    icon: '📲',
    user_keywords: ['下車忘記刷卡', '上車沒有刷到', '上下車都要刷嗎', '沒刷下車會怎樣', '刷卡失敗', '忘記刷', '沒刷'],
    ai_reply: `高雄市公車上下車都需要刷卡或掃碼（含社福卡、月票、行動支付）。

若沒有完整刷卡或掃碼，可能造成：
• 交易未完成
• 票卡鎖卡
• 下一趟發生補扣（解卡費 15 元，社福卡扣點數）

若您認為刷卡狀況有問題，可以建立票卡問題案件讓客服查詢。`,
    follow_up_actions: ['建立票卡問題案件', '查看票卡常見問題', '返回主選單'],
    case_type_if_unresolved: 'RF',
    form_target_if_unresolved: 'ticket_issue',
    issue_category: '票卡問題',
    issue_subtype: '上下車刷卡問題',
    source_file_name: '小港AI常見QA互動知識庫_更新版_班次導向客訴協助.pdf',
    is_active: true,
  },
  {
    qa_id: 'RF-05',
    qa_category: 'fare_card',
    qa_title: '鎖卡或補扣問題',
    icon: '🔒',
    user_keywords: ['卡片被鎖', '為什麼補扣', '解卡費', '上次沒刷下車', '下一趟被多扣', '鎖卡', '補扣', '解卡'],
    ai_reply: `若前一次搭乘沒有完成上下車刷卡或掃碼，系統可能判定交易未完成，後續搭乘時可能發生補扣或解卡相關狀況。

補扣金額通常為解卡費 15 元（電子票證），或社福卡補扣點數。

若您認為補扣有誤，我可以協助建立票卡問題案件。`,
    follow_up_actions: ['建立票卡問題案件', '查看票卡 Q&A', '返回主選單'],
    case_type_if_unresolved: 'RF',
    form_target_if_unresolved: 'ticket_issue',
    issue_category: '票卡問題',
    issue_subtype: '鎖卡或補扣問題',
    source_file_name: '小港AI常見QA互動知識庫_更新版_班次導向客訴協助.pdf',
    is_active: true,
  },
  {
    qa_id: 'RF-06',
    qa_category: 'fare_card',
    qa_title: '學生票或半票問題',
    icon: '🎓',
    user_keywords: ['學生票怎麼算', '學生票扣多少', '半票扣多少', '學生卡沒有優惠', '半票被扣全票', '學生', '半票'],
    ai_reply: `票價參考（以最新校正規則為準）：

一段票：
• 全票 15 元
• 半票 8 元
• 學生電子票證 10 元
• 學生投幣付現 15 元

兩段票：
• 全票 30 元
• 半票 16 元
• 學生電子票證 20 元
• 學生投幣付現 30 元

學生票、半票或其他優惠票種，會依票卡類型與系統判定套用。若票卡資格、卡種或交易狀態異常，可能影響扣款。`,
    follow_up_actions: ['建立票卡問題案件', '查看票價 Q&A', '返回主選單'],
    case_type_if_unresolved: 'RF',
    form_target_if_unresolved: 'ticket_issue',
    issue_category: '票卡問題',
    issue_subtype: '學生票或半票問題',
    source_file_name: '小港AI常見QA互動知識庫_更新版_班次導向客訴協助.pdf',
    is_active: true,
  },
  {
    qa_id: 'RF-07',
    qa_category: 'fare_card',
    qa_title: '社福卡扣點問題',
    icon: '💙',
    user_keywords: ['敬老卡扣點', '博愛卡扣點', '社福卡點數不對', '愛心卡扣款', '陪伴卡扣點異常', '敬老', '博愛', '社福'],
    ai_reply: `社福卡（敬老卡、博愛卡、博愛陪伴卡、仁愛卡等）扣點規則：
• 上下車均須刷卡
• 依卡種規則扣點（非扣現金）
• 點數用罄後可能改扣電子錢包
• 不併用轉乘優惠

若點數用罄或交易異常，也可能影響扣款結果。若您認為扣款有異，可以建立票卡問題案件。`,
    follow_up_actions: ['建立票卡問題案件', '查看票卡 Q&A', '返回主選單'],
    case_type_if_unresolved: 'RF',
    form_target_if_unresolved: 'ticket_issue',
    issue_category: '票卡問題',
    issue_subtype: '社福卡扣點問題',
    source_file_name: '小港AI常見QA互動知識庫_更新版_班次導向客訴協助.pdf',
    is_active: true,
  },
  {
    qa_id: 'RF-08',
    qa_category: 'fare_card',
    qa_title: '行動支付扣款問題',
    icon: '📱',
    user_keywords: ['手機支付扣款異常', 'QR Code扣款', 'iPASS MONEY扣款', '悠遊付扣款', '街口支付扣款', '掃碼失敗', '行動支付', 'QRCode'],
    ai_reply: `行動支付或 QRCode 搭乘也需要完成上下車掃碼。

若未完成下車掃碼、交易延遲或後台補扣，可能造成扣款時間或金額看起來異常。

若您認為扣款有異，可以建立票卡問題案件，並上傳交易截圖作為佐證。`,
    follow_up_actions: ['建立票卡問題案件', '上傳交易截圖', '返回主選單'],
    case_type_if_unresolved: 'RF',
    form_target_if_unresolved: 'ticket_issue',
    issue_category: '票卡問題',
    issue_subtype: '行動支付扣款問題',
    source_file_name: '小港AI常見QA互動知識庫_更新版_班次導向客訴協助.pdf',
    is_active: true,
  },
  {
    qa_id: 'RF-09',
    qa_category: 'fare_card',
    qa_title: '查詢票價',
    icon: '🔍',
    user_keywords: ['查詢票價', '票價查詢', '多少錢', '幾元', '票價是多少', '查票價'],
    ai_reply: `我可以協助您查詢站對站票價。請提供搭乘路線、方向、上車站、下車站，我會用票價資料做初步判斷（一段票或兩段票）。`,
    follow_up_actions: ['開始查詢票價', '查看票價 Q&A', '返回主選單'],
    case_type_if_unresolved: 'RF',
    form_target_if_unresolved: 'ticket_issue',
    issue_category: '票卡問題',
    issue_subtype: '查詢票價',
    action_type: 'fare_check_direct', // 直接進入票價查詢
    source_file_name: '小港AI常見QA互動知識庫_更新版_班次導向客訴協助.pdf',
    is_active: true,
  },
];

// ── 三、遺失物 ──────────────────────────────────
export const LOST_FOUND_QA = [
  {
    qa_id: 'LF-01',
    qa_category: 'lost_item',
    qa_title: '我在車上遺失東西',
    icon: '🎒',
    user_keywords: ['我東西掉在公車上', '我忘記拿東西', '包包不見', '手機掉在車上', '雨傘遺失', '遺失', '東西掉了'],
    ai_reply: `我可以協助您建立遺失物通報。為了提高找回機率，請盡量提供：

• 遺失物品名稱
• 物品外觀或特徵
• 搭乘路線與方向
• 上下車站
• 日期時間
• 座位或車內位置
• 車號（如記得）`,
    follow_up_actions: ['建立遺失物通報', '搜尋招領物品', '返回主選單'],
    case_type_if_unresolved: 'LF',
    form_target_if_unresolved: 'lost_found',
    issue_category: '遺失物',
    issue_subtype: '車上遺失物',
    source_file_name: '小港AI常見QA互動知識庫_更新版_班次導向客訴協助.pdf',
    is_active: true,
  },
  {
    qa_id: 'LF-02',
    qa_category: 'lost_item',
    qa_title: '查詢招領物品',
    icon: '🔍',
    user_keywords: ['有沒有撿到我的東西', '我要找失物', '招領物品在哪看', '遺失物查詢', '有人撿到嗎', '招領', '查詢'],
    ai_reply: `您可以先到失物招領頁面搜尋目前已公告的招領物品。

部分物品可能需要整理、登錄或送回站場後才會出現在列表中。若搜尋不到，也可以建立遺失物通報，讓客服協助後續查詢。`,
    follow_up_actions: ['前往失物招領', '建立遺失物通報', '返回主選單'],
    case_type_if_unresolved: 'LF',
    form_target_if_unresolved: 'lost_found',
    issue_category: '遺失物',
    issue_subtype: '查詢招領',
    source_file_name: '小港AI常見QA互動知識庫_更新版_班次導向客訴協助.pdf',
    is_active: true,
  },
  {
    qa_id: 'LF-03',
    qa_category: 'lost_item',
    qa_title: '如何認領遺失物',
    icon: '✋',
    user_keywords: ['我要認領', '怎麼拿回遺失物', '認領要帶什麼', '撿到我的東西了嗎', '失物怎麼領', '認領'],
    ai_reply: `若您在招領列表中看到疑似您的物品，請依照頁面提供的認領方式聯繫客服或指定站場。

認領時通常需要：
• 提供可證明物品為本人所有的特徵
• 聯絡姓名與電話
• 必要時可能需要出示身分證明

為保護個資，招領頁面不會公開完整個人資料。`,
    follow_up_actions: ['前往失物招領', '建立認領案件', '返回主選單'],
    case_type_if_unresolved: 'LF',
    form_target_if_unresolved: 'lost_found',
    issue_category: '遺失物',
    issue_subtype: '如何認領',
    source_file_name: '小港AI常見QA互動知識庫_更新版_班次導向客訴協助.pdf',
    is_active: true,
  },
  {
    qa_id: 'LF-04',
    qa_category: 'lost_item',
    qa_title: '遺失票卡或證件',
    icon: '💳',
    user_keywords: ['悠遊卡掉了', '一卡通掉了', '學生證掉了', '身分證掉在公車', '證件遺失', '票卡遺失', '掉了'],
    ai_reply: `若遺失票卡或證件，建議：

1. 先建立遺失物通報
2. 盡快依該卡片或證件發行單位規定辦理掛失或補發

為保護個資，招領頁面不會公開完整個人資料。`,
    follow_up_actions: ['建立遺失物通報', '前往失物招領', '返回主選單'],
    case_type_if_unresolved: 'LF',
    form_target_if_unresolved: 'lost_found',
    issue_category: '遺失物',
    issue_subtype: '遺失票卡或證件',
    source_file_name: '小港AI常見QA互動知識庫_更新版_班次導向客訴協助.pdf',
    is_active: true,
  },
  {
    qa_id: 'LF-05',
    qa_category: 'lost_item',
    qa_title: '遺失手機、錢包或貴重物品',
    icon: '📱',
    user_keywords: ['手機掉了', '錢包不見', '筆電掉在車上', '貴重物品遺失', '包包遺失', '手機', '錢包', '貴重'],
    ai_reply: `如果是手機、錢包、證件或其他貴重物品，建議盡快建立遺失物通報，並提供詳細特徵與搭乘資訊，提高找回機率。

若是手機或金融卡，也建議同步向電信業者或銀行辦理相關掛失或停用手續。`,
    follow_up_actions: ['建立遺失物通報', '搜尋招領物品', '返回主選單'],
    case_type_if_unresolved: 'LF',
    form_target_if_unresolved: 'lost_found',
    issue_category: '遺失物',
    issue_subtype: '遺失手機錢包貴重物品',
    source_file_name: '小港AI常見QA互動知識庫_更新版_班次導向客訴協助.pdf',
    is_active: true,
  },
  {
    qa_id: 'LF-06',
    qa_category: 'lost_item',
    qa_title: '已通報但還沒收到通知',
    icon: '⏳',
    user_keywords: ['我已經通報了', '怎麼還沒消息', '案件有進度嗎', '失物有找到了嗎', '查遺失物進度', '沒消息', '進度'],
    ai_reply: `如果您已建立遺失物通報，可以使用案件追蹤功能查詢目前處理進度。

若忘記案件編號，也可以使用「忘記案件編號」查詢流程，提供姓名、電話、案件類型與日期來查詢。`,
    follow_up_actions: ['查詢案件進度', '忘記案件編號', '返回主選單'],
    case_type_if_unresolved: 'LF',
    form_target_if_unresolved: 'lost_found',
    issue_category: '遺失物',
    issue_subtype: '查詢遺失物進度',
    source_file_name: '小港AI常見QA互動知識庫_更新版_班次導向客訴協助.pdf',
    is_active: true,
  },
  {
    qa_id: 'LF-07',
    qa_category: 'lost_item',
    qa_title: '遺失物保管期限',
    icon: '📅',
    user_keywords: ['遺失物會保管多久', '多久沒領會怎樣', '超過時間還能領嗎', '失物保管期限', '保管期', '期限'],
    ai_reply: `港都客運拾獲之遺失物，將由本公司協助代為保管及管理 3 個月。若自拾獲日起超過 3 個月仍無人認領，港都客運得依相關規定自行處理該物品，乘客不得異議。請遺失物品之乘客儘早與本公司聯繫並完成認領程序。`,
    follow_up_actions: ['前往失物招領', '建立遺失物通報', '返回主選單'],
    case_type_if_unresolved: 'LF',
    form_target_if_unresolved: 'lost_found',
    issue_category: '遺失物',
    issue_subtype: '遺失物保管期限',
    source_file_name: '小港AI常見QA互動知識庫_更新版_班次導向客訴協助.pdf',
    is_active: true,
  },
];

// ── 四、班次問題（建案導向客訴協助表單）──────────────────────────────────
export const BUS_SERVICE_QA = [
  {
    qa_id: 'BS-01',
    qa_category: 'bus_service',
    qa_title: '公車沒來',
    icon: '❌',
    user_keywords: ['公車沒來', '等很久都沒車', '班車消失', '表定時間沒發車', '站牌等不到車', '沒發車', '不來'],
    ai_reply: `公車未到可能與以下原因有關：
• 交通壅塞或路況
• 事故或緊急調度
• 班次延誤
• 路線臨時異動

若您需要即時公車到站資訊，建議使用 iBus+ 官方平台查詢：https://ibusplus.tbkc.gov.tw/

如果您要反映特定班次未到，我可以協助您建立客訴協助表單。`,
    follow_up_actions: ['前往 iBus+', '建立客訴協助表單', '返回主選單'],
    case_type_if_unresolved: 'CP',
    form_target_if_unresolved: 'complaint',
    issue_category: '班次問題',
    issue_subtype: '公車沒來',
    source_file_name: '小港AI常見QA互動知識庫_更新版_班次導向客訴協助.pdf',
    is_active: true,
  },
  {
    qa_id: 'BS-02',
    qa_category: 'bus_service',
    qa_title: '班次誤點',
    icon: '⏰',
    user_keywords: ['公車晚到', '班次誤點', '車子延誤', '公車遲到', '沒有準時', '誤點', '晚到', '遲到'],
    ai_reply: `班次誤點可能受到以下因素影響：
• 交通壅塞
• 道路施工
• 天候狀況
• 事故
• 前方路段延誤

如果您要反映特定班次長時間誤點，請提供路線、方向、站牌、日期與時間、表定時間、實際到站時間或等候時間，我可以協助建立客訴協助表單。`,
    follow_up_actions: ['建立客訴協助表單', '前往 iBus+', '返回主選單'],
    case_type_if_unresolved: 'CP',
    form_target_if_unresolved: 'complaint',
    issue_category: '班次問題',
    issue_subtype: '班次誤點',
    source_file_name: '小港AI常見QA互動知識庫_更新版_班次導向客訴協助.pdf',
    is_active: true,
  },
  {
    qa_id: 'BS-03',
    qa_category: 'bus_service',
    qa_title: '班次提早發車',
    icon: '🏃',
    user_keywords: ['車子提早走', '還沒到時間就開走', '公車提早發車', '表定時間前就走', '提早到站', '提早', '提前發車'],
    ai_reply: `若您認為班次疑似提早發車或提早通過站牌，可以建立客訴協助表單讓客服協助確認。

請盡量提供：
• 路線與方向
• 站牌名稱
• 表定時間
• 您到站時間
• 車輛實際通過時間
• 車號（如記得）`,
    follow_up_actions: ['建立客訴協助表單', '我想補充站牌或時間', '返回主選單'],
    case_type_if_unresolved: 'CP',
    form_target_if_unresolved: 'complaint',
    issue_category: '班次問題',
    issue_subtype: '班次提早發車',
    source_file_name: '小港AI常見QA互動知識庫_更新版_班次導向客訴協助.pdf',
    is_active: true,
  },
  {
    qa_id: 'BS-04',
    qa_category: 'bus_service',
    qa_title: '末班車問題',
    icon: '🌙',
    user_keywords: ['末班車沒來', '最後一班車', '末班車時間', '末班車提早走', '錯過末班車', '末班車', '最後一班'],
    ai_reply: `末班車資訊可能會依路線、方向、平假日或公告調整而不同。

若需要即時確認，建議使用 iBus+ 或官方公告查詢：https://ibusplus.tbkc.gov.tw/

若您要反映末班車未依資訊行駛，我可以協助建立客訴協助表單。`,
    follow_up_actions: ['前往 iBus+', '建立客訴協助表單', '查看路線公告'],
    case_type_if_unresolved: 'CP',
    form_target_if_unresolved: 'complaint',
    issue_category: '班次問題',
    issue_subtype: '末班車問題',
    source_file_name: '小港AI常見QA互動知識庫_更新版_班次導向客訴協助.pdf',
    is_active: true,
  },
  {
    qa_id: 'BS-05',
    qa_category: 'bus_service',
    qa_title: '發車時間或下一班車查詢',
    icon: '🕐',
    user_keywords: ['幾點發車', '班表在哪', '多久一班', '下一班車', '首班車末班車', '發車時間', '班表', '幾分鐘一班'],
    ai_reply: `本平台主要提供港都客運站牌與路線站序查詢。

若您需要即時公車到站、完整班表、下一班車或轉乘建議，請使用 iBus+ 官方平台查詢：https://ibusplus.tbkc.gov.tw/

我也可以協助查詢本站已有的路線站牌資訊。`,
    follow_up_actions: ['前往 iBus+', '前往站牌查詢', '返回主選單'],
    case_type_if_unresolved: 'CP',
    form_target_if_unresolved: 'complaint',
    issue_category: '班次問題',
    issue_subtype: '發車時間或下一班車查詢',
    source_file_name: '小港AI常見QA互動知識庫_更新版_班次導向客訴協助.pdf',
    is_active: true,
  },
  {
    qa_id: 'BS-06',
    qa_category: 'bus_service',
    qa_title: '班距太久或建議增加班次',
    icon: '📊',
    user_keywords: ['班距太久', '車太少', '等太久', '可不可以加班次', '班次太少', '班距', '增加班次'],
    ai_reply: `若您想反映班距、班次密度或建議增加班次，可以建立客訴協助表單，由客服協助彙整。

請提供：
• 路線與方向
• 常搭時段
• 常候車站牌
• 希望改善的內容`,
    follow_up_actions: ['建立客訴協助表單', '我想補充路線或站牌', '返回主選單'],
    case_type_if_unresolved: 'CP',
    form_target_if_unresolved: 'complaint',
    issue_category: '班次問題',
    issue_subtype: '班距太久或建議增加班次',
    source_file_name: '小港AI常見QA互動知識庫_更新版_班次導向客訴協助.pdf',
    is_active: true,
  },
  {
    qa_id: 'BS-07',
    qa_category: 'bus_service',
    qa_title: '路線異動或改道',
    icon: '🗺️',
    user_keywords: ['公車改道', '站牌不停靠', '路線變更', '臨時改線', '施工改道', '路線公告', '改道', '路線異動'],
    ai_reply: `路線可能因施工、活動、交通管制或營運調整而臨時改道。

建議您可以先查看路線公告。

如果要反映公告不清楚、站牌資訊不一致或現場未停靠，也可以建立客訴協助表單。`,
    follow_up_actions: ['查看路線公告', '建立客訴協助表單', '返回主選單'],
    case_type_if_unresolved: 'CP',
    form_target_if_unresolved: 'complaint',
    issue_category: '班次問題',
    issue_subtype: '路線異動或改道',
    source_file_name: '小港AI常見QA互動知識庫_更新版_班次導向客訴協助.pdf',
    is_active: true,
  },
];

// ── 分類 QA 對應表 ──────────────────────────────────
export const QA_BY_CATEGORY = {
  complaint: COMPLAINT_QA,
  fare_card: FARE_CARD_QA,
  lost_item: LOST_FOUND_QA,
  bus_service: BUS_SERVICE_QA,
};

// ── 關鍵字匹配（用於自由文字輸入時匹配 QA）──────────────────────────────────
export const findMatchingQA = (text, category = null) => {
  const allQA = category
    ? (QA_BY_CATEGORY[category] || [])
    : [...COMPLAINT_QA, ...FARE_CARD_QA, ...LOST_FOUND_QA, ...BUS_SERVICE_QA];

  const lower = text.toLowerCase();
  return allQA.find(qa =>
    qa.user_keywords.some(kw => lower.includes(kw.toLowerCase()))
  ) || null;
};