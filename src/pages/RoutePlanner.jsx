import React from 'react';
import { Link } from 'react-router-dom';
import { Navigation, ExternalLink, MapPin } from 'lucide-react';

export default function RoutePlanner() {
  return (
    <div className="min-h-[60vh] flex items-center justify-center px-4">
      <div className="max-w-md w-full text-center space-y-6">
        <div className="w-16 h-16 rounded-2xl bg-blue-50 flex items-center justify-center mx-auto">
          <Navigation className="w-8 h-8 text-blue-600" />
        </div>
        <div>
          <h1 className="text-2xl font-extrabold text-foreground mb-3">路線規劃</h1>
          <p className="text-muted-foreground leading-relaxed">
            本平台目前未提供完整路線規劃功能。如需路線規劃、轉乘建議或即時公車資訊，請使用 iBus+ 官方平台。
          </p>
        </div>
        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <a
            href="https://ibusplus.tbkc.gov.tw/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 text-white font-semibold px-6 py-3 hover:bg-blue-700 transition-colors shadow-sm"
          >
            <ExternalLink className="w-4 h-4" />
            前往 iBus+
          </a>
          <Link
            to="/bus-search"
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-border bg-white text-foreground font-semibold px-6 py-3 hover:bg-muted transition-colors"
          >
            <MapPin className="w-4 h-4" />
            前往站牌查詢
          </Link>
        </div>
      </div>
    </div>
  );
}