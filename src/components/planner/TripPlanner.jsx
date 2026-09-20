import React, { useState, useRef, useEffect } from 'react';
import {
  MapPin, Navigation, Bus, Clock, ArrowRightLeft,
  ExternalLink, Footprints, AlertCircle, ChevronRight,
  LocateFixed, Search, Loader2
} from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { motion, AnimatePresence } from 'framer-motion';
import { base44 } from '@/api/base44Client';

// ── Google Maps 備援連結 ─────────────────────────────────────
function buildGMapsURL(origin, destination) {
  return `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(origin)}&destination=${encodeURIComponent(destination)}&travelmode=transit`;
}

// ── 地點輸入框（含 Autocomplete 建議）───────────────────────
function PlaceInput({ value, onChange, placeholder, icon, hasApiKey }) {
  const [suggestions, setSuggestions] = useState([]);
  const [showSug, setShowSug] = useState(false);
  const [loading, setLoading] = useState(false);
  const timerRef = useRef(null);
  const wrapRef = useRef(null);

  // Close on outside click
  useEffect(() => {
    const handler = (e) => { if (wrapRef.current && !wrapRef.current.contains(e.target)) setShowSug(false); };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const handleChange = (v) => {
    onChange(v);
    if (!hasApiKey || v.trim().length < 2) { setSuggestions([]); return; }
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await base44.functions.invoke('transitPlanner', { action: 'autocomplete', query: v });
        setSuggestions(res.data?.predictions || []);
        setShowSug(true);
      } catch { setSuggestions([]); }
      setLoading(false);
    }, 350);
  };

  const handleSelect = (desc) => {
    onChange(desc);
    setSuggestions([]);
    setShowSug(false);
  };

  return (
    <div ref={wrapRef} className="relative flex-1">
      <div className="relative">
        <div className="absolute left-3 top-1/2 -translate-y-1/2 shrink-0">{icon}</div>
        <Input
          value={value}
          onChange={e => handleChange(e.target.value)}
          onFocus={() => suggestions.length > 0 && setShowSug(true)}
          placeholder={placeholder}
          className="pl-9 pr-3 rounded-xl h-11"
        />
        {loading && <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 animate-spin text-muted-foreground" />}
      </div>
      <AnimatePresence>
        {showSug && suggestions.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="absolute z-50 mt-1 w-full bg-white border rounded-2xl shadow-xl max-h-56 overflow-y-auto"
          >
            {suggestions.map((s, i) => (
              <button
                key={i}
                onMouseDown={() => handleSelect(s.description)}
                className="w-full text-left px-4 py-2.5 hover:bg-muted flex items-center gap-2 text-sm first:rounded-t-2xl last:rounded-b-2xl"
              >
                <MapPin className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                {s.description}
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ── 路線方案卡片 ─────────────────────────────────────────────
function RouteCard({ route, idx, allBusStops }) {
  const [expanded, setExpanded] = useState(idx === 0);

  // Try to match line name to internal data
  const getInternalData = (lineName) => {
    if (!lineName || !allBusStops.length) return null;
    const match = allBusStops.find(s => s.route_name?.includes(lineName) || lineName?.includes(s.route_original));
    return match ? { company: match.company, route_name: match.route_name } : null;
  };

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: idx * 0.08 }}>
      <Card className="rounded-2xl border hover:shadow-md transition-shadow">
        <CardContent className="p-0">
          {/* Header */}
          <button
            onClick={() => setExpanded(v => !v)}
            className="w-full flex items-center justify-between px-4 py-3 text-left"
          >
            <div className="flex items-center gap-3">
              <div className="flex flex-col items-center justify-center w-10 h-10 rounded-xl bg-primary/10 shrink-0">
                <Bus className="w-4 h-4 text-primary" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-bold text-foreground text-sm">方案 {route.idx}</span>
                  <Badge variant="outline" className="text-xs">{route.duration}</Badge>
                  {route.transfers > 0 && <Badge variant="secondary" className="text-xs">轉乘 {route.transfers} 次</Badge>}
                </div>
                {/* Inline segment summary */}
                <div className="flex items-center gap-1 mt-0.5 flex-wrap">
                  {route.segments.map((seg, si) => (
                    <React.Fragment key={si}>
                      {si > 0 && <ChevronRight className="w-3 h-3 text-muted-foreground shrink-0" />}
                      {seg.type === 'walk'
                        ? <span className="text-xs text-muted-foreground">步行 {seg.duration}</span>
                        : <span className="text-xs font-semibold text-primary">{seg.line || seg.vehicle}</span>
                      }
                    </React.Fragment>
                  ))}
                </div>
              </div>
            </div>
            <div className="text-right shrink-0 ml-2">
              {route.departure_time && <p className="text-xs text-muted-foreground">{route.departure_time} → {route.arrival_time}</p>}
              <p className="text-xs text-muted-foreground mt-0.5">{expanded ? '▲' : '▼'}</p>
            </div>
          </button>

          {/* Expanded steps */}
          <AnimatePresence initial={false}>
            {expanded && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                className="overflow-hidden"
              >
                <div className="px-4 pb-4 space-y-2 border-t pt-3">
                  {route.segments.map((seg, si) => {
                    const internal = seg.type === 'transit' ? getInternalData(seg.line) : null;
                    return (
                      <div key={si} className="flex items-start gap-3">
                        <div className={cn(
                          "w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5",
                          seg.type === 'walk' ? "bg-slate-100" : "bg-primary/10"
                        )}>
                          {seg.type === 'walk'
                            ? <Footprints className="w-3.5 h-3.5 text-slate-500" />
                            : <Bus className="w-3.5 h-3.5 text-primary" />
                          }
                        </div>
                        <div className="flex-1 min-w-0">
                          {seg.type === 'walk' ? (
                            <p className="text-sm text-muted-foreground">{seg.instruction} · {seg.duration} ({seg.distance})</p>
                          ) : (
                            <div>
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-semibold text-sm text-foreground">{seg.line}</span>
                                {seg.headsign && <span className="text-xs text-muted-foreground">往 {seg.headsign}</span>}
                                <Badge variant="outline" className="text-xs">{seg.num_stops} 站 · {seg.duration}</Badge>
                              </div>
                              <div className="flex items-center gap-1 text-xs text-muted-foreground mt-0.5">
                                <span className="font-medium text-foreground">{seg.departure_stop}</span>
                                <ChevronRight className="w-3 h-3" />
                                <span className="font-medium text-foreground">{seg.arrival_stop}</span>
                              </div>
                              {internal && (
                                <p className="text-xs text-emerald-600 mt-0.5">✓ {internal.company} · {internal.route_name}</p>
                              )}
                              {!internal && seg.agency && (
                                <p className="text-xs text-muted-foreground mt-0.5">{seg.agency}</p>
                              )}
                            </div>
                          )}
                        </div>
                        {seg.type === 'transit' && seg.departure_time && (
                          <div className="text-right shrink-0">
                            <p className="text-xs text-muted-foreground">{seg.departure_time}</p>
                          </div>
                        )}
                      </div>
                    );
                  })}
                  {/* Data source notice */}
                  <p className="text-xs text-muted-foreground/70 pt-1 border-t">
                    📍 此規劃結果參考 Google Maps，大眾運輸資訊仍請以即時公告與官方資料為準。
                  </p>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </CardContent>
      </Card>
    </motion.div>
  );
}

// ── Main TripPlanner Component ───────────────────────────────
export default function TripPlanner({ isElderly }) {
  const [origin, setOrigin] = useState('');
  const [destination, setDestination] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null); // { routes, hasApiKey, noResults, error, originGeo, destGeo }
  const [hasApiKey, setHasApiKey] = useState(true); // optimistic
  const [allBusStops, setAllBusStops] = useState([]);

  // Load a sample of bus stops for internal matching
  useEffect(() => {
    base44.entities.BusStop.list('-created_date', 3700).then(records => {
      const seen = new Set();
      const unique = [];
      records.forEach(r => {
        if (!seen.has(r.route_name)) { seen.add(r.route_name); unique.push(r); }
      });
      setAllBusStops(unique);
    }).catch(() => {});
  }, []);

  const swap = () => {
    setOrigin(destination);
    setDestination(origin);
    setResult(null);
  };

  const useCurrentLocation = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(pos => {
      setOrigin(`${pos.coords.latitude},${pos.coords.longitude}`);
    });
  };

  const handlePlan = async () => {
    if (!origin.trim() || !destination.trim()) return;
    setLoading(true);
    setResult(null);
    try {
      const res = await base44.functions.invoke('transitPlanner', {
        action: 'plan',
        origin: origin.trim(),
        destination: destination.trim(),
      });
      const data = res.data;
      if (data.hasApiKey === false) setHasApiKey(false);
      setResult(data);
    } catch (err) {
      setResult({ error: err.message || '查詢失敗，請稍後再試。' });
    }
    setLoading(false);
  };

  const gmapsURL = buildGMapsURL(origin, destination);

  return (
    <div className="space-y-4">
      {/* Input Card */}
      <Card className="rounded-2xl shadow-sm">
        <CardContent className="p-4 space-y-3">
          {/* Origin */}
          <div className="flex items-center gap-2">
            <PlaceInput
              value={origin}
              onChange={setOrigin}
              placeholder="起點：地名、地址、捷運站…"
              icon={<Navigation className="w-4 h-4 text-primary" />}
              hasApiKey={hasApiKey}
            />
            <button
              onClick={useCurrentLocation}
              title="使用目前位置"
              className="w-9 h-9 rounded-xl border bg-white hover:bg-muted flex items-center justify-center shrink-0 transition-colors"
            >
              <LocateFixed className="w-4 h-4 text-muted-foreground" />
            </button>
          </div>

          {/* Swap */}
          <div className="flex justify-start pl-0">
            <button
              onClick={swap}
              className="w-8 h-8 rounded-full border bg-white hover:bg-muted flex items-center justify-center shadow-sm transition-colors"
            >
              <ArrowRightLeft className="w-4 h-4 text-muted-foreground" />
            </button>
          </div>

          {/* Destination */}
          <PlaceInput
            value={destination}
            onChange={setDestination}
            placeholder="終點：地名、地址、景點…"
            icon={<MapPin className="w-4 h-4 text-emerald-600" />}
            hasApiKey={hasApiKey}
          />

          <Button
            onClick={handlePlan}
            disabled={loading || !origin.trim() || !destination.trim()}
            className={cn("w-full rounded-xl", isElderly ? "h-14 text-lg" : "h-11")}
          >
            {loading ? <><Loader2 className="w-4 h-4 animate-spin mr-2" />查詢中…</> : '搜尋大眾運輸路線'}
          </Button>
        </CardContent>
      </Card>

      {/* Results */}
      <AnimatePresence>
        {result && (
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-3">

            {/* Error */}
            {result.error && (
              <Card className="rounded-2xl border-orange-200 bg-orange-50">
                <CardContent className="p-4">
                  <div className="flex items-start gap-3">
                    <AlertCircle className="w-5 h-5 text-orange-500 shrink-0 mt-0.5" />
                    <div className="flex-1">
                      <p className="text-sm text-orange-700 font-medium">{result.error}</p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2 mt-3">
                    <a href={gmapsURL} target="_blank" rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-primary text-primary-foreground text-xs font-medium hover:bg-primary/90 transition-colors">
                      <ExternalLink className="w-3.5 h-3.5" />使用 Google Maps 規劃
                    </a>
                    <button onClick={() => { setOrigin(''); setResult(null); }}
                      className="px-3 py-1.5 rounded-xl border text-xs font-medium hover:bg-muted transition-colors">
                      重新輸入起點
                    </button>
                    <button onClick={() => { setDestination(''); setResult(null); }}
                      className="px-3 py-1.5 rounded-xl border text-xs font-medium hover:bg-muted transition-colors">
                      重新輸入終點
                    </button>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* No API Key fallback */}
            {result.hasApiKey === false && (
              <Card className="rounded-2xl border-blue-200 bg-blue-50">
                <CardContent className="p-4">
                  <p className="text-sm text-blue-700 mb-3">目前系統正在連接 Google Maps 服務，請直接使用 Google Maps 規劃大眾運輸路線：</p>
                  <a href={gmapsURL} target="_blank" rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 transition-colors">
                    <ExternalLink className="w-4 h-4" />使用 Google Maps 規劃
                  </a>
                </CardContent>
              </Card>
            )}

            {/* No Results */}
            {result.noResults && !result.error && (
              <Card className="rounded-2xl border-slate-200">
                <CardContent className="p-5 text-center">
                  <Bus className="w-12 h-12 mx-auto mb-3 opacity-20" />
                  <p className="text-sm text-muted-foreground mb-4">
                    目前系統資料無法直接規劃出合適路線，您可以改用 Google Maps 大眾運輸規劃查看建議路線。
                  </p>
                  <div className="flex flex-wrap gap-2 justify-center">
                    <a href={gmapsURL} target="_blank" rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 transition-colors">
                      <ExternalLink className="w-4 h-4" />使用 Google Maps 規劃
                    </a>
                    <button onClick={() => setResult(null)}
                      className="px-4 py-2 rounded-xl border text-sm font-medium hover:bg-muted transition-colors">
                      重新查詢
                    </button>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Route Cards */}
            {result.routes?.length > 0 && (
              <>
                <div className="flex items-center justify-between">
                  <p className={cn("font-semibold text-foreground", isElderly ? "text-lg" : "text-sm")}>
                    {origin} → {destination}
                  </p>
                  <a href={gmapsURL} target="_blank" rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs text-primary hover:underline">
                    <ExternalLink className="w-3 h-3" />Google Maps
                  </a>
                </div>
                {result.routes.map((r, i) => (
                  <RouteCard key={i} route={r} idx={i} allBusStops={allBusStops} />
                ))}
              </>
            )}

          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}