import React from 'react';
import { ArrowLeft, Zap, ExternalLink } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card.jsx';
import { useElderlyMode } from '@/lib/ElderlyModeContext.jsx';
import { cn } from '@/lib/utils.js';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';

const powerBankItems = [
  {
    num: '一、適用範圍',
    items: [
      '1. 僅規範為手機等電子產品充電之行動電源，不包含其他含鋰電池產品。',
      '2. 不適用航空運輸（已有國際規範），以及民眾單獨託運貨物。',
    ],
  },
  {
    num: '二、出門前請注意',
    items: [
      '1. 選購合格產品：請購買有檢驗合格標章或符合國際安全標準的行動電源。',
      '2. 遵守容量限制：依各運具規定，攜帶符合容量上限的行動電源。',
      '3. 異常電池不要帶：若行動電源有膨脹、漏液、破損或異味，請勿再使用，並妥善回收處理，也不要帶上車（船）。',
    ],
  },
  {
    num: '三、搭乘途中注意事項',
    subSections: [
      {
        title: '攜帶與放置',
        items: [
          '1. 一定要隨身攜帶：行動電源不得放入託運行李。',
          '2. 請妥善個別包裝行動電源，避免碰撞、摔落或接觸金屬製品。',
        ],
      },
      {
        title: '使用方式',
        items: [
          '1. 使用行動電源充電時請保持通風，避免放在包包或密閉空間，也不要無人看管。',
          '2. 搭乘運具期間，避免長時間使用行動電源。',
          '3. 行動電源充電時，避免供電給電子產品；使用電子產品時，避免同時用行動電源充電，以免過熱。',
          '4. 勿自行使用延長線或多孔插座同時充二個以上行動電源或電子產品。',
        ],
      },
    ],
  },
  {
    num: '四、發生異常時怎麼辦',
    items: ['若發現行動電源冒煙、過熱、異味或起火，請立刻通知車長、服務人員或駕駛，並配合處理。'],
  },
  {
    num: '五、責任提醒',
    items: ['旅客因不當使用或保管行動電源造成事故，須依法負相關責任。'],
  },
  {
    num: '六、自訂規定',
    items: ['各運具主管機關及業者，可依本注意事項內容，訂定更具體的執行或宣導規定。'],
  },
];

export default function PowerBankSafety() {
  const { isElderly } = useElderlyMode();

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 space-y-8">
      <Link to="/info-center" className="inline-flex items-center gap-1.5 text-muted-foreground hover:text-primary transition-colors">
        <ArrowLeft className="w-4 h-4" />
        <span className={cn(isElderly ? "text-base" : "text-sm")}>返回資訊專區</span>
      </Link>

      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="text-center">
        <div className="inline-flex items-center gap-2 bg-yellow-100 text-yellow-700 rounded-full px-4 py-1.5 mb-3">
          <Zap className="w-4 h-4" />
          <span className={cn("font-medium", isElderly ? "text-base" : "text-sm")}>港都汽車客運</span>
        </div>
        <h1 className={cn("font-extrabold text-foreground", isElderly ? "text-3xl" : "text-2xl")}>
          行動電源安全注意事項
        </h1>
        <p className={cn("text-muted-foreground mt-1", isElderly ? "text-base" : "text-sm")}>
          Safety Tips for Passengers Carrying Power Banks on Public Transportation
        </p>
      </motion.div>

      <Card className="border border-yellow-200/80 shadow-sm bg-yellow-50/10">
        <CardHeader className="pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-yellow-100 flex items-center justify-center">
              <Zap className="w-5 h-5 text-yellow-600" />
            </div>
            <CardTitle className={cn(isElderly ? "text-xl" : "text-lg")}>旅客搭乘公共運輸攜帶行動電源安全注意事項</CardTitle>
          </div>
        </CardHeader>
        <CardContent className={cn("space-y-3 text-muted-foreground", isElderly ? "text-base" : "text-sm")}>
          {powerBankItems.map((section, i) => (
            <div key={i} className="bg-white rounded-lg p-4 border border-border/50">
              <p className="font-semibold text-foreground mb-2">{section.num}</p>
              {section.items && section.items.map((item, j) => (
                <p key={j} className="leading-relaxed mb-1 last:mb-0">{item}</p>
              ))}
              {section.subSections && section.subSections.map((sub, k) => (
                <div key={k} className="mt-2">
                  <p className="font-medium text-foreground/80 mb-1">▸ {sub.title}</p>
                  {sub.items.map((item, j) => (
                    <p key={j} className="leading-relaxed mb-1 last:mb-0 pl-3">{item}</p>
                  ))}
                </div>
              ))}
            </div>
          ))}
          <a
            href="http://www.gdbus.com.tw/service/terms3.htm"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-primary hover:underline text-xs mt-2"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            查看官方原始頁面
          </a>
        </CardContent>
      </Card>
    </div>
  );
}