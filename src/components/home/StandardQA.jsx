import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { ArrowRight, Loader2 } from 'lucide-react';
import { Accordion, AccordionItem, AccordionTrigger, AccordionContent } from '@/components/ui/accordion.jsx';
import { cn } from '@/lib/utils.js';
import { useElderlyMode } from '@/lib/ElderlyModeContext.jsx';
import LinkifyText from './LinkifyText.jsx';

const CATEGORIES = [
  { type: 'complaint', label: '客訴協助', icon: '📣', href: '/report', action: '填寫客訴協助表單' },
  { type: 'fare_card', label: '票卡問題', icon: '💳', href: '/ticket-issue', action: '前往票卡問題服務' },
  { type: 'lost_item', label: '遺失物', icon: '🎒', href: '/lost-found', action: '查詢或通報遺失物' },
  { type: 'case_tracking', label: '案件查詢', icon: '🔍', href: '/track', action: '查詢案件進度' },
  { type: 'bus_service', label: '班次問題', icon: '🚌', href: '/report', action: '填寫班次問題反映表單' },
  { type: 'accessibility', label: '無障礙服務', icon: '♿', href: '/low-floor', action: '填寫低地板公車申請' },
];

const SERVICE_QUESTIONS = {
  case_tracking: [
    { id: 'tracking', question: '如何查詢案件進度？', answer: '請前往「案件查詢追蹤」頁面，輸入送出表單後取得的案件編號與建案時登記的完整聯絡電話，即可查詢處理進度。' },
    { id: 'forgot', question: '忘記案件編號怎麼辦？', answer: '請在「案件查詢追蹤」頁面選擇「忘記案件編號」，依頁面指示填寫資料查詢。' },
  ],
  accessibility: [
    { id: 'low-floor', question: '如何申請低地板公車服務？', answer: '請前往「低地板公車申請」頁面填寫需求，提供預計搭乘日期、時間、路線、上下車站與聯絡資料，方便客服確認與聯繫。' },
    { id: 'accessibility-needs', question: '有輪椅或輔具需求，應提供哪些資訊？', answer: '填寫申請時，請一併說明輪椅、輔具或陪同需求，以及預計搭乘的路線與上下車站，方便客服確認相關服務安排。' },
  ],
};

export default function StandardQA() {
  const { isElderly } = useElderlyMode();
  const [category, setCategory] = useState(CATEGORIES[0].type);
  const { data = [], isPending, isError, refetch, isFetching } = useQuery({
    queryKey: ['gd-standard-answers'],
    queryFn: async () => {
      const response = await fetch('/api/faqs');
      if (!response.ok) throw new Error('常見問題暫時無法載入');
      const rows = await response.json();
      if (!Array.isArray(rows)) throw new Error('常見問題資料格式錯誤');
      return rows;
    },
    retry: false,
  });
  const selected = CATEGORIES.find(item => item.type === category);
  const savedQuestions = data.filter(item => item.type === category);
  const questions = savedQuestions.length ? savedQuestions : (SERVICE_QUESTIONS[category] || []);
  const localQuestions = Boolean(SERVICE_QUESTIONS[category]);

  return (
    <section aria-labelledby="standard-qa-title" className="w-full rounded-2xl bg-gradient-to-br from-sky-50 to-blue-50 border border-sky-200 shadow-sm overflow-hidden">
      <div className="flex flex-col md:flex-row items-stretch">
        <div className="flex md:flex-col items-center justify-center gap-4 md:gap-2 px-5 py-5 md:w-52 shrink-0 bg-white/60 border-b md:border-b-0 md:border-r border-sky-200">
          <img src="/assets/base44-migrated/chatgpt-image.png" alt="港都小港" className="w-20 h-20 md:w-24 md:h-24 object-contain shrink-0" />
          <div className="md:text-center">
            <h2 id="standard-qa-title" className={cn('font-bold text-primary', isElderly ? 'text-xl' : 'text-lg')}>小港在線服務</h2>
            <p className={cn('mt-2 text-sky-700', isElderly ? 'text-base' : 'text-sm')}>常見問題 Q&A</p>
            <p className="mt-1 text-sm text-muted-foreground">選擇分類，查看問題與解答。</p>
          </div>
        </div>
        <div className="flex-1 min-w-0 p-4 md:p-5 space-y-4">
          <div role="group" aria-label="問題分類" className="flex flex-wrap gap-2">
            {CATEGORIES.map(item => (
              <button key={item.type} type="button" aria-pressed={category === item.type} onClick={() => setCategory(item.type)}
                className={cn('inline-flex items-center gap-1.5 rounded-full border px-4 py-2 font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2', isElderly ? 'text-base' : 'text-sm', category === item.type ? 'bg-primary text-white border-primary' : 'bg-white border-sky-200 hover:bg-sky-100 text-foreground')}>
                <span aria-hidden="true">{item.icon}</span>{item.label}
              </button>
            ))}
          </div>
          <div aria-live="polite" aria-busy={!localQuestions && isFetching}>
            <h3 className={cn('font-semibold mb-2', isElderly ? 'text-xl' : 'text-base')}>{selected.label}常見問題</h3>
            {!localQuestions && isPending ? (
              <p role="status" className="flex items-center gap-2 py-6 text-muted-foreground"><Loader2 className="w-4 h-4 animate-spin" />常見問題載入中…</p>
            ) : !localQuestions && isError ? (
              <div role="alert" className="py-6 space-y-2"><p>常見問題暫時無法載入，您仍可使用下方服務入口。</p><button type="button" onClick={() => refetch()} disabled={isFetching} className="text-primary underline disabled:opacity-50">{isFetching ? '重新載入中…' : '重新載入'}</button></div>
            ) : questions.length ? (
              <Accordion key={category} type="single" collapsible className="rounded-xl border border-sky-100 bg-white px-4">
                {questions.map(question => (
                  <AccordionItem key={question.id} value={String(question.id)} className="last:border-b-0">
                    <AccordionTrigger className={cn('gap-3', isElderly ? 'text-lg' : 'text-sm')}>{question.question}</AccordionTrigger>
                    <AccordionContent className={cn('text-slate-700 leading-relaxed', isElderly ? 'text-base' : 'text-sm')}>
                      <LinkifyText className="whitespace-pre-wrap break-words">{question.answer}</LinkifyText>
                    </AccordionContent>
                  </AccordionItem>
                ))}
              </Accordion>
            ) : <p className="py-6 text-muted-foreground">此分類尚未提供常見問答，請使用下方服務入口。</p>}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-sky-200 pt-3">
            <p className={cn('text-muted-foreground', isElderly ? 'text-base' : 'text-sm')}>需要進一步協助？請前往服務頁面。</p>
            <Link to={selected.href} className={cn('inline-flex items-center gap-2 rounded-lg bg-white border border-sky-200 px-4 py-2 text-primary font-medium hover:bg-sky-100', isElderly ? 'text-base' : 'text-sm')}>{selected.action}<ArrowRight className="w-4 h-4" /></Link>
          </div>
        </div>
      </div>
    </section>
  );
}
