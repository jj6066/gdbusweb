import React, { useState, useRef, useEffect } from 'react';
import { Send, Loader2, CheckCircle, Edit3, AlertCircle } from 'lucide-react';
import { Link } from 'react-router-dom';
import { cn } from '@/lib/utils.js';
import { useElderlyMode } from '@/lib/ElderlyModeContext.jsx';
import { base44 } from '@/api/base44Client.js';
import { createCustomerCase } from '@/lib/createCustomerCase.js';
import { maskSensitiveInText } from '@/lib/maskSensitive.js';
import { motion, AnimatePresence } from 'framer-motion';
import { fuzzyMatchRoute } from '@/lib/routeNormalizer.js';
import { useGDBusRoutes } from '@/hooks/useGDBusRoutes.js';
import { getFareSegmentByStops, buildFareSegmentCaseDesc } from '@/lib/fareMatrix.js';
import MessageBubbleActions from './MessageBubbleActions.jsx';
import QACategoryPanel from './QACategoryPanel.jsx';
import LinkifyText from './LinkifyText.jsx';
import {useStandardAnswers} from '@/lib/useStandardAnswers';

// ── 台灣時區日期時間工具 ──────────────────────────────────
const getTaipeiNow = () => {
  return new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Taipei' }));
};

const formatDate = (date) => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const getTaipeiToday = () => formatDate(getTaipeiNow());

const parseRelativeDate = (text) => {
  const today = getTaipeiNow();
  if (text.includes('前天')) {
    const d = new Date(today); d.setDate(today.getDate() - 2); return formatDate(d);
  }
  if (text.includes('昨天')) {
    const d = new Date(today); d.setDate(today.getDate() - 1); return formatDate(d);
  }
  if (text.includes('明天')) {
    const d = new Date(today); d.setDate(today.getDate() + 1); return formatDate(d);
  }
  if (text.includes('今天') || text.includes('剛剛') || text.includes('早上') || text.includes('上午') || text.includes('中午') || text.includes('下午') || text.includes('晚上')) {
    return formatDate(today);
  }
  return null;
};

const parseRelativeTime = (text) => {
  const numMap = { 一:1,二:2,兩:2,三:3,四:4,五:5,六:6,七:7,八:8,九:9,十:10,十一:11,十二:12 };
  const match = text.match(/(早上|上午|中午|下午|晚上)?\s*([一二兩三四五六七八九十]+|\d{1,2})點(半|\d{1,2}分?)?/);
  if (!match) return null;
  const period = match[1] || '';
  const hourText = match[2];
  const minuteText = match[3];
  let hour = /^\d+$/.test(hourText) ? Number(hourText) : numMap[hourText];
  let minute = 0;
  if (minuteText === '半') minute = 30;
  else if (minuteText) minute = Number(minuteText.replace('分', ''));
  if ((period === '下午' || period === '晚上') && hour < 12) hour += 12;
  if (period === '中午' && hour < 12) hour = 12;
  if (hour === null || Number.isNaN(hour)) return null;
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
};

// ── 扣款判斷相關 ──────────────────────────────────
const FARE_CHECK_KEYWORDS = /多扣|被扣|扣錯|扣款有誤|扣款不對|扣款異常|扣兩段|兩段式|票價不對|票價怪|票卡多扣|刷卡金額|扣款金額|被多扣|為什麼扣|扣太多|退票|扣款問題|一卡通扣|悠遊卡扣|重複扣|扣了兩次|扣兩次|刷兩次|被扣兩次|扣款怪|扣款金額異常|金額不對|金額怪/;

const FARE_CHECK_INTRO = `我先幫您確認一下扣款狀況 🔍

部分路線可能採兩段式或分段收費，或因上下車刷卡與搭乘區間不同，造成看起來像重複扣款或扣款金額異常。請您先回答幾個問題，我可以協助您初步確認；如果仍有疑問，我再協助您建立票卡問題案件。`;

// fare_check 各步驟的 fareCheckStep 值：
// 'intro'       → 顯示兩個選擇按鈕（開始確認 / 直接建立案件）
// 'route'       → 詢問路線
// 'direction'   → 詢問方向
// 'boarding'    → 詢問上車站
// 'alighting'   → 詢問下車站
// 'charge_count'→ 詢問扣款次數
// 'charged_amount' → 詢問扣款金額
// 'card_type'   → 詢問票卡類型
// 'done'        → 顯示結果，等待使用者選擇

const CHARGE_COUNT_OPTIONS = ['兩次', '三次以上', '不確定'];
const AI_CARD_TYPE_OPTIONS = ['一卡通 (iPASS)', '悠遊卡', 'iPASS MONEY', '其他', '不確定'];

// ── 快捷按鈕設定 ──────────────────────────────────
const QUICK_BTNS = [
  { label: '客訴協助', icon: '📣', type: 'complaint' },
  { label: '票卡問題', icon: '💳', type: 'fare_card' },
  { label: '遺失物',   icon: '🎒', type: 'lost_item' },
  { label: '案件查詢', icon: '🔍', type: 'case_tracking' },
  { label: '班次問題', icon: '🚌', type: 'bus_service' },
  { label: '無障礙服務', icon: '♿', type: 'accessibility' },
];

// ── 案件類型設定 ──────────────────────────────────
const CASE_CONFIG = {
  complaint:    { prefix: 'CP', label: '申訴投訴',    caseType: 'CP' },
  bus_service:  { prefix: 'CP', label: '班次問題',    caseType: 'CP' },
  fare_card:    { prefix: 'RF', label: '票卡問題',    caseType: 'RF' },
  lost_item:    { prefix: 'LF', label: '失物招領',    caseType: 'LF' },
  accessibility:{ prefix: 'LB', label: '無障礙申請',  caseType: 'LB' },
};

// 初步解決辦法
const INITIAL_ADVICE = {
  complaint: `我了解您的狀況。這類服務問題建議先確認發生的路線、時間、站點或車號，這些資訊可以幫助客服更快查詢當班車輛與駕駛紀錄。

建議您先準備：
• 搭乘日期與大約時間
• 路線名稱（例如 6、紅57、205 中華幹線、黃2 幹線等）
• 上車站或發生地點
• 事件經過描述
• 若記得車號，也可以一併提供（車號通常可在車身外側或車內標示看到）

請問您是否要我協助建立一筆客訴案件？`,

  bus_service: `班次問題可能與交通狀況、臨時改道、班表調整或即時資訊延遲有關。我可以先協助您整理查詢方向。

建議您：
• 確認路線名稱與等車站牌（例如 6、紅1、紅57、橘8、205 中華幹線等）
• 確認發生日期與時間
• 若同一路線持續發生班次異常，建議建立案件讓客服追蹤

請問您是否要我協助建立一筆班次問題案件？`,

  fare_card: `我了解，請問您遇到的是哪一類票卡問題？`,

  lost_item: `如果您有物品遺失在車上，建議盡快提供搭乘路線、時間、上下車站與物品特徵，客服才能協助查詢車輛或站場。

建議您：
• 回想搭乘日期與大約時間
• 提供路線名稱（例如 6、紅1、紅57、橘8、黃2 幹線等）
• 上下車站牌
• 描述遺失物品名稱、顏色、品牌或特殊特徵
• 若物品涉及個人證件、金融卡或手機，建議同步向相關單位掛失或停用

請問您是否要我協助建立一筆遺失物案件？`,

  accessibility: `無障礙乘車需求建議先確認路線、搭乘時間與上下車站，客服才能協助確認車輛配置或安排相關服務資訊。

建議您：
• 確認預計搭乘日期與時間
• 提供路線與上下車站（例如 6、紅57、205 中華幹線、橘8 等）
• 若有輪椅、輔具或陪同需求，可以一併說明

請問您是否要我協助建立一筆無障礙乘車相關案件？`,
};

// 必填欄位設定（記名卡時 id_last_four/birthday_four_digits 由邏輯動態加入）
const REQUIRED_FIELDS = {
  complaint:    ['passenger_name','passenger_phone','incident_date','incident_time','route','bus_direction_label','boarding_stop','description'],
  bus_service:  ['passenger_name','passenger_phone','incident_date','incident_time','route','bus_direction_label','description'],
  fare_card:    ['passenger_name','passenger_phone','incident_date','incident_time','route','bus_direction_label','card_type','card_registration_type','card_number','description'],
  lost_item:    ['passenger_name','passenger_phone','incident_date','incident_time','route','bus_direction_label','lost_item_name','lost_item_feature'],
  accessibility:['passenger_name','passenger_phone','incident_date','incident_time','route','bus_direction_label','boarding_stop','alighting_stop','accessibility_need','description'],
};

const CARD_REG_LABELS = {
  anonymous: '無記名卡（不適用）',
  registered: '記名卡',
  unknown: '不確定',
};

const FIELD_LABELS = {
  passenger_name: '姓名',
  passenger_phone: '聯絡電話',
  incident_date: '發生日期',
  incident_time: '發生時間',
  route: '路線名稱',
  bus_direction_label: '行駛方向',
  boarding_stop: '上車站／發生地點',
  alighting_stop: '下車站',
  description: '事件描述',
  card_type: '票卡種類',
  card_registration_type: '票卡是否為記名卡',
  card_number: '票卡卡號',
  id_last_four: '身分證後四碼',
  birthday_four_digits: '生日四碼',
  lost_item_name: '遺失物名稱',
  lost_item_feature: '遺失物特徵',
  accessibility_need: '無障礙需求說明',
};

// 系統提示（for 欄位萃取）
const EXTRACT_PROMPT = (caseType, conversation, latestMsg, preDate, preTime, availableDirections) => `
你是港都客運AI客服「小港」。請從以下對話紀錄中，萃取乘客已提供的案件資料。

【行駛方向萃取規則】
- bus_direction_label 必須是已知方向之一（見下方清單），例如「往 建軍站」「往 鼓山輪渡站」
- 若乘客說不確定/不知道/忘記了，bus_direction_label 填「不確定」，bus_direction 填「unknown」
- 若乘客指向符合已知方向之一，請填入完整方向名稱
- 不要填「去程」「返程」「inbound」「outbound」等非民眾語言
- 不得自行編造方向名稱，只能使用已知方向清單中的名稱或「不確定」
${availableDirections && availableDirections.length > 0
  ? `\n【已知方向清單（此路線官方方向）】\n${availableDirections.map((d, i) => `${i + 1}. ${d.displayLabel}`).join('\n')}`
  : ''
}

【重要：日期時間基準】
系統目前台灣時間（Asia/Taipei）：${getTaipeiNow().toLocaleString('zh-TW', { timeZone: 'Asia/Taipei' })}
今天日期（固定值）：${getTaipeiToday()}
${preDate ? `【前端已解析日期】：${preDate}（請優先使用此值作為 incident_date）` : ''}
${preTime ? `【前端已解析時間】：${preTime}（請優先使用此值作為 incident_time）` : ''}

【嚴格規則】
- 若乘客說「今天」，incident_date 必須填 ${getTaipeiToday()}，不可自行推測其他日期
- 若乘客說「昨天」，incident_date 必須填今天減1天的日期
- 若乘客說「前天」，incident_date 必須填今天減2天的日期
- 絕對不可以生成 2023 年或任何訓練資料中的過去日期
- 若無法確定具體日期（如「上禮拜」），請將 incident_date 留空字串
- 若無法確定具體時間（如只說「早上」），請將 incident_time 留空字串，不可自行填入
- incident_date 格式固定：YYYY-MM-DD
- incident_time 格式固定：HH:mm（24小時制）

案件類型：${caseType}
對話：${conversation}
最新訊息：${latestMsg}

【記名卡欄位規則】
- card_registration_type 只能填入：registered（記名卡）、anonymous（無記名卡）、unknown（不確定）
- id_last_four：若乘客提供身分證後四碼（4位數字），填入；否則留空字串
- birthday_four_digits：若乘客提供生日四碼（4位數字 MMDD 格式），填入；否則留空字串
- ⚠️ id_last_four 和 birthday_four_digits 絕對不可填入完整身分證字號、信用卡號、密碼或金融帳戶資料
- card_number：票卡表面可見的卡片號碼，非金融卡號或信用卡號

請以 JSON 格式回傳萃取到的欄位（只回傳有值的欄位，無法確定的留空字串）：
{
  "passenger_name": "姓名或空字串",
  "passenger_phone": "電話或空字串",
  "passenger_email": "Email或空字串",
  "incident_date": "YYYY-MM-DD格式或空字串",
  "incident_time": "HH:mm格式或空字串",
  "route": "路線名稱",
  "bus_direction": "方向代碼（unknown若不確定）或空字串",
  "bus_direction_label": "往 XXX 格式，或「不確定」，或空字串",
  "boarding_stop": "上車站或發生地點",
  "alighting_stop": "下車站",
  "description": "事件描述",
  "card_type": "票卡種類",
  "card_registration_type": "registered | anonymous | unknown 或空字串",
  "card_number": "票卡卡號或空字串",
  "id_last_four": "身分證後四碼（4位數字）或空字串",
  "birthday_four_digits": "生日四碼MMDD（4位數字）或空字串",
  "lost_item_name": "遺失物名稱",
  "lost_item_feature": "遺失物特徵",
  "accessibility_need": "無障礙需求"
}
只回傳 JSON，不要其他文字。
`;

const CHAT_PROMPT = (caseType, draft, missingFields, conversation, availableDirections) => `
你是「小港」，港都汽車客運的AI客服助手。
目前正在協助乘客建立「${caseType}」案件。
【系統今天日期（Asia/Taipei）：${getTaipeiToday()}，詢問日期時請以此為基準】

已蒐集到的資料：
${JSON.stringify(draft, null, 2)}

還需要蒐集的欄位：${missingFields.map(f => FIELD_LABELS[f] || f).join('、')}

對話紀錄：
${conversation}

規則：
1. 請根據還缺少的欄位，用親切的方式詢問乘客，每次最多問 1~2 個問題
2. 已有的資料不要重複詢問
3. 語氣親切、清楚、像客服人員，自稱「小港」
4. 詢問路線時，舉例請使用港都客運路線，例如：6、紅57、205 中華幹線、黃2 幹線、70 三多幹線等
5. 詢問車號時，請說：「如果您記得車號，也可以提供。車號通常可在車身外側、車內標示或車前車側標示看到；如果不記得，也可以略過。」
5b. 詢問行駛方向時：
   - 絕對不要問「去程還是返程？」
   - 請問：「請問您當時是往哪個方向搭乘呢？」
   - 若 available_directions 有資料，必須列出，例如：「1. 往 建軍站  2. 往 鼓山輪渡站」
   - 若乘客回答不確定／不知道，請說：「沒關係，如果您不確定行駛方向，可以先提供您記得的上車站、下車站或目的地，我會先幫您記錄，後續客服可再協助比對。」然後繼續下一個欄位
   - bus_direction_label 只能填入 available_directions 中的方向名稱或「不確定」，不得自行編造
${availableDirections && availableDirections.length > 0
  ? `\n【此路線可用方向（請直接使用這些名稱）】\n${availableDirections.map((d, i) => `${i + 1}. ${d.displayLabel}（方向代碼：${d.directionType}）`).join('\n')}`
  : '\n【此路線方向資料待補】\n目前尚未匯入此路線的官方方向資料。請詢問乘客當時是往哪個方向搭乘，或記得的目的地。不要自行編造方向名稱，直接記錄乘客提供的描述即可。'
}
6. 若是票卡問題案件，蒐集欄位的建議順序：
   a. 先問票卡種類（如一卡通、悠遊卡、學生卡、敬老卡、愛心卡）
   b. 再問票卡是否為記名卡（記名卡 / 無記名卡 / 不確定）
   c. 若回答「記名卡」：
      - 必須詢問身分證後四碼（id_last_four）
      - 必須詢問生日四碼（birthday_four_digits，格式 MMDD，例如 0101）
      - 兩項皆為必填，若只提供一項，要補問另一項
      - 回覆：「了解，因為您的票卡屬於記名卡，請提供：1. 身分證後四碼 2. 生日四碼（例如 0101）。請勿輸入完整身分證字號、信用卡號或密碼。」
   d. 若回答「不確定」：
      - 建議提供身分證後四碼與生日四碼（非強制）
      - 回覆：「沒關係，建議您可以先提供身分證後四碼與生日四碼，這樣可以節省後續客服查詢時間。如果真的不方便提供，也可以略過，但後續客服可能需要再與您確認。」
   e. 若回答「無記名卡」：
      - 不詢問身分證後四碼與生日四碼
      - 回覆：「了解，您的票卡是無記名卡，不需要提供身分證資料，我會繼續協助您整理票卡問題。」
   f. 再問發生日期與時間
   g. 再問搭乘路線（舉例：6、紅57、70 三多幹線、205 中華幹線）
   h. 再問問題描述（多扣款、無法刷卡、扣款金額不對或其他）
   i. 最後請乘客提供票卡卡號（提醒：票卡外觀上的號碼，不需要信用卡號、金融卡號、密碼）
7. ⚠️ 絕對禁止要求：完整身分證字號、信用卡號、金融卡號、銀行帳戶、密碼、驗證碼
8. 用繁體中文回答
9. 若所有必填欄位都已蒐集完畢，請說「好的，我已經整理好您的案件資料了，請稍候...」
`;

const CLASSIFY_PROMPT = (message) => `
你是港都汽車客運AI客服助手「小港」。
請判斷以下使用者訊息屬於哪種類型，以及使用者是否同意建立案件。

使用者訊息：${message}

請以 JSON 格式回傳（只回傳 JSON，不要其他文字）：
{
  "intent": "complaint | bus_service | fare_card | lost_item | accessibility | case_tracking | general_question | agree_create | decline_create | unknown",
  "case_id_mentioned": "若訊息中含案件編號（如CP-20260620-001），請填入，否則為空字串",
  "summary": "使用者問題的一句話摘要"
}

判斷規則：
- complaint: 駕駛態度、未停靠、危險駕駛、服務品質
- bus_service: 公車沒來、班距、班表、到站資訊
- fare_card: 票卡、刷卡、扣款、悠遊卡、一卡通
- lost_item: 遺失、掉在車上、失物
- accessibility: 低地板、輪椅、無障礙
- case_tracking: 查詢案件、案件進度、追蹤碼
- general_question: 一般詢問
- agree_create: 好、要、需要、幫我建立、幫我送出、請建立、麻煩、我要客訴、我要通報
- decline_create: 不用、先不用、沒關係、暫時不用、我再看看
`;

// 初始訊息
const INITIAL_MSG = { role: 'assistant', content: '您好，我是小港 👋\n可以協助您處理乘車問題、票卡疑問、遺失物查詢、班次反映、低地板服務與案件進度查詢。\n\n您可以直接用一句話告訴我遇到什麼狀況，或點擊上方快捷按鈕快速服務。' };

export default function AIAssistant() {
  const {groups:QA_BY_CATEGORY,findMatchingQA}=useStandardAnswers();
  const { isElderly } = useElderlyMode();
  const { resolveRoute, fetchDirections: fetchDirs, fetchStops, fetchStopsByDirectionRaw } = useGDBusRoutes();
  const [messages, setMessages] = useState([INITIAL_MSG]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [isComposing, setIsComposing] = useState(false);
  const messagesEndRef = useRef(null);
  const messagesContainerRef = useRef(null);

  // 對話狀態機
  const [chatState, setChatState] = useState({
    phase: 'idle', // idle | advice | collecting | summary | done | tracking | fare_check
    caseCategory: null,
    draft: {},
  });
  // 扣款判斷步驟
  const [fareCheckStep, setFareCheckStep] = useState(null); // 'route'|'direction'|'boarding'|'alighting'|'amount'|'done'
  const [fareCheckData, setFareCheckData] = useState({});

  // 案件摘要確認
  const [pendingSummary, setPendingSummary] = useState(null);
  // 追蹤查詢
  const [trackingStep, setTrackingStep] = useState(null); // null | 'need_phone' | 'done'
  const [trackingId, setTrackingId] = useState('');

  useEffect(() => {
    const container = messagesContainerRef.current;
    if (container) {
      container.scrollTop = container.scrollHeight;
    }
  }, [messages, loading]);

  const addMsg = (role, content, extra = {}) =>
    setMessages(prev => [...prev, { role, content, ...extra }]);

  const resetChat = () => {
    setMessages([INITIAL_MSG]);
    setChatState({ phase: 'idle', caseCategory: null, draft: {} });
    setPendingSummary(null);
    setTrackingStep(null);
    setTrackingId('');
    setFareCheckStep(null);
    setFareCheckData({});
    setInput('');
  };

  // 建構對話紀錄文字
  const buildConversationText = (msgs) =>
    msgs.map(m => `${m.role === 'user' ? '乘客' : 'AI'}：${m.content}`).join('\n');

  // 扣款確認完成後，進入案件蒐集流程（帶入已知資料）
  const startFareCheckCaseCollection = async (fd, triggerText) => {
    const matrixDesc = buildFareSegmentCaseDesc(fd.fare_matrix_result || null, '票卡扣款異常');
    const autoDesc = `乘客透過小港 AI 反映票卡扣款異常。小港已先進行扣款初步確認：路線為 ${fd.route}，方向為 ${fd.directionLabel || '未提供'}，上車站為 ${fd.boardingStop || '未提供'}，下車站為 ${fd.alightingStop || '未提供'}${fd.chargeCount ? `，扣款次數為${fd.chargeCount}` : ''}${fd.chargedAmount ? `，扣款金額為 ${fd.chargedAmount} 元` : ''}${fd.cardType ? `，票卡類型為${fd.cardType}` : ''}。${matrixDesc || `初步判斷結果：${fd.fare_check_reason}`}乘客仍選擇建立票卡問題案件，請客服人員協助查詢。`;
    const initDraft = {
      route: fd.route,
      bus_direction: fd.direction,
      bus_direction_label: fd.directionLabel,
      boarding_stop: fd.boardingStop,
      alighting_stop: fd.alightingStop,
      card_type: fd.cardType !== '不確定' ? fd.cardType : '',
      description: autoDesc,
      fare_check_completed: true,
      fare_check_result: fd.fare_check_result,
      fare_check_reason: fd.fare_check_reason,
      fare_segment_count: fd.fare_segment_count ?? null,
      fare_segment_label: fd.fare_segment_label || '',
      full_fare_amount: fd.full_fare_basis ?? null,
      fare_rule_source: fd.fare_rule_source || '',
      ibusplus_fare_search_url: fd.ibusplus_fare_search_url || '',
      fare_verification_note: fd.fare_verification_note || '',
    };
    setChatState({ phase: 'collecting', caseCategory: 'fare_card', draft: initDraft });
    setFareCheckStep(null);
    const availDirs = await fetchDirectionsForRoute(fd.route);
    const missing = getMissing('fare_card', initDraft);
    if (missing.length === 0) {
      const summary = buildSummary('fare_card', initDraft);
      setPendingSummary({ category: 'fare_card', draft: initDraft });
      setChatState({ phase: 'summary', caseCategory: 'fare_card', draft: initDraft });
      addMsg('assistant', `好的！我已整理好案件資料，請確認以下內容是否正確：\n\n${summary}\n\n確認無誤後請點擊「確認送出」。`);
    } else {
      const chatRes = await base44.integrations.Core.InvokeLLM({
        prompt: CHAT_PROMPT('fare_card', initDraft, missing, buildConversationText([...messages, { role: 'user', content: triggerText || '' }]), availDirs),
      });
      addMsg('assistant', typeof chatRes === 'string' ? chatRes : chatRes?.text || '請繼續提供相關資訊。');
    }
  };

  // ── 路線解析 — 使用統一的 useGDBusRoutes hook（與站牌查詢頁同一份資料）──
  const resolveGDBusRoute = resolveRoute;
  const fetchDirectionsForRoute = fetchDirs;

  // 萃取欄位
  const extractFields = async (category, msgs, latestMsg, availableDirections) => {
    const preDate = parseRelativeDate(latestMsg);
    const preTime = parseRelativeTime(latestMsg);
    const res = await base44.integrations.Core.InvokeLLM({
      prompt: EXTRACT_PROMPT(category, buildConversationText(msgs), latestMsg, preDate, preTime, availableDirections),
      response_json_schema: {
        type: 'object',
        properties: {
          passenger_name: { type: 'string' },
          passenger_phone: { type: 'string' },
          passenger_email: { type: 'string' },
          incident_date: { type: 'string' },
          incident_time: { type: 'string' },
          route: { type: 'string' },
          bus_direction: { type: 'string' },
          bus_direction_label: { type: 'string' },
          boarding_stop: { type: 'string' },
          alighting_stop: { type: 'string' },
          description: { type: 'string' },
          card_type: { type: 'string' },
          card_registration_type: { type: 'string' },
          card_number: { type: 'string' },
          id_last_four: { type: 'string' },
          birthday_four_digits: { type: 'string' },
          lost_item_name: { type: 'string' },
          lost_item_feature: { type: 'string' },
          accessibility_need: { type: 'string' },
        },
      },
    });
    const extracted = typeof res === 'string' ? JSON.parse(res) : res;
    if (preDate) extracted.incident_date = preDate;
    if (preTime) extracted.incident_time = preTime;
    return Object.fromEntries(Object.entries(extracted).filter(([, v]) => v && v.trim && v.trim() !== ''));
  };

  // 取得缺少欄位（記名卡動態加入身分證/生日欄位）
  const getMissing = (category, draft) => {
    let required = [...(REQUIRED_FIELDS[category] || [])];
    // 票卡問題：依記名狀態動態決定必填欄位
    if (category === 'fare_card') {
      const regType = draft.card_registration_type;
      if (regType === 'registered') {
        if (!required.includes('id_last_four')) required.push('id_last_four');
        if (!required.includes('birthday_four_digits')) required.push('birthday_four_digits');
      }
      // unknown: 不強制，不加入 required
      // anonymous: 不需要
    }
    return required.filter(f => !draft[f] || draft[f].toString().trim() === '');
  };

  // 生成案件摘要
  const buildSummary = (category, draft) => {
    const config = CASE_CONFIG[category] || {};
    const isFareCard = category === 'fare_card';
    const regType = draft.card_registration_type;
    const isAnonymous = regType === 'anonymous';

    const idDisplay = isAnonymous ? '不適用' : (draft.id_last_four?.trim() || '未提供');
    const bdDisplay = isAnonymous ? '不適用' : (draft.birthday_four_digits?.trim() || '未提供');

    const lines = [
      isFareCard
        ? `以下是我幫您整理的票卡問題案件內容，請確認是否正確：\n`
        : null,
      `案件類型：${config.label || category}`,
      draft.incident_date && `發生日期：${draft.incident_date}`,
      draft.incident_time && `發生時間：${draft.incident_time}`,
      draft.route && `路線：${draft.route}`,
      draft.route && `行駛方向：${draft.bus_direction_label || '不確定'}`,
      draft.boarding_stop && `上車站／地點：${draft.boarding_stop}`,
      draft.alighting_stop && `下車站：${draft.alighting_stop}`,
      isFareCard && `票卡種類：${draft.card_type || '未填'}`,
      isFareCard && `票卡記名狀態：${CARD_REG_LABELS[regType] || '不確定'}`,
      isFareCard && `身分證後四碼：${idDisplay}`,
      isFareCard && `生日四碼：${bdDisplay}`,
      isFareCard && draft.card_number && `票卡卡號：${draft.card_number}`,
      draft.description && `問題描述：${draft.description}`,
      !isFareCard && draft.card_type && `票卡種類：${draft.card_type}`,
      draft.lost_item_name && `遺失物：${draft.lost_item_name}`,
      draft.lost_item_feature && `物品特徵：${draft.lost_item_feature}`,
      draft.accessibility_need && `無障礙需求：${draft.accessibility_need}`,
      `聯絡人：${draft.passenger_name || ''}`,
      `聯絡電話：${draft.passenger_phone || ''}`,
      draft.passenger_email && `電子信箱：${draft.passenger_email}`,
      isFareCard ? `\n⚠️ 提醒您，系統不會要求完整身分證字號、信用卡號、密碼、金融帳戶或驗證碼。` : null,
    ].filter(Boolean);
    return lines.join('\n');
  };

  // 處理快捷按鈕
  const handleQuick = async (btn) => {
    if (loading || submitting) return;

    if (btn.type === 'case_tracking') {
      addMsg('user', '我想查詢案件進度');
      setLoading(true);
      await new Promise(r => setTimeout(r, 400));
      addMsg('assistant', '我可以協助您查詢案件進度。\n\n請輸入您的案件追蹤碼（例如：CP-20260620-001），我會幫您查詢。');
      setChatState({ phase: 'tracking', caseCategory: null, draft: {} });
      setTrackingStep('need_id');
      setLoading(false);
      return;
    }

    // 有 QA 知識庫的分類：先顯示常見問題選單
    const qaMap = {
      accessibility: {label:'無障礙服務',intro:'可查看低地板與無障礙乘車的常見問題；申請服務請使用低地板公車申請頁。'},
      complaint: { label: '客訴協助', intro: '我可以協助您處理乘車服務相關問題。請選擇您遇到的問題類型，我會先提供基本說明；若仍無法解決，再協助建立案件。' },
      fare_card: { label: '票卡問題', intro: '我可以協助您處理票卡扣款、退費、票卡異常或票價相關問題。請選擇您遇到的問題類型：' },
      lost_item: { label: '遺失物', intro: '我可以協助您查找遺失物、說明認領方式，或協助建立遺失物通報。請選擇您的問題類型：' },
      bus_service: { label: '班次問題', intro: '我可以協助您處理班次、誤點、路線異動等問題。請選擇您遇到的問題類型：' },
    };

    if (qaMap[btn.type]) {
      const { label, intro } = qaMap[btn.type];
      addMsg('user', `我需要${label}協助`);
      setLoading(true);
      await new Promise(r => setTimeout(r, 300));
      addMsg('assistant', intro, { isQACategoryPanel: true, qaCategory: btn.type });
      setChatState({ phase: 'advice', caseCategory: btn.type, draft: {} });
      setLoading(false);
      return;
    }

    const advice = INITIAL_ADVICE[btn.type];
    if (!advice) return;
    addMsg('user', `我需要${btn.label}協助`);
    setLoading(true);
    await new Promise(r => setTimeout(r, 500));
    addMsg('assistant', advice);
    setChatState({ phase: 'advice', caseCategory: btn.type, draft: {} });
    setLoading(false);
  };

  // QA 選單：使用者選取某個問題
  const handleSelectQA = async (qa) => {
    if (loading || submitting) return;
    addMsg('user', qa.qa_title);
    setLoading(true);
    await new Promise(r => setTimeout(r, 300));
    // 儲存目前 QA 供後續引導使用
    setChatState(prev => ({ ...prev, phase: 'qa_answer', caseCategory: qa.case_type_if_unresolved === 'CP' ? (qa.issue_category === '班次問題' ? 'bus_service' : 'complaint') : (qa.case_type_if_unresolved === 'RF' ? 'fare_card' : 'lost_item'), draft: { issue_category: qa.issue_category, issue_subtype: qa.issue_subtype } }));
    // RF-09 查詢票價 → 直接進入票價查詢流程
    if (qa.action_type === 'fare_check_direct') {
      addMsg('assistant', '好的，我來協助您查詢票價。請依序告訴我您搭乘的路線、方向與上下車站，我會幫您確認是一段票或兩段票。\n\n請問您搭乘的是哪一條港都客運路線？（例如：6、紅57、205 中華幹線）');
      setChatState({ phase: 'fare_check', caseCategory: 'fare_card', draft: {} });
      setFareCheckStep('route');
      setFareCheckData({});
      setLoading(false);
      return;
    }
    // RF-01/02/03 扣款相關 → 先顯示 QA 回答，再提供扣款確認流程入口
    addMsg('assistant', qa.ai_reply, { isQAAnswer: true, qaData: qa });
    setLoading(false);
  };

  // 確認送出案件
  const handleConfirmSubmit = async () => {
    if (submitting || !pendingSummary) return;
    setSubmitting(true);

    const { category, draft } = pendingSummary;
    const config = CASE_CONFIG[category];

    try {
      addMsg('assistant', '案件建立中，請稍候…', { isSubmitting: true });
      const { case_number } = await createCustomerCase({
        case_type: config.caseType,
        case_source: 'ai_chat',
        contact_name: draft.passenger_name,
        contact_phone: draft.passenger_phone,
        contact_email: draft.passenger_email || '',
        route: draft.route || '',
        bus_direction: draft.bus_direction || '',
        bus_direction_label: draft.bus_direction_label || '',
        category: config.label,
        description: draft.description || '',
        incident_date: draft.incident_date || '',
        incident_time: draft.incident_time || '',
        boarding_stop: draft.boarding_stop || '',
        alighting_stop: draft.alighting_stop || '',
        card_type: draft.card_type || '',
        card_number: draft.card_number || '',
        card_registration_type: draft.card_registration_type || 'unknown',
        id_last_four: draft.id_last_four?.trim() || '',
        birthday_four_digits: draft.birthday_four_digits?.trim() || '',
        lost_item_name: draft.lost_item_name || '',
        lost_item_feature: draft.lost_item_feature || '',
        accessibility_need: draft.accessibility_need || '',
        fare_check_result: draft.fare_check_result || '',
        fare_check_reason: draft.fare_check_reason || '',
        fare_segment_count: draft.fare_segment_count ?? null,
        fare_segment_label: draft.fare_segment_label || '',
        full_fare_amount: draft.full_fare_amount ?? null,
        fare_rule_source: draft.fare_rule_source || '',
        ibusplus_fare_search_url: draft.ibusplus_fare_search_url || '',
        fare_verification_note: draft.fare_verification_note || '',
        });

      setMessages(prev => prev.filter(m => !m.isSubmitting));
      addMsg('assistant', `✅ 您的案件已成功建立！\n\n案件追蹤碼：**${case_number}**\n\n請妥善保存此追蹤碼，可至「案件查詢追蹤」頁面查詢處理進度。`, { caseNumber: case_number });
      setChatState({ phase: 'done', caseCategory: null, draft: {} });
      setPendingSummary(null);
    } catch (err) {
      setMessages(prev => prev.filter(m => !m.isSubmitting));
      addMsg('assistant', '❌ 案件建立時發生問題，請稍後再試，或改用手動表單送出。', { isError: true });
    }
    setSubmitting(false);
  };

  // 查詢案件
  const handleTrackCase = async (caseId, phone) => {
    setLoading(true);
    try {
      const byId = await base44.entities.ServiceCase.filter({ case_number: caseId.trim().toUpperCase() });
      if (byId.length === 0) {
        addMsg('assistant', '查無此案件編號，請確認追蹤碼是否正確。\n\n格式範例：CP-20260620-001');
        setLoading(false);
        return;
      }
      const caseData = byId[0];
      if (phone && caseData.contact_phone !== phone.trim()) {
        addMsg('assistant', '查無符合資料，請確認案件追蹤碼與聯絡電話是否正確。');
        setLoading(false);
        return;
      }
      const statusMap = { '已收到案件': '📋', '處理中': '⚙️', '已回覆': '💬', '已結案': '✅' };
      const typeMap = { CP: '申訴投訴', LB: '低地板申請', LF: '失物招領', RF: '票卡問題' };
      const content = [
        `案件查詢結果：`,
        ``,
        `案件編號：${caseData.case_number}`,
        `案件類型：${caseData.case_type_label || typeMap[caseData.case_type] || caseData.case_type}`,
        `目前狀態：${statusMap[caseData.status] || ''} ${caseData.status}`,
        caseData.route && `相關路線：${caseData.route}`,
        `建立時間：${new Date(caseData.created_date).toLocaleDateString('zh-TW')}`,
        caseData.reply_message && `\n客服回覆：\n${maskSensitiveInText(caseData.reply_message)}`,
      ].filter(Boolean).join('\n');
      addMsg('assistant', content, { isTrackResult: true, caseId });
      setChatState(prev => ({ ...prev, phase: 'idle' }));
    } catch {
      addMsg('assistant', '查詢時發生錯誤，請稍後再試。');
    }
    setLoading(false);
  };

  // 主要訊息處理
  const handleSend = async (userText) => {
    const text = (userText || input).trim();
    if (!text || loading || submitting) return;

    addMsg('user', text);
    setInput('');
    setLoading(true);

    const { phase, caseCategory, draft } = chatState;
    if (phase === 'idle') {
      try {
        let sessionId=sessionStorage.getItem('gd_ai_session');
        if(!sessionId){sessionId=crypto.randomUUID();sessionStorage.setItem('gd_ai_session',sessionId)}
        const response=await fetch('/gdbus/api/chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({message:text,session_id:sessionId})});
        const result=await response.json();
        if(!response.ok||!result.ok)throw new Error(result.error||'AI 服務暫時無法使用');
        addMsg('assistant',result.answer);
      } catch(error){addMsg('assistant',error.message||'AI 服務暫時無法使用，請稍後再試。')}
      finally {setLoading(false)}
      return;
    }


    // ── 追蹤查詢流程 ──
    if (phase === 'tracking') {
      // 忘記案件編號流程
      if (trackingStep === 'forgot_name') {
        setChatState(prev => ({ ...prev, draft: { ...prev.draft, forgot_name: text } }));
        addMsg('assistant', `好的，姓名記下了。請問當初留下的聯絡電話是什麼？`);
        setTrackingStep('forgot_phone');
        setLoading(false);
        return;
      }
      if (trackingStep === 'forgot_phone') {
        setChatState(prev => ({ ...prev, draft: { ...prev.draft, forgot_phone: text } }));
        addMsg('assistant', `謝謝。請問案件大約是哪一類？\n例如：\n1. 客訴協助\n2. 票卡問題\n3. 遺失物\n4. 班次問題\n5. 低地板或無障礙服務\n6. 不確定`);
        setTrackingStep('forgot_type');
        setLoading(false);
        return;
      }
      if (trackingStep === 'forgot_type') {
        setChatState(prev => ({ ...prev, draft: { ...prev.draft, forgot_type: text } }));
        addMsg('assistant', `了解。請問案件大約是哪一天建立或發生的？也可以說「近 7 天」或「近 30 天」。`);
        setTrackingStep('forgot_date');
        setLoading(false);
        return;
      }
      if (trackingStep === 'forgot_date') {
        const draft = chatState.draft;
        setChatState(prev => ({ ...prev, draft: { ...prev.draft, forgot_date: text } }));
        addMsg('assistant', `好的，我已記錄以下資訊：\n\n姓名：${draft.forgot_name}\n電話：${draft.forgot_phone}\n類型：${draft.forgot_type}\n日期：${text}\n\n如果您記得路線、站牌、物品名稱或問題關鍵字，也可以提供，我可以幫您縮小範圍。否則請前往「案件查詢追蹤」頁面，切換到「忘記案件編號」分頁，使用上述資料查詢。`);
        setChatState({ phase: 'idle', caseCategory: null, draft: {} });
        setTrackingStep(null);
        setLoading(false);
        return;
      }

      // 一般案件編號查詢流程
      if (trackingStep === 'need_id') {
        setTrackingId(text);
        setTrackingStep('need_phone');
        addMsg('assistant', `好的，案件編號為 ${text.toUpperCase()}。\n\n請輸入當初留下的聯絡電話進行驗證（選填，若無留電話可直接輸入「略過」）。`);
        setLoading(false);
        return;
      }
      if (trackingStep === 'need_phone') {
        const phone = text === '略過' ? null : text;
        await handleTrackCase(trackingId, phone);
        setTrackingStep(null);
        setLoading(false);
        return;
      }
    }

    // ── fare_check 扣款判斷流程 ──
    if (phase === 'fare_check') {
      const fd = { ...fareCheckData };

      // intro step: 文字輸入時當作同意開始確認
      if (fareCheckStep === 'intro') {
        addMsg('assistant', `好的，請問您搭乘的是哪一條港都客運路線？（例如：6、紅57、205 中華幹線）`);
        setFareCheckStep('route');
        setLoading(false);
        return;
      }

      if (fareCheckStep === 'route') {
        const resolved = await resolveGDBusRoute(text);
        if (!resolved.valid && resolved.needSelection && resolved.candidates.length > 0) {
          // 多筆候選，讓使用者選擇
          const opts = resolved.candidates.slice(0, 6);
          addMsg('assistant', `我找到幾條相近的港都客運路線，請問您搭乘的是哪一條？`, {
            isFareCheckRouteSelect: true, routeCandidates: opts
          });
          setLoading(false);
          return;
        }
        if (!resolved.valid) {
          addMsg('assistant', `目前沒有在港都客運路線中找到「${text}」這條路線。\n\n請確認路線號碼或名稱後重新輸入，例如：紅57、205 中華幹線、50 五福幹線、黃2 幹線等。`, { isRouteNotFound: true });
          setLoading(false);
          return;
        }
        const resolvedRoute = resolved.routeName;
        const dirs = await fetchDirectionsForRoute(resolvedRoute);
        fd.route = resolvedRoute;
        fd.directions = dirs;
        setFareCheckData(fd);
        if (dirs.length > 0) {
          const dirList = dirs.map((d, i) => `${i + 1}. ${d.displayLabel}`).join('\n');
          addMsg('assistant', `好的，我找到您搭乘的路線：${resolvedRoute} 😊\n\n請問當時是往哪個方向搭乘呢？\n${dirList}`, { isFareCheckDirection: true, directions: dirs });
        } else {
          addMsg('assistant', `好的，我找到您搭乘的路線：${resolvedRoute} 😊\n\n目前此路線的方向與站牌資料待補，您可以直接告訴我您記得的行駛方向、上車站、下車站或附近地點，我會先記錄在案件中。`);
        }
        setFareCheckStep('direction');
        setLoading(false);
        return;
      }

      if (fareCheckStep === 'direction') {
        fd.directionLabel = text;
        const matchDir = (fd.directions || []).find(d => d.displayLabel === text || d.displayLabel.includes(text) || text.includes(d.directionType));
        fd.direction = matchDir?.directionType || 'unknown';
        // 載入站牌（依方向篩選、依站序排序、不合併同名站）
        const stops = matchDir
          ? await fetchStopsByDirectionRaw(fd.route, matchDir.directionType)
          : await fetchStops(fd.route);
        fd.stops = stops;
        setFareCheckData(fd);
        const boardingMsg = stops.length > 0
          ? `方向「${text}」記下了 👍\n\n請問您在哪一站上車呢？`
          : `方向「${text}」記下了 👍\n\n目前此路線的站牌資料待補，您可以直接告訴我您記得的上車站、下車站或附近地點，我會先記錄在案件中。`;
        addMsg('assistant', boardingMsg, { isFareCheckStops: true, stops, stepFor: 'boarding' });
        setFareCheckStep('boarding');
        setLoading(false);
        return;
      }

      if (fareCheckStep === 'boarding') {
        fd.boardingStop = text;
        setFareCheckData(fd);
        addMsg('assistant', `上車站「${text}」記下了。\n\n請問您在哪一站下車呢？`, { isFareCheckStops: true, stops: fd.stops || [], stepFor: 'alighting' });
        setFareCheckStep('alighting');
        setLoading(false);
        return;
      }

      if (fareCheckStep === 'alighting') {
        fd.alightingStop = text;
        setFareCheckData(fd);
        addMsg('assistant', `下車站「${text}」記下了 👍\n\n請問系統顯示被扣了幾次？`, { isFareCheckOptions: true, options: CHARGE_COUNT_OPTIONS, stepFor: 'charge_count' });
        setFareCheckStep('charge_count');
        setLoading(false);
        return;
      }

      if (fareCheckStep === 'charge_count') {
        fd.chargeCount = text;
        setFareCheckData(fd);
        addMsg('assistant', `扣款次數「${text}」記下了。\n\n請問您看到的扣款金額是多少？（例如：15、30、45 元）`);
        setFareCheckStep('charged_amount');
        setLoading(false);
        return;
      }

      if (fareCheckStep === 'charged_amount') {
        fd.chargedAmount = text;
        setFareCheckData(fd);
        addMsg('assistant', `扣款金額「${text}」記下了。\n\n請問您使用的是哪一種票卡？`, { isFareCheckOptions: true, options: AI_CARD_TYPE_OPTIONS, stepFor: 'card_type' });
        setFareCheckStep('card_type');
        setLoading(false);
        return;
      }

      if (fareCheckStep === 'card_type') {
        fd.cardType = text;
        setFareCheckData(fd);

        // 1. 優先查三角費率表
        let fareResult, fareReason, matrixSegCount = null, matrixSegLabel = null, fullFareBasis = null, fareRuleSource = null;
        const matrixResult = await getFareSegmentByStops(fd.route, fd.boardingStop, fd.alightingStop);

        if (matrixResult.status === 'matched') {
          fareResult = matrixResult.fare_check_result;
          fareReason = matrixResult.fare_check_reason;
          matrixSegCount = matrixResult.fare_segment_count;
          matrixSegLabel = matrixResult.fare_segment_label;
          fullFareBasis = matrixResult.full_fare_amount;
          fareRuleSource = matrixResult.fare_rule_source;
          fd.fare_matrix_result = matrixResult;
        } else if (matrixResult.status === 'no_route') {
          // fallback to BusStop entity
          const records = await base44.entities.BusStop.filter({ route_name: fd.route, direction_type: fd.direction });
          const sorted = records.sort((a, b) => (a.stop_order ?? 999) - (b.stop_order ?? 999));
          const hasFareData = sorted.some(s => s.fare_full !== null && s.fare_full !== undefined);
          if (!hasFareData) {
            fareResult = 'no_data';
            fareReason = '目前系統尚未取得此路線完整分段收費資料，無法直接判斷是否為兩段式扣款。';
          } else {
            const boardIdx = sorted.findIndex(s => s.stop_name === fd.boardingStop || fd.boardingStop?.includes(s.stop_name) || s.stop_name.includes(fd.boardingStop));
            const alightIdx = sorted.findIndex(s => s.stop_name === fd.alightingStop || fd.alightingStop?.includes(s.stop_name) || s.stop_name.includes(fd.alightingStop));
            if (boardIdx === -1 || alightIdx === -1) {
              fareResult = 'no_data'; fareReason = '無法在站牌資料中找到您提供的站點，無法自動判斷。';
            } else {
              const range = sorted.slice(Math.min(boardIdx, alightIdx), Math.max(boardIdx, alightIdx) + 1);
              fareResult = range.some(s => s.fare_full && s.fare_full > 15) ? 'possible_two_section' : 'unlikely_two_section';
              fareReason = fareResult === 'possible_two_section'
                ? '依站牌資料，您的搭乘區間票價可能涉及兩段式或分段收費。'
                : '依目前站牌資料，您的搭乘區間未明顯顯示為兩段式收費原因。';
            }
          }
        } else {
          fareResult = 'no_data';
          fareReason = matrixResult.fare_check_reason;
        }

        fd.fare_check_result = fareResult;
        fd.fare_check_reason = fareReason;
        fd.fare_segment_count = matrixSegCount;
        fd.fare_segment_label = matrixSegLabel;
        fd.full_fare_basis = fullFareBasis;
        fd.fare_rule_source = fareRuleSource;
        setFareCheckData(fd);

        const summaryLines = [
          `📋 搭乘資訊摘要`,
          `路線：${fd.route}`,
          `方向：${fd.directionLabel || '未提供'}`,
          `上車站：${fd.boardingStop}`,
          `下車站：${fd.alightingStop}`,
          `扣款次數：${fd.chargeCount || '未提供'}`,
          `扣款金額：${fd.chargedAmount || '未提供'} 元`,
          `票卡類型：${fd.cardType || '未提供'}`,
        ].join('\n');

        // 資料不足時帶入 iBus+ 輔助確認資訊
        const IBUSPLUS_FARE_URL = 'https://ibusplus.tbkc.gov.tw/fareSearch';
        const isInsufficient = fareResult === 'no_data' || fareResult === 'unlikely_two_section';
        if (isInsufficient) {
          fd.ibusplus_fare_search_url = IBUSPLUS_FARE_URL;
          fd.fare_verification_note = '已提供 iBus+ 官方票價查詢供乘客確認';
          fd.fare_check_result = 'insufficient_fare_data';
          setFareCheckData(fd);
        }

        const ibusHint = `\n\n如有疑慮，您可以先透過 iBus+ 官方票價查詢確認票價：\n${IBUSPLUS_FARE_URL}\n\n如果確認後仍有扣款疑問，我可以協助您建立票卡問題案件。`;

        let replyContent = '';
        if (fareResult === 'possible_two_section') {
          replyContent = `${summaryLines}\n\n依照您提供的路線與上下車站，這趟區間依站對站票價資料初步判斷可能屬於兩段票，因此扣款金額可能會比一段票高。\n\n若以全票基準判斷，兩段票為 30 元。\n若為學生電子票證，兩段票可能為 20 元。\n若為學生投現，兩段票可能為 30 元。\n若為半票，兩段票可能為 16 元。\n\n這只是依站牌區間做的初步判斷。若您仍認為扣款異常，我可以協助您建立票卡問題案件。`;
        } else if (fareResult === 'likely_one_section') {
          replyContent = `${summaryLines}\n\n依照您提供的路線與上下車站，這趟區間依站對站票價資料初步判斷為一段票。\n\n一段票參考：\n全票 15 元\n學生電子票證 10 元\n學生投現 15 元\n半票 8 元\n\n如果您的實際扣款金額與上述不同，可能與上下車刷卡未完成、前次交易補扣、卡種、優惠資格或行動支付交易狀態有關。`;
        } else if (fareResult === 'unlikely_two_section') {
          replyContent = `${summaryLines}\n\n目前我尚未找到這個路線與上下車站的完整站對站票價資料，因此暫時無法直接判斷是一段票或兩段票。${ibusHint}`;
        } else {
          replyContent = `${summaryLines}\n\n目前我尚未找到這個路線與上下車站的完整站對站票價資料，因此暫時無法直接判斷是一段票或兩段票。${ibusHint}`;
        }

        addMsg('assistant', replyContent, { isFareCheckResult: true, fareCheckData: { ...fd } });
        setFareCheckStep('done');
        setLoading(false);
        return;
      }

      // done — 使用者文字輸入時處理
      if (fareCheckStep === 'done') {
        const classRes = await base44.integrations.Core.InvokeLLM({
          prompt: CLASSIFY_PROMPT(text),
          response_json_schema: { type: 'object', properties: { intent: { type: 'string' }, case_id_mentioned: { type: 'string' }, summary: { type: 'string' } } },
        });
        const cls = typeof classRes === 'string' ? JSON.parse(classRes) : classRes;

        if (cls.intent === 'agree_create') {
          await startFareCheckCaseCollection(fd, text);
          setLoading(false);
          return;
        }

        if (cls.intent === 'decline_create') {
          addMsg('assistant', '好的，沒問題！如果之後有其他問題，隨時可以再找我 😊');
          resetChat();
          setLoading(false);
          return;
        }

        addMsg('assistant', '請問您要建立票卡問題案件嗎？或是重新輸入搭乘站點資訊？');
        setLoading(false);
        return;
      }
    }

    // ── idle 或 advice 階段：先分類 ──
    if (phase === 'idle' || phase === 'done') {
      const classRes = await base44.integrations.Core.InvokeLLM({
        prompt: CLASSIFY_PROMPT(text),
        response_json_schema: {
          type: 'object',
          properties: {
            intent: { type: 'string' },
            case_id_mentioned: { type: 'string' },
            summary: { type: 'string' },
          },
        },
      });
      const cls = typeof classRes === 'string' ? JSON.parse(classRes) : classRes;

      if (cls.case_id_mentioned) {
        // 含案件編號 → 直接查詢
        addMsg('assistant', '我可以協助您查詢案件進度。請輸入當初留下的聯絡電話（或輸入「略過」）：');
        setChatState({ phase: 'tracking', caseCategory: null, draft: {} });
        setTrackingId(cls.case_id_mentioned);
        setTrackingStep('need_phone');
        setLoading(false);
        return;
      }

      // 忘記案件編號意圖
      if (/忘記|不記得|找不到|不知道.*編號|忘了.*案件|不知道.*案件/.test(text) && cls.intent === 'case_tracking') {
        addMsg('assistant', '沒關係，我可以協助您用其他資料找回案件。為了保護您的資料，請提供當初留下的姓名、聯絡電話、案件類型，以及大約建立日期或發生日期。\n\n請問當初留下的姓名是什麼？');
        setChatState({ phase: 'tracking', caseCategory: null, draft: { forgotFlow: true } });
        setTrackingStep('forgot_name');
        setLoading(false);
        return;
      }

      if (cls.intent === 'case_tracking') {
        // 判斷是否為「忘記案件編號」情境
        const isForgot = /忘記|不記得|不知道|找不到|沒有.*編號|沒有.*追蹤/.test(text);
        if (isForgot) {
          addMsg('assistant', '沒關係，我可以協助您用其他資料找回案件。為了保護您的資料，請提供當初留下的姓名、聯絡電話、案件類型，以及大約建立日期或發生日期。\n\n請問當初留下的姓名是什麼？');
          setChatState({ phase: 'tracking', caseCategory: null, draft: { forgotFlow: true } });
          setTrackingStep('forgot_name');
          setLoading(false);
          return;
        }
        addMsg('assistant', '我可以協助您查詢案件進度。\n\n請輸入您的案件追蹤碼（例如：CP-20260620-001）。');
        setChatState({ phase: 'tracking', caseCategory: null, draft: {} });
        setTrackingStep('need_id');
        setLoading(false);
        return;
      }

        if (cls.intent === 'fare_card' && FARE_CHECK_KEYWORDS.test(text)) {
        // 扣款有誤 → 進入扣款判斷流程，先顯示選擇
        addMsg('assistant', FARE_CHECK_INTRO, { isFareCheckIntro: true });
        setChatState({ phase: 'fare_check', caseCategory: 'fare_card', draft: {} });
        setFareCheckStep('intro');
        setFareCheckData({});
        setLoading(false);
        return;
      }

      if (['complaint','bus_service','fare_card','lost_item'].includes(cls.intent)) {
        // 先嘗試直接匹配 QA
        const matchedQA = findMatchingQA(text, cls.intent);
        if (matchedQA) {
          setChatState({ phase: 'advice', caseCategory: cls.intent, draft: {} });
          addMsg('assistant', matchedQA.ai_reply, { isQAAnswer: true, qaData: matchedQA });
          setLoading(false);
          return;
        }
        // 沒有直接匹配 → 顯示分類 QA 選單
        const qaIntros = {
          complaint: '我可以協助您處理乘車服務相關問題。請選擇您遇到的問題類型：',
          bus_service: '我可以協助您處理班次、誤點、路線異動等問題。請選擇您遇到的問題類型：',
          fare_card: '我可以協助您處理票卡扣款、退費、票卡異常或票價相關問題。請選擇您遇到的問題類型：',
          lost_item: '我可以協助您查找遺失物、說明認領方式，或協助建立遺失物通報。請選擇您的問題類型：',
        };
        addMsg('assistant', qaIntros[cls.intent] || INITIAL_ADVICE[cls.intent], { isQACategoryPanel: true, qaCategory: cls.intent });
        setChatState({ phase: 'advice', caseCategory: cls.intent, draft: {} });
        setLoading(false);
        return;
      }

      if (cls.intent === 'accessibility') {
        addMsg('assistant', INITIAL_ADVICE.accessibility);
        setChatState({ phase: 'advice', caseCategory: 'accessibility', draft: {} });
        setLoading(false);
        return;
      }

      // 路線規劃意圖攔截
      if (/規劃|轉乘|從.+到.+怎麼搭|怎麼去|怎麼搭|路線規劃|搭車路線|完整路線/.test(text)) {
        addMsg('assistant', '目前本平台提供港都客運站牌與路線站序查詢，尚未提供完整路線規劃與轉乘建議。若您需要完整路線規劃、轉乘建議或即時公車資訊，建議使用 iBus+ 官方平台查詢：https://ibusplus.tbkc.gov.tw/', { isRoutePlanning: true });
        setLoading(false);
        return;
      }

      // 一般問答
      const generalRes = await base44.integrations.Core.InvokeLLM({
        prompt: `你是「小港」，港都汽車客運的AI客服助手。請用繁體中文親切地回答以下問題，控制在200字內。自稱「小港」。若問題超出範圍，請說明可協助的服務項目。

【高雄市市區公車票價與計費規則（2026年7月1日起）知識庫】

■ 每段票票價
投幣付現：全票15元、學生票15元、半票8元
電子票證／QRCode行動支付：全票15元、學生票10元、半票8元

■ 一段票
全票15元／學生電子票證10元／學生投現15元／半票8元

■ 兩段票
全票30元／學生電子票證20元／學生投現30元／半票16元

■ 里程段次：8公里以內一段票，超過8公里兩段票。

■ 上下車刷卡：所有路線上下車均須刷卡或掃QRCode，含社福卡、月票、行動支付。未完整刷卡可能造成交易未完成、鎖卡、下一趟補扣或解卡費。

■ 鎖卡與補扣：未完整刷卡或掃碼，電子票證可能鎖卡，下一趟補扣解卡費15元（社福卡補扣點數）。行動支付可能由後台補扣解碼費。

■ 社福卡：敬老卡、博愛卡、博愛陪伴卡、仁愛卡等，仍須上下車刷卡；依卡種規則扣點（非扣現金）；點數用罄後可能改扣電子錢包；不併用轉乘優惠。不可以直接用全票15或30元當作社福卡扣款金額。

■ 學生票：電子票證每段10元，投現每段15元；限具照片且在效期內的數位學生證等符合資格卡種。

■ 半票：每段8元，兩段票16元。適用年長者、身心障礙者、兒童等符合資格者。

■ 行動支付：iPASS MONEY、悠遊付、iCashPay、街口支付、TWQR乘車碼等，須上下車掃碼。若未完成下車掃碼，可能由後台補扣。

■ 月票方案：YouBike轉乘優惠、MenGo時數票、199高雄公車暢遊月票、399通勤月票、南高屏999月票。

■ 重複扣款或扣款異常常見原因：
1. 兩段票（全票30元、學生電子20元、半票16元為正常兩段票價格，不是異常）
2. 鎖卡補扣解卡費15元
3. 社福卡點數用罄改扣電子錢包
4. 行動支付後台補扣解碼費
5. 上下車未完整刷卡

■ 重要判斷規則：
- 不可以說「扣30元一定是錯誤」，兩段票全票就是30元
- 回答票價問題時，先判斷一段票或兩段票，再依票種說明可能金額
- 查不到資料時不要硬判斷，應說資料不足
- 不可以說路線不存在或站牌不存在

投現不找零。

■ 固定改道資訊（固定週期／固定時段實施，非臨時）：
1. 69路：星期一 18時至收班，原線→孔鳳路→桂華街→德仁路→原線，影響桂林、桂林路、桂林國小站。
2. 214路：星期二 18時至收班，原線→草衙一路→新衙路→新生路→原線，影響德昌路（德昌街）、同安路、鎮中路口、前鎮行政中心站、興仁國中、興仁公園、興仁路站。
3. 214路：每週四 18時至收班，改道同星期二。
4. 紅2路：每週四 17時至收班，原線→中心路→鳳林路鳳城街→鳳華路→原線，影響大林蒲煉油廠、鳳北路、觀音寺、鳳北路口、鳳林國小（鳳林路）、鳳林國小（鳳西街）、鳳源里、鳳西街、大林浦、鳳林宮站。
5. 紅2、紅8路：每日 15:00～19:00，去程原線→右轉店中路→右轉店北路→右轉立群路→左轉沿海一路→原線（影響紹興街站）；返程原線→漢民路直行→原線（影響小港捷運站）。
乘客詢問固定改道時，可引用上述資訊並引導至「路線異動→固定改道資訊」查看完整內容（https://ibusplus 或本平台路線異動頁）。

問題：${text}`,
      });
      addMsg('assistant', typeof generalRes === 'string' ? generalRes : generalRes?.text || '抱歉，暫時無法回應，請稍後再試。');
      setLoading(false);
      return;
    }

    // ── advice 或 qa_answer 階段 ──
    if (phase === 'advice' || phase === 'qa_answer') {
      // 票卡問題快捷鍵後，若輸入扣款金額相關關鍵字，啟動扣款確認流程
      if (caseCategory === 'fare_card' && FARE_CHECK_KEYWORDS.test(text)) {
        addMsg('assistant', FARE_CHECK_INTRO, { isFareCheckIntro: true });
        setChatState({ phase: 'fare_check', caseCategory: 'fare_card', draft: {} });
        setFareCheckStep('intro');
        setFareCheckData({});
        setLoading(false);
        return;
      }
      // 在分類內，嘗試匹配 QA 知識庫
      if (caseCategory && QA_BY_CATEGORY[caseCategory]) {
        const matchedQA = findMatchingQA(text, caseCategory);
        if (matchedQA) {
          addMsg('assistant', matchedQA.ai_reply, { isQAAnswer: true, qaData: matchedQA });
          setChatState(prev => ({ ...prev, phase: 'qa_answer' }));
          setLoading(false);
          return;
        }
      }

      const classRes = await base44.integrations.Core.InvokeLLM({
        prompt: CLASSIFY_PROMPT(text),
        response_json_schema: {
          type: 'object',
          properties: {
            intent: { type: 'string' },
            case_id_mentioned: { type: 'string' },
            summary: { type: 'string' },
          },
        },
      });
      const cls = typeof classRes === 'string' ? JSON.parse(classRes) : classRes;

      // 票卡問題情境中，若 LLM 判斷為扣款相關，也要觸發扣款確認流程
      if (caseCategory === 'fare_card' && cls.intent === 'fare_card') {
        // 再用關鍵字二次判斷，若可能是扣款問題就導入扣款確認
        const possibleFareIssue = /金額|扣款|扣費|多扣|重複|退費|退款|被扣|扣了|扣兩|刷兩|次數|不對|異常|怪/.test(text);
        if (possibleFareIssue) {
          addMsg('assistant', FARE_CHECK_INTRO, { isFareCheckIntro: true });
          setChatState({ phase: 'fare_check', caseCategory: 'fare_card', draft: {} });
          setFareCheckStep('intro');
          setFareCheckData({});
          setLoading(false);
          return;
        }
      }

      if (cls.intent === 'agree_create') {
        // 開始蒐集
        const newMsgs = [...messages, { role: 'user', content: text }];
        const extracted = await extractFields(caseCategory, newMsgs, text, []);
        const newDraft = { ...draft, ...extracted };
        // 若已有路線，載入方向清單
        const availDirs = newDraft.route ? await fetchDirectionsForRoute(newDraft.route) : [];
        const missing = getMissing(caseCategory, newDraft);

        if (missing.length === 0) {
          const summary = buildSummary(caseCategory, newDraft);
          setPendingSummary({ category: caseCategory, draft: newDraft });
          setChatState({ phase: 'summary', caseCategory, draft: newDraft });
          addMsg('assistant', `好的！我已整理好案件資料，請確認以下內容是否正確：\n\n${summary}\n\n確認無誤後請點擊「確認送出」。`);
        } else {
          setChatState({ phase: 'collecting', caseCategory, draft: newDraft });
          const chatRes = await base44.integrations.Core.InvokeLLM({
            prompt: CHAT_PROMPT(caseCategory, newDraft, missing, buildConversationText([...newMsgs, { role: 'assistant', content: '' }]), availDirs),
          });
          addMsg('assistant', typeof chatRes === 'string' ? chatRes : chatRes?.text || '請繼續提供相關資訊。');
        }
        setLoading(false);
        return;
      }

      if (cls.intent === 'decline_create') {
        addMsg('assistant', '好的，如果之後仍需要協助，您可以隨時告訴我，我可以再幫您建立案件。');
        setChatState({ phase: 'idle', caseCategory: null, draft: {} });
        setLoading(false);
        return;
      }

      // 若同義問其他問題或補充資訊
      const generalRes = await base44.integrations.Core.InvokeLLM({
        prompt: `你是「小港」，港都汽車客運AI客服。使用者目前詢問的是「${CASE_CONFIG[caseCategory]?.label || caseCategory}」相關問題，請親切回答以下內容，並在最後詢問是否需要建立案件。控制在120字內，用繁體中文。自稱「小港」。\n\n使用者：${text}`,
      });
      addMsg('assistant', typeof generalRes === 'string' ? generalRes : generalRes?.text || '您好，請問需要建立案件嗎？');
      setLoading(false);
      return;
    }

    // ── collecting 階段：繼續蒐集欄位 ──
    if (phase === 'collecting') {
      const newMsgs = [...messages, { role: 'user', content: text }];
      const extracted = await extractFields(caseCategory, newMsgs, text, []);
      const newDraft = { ...draft, ...extracted };

      // 若萃取到路線，驗證是否為港都客運（使用統一路線解析）
      if (newDraft.route && newDraft.route !== draft.route) {
        const resolved = await resolveGDBusRoute(newDraft.route);
        if (!resolved.valid && resolved.needSelection && resolved.candidates?.length > 0) {
          // 多筆候選，讓使用者選擇
          setLoading(false);
          setChatState({ phase: 'collecting', caseCategory, draft: { ...draft, route: '' } });
          setMessages(prev => [...prev, {
            role: 'assistant',
            content: `我找到幾條相近的港都客運路線，請問您搭乘的是哪一條？`,
            isFareCheckRouteSelect: true,
            routeCandidates: resolved.candidates.slice(0, 6),
          }]);
          return;
        }
        if (!resolved.valid) {
          setLoading(false);
          setChatState({ phase: 'collecting', caseCategory, draft: { ...draft, route: '' } });
          setMessages(prev => [...prev, {
            role: 'assistant',
            content: `目前沒有在港都客運路線中找到「${newDraft.route}」這條路線。\n\n請確認路線號碼或名稱後重新輸入，例如：紅57、205 中華幹線、50 五福幹線、黃2 幹線等。`,
            isRouteError: true,
          }]);
          return;
        }
        // 以解析後的標準路線名稱更新 draft
        newDraft.route = resolved.routeName;
      }

      const availDirs = newDraft.route ? await fetchDirectionsForRoute(newDraft.route) : [];
      const missing = getMissing(caseCategory, newDraft);

      setChatState({ phase: missing.length === 0 ? 'summary' : 'collecting', caseCategory, draft: newDraft });

      if (missing.length === 0) {
        const summary = buildSummary(caseCategory, newDraft);
        setPendingSummary({ category: caseCategory, draft: newDraft });
        addMsg('assistant', `好的！我已整理好所有必要資料，請確認以下案件內容：\n\n${summary}\n\n確認無誤後請點擊「確認送出」。`);
      } else {
        const chatRes = await base44.integrations.Core.InvokeLLM({
          prompt: CHAT_PROMPT(caseCategory, newDraft, missing, buildConversationText(newMsgs), availDirs),
        });
        addMsg('assistant', typeof chatRes === 'string' ? chatRes : chatRes?.text || '請繼續提供資訊。');
      }
      setLoading(false);
      return;
    }

    // ── summary 階段：處理修改 ──
    if (phase === 'summary') {
      const newMsgs = [...messages, { role: 'user', content: text }];
      const extracted = await extractFields(caseCategory, newMsgs, text, []);
      const updatedDraft = { ...draft, ...extracted };
      const availDirs = updatedDraft.route ? await fetchDirectionsForRoute(updatedDraft.route) : [];
      const missing = getMissing(caseCategory, updatedDraft);

      if (missing.length > 0) {
        setChatState({ phase: 'collecting', caseCategory, draft: updatedDraft });
        const chatRes = await base44.integrations.Core.InvokeLLM({
          prompt: CHAT_PROMPT(caseCategory, updatedDraft, missing, buildConversationText(newMsgs), availDirs),
        });
        addMsg('assistant', typeof chatRes === 'string' ? chatRes : chatRes?.text || '請繼續補充資訊。');
      } else {
        const summary = buildSummary(caseCategory, updatedDraft);
        setPendingSummary({ category: caseCategory, draft: updatedDraft });
        setChatState({ phase: 'summary', caseCategory, draft: updatedDraft });
        addMsg('assistant', `已更新，請再次確認案件內容：\n\n${summary}`);
      }
      setLoading(false);
      return;
    }

    setLoading(false);
  };

  const handleSubmitForm = (e) => {
    if (e) { e.preventDefault(); e.stopPropagation(); }
    const text = input;
    setInput('');
    handleSend(text);
  };

  const phase = chatState.phase;

  return (
    <div className="w-full rounded-2xl bg-gradient-to-br from-sky-50 to-blue-50 border border-sky-200 shadow-sm overflow-hidden">
      <div className="flex flex-col md:flex-row items-stretch gap-0">

        {/* Left: mascot + title */}
        <div className="flex md:flex-col items-center justify-center gap-4 md:gap-2 px-5 py-4 md:py-5 md:w-52 shrink-0 bg-white/60 border-b md:border-b-0 md:border-r border-sky-200">
          <div className="w-20 h-20 md:w-24 md:h-24 rounded-2xl overflow-hidden shrink-0 drop-shadow-md">
            <img
              src="/assets/base44-backup/avatar.png"
              alt="港都小港"
              className="w-full h-full object-contain"
            />
          </div>
          <div className="md:text-center">
            <div className="flex items-center gap-1.5 md:justify-center mb-0.5">
              <div className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              <span className={cn("font-bold text-primary", isElderly ? "text-lg" : "text-sm")}>小港在線服務</span>
            </div>
            <p className={cn("text-sky-600/80", isElderly ? "text-base" : "text-xs")}>
              Hi！我是港都小港，<br className="hidden md:block" />有任何問題都可以問我。
            </p>
          </div>
        </div>

        {/* Right: interaction */}
        <div className="flex-1 px-4 py-4 flex flex-col gap-3 min-h-0">
          <p className={cn("text-muted-foreground hidden md:block", isElderly ? "text-base" : "text-xs")}>
            24 小時為您解答，可協助建立客服案件與查詢進度。
          </p>

          {/* Quick buttons */}
          <div className="flex flex-wrap gap-2">
            {QUICK_BTNS.map(btn => (
              <button
                key={btn.label}
                onClick={() => handleQuick(btn)}
                disabled={loading || submitting}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full border border-sky-200 bg-white hover:bg-sky-50 hover:border-sky-400 text-foreground font-medium transition-colors disabled:opacity-50",
                  isElderly ? "px-4 py-2 text-base" : "px-3 py-1.5 text-xs"
                )}
              >
                <span>{btn.icon}</span>
                {btn.label}
              </button>
            ))}
          </div>

          {/* Messages */}
          <div ref={messagesContainerRef} className="flex flex-col gap-2 max-h-72 overflow-y-auto pr-1">
            <AnimatePresence initial={false}>
              {messages.map((msg, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  className={cn("flex gap-2", msg.role === 'user' ? "justify-end" : "justify-start")}
                >
                  {msg.role === 'assistant' && (
                    <div className="w-6 h-6 rounded-full overflow-hidden shrink-0 mt-1 border border-sky-200 bg-white flex items-center justify-center">
                      {msg.isSubmitting
                        ? <Loader2 className="w-3 h-3 text-blue-500 animate-spin" />
                        : msg.isError
                          ? <AlertCircle className="w-3 h-3 text-red-500" />
                          : <img src="/assets/base44-migrated/chatgpt-image.png" alt="小港" className="w-full h-full object-contain" />
                      }
                    </div>
                  )}
                  <div className={cn(
                    "rounded-2xl px-3 py-2 max-w-[85%]",
                    msg.role === 'user'
                      ? "bg-primary text-primary-foreground"
                      : "bg-white border border-sky-200"
                  )}>
                    <p className={cn("whitespace-pre-line leading-relaxed", isElderly ? "text-base" : "text-sm")}>
                      <LinkifyText>{msg.content}</LinkifyText>
                    </p>
                    <MessageBubbleActions
                      msg={msg}
                      fareCheckStep={fareCheckStep}
                      loading={loading}
                      handleSend={handleSend}
                      resetChat={resetChat}
                      setChatState={setChatState}
                      setFareCheckStep={setFareCheckStep}
                      setFareCheckData={setFareCheckData}
                      addMsg={addMsg}
                      startFareCheckCaseCollection={startFareCheckCaseCollection}
                      setLoading={setLoading}
                      fareCheckIntro={FARE_CHECK_INTRO}
                    />
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>

            {/* Loading indicator */}
            {loading && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex gap-2 justify-start">
                <div className="w-6 h-6 rounded-full overflow-hidden shrink-0 mt-1 border border-sky-200 bg-white flex items-center justify-center">
                  <img src="/assets/base44-migrated/chatgpt-image.png" alt="小港" className="w-full h-full object-contain" />
                </div>
                <div className="bg-white border border-sky-200 rounded-2xl px-3 py-2">
                  <p className={cn("text-muted-foreground", isElderly ? "text-base" : "text-sm")}>小港正在思考中…</p>
                </div>
              </motion.div>
            )}
            <div />
          </div>

          {/* 案件摘要確認按鈕 */}
          <AnimatePresence>
            {phase === 'summary' && pendingSummary && !submitting && (
              <motion.div
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="flex gap-2 flex-wrap"
              >
                <button
                  onClick={handleConfirmSubmit}
                  disabled={submitting}
                  className={cn(
                    "flex items-center gap-1.5 rounded-xl bg-emerald-500 text-white font-medium hover:bg-emerald-600 transition-colors disabled:opacity-50",
                    isElderly ? "px-5 py-3 text-base" : "px-4 py-2 text-sm"
                  )}
                >
                  <CheckCircle className="w-4 h-4" />
                  確認送出
                </button>
                <button
                  onClick={() => {
                    addMsg('assistant', '請問您想修改哪一項資料？請直接輸入修改的內容。');
                    setChatState(prev => ({ ...prev, phase: 'summary' }));
                  }}
                  className={cn(
                    "flex items-center gap-1.5 rounded-xl border border-border bg-white text-foreground font-medium hover:bg-muted transition-colors",
                    isElderly ? "px-5 py-3 text-base" : "px-4 py-2 text-sm"
                  )}
                >
                  <Edit3 className="w-4 h-4" />
                  修改內容
                </button>
              </motion.div>
            )}
            {submitting && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex items-center gap-2 text-muted-foreground">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span className={isElderly ? "text-base" : "text-sm"}>案件建立中，請稍候…</span>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Input */}
          <form onSubmit={handleSubmitForm} className="flex gap-2 mt-auto">
            <input
              value={input}
              onChange={e => setInput(e.target.value)}
              placeholder={
                phase === 'tracking' && trackingStep === 'need_id'
                  ? "請輸入案件追蹤碼，例如：CP-20260620-001"
                  : phase === 'tracking' && trackingStep === 'need_phone'
                    ? "請輸入聯絡電話（或輸入「略過」）"
                    : "請輸入您的問題或回答..."
              }
              disabled={loading || submitting}
              onCompositionStart={() => setIsComposing(true)}
              onCompositionEnd={() => setIsComposing(false)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  if (isComposing || e.nativeEvent.isComposing || e.keyCode === 229) return;
                  e.preventDefault();
                  e.stopPropagation();
                  if (!loading && !submitting && input.trim()) {
                    const text = input;
                    setInput('');
                    handleSend(text);
                  }
                }
              }}
              className={cn(
                "flex-1 rounded-xl border border-sky-200 bg-white px-4 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary/50 transition-all placeholder:text-muted-foreground/60 disabled:opacity-50",
                isElderly ? "h-14 text-base" : "h-10 text-sm"
              )}
            />
            <button
              type="button"
              onClick={handleSubmitForm}
              disabled={loading || submitting || !input.trim()}
              className={cn(
                "rounded-xl bg-primary text-primary-foreground flex items-center justify-center hover:bg-primary/90 transition-colors disabled:opacity-50",
                isElderly ? "w-14 h-14" : "w-10 h-10"
              )}
            >
              <Send className={isElderly ? "w-5 h-5" : "w-4 h-4"} />
            </button>
          </form>

          <p className={cn("text-muted-foreground/60", isElderly ? "text-sm" : "text-xs")}>
            ⓘ 小港會參考本公司公開資訊回答。AI 建立的案件與手動表單案件統一編號，可至「案件查詢追蹤」查詢。
          </p>
        </div>
      </div>
    </div>
  );
}