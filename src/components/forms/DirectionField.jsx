import React from 'react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select.jsx';
import { Input } from '@/components/ui/input.jsx';
import { Label } from '@/components/ui/label.jsx';
import { Info } from 'lucide-react';
import { cn } from '@/lib/utils.js';

/**
 * DirectionField — 行駛方向欄位
 * 有方向資料時顯示下拉選單；無資料（待補）時改為手動文字輸入。
 */
export default function DirectionField({
  label = '行駛方向',
  directions = [],
  loading = false,
  value,
  onChange,
  onLabelChange,
  disabled = false,
  isElderly = false,
}) {
  const fieldClass = isElderly ? 'h-14 text-lg' : 'h-11';
  const hasDirections = directions.length > 0;
  const showManual = !loading && !hasDirections && !disabled;

  const handleSelect = (v) => {
    const dir = directions.find(d => d.directionType === v);
    onChange(v);
    if (onLabelChange) onLabelChange(dir?.displayLabel || '');
  };

  const handleManual = (e) => {
    const v = e.target.value;
    onChange(v);
    if (onLabelChange) onLabelChange(v);
  };

  return (
    <div className="space-y-2">
      <Label className={cn(isElderly && 'text-base')}>{label}</Label>
      {showManual ? (
        <>
          <Input
            placeholder="方向資料待補，請手動輸入方向"
            value={value || ''}
            onChange={handleManual}
            className={cn('rounded-xl', fieldClass)}
          />
          <p className={cn('flex items-center gap-1 text-amber-600', isElderly ? 'text-sm' : 'text-xs')}>
            <Info className="w-3.5 h-3.5 shrink-0" />
            此路線方向資料待補，請直接輸入您記得的方向或目的地。
          </p>
        </>
      ) : (
        <Select value={value} onValueChange={handleSelect} disabled={disabled || loading}>
          <SelectTrigger className={cn('rounded-xl', fieldClass)}>
            <SelectValue placeholder={disabled ? '請先選擇路線' : loading ? '載入中...' : '請選擇行駛方向...'} />
          </SelectTrigger>
          <SelectContent>
            {directions.map(d => (
              <SelectItem key={d.directionType} value={d.directionType}>{d.displayLabel}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
    </div>
  );
}