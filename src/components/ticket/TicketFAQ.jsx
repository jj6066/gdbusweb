import React, { useState } from 'react';
import { ChevronDown, Sparkles } from 'lucide-react';
import { cn } from '@/lib/utils.js';
import { motion, AnimatePresence } from 'framer-motion';

// ── 共用：票價卡片表格（桌面 table / 手機 cards）──────────
const PricingTable = ({ rows, highlightCol, note, isElderly }) => {
  const textSm = isElderly ? 'text-base' : 'text-sm';
  const textXs = isElderly ? 'text-sm' : 'text-xs';
  const cols = rows[0].values.map((_, i) => i);

  return (
    <div className="space-y-3">
      {/* Desktop */}
      <div className="hidden sm:block overflow-x-auto rounded-xl border border-sky-200">
        <table className="w-full text-center">
          <thead>
            <tr className="bg-sky-50 border-b border-sky-200">
              <th className={cn('px-4 py-3 text-left font-semibold text-foreground', textSm)}>付費方式</th>
              {rows[0].values.map((v, ci) => (
                <th key={ci} className={cn('px-4 py-3 font-semibold', textSm, ci === highlightCol ? 'text-sky-700 bg-sky-100/60' : 'text-foreground')}>
                  {v.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, ri) => (
              <tr key={ri} className={ri < rows.length - 1 ? 'border-b border-border' : ''}>
                <td className={cn('px-4 py-3 text-left font-medium text-foreground', textSm)}>{row.method}</td>
                {row.values.map((v, ci) => (
                  <td key={ci} className={cn('px-4 py-3', textSm,
                    ci === highlightCol && ri === row.highlightRow ? 'font-bold text-sky-700 bg-sky-100/60' :
                    ci === highlightCol ? 'text-muted-foreground bg-sky-50/40' :
                    'text-muted-foreground'
                  )}>
                    {v.price}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile cards */}
      <div className="sm:hidden space-y-3">
        {rows.map((row, ri) => (
          <div key={ri} className="rounded-xl border border-sky-200 overflow-hidden">
            <div className={cn('px-4 py-2 font-semibold', ri === 1 ? 'bg-sky-100 text-sky-800' : 'bg-sky-50 text-foreground', textSm)}>
              {row.method}
            </div>
            <div className="px-4 py-3 grid gap-2 text-center" style={{ gridTemplateColumns: `repeat(${row.values.length}, 1fr)` }}>
              {row.values.map((v, ci) => {
                const hl = ci === highlightCol && ri === (row.highlightRow ?? 1);
                return (
                  <div key={ci} className={cn('rounded-lg py-2', hl ? 'bg-sky-100/70' : 'bg-muted/40')}>
                    <div className={cn('text-muted-foreground', textXs)}>{v.label}</div>
                    <div className={cn('font-bold mt-0.5', hl ? 'text-sky-700' : 'text-foreground', textSm)}>{v.price}</div>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {note && (
        <p className={cn('text-muted-foreground italic', textXs)}>{note}</p>
      )}
    </div>
  );
};

// ── 共用：重點提醒區塊 ──────────────────────────────────────
const TipsBox = ({ tips, isElderly }) => {
  const textSm = isElderly ? 'text-base' : 'text-sm';
  const textXs = isElderly ? 'text-sm' : 'text-xs';
  return (
    <div className="rounded-xl bg-blue-50 border border-blue-100 p-4 space-y-1.5">
      <p className={cn('font-semibold text-blue-800 mb-2', textSm)}>重點提醒</p>
      {tips.map((tip, i) => (
        <p key={i} className={cn('text-blue-700 leading-relaxed', textXs)}>{i + 1}. {tip}</p>
      ))}
    </div>
  );
};

// ── 票價總表 ────────────────────────────────────────────────
const FarePriceTable = ({ isElderly }) => {
  const textSm = isElderly ? 'text-base' : 'text-sm';
  return (
    <div className="space-y-4">
      <p className={cn('text-muted-foreground', textSm)}>高雄市市區公車段次票價自 2026 年 7 月 1 日起適用。</p>
      <PricingTable
        isElderly={isElderly}
        highlightCol={1}
        rows={[
          {
            method: '投幣付現',
            highlightRow: -1,
            values: [{ label: '全票', price: '15 元' }, { label: '學生票', price: '15 元' }, { label: '半票', price: '8 元' }],
          },
          {
            method: '電子票證 / QRCode 乘車碼',
            highlightRow: 1,
            values: [{ label: '全票', price: '15 元' }, { label: '學生票', price: '10 元 ✦' }, { label: '半票', price: '8 元' }],
          },
        ]}
      />
      <TipsBox isElderly={isElderly} tips={[
        '建議使用電子票證或 QRCode 乘車碼。',
        '學生票使用電子票證時，每段為 10 元。✦',
        '投幣付現不找零，請自備零錢。',
        '半票優惠對象包含符合資格之年長者、身心障礙者及兒童等，必要時請主動出示相關證件。',
        '搭乘高雄市公車，上車與下車都需要刷卡或掃 QRCode 乘車碼。',
      ]} />
    </div>
  );
};

// ── 兩段票說明 ──────────────────────────────────────────────
const TwoSectionFare = ({ isElderly }) => {
  const textSm = isElderly ? 'text-base' : 'text-sm';
  return (
    <div className="space-y-4">
      <p className={cn('text-muted-foreground', textSm)}>高雄市市區公車採里程段次計費：<br />・8 公里以內：收一段票　・超過 8 公里：收兩段票</p>
      <PricingTable
        isElderly={isElderly}
        highlightCol={1}
        rows={[
          {
            method: '電子票證（一段）',
            highlightRow: -1,
            values: [{ label: '全票', price: '15 元' }, { label: '學生票', price: '10 元 ✦' }, { label: '半票', price: '8 元' }],
          },
          {
            method: '電子票證（兩段）',
            highlightRow: 1,
            values: [{ label: '全票', price: '30 元' }, { label: '學生票', price: '20 元 ✦' }, { label: '半票', price: '16 元' }],
          },
        ]}
        note="實際扣款仍依路線與搭乘區間而定，部分特殊路線收費規則可能不同。"
      />
      <TipsBox isElderly={isElderly} tips={[
        '若被扣 30 元，常見原因是搭乘距離超過 8 公里，系統收兩段票（全票 15×2 = 30 元）。',
        '電子票證學生票兩段為 20 元（10×2）。✦',
        '若不確定是否為兩段票，可使用小港的扣款確認流程初步判斷。',
      ]} />
    </div>
  );
};

// ── 票價計算說明（簡版，含投幣對照）──────────────────────────
const FareCalcTable = ({ isElderly }) => {
  const textSm = isElderly ? 'text-base' : 'text-sm';
  return (
    <div className="space-y-4">
      <p className={cn('text-muted-foreground', textSm)}>高雄市區公車採里程段次計費，以下為每段票價對照。</p>
      <PricingTable
        isElderly={isElderly}
        highlightCol={1}
        rows={[
          {
            method: '投幣付現',
            highlightRow: -1,
            values: [{ label: '全票', price: '15 元' }, { label: '學生票', price: '15 元' }, { label: '半票', price: '8 元' }],
          },
          {
            method: '電子票證 / QRCode',
            highlightRow: 1,
            values: [{ label: '全票', price: '15 元' }, { label: '學生票', price: '10 元 ✦' }, { label: '半票', price: '8 元' }],
          },
        ]}
        note="若路線屬特殊路線或月票適用範圍，則依該規定計算。"
      />
      <TipsBox isElderly={isElderly} tips={[
        '8 公里以內一段票，超過 8 公里兩段票。',
        '投現學生票無優惠，建議改刷電子票證每段省 5 元。✦',
      ]} />
    </div>
  );
};

// ── 學生票說明 ──────────────────────────────────────────────
const StudentFareTable = ({ isElderly }) => {
  const textSm = isElderly ? 'text-base' : 'text-sm';
  return (
    <div className="space-y-4">
      <PricingTable
        isElderly={isElderly}
        highlightCol={0}
        rows={[
          {
            method: '電子票證 / QRCode',
            highlightRow: 0,
            values: [{ label: '學生票', price: '10 元 ✦' }],
          },
          {
            method: '投幣付現',
            highlightRow: -1,
            values: [{ label: '學生票', price: '15 元' }],
          },
        ]}
      />
      <p className={cn('text-muted-foreground', textSm)}>
        適用卡種（須符合資格且在效期內）：<br />
        ・數位學生證（有照片、在效期內）<br />
        ・高雄學生認同卡等符合資格卡種
      </p>
      <TipsBox isElderly={isElderly} tips={[
        '學生票刷電子票證每段 10 元，比投現少 5 元。✦',
        '學生卡有年度更新限制，開學後記得重新認證！',
        '若感應後未套用學生優惠，可建立票卡問題案件申請查詢。',
      ]} />
    </div>
  );
};

// ── 半票說明 ────────────────────────────────────────────────
const HalfFareTable = ({ isElderly }) => {
  const textSm = isElderly ? 'text-base' : 'text-sm';
  return (
    <div className="space-y-4">
      <PricingTable
        isElderly={isElderly}
        highlightCol={0}
        rows={[
          {
            method: '電子票證 / 投幣付現',
            highlightRow: 0,
            values: [{ label: '半票（每段）', price: '8 元' }],
          },
        ]}
      />
      <p className={cn('text-muted-foreground', textSm)}>
        半票優惠對象包含：<br />
        ・符合資格之年長者<br />
        ・身心障礙者（依卡種）<br />
        ・兒童（依年齡規定）<br />
        ・其他依規定享有半票優惠者
      </p>
      <TipsBox isElderly={isElderly} tips={[
        '半票電子票證與投幣付現票價相同，均為每段 8 元。',
        '使用半票或優惠票種時，必要時應出示相關證件供查驗。',
      ]} />
    </div>
  );
};

// ── FAQ 資料 ─────────────────────────────────────────────────
const faqs = [
  // 一、基本票價
  { emoji: '🚌', q: '高雄市公車票價是多少？（2026年7月1日起適用）', customKey: 'fare_total' },
  {
    emoji: '🪙',
    q: '現金也可以搭嗎？有找零嗎？',
    a: '可以使用現金投幣搭乘，但公車不找零，請自備零錢。強烈建議使用電子票證，學生票可享刷卡優惠（投現 15 元，刷卡只要 10 元）。',
  },
  {
    emoji: '💳',
    q: '悠遊卡、一卡通搭港都客運有什麼優惠？',
    a: `可使用電子票證（悠遊卡、一卡通、icash2.0 等）搭乘，一般成人票價為每段 15 元。\n\n優惠方案：\n• 學生票刷卡每段 10 元（投現仍以 15 元計算）\n• 持高雄市敬老卡、博愛卡、博愛陪伴卡、仁愛卡等社福卡，依社福卡資格享有優惠\n• 敬老卡、愛心卡另享全額補助，請確認卡片已完成記名申請`,
  },

  // 二、上下車刷卡規定
  {
    emoji: '📲',
    q: '搭公車一定要上下車都刷卡嗎？',
    a: `是的。高雄市公車全部路線皆實施電子票證或行動支付，上車與下車都需要刷卡或掃 QRCode 乘車碼。\n\n以下情況也需要上下車刷卡或掃碼：\n• 使用社福卡（敬老卡、博愛卡等）\n• 使用定期套票、通勤月票\n• 使用行動支付（iPASS MONEY、悠遊付等）\n\n若未完整刷卡或掃碼，系統可能會視為交易未完成。`,
  },

  // 三、鎖卡與解卡
  {
    emoji: '😱',
    q: '忘記下車感應會怎樣？',
    a: `如果下車時忘記刷卡或掃 QRCode，系統可能會判定為未完成下車感應，票證可能被鎖卡。\n\n下一次搭車時，需要補扣解卡費用 15 元後才能恢復正常使用。社福卡則依卡種補扣點數。\n\n建議養成「上下車都刷卡」的好習慣！`,
  },
  {
    emoji: '🔒',
    q: '票卡被鎖卡了怎麼辦？',
    a: `票卡鎖卡通常是因為上車或下車未完整刷卡或掃碼，系統視為交易未完成所致。\n\n解鎖方式：\n• 一般電子票證：下一趟搭乘時補扣解卡費用 15 元，系統自動解鎖\n• 社福卡：依卡種補扣點數解鎖\n\n注意：下一趟可能同時產生「解卡手續費 + 當次基本車資」，看起來像多扣一次，這是正常流程。若確認非上述原因，可建立票卡問題案件請客服協助查詢。`,
  },

  // 四、為何扣 30 元 / 看起來像重複扣款
  {
    emoji: '🪙',
    q: '為什麼我搭公車被扣 30 元，看起來像重複扣款？',
    a: `可能原因包含：\n\n1. 搭乘距離超過 8 公里，收兩段票（全票 15×2 = 30 元）\n2. 上下車未完整刷卡或掃碼，下一趟補扣解卡費（15 元）+ 當次車資\n3. 前一趟鎖卡，本趟自動補扣解卡費\n4. 社福卡點數用罄後改扣電子錢包儲值金額\n5. 行動支付由後台補扣解碼手續費\n\n如果您不確定是否為正常扣款，可以使用小港的「扣款狀況確認流程」，輸入路線、上車站、下車站與扣款金額，小港會先協助初步判斷；若仍有疑問，也可以建立票卡問題案件。`,
  },
  {
    emoji: '🔄',
    q: '一次被扣了兩次錢，怎麼辦？',
    a: '可能是感應區附近刷到兩次、讀卡機誤讀，或是前一趟鎖卡補扣解卡費。請記下日期、路線（含上下車站名）及使用卡片之號碼，可先使用小港的扣款確認流程初步判斷，或至港都客運建立票卡問題案件申請退費核查，如審查結果屬實，7-14 個工作天處理完畢。',
  },

  // 五、兩段式 / 里程段次收費
  { emoji: '📏', q: '什麼是兩段票？什麼情況會被收兩段？', customKey: 'two_section' },
  { emoji: '🚌', q: '港都客運的票價怎麼計算，是計次還是計程？', customKey: 'fare_calc' },

  // 六、社福卡
  {
    emoji: '🧓',
    q: '65歲以上長者搭車要辦什麼卡？社福卡怎麼使用？',
    a: `65 歲以上長者須持「敬老悠遊卡」或「敬老一卡通」，到各區公所、捷運站申辦記名後即可免費搭乘。\n\n社福卡使用注意事項：\n• 敬老卡、博愛卡、博愛陪伴卡、仁愛卡等屬社福卡\n• 社福卡仍須上下車刷卡，未刷卡一樣可能鎖卡\n• 社福卡依卡種規則扣點（非扣現金）\n• 社福卡點數用罄時，可能改扣電子錢包儲值金額\n• 社福卡不併用轉乘優惠`,
  },

  // 七、學生票與半票
  { emoji: '🎓', q: '學生優惠是什麼？哪些卡片可以用？', customKey: 'student_fare' },
  { emoji: '👶', q: '半票是什麼，誰可以使用？', customKey: 'half_fare' },
  {
    emoji: '♿',
    q: '身心障礙者搭公車怎麼刷卡？',
    a: '持「愛心悠遊卡」或「愛心一卡通」（須完成記名）搭乘，系統自動套用免費優惠。若感應後仍被扣款，請攜帶身心障礙證明及卡片到站場窗口申請退費，或建立票卡問題案件。',
  },

  // 八、行動支付
  {
    emoji: '📱',
    q: '可以用手機或行動支付搭公車嗎？',
    a: `可以。高雄市公車支援多種行動支付方式：\n\n• iPASS MONEY\n• 悠遊付\n• iCashPay\n• 街口支付\n• TWQR 乘車碼 等\n\n使用行動支付搭乘，同樣需要上車與下車都掃 QRCode 乘車碼。若下車未完成掃碼，系統可能由後台比對交易資料並補扣解碼手續費。`,
  },

  // 三角費率表相關
  {
    emoji: '🔢',
    q: '為什麼我搭 6 路從左營南站到加昌路口（捷運後勁站）會被扣比較多？',
    a: `依 6 路環狀線站對站全票三角費率表，左營南站到加昌路口（捷運後勁站）的全票基準為 30 元，因此此區間可初步判斷為兩段票。\n\n若您使用學生票或半票，系統會先依全票資料判斷段數，再依票種套用對應規則：\n• 兩段票 · 全票：30 元\n• 兩段票 · 電子票證學生票：20 元\n• 兩段票 · 學生投現：30 元\n• 兩段票 · 半票：16 元\n\n若您仍認為扣款異常，可以使用小港的扣款狀況確認流程，或建立票卡問題案件由客服協助查詢。`,
  },
  {
    emoji: '📐',
    q: '三角費率表都是全票，我使用學生票或半票也可以判斷嗎？',
    a: `可以。系統會先用全票三角費率表判斷該站對站區間是一段票或兩段票，再依票種套用學生票或半票規則。\n\n全票 15 元（一段票）對應票價：\n• 全票：15 元\n• 電子票證學生票：10 元\n• 投現學生票：15 元\n• 半票：8 元\n\n全票 30 元（兩段票）對應票價：\n• 全票：30 元\n• 電子票證學生票：20 元\n• 投現學生票：30 元\n• 半票：16 元\n\n若為社福卡（敬老卡等），請依社福卡扣點規則計算，不適用上述票價換算。實際扣款仍需依卡種、刷卡紀錄與系統交易資料為準。`,
  },

  // 九、月票與轉乘優惠
  { emoji: '🎫', q: '有哪些優惠票種與月票方案？', customKey: 'discount_passes' },
  {
    emoji: '🔄',
    q: '搭公車轉乘可以免費嗎？有哪些月票方案？',
    a: `一般單次搭乘，原則上仍依票價規則扣款，非所有轉乘都自動免費。\n\n目前可參考的方案：\n• YouBike2.0 轉乘公車優惠\n• MenGo 24/48/72 小時時數票\n• 199 高雄公車暢遊月票\n• 399 通勤月票\n• 南高屏 999 通勤月票\n\n相關方案細節請以官方公告或 MenGo 官方資訊為準，如有疑問可洽客服。`,
  },
];

// ── 優惠票種與月票 ──────────────────────────────────────────
const DiscountPasses = ({ isElderly }) => {
  const textSm = isElderly ? 'text-base' : 'text-sm';
  const textXs = isElderly ? 'text-sm' : 'text-xs';

  const discountTypes = [
    { label: '學生票（電子票證）', price: '10 元/段', highlight: true, note: '限在效期內數位學生證等符合資格卡種' },
    { label: '半票（年長者/身障/兒童）', price: '8 元/段', highlight: false, note: '必要時請出示相關證件' },
    { label: '社福卡（敬老/博愛/仁愛卡）', price: '依卡種扣點', highlight: false, note: '仍須上下車刷卡；點數用罄後可能改扣電子錢包' },
  ];

  const passes = [
    { name: 'YouBike2.0 轉乘優惠', desc: '騎 YouBike 後轉乘公車享優惠' },
    { name: 'MenGo 時數票', desc: '24 / 48 / 72 小時時數票' },
    { name: '199 高雄公車暢遊月票', desc: '月票方案，詳情請以官方公告為準' },
    { name: '399 通勤月票', desc: '月票方案，詳情請以官方公告為準' },
    { name: '南高屏 999 通勤月票', desc: '月票方案，詳情請以官方公告為準' },
  ];

  return (
    <div className="space-y-4">
      <p className={cn('text-muted-foreground', textSm)}>以下為主要優惠票種與月票方案說明。</p>

      {/* Discount ticket types */}
      <div className="rounded-xl border border-sky-200 overflow-hidden">
        <div className="bg-sky-50 border-b border-sky-200 px-4 py-2">
          <p className={cn('font-semibold text-sky-800', textSm)}>優惠票種</p>
        </div>
        <div className="divide-y divide-border">
          {discountTypes.map((item) => (
            <div key={item.label} className={cn('flex items-start justify-between px-4 py-3 gap-3', item.highlight ? 'bg-sky-50/40' : '')}>
              <div className="flex-1">
                <p className={cn('font-medium text-foreground', textSm)}>{item.label}</p>
                {item.note && <p className={cn('text-muted-foreground mt-0.5', textXs)}>{item.note}</p>}
              </div>
              <span className={cn('font-bold shrink-0', item.highlight ? 'text-sky-700' : 'text-foreground', textSm)}>{item.price}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Monthly passes */}
      <div className="rounded-xl border border-violet-200 overflow-hidden">
        <div className="bg-violet-50 border-b border-violet-200 px-4 py-2">
          <p className={cn('font-semibold text-violet-800', textSm)}>月票與定期票方案</p>
        </div>
        <div className="divide-y divide-border">
          {passes.map((p) => (
            <div key={p.name} className="px-4 py-3">
              <p className={cn('font-medium text-foreground', textSm)}>{p.name}</p>
              <p className={cn('text-muted-foreground mt-0.5', textXs)}>{p.desc}</p>
            </div>
          ))}
        </div>
      </div>

      <TipsBox isElderly={isElderly} tips={[
        '相關方案細節請以官方公告或 MenGo 官方資訊為準。',
        '社福卡（敬老卡等）不併用轉乘優惠。',
        '如有疑問可洽港都客運客服。',
      ]} />
    </div>
  );
};

const CUSTOM_COMPONENTS = {
  fare_total: FarePriceTable,
  two_section: TwoSectionFare,
  fare_calc: FareCalcTable,
  student_fare: StudentFareTable,
  half_fare: HalfFareTable,
  discount_passes: DiscountPasses,
};

export default function TicketFAQ({ isElderly }) {
  const [openIdx, setOpenIdx] = useState(null);

  return (
    <section className="mt-10">
      <div className="flex items-center gap-3 mb-5">
        <div className="w-9 h-9 rounded-xl bg-violet-500/10 flex items-center justify-center">
          <Sparkles className="w-5 h-5 text-violet-500" />
        </div>
        <div>
          <h2 className={cn('font-bold text-foreground', isElderly ? 'text-2xl' : 'text-xl')}>
            票卡常見問題 Q&A
          </h2>
          <p className={cn('text-muted-foreground', isElderly ? 'text-base' : 'text-sm')}>
            搭車前先看這裡，搞懂票卡不再傻傻被扣！
          </p>
        </div>
      </div>

      <div className="space-y-2">
        {faqs.map((faq, i) => {
          const isOpen = openIdx === i;
          const CustomContent = faq.customKey ? CUSTOM_COMPONENTS[faq.customKey] : null;
          return (
            <div
              key={i}
              className={cn(
                'rounded-2xl border transition-all duration-200 overflow-hidden',
                isOpen ? 'border-violet-300 bg-violet-50/60 shadow-sm' : 'border-border bg-card hover:border-violet-200 hover:bg-violet-50/30'
              )}
            >
              <button
                className="flex items-center gap-3 w-full px-5 py-4 text-left"
                aria-expanded={isOpen}
                onClick={() => setOpenIdx(isOpen ? null : i)}
              >
                <span className="text-2xl shrink-0">{faq.emoji}</span>
                <span className={cn('flex-1 font-medium text-foreground', isElderly ? 'text-base' : 'text-sm')}>
                  {faq.q}
                </span>
                <ChevronDown
                  className={cn(
                    'w-4 h-4 shrink-0 text-violet-400 transition-transform duration-200',
                    isOpen && 'rotate-180'
                  )}
                />
              </button>
              <AnimatePresence initial={false}>
                {isOpen && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.2 }}
                  >
                    <div className="px-5 pb-5 pl-16">
                      {CustomContent
                        ? <CustomContent isElderly={isElderly} />
                        : <p className={cn('text-muted-foreground leading-relaxed whitespace-pre-line', isElderly ? 'text-base' : 'text-sm')}>{faq.a}</p>
                      }
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          );
        })}
      </div>
    </section>
  );
}