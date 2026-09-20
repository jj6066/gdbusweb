import React, { useState, useEffect } from 'react';
import { Search, Bus, ArrowLeft, ExternalLink, MapPin, Loader2, Navigation, Clock, Tag } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Input } from '@/components/ui/input.jsx';
import { Link as RouterLink } from 'react-router-dom';
import { Button } from '@/components/ui/button.jsx';
import { Badge } from '@/components/ui/badge.jsx';
import { Card, CardContent } from '@/components/ui/card.jsx';
import { useElderlyMode } from '@/lib/ElderlyModeContext.jsx';
import { cn } from '@/lib/utils.js';
import { motion } from 'framer-motion';
import { base44 } from '@/api/base44Client.js';
import { gdbusRouteOptions, findRouteOption } from '@/lib/gdbusRouteOptions.js';
import SearchableSelect from '@/components/forms/SearchableSelect.jsx';

// ── 功能入口卡片（站牌查詢／時刻表查看／票價查詢）────────────
function BusInfoEntryCards({ isElderly }) {
  const cards = [
    {
      icon: MapPin,
      title: '站牌查詢',
      desc: '查詢港都客運路線站牌與站序資訊。',
      color: 'text-primary',
      bg: 'bg-primary/10',
      border: 'border-primary/20',
      isCurrent: true,
    },
    {
      icon: Clock,
      title: '時刻表查看',
      desc: '查看港都客運官方停班停課時期時刻表。',
      color: 'text-orange-600',
      bg: 'bg-orange-50',
      border: 'border-orange-200',
      href: 'http://www.gdbus.com.tw/route/websta/typhoon_timetable.htm',
      external: true,
    },
    {
      icon: Tag,
      title: '路線查詢',
      desc: '前往 iBus+ 官方平台查詢乘車資訊與票價。',
      color: 'text-primary',
      bg: 'bg-primary/10',
      border: 'border-primary/20',
      href: 'https://ibusplus.tbkc.gov.tw/',
      external: true,
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
      {cards.map((c) => {
        const Icon = c.icon;
        const inner = (
          <div className={cn(
            "flex items-start gap-3 rounded-xl border bg-card p-4 h-full transition-all",
            c.border,
            c.external && "hover:shadow-md hover:border-primary/40"
          )}>
            <div className={cn("w-10 h-10 rounded-lg flex items-center justify-center shrink-0", c.bg)}>
              <Icon className={cn("w-5 h-5", c.color)} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <p className={cn("font-bold text-foreground", isElderly ? "text-base" : "text-sm")}>{c.title}</p>
                {c.external && <ExternalLink className="w-3.5 h-3.5 text-muted-foreground" />}
              </div>
              <p className={cn("text-muted-foreground leading-relaxed mt-0.5", isElderly ? "text-sm" : "text-xs")}>{c.desc}</p>
            </div>
          </div>
        );
        if (c.external) {
          return (
            <a key={c.title} href={c.href} target="_blank" rel="noopener noreferrer" className="block h-full">
              {inner}
            </a>
          );
        }
        if (c.internal) {
          return (
            <RouterLink key={c.title} to={c.to} className="block h-full">
              {inner}
            </RouterLink>
          );
        }
        return <div key={c.title} className="h-full">{inner}</div>;
      })}
    </div>
  );
}

// ── Data hooks ─────────────────────────────────────────────────
function useGDBusRouteList() {
  const [routes, setRoutes] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setRoutes(gdbusRouteOptions);
    setLoading(false);
  }, []);

  return { routes, loading };
}

async function fetchRouteStops(routeDisplayName) {
  const option = findRouteOption(routeDisplayName);
  const isVariant = !!option?.route_variant;
  const routeCode = option?.route_code || routeDisplayName;

  let records = [];
  try {
    records = await base44.entities.BusStop.filter({ route_name: routeDisplayName });
  } catch { records = []; }

  // 主線回退（支線不回退，避免主線站牌套到支線）
  if (records.length === 0 && !isVariant) {
    try {
      records = await base44.entities.BusStop.filter({ route_original: routeCode, company: '港都客運' });
    } catch { records = []; }
  }
  if (records.length === 0 && !isVariant && routeCode !== routeDisplayName) {
    try {
      records = await base44.entities.BusStop.filter({ route_name: routeCode });
    } catch { records = []; }
  }

  const dirMap = {};
  records.forEach(r => {
    const key = r.direction_type || 'unknown';
    if (!dirMap[key]) {
      dirMap[key] = { directionType: key, directionName: r.direction_name || '', directionLabel: r.direction_label || '', stops: [] };
    }
    dirMap[key].stops.push({ stop_order: r.stop_order ?? null, stop_name: r.stop_name, is_partial_service: !!r.is_partial_service, partial_service_note: r.partial_service_note || '' });
  });
  return Object.values(dirMap).map(dir => {
    const sorted = [...dir.stops].sort((a, b) => {
      if (a.stop_order !== null && b.stop_order !== null) return a.stop_order - b.stop_order;
      return 0;
    });
    const hasOrder = sorted.some(s => s.stop_order !== null);
    let displayName = '';
    if (dir.directionName?.trim()) {
      const n = dir.directionName.trim();
      displayName = n.startsWith('往') ? n : `往 ${n}`;
    } else if (dir.directionLabel) {
      const parts = dir.directionLabel.split('｜');
      const after = parts[parts.length - 1]?.trim();
      displayName = after?.startsWith('往') ? after : dir.directionLabel;
    } else {
      displayName = dir.directionType === '去程' ? '去程' : dir.directionType === '返程' ? '返程' : dir.directionType;
    }
    return { directionType: dir.directionType, displayName, stops: sorted, hasOrder };
  });
}

// ── Stop list card ─────────────────────────────────────────────
function StopListCard({ direction, isElderly, textSm }) {
  if (!direction) return null;
  return (
    <Card className="rounded-2xl overflow-hidden">
      <CardContent className="p-5">
        <div className="flex items-center gap-3 mb-4">
          <Badge className="rounded-full bg-primary/10 text-primary border-primary/20 font-semibold shrink-0">
            {direction.displayName}
          </Badge>
          <span className={cn("text-muted-foreground", textSm)}>{direction.stops.length} 站</span>
        </div>
        {!direction.hasOrder && (
          <p className={cn("text-amber-600 bg-amber-50 border border-amber-100 rounded-lg px-3 py-2 mb-3", textSm)}>
            此路線站序資料待確認，依資料原始順序顯示。
          </p>
        )}
        <div className="space-y-0">
          {direction.stops.map((stop, idx) => {
            return (
              <div key={idx} className="flex items-center gap-3 py-2 border-b border-border/50 last:border-0 rounded-lg px-2 -mx-2">
                <span className={cn("font-mono font-semibold text-primary/70 w-8 shrink-0 text-right", textSm)}>
                  {stop.stop_order !== null ? String(stop.stop_order).padStart(2, '0') : String(idx + 1).padStart(2, '0')}
                </span>
                <div className="w-2 h-2 rounded-full bg-primary/40 shrink-0" />
                <span className={cn("text-foreground", isElderly ? "text-base" : "text-sm")}>{stop.stop_name}</span>
                {stop.is_partial_service && (
                  <span className={cn("ml-auto inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 font-bold text-amber-700 border border-amber-200", isElderly ? "text-xs" : "text-[10px]")}>
                    部分班次
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}

// ── Main Page ──────────────────────────────────────────────────
export default function BusSearch() {
  const { isElderly } = useElderlyMode();
  const { routes, loading: loadingRoutes } = useGDBusRouteList();

  const [query, setQuery] = useState('');
  const [selectedRoute, setSelectedRoute] = useState(null);
  const [directions, setDirections] = useState([]);
  const [loadingStops, setLoadingStops] = useState(false);
  const [selectedDirection, setSelectedDirection] = useState(null);

  const [stopSearchMode, setStopSearchMode] = useState(false);
  const [stopSearchResults, setStopSearchResults] = useState(null);
  const [searchingStops, setSearchingStops] = useState(false);

  const handleSelectRoute = async (routeOptionId) => {
    const route = routes.find(r => r.route_option_id === routeOptionId);
    if (!route) return;
    setSelectedRoute(route);
    setDirections([]);
    setSelectedDirection(null);
    setStopSearchMode(false);
    setStopSearchResults(null);
    setLoadingStops(true);
    const dirs = await fetchRouteStops(route.route_display_name);
    setDirections(dirs);
    if (dirs.length === 1) setSelectedDirection(dirs[0].directionType);
    setLoadingStops(false);
  };

  const handleSelectDirection = (dirType) => {
    setSelectedDirection(dirType);
  };

  const handleStopSearch = async () => {
    const q = query.trim();
    if (!q) return;
    setSearchingStops(true);
    setStopSearchMode(true);
    setSelectedRoute(null);
    setDirections([]);
    setSelectedDirection(null);
    const records = await base44.entities.BusStop.filter({ company: '港都客運' });
    const matched = records.filter(r =>
      r.stop_name?.includes(q) || r.stop_key?.includes(q) || r.route_name?.includes(q)
    );
    const stopRouteMap = {};
    matched.forEach(r => {
      if (!stopRouteMap[r.stop_name]) stopRouteMap[r.stop_name] = new Set();
      stopRouteMap[r.stop_name].add(r.route_name);
    });
    const routeMatched = records.filter(r => r.route_name?.includes(q) || (r.route_original || '').includes(q));
    const routeSet = new Set(routeMatched.map(r => r.route_name));
    setStopSearchResults({
      stops: Object.entries(stopRouteMap).map(([stop, rs]) => ({ stop_name: stop, routes: [...rs] })),
      routes: [...routeSet],
    });
    setSearchingStops(false);
  };

  // 將 BusStop route_name 對應到 gdbusRouteOptions
  const resolveToRouteOption = (rn) => {
    const opt = gdbusRouteOptions.find(o => o.route_display_name === rn || o.route_code === rn);
    return opt || { route_display_name: rn, route_code: rn, route_option_id: `bus_${rn}` };
  };

  const handleKeyDown = (e) => { if (e.key === 'Enter') handleStopSearch(); };

  const textSm = isElderly ? 'text-sm' : 'text-xs';

  const selectedDir = directions.find(d => d.directionType === selectedDirection);

  return (
    <div className="max-w-5xl mx-auto px-4 py-8 md:py-12">
      <Link to="/" className="inline-flex items-center gap-1.5 text-muted-foreground hover:text-foreground mb-6 text-sm">
        <ArrowLeft className="w-4 h-4" /> 返回首頁
      </Link>

      {/* Title */}
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="mb-3">
        <h1 className={cn("font-extrabold text-foreground mb-1", isElderly ? "text-3xl" : "text-2xl")}>
          站牌資訊
        </h1>
        <p className={cn("text-muted-foreground", isElderly ? "text-lg" : "text-base")}>
          查詢港都客運路線站牌、站序資訊，並可前往查看時刻表與票價資訊。
        </p>
      </motion.div>

      {/* 功能入口卡片 */}
      <div className="mb-4">
        <BusInfoEntryCards isElderly={isElderly} />
      </div>

      {/* Search bar */}
      <div className="flex gap-2 mb-6">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
          <Input
            placeholder="搜尋路線號碼、站牌名稱或關鍵字..."
            value={query}
            onChange={e => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            className={cn("pl-11 rounded-xl", isElderly ? "h-14 text-lg" : "h-12")}
          />
        </div>
        <Button onClick={handleStopSearch} disabled={searchingStops} className={cn("rounded-xl gap-2 shrink-0", isElderly ? "h-14 px-6 text-lg" : "h-12 px-5")}>
          {searchingStops ? <Loader2 className="w-5 h-5 animate-spin" /> : <Search className="w-5 h-5" />}
          搜尋
        </Button>
      </div>

      {/* Stop search results */}
      {stopSearchMode && stopSearchResults ? (
        <div>
          {stopSearchResults.stops.length === 0 && stopSearchResults.routes.length === 0 ? (
            <div className="text-center py-16 text-muted-foreground">
              <Search className="w-12 h-12 mx-auto mb-3 opacity-20" />
              <p className={isElderly ? "text-lg" : "text-base"}>查無符合的站牌或路線，請試試其他關鍵字。</p>
            </div>
          ) : (
            <div className="space-y-5">
              {stopSearchResults.stops.length > 0 && (
                <div>
                  <p className={cn("font-semibold text-foreground mb-3", isElderly ? "text-lg" : "text-base")}>站牌搜尋結果</p>
                  <div className="space-y-3">
                    {stopSearchResults.stops.map(s => (
                      <Card key={s.stop_name} className="rounded-2xl">
                        <CardContent className="p-4">
                          <div className="flex items-start gap-3">
                            <MapPin className="w-4 h-4 text-primary mt-0.5 shrink-0" />
                            <div className="min-w-0">
                              <p className={cn("font-semibold text-foreground", isElderly ? "text-lg" : "text-base")}>{s.stop_name}</p>
                              <p className={cn("text-muted-foreground mt-1", textSm)}>港都客運</p>
                              <div className="flex flex-wrap gap-1.5 mt-2">
                                {s.routes.map(rn => {
                                  const opt = resolveToRouteOption(rn);
                                  return (
                                    <button
                                      key={rn}
                                      onClick={() => handleSelectRoute(opt.route_option_id)}
                                      className={cn("rounded-full bg-primary/10 text-primary border border-primary/20 hover:bg-primary/20 transition-colors font-medium px-2.5 py-0.5", textSm)}
                                    >
                                      {opt.route_display_name}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                </div>
              )}
              {stopSearchResults.routes.length > 0 && (
                <div>
                  <p className={cn("font-semibold text-foreground mb-3", isElderly ? "text-lg" : "text-base")}>符合路線</p>
                  <div className="flex flex-wrap gap-2">
                    {stopSearchResults.routes.map(rn => {
                      const opt = resolveToRouteOption(rn);
                      return (
                        <button
                          key={rn}
                          onClick={() => handleSelectRoute(opt.route_option_id)}
                          className={cn("inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-white hover:bg-primary/10 text-primary font-medium transition-colors px-3 py-1.5", isElderly ? "text-base" : "text-sm")}
                        >
                          <Bus className="w-3.5 h-3.5" />
                          {opt.route_display_name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      ) : (
        <>
          {/* Cascading dropdowns */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-6">
            <div className="space-y-1.5">
              <label className={cn("font-semibold text-foreground", textSm)}>選擇路線</label>
              <SearchableSelect
                value={selectedRoute?.route_option_id || ''}
                onValueChange={handleSelectRoute}
                options={routes.map(r => ({ value: r.route_option_id, label: r.route_display_name }))}
                placeholder="請選擇或搜尋路線"
                searchPlaceholder="輸入路線號碼或關鍵字..."
                emptyText="查無路線"
                disabled={loadingRoutes}
                isElderly={isElderly}
              />
            </div>
            <div className="space-y-1.5">
              <label className={cn("font-semibold text-foreground", textSm)}>選擇行駛方向</label>
              <SearchableSelect
                value={selectedDirection || ''}
                onValueChange={handleSelectDirection}
                options={directions.map(d => ({ value: d.directionType, label: d.displayName }))}
                placeholder={selectedRoute ? "請選擇行駛方向" : "請先選擇路線"}
                searchPlaceholder="搜尋方向..."
                emptyText="查無方向"
                disabled={!selectedRoute || loadingStops}
                isElderly={isElderly}
              />
            </div>
          </div>

          {/* Result area */}
          {loadingStops ? (
            <div className="flex items-center gap-2 text-muted-foreground py-8">
              <Loader2 className="w-5 h-5 animate-spin" />
              <span className={isElderly ? "text-base" : "text-sm"}>載入站牌資料中...</span>
            </div>
          ) : !selectedRoute ? (
            <div className="text-center py-16 text-muted-foreground">
              <Bus className="w-12 h-12 mx-auto mb-3 opacity-20" />
              <p className={isElderly ? "text-lg" : "text-base"}>請先選擇路線，或使用搜尋功能查詢站牌。</p>
            </div>
          ) : directions.length === 0 ? (
            <p className={cn("text-muted-foreground py-8 text-center", isElderly ? "text-base" : "text-sm")}>此路線版本站牌資料待補。</p>
          ) : !selectedDirection ? (
            <div className="text-center py-16 text-muted-foreground">
              <Navigation className="w-12 h-12 mx-auto mb-3 opacity-20" />
              <p className={isElderly ? "text-lg" : "text-base"}>請選擇行駛方向。</p>
            </div>
          ) : (
            <StopListCard
              direction={selectedDir}
              isElderly={isElderly}
              textSm={textSm}
            />
          )}
        </>
      )}
    </div>
  );
}