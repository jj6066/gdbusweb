import React, { useState, useEffect, useCallback } from 'react';
import { ChevronLeft, ChevronRight, Megaphone } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '@/lib/utils';
import { useElderlyMode } from '@/lib/ElderlyModeContext';
import { announcements } from '@/lib/sampleData';

export default function AnnouncementCarousel() {
  const { isElderly } = useElderlyMode();
  const [current, setCurrent] = useState(0);
  const [direction, setDirection] = useState(1);

  const go = useCallback((next) => {
    setDirection(next > current ? 1 : -1);
    setCurrent(next);
  }, [current]);

  const prev = () => go((current - 1 + announcements.length) % announcements.length);
  const next = () => go((current + 1) % announcements.length);

  useEffect(() => {
    const timer = setInterval(() => {
      setDirection(1);
      setCurrent(c => (c + 1) % announcements.length);
    }, 5000);
    return () => clearInterval(timer);
  }, []);

  const item = announcements[current];

  return (
    <div className="rounded-2xl border bg-card shadow-sm overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-3 border-b bg-muted/40">
        <div className="flex items-center gap-2">
          <Megaphone className="w-4 h-4 text-primary" />
          <span className={cn("font-semibold text-foreground", isElderly ? "text-base" : "text-sm")}>
            最新公告
          </span>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={prev}
            className="w-7 h-7 rounded-lg flex items-center justify-center hover:bg-muted transition-colors"
            aria-label="上一則"
          >
            <ChevronLeft className="w-4 h-4 text-muted-foreground" />
          </button>
          <span className="text-xs text-muted-foreground px-1">
            {current + 1} / {announcements.length}
          </span>
          <button
            onClick={next}
            className="w-7 h-7 rounded-lg flex items-center justify-center hover:bg-muted transition-colors"
            aria-label="下一則"
          >
            <ChevronRight className="w-4 h-4 text-muted-foreground" />
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="relative overflow-hidden" style={{ minHeight: isElderly ? 120 : 100 }}>
        <AnimatePresence mode="wait" initial={false} custom={direction}>
          <motion.div
            key={item.id}
            custom={direction}
            variants={{
              enter: (d) => ({ x: d > 0 ? 60 : -60, opacity: 0 }),
              center: { x: 0, opacity: 1 },
              exit: (d) => ({ x: d > 0 ? -60 : 60, opacity: 0 }),
            }}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ duration: 0.3, ease: 'easeInOut' }}
            className="px-5 py-4"
          >
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <span className={cn("text-xs font-semibold px-2 py-0.5 rounded-full", item.tagColor)}>
                {item.tag}
              </span>
              <span className="text-xs text-muted-foreground">{item.date}</span>
            </div>
            <p className={cn("font-semibold text-foreground mb-1", isElderly ? "text-lg" : "text-base")}>
              {item.title}
            </p>
            <p className={cn("text-muted-foreground leading-relaxed", isElderly ? "text-base" : "text-sm")}>
              {item.message}
            </p>
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Dots */}
      <div className="flex items-center justify-center gap-1.5 pb-3">
        {announcements.map((_, i) => (
          <button
            key={i}
            onClick={() => go(i)}
            className={cn(
              "rounded-full transition-all",
              i === current ? "w-5 h-2 bg-primary" : "w-2 h-2 bg-border hover:bg-muted-foreground"
            )}
            aria-label={`第 ${i + 1} 則`}
          />
        ))}
      </div>
    </div>
  );
}