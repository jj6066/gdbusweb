import React, { useState } from 'react';
import { Search, CalendarClock, Bus, Clock, Route as RouteIcon, MapPin, X } from 'lucide-react';
import { useElderlyMode } from '@/lib/ElderlyModeContext.jsx';
import { cn } from '@/lib/utils.js';
import { searchFixedDetour } from '@/lib/fixedDetourData.js';

export default function FixedDetourList() {
  const { isElderly } = useElderlyMode();
  const [keyword, setKeyword] = useState('');

  const results = searchFixedDetour(keyword);

  return (
    <div className="space-y-4">
      {/* 搜尋框 */}
      <div className="relative">
        <Search className={cn('absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground', isElderly ? 'w-5 h-5' : 'w-4 h-4')} />
        <input
          value={keyword}
          onChange={(e) => setKeyword(e.target.value)}
          placeholder="搜尋路線、日期、站點或改道路線關鍵字（例如：69、214、紅2、桂林、興仁國中）"
          className={cn(
            'w-full rounded-xl border border-border bg-white pl-10 pr-10 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary/50 transition-all placeholder:text-muted-foreground/60',
            isElderly ? 'h-12 text-base' : 'h-10 text-sm'
          )}
        />
        {keyword && (
          <button
            type="button"
            onClick={() => setKeyword('')}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
          >
            <X className={isElderly ? 'w-5 h-5' : 'w-4 h-4'} />
          </button>
        )}
      </div>

      {/* 結果計數 */}
      <p className={cn('text-muted-foreground', isElderly ? 'text-base' : 'text-xs')}>
        共 {results.length} 筆固定改道資訊
      </p>

      {results.length === 0 ? (
        <div className="text-center py-12 text-muted-foreground">
          <Search className="w-10 h-10 mx-auto mb-3 opacity-30" />
          <p className={isElderly ? 'text-lg' : 'text-base'}>查無符合條件的固定改道資訊</p>
        </div>
      ) : (
        <>
          {/* 桌機版：表格 */}
          <div className="hidden md:block overflow-x-auto rounded-xl border border-border bg-white">
            <table className="w-full text-sm">
              <thead className="bg-sky-50 text-foreground">
                <tr>
                  <th className="px-4 py-3 text-left font-semibold whitespace-nowrap">改道日期</th>
                  <th className="px-4 py-3 text-left font-semibold whitespace-nowrap">路線</th>
                  <th className="px-4 py-3 text-left font-semibold whitespace-nowrap">時間</th>
                  <th className="px-4 py-3 text-left font-semibold">改道路線</th>
                  <th className="px-4 py-3 text-left font-semibold">影響站點</th>
                  <th className="px-4 py-3 text-left font-semibold whitespace-nowrap">狀態</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {results.map((d) => (
                  <tr key={d.id} className="hover:bg-sky-50/50 transition-colors align-top">
                    <td className="px-4 py-3 whitespace-nowrap font-medium">{d.detour_date}</td>
                    <td className="px-4 py-3 whitespace-nowrap font-semibold text-primary">{d.route}</td>
                    <td className="px-4 py-3 whitespace-nowrap">{d.time}</td>
                    <td className="px-4 py-3">
                      <p className="whitespace-pre-line leading-relaxed">{d.detour_route}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="whitespace-pre-line leading-relaxed text-muted-foreground">{d.affected_stops}</p>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span className="inline-flex items-center rounded-md bg-amber-100 text-amber-700 px-2 py-0.5 text-xs font-medium">
                        {d.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* 手機版：卡片 */}
          <div className="md:hidden space-y-3">
            {results.map((d) => (
              <div key={d.id} className="rounded-2xl border border-amber-200 bg-amber-50 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center justify-center rounded-lg bg-primary text-white font-bold px-2.5 py-1 text-sm">
                      {d.route}
                    </span>
                    <span className="inline-flex items-center rounded-md bg-amber-100 text-amber-700 px-2 py-0.5 text-xs font-medium">
                      {d.status}
                    </span>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-start gap-2">
                    <CalendarClock className={cn('shrink-0 mt-0.5 text-amber-600', isElderly ? 'w-5 h-5' : 'w-4 h-4')} />
                    <div>
                      <span className={cn('text-muted-foreground', isElderly ? 'text-sm' : 'text-xs')}>改道日期：</span>
                      <span className={cn('font-medium', isElderly ? 'text-base' : 'text-sm')}>{d.detour_date}</span>
                    </div>
                  </div>

                  <div className="flex items-start gap-2">
                    <Clock className={cn('shrink-0 mt-0.5 text-amber-600', isElderly ? 'w-5 h-5' : 'w-4 h-4')} />
                    <div>
                      <span className={cn('text-muted-foreground', isElderly ? 'text-sm' : 'text-xs')}>時間：</span>
                      <span className={cn('font-medium', isElderly ? 'text-base' : 'text-sm')}>{d.time}</span>
                    </div>
                  </div>

                  <div className="flex items-start gap-2">
                    <RouteIcon className={cn('shrink-0 mt-0.5 text-amber-600', isElderly ? 'w-5 h-5' : 'w-4 h-4')} />
                    <div className="flex-1">
                      <span className={cn('text-muted-foreground', isElderly ? 'text-sm' : 'text-xs')}>改道路線：</span>
                      <p className={cn('font-medium whitespace-pre-line leading-relaxed', isElderly ? 'text-base' : 'text-sm')}>
                        {d.detour_route}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-2">
                    <MapPin className={cn('shrink-0 mt-0.5 text-amber-600', isElderly ? 'w-5 h-5' : 'w-4 h-4')} />
                    <div className="flex-1">
                      <span className={cn('text-muted-foreground', isElderly ? 'text-sm' : 'text-xs')}>影響站點：</span>
                      <p className={cn('whitespace-pre-line leading-relaxed text-foreground', isElderly ? 'text-base' : 'text-sm')}>
                        {d.affected_stops}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}