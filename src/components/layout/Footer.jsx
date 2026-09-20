import React from 'react';
import { Bus } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useElderlyMode } from '@/lib/ElderlyModeContext';
import { cn } from '@/lib/utils';

const INFO_LINKS = [
  { label: '性騷擾防治', to: '/sexual-harassment-prevention' },
  { label: '旅客運送契約', to: '/passenger-contract' },
  { label: '行動電源安全', to: '/power-bank-safety' },
  { label: '站場資訊', to: '/station-info' },
];

export default function Footer() {
  const { isElderly } = useElderlyMode();

  return (
    <footer className="bg-foreground text-primary-foreground/80 mt-auto">
      <div className="max-w-6xl mx-auto px-4 py-10">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-8">
          {/* 左欄：公司資訊 + 營業時間（上下排序） */}
          <div className="space-y-6">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center shrink-0">
                <Bus className="w-4 h-4 text-primary-foreground" />
              </div>
              <span className="font-bold text-primary-foreground text-lg">港都汽車客運股份有限公司</span>
            </div>
            <div>
              <h4 className={cn("font-semibold text-primary-foreground mb-3", isElderly ? "text-lg" : "text-base")}>
                營業時間
              </h4>
              <p className={cn("text-primary-foreground/60 leading-relaxed", isElderly ? "text-base" : "text-sm")}>
                上班日 09:00～17:30
              </p>
              <p className={cn("text-primary-foreground/50 leading-relaxed mt-1", isElderly ? "text-sm" : "text-xs")}>
                其餘時間或忙碌無人接聽時如有急事敬請轉接相關站點分機
              </p>
            </div>
          </div>

          {/* 右欄：資訊專區 */}
          <div>
            <h4 className={cn("font-semibold text-primary-foreground mb-3", isElderly ? "text-lg" : "text-base")}>
              資訊專區
            </h4>
            <ul className="space-y-2">
              {INFO_LINKS.map(link => (
                <li key={link.to}>
                  <Link
                    to={link.to}
                    className={cn(
                      "text-primary-foreground/60 hover:text-sky-300 transition-colors",
                      isElderly ? "text-base" : "text-sm"
                    )}
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="border-t border-primary-foreground/10 mt-8 pt-6 text-center">
          <p className="text-primary-foreground/40 text-sm">
            © 2026 都汽車客運股份有限公司。版權所有。
          </p>
        </div>
      </div>
    </footer>
  );
}