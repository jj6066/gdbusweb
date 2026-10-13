import React, { useState } from 'react';
import { AlertTriangle, RefreshCw, XCircle, Info, ArrowLeft, ArrowRight, CalendarClock } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useElderlyMode } from '@/lib/ElderlyModeContext.jsx';
import { cn } from '@/lib/utils.js';
import { motion } from 'framer-motion';
import { useNotices } from '@/lib/useNotices.js';
import FixedDetourList from '@/components/route-alerts/FixedDetourList.jsx';

const categories = [
  ...['全部公告','營運公告','活動公告','服務公告','其他'].map(key=>({key,label:key,icon:Info,color:'text-blue-600',bg:'bg-blue-50',border:'border-blue-200',active:'bg-blue-600 text-white'})),
  { key: '固定改道資訊', label: '固定改道資訊', icon: CalendarClock, color: 'text-orange-600', bg: 'bg-orange-50', border: 'border-orange-200', active: 'bg-orange-600 text-white' },
  { key: '改道資訊', label: '臨時改道資訊', icon: RefreshCw, color: 'text-amber-600', bg: 'bg-amber-50', border: 'border-amber-200', active: 'bg-amber-500 text-white' },
  { key: '活動資訊', label: '活動公告', icon: Info, color: 'text-emerald-600', bg: 'bg-emerald-50', border: 'border-emerald-200', active: 'bg-emerald-600 text-white' },
  { key: '路線資訊', label: '路線公告', icon: AlertTriangle, color: 'text-purple-600', bg: 'bg-purple-50', border: 'border-purple-200', active: 'bg-purple-600 text-white' },
];

export default function RouteAlerts() {
  const { isElderly } = useElderlyMode();
  const urlParams = new URLSearchParams(window.location.search);
  const defaultTab = urlParams.get('tab') || '全部公告';
  const [activeTab, setActiveTab] = useState(defaultTab);

  const {data = [], isLoading, error} = useNotices();
  const filtered = data.filter(a => activeTab === '全部公告' || a.category === activeTab);
  const activeCat = categories.find(c => c.key === activeTab);

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 space-y-6">
      <Link to="/" className="inline-flex items-center gap-1.5 text-muted-foreground hover:text-foreground text-sm">
        <ArrowLeft className="w-4 h-4" /> 返回首頁
      </Link>
      <div className="flex items-center gap-3">
        <AlertTriangle className="w-6 h-6 text-purple-600" />
        <h1 className={cn('font-bold text-foreground', isElderly ? 'text-3xl' : 'text-2xl')}>
          最新公告
        </h1>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {categories.map(cat => {
          const Icon = cat.icon;
          const isActive = activeTab === cat.key;
          return (
            <button
              key={cat.key}
              onClick={() => setActiveTab(cat.key)}
              className={cn(
                'flex items-center gap-1.5 px-4 py-2 rounded-full border font-medium transition-all',
                isElderly ? 'text-base' : 'text-sm',
                isActive ? cat.active + ' border-transparent shadow-md' : 'bg-white border-border text-muted-foreground hover:bg-muted'
              )}
            >
              <Icon className={cn('shrink-0', isElderly ? 'w-4 h-4' : 'w-3.5 h-3.5')} />
              {cat.label}
            </button>
          );
        })}
      </div>

      {/* Items */}
      <div className="space-y-3">
        {isLoading ? <p className="text-center py-10 text-slate-500">公告載入中…</p> : error ? <p className="text-center py-10 text-red-600">公告暫時無法載入。</p> : activeTab === '固定改道資訊' ? (
          <FixedDetourList />
        ) : filtered.length === 0 ? (
          <div className="text-center py-16 text-muted-foreground">
            <Info className="w-10 h-10 mx-auto mb-3 opacity-30" />
            <p className={isElderly ? 'text-lg' : 'text-base'}>目前無{activeCat?.label || activeTab}資料</p>
          </div>
        ) : (
          filtered.map((alert, i) => {
            const Icon = activeCat?.icon || AlertTriangle;
            return (
              <Link
                key={alert.id}
                to={`/announcements/${alert.slug}`}
                className="block"
              >
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.05 }}
                  className={cn('rounded-2xl border p-4 md:p-5 hover:shadow-md transition-all cursor-pointer', activeCat?.bg, activeCat?.border)}
                >
                  <div className="flex items-start gap-3">
                    <Icon className={cn('shrink-0 mt-0.5', activeCat?.color, isElderly ? 'w-5 h-5' : 'w-4 h-4')} />
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 mb-1.5">
                        <span className={cn('font-semibold text-foreground', isElderly ? 'text-lg' : 'text-base')}>
                          {alert.title}
                        </span>
                        <span className="text-xs text-muted-foreground">{alert.publish_date}</span>
                      </div>
                      <p className={cn('text-muted-foreground leading-relaxed whitespace-pre-line line-clamp-3', isElderly ? 'text-base' : 'text-sm')}>
                        {alert.content}
                      </p>
                      <div className="flex items-center gap-1 mt-2 text-primary/70">
                        <span className={cn('font-medium', isElderly ? 'text-sm' : 'text-xs')}>查看詳情</span>
                        <ArrowRight className="w-3 h-3" />
                      </div>
                    </div>
                  </div>
                </motion.div>
              </Link>
            );
          })
        )}
      </div>

      <p className={cn('text-center text-muted-foreground', isElderly ? 'text-sm' : 'text-xs')}>
        資料來源：<a href="http://www.gdbus.com.tw/dnew.html" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">港都客運官方網站</a>
      </p>
    </div>
  );
}