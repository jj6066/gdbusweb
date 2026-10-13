import React from 'react';
import { ChevronRight, Megaphone, ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { cn } from '@/lib/utils.js';
import { useElderlyMode } from '@/lib/ElderlyModeContext.jsx';
import { motion } from 'framer-motion';
import { useNotices } from '@/lib/useNotices.js';

const TAG_STYLE = {
  '改道資訊': 'bg-amber-100 text-amber-700',
  '路線資訊': 'bg-blue-100 text-blue-700',
  '活動資訊': 'bg-emerald-100 text-emerald-700',
  '最新消息': 'bg-slate-100 text-slate-600',
  '營運公告': 'bg-orange-100 text-orange-700',
  '服務資訊': 'bg-green-100 text-green-700',
  '其他公告': 'bg-slate-100 text-slate-600',
};

export default function AnnouncementPanel() {
  const { isElderly } = useElderlyMode();
  const {data = [], isLoading, error} = useNotices();
  const latest = data;

  return (
    <div className="bg-white/95 rounded-2xl h-full flex flex-col overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-100 shrink-0">
        <div className="flex items-center gap-2">
          <Megaphone className="w-4 h-4 text-primary" />
          <span className={cn("font-bold text-foreground", isElderly ? "text-xl" : "text-base")}>最新公告</span>
        </div>
        <Link to="/route-alerts" className={cn(
          "flex items-center gap-0.5 text-primary hover:underline font-medium",
          isElderly ? "text-base" : "text-sm"
        )}>
          更多公告 <ChevronRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {/* All current announcements, newest first */}
      <div className="flex-1 min-h-0 overflow-y-auto divide-y divide-slate-100">
        {isLoading && <p className="px-5 py-4 text-sm text-slate-500">公告載入中…</p>}
        {error && <p className="px-5 py-4 text-sm text-red-600">公告暫時無法載入，請稍後重試。</p>}
        {!isLoading && !error && !latest.length && <p className="px-5 py-4 text-sm text-slate-500">目前沒有公告。</p>}
        {latest.map((a, i) => (
          <motion.div
            key={a.id}
            initial={{ opacity: 0, x: 10 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: Math.min(i, 5) * 0.06 }}
          >
            <Link
              to={`/announcements/${a.slug}`}
              className="block w-full text-left px-5 py-4 hover:bg-blue-50/60 transition-colors group cursor-pointer"
            >
              <div className="flex items-center gap-2 mb-1">
                <span className={cn(
                  "font-semibold px-2.5 py-0.5 rounded-full shrink-0",
                  isElderly ? "text-sm" : "text-xs",
                  TAG_STYLE[a.category] || 'bg-slate-100 text-slate-600'
                )}>
                  {a.category}
                </span>
                <span className={cn("text-muted-foreground", isElderly ? "text-sm" : "text-xs")}>{a.publish_date}</span>
              </div>
              <p className={cn(
                "font-bold text-slate-800 leading-snug group-hover:text-primary transition-colors line-clamp-1",
                isElderly ? "text-lg" : "text-sm md:text-base"
              )}>
                {a.title}
              </p>
              <p className={cn("text-slate-500 leading-relaxed line-clamp-2 mt-1", isElderly ? "text-base" : "text-xs md:text-sm")}>
                {a.summary}
              </p>
              <div className="flex items-center gap-1 mt-1.5 text-primary/60 group-hover:text-primary transition-colors">
                <span className={cn("font-medium", isElderly ? "text-sm" : "text-xs")}>查看詳情</span>
                <ArrowRight className="w-3 h-3" />
              </div>
            </Link>
          </motion.div>
        ))}
      </div>
    </div>
  );
}