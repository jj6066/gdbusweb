import React from 'react';
import { ArrowLeft, Bus, Building2, ExternalLink } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card.jsx';
import { useElderlyMode } from '@/lib/ElderlyModeContext.jsx';
import { cn } from '@/lib/utils.js';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';

const fadeUp = (delay = 0) => ({
  initial: { opacity: 0, y: 20 },
  animate: { opacity: 1, y: 0 },
  transition: { delay, duration: 0.4 },
});

export default function About() {
  const { isElderly } = useElderlyMode();

  return (
    <div className="min-h-screen">
      {/* Hero — 與企業文化同款 */}
      <div className="relative text-white py-16 md:py-20 px-4 overflow-hidden">
        <img
          src="/assets/base44-backup/about-hero.jpg"
          alt="港都客運"
          className="absolute inset-0 w-full h-full object-cover object-center"
        />
        {/* 馬賽克模糊底層 */}
        <div className="absolute inset-0" style={{ backdropFilter: 'blur(2px)', WebkitBackdropFilter: 'blur(2px)' }} />
        <div className="absolute inset-0 bg-blue-900/45" />
        <div className="max-w-4xl mx-auto relative z-10">
          {/* 返回首頁 — 靠左上角 */}
          <Link
            to="/"
            className={cn("inline-flex items-center gap-1.5 text-white/75 hover:text-white mb-8 transition-colors", isElderly ? "text-base" : "text-sm")}
          >
            <ArrowLeft className="w-4 h-4" /> 返回首頁
          </Link>
          <div className="text-center">
            <div className="flex items-center justify-center gap-2 mb-3">
              <Bus className="w-4 h-4 text-white/80" />
              <span className={cn("text-white/80 font-medium", isElderly ? "text-base" : "text-sm")}>港都汽車客運</span>
            </div>
            <h1 className={cn("font-extrabold tracking-tight", isElderly ? "text-5xl" : "text-4xl md:text-5xl")}>關於港都</h1>
            <p className={cn("mt-4 text-white/85 max-w-xl mx-auto leading-relaxed", isElderly ? "text-xl" : "text-lg")}>
              公司簡介與品牌故事
            </p>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-4xl mx-auto px-4 py-10 space-y-8">
        {/* 公司簡介 */}
        <motion.div {...fadeUp(0.1)}>
          <Card className="border border-border/60 shadow-sm">
            <CardHeader className="pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-lg bg-blue-50 flex items-center justify-center">
                  <Building2 className="w-5 h-5 text-blue-600" />
                </div>
                <CardTitle className={cn(isElderly ? "text-xl" : "text-lg")}>公司簡介</CardTitle>
              </div>
            </CardHeader>
            <CardContent className={cn("space-y-4 leading-relaxed text-muted-foreground", isElderly ? "text-base" : "text-sm")}>
              <div className="bg-blue-50/60 rounded-xl p-4 border border-blue-100">
                <p className="font-semibold text-blue-800 mb-1 text-base">承先啟後 創造新局</p>
                <p>
                  經營76年的「高雄市公車處」，於2014年元旦起走入歷史，由駕駛長合資共股組成的「港都汽車客運股份有限公司」接續上路。公車處民營化計畫將車輛資產轉投資，市府仍持有41%股份，公司則由民營彈性經營。
                </p>
              </div>
              <p>
                港都客運於2013年9月29日假高雄市公車處大禮堂舉行股東臨時會，共選出9位董事及3位監察人，並召開董事會，推選<strong className="text-foreground">賴文泰</strong>擔任港都客運公司董事長。賴文泰董事長為國立成功大學交通管理科學博士，曾擔任高雄市交通局長，現任教於文藻外語大學國際企業管理系，對於高雄市的公共運輸與客運經營有長期研究與了解。
              </p>
              <p>
                民營化後的港都客運由市府以車輛作價投資與公車處員工合資認股成立，交通局核定40條路線委由營運，並接續承租小港站、前鎮站、建軍站、左南站與加昌站等五場站。
              </p>
              <p>
                港都客運秉持<strong className="text-foreground">「承先啟後」</strong>的精神，期許在有限資源下，做更靈活、有效率的運作，與高雄市7家民營客運公司、132條公車路線共同<strong className="text-foreground">「開創新局」</strong>，提供市民完整、密集、便捷的公車運輸路網。
              </p>
              <p>
                2017年引進2輛快充式電動公車，經試行半年後，於2018年1月逐批引進電動公車投入營運。目前電動公車營運里程已達<strong className="text-foreground">500萬公里</strong>，減少了150噸二氧化碳排放，相當於種16萬棵樹，攜手市民共同節能減碳。
              </p>
            </CardContent>
          </Card>
        </motion.div>

        <motion.div {...fadeUp(0.18)} className="text-center pb-4">
          <p className={cn("text-muted-foreground", isElderly ? "text-base" : "text-sm")}>
            總公司：811 高雄市楠梓區外環西路111號 ｜ 服務專線：(07)366-1986
          </p>
          <a
            href="http://www.gdbus.com.tw"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-primary hover:underline mt-1"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span className={cn(isElderly ? "text-base" : "text-sm")}>查看官方網站</span>
          </a>
        </motion.div>
      </div>
    </div>
  );
}