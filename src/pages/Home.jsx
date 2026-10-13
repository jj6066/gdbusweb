import React from 'react';
import { useElderlyMode } from '@/lib/ElderlyModeContext.jsx';
import { cn } from '@/lib/utils.js';
import CustomerService from '@/components/home/CustomerService.jsx';
import HeroBannerSlider from '@/components/home/HeroBannerSlider.jsx';
import AnnouncementPanel from '@/components/home/AnnouncementPanel.jsx';
import AIAssistant from '@/components/home/AIAssistant.jsx';

export default function Home() {
  const { isElderly } = useElderlyMode();

  return (
    <div className="w-full">

      {/* ── Hero Section with Video Background ── */}
      <section className="relative overflow-hidden h-[400px]">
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
        <div className="relative z-10 flex h-full items-end px-6 pb-4">

          {/* Banner + Announcements Side by Side using Grid */}
          <div className="flex w-full h-full gap-4">
            {/* Grid container: 2 columns (2fr and 3fr) */}
            <div className="grid grid-cols-[2fr_3fr] gap-4 w-full h-full">
              {/* Hero Banner Slider - 2/5 width */}
              <div className="flex-[2] min-w-0 h-full rounded-2xl overflow-hidden shadow-lg ring-1 ring-white/60 backdrop-blur-sm">
                <HeroBannerSlider className="h-full w-full" />
              </div>
              
              {/* Announcement Panel - 3/5 width */}
              <div className="flex-[3] min-w-0 h-full rounded-2xl overflow-hidden shadow-lg ring-1 ring-white/60 bg-white/95 backdrop-blur-sm">
                <AnnouncementPanel className="h-full w-full" />
              </div>
            </div>
          </div>

        </div>
      </section>

      {/* ── Below-fold content ── */}
      <div className="px-6 py-6 space-y-6">

        {/* AI Assistant */}
        <div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.18 }}>
          <AIAssistant />
        </div>

        {/* Customer service */}
        <div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}>
          <CustomerService />
        </div>


      </div>
    </div>
  );
}