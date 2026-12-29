import React, {useId} from 'react';
import {Input} from '@/components/ui/input.jsx';
import {Label} from '@/components/ui/label.jsx';
import {cn} from '@/lib/utils.js';

// Direction is passenger-provided text, never a route lookup prerequisite.
export default function DirectionField({label='行駛方向', value='', onChange, onLabelChange, isElderly=false}) {
  const id=useId();
  return <div className="space-y-2">
    <Label htmlFor={id} className={cn(isElderly && 'text-base')}>{label}（選填）</Label>
    <Input id={id} type="text" maxLength={500} placeholder="例如：往高雄車站；不確定可留空"
      value={value} onChange={e=>{onChange(e.target.value);onLabelChange?.(e.target.value);}}
      className={cn('rounded-xl',isElderly?'h-14 text-lg':'h-11')}/>
  </div>;
}
