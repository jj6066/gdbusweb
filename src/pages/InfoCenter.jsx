import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, MapPin, Megaphone, CreditCard, Package, Link2, Bus, ShieldCheck, FileText, Battery, Briefcase } from 'lucide-react';
import { motion } from 'framer-motion';
import { useElderlyMode } from '@/lib/ElderlyModeContext.jsx';
import { cn } from '@/lib/utils.js';

const INFO_CARDS = [
  {to:'/route-overview',icon:Bus,title:'路線資訊',desc:'查看營運路線、去回程站序與發車時刻',color:'text-indigo-600',bg:'bg-indigo-50'},
  {
    to: '/station-info',
    icon: MapPin,
    title: '站場資訊',
    desc: '查看港都客運各站場位置與聯絡資訊',
    color: 'text-blue-600',
    bg: 'bg-blue-50',
  },
  {
    to: '/route-alerts',
    icon: Megaphone,
    title: '最新公告',
    desc: '查看首頁同一份最新公告與營運消息',
    color: 'text-purple-600',
    bg: 'bg-purple-50',
  },
  {
    to: '/ticket-issue',
    icon: CreditCard,
    title: '票卡 Q&A',
    desc: '票卡扣款、退費、票價常見問題與申辦',
    color: 'text-orange-500',
    bg: 'bg-orange-50',
  },
  {
    to: '/lost-found',
    icon: Package,
    title: '失物招領',
    desc: '搜尋招領物品或通報遺失物',
    color: 'text-emerald-600',
    bg: 'bg-emerald-50',
  },
  {
    to: '/stop-info',
    icon: Bus,
    title: '站牌資訊',
    desc: '搜尋站牌位置與行經路線',
    color: 'text-sky-600',
    bg: 'bg-sky-50',
  },
  {
    to: '/passenger-contract',
    icon: FileText,
    title: '乘客運送契約',
    desc: '查看港都客運乘客運送契約條款',
    color: 'text-slate-600',
    bg: 'bg-slate-50',
  },
  {
    to: '/sexual-harassment-prevention',
    icon: ShieldCheck,
    title: '性騷擾防治',
    desc: '性騷擾防治措施與申訴管道',
    color: 'text-rose-600',
    bg: 'bg-rose-50',
  },
  {
    to: '/power-bank-safety',
    icon: Battery,
    title: '行動電源安全',
    desc: '車內行動電源使用安全須知',
    color: 'text-amber-600',
    bg: 'bg-amber-50',
  },
  {
    to: '/links',
    icon: Link2,
    title: '相關連結',
    desc: '政府機關、公共運輸與票證單位連結',
    color: 'text-teal-600',
    bg: 'bg-teal-50',
  },
  {
    to: '/shareholder-area',
    icon: Briefcase,
    title: '股務專區',
    desc: '公司股務相關資訊公告',
    color: 'text-blue-700',
    bg: 'bg-blue-50',
  },
];

export default function InfoCenter() {
  const { isElderly } = useElderlyMode();

  return (
    <div className="max-w-5xl mx-auto px-4 py-8 md:py-12">
      <Link to="/" className="inline-flex items-center gap-1.5 text-muted-foreground hover:text-foreground mb-6 text-sm">
        <ArrowLeft className="w-4 h-4" /> 返回首頁
      </Link>

      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="mb-8">
        <div className="flex items-center gap-3 mb-3">
          <div className="w-11 h-11 rounded-xl bg-primary/10 flex items-center justify-center">
            <MapPin className="w-6 h-6 text-primary" />
          </div>
          <h1 className={cn("font-extrabold text-foreground", isElderly ? "text-3xl" : "text-2xl")}>
            資訊專區
          </h1>
        </div>
        <p className={cn("text-muted-foreground", isElderly ? "text-lg" : "text-base")}>
          在這裡可以快速找到路線資訊、站牌資訊、站場資訊、最新公告、票卡 Q&A、失物招領及其他乘車相關資訊。
        </p>
      </motion.div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {INFO_CARDS.map((card, i) => {
          const Icon = card.icon;
          return (
            <motion.div
              key={card.to}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.05 }}
            >
              <Link
                to={card.to}
                className={cn(
                  "block h-full rounded-2xl border border-border bg-card p-5 shadow-sm hover:shadow-md hover:border-primary/30 transition-all group",
                )}
              >
                <div className={cn("w-11 h-11 rounded-xl flex items-center justify-center mb-3 transition-colors", card.bg, "group-hover:scale-105")}>
                  <Icon className={cn("w-5 h-5", card.color)} />
                </div>
                <h3 className={cn("font-bold text-foreground mb-1", isElderly ? "text-lg" : "text-base")}>
                  {card.title}
                </h3>
                <p className={cn("text-muted-foreground leading-relaxed", isElderly ? "text-base" : "text-sm")}>
                  {card.desc}
                </p>
              </Link>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}