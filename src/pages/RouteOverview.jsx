import React, { useState } from 'react';
import { ArrowLeft, ExternalLink, Bus, Search } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Card, CardContent } from '@/components/ui/card.jsx';
import { Badge } from '@/components/ui/badge.jsx';
import { Button } from '@/components/ui/button.jsx';
import { Input } from '@/components/ui/input.jsx';
import { useElderlyMode } from '@/lib/ElderlyModeContext.jsx';
import { cn } from '@/lib/utils.js';
import { motion } from 'framer-motion';

const fadeUp = (delay = 0) => ({
  initial: { opacity: 0, y: 20 },
  animate: { opacity: 1, y: 0 },
  transition: { delay, duration: 0.4 },
});

const BASE = 'http://www.gdbus.com.tw/route/bus_info/';
const TIMETABLE = 'http://www.gdbus.com.tw/route/timemap/';

const routeGroups = [
  {
    category: '幹線公車',
    en: 'Main Line Bus',
    color: 'from-blue-600 to-sky-500',
    badgeClass: 'bg-blue-100 text-blue-800',
    routes: [
      { number: '五福幹線(50)', key: '50', timetable: '50', from: '建軍站', to: '鼓山輪渡站', hasLF: true },
      { number: '三多幹線(70)', key: '70', timetable: '70', from: '前鎮站', to: '長庚醫院', hasLF: true },
      { number: '小港幹線(69)', key: '69', timetable: '69', from: '小港站', to: '高雄車站', hasLF: true },
      { number: '建國幹線(88)', key: '88', timetable: '88', from: '鳳山轉運站', to: '捷運鹽埕埔站', hasLF: true },
      { number: '中華幹線(205)', key: '205', timetable: '205', from: '加昌站', to: '夢時代', hasLF: true },
      { number: '新昌幹線(217)', key: '217', timetable: '217', from: '加昌站', to: '鳥松區公所', hasLF: true },
      { number: '內惟幹線(218)', key: '218', timetable: '218', from: '加昌站', to: '高雄車站', hasLF: true },
      { number: '林園幹線(紅3)', key: 'r3', timetable: 'r3-4', from: '小港站', to: '林園區公所', hasLF: true },
      { number: '旗津幹線(紅9)', key: 'r9', timetable: 'r9', from: '前鎮站', to: '旗津渡輪站', hasLF: false },
    ],
  },
  {
    category: '紅線接駁公車',
    en: 'Red Line Bus',
    color: 'from-red-500 to-rose-500',
    badgeClass: 'bg-red-100 text-red-800',
    routes: [
      { number: '紅1', key: 'r1', timetable: 'r1', from: '高雄餐旅大學', to: '捷運小港站', hasLF: true },
      { number: '紅2', key: 'r2', timetable: 'r2', from: '小港站', to: '鳳鼻頭', hasLF: true },
      { number: '紅5', key: 'r5', timetable: 'r5', from: '捷運小港站', to: '中智路郵局', hasLF: true },
      { number: '紅6（114.03.19起代駛）', key: 'r6', timetable: 'r6', from: '捷運草衙站(翠亨南路)', to: '小港站', hasLF: true },
      { number: '紅8', key: 'r8', timetable: 'r8', from: '小港站', to: '輔英科技大學', hasLF: true },
      { number: '紅9假日區間（暫停行駛）', key: 'r9hd', timetable: 'r9bc', from: '海水浴場', to: '旗津渡輪站', hasLF: false },
      { number: '紅21', key: 'r21', timetable: 'r21', from: '捷運衛武營站', to: '捷運三多商圈站', hasLF: true },
      { number: '紅27', key: 'r27', timetable: 'r27', from: '高雄車站', to: '中都', hasLF: false },
      { number: '紅57', key: 'r57', timetable: 'r57', from: '東六街口', to: '創意南路', hasLF: true },
      { number: '紅57區間', key: 'r571', timetable: 'r571', from: '捷運楠梓科技園區站(園區內)', to: '捷運楠梓科技園區站(園區內)', hasLF: true },
      { number: '紅70', key: 'r70', timetable: 'r70', from: '捷運岡山高醫站', to: '田寮區公所', hasLF: false },
      { number: '紅71AB', key: 'r71', timetable: 'r71', from: '捷運岡山高醫站', to: '茄萣區公所', hasLF: false },
      { number: '紅73', key: 'r73', timetable: 'r73', from: '捷運岡山高醫站', to: '阿蓮區公所', hasLF: false },
    ],
  },
  {
    category: '橘線接駁公車',
    en: 'Orange Line Bus',
    color: 'from-orange-500 to-amber-500',
    badgeClass: 'bg-orange-100 text-orange-800',
    routes: [
      { number: '橘1', key: 'o1', timetable: 'o1', from: '哈瑪星旅運接駁中心(輕軌哈瑪星站)', to: '中山大學文學院', hasLF: false },
      { number: '橘8', key: 'o8', timetable: 'o8', from: '保華站', to: '建軍站', hasLF: true },
    ],
  },
  {
    category: '黃線先導公車',
    en: 'Yellow Line Bus',
    color: 'from-yellow-500 to-amber-400',
    badgeClass: 'bg-yellow-100 text-yellow-800',
    routes: [
      { number: '黃2', key: 'y2', timetable: 'y2', from: '前鎮高中', to: '忠誠路口', hasLF: true },
    ],
  },
  {
    category: '市區公車',
    en: 'City Bus',
    color: 'from-emerald-500 to-teal-600',
    badgeClass: 'bg-emerald-100 text-emerald-800',
    routes: [
      { number: '6', key: '6', timetable: '6', from: '左營南站', to: '萬金路', hasLF: true },
      { number: '7', key: '7', timetable: '7', from: '加昌站', to: '高雄師範大學', hasLF: true },
      { number: '7C', key: '7c', timetable: '7c', from: '加昌站', to: '高雄科大(燕巢)', hasLF: true },
      { number: '12', key: '12', timetable: '12', from: '小港站', to: '高雄車站', hasLF: true },
      { number: '29', key: '29', timetable: '29', from: '左營南站', to: '楠梓區公所', hasLF: true },
      { number: '30', key: '30', timetable: '30', from: '小港站', to: '長庚醫院', hasLF: true },
      { number: '35(原紅9D/E)', key: '35', timetable: '35', from: '前鎮站/小港站', to: '海水浴場', hasLF: false },
      { number: '36', key: '36', timetable: '36', from: '前鎮站', to: '高雄車站', hasLF: true },
      { number: '38', key: '38', timetable: '38', from: '左營南站', to: '榮總', hasLF: false },
      { number: '39', key: '39', timetable: '39', from: '加昌站', to: '榮總', hasLF: true },
      { number: '52', key: '52', timetable: '52', from: '建軍站', to: '高雄車站', hasLF: true },
      { number: '53', key: '53', timetable: '53', from: '保華站', to: '高雄車站', hasLF: true },
      { number: '56', key: '56', timetable: '56', from: '高雄車站', to: '壽山動物園', hasLF: false },
      { number: '63北環', key: '63', timetable: '63', from: '小港站', to: '大坪頂', hasLF: false },
      { number: '73', key: '73', timetable: '73', from: '保華站', to: '左營區公所', hasLF: false },
      { number: '81', key: '81', timetable: '81', from: '保華站', to: '育英醫專', hasLF: false },
      { number: '214', key: '214', timetable: '214', from: '小港站', to: '歷史博物館', hasLF: false },
      { number: '219', key: '219', timetable: '219', from: '加昌站', to: '捷運鹽埕埔站', hasLF: false },
      { number: '245', key: '245', timetable: '245', from: '加昌站', to: '臺鐵新左營站', hasLF: false },
    ],
  },
];

const ALL_ROUTES = routeGroups.flatMap(g => g.routes.map(r => ({ ...r, category: g.category, badgeClass: g.badgeClass })));

export default function RouteOverview() {
  const { isElderly } = useElderlyMode();
  const [search, setSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState('全部');

  const categories = ['全部', ...routeGroups.map(g => g.category)];

  const filtered = ALL_ROUTES.filter(r => {
    const matchSearch = !search || r.number.includes(search) || r.from.includes(search) || r.to.includes(search);
    const matchCategory = activeCategory === '全部' || r.category === activeCategory;
    return matchSearch && matchCategory;
  });

  return (
    <div className="max-w-6xl mx-auto px-4 py-6 md:py-10 space-y-8">

      {/* Back */}
      <Link to="/" className="inline-flex items-center gap-1.5 text-muted-foreground hover:text-primary transition-colors">
        <ArrowLeft className="w-4 h-4" />
        <span className={cn(isElderly ? "text-base" : "text-sm")}>返回首頁</span>
      </Link>

      {/* Banner */}
      <motion.div {...fadeUp(0)} className="relative rounded-2xl overflow-hidden bg-gradient-to-r from-primary to-sky-500 py-10 px-6 text-white text-center">
        <h1 className={cn("font-extrabold mb-2", isElderly ? "text-3xl" : "text-2xl md:text-3xl")}>路線總覽資訊</h1>
        <p className={cn("opacity-90", isElderly ? "text-lg" : "text-base")}>查詢港都客運各路線服務資訊</p>
        <div className="absolute -bottom-6 -right-6 w-36 h-36 bg-white/10 rounded-full" />
        <div className="absolute -top-8 -left-8 w-28 h-28 bg-white/10 rounded-full" />
      </motion.div>

      {/* 說明列 */}
      <motion.div {...fadeUp(0.05)} className="flex flex-wrap items-center gap-4 bg-muted/40 rounded-xl px-4 py-3 border border-border/50">
        <div className="flex items-center gap-1.5">
          <span className="w-5 h-5 rounded-full bg-primary/20 text-primary text-xs flex items-center justify-center font-bold">低</span>
          <span className={cn("text-muted-foreground", isElderly ? "text-sm" : "text-xs")}>部分班次有低地板公車服務</span>
        </div>
        <div className="flex items-center gap-1.5">
          <ExternalLink className="w-3.5 h-3.5 text-muted-foreground" />
          <span className={cn("text-muted-foreground", isElderly ? "text-sm" : "text-xs")}>路線連結將開啟外部官方網站</span>
        </div>
      </motion.div>

      {/* 搜尋與分類 */}
      <motion.div {...fadeUp(0.08)} className="space-y-3">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="輸入路線編號或關鍵字，例如：6、紅57、205、黃2…"
            value={search}
            onChange={e => setSearch(e.target.value)}
            className={cn("pl-10 rounded-xl", isElderly ? "h-12 text-base" : "h-10")}
          />
        </div>
        <div className="flex flex-wrap gap-2">
          {categories.map(cat => (
            <button
              key={cat}
              onClick={() => setActiveCategory(cat)}
              className={cn(
                "rounded-full px-3 py-1.5 font-medium border transition-colors",
                isElderly ? "text-sm" : "text-xs",
                activeCategory === cat
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-white border-border text-muted-foreground hover:border-primary/50 hover:text-foreground"
              )}
            >
              {cat}
            </button>
          ))}
        </div>
      </motion.div>

      {/* 路線卡片 */}
      {filtered.length === 0 ? (
        <motion.div {...fadeUp(0.1)} className="text-center py-16 text-muted-foreground">
          <Bus className="w-10 h-10 mx-auto mb-3 opacity-30" />
          <p>查無符合條件的路線</p>
        </motion.div>
      ) : (
        <>
          {/* 分組顯示 */}
          {activeCategory === '全部' ? (
            routeGroups.map((group, gi) => {
              const groupFiltered = group.routes.filter(r =>
                !search || r.number.includes(search) || r.from.includes(search) || r.to.includes(search)
              );
              if (groupFiltered.length === 0) return null;
              return (
                <motion.div key={group.category} {...fadeUp(0.1 + gi * 0.04)}>
                  <div className={cn("inline-flex items-center gap-2 text-white rounded-xl px-4 py-2 mb-3 bg-gradient-to-r", group.color)}>
                    <Bus className="w-4 h-4" />
                    <span className={cn("font-bold", isElderly ? "text-base" : "text-sm")}>{group.category}</span>
                    <span className={cn("opacity-80", isElderly ? "text-sm" : "text-xs")}>{group.en}</span>
                  </div>
                  <RouteCardGrid routes={groupFiltered} badgeClass={group.badgeClass} isElderly={isElderly} />
                </motion.div>
              );
            })
          ) : (
            <motion.div {...fadeUp(0.1)}>
              <RouteCardGrid routes={filtered} badgeClass={routeGroups.find(g => g.category === activeCategory)?.badgeClass || ''} isElderly={isElderly} />
            </motion.div>
          )}
        </>
      )}

      {/* 其他路線資訊連結 */}
      <motion.div {...fadeUp(0.3)} className="bg-muted/30 rounded-2xl p-5 border border-border/50 space-y-3">
        <p className={cn("font-semibold text-foreground", isElderly ? "text-base" : "text-sm")}>其他路線相關資訊</p>
        <div className="flex flex-wrap gap-2">
          {[
            { label: '路線總覽（官方）', url: 'http://www.gdbus.com.tw/route/index.htm' },
            { label: '固定改道資訊', url: 'http://www.gdbus.com.tw/route/reroute.htm' },
            { label: '電子票證資訊', url: 'http://www.gdbus.com.tw/route/ic-card.htm' },
            { label: '時刻表查看範例暨停班停課時刻表', url: 'http://www.gdbus.com.tw/route/sta_time.htm' },
            { label: '票價查詢', url: 'https://ibus.tbkc.gov.tw/ibus/fare/all' },
          ].map(link => (
            <a
              key={link.label}
              href={link.url}
              target="_blank"
              rel="noopener noreferrer"
              className={cn(
                "inline-flex items-center gap-1.5 rounded-xl border border-primary/20 bg-white px-3 py-1.5 text-primary hover:bg-primary hover:text-primary-foreground transition-colors",
                isElderly ? "text-sm" : "text-xs"
              )}
            >
              <ExternalLink className="w-3 h-3" />
              {link.label}
            </a>
          ))}
        </div>
        <p className={cn("text-muted-foreground", isElderly ? "text-xs" : "text-xs")}>
          ※ 路線有「低地板」標示表示部分班次有低地板公車服務，如需當日低地板班次請查詢 APP 或請洽客服專線：366-1986 詢問。
        </p>
      </motion.div>
    </div>
  );
}

function RouteCardGrid({ routes, badgeClass, isElderly }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
      {routes.map((route, i) => (
        <motion.div
          key={route.number}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: i * 0.03 }}
        >
          <Card className="border border-border/60 shadow-sm hover:shadow-md transition-shadow h-full">
            <CardContent className="p-4 flex flex-col gap-3 h-full">
              <div className="flex items-start justify-between gap-2">
                <Badge className={cn("rounded-lg font-bold text-base px-2.5 py-1 border-0", badgeClass)}>
                  {route.number}
                </Badge>
                {route.hasLF && (
                  <span className="text-xs bg-primary/10 text-primary rounded-full px-2 py-0.5 font-medium shrink-0">低地板</span>
                )}
              </div>
              <div className={cn("text-muted-foreground space-y-0.5 flex-1", isElderly ? "text-sm" : "text-xs")}>
                <p><span className="font-medium text-foreground/70">起：</span>{route.from}</p>
                <p><span className="font-medium text-foreground/70">訖：</span>{route.to}</p>
              </div>
              <div className="flex gap-2 mt-auto">
                <a
                  href={`${BASE}${route.key}.htm`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1"
                >
                  <Button variant="outline" size="sm" className={cn("w-full gap-1 rounded-xl border-primary/20 hover:bg-primary hover:text-primary-foreground transition-colors", isElderly ? "h-9 text-sm" : "h-8 text-xs")}>
                    <ExternalLink className="w-3 h-3" />
                    路線詳情
                  </Button>
                </a>
                <a
                  href={`${TIMETABLE}${route.timetable}.htm`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1"
                >
                  <Button variant="outline" size="sm" className={cn("w-full gap-1 rounded-xl border-border hover:bg-muted transition-colors", isElderly ? "h-9 text-sm" : "h-8 text-xs")}>
                    時刻表
                  </Button>
                </a>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      ))}
    </div>
  );
}