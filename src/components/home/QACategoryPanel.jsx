/**
 * QACategoryPanel — 分類常見問題選項面板
 * 乘客點選快捷鍵後，先顯示該分類下的常見問題，不直接進入表單。
 */
import React from 'react';
import { cn } from '@/lib/utils.js';
import { useElderlyMode } from '@/lib/ElderlyModeContext.jsx';

export default function QACategoryPanel({ category, qaList, onSelectQA, onBack }) {
  const { isElderly } = useElderlyMode();

  const CATEGORY_LABELS = {
    complaint: '客訴協助',
    fare_card: '票卡問題',
    lost_item: '遺失物',
    bus_service: '班次問題',
  };

  return (
    <div className="mt-2 space-y-2">
      <p className={cn('text-muted-foreground mb-1', isElderly ? 'text-sm' : 'text-xs')}>
        請選擇您遇到的問題類型：
      </p>
      <div className="flex flex-col gap-1.5">
        {qaList.map(qa => (
          <button
            key={qa.qa_id}
            type="button"
            onClick={() => onSelectQA(qa)}
            className={cn(
              'w-full text-left rounded-xl px-3 py-2 bg-white border border-sky-200 hover:bg-sky-50 hover:border-sky-400 transition-colors flex items-center gap-2',
              isElderly ? 'text-base' : 'text-sm'
            )}
          >
            <span className="text-base shrink-0">{qa.icon}</span>
            <span className="font-medium text-foreground">{qa.qa_title}</span>
          </button>
        ))}
      </div>
      <button
        type="button"
        onClick={onBack}
        className={cn(
          'mt-1 text-muted-foreground hover:text-foreground transition-colors underline underline-offset-2',
          isElderly ? 'text-sm' : 'text-xs'
        )}
      >
        ← 返回主選單
      </button>
    </div>
  );
}