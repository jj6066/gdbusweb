import React from 'react';
import { ArrowLeft, ExternalLink, Building2, Train, CreditCard, Link2, Bus } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Card, CardContent } from '@/components/ui/card.jsx';
import { Button } from '@/components/ui/button.jsx';
import { useElderlyMode } from '@/lib/ElderlyModeContext.jsx';
import { cn } from '@/lib/utils.js';
import { motion } from 'framer-motion';

const fadeUp = (delay = 0) => ({
  initial: { opacity: 0, y: 20 },
  animate: { opacity: 1, y: 0 },
  transition: { delay, duration: 0.4 },
});

const linkGroups = [
  {
    category: '政府機關',
    icon: Building2,
    color: 'from-blue-500 to-blue-600',
    iconBg: 'bg-blue-100',
    iconColor: 'text-blue-600',
    links: [
      { name: '交通部', url: 'https://www.motc.gov.tw/ch/index' },
      { name: '交通部公路總局', url: 'http://www.thb.gov.tw/' },
      { name: '高雄市政府交通局', url: 'http://www.tbkc.gov.tw/' },
      { name: '高雄市公車動態查詢系統', url: 'https://ibus.tbkc.gov.tw/ibus/' },
      { name: '高雄市政府', url: 'http://www.kcg.gov.tw/' },
    ],
  },
  {
    category: '大眾運輸',
    icon: Train,
    color: 'from-emerald-500 to-teal-600',
    iconBg: 'bg-emerald-100',
    iconColor: 'text-emerald-600',
    links: [
      { name: '高雄捷運股份有限公司', url: 'http://www.krtc.com.tw/' },
      { name: '高雄市公共自行車', url: 'https://www.youbike.com.tw/region/kcg/' },
      { name: '台灣高鐵股份有限公司', url: 'http://www.thsrc.com.tw/index.html' },
      { name: '台灣鐵路管理局', url: 'https://www.railway.gov.tw/tra-tip-web/tip' },
      { name: '高雄市輪船股份有限公司', url: 'http://kcs.kcg.gov.tw/' },
      { name: '南台灣客運', url: 'http://www.stbus.com.tw/' },
      { name: '義大客運', url: 'http://www.edabus.com.tw/' },
      { name: '高雄客運', url: 'http://www.ksbus.com.tw/' },
      { name: '東南客運', url: 'http://southeastbus.com/' },
      { name: '漢程客運', url: 'http://www.ibus.com.tw/city-bus/khh/' },
      { name: '統聯客運', url: 'http://www.ubus.com.tw/' },
    ],
  },
  {
    category: '電子票證',
    icon: CreditCard,
    color: 'from-violet-500 to-purple-600',
    iconBg: 'bg-violet-100',
    iconColor: 'text-violet-600',
    links: [
      { name: '一卡通票證股份有限公司', url: 'https://www.i-pass.com.tw/' },
      { name: '悠遊卡股份有限公司', url: 'http://www.easycard.com.tw/' },
      { name: '愛金卡股份有限公司', url: 'http://www.icash.com.tw/' },
    ],
  },
];

export default function Links() {
  const { isElderly } = useElderlyMode();

  return (
    <div className="max-w-5xl mx-auto px-4 py-6 md:py-10 space-y-8 bg-gradient-to-b from-[#EAF6F4] to-[#E2F1EE] min-h-screen">

      {/* Back */}
      <Link to="/" className="inline-flex items-center gap-1.5 text-muted-foreground hover:text-primary transition-colors">
        <ArrowLeft className="w-4 h-4" />
        <span className={cn(isElderly ? "text-base" : "text-sm")}>返回首頁</span>
      </Link>

      {/* Banner */}
      <motion.div {...fadeUp(0)} className="relative rounded-3xl overflow-hidden shadow-xl">
        <div className="absolute inset-0 bg-gradient-to-r from-[#0A4D68] via-[#0A6E7E] to-[#00A985]" />
        {/* Wavy line pattern */}
        <svg className="absolute inset-0 w-full h-full opacity-25 pointer-events-none" viewBox="0 0 400 200" preserveAspectRatio="none" fill="none">
          <path d="M0,185 Q100,145 200,165 T400,155" stroke="white" strokeWidth="1.5" />
          <path d="M0,195 Q100,155 200,175 T400,165" stroke="white" strokeWidth="1" />
          <path d="M0,175 Q100,135 200,155 T400,145" stroke="white" strokeWidth="1" />
        </svg>
        {/* Grid dots pattern */}
        <div
          className="absolute inset-0 opacity-10 pointer-events-none"
          style={{ backgroundImage: 'radial-gradient(circle, white 1px, transparent 1px)', backgroundSize: '22px 22px' }}
        />
        <div className="relative px-6 py-8 md:px-10 md:py-10 flex items-center justify-between gap-6">
          {/* Left: title */}
          <div className="flex items-center gap-3 md:gap-4">
            <div className="w-12 h-12 md:w-14 md:h-14 rounded-2xl bg-white/15 backdrop-blur-sm border border-white/25 flex items-center justify-center shrink-0">
              <Link2 className="w-6 h-6 md:w-7 md:h-7 text-white" />
            </div>
            <div>
              <h1 className={cn("font-extrabold text-white leading-tight", isElderly ? "text-3xl" : "text-2xl md:text-3xl")}>相關連結</h1>
              <p className={cn("text-white/80 mt-1", isElderly ? "text-base" : "text-sm md:text-base")}>提供常用交通服務與相關網站資訊</p>
            </div>
          </div>
          {/* Right: illustration */}
          <div className="hidden md:flex items-center gap-3 shrink-0">
            <div className="w-16 h-16 rounded-2xl bg-white/15 backdrop-blur-sm border border-white/25 flex items-center justify-center shadow-lg">
              <Bus className="w-8 h-8 text-white" />
            </div>
            <div className="flex flex-col gap-2">
              {['路線查詢', '交通法規', '票務系統'].map(label => (
                <span key={label} className="px-3 py-1 rounded-full bg-[#0A4D68]/70 backdrop-blur-sm border border-white/20 text-white text-xs font-medium whitespace-nowrap">
                  {label}
                </span>
              ))}
            </div>
          </div>
        </div>
      </motion.div>

      {/* 外部連結提示 */}
      <motion.div {...fadeUp(0.05)} className="flex items-center gap-2 text-muted-foreground bg-muted/40 rounded-xl px-4 py-3 border border-border/50">
        <ExternalLink className="w-4 h-4 shrink-0" />
        <span className={cn(isElderly ? "text-sm" : "text-xs")}>以下所有連結皆為外部網站，點擊後將於新分頁開啟。</span>
      </motion.div>

      {/* 連結分類 */}
      {linkGroups.map((group, gi) => {
        const Icon = group.icon;
        return (
          <motion.div key={group.category} {...fadeUp(0.1 + gi * 0.06)}>
            {/* 分類標題 */}
            <div className="flex items-center gap-2.5 mb-4">
              <div className={cn("w-9 h-9 rounded-lg flex items-center justify-center", group.iconBg)}>
                <Icon className={cn("w-5 h-5", group.iconColor)} />
              </div>
              <h2 className={cn("font-bold text-foreground", isElderly ? "text-xl" : "text-lg")}>{group.category}</h2>
            </div>

            {/* 連結卡片 */}
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
              {group.links.map((link, li) => (
                <motion.div
                  key={link.name}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.12 + gi * 0.06 + li * 0.03 }}
                >
                  <Card className="border border-border/60 shadow-sm hover:shadow-md transition-shadow h-full">
                    <CardContent className="p-4 flex flex-col gap-3 h-full">
                      <p className={cn("font-medium text-foreground leading-snug flex-1", isElderly ? "text-base" : "text-sm")}>
                        {link.name}
                      </p>
                      <a
                        href={link.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-auto"
                      >
                        <Button
                          variant="outline"
                          size="sm"
                          className={cn(
                            "w-full gap-1.5 rounded-xl border-primary/20 hover:bg-primary hover:text-primary-foreground transition-colors",
                            isElderly ? "h-10 text-sm" : "h-8 text-xs"
                          )}
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          前往網站
                        </Button>
                      </a>
                    </CardContent>
                  </Card>
                </motion.div>
              ))}
            </div>
          </motion.div>
        );
      })}

      {/* Footer note */}
      <motion.div {...fadeUp(0.4)} className="text-center pb-4">
        <p className={cn("text-muted-foreground", isElderly ? "text-sm" : "text-xs")}>
          以上連結資訊參考自港都客運官方網站。如有連結失效，請洽官方客服。
        </p>
        <a
          href="http://www.gdbus.com.tw/link/index.htm"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-primary hover:underline mt-1"
        >
          <ExternalLink className="w-3.5 h-3.5" />
          <span className={cn(isElderly ? "text-base" : "text-sm")}>查看官方相關連結頁面</span>
        </a>
      </motion.div>
    </div>
  );
}