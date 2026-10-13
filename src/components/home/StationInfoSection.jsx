import React, { useState } from 'react';
import { MapPin, Phone, Bus, Building2, ArrowRight, ChevronDown } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card.jsx';
import { Badge } from '@/components/ui/badge.jsx';
import { Button } from '@/components/ui/button.jsx';
import { useElderlyMode } from '@/lib/ElderlyModeContext.jsx';
import { cn } from '@/lib/utils.js';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useStations } from '@/lib/useStations.js';
import { getRouteTimetableUrl } from '@/lib/routeTimetableLinks.js';

function StationRoutesCollapse({ station, isOpen, onToggle, isElderly }) {
  const hasRoutes = station.routes && station.routes.length > 0;

  return (
    <div className="border-t pt-3 mt-auto">
      <button
        type="button"
        onClick={onToggle}
        disabled={!hasRoutes}
        className={cn(
          'w-full flex items-center justify-between gap-2 rounded-lg px-3 py-2 transition-colors',
          hasRoutes ? 'hover:bg-primary/5 text-primary' : 'text-muted-foreground cursor-default'
        )}
      >
        <span className="flex items-center gap-1.5 font-medium">
          <Bus className={cn(isElderly ? 'w-5 h-5' : 'w-4 h-4')} />
          <span className={isElderly ? 'text-base' : 'text-sm'}>
            {isOpen ? '收合營運路線' : '查看營運路線'}
          </span>
        </span>
        {hasRoutes && (
          <ChevronDown
            className={cn(
              'transition-transform duration-300',
              isElderly ? 'w-5 h-5' : 'w-4 h-4',
              isOpen && 'rotate-180'
            )}
          />
        )}
      </button>

      <AnimatePresence initial={false}>
        {isOpen && (
          <motion.div
            key="routes"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3, ease: 'easeInOut' }}
            className="overflow-hidden"
          >
            <div className="pt-2 pb-1 space-y-1.5">
              <div className={cn('font-medium text-foreground mb-2', isElderly ? 'text-base' : 'text-sm')}>
                營運路線
              </div>
              {hasRoutes ? (
                station.routes.map((r, i) => {
                  const url = r.has_data ? '/route-info/'+r.id : getRouteTimetableUrl(r.number) || '/route-info/'+r.id;
                  return (
                    <div key={i} className="flex items-start gap-2">
                      {url ? (
                        <a
                          href={url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs font-bold shrink-0 mt-0.5 bg-slate-100 text-blue-800 hover:bg-blue-100 border-0 rounded-full px-3 py-1 inline-flex items-center hover:text-blue-900 hover:underline cursor-pointer transition-colors"
                        >
                          {r.number}
                        </a>
                      ) : (
                        <Badge className="text-xs shrink-0 mt-0.5 bg-primary/10 text-primary hover:bg-primary/10 border-0">
                          {r.number}
                        </Badge>
                      )}
                      <span className={cn('text-muted-foreground leading-snug', isElderly ? 'text-sm' : 'text-xs')}>
                        {r.desc}
                      </span>
                    </div>
                  );
                })
              ) : (
                <p className={cn('text-muted-foreground italic', isElderly ? 'text-sm' : 'text-xs')}>
                  目前尚無營運路線資料
                </p>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function StationCard({ station, delay, isElderly }) {
  const [isOpen, setIsOpen] = useState(false);
  const routeCount = station.routes ? station.routes.length : 0;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, duration: 0.4 }}
      className="h-full"
    >
      <Card className="border border-border/60 shadow-sm hover:shadow-md transition-shadow h-full flex flex-col">
        <div className={cn('h-1.5 rounded-t-xl bg-gradient-to-r', station.colorBar)} />
        <CardHeader className="pb-3">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                <Building2 className="w-5 h-5 text-primary" />
              </div>
              <CardTitle className={isElderly ? 'text-xl' : 'text-lg'}>{station.name}</CardTitle>
            </div>
            <Badge variant="secondary" className="shrink-0 text-xs">{routeCount} 路線</Badge>
          </div>
        </CardHeader>
        <CardContent className="flex flex-col flex-1 gap-3">
          <div className="flex items-start gap-2 text-muted-foreground">
            <MapPin className="w-4 h-4 shrink-0 mt-0.5 text-primary/70" />
            <span className={cn('leading-relaxed break-all', isElderly ? 'text-base' : 'text-sm')}>
              {station.address}
            </span>
          </div>
          <div className="space-y-1">
            {station.phone.map((p, i) => (
              <div key={i} className="flex items-center gap-2 text-muted-foreground">
                <Phone className="w-4 h-4 shrink-0 text-primary/70" />
                <a
                  href={`tel:${p.replace(/[^0-9]/g, '')}`}
                  className={cn('hover:text-primary transition-colors', isElderly ? 'text-base' : 'text-sm')}
                >
                  {p}
                </a>
              </div>
            ))}
          </div>
          <StationRoutesCollapse
            station={station}
            isOpen={isOpen}
            onToggle={() => setIsOpen((v) => !v)}
            isElderly={isElderly}
          />
        </CardContent>
      </Card>
    </motion.div>
  );
}

export default function StationInfoSection() {
  const { isElderly } = useElderlyMode();
  const {data: stations = [], isLoading, error} = useStations();

  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.36 }}>
      <div className="flex items-center justify-between mb-4 gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
            <MapPin className="w-5 h-5 text-primary" />
          </div>
          <div>
            <h2 className={cn('font-bold text-foreground', isElderly ? 'text-2xl' : 'text-xl')}>站場資訊</h2>
            <p className={cn('text-muted-foreground', isElderly ? 'text-base' : 'text-sm')}>
              各站場地址、電話與營運路線一覽
            </p>
          </div>
        </div>
        <Link to="/station-info" className="shrink-0">
          <Button variant="outline" size="sm" className="gap-1.5">
            完整資訊 <ArrowRight className="w-4 h-4" />
          </Button>
        </Link>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {isLoading && <p className="text-sm text-muted-foreground">站場載入中…</p>}
        {error && <p className="text-sm text-red-600">站場資料暫時無法載入。</p>}
        {!isLoading && !error && !stations.length && <p className="text-sm text-muted-foreground">目前沒有啟用的站場。</p>}
        {stations.map((station, i) => (
          <StationCard key={station.id} station={station} delay={0.38 + i * 0.05} isElderly={isElderly} />
        ))}
      </div>
    </motion.div>
  );
}