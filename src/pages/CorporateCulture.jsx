import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Building2, Bus, Mic2 } from 'lucide-react';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils.js';
import { useElderlyMode } from '@/lib/ElderlyModeContext.jsx';

// ── 圖片設定（可替換） ──────────────────────────────────
const STATION_LOUNGE_IMAGES = [
  '/assets/culture1.jpg',
  '/assets/culture2.jpg',
  '/assets/culture3.jpg',
  '/assets/culture4.jpg',
  '/assets/culture5.jpg',
  '/assets/culture6.jpg',
];
const BUS_VEHICLE_IMAGES = [
  '/assets/base44-backup/placeholder7.jpg',
  '/assets/base44-backup/placeholder8.jpg',
  '/assets/base44-backup/placeholder9.jpg',
  '/assets/base44-backup/placeholder10.jpg',
];
const PRESS_IMAGES = [
  '/assets/base44-backup/placeholder11.jpg',
  '/assets/base44-backup/placeholder12.jpg',
  '/assets/base44-backup/placeholder13.jpg',
  '/assets/base44-backup/placeholder14.jpg',
  '/assets/base44-backup/placeholder15.jpg',
];

const PlaceholderImg = ({ label, className }) => (
  <div className={cn("flex flex-col items-center justify-center bg-slate-100 border-2 border-dashed border-slate-300 rounded-2xl text-slate-400 text-sm gap-2", className)}>
    <Bus className="w-8 h-8 opacity-30" />
    <span>{label}</span>
  </div>
);

const SectionTitle = ({ icon: Icon, title, isElderly }) => (
  <div className="flex items-center gap-3 mb-6">
    <div className="w-10 h-10 rounded-xl bg-blue-500/10 flex items-center justify-center shrink-0">
      <Icon className="w-5 h-5 text-blue-600" />
    </div>
    <h2 className={cn("font-bold text-foreground", isElderly ? "text-2xl" : "text-xl")}>{title}</h2>
  </div>
);

const fadeUp = { initial: { opacity: 0, y: 20 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true }, transition: { duration: 0.5 } };

export default function CorporateCulture() {
  const { isElderly } = useElderlyMode();
  const textBase = isElderly ? "text-lg" : "text-base";
  const textSm = isElderly ? "text-base" : "text-sm";

  return (
    <div className="min-h-screen">
      {/* Hero */}
      <div className="relative text-white py-16 md:py-24 px-4 overflow-hidden">
        <img
          src="/assets/base44-backup/placeholder-hero.jpg"
          alt="港都客運"
          className="absolute inset-0 w-full h-full object-cover object-center"
        />
        {/* 馬賽克模糊底層 */}
        <div className="absolute inset-0" style={{ backdropFilter: 'blur(2px)', WebkitBackdropFilter: 'blur(2px)' }} />
        <div className="absolute inset-0 bg-blue-900/45" />
        <div className="max-w-4xl mx-auto relative z-10">
          <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
            {/* 返回首頁 — 靠左上角 */}
            <Link to="/" className={cn("inline-flex items-center gap-1.5 text-white/75 hover:text-white mb-8 transition-colors", isElderly ? "text-base" : "text-sm")}>
              <ArrowLeft className="w-4 h-4" /> 返回首頁
            </Link>
            <div className="text-center">
              <h1 className={cn("font-extrabold tracking-tight", isElderly ? "text-5xl" : "text-4xl md:text-5xl")}>企業文化</h1>
              <p className={cn("mt-4 text-white/85 max-w-xl mx-auto leading-relaxed", isElderly ? "text-xl" : "text-lg")}>
                以安全服務為核心，打造穩定、友善且值得信賴的運輸團隊。
              </p>
            </div>
          </motion.div>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-4 py-12 md:py-16 space-y-16">

        {/* ── 第一區塊：企業文化介紹 ── */}
        <motion.section {...fadeUp}>
          <SectionTitle icon={Building2} title="企業文化介紹" isElderly={isElderly} />
          <div className="grid md:grid-cols-2 gap-8 items-start">
            {/* 文案 */}
            <div className={cn("space-y-4 text-muted-foreground leading-relaxed", textBase)}>
              <p>
                港都汽車客運股份有限公司承襲高雄市公車處長年服務市民之使命，自民營化以來，秉持「安全、服務、創新、永續」之核心價值，以市民需求為中心，持續精進公共運輸服務品質，致力打造值得信賴的公車品牌。
              </p>
              <p>
                本公司深信「安全是企業經營的根本」，將行車安全列為最高原則，透過完善教育訓練、科技輔助管理及安全稽核制度，持續提升駕駛長安全意識與專業能力，守護每一位乘客平安抵達目的地。
              </p>
              <p>
                在服務文化方面，秉持「以人為本、乘客優先」之理念，重視每位旅客的乘車體驗，持續精進服務流程、提升無障礙運輸品質，並積極傾聽民眾意見，作為改善營運及服務的重要依據。
              </p>
              <p>
                本公司亦重視員工發展與工作環境，持續優化薪資福利、改善駕駛長休息空間、推動性別友善職場及健康照護措施，營造安全、尊重、互助之工作環境。
              </p>
              <p>
                面對智慧交通及淨零轉型趨勢，港都客運持續導入智慧化管理系統、AI安全輔助設備及電動公車車隊，推動數位轉型與低碳運輸，落實企業永續經營理念，朝向「安全、準點、舒適、永續」之願景持續邁進。
              </p>
            </div>

            {/* 圖片相片牆 */}
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                {STATION_LOUNGE_IMAGES.map((src, i) => (
                  <img
                    key={i}
                    src={src}
                    alt={`場站休息室 ${i + 1}`}
                    className="w-full rounded-xl shadow-sm object-cover aspect-[4/3]"
                  />
                ))}
              </div>
              <p className={cn("text-muted-foreground italic", textSm)}>
                透過友善的工作環境與完善的場站支援，港都客運持續打造安全、穩定且具歸屬感的服務團隊。
              </p>
            </div>
          </div>

          {/* 核心價值徽章 */}
          <div className="mt-8 grid grid-cols-2 sm:grid-cols-4 gap-4">
            {['安全', '服務', '創新', '永續'].map((val, i) => {
              const colors = ['bg-blue-50 border-blue-200 text-blue-700', 'bg-sky-50 border-sky-200 text-sky-700', 'bg-emerald-50 border-emerald-200 text-emerald-700', 'bg-teal-50 border-teal-200 text-teal-700'];
              return (
                <div key={val} className={cn("rounded-2xl border p-4 text-center font-bold", colors[i], isElderly ? "text-lg" : "text-base")}>
                  {val}
                </div>
              );
            })}
          </div>
        </motion.section>

        {/* ── 第二區塊：港都客運車輛 ── */}
        <motion.section {...fadeUp}>
          <SectionTitle icon={Bus} title="港都客運車輛" isElderly={isElderly} />
          <div className="space-y-6">
            <div className="grid grid-cols-2 gap-3">
              {BUS_VEHICLE_IMAGES.map((src, i) => (
                <img
                  key={i}
                  src={src}
                  alt={`港都客運車輛 ${i + 1}`}
                  className="w-full rounded-xl shadow-sm object-cover aspect-video"
                />
              ))}
            </div>
            <div className={cn("space-y-4 text-muted-foreground leading-relaxed", textBase)}>
              <p>
                港都客運積極投入電動公車車隊建置，響應交通部 2030 客運車輛電動化政策，持續擴大低碳運輸規模，陪伴市民完成每日通勤、就學、就醫與生活移動。
              </p>
              <p>
                我們重視行車安全、乘車舒適與準點服務，讓每一趟旅程都更加安心。每一輛車，都是港都對市民承諾的具體實踐。
              </p>
            </div>
          </div>
        </motion.section>

        {/* ── 第三區塊：歷年記者會與公共活動 ── */}
        <motion.section {...fadeUp}>
          <SectionTitle icon={Mic2} title="歷年記者會與公共活動" isElderly={isElderly} />
          <div className="grid md:grid-cols-2 gap-8 items-center">
            <div className={cn("space-y-4 text-muted-foreground leading-relaxed order-2 md:order-1", textBase)}>
              <p>
                港都客運長期配合城市公共運輸發展，參與各項交通宣導、服務推廣與公共活動。
              </p>
              <p>
                透過記者會與公開交流，我們持續與市民、主管機關及合作單位溝通，讓公共運輸服務更加貼近乘客需求。
              </p>
              <div className="mt-2 rounded-xl bg-blue-50 border border-blue-100 p-4">
                <p className={cn("text-blue-700 font-semibold", textSm)}>2024 年｜交通部 2030 客運車輛電動化</p>
                <p className={cn("text-blue-600 mt-1", textSm)}>港都汽車客運股份有限公司榮獲「2024 績優客運」肯定，彰顯本公司在電動化轉型與服務品質上的持續努力。</p>
              </div>
            </div>
            <div className="order-1 md:order-2">
              <div className="grid grid-cols-2 gap-3">
                {PRESS_IMAGES.map((src, i) => (
                  <img
                    key={i}
                    src={src}
                    alt={`歷年記者會與公共活動 ${i + 1}`}
                    className={cn(
                      "w-full rounded-xl shadow-sm object-cover",
                      i === 4 ? "col-span-2 aspect-video" : "aspect-[4/3]"
                    )}
                  />
                ))}
              </div>
            </div>
          </div>
        </motion.section>

        {/* ── 底部連結 ── */}
        <motion.div {...fadeUp} className="border-t pt-10 flex flex-wrap gap-3 justify-center">
          <Link to="/" className="inline-flex items-center gap-1.5 rounded-full border border-border bg-white hover:bg-muted px-5 py-2.5 text-sm font-medium transition-colors">
            <ArrowLeft className="w-4 h-4" /> 返回首頁
          </Link>
          <Link to="/about" className="inline-flex items-center gap-1.5 rounded-full border border-border bg-white hover:bg-sky-50 hover:border-sky-300 hover:text-sky-700 px-5 py-2.5 text-sm font-medium transition-colors">
            關於港都
          </Link>
          <Link to="/report" className="inline-flex items-center gap-1.5 rounded-full bg-primary text-primary-foreground hover:bg-primary/90 px-5 py-2.5 text-sm font-medium transition-colors">
            聯絡我們
          </Link>
        </motion.div>
      </div>
    </div>
  );
}
