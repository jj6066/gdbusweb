import React from 'react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select.jsx';
import { Input } from '@/components/ui/input.jsx';
import { Label } from '@/components/ui/label.jsx';
import { Info } from 'lucide-react';
import { cn } from '@/lib/utils.js';

/**
 * StopField — 站牌欄位
 * 有站牌資料時顯示下拉選單（含站序、部分班次標記）；無資料（待補）時改為手動文字輸入。
 */
export default function StopField({
  label,
  stops = [],
  loading = false,
  value,
  onChange,
  disabled = false,
  isElderly = false,
  placeholder,
}) {
  const fieldClass = isElderly ? 'h-14 text-lg' : 'h-11';
  const hasStops = stops.length > 0;
  const showManual = !loading && !hasStops && !disabled;

  return (
    <div className="space-y-2">
      <Label className={cn(isElderly && 'text-base')}>{label}</Label>
      {showManual ? (
        <>
          <Input
            placeholder="站牌資料待補，請手動輸入站牌或位置"
            value={value || ''}
            onChange={e => onChange(e.target.value)}
            className={cn('rounded-xl', fieldClass)}
          />
          <p className={cn('flex items-center gap-1 text-amber-600', isElderly ? 'text-sm' : 'text-xs')}>
            <Info className="w-3.5 h-3.5 shrink-0" />
            此路線站牌資料待補，請直接輸入您記得的站牌名稱或附近地點。
          </p>
        </>
      ) : (
        <Select value={value} onValueChange={onChange} disabled={disabled || loading}>
          <SelectTrigger className={cn('rounded-xl', fieldClass)}>
            <SelectValue placeholder={disabled ? (placeholder || '請先選擇') : loading ? '載入中...' : (placeholder || '請選擇站牌...')} />
          </SelectTrigger>
          <SelectContent>
            {stops.map(s => (
              <SelectItem key={s.stop_name} value={s.stop_name}>
                {s.stop_order !== null ? `${String(s.stop_order).padStart(2, '0')} ` : ''}{s.stop_name}
                {s.is_partial_service && <span className="ml-1.5 inline-flex items-center rounded bg-amber-100 px-1 py-0.5 text-[10px] font-bold text-amber-700">部分班次</span>}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
    </div>
  );
}