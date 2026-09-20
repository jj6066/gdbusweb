import React from 'react';
import { CheckCircle2, Circle } from 'lucide-react';
import { cn } from '@/lib/utils.js';

const STEPS = ['已收到案件', '處理中', '已回覆', '已結案'];

const STEP_STATUS_MAP = {
  '已收到案件': 0,
  '處理中': 1,
  '已回覆': 2,
  '已結案': 3,
};

export default function CaseProgressBar({ status, isElderly }) {
  const currentStep = STEP_STATUS_MAP[status] ?? 0;

  return (
    <div className="w-full">
      {/* Horizontal layout for sm+ */}
      <div className="hidden sm:flex items-center justify-between relative">
        {/* Track line behind */}
        <div className="absolute top-5 left-0 right-0 h-0.5 bg-border z-0" />
        {/* Progress fill */}
        <div
          className="absolute top-5 left-0 h-0.5 bg-primary z-0 transition-all duration-500"
          style={{ width: `${(currentStep / (STEPS.length - 1)) * 100}%` }}
        />
        {STEPS.map((step, i) => {
          const done = i <= currentStep;
          const active = i === currentStep;
          return (
            <div key={step} className="relative z-10 flex flex-col items-center gap-2">
              <div className={cn(
                "w-10 h-10 rounded-full flex items-center justify-center border-2 transition-all duration-300",
                done
                  ? "bg-primary border-primary text-primary-foreground"
                  : "bg-white border-border text-muted-foreground"
              )}>
                {done
                  ? <CheckCircle2 className={cn("w-5 h-5")} />
                  : <Circle className="w-5 h-5" />
                }
              </div>
              <span className={cn(
                "text-center transition-colors",
                isElderly ? "text-sm" : "text-xs",
                done ? (active ? "text-primary font-bold" : "text-primary font-medium") : "text-muted-foreground"
              )}>
                {step}
              </span>
            </div>
          );
        })}
      </div>

      {/* Vertical layout for mobile */}
      <div className="flex sm:hidden flex-col gap-0">
        {STEPS.map((step, i) => {
          const done = i <= currentStep;
          const active = i === currentStep;
          const isLast = i === STEPS.length - 1;
          return (
            <div key={step} className="flex items-start gap-3">
              <div className="flex flex-col items-center">
                <div className={cn(
                  "w-9 h-9 rounded-full flex items-center justify-center border-2 shrink-0 transition-all",
                  done ? "bg-primary border-primary text-primary-foreground" : "bg-white border-border text-muted-foreground"
                )}>
                  {done ? <CheckCircle2 className="w-4 h-4" /> : <Circle className="w-4 h-4" />}
                </div>
                {!isLast && (
                  <div className={cn("w-0.5 h-8 my-0.5", done ? "bg-primary" : "bg-border")} />
                )}
              </div>
              <div className="pt-1.5 pb-1">
                <span className={cn(
                  "font-medium",
                  isElderly ? "text-base" : "text-sm",
                  done ? (active ? "text-primary font-bold" : "text-primary") : "text-muted-foreground"
                )}>
                  {step}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}