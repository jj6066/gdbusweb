import React from 'react';
import { Link } from 'react-router-dom';
import { Menu, Eye, EyeOff, Info, Sparkles, Newspaper, Briefcase } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useElderlyMode } from '@/lib/ElderlyModeContext';
import { cn } from '@/lib/utils';

export default function Navbar({ user }) {
  const { isElderly, setIsElderly } = useElderlyMode();

  return (
    <header className="sticky top-0 z-50 bg-white/80 backdrop-blur-lg border-b border-border shadow-sm">
      <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
        <Link to="/" className="flex items-center gap-2 group shrink-0">
          <img
            src="/assets/logo.png"
            alt="港都客運 Logo"
            className="h-10 w-10 object-contain shrink-0" />

          <span className={cn("font-bold text-foreground tracking-tight whitespace-nowrap shrink-0 text-lg sm:text-xl [font-family:'Abril_Fatface',_system-ui]", isElderly ? "" : "")}>
            港都客運
          </span>
        </Link>

        <div className="flex items-center gap-2">
          {/* 關於港都按鈕 */}
          <Link to="/about">
            <Button
              variant="outline"
              size="sm"
              className={cn("gap-1.5 rounded-full border-border/60 hover:bg-sky-50 hover:border-sky-300 hover:text-sky-700 transition-colors", isElderly && "text-sm")}>
              <Info className="w-4 h-4" />
              <span className="hidden md:inline">關於港都</span>
            </Button>
          </Link>

          {/* 企業文化按鈕 */}
          <Link to="/corporate-culture">
            <Button
              variant="outline"
              size="sm"
              className={cn("gap-1.5 rounded-full border-border/60 hover:bg-sky-50 hover:border-sky-300 hover:text-sky-700 transition-colors", isElderly && "text-sm")}>
              <Sparkles className="w-4 h-4" />
              <span className="hidden md:inline">企業文化</span>
            </Button>
          </Link>

          {/* 資訊專區按鈕（手機版隱藏，已收於漢堡選單） */}
          <Link to="/info-center" className="hidden md:inline-flex">
            <Button
              variant="outline"
              size="sm"
              className={cn("gap-1.5 rounded-full border-border/60 hover:bg-sky-50 hover:border-sky-300 hover:text-sky-700 transition-colors", isElderly && "text-sm")}>
              <Newspaper className="w-4 h-4" />
              <span>資訊專區</span>
            </Button>
          </Link>

          {/* 人才招募按鈕（手機版隱藏，已收於漢堡選單） */}
          <Link to="/recruit" className="hidden md:inline-flex">
            <Button
              variant="outline"
              size="sm"
              className={cn("gap-1.5 rounded-full border-border/60 hover:bg-sky-50 hover:border-sky-300 hover:text-sky-700 transition-colors", isElderly && "text-sm")}>
              <Briefcase className="w-4 h-4" />
              <span>人才招募</span>
            </Button>
          </Link>

          {/* 長者友善模式 */}
          <Button
            variant={isElderly ? "default" : "outline"}
            size="sm"
            onClick={() => setIsElderly(!isElderly)}
            className={cn("gap-1.5 rounded-full", isElderly && "text-sm")}>
            
            {isElderly ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            <span className="hidden md:inline">{isElderly ? '標準模式' : '長者友善模式'}</span>
          </Button>
        </div>
      </div>
    </header>
  );
}