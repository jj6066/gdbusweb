import React, { useState, useEffect, useRef } from 'react';
import { Bus, ArrowLeft, ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/button.jsx';
import { Badge } from '@/components/ui/badge.jsx';
import { useElderlyMode } from '@/lib/ElderlyModeContext.jsx';
import { cn } from '@/lib/utils.js';
import { motion, AnimatePresence } from 'framer-motion';
import { base44 } from '@/api/base44Client.js';
import { Link } from 'react-router-dom';

// Fixed demo routes with real-ish route numbers from our data
const DEMO_PATHS = [
  { route: '6', label: '6（港都客運）', color: '#2563eb', stops: [{x:80,y:240},{x:200,y:160},{x:340,y:190},{x:480,y:130}] },
  { route: '35', label: '35（港都客運）', color: '#f59e0b', stops: [{x:80,y:300},{x:220,y:360},{x:400,y:340},{x:580,y:300},{x:700,y:310}] },
  { route: '紅1', label: '紅1（港都客運）', color: '#ef4444', stops: [{x:120,y:400},{x:260,y:350},{x:420,y:280},{x:600,y:220},{x:720,y:180}] },
  { route: '88', label: '88（港都客運）', color: '#10b981', stops: [{x:700,y:400},{x:550,y:380},{x:400,y:420},{x:220,y:390},{x:100,y:350}] },
];

const MAP_W = 800, MAP_H = 480;

function lerp(a, b, t) { return a + (b - a) * t; }

function getPos(stops, progress) {
  const total = stops.length - 1;
  const seg = Math.min(Math.floor(progress * total), total - 1);
  const t = progress * total - seg;
  const a = stops[seg], b = stops[seg + 1];
  return { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) };
}

export default function VehicleTracker() {
  const { isElderly } = useElderlyMode();

  // Dropdown state
  const [allRoutes, setAllRoutes] = useState([]);
  const [loadingRoutes, setLoadingRoutes] = useState(true);
  const [dropOpen, setDropOpen] = useState(false);
  const [selectedRoute, setSelectedRoute] = useState(null);
  const dropRef = useRef(null);

  // Animation
  const [progresses, setProgresses] = useState(
    DEMO_PATHS.reduce((acc, p) => ({ ...acc, [p.route]: Math.random() }), {})
  );
  const animRef = useRef(null);
  const lastRef = useRef(null);

  useEffect(() => {
    base44.entities.BusStop.list('-created_date', 3700).then(records => {
      const seen = new Set();
      const routes = [];
      records.forEach(r => {
        if (!seen.has(r.route_name)) {
          seen.add(r.route_name);
          routes.push({ route_name: r.route_name, route_original: r.route_original });
        }
      });
      routes.sort((a, b) => {
        const na = parseInt(a.route_original) || 999;
        const nb = parseInt(b.route_original) || 999;
        return na - nb || a.route_name.localeCompare(b.route_name);
      });
      setAllRoutes(routes);
    }).finally(() => setLoadingRoutes(false));
  }, []);

  useEffect(() => {
    const speed = { '6': 0.04, '35': 0.03, '紅1': 0.05, '88': 0.035 };
    const animate = (ts) => {
      if (lastRef.current !== null) {
        const dt = (ts - lastRef.current) / 1000;
        setProgresses(prev => {
          const next = { ...prev };
          DEMO_PATHS.forEach(p => {
            next[p.route] = ((prev[p.route] ?? 0) + (speed[p.route] ?? 0.04) * dt) % 1;
          });
          return next;
        });
      }
      lastRef.current = ts;
      animRef.current = requestAnimationFrame(animate);
    };
    animRef.current = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(animRef.current);
  }, []);

  useEffect(() => {
    const handler = (e) => { if (dropRef.current && !dropRef.current.contains(e.target)) setDropOpen(false); };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const visiblePaths = selectedRoute
    ? DEMO_PATHS.filter(p => p.route === selectedRoute.route_original || p.label === selectedRoute.route_name)
    : [];

  const demoPath = selectedRoute
    ? (DEMO_PATHS.find(p => p.label === selectedRoute.route_name || p.route === selectedRoute.route_original) || DEMO_PATHS[0])
    : null;

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <Link to="/" className="inline-flex items-center gap-1.5 text-muted-foreground hover:text-foreground mb-6 text-sm">
        <ArrowLeft className="w-4 h-4" /> 返回首頁
      </Link>

      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}>
        <h1 className={cn("font-extrabold text-foreground mb-1", isElderly ? "text-3xl" : "text-2xl")}>車輛動態</h1>
        <p className={cn("text-muted-foreground mb-5", isElderly ? "text-lg" : "text-sm")}>
          請先選擇路線，查看即時車輛位置
        </p>
      </motion.div>

      {/* Route dropdown */}
      <div ref={dropRef} className="relative mb-6">
        <button
          onClick={() => setDropOpen(v => !v)}
          className={cn(
            "w-full flex items-center justify-between gap-3 rounded-2xl border bg-white px-5 shadow-sm hover:shadow-md transition-shadow",
            isElderly ? "h-16 text-lg" : "h-14 text-base"
          )}
        >
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
              <Bus className="w-5 h-5 text-primary" />
            </div>
            <span className={selectedRoute ? "font-semibold text-foreground" : "text-muted-foreground"}>
              {loadingRoutes ? "載入路線中…" : selectedRoute ? selectedRoute.route_name : "請選擇路線…"}
            </span>
          </div>
          <ChevronDown className={cn("w-5 h-5 text-muted-foreground transition-transform", dropOpen && "rotate-180")} />
        </button>

        {dropOpen && (
          <div className="absolute z-30 mt-1 w-full bg-white border rounded-2xl shadow-xl max-h-72 overflow-y-auto">
            {allRoutes.map(r => (
              <button
                key={r.route_name}
                onClick={() => { setSelectedRoute(r); setDropOpen(false); }}
                className={cn(
                  "w-full text-left px-5 py-3 hover:bg-muted flex items-center gap-3 first:rounded-t-2xl last:rounded-b-2xl",
                  selectedRoute?.route_name === r.route_name && "bg-primary/5"
                )}
              >
                <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                  <Bus className="w-4 h-4 text-primary" />
                </div>
                <span className={cn("font-medium", isElderly ? "text-base" : "text-sm")}>{r.route_name}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Map — only shown after route selected */}
      <AnimatePresence>
        {selectedRoute && (
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
            <div className="rounded-2xl overflow-hidden border shadow-lg bg-slate-50 relative mb-6">
              <svg viewBox={`0 0 ${MAP_W} ${MAP_H}`} className="w-full" style={{ display: 'block' }}>
                <rect width={MAP_W} height={MAP_H} fill="#f1f5f9" />
                {/* grid roads */}
                {[100,200,340,480,600,720].map(x => <line key={x} x1={x} y1={0} x2={x} y2={MAP_H} stroke="#e2e8f0" strokeWidth={8} />)}
                {[130,200,280,350,420].map(y => <line key={y} x1={0} y1={y} x2={MAP_W} y2={y} stroke="#e2e8f0" strokeWidth={8} />)}

                {/* path */}
                {demoPath && (() => {
                  const d = demoPath.stops.map((s, i) => `${i === 0 ? 'M' : 'L'} ${s.x} ${s.y}`).join(' ');
                  return (
                    <>
                      <path d={d} fill="none" stroke={demoPath.color} strokeWidth={5} strokeOpacity={0.8} strokeLinecap="round" strokeLinejoin="round" />
                      {demoPath.stops.map((s, i) => (
                        <g key={i}>
                          <circle cx={s.x} cy={s.y} r={8} fill="white" stroke={demoPath.color} strokeWidth={2.5} />
                          <circle cx={s.x} cy={s.y} r={3.5} fill={demoPath.color} />
                          <text x={s.x} y={s.y - 14} textAnchor="middle" fontSize="12" fill="#475569" fontFamily="sans-serif" fontWeight="500">
                            {['起始站', '途中站', '途中站', '途中站', '終點站'][i] || '途中站'}
                          </text>
                        </g>
                      ))}
                      {/* moving bus */}
                      {(() => {
                        const pos = getPos(demoPath.stops, progresses[demoPath.route] ?? 0);
                        return (
                          <g transform={`translate(${pos.x}, ${pos.y})`}>
                            <circle r={16} fill={demoPath.color} opacity={0.95} />
                            <text textAnchor="middle" dominantBaseline="central" fontSize="10" fill="white" fontFamily="sans-serif" fontWeight="bold">
                              {demoPath.route}
                            </text>
                          </g>
                        );
                      })()}
                    </>
                  );
                })()}
              </svg>

              {/* LIVE badge */}
              <div className="absolute top-3 right-3 flex items-center gap-1.5 bg-red-500 text-white text-xs font-semibold px-3 py-1.5 rounded-full shadow">
                <span className="w-2 h-2 bg-white rounded-full animate-pulse" />
                即時動態
              </div>

              {/* Route label */}
              <div className="absolute bottom-3 left-3 bg-white/90 backdrop-blur-sm rounded-xl px-4 py-2 shadow text-sm font-semibold text-foreground">
                {selectedRoute.route_name}
              </div>
            </div>

            {/* Info card */}
            <div className="rounded-2xl border bg-white p-4 flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl flex items-center justify-center text-white font-bold text-sm shrink-0"
                style={{ background: demoPath?.color ?? '#2563eb' }}>
                {selectedRoute.route_original}
              </div>
              <div className="flex-1">
                <p className={cn("font-semibold text-foreground", isElderly ? "text-base" : "text-sm")}>{selectedRoute.route_name}</p>
                <p className="text-xs text-muted-foreground mt-0.5">示意動態（即時資料需接入 API）</p>
              </div>
              <Badge variant="outline" className="text-emerald-600 border-emerald-200 bg-emerald-50 text-xs">行駛中</Badge>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {!selectedRoute && !loadingRoutes && (
        <div className="text-center py-16 text-muted-foreground">
          <Bus className="w-16 h-16 mx-auto mb-4 opacity-20" />
          <p className={isElderly ? "text-xl" : "text-lg"}>請先從上方選擇路線</p>
          <p className="text-sm mt-1">共 {allRoutes.length} 條路線可查詢</p>
        </div>
      )}
    </div>
  );
}