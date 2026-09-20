import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Search, MessageSquareWarning, ClipboardList, AlertTriangle,
  MapPin, 
  Package, AccessibilityIcon, CreditCard, HelpCircle, Phone,
  FileSearch, Edit3, Eye, MessageCircle,
  RefreshCw, Megaphone, Calendar, CalendarClock,
  ChevronDown, ChevronRight } from 'lucide-react';
import { useElderlyMode } from '@/lib/ElderlyModeContext';
import { cn } from '@/lib/utils';
import { AnimatePresence, motion } from 'framer-motion';

export const NAV_ITEMS = [
  {
    id: 'bus-search',
    label: '站牌資訊',
    icon: MapPin,
    description: null,
    iconColor: 'text-blue-600',
    to: '/bus-search', // direct link — no dropdown
    children: null,
  },
  {
    id: 'service',
    label: '客服協助',
    icon: MessageSquareWarning,
    description: '提供乘客問題反映、票卡協助、遺失物與無障礙乘車相關服務。',
    iconColor: 'text-orange-500',
    children: [
      { label: '客訴協助', to: '/report', icon: MessageSquareWarning, desc: '反映服務問題' },
      { label: '票卡問題', to: '/ticket-issue', icon: CreditCard, desc: '票卡退票與問題申辦' },
      { label: '低地板車服務', to: '/low-floor', icon: AccessibilityIcon, desc: '無障礙低地板乘車申請' },
      { label: '遺失物通報', to: '/lost-found', icon: Package, desc: '通報車上遺失物品' },
    ],
  },
  {
    id: 'tracking',
    label: '案件追蹤進度',
    icon: ClipboardList,
    description: '輸入案件編號，查詢處理狀態、客服回覆與補充案件說明。',
    iconColor: 'text-emerald-600',
    children: [
      { label: '案件查詢', to: '/track', icon: FileSearch, desc: '輸入追蹤碼查詢案件進度' },
      { label: '忘記案件編號', to: '/track?forgot=1', icon: HelpCircle, desc: '用電話找回案件編號' },
    ],
  },
  {
    id: 'alerts',
    label: '路線異動',
    icon: AlertTriangle,
    description: '查詢改道資訊、路線公告與最新活動消息。',
    iconColor: 'text-purple-600',
    children: [
      { label: '臨時改道資訊', to: '/route-alerts?tab=改道資訊', icon: RefreshCw, desc: '臨時改道與短期繞行路線' },
      { label: '固定改道資訊', to: '/route-alerts?tab=固定改道資訊', icon: CalendarClock, desc: '固定時段與固定週期改道' },
      { label: '活動公告', to: '/route-alerts?tab=活動資訊', icon: Calendar, desc: '活動期間路線異動' },
      { label: '路線公告', to: '/route-alerts?tab=路線資訊', icon: Megaphone, desc: '路線相關重要公告' },
    ],
  },
];

// ── Mega Dropdown Panel ────────────────────────────────────────
function MegaDropdown({ item, onClose }) {
  const Icon = item.icon;
  return (
    <motion.div
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={{ duration: 0.15 }}
      className="absolute left-0 right-0 top-full z-50 bg-white shadow-2xl border-t border-slate-200">
      <div className="max-w-6xl mx-auto grid grid-cols-[260px_1fr] gap-0 py-8 px-6">
        {/* Left panel */}
        <div className="pr-8 border-r border-slate-100 flex flex-col justify-center gap-3">
          <div className="w-14 h-14 rounded-2xl bg-slate-100 flex items-center justify-center">
            <Icon className={cn("w-7 h-7", item.iconColor)} />
          </div>
          <h3 className="text-xl font-bold text-slate-800">{item.label}</h3>
          <p className="text-base text-slate-500 leading-relaxed">{item.description}</p>
          <div className="h-0.5 w-10 bg-orange-400 rounded-full mt-1" />
        </div>
        {/* Right panel */}
        <div className="pl-8 grid grid-cols-2 gap-2 content-start">
          {item.children.map((child) => {
            const ChildIcon = child.icon;
            return (
              <Link
                key={child.label}
                to={child.to}
                onClick={onClose}
                className="flex items-start gap-4 rounded-xl px-5 py-4 hover:bg-blue-50 transition-colors group">
                <div className="w-10 h-10 rounded-lg bg-slate-100 group-hover:bg-blue-100 flex items-center justify-center shrink-0 mt-0.5 transition-colors">
                  <ChildIcon className="w-5 h-5 text-slate-500 group-hover:text-blue-600 transition-colors" />
                </div>
                <div>
                  <p className="font-bold text-base text-slate-800 group-hover:text-blue-700 transition-colors">{child.label}</p>
                  <p className="text-sm text-slate-600 mt-0.5 font-medium">{child.desc}</p>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </motion.div>
  );
}

// ── Mobile Nav Item ────────────────────────────────────────────
export function MobileNavItem({ item, onClose }) {
  const [open, setOpen] = useState(false);
  const Icon = item.icon;

  // Direct link item (no children)
  if (!item.children) {
    return (
      <div className="border-b border-slate-100 last:border-0">
        <Link
          to={item.to}
          onClick={onClose}
          className="w-full flex items-center gap-2.5 px-4 py-3.5 text-slate-700 font-semibold hover:bg-slate-50 transition-colors">
          <Icon className={cn("w-4 h-4", item.iconColor)} />
          <span className="text-sm">{item.label}</span>
        </Link>
      </div>
    );
  }

  return (
    <div className="border-b border-slate-100 last:border-0">
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between px-4 py-3.5 text-slate-700 font-semibold hover:bg-slate-50 transition-colors">
        <div className="flex items-center gap-2.5">
          <Icon className={cn("w-4 h-4", item.iconColor)} />
          <span className="text-sm">{item.label}</span>
        </div>
        <ChevronDown className={cn("w-4 h-4 text-slate-400 transition-transform duration-200", open && "rotate-180")} />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden bg-slate-50">
            {item.children.map((child) => (
              <Link
                key={child.label}
                to={child.to}
                onClick={onClose}
                className="flex items-center gap-2.5 px-8 py-2.5 text-slate-600 hover:text-blue-700 hover:bg-blue-50 transition-colors">
                <ChevronRight className="w-3 h-3 text-slate-300 shrink-0" />
                <span className="text-sm">{child.label}</span>
              </Link>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ── Main Desktop Nav ───────────────────────────────────────────
export default function MainNav() {
  const { isElderly } = useElderlyMode();
  const [activeId, setActiveId] = useState(null);
  const containerRef = useRef(null);
  const closeTimer = useRef(null);

  const cancelClose = useCallback(() => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
  }, []);

  const scheduleClose = useCallback(() => {
    closeTimer.current = setTimeout(() => setActiveId(null), 150);
  }, []);

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') setActiveId(null); };
    const onOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setActiveId(null);
      }
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onOutside);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onOutside);
    };
  }, []);

  const activeItem = NAV_ITEMS.find((n) => n.id === activeId && n.children) ?? null;

  return (
    <div
      ref={containerRef}
      className="relative z-40 w-full md:block hidden"
      onMouseLeave={scheduleClose}
      onMouseEnter={cancelClose}>
      <nav className="w-full bg-white/80 backdrop-blur-md border-b border-slate-200 shadow-sm">
        <div className="max-w-6xl mx-auto grid grid-cols-4 divide-x divide-slate-200">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeId === item.id;
            const isDirect = !item.children;

            if (isDirect) {
              return (
                <Link
                  key={item.id}
                  to={item.to}
                  onMouseEnter={() => { cancelClose(); setActiveId(null); }}
                  className={cn(
                    "relative h-14 flex items-center justify-center gap-2 font-semibold transition-all duration-150 text-slate-700 hover:bg-slate-50 hover:text-blue-700",
                    isElderly ? "text-base" : "text-sm"
                  )}>
                  <Icon className="w-4 h-4 shrink-0 text-blue-600" />
                  <span className="text-base">{item.label}</span>
                </Link>
              );
            }

            return (
              <button
                key={item.id}
                onMouseEnter={() => { cancelClose(); setActiveId(item.id); }}
                onClick={() => setActiveId(isActive ? null : item.id)}
                className={cn(
                  "relative h-14 flex items-center justify-center gap-2 font-semibold transition-all duration-150",
                  isElderly ? "text-base" : "text-sm",
                  isActive
                    ? "bg-blue-50 text-blue-700 border-b-2 border-orange-400"
                    : "text-slate-700 hover:bg-slate-50 hover:text-blue-700"
                )}>
                <Icon className={cn("w-4 h-4 shrink-0", isActive ? item.iconColor : "text-slate-500")} />
                <span className="text-base">{item.label}</span>
                {isActive && <ChevronDown className="w-3.5 h-3.5 ml-0.5 text-blue-500" />}
              </button>
            );
          })}
        </div>
      </nav>

      <AnimatePresence>
        {activeItem && (
          <MegaDropdown
            key={activeItem.id}
            item={activeItem}
            onClose={() => setActiveId(null)} />
        )}
      </AnimatePresence>
    </div>
  );
}