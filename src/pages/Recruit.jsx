import React from 'react';
import { ArrowLeft, MapPin, Clock, Phone, Mail, FileText, AlertCircle, Briefcase, Heart, Coffee, Shield, ChevronRight, ExternalLink, Bus } from 'lucide-react';
import { Button } from '@/components/ui/button.jsx';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card.jsx';
import { Badge } from '@/components/ui/badge.jsx';
import { useElderlyMode } from '@/lib/ElderlyModeContext.jsx';
import { cn } from '@/lib/utils.js';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';

const fadeUp = (delay = 0) => ({
  initial: { opacity: 0, y: 20 },
  animate: { opacity: 1, y: 0 },
  transition: { delay, duration: 0.4 }
});

function SectionCard({ icon: Icon, title, children, delay = 0 }) {
  const { isElderly } = useElderlyMode();
  return (
    <motion.div {...fadeUp(delay)}>
      <Card className="border border-border/60 shadow-sm hover:shadow-md transition-shadow">
        <CardHeader className="pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-teal-100 flex items-center justify-center">
              <Icon className="w-5 h-5 text-teal-700" />
            </div>
            <CardTitle className={cn(isElderly ? "text-xl" : "text-lg")}>{title}</CardTitle>
          </div>
        </CardHeader>
        <CardContent className={cn(isElderly ? "text-base" : "text-sm", "text-muted-foreground space-y-2")}>
          {children}
        </CardContent>
      </Card>
    </motion.div>);

}

function InfoRow({ icon: Icon, label, value }) {
  const { isElderly } = useElderlyMode();
  return (
    <div className="flex items-start gap-3 py-1.5">
      <Icon className="w-5 h-5 text-teal-600 shrink-0 mt-0.5" />
      <div>
        <span className="font-medium text-foreground">{label}</span>
        <span className={cn("text-muted-foreground", isElderly ? "text-base" : "text-sm")}>：{value}</span>
      </div>
    </div>);

}

export default function Recruit() {
  const { isElderly } = useElderlyMode();

  return (
    <div className="max-w-4xl mx-auto px-4 py-6 md:py-10 space-y-6">

      {/* Back + Header */}
      <div className="space-y-4">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-muted-foreground hover:text-teal-600 transition-colors">
          
          <ArrowLeft className="w-4 h-4" />
          <span className={cn(isElderly ? "text-base" : "text-sm")}>返回首頁</span>
        </Link>

        <motion.div {...fadeUp(0)} className="text-center">
          <div className="inline-flex items-center gap-2 bg-teal-100 text-teal-800 rounded-full px-4 py-1.5 mb-3">
            <Bus className="w-4 h-4" />
            <span className={cn("font-medium", isElderly ? "text-base" : "text-sm")}>港都汽車客運</span>
          </div>
          <h1 className={cn(
            "font-extrabold text-foreground",
            isElderly ? "text-3xl md:text-4xl" : "text-2xl md:text-3xl"
          )}>
            加入駕駛團隊
          </h1>
          <p className={cn("text-muted-foreground mt-2", isElderly ? "text-lg" : "text-base")}>
            歡迎加入港都客運駕駛長行列
          </p>
        </motion.div>
      </div>

      {/* Hero banner with custom background */}
      <motion.div {...fadeUp(0.1)} className="relative rounded-2xl overflow-hidden h-44 md:h-60 flex items-center justify-center shadow-lg border border-teal-200">
        <img
          src="/assets/base44-backup/recruit-banner.png"
          alt="誠徵儲備駕駛長"
          className="absolute inset-0 w-full h-full object-cover" />
        
        <div className="absolute inset-0 bg-gradient-to-r from-sky-200/30 to-teal-200/30" />
        <div className="relative text-center px-6">
          <h2 className={cn("font-bold mb-1 text-slate-800 drop-shadow-sm text-3xl", isElderly ? "text-2xl" : "")}>誠徵儲備駕駛長</h2>
          <p className={cn("text-slate-700 drop-shadow-sm text-xl", isElderly ? "text-lg" : "")}>徵的就是你！與港都客運一起提供安全、舒適的乘車服務</p>
        </div>
      </motion.div>

      {/* 招募說明區 */}
      <SectionCard icon={Briefcase} title="招募說明" delay={0.15}>
        <p>
          港都客運深耕高雄地區公共運輸服務逾半世紀，秉持「安全第一、服務至上」的經營理念，持續優化路線網絡與服務品質。為因應業務擴展與人員新陳代謝，現誠徵儲備駕駛長，歡迎具備職業駕駛執照且對公共運輸服務有熱忱的朋友加入我們的行列。
        </p>
        <p>
          錄取後將提供完整的職前教育訓練與在職進修，確保每位駕駛長皆能以專業、安全的駕駛技術服務市民。
        </p>
      </SectionCard>

      {/* 應徵資格 */}
      <SectionCard icon={Shield} title="應徵資格" delay={0.2}>
        <ul className="list-disc list-inside space-y-1.5">
          <li>具備中華民國職業大客車（或職業聯結車）駕駛執照</li>
          <li>具備良好的駕駛記錄，無重大肇事紀錄</li>
          <li>身心健康，能適應輪班制度</li>
          <li>具服務熱忱，待人親切有禮</li>
          <li>願意配合公司安排之教育訓練課程</li>
        </ul>
      </SectionCard>

      {/* 工作內容 */}
      <SectionCard icon={Bus} title="工作內容" delay={0.25}>
        <ul className="list-disc list-inside space-y-1.5">
          <li>依照班表駕駛市區公車，行駛指定路線</li>
          <li>確保行車安全，遵守交通法規與公司規範</li>
          <li>提供乘客友善、專業的乘車服務</li>
          <li>執行車輛日常檢查與基本清潔維護</li>
          <li>配合票證設備操作與異常狀況回報</li>
        </ul>
      </SectionCard>

      {/* 工作地點與時間 */}
      <SectionCard icon={MapPin} title="工作地點" delay={0.3}>
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2">
            <Badge variant="secondary" className={cn(isElderly ? "text-base px-3 py-1" : "")}>加昌站（含左南站）</Badge>
            <Badge variant="secondary" className={cn(isElderly ? "text-base px-3 py-1" : "")}>小港站（含前鎮站、建軍站）</Badge>
          </div>
          <InfoRow icon={Clock} label="工作時間" value="依公司規定（採輪班制）" />
        </div>
      </SectionCard>

      {/* 福利制度 */}
      <SectionCard icon={Heart} title="福利制度" delay={0.35}>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {[
          { icon: Shield, label: "基本福利", desc: "月薪33,000~55,000（含加班費、獎金、津貼）依勤務排班月休6-8天" },
          { icon: Coffee, label: "勞健保", desc: "依法投保勞工保險及全民健康保險，含勞退提撥金、職災保險、任意險、團保" },
          { icon: Heart, label: "其餘福利", desc: "加工獎勵金、整備津貼、節油津貼、全勤獎金、托育津貼、婚喪喜慶慰問金、陪產檢（假）、員工體檢等多項福利" }].
          map((item, i) =>
          <div key={i} className="flex items-start gap-3 p-3 rounded-xl bg-muted/50">
              <item.icon className="w-5 h-5 text-primary shrink-0 mt-0.5" />
              <div>
                <p className="font-medium text-foreground">{item.label}</p>
                <p className={cn("text-muted-foreground", isElderly ? "text-base" : "text-sm")}>{item.desc}</p>
              </div>
            </div>
          )}
        </div>
      </SectionCard>

      {/* 應徵方式 */}
      <SectionCard icon={Mail} title="應徵方式" delay={0.4}>
        <div className="space-y-4">
          <div className="bg-teal-50 rounded-xl p-4 border border-teal-100">
            <p className="font-semibold text-foreground mb-2">步驟一：郵寄履歷</p>
            <p>請將簡式履歷表郵寄至：</p>
            <p className="font-bold text-foreground mt-1 text-lg">811 高雄市楠梓區外環西路111號 人事收</p>
          </div>
          <div className="bg-teal-50 rounded-xl p-4 border border-teal-100">
            <p className="font-semibold text-foreground mb-2">步驟二：準備面試資料</p>
            <p>接獲面試通知後，請準備「面試人員須準備的資料」所列之相關文件。</p>
            <a
              href="http://www.gdbus.com.tw/recruit/beforeiv.pdf"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-teal-700 hover:underline mt-2 font-medium">
              
              <FileText className="w-4 h-4" />
              下載面試準備資料清單
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </div>
      </SectionCard>

      {/* 聯絡資訊 */}
      <SectionCard icon={Phone} title="聯絡資訊" delay={0.45}>
        <div className="space-y-2">
          <InfoRow icon={Phone} label="招募專線" value="(07)366-1986 轉 1003" />
          <InfoRow icon={MapPin} label="公司地址" value="81151 高雄市楠梓區外環西路111號" />
        </div>
      </SectionCard>

      {/* 注意事項 */}
      <SectionCard icon={AlertCircle} title="注意事項" delay={0.5}>
        <ul className="list-disc list-inside space-y-1.5">
          <li>應徵者所提供之個人資料，本公司將依個人資料保護法進行妥善管理。</li>
          <li>書面審查未通過者，恕不另行通知。</li>
          <li>面試時請攜帶身分證件及相關駕駛證照正本。</li>
          <li>錄取後須配合公司安排之健康檢查。</li>
          <li>
            相關法規請參閱：
            <a
              href="http://www.gdbus.com.tw/recruit/1090921.pdf"
              target="_blank"
              rel="noopener noreferrer"
              className="text-teal-700 hover:underline inline-flex items-center gap-1">
              
              高雄市市區業者應注意事項-駕駛長相關
              <ExternalLink className="w-3 h-3" />
            </a>
          </li>
        </ul>
      </SectionCard>

      {/* CTA */}
      <motion.div {...fadeUp(0.55)} className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-2 pb-8">
        <a
          href="http://www.gdbus.com.tw/recruit/index.htm"
          target="_blank"
          rel="noopener noreferrer">
          
        </a>
        <a href="tel:073661986">
          <Button variant="outline" size="lg" className={cn(
            "rounded-xl gap-2 border-teal-400 text-teal-700 hover:bg-teal-600 hover:text-white",
            isElderly ? "text-lg h-14 px-8" : ""
          )}>
            <Phone className="w-5 h-5" />
            來電洽詢：(07)366-1986 轉 1003
          </Button>
        </a>
      </motion.div>
    </div>);

}