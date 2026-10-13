import React, { useState } from 'react';
import { ArrowLeft, MapPin, Phone, Bus, Building2, ChevronDown, ChevronUp, ExternalLink } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card.jsx';
import { Badge } from '@/components/ui/badge.jsx';
import { useElderlyMode } from '@/lib/ElderlyModeContext.jsx';
import { cn } from '@/lib/utils.js';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useStations } from '@/lib/useStations.js';

function StationCard({ station, delay, isElderly }) {
  const [expanded, setExpanded] = useState(false);
  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay, duration: 0.4 }} className="h-full">
      <Card className="border border-border/60 shadow-sm hover:shadow-md transition-shadow h-full flex flex-col">
        <div className={cn("h-1.5 rounded-t-xl bg-gradient-to-r", station.colorBar)} />
        <CardHeader className="pb-3">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                <Building2 className="w-5 h-5 text-primary" />
              </div>
              <CardTitle className={cn(isElderly ? "text-xl" : "text-lg")}>{station.name}</CardTitle>
            </div>
            <Badge variant="secondary" className="shrink-0 text-xs">{station.routes.length} 路線</Badge>
          </div>
        </CardHeader>
        <CardContent className="flex flex-col flex-1 gap-3">
          <div className="flex items-start gap-2 text-muted-foreground">
            <MapPin className="w-4 h-4 shrink-0 mt-0.5 text-primary/70" />
            <span className={cn(isElderly ? "text-base" : "text-sm")}>{station.address}</span>
          </div>
          <div className="space-y-1">
            {station.phone.map((p, i) => (
              <div key={i} className="flex items-center gap-2 text-muted-foreground">
                <Phone className="w-4 h-4 shrink-0 text-primary/70" />
                <a href={`tel:${p.replace(/[^0-9]/g, '')}`} className={cn("hover:text-primary transition-colors", isElderly ? "text-base" : "text-sm")}>{p}</a>
              </div>
            ))}
          </div>
          <button onClick={() => setExpanded(!expanded)} className="flex items-center gap-1.5 text-primary hover:text-primary/80 transition-colors w-fit">
            <Bus className="w-4 h-4" />
            <span className={cn("font-medium", isElderly ? "text-base" : "text-sm")}>{expanded ? '收起路線' : '查看營運路線'}</span>
            {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
          {expanded && (
            <div className="space-y-1.5 border-t pt-3">
              {station.routes.map((r, i) => (
                <div key={i} className="flex items-start gap-2">
                  <Link to={'/route-info/'+r.id}><Badge className="text-xs shrink-0 mt-0.5 bg-primary/10 text-primary hover:bg-primary/20 border-0">{r.number}</Badge></Link>
                  <span className={cn("text-muted-foreground leading-snug", isElderly ? "text-sm" : "text-xs")}>{r.desc}</span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </motion.div>
  );
}

export default function StationInfo() {
  const { isElderly } = useElderlyMode();
  const {data: stations = [], isLoading, error} = useStations();

  return (
    <div className="max-w-5xl mx-auto px-4 py-8 space-y-8">
      <Link to="/info-center" className="inline-flex items-center gap-1.5 text-muted-foreground hover:text-primary transition-colors">
        <ArrowLeft className="w-4 h-4" />
        <span className={cn(isElderly ? "text-base" : "text-sm")}>返回資訊專區</span>
      </Link>

      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="text-center">
        <div className="inline-flex items-center gap-2 bg-primary/10 text-primary rounded-full px-4 py-1.5 mb-3">
          <MapPin className="w-4 h-4" />
          <span className={cn("font-medium", isElderly ? "text-base" : "text-sm")}>港都汽車客運</span>
        </div>
        <h1 className={cn("font-extrabold text-foreground", isElderly ? "text-3xl" : "text-2xl")}>
          站場資訊
        </h1>
        <p className={cn("text-muted-foreground mt-1", isElderly ? "text-base" : "text-sm")}>
          點擊各站場卡片可展開查看詳細路線資訊
        </p>
      </motion.div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {isLoading && <p className="text-sm text-muted-foreground">站場載入中…</p>}
        {error && <p className="text-sm text-red-600">站場資料暫時無法載入。</p>}
        {!isLoading && !error && !stations.length && <p className="text-sm text-muted-foreground">目前沒有啟用的站場。</p>}
        {stations.map((station, i) => (
          <StationCard key={station.id} station={station} delay={0.05 + i * 0.05} isElderly={isElderly} />
        ))}
      </div>

      <div className="text-center pb-4">
        <p className={cn("text-muted-foreground", isElderly ? "text-base" : "text-sm")}>
          總公司：811 高雄市楠梓區外環西路111號 ｜ 服務專線：(07)366-1986
        </p>
        <a href="http://www.gdbus.com.tw/about/station.htm" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-primary hover:underline mt-1">
          <ExternalLink className="w-3.5 h-3.5" />
          <span className={cn(isElderly ? "text-base" : "text-sm")}>查看官方網站</span>
        </a>
      </div>
    </div>
  );
}