import React from 'react';
import { Input } from '@/components/ui/input.jsx';
import { Label } from '@/components/ui/label.jsx';
import { cn } from '@/lib/utils.js';

/**
 * Shared contact fields: 姓名 (required), 電話 (required), 電子信箱 (optional)
 * Props: form, updateField, isElderly, errors
 */
export default function ContactFields({ form, updateField, isElderly, errors = {} }) {
  const fieldClass = isElderly ? "h-14 text-lg" : "h-11";

  return (
    <div className="border-t pt-5 mt-2">
      <h3 className={cn("font-semibold text-foreground mb-4", isElderly ? "text-lg" : "text-base")}>
        聯絡資訊
      </h3>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="space-y-2">
          <Label className={cn(isElderly && "text-base")}>姓名 *</Label>
          <Input
            placeholder="您的姓名"
            value={form.passenger_name || ''}
            onChange={e => updateField('passenger_name', e.target.value)}
            className={cn("rounded-xl", fieldClass, errors.passenger_name && "border-destructive")}
          />
          {errors.passenger_name && (
            <p className="text-xs text-destructive">{errors.passenger_name}</p>
          )}
        </div>
        <div className="space-y-2">
          <Label className={cn(isElderly && "text-base")}>電話 *</Label>
          <Input
            placeholder="聯絡電話"
            value={form.phone || ''}
            onChange={e => updateField('phone', e.target.value)}
            className={cn("rounded-xl", fieldClass, errors.phone && "border-destructive")}
          />
          {errors.phone && (
            <p className="text-xs text-destructive">{errors.phone}</p>
          )}
        </div>
        <div className="space-y-2">
          <Label className={cn(isElderly && "text-base")}>電子信箱（選填）</Label>
          <Input
            type="email"
            placeholder="電子信箱"
            value={form.email || ''}
            onChange={e => updateField('email', e.target.value)}
            className={cn("rounded-xl", fieldClass, errors.email && "border-destructive")}
          />
          {errors.email && (
            <p className="text-xs text-destructive">{errors.email}</p>
          )}
        </div>
      </div>
    </div>
  );
}