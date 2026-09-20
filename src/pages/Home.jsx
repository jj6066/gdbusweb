import React from 'react';
import { useElderlyMode } from '@/lib/ElderlyModeContext.jsx';
import { cn } from '@/lib/utils.js';
import { motion } from 'framer-motion';
import CustomerService from '@/components/home/CustomerService.jsx';
import StationInfoSection from '@/components/home/StationInfoSection.jsx';
import HeroBannerSlider from '@/components/home/HeroBannerSlider.jsx';
import AnnouncementPanel from '@/components/home/AnnouncementPanel.jsx';
import AIAssistant from '@/components/home/AIAssistant.jsx';

export default function Home() {
  const { isElderly } = useElderlyMode();

  return (
    <div className="w-full">

      {/* ── Hero Section with Video Background ── */}
      <section className="relative overflow-hidden">
        {/* Background video */}
        <video
          className="absolute inset-0 w-full h-full object-cover pointer-events-none"
          autoPlay muted loop playsInline
          poster="https://images.unsplash.com/photo-1570125909517-53cb21c89ff2?w=1600&q=80"
        >
          <source src="/assets/base44-backup/placeholder.mp4" type="video/mp4" />
        </video>

        {/* Overlay */}
        <div className="absolute inset-0 bg-white/65 pointer-events-none" />
        <div className="absolute inset-0 bg-gradient-to-b from-sky-50/60 via-white/30 to-white/90 pointer-events-none" />

        {/* Hero content */}
        <div className="relative z-10 max-w-6xl mx-auto px-4 pt-6 pb-6 md:pt-14 md:pb-10">

          {/* Banner + Announcements */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.05 }}
            className="flex flex-col gap-5"
          >
            <div className="rounded-2xl overflow-hidden shadow-lg ring-1 ring-white/60 backdrop-blur-sm w-full h-auto md:h-[420px]">
              <HeroBannerSlider />
            </div>
            <div className="rounded-2xl overflow-hidden shadow-lg ring-1 ring-white/60 bg-white/95 backdrop-blur-sm w-full">
              <AnnouncementPanel />
            </div>
          </motion.div>

        </div>
      </section>

      {/* ── Below-fold content ── */}
      <div className="max-w-6xl mx-auto px-4 py-6 space-y-6">

        {/* AI Assistant */}
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.18 }}>
          <AIAssistant />
        </motion.div>

        {/* Customer service */}
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}>
          <CustomerService />
        </motion.div>

        {/* 站場資訊 */}
        <StationInfoSection />

      </div>
    </div>
  );
}