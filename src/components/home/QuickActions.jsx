import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  MapPin, Bus,
  Package, AccessibilityIcon, MessageSquareWarning, CreditCard,
  ClipboardList,
  AlertTriangle, RefreshCw, Info,
  X, ChevronRight,
} from 'lucide-react';
import { useElderlyMode } from '@/lib/ElderlyModeContext';
import { cn } from '@/lib/utils';
import { motion, AnimatePresence } from 'framer-motion';

const sections = [
  {
    label: '站牌查詢',
    description: '路線站牌・站序查詢',
    icon: MapPin,
    accentColor: 'text-sky-300',
    directTo: '/bus-search', // direct navigation, no modal
    gradient: 'from-blue-500 to-blue-600',
    iconBg: 'bg-blue-500/10',
    iconColor: 'text-blue-600',
  },
  {
    label: '客服協助',
    description: '遺失物通報・低地板申請・客訴・票卡退票',
    icon: MessageSquareWarning,
    accentColor: 'text-orange-300',
    items: [
      { icon: Package, label: '遺失物通報', to: '/lost-found' },
      { icon: AccessibilityIcon, label: '低地板公車申請', to: '/low-floor' },
      { icon: MessageSquareWarning, label: '公車問題／客訴', to: '/report' },
      { icon: CreditCard, label: '票卡資訊與退票', to: '/ticket-issue' },
    ],
    gradient: 'from-orange-500 to-red-500',
    iconBg: 'bg-orange-500/10',
    iconColor: 'text-orange-600',
  },
  {
    label: '案件追蹤進度',
    description: '輸入案件編號・查詢處理狀態',
    icon: ClipboardList,
    accentColor: 'text-emerald-300',
    items: [
      { icon: ClipboardList, label: '進度查詢', to: '/track' },
    ],
    gradient: 'from-emerald-500 to-teal-600',
    iconBg: 'bg-emerald-500/10',
    iconColor: 'text-emerald-600',
  },
  {
    label: '路線異動',
    description: '改道資訊・路線資訊・活動公告',
    icon: AlertTriangle,
    accentColor: 'text-purple-300',
    items: [
      { icon: RefreshCw, label: '改道資訊', to: '/route-alerts?tab=改道資訊' },
      { icon: AlertTriangle, label: '路線資訊', to: '/route-alerts?tab=路線資訊' },
      { icon: Info, label: '活動資訊', to: '/route-alerts?tab=活動資訊' },
    ],
    gradient: 'from-purple-500 to-indigo-600',
    iconBg: 'bg-purple-500/10',
    iconColor: 'text-purple-600',
  },
];

function SectionModal({ section, onClose, isElderly }) {
  return (
    <AnimatePresence>
      <motion.div
        className="fixed inset-0 z-50 flex items-center justify-center p-4"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
      >
        <motion.div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
        <motion.div
          className="relative w-full max-w-sm rounded-2xl overflow-hidden shadow-2xl z-10"
          initial={{ scale: 0.9, opacity: 0, y: 20 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.9, opacity: 0, y: 20 }}
          transition={{ type: 'spring', stiffness: 300, damping: 25 }}
        >
          <div className={cn("bg-gradient-to-r text-white px-6 py-5", section.gradient)}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center">
                  <section.icon className="w-5 h-5" />
                </div>
                <h2 className={cn("font-bold", isElderly ? "text-xl" : "text-lg")}>{section.label}</h2>
              </div>
              <button onClick={onClose} className="w-8 h-8 rounded-full bg-white/20 hover:bg-white/30 flex items-center justify-center transition-colors">
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
          <div className="bg-white p-4 space-y-2">
            {section.items.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.label}
                  to={item.to}
                  onClick={onClose}
                  className="flex items-center gap-4 rounded-xl border border-border px-4 py-3.5 hover:bg-muted/50 transition-colors group"
                >
                  <div className={cn("w-9 h-9 rounded-lg flex items-center justify-center shrink-0", section.iconBg)}>
                    <Icon className={cn("w-4 h-4", section.iconColor)} />
                  </div>
                  <span className={cn("font-medium flex-1", isElderly ? "text-base" : "text-sm")}>{item.label}</span>
                  <ChevronRight className="w-4 h-4 text-muted-foreground group-hover:text-foreground transition-colors" />
                </Link>
              );
            })}
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}

export default function QuickActions() {
  const { isElderly } = useElderlyMode();
  const [activeSection, setActiveSection] = useState(null);

  const handleClick = (section) => {
    if (section.directTo) return; // handled by Link wrapper
    setActiveSection(section);
  };

  const renderButton = (section) => {
    const Icon = section.icon;
    const inner = (
      <>
        <div className="w-10 h-10 rounded-xl bg-white/10 group-hover:bg-white/20 flex items-center justify-center transition-colors shrink-0">
          <Icon className={cn("w-5 h-5", section.accentColor)} />
        </div>
        <div>
          <p className={cn("font-bold leading-tight", isElderly ? "text-base" : "text-sm")}>{section.label}</p>
          <p className={cn("text-white/60 mt-0.5 leading-tight", isElderly ? "text-sm" : "text-xs")}>{section.description}</p>
        </div>
      </>
    );

    if (section.directTo) {
      return (
        <Link
          key={section.label}
          to={section.directTo}
          className="group flex flex-col items-center gap-2 px-4 py-5 text-center text-white hover:bg-white/15 transition-colors duration-200"
        >
          <div className="w-10 h-10 rounded-xl bg-white/10 group-hover:bg-white/20 flex items-center justify-center transition-colors shrink-0">
            <Icon className={cn("w-5 h-5", section.accentColor)} />
          </div>
          <div>
            <p className={cn("font-bold leading-tight", isElderly ? "text-base" : "text-sm")}>{section.label}</p>
            <p className={cn("text-white/60 mt-0.5 leading-tight", isElderly ? "text-sm" : "text-xs")}>{section.description}</p>
          </div>
        </Link>
      );
    }

    return (
      <button
        key={section.label}
        onClick={() => handleClick(section)}
        className="group flex flex-col items-center gap-2 px-4 py-5 text-center text-white hover:bg-white/15 transition-colors duration-200"
      >
        {inner}
      </button>
    );
  };

  const renderMobileButton = (section) => {
    const Icon = section.icon;
    const className = "group flex items-center gap-3 px-4 py-4 text-left text-white hover:bg-white/15 transition-colors duration-200";
    const inner = (
      <>
        <div className="w-9 h-9 rounded-xl bg-white/10 group-hover:bg-white/20 flex items-center justify-center shrink-0">
          <Icon className={cn("w-4 h-4", section.accentColor)} />
        </div>
        <div className="min-w-0">
          <p className={cn("font-bold leading-tight truncate", isElderly ? "text-base" : "text-sm")}>{section.label}</p>
          <p className={cn("text-white/55 mt-0.5 leading-tight line-clamp-2", isElderly ? "text-xs" : "text-xs")} style={{ fontSize: '10px' }}>{section.description}</p>
        </div>
      </>
    );

    if (section.directTo) {
      return <Link key={section.label} to={section.directTo} className={className}>{inner}</Link>;
    }
    return <button key={section.label} onClick={() => handleClick(section)} className={className}>{inner}</button>;
  };

  return (
    <>
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="rounded-2xl bg-slate-800/70 backdrop-blur-md border border-white/10 shadow-lg overflow-hidden"
      >
        {/* Desktop: 4 欄橫排 */}
        <div className="hidden sm:grid sm:grid-cols-4 divide-x divide-white/10">
          {sections.map(renderButton)}
        </div>
        {/* Mobile: 2×2 grid */}
        <div className="grid grid-cols-2 sm:hidden divide-x divide-y divide-white/10">
          {sections.map(renderMobileButton)}
        </div>
      </motion.div>

      {activeSection && (
        <SectionModal section={activeSection} onClose={() => setActiveSection(null)} isElderly={isElderly} />
      )}
    </>
  );
}