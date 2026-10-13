import React, { useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, Home, Calendar, Tag, AlertCircle, Download, X, ChevronRight, ExternalLink } from 'lucide-react';
import { useElderlyMode } from '@/lib/ElderlyModeContext.jsx';
import { cn } from '@/lib/utils.js';
import { useNotices } from '@/lib/useNotices.js';

const TAG_STYLE = {
  '改道資訊': 'bg-amber-100 text-amber-700',
  '路線資訊': 'bg-blue-100 text-blue-700',
  '活動資訊': 'bg-emerald-100 text-emerald-700',
  '最新消息': 'bg-slate-100 text-slate-600',
  '營運公告': 'bg-orange-100 text-orange-700',
  '服務資訊': 'bg-green-100 text-green-700',
  '其他公告': 'bg-slate-100 text-slate-600',
};

export default function AnnouncementDetail() {
  const { isElderly } = useElderlyMode();
  const { slug } = useParams();
  const {data = [], isLoading, error} = useNotices();
  const announcement = data.find(n => n.slug === slug);
  const [zoomedImage, setZoomedImage] = useState(null);
  const [imageErrors, setImageErrors] = useState({});

  if (isLoading) return <p className="text-center p-12">公告載入中…</p>;
  if (error) return <p className="text-center p-12 text-red-600">公告暫時無法載入，請稍後重試。</p>;
  if (!announcement) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-12">
        <div className="text-center space-y-4">
          <AlertCircle className="w-12 h-12 mx-auto text-muted-foreground/40" />
          <h1 className={cn('font-bold text-foreground', isElderly ? 'text-2xl' : 'text-xl')}>找不到此公告</h1>
          <p className="text-muted-foreground">公告可能已下架或連結有誤。</p>
          <div className="flex gap-3 justify-center pt-2">
            <Link to="/route-alerts" className={cn('inline-flex items-center gap-1.5 rounded-xl border border-border bg-white px-4 py-2 font-medium hover:bg-muted transition-colors', isElderly ? 'text-base' : 'text-sm')}>
              <ArrowLeft className="w-4 h-4" /> 返回公告列表
            </Link>
            <Link to="/" className={cn('inline-flex items-center gap-1.5 rounded-xl bg-primary text-primary-foreground px-4 py-2 font-medium hover:bg-primary/90 transition-colors', isElderly ? 'text-base' : 'text-sm')}>
              <Home className="w-4 h-4" /> 返回首頁
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const tagStyle = TAG_STYLE[announcement.category] || 'bg-slate-100 text-slate-600';
  const hasImages = announcement.image_urls && announcement.image_urls.length > 0;

  return (
    <div className="max-w-3xl mx-auto px-4 py-8 space-y-6">
      {/* Top back links */}
      <div className="flex gap-3 flex-wrap">
        <Link to="/route-alerts" className={cn('inline-flex items-center gap-1.5 text-muted-foreground hover:text-foreground transition-colors', isElderly ? 'text-base' : 'text-sm')}>
          <ArrowLeft className="w-4 h-4" /> 返回公告列表
        </Link>
        <Link to="/" className={cn('inline-flex items-center gap-1.5 text-muted-foreground hover:text-foreground transition-colors', isElderly ? 'text-base' : 'text-sm')}>
          <Home className="w-4 h-4" /> 返回首頁
        </Link>
      </div>

      {/* Breadcrumb */}
      <div className="flex items-center gap-1 text-muted-foreground text-sm">
        <Link to="/" className="hover:text-foreground transition-colors">首頁</Link>
        <ChevronRight className="w-3.5 h-3.5" />
        <Link to="/route-alerts" className="hover:text-foreground transition-colors">路線異動公告</Link>
        <ChevronRight className="w-3.5 h-3.5" />
        <span className="text-foreground truncate">{announcement.title}</span>
      </div>

      {/* Announcement card */}
      <div className="bg-white rounded-2xl border border-border shadow-sm p-6 md:p-8 space-y-4">
        {/* Tags and date */}
        <div className="flex flex-wrap items-center gap-2">
          <span className={cn('font-semibold px-2.5 py-0.5 rounded-full', isElderly ? 'text-sm' : 'text-xs', tagStyle)}>
            {announcement.category}
          </span>
          <span className={cn('flex items-center gap-1 text-muted-foreground', isElderly ? 'text-base' : 'text-sm')}>
            <Calendar className="w-3.5 h-3.5" /> {announcement.publish_date}
          </span>
        </div>

        {/* Title */}
        <h1 className={cn('font-bold text-foreground leading-snug', isElderly ? 'text-2xl' : 'text-xl md:text-2xl')}>
          {announcement.title}
        </h1>

        {/* Content */}
        <div className={cn('text-foreground leading-relaxed whitespace-pre-line', isElderly ? 'text-lg' : 'text-base')}>
          {announcement.content}
        </div>

        {/* External links (e.g. full timetable pages) */}
        {announcement.external_links && announcement.external_links.length > 0 && (
          <div className="space-y-2 pt-2">
            {announcement.external_links.map((link, i) => (
              <a
                key={i}
                href={link.url}
                target="_blank"
                rel="noopener noreferrer"
                className={cn('inline-flex items-center gap-1.5 rounded-xl bg-primary/10 border border-primary/20 text-primary px-4 py-2 font-medium hover:bg-primary/20 transition-colors', isElderly ? 'text-base' : 'text-sm')}
              >
                <ExternalLink className="w-4 h-4" /> {link.label}
              </a>
            ))}
          </div>
        )}

        {/* Images */}
        {hasImages && (
          <div className="space-y-3 pt-2">
            <div className="flex items-center gap-1.5 text-muted-foreground">
              <Tag className="w-4 h-4" />
              <span className={cn('font-medium', isElderly ? 'text-base' : 'text-sm')}>附件圖片</span>
            </div>
            {announcement.image_urls.map((url, i) => (
              <div key={i} className="space-y-1.5">
                <div className="rounded-xl overflow-hidden border border-border bg-muted/20">
                  {imageErrors[i] ? (
                    <div className="flex items-center justify-center py-12 text-muted-foreground">
                      <AlertCircle className="w-5 h-5 mr-2" />
                      <span className={isElderly ? 'text-base' : 'text-sm'}>圖片暫時無法顯示</span>
                    </div>
                  ) : (
                    <img
                      src={url}
                      alt={`${announcement.title} - 圖片 ${i + 1}`}
                      className="w-full h-auto object-contain cursor-zoom-in hover:opacity-90 transition-opacity"
                      onClick={() => setZoomedImage(url)}
                      onError={() => setImageErrors(prev => ({ ...prev, [i]: true }))}
                    />
                  )}
                </div>
                {!imageErrors[i] && (
                  <a
                    href={url}
                    download
                    target="_blank"
                    rel="noopener noreferrer"
                    className={cn('inline-flex items-center gap-1.5 text-primary hover:underline', isElderly ? 'text-base' : 'text-sm')}
                  >
                    <Download className="w-4 h-4" /> 下載圖片 {i + 1}
                  </a>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Bottom back links */}
      <div className="flex gap-3 flex-wrap">
        <Link to="/route-alerts" className={cn('inline-flex items-center gap-1.5 rounded-xl border border-border bg-white px-4 py-2 font-medium hover:bg-muted transition-colors', isElderly ? 'text-base' : 'text-sm')}>
          <ArrowLeft className="w-4 h-4" /> 返回公告列表
        </Link>
        <Link to="/" className={cn('inline-flex items-center gap-1.5 rounded-xl bg-primary text-primary-foreground px-4 py-2 font-medium hover:bg-primary/90 transition-colors', isElderly ? 'text-base' : 'text-sm')}>
          <Home className="w-4 h-4" /> 返回首頁
        </Link>
      </div>

      {/* Zoom modal */}
      {zoomedImage && (
        <div
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4 cursor-zoom-out"
          onClick={() => setZoomedImage(null)}
        >
          <button
            className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/20 hover:bg-white/30 flex items-center justify-center text-white transition-colors"
            onClick={(e) => { e.stopPropagation(); setZoomedImage(null); }}
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={zoomedImage}
            alt="放大檢視"
            className="max-w-full max-h-full object-contain"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  );
}