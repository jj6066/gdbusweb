import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, Eye, EyeOff, Info, Sparkles, Newspaper, Briefcase } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetTrigger } from '@/components/ui/sheet';
import { useElderlyMode } from '@/lib/ElderlyModeContext';
import { cn } from '@/lib/utils';
import { NAV_ITEMS, MobileNavItem } from './MainNav.jsx';

// 手機版選單項目（僅保留以下 8 項；電腦版主選單不受影響）
const navLinks = [
{ to: '/', label: '首頁' },
{ to: '/bus-search', label: '站牌資訊' },
{ to: '/report', label: '客服回報（客訴）' },
{ to: '/lost-found', label: '遺失物協助' },
{ to: '/ticket-issue', label: '票卡與票價問題' },
{ to: '/low-floor', label: '低地板公車申請' },
{ to: '/track', label: '案件進度查詢' },
{ to: '/route-alerts', label: '路線公告' },
{ to: '/info-center', label: '資訊專區' },
{ to: '/recruit', label: '人才招募' }];


export default function Navbar() {
  const { pathname } = useLocation();
  const { isElderly, setIsElderly } = useElderlyMode();
  const [open, setOpen] = useState(false);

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

          {/* 員工入口 */}
          <Link to="/staff">
            <Button
              variant="default"
              size="sm"
              className={cn("gap-1.5 rounded-full bg-primary/20 hover:bg-primary/30 text-primary", isElderly && "text-sm")}>
              <Briefcase className="w-4 h-4" />
              <span className="hidden md:inline">員工入口</span>
            </Button>
          </Link>

          {/* Mobile menu */}
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="lg:hidden">
                <Menu className="w-5 h-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side="right" className="w-72 p-0 flex flex-col">
              <div className="p-6 border-b shrink-0">
                <div className="flex items-center gap-2">
                  <img
                    src="/assets/logo.png"
                    alt="港都客運 Logo"
                    className="h-10 w-10 object-contain" />

                  <span className="font-bold text-lg">港都客運</span>
                </div>
              </div>
              <nav className="overflow-y-auto flex-1 min-h-0">
                {/* Standard nav links */}
                <div className="p-4 space-y-1 border-b">
                  {navLinks.map((link) =>
                  <Link
                    key={link.to}
                    to={link.to}
                    onClick={() => setOpen(false)}
                    className={cn(
                      "block px-4 py-3 rounded-xl font-medium transition-colors",
                      isElderly ? "text-lg" : "text-base",
                      pathname === link.to ?
                      "bg-primary/10 text-primary" :
                      "text-muted-foreground hover:text-foreground hover:bg-muted"
                    )}>
                    
                      {link.label}
                    </Link>
                  )}
                </div>

              </nav>
              <div className="p-4 border-t shrink-0">
                <Button
                  className="w-full gap-2 rounded-xl"
                  size="lg"
                  variant={isElderly ? "default" : "outline"}
                  onClick={() => {setIsElderly(!isElderly);setOpen(false);}}>
                  
                  {isElderly ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                  {isElderly ? '切換標準模式' : '長者友善模式'}
                </Button>
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>);

}
