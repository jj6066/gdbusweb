import React, { useState, useEffect, useCallback } from 'react';
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import { cn } from '@/lib/utils.js';
import { motion, AnimatePresence } from 'framer-motion';
import { useElderlyMode } from '@/lib/ElderlyModeContext.jsx';

const SLIDES = [
  {
    tag: '宣導',
    tagColor: 'bg-blue-500',
    date: '115/08/10',
    title: '交通安全月｜車輛慢看停 行人安全行',
    desc: '停讓行人，從你我做起，打造更安心的交通環境！',
    img: '/assets/slider1.png',
  },
  {
    tag: '宣導',
    tagColor: 'bg-teal-500',
    date: '115/08/10',
    title: '公車新運動 禮貌新生活',
    desc: '搭車請招手、下車請按鈴，上下車刷卡、勿隨意走動，別忘了與駕駛互道謝謝。',
    img: '/assets/slider2.png',
  },
];

export default function HeroBannerSlider() {
  const { isElderly } = useElderlyMode();
  const [current, setCurrent] = useState(0);
  const [paused, setPaused] = useState(false);
  const [direction, setDirection] = useState(1);

  const go = useCallback((idx) => {
    setDirection(idx > current ? 1 : -1);
    setCurrent(idx);
  }, [current]);

  const prev = () => {
    const idx = (current - 1 + SLIDES.length) % SLIDES.length;
    setDirection(-1);
    setCurrent(idx);
  };

  const next = useCallback(() => {
    const idx = (current + 1) % SLIDES.length;
    setDirection(1);
    setCurrent(idx);
  }, [current]);

  useEffect(() => {
    if (paused) return;
    const t = setInterval(next, 4500);
    return () => clearInterval(t);
  }, [paused, next]);

  const slide = SLIDES[current];

  const variants = {
    enter: (d) => ({ x: d > 0 ? '100%' : '-100%', opacity: 0 }),
    center: { x: 0, opacity: 1 },
    exit: (d) => ({ x: d > 0 ? '-100%' : '100%', opacity: 0 }),
  };

  return (
    <div className="relative w-full rounded-2xl overflow-hidden shadow-md bg-white border border-border select-none aspect-[16/9] md:aspect-[16/6.5]">

      {/* Slides */}
      <AnimatePresence custom={direction} initial={false}>
        <motion.div
          key={current}
          custom={direction}
          variants={variants}
          initial="enter"
          animate="center"
          exit="exit"
          transition={{ duration: 0.45, ease: 'easeInOut' }}
          className="absolute inset-0"
        >
          <img
            src={slide.img}
            alt={slide.title}
            className="w-full h-full object-contain object-center"
          />
        </motion.div>
      </AnimatePresence>

      {/* Arrows */}
      <button
        onClick={prev}
        className="absolute left-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/30 hover:bg-black/50 text-white flex items-center justify-center transition-colors z-10"
      >
        <ChevronLeft className="w-5 h-5" />
      </button>
      <button
        onClick={next}
        className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/30 hover:bg-black/50 text-white flex items-center justify-center transition-colors z-10"
      >
        <ChevronRight className="w-5 h-5" />
      </button>

      {/* Dots + Pause */}
      <div className="absolute bottom-2 left-1/2 -translate-x-1/2 flex items-center gap-1.5 z-10">
        {SLIDES.map((_, i) => (
          <button
            key={i}
            onClick={() => go(i)}
            className={cn(
              "rounded-full transition-all",
              i === current ? "w-5 h-2 bg-white" : "w-2 h-2 bg-white/50 hover:bg-white/80"
            )}
          />
        ))}
        <button
          onClick={() => setPaused(p => !p)}
          className="ml-1 w-5 h-5 rounded-full bg-black/25 hover:bg-black/45 text-white flex items-center justify-center"
        >
          {paused ? <Play className="w-2.5 h-2.5" /> : <Pause className="w-2.5 h-2.5" />}
        </button>
      </div>
    </div>
  );
}
