import StopField from '../forms/StopField.jsx';
import {useCaseStops} from '../../hooks/useCaseStops.js';
import { caseRequest } from '@/lib/customerCases.js';
import React, { useState } from 'react';
import { Search, Loader2, ShieldCheck, ChevronDown, ChevronUp } from 'lucide-react';
import { Input } from '@/components/ui/input.jsx';
import { Button } from '@/components/ui/button.jsx';
import { Card, CardContent } from '@/components/ui/card.jsx';
import { Badge } from '@/components/ui/badge.jsx';
import { cn } from '@/lib/utils.js';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';
// base44 SDK 已移除 - 使用本地模擬
// import { base44 } from '@/api/base44Client.js'; // Mock layer (see src/api/base44Client.js)

import { maskPhone, maskCaseNumber, maskSensitiveInText } from '@/lib/maskSensitive.js';

const CASE_TYPE_OPTIONS = [
  { value: 'CP', label: '客訴協助' },
  { value: 'RF', label: '票卡問題' },
  { value: 'LF', label: '遺失物' },
  { value: 'CP_bus', label: '班次問題' },
  { value: 'LB', label: '低地板或無障礙服務' },
  { value: 'unknown', label: '不確定' },
];

const DATE_RANGE_OPTIONS = [
  { value: 'today', label: '今天' },
  { value: 'yesterday', label: '昨天' },
  { value: '7days', label: '近 7 天' },
  { value: '30days', label: '近 30 天' },
  { value: 'custom', label: '自訂日期區間' },
];

const STATUS_COLORS = {
  '已收到案件': 'bg-blue-100 text-blue-700',
  '處理中': 'bg-amber-100 text-amber-700',
  '已回覆': 'bg-emerald-100 text-emerald-700',
  '已結案': 'bg-gray-100 text-gray-700',
};

const TYPE_LABELS = { CP: '申訴投訴', LB: '低地板公車申請', LF: '失物招領', RF: '票卡扣款問題' };

// 計算日期區間
function getDateRange(rangeValue, customStart, customEnd) {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (rangeValue === 'today') return { start: today, end: now };
  if (rangeValue === 'yesterday') {
    const y = new Date(today); y.setDate(y.getDate() - 1);
    return { start: y, end: today };
  }
  if (rangeValue === '7days') {
    const s = new Date(today); s.setDate(s.getDate() - 7);
    return { start: s, end: now };
  }
  if (rangeValue === '30days') {
    const s = new Date(today); s.setDate(s.getDate() - 30);
    return { start: s, end: now };
  }
  if (rangeValue === 'custom' && customStart && customEnd) {
    return { start: new Date(customStart), end: new Date(customEnd + 'T23:59:59') };
  }
  return null;
}

export default function ForgotCaseId({ isElderly }) {
  // Step 1: search form
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [caseType, setCaseType] = useState('');
  const [dateRange, setDateRange] = useState('');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  // optional fields toggle
  const [showOptional, setShowOptional] = useState(false);
  const [optRoute, setOptRoute] = useState('');
  const [optDirection, setOptDirection] = useState('');
  const {stops,loading:stopsLoading,error:stopsError,retry:retryStops}=useCaseStops('');
  const [optBoardingStop, setOptBoardingStop] = useState('');
  const [optAlightingStop, setOptAlightingStop] = useState('');
  const [optLostItem, setOptLostItem] = useState('');
  const [optCardType, setOptCardType] = useState('');
  const [optKeyword, setOptKeyword] = useState('');

  const [searching, setSearching] = useState(false);
  const [candidates, setCandidates] = useState(null); // null=未查詢 []=[]=查無

  // Step 2: verify & reveal
  const [selectedCase, setSelectedCase] = useState(null);
  const [verifyPhone, setVerifyPhone] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [revealedCase, setRevealedCase] = useState(null);
  const [verifyError, setVerifyError] = useState('');

  const handleSearch = async () => {
    if (!name.trim()) { toast.error('請填寫聯絡人姓名。'); return; }
    if (!phone.trim()) { toast.error('請填寫聯絡電話。'); return; }
    if (!caseType) { toast.error('請選擇案件類型。'); return; }
    if (!dateRange) { toast.error('請選擇大約日期區間。'); return; }
    if (dateRange === 'custom' && (!customStart || !customEnd)) {
      toast.error('請輸入自訂日期區間。'); return;
    }

    if (dateRange === 'custom' && customStart > customEnd) { toast.error('開始日期不可晚於結束日期。'); return; }
    setSearching(true);
    setCandidates(null);
    setSelectedCase(null);
    setRevealedCase(null);
    setVerifyError('');

    try {
      const byPhone = await caseRequest('/recover', {contact_name:name.trim(),contact_phone:phone});
      let results = byPhone.filter(c => {
        // 案件類型比對
        if (caseType !== 'unknown') {
          const typeToCode = { CP: 'CP', RF: 'RF', LF: 'LF', LB: 'LB', CP_bus: 'CP' };
          const code = typeToCode[caseType];
          if (code && c.case_type !== code) return false;
        }

        // 日期比對
        const range = getDateRange(dateRange, customStart, customEnd);
        if (range) {
          const createdAt = new Date(c.created_date);
          const incidentAt = c.incident_date ? new Date(c.incident_date) : null;
          const inRange = (d) => d >= range.start && d <= range.end;
          if (!inRange(createdAt) && !(incidentAt && inRange(incidentAt))) return false;
        }

        return true;
      });

      // 選填條件加強過濾（非必要，但可縮小範圍）
      if (results.length > 1) {
        const stronger = results.filter(c => {
          let score = 0;
          if (optRoute && c.route?.includes(optRoute)) score++;
          if (optDirection && c.bus_direction_label?.includes(optDirection)) score++;
          if (optBoardingStop && c.boarding_stop?.includes(optBoardingStop)) score++;
          if (optAlightingStop && c.alighting_stop?.includes(optAlightingStop)) score++;
          if (optLostItem && c.lost_item_name?.includes(optLostItem)) score++;
          if (optCardType && c.card_type?.includes(optCardType)) score++;
          if (optKeyword && c.description?.includes(optKeyword)) score++;
          return score > 0;
        });
        if (stronger.length > 0) results = stronger;
      }

      setCandidates(results);
    } catch {
      toast.error('查詢時發生錯誤，請稍後再試。');
    }
    setSearching(false);
  };

  const handleVerify = async () => {
    if (!verifyPhone.trim()) { setVerifyError('請輸入聯絡電話進行驗證。'); return; }
    setVerifying(true);
    setVerifyError('');
    try {
      const rows = await caseRequest('/track', {case_number:selectedCase.case_number,contact_phone:verifyPhone});
      if (rows[0]) setRevealedCase(rows[0]);
      else setVerifyError('電話驗證失敗，請確認登記的聯絡電話。');
    } catch (error) { setVerifyError(error.message); }
    finally { setVerifying(false); }
  };

  const textSm = isElderly ? 'text-base' : 'text-sm';
  const textXs = isElderly ? 'text-sm' : 'text-xs';
  const inputH = isElderly ? 'h-14 text-lg' : 'h-11';

  return (
    <div className="space-y-6">
      <p className={cn('text-muted-foreground', textSm)}>
        可以使用姓名、聯絡電話、案件類型與日期區間，協助查找可能的案件。為保護個人資料，查詢結果會先遮蔽案件編號與部分內容。
      </p>

      {/* Search form */}
      <Card className="rounded-2xl shadow-sm">
        <CardContent className="p-6 space-y-4">
          {/* Required fields */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className={cn('font-semibold text-foreground', textSm)}>聯絡人姓名 *</label>
              <Input
                placeholder="請輸入當初留下的姓名"
                value={name}
                onChange={e => setName(e.target.value)}
                className={cn('rounded-xl', inputH)}
              />
            </div>
            <div className="space-y-1.5">
              <label className={cn('font-semibold text-foreground', textSm)}>聯絡電話 *</label>
              <Input
                placeholder="請輸入當初留下的聯絡電話"
                value={phone}
                onChange={e => setPhone(e.target.value)}
                className={cn('rounded-xl', inputH)}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className={cn('font-semibold text-foreground', textSm)}>案件類型 *</label>
            <div className="flex flex-wrap gap-2">
              {CASE_TYPE_OPTIONS.map(opt => (
                <button
                  key={opt.value}
                  onClick={() => setCaseType(opt.value)}
                  className={cn(
                    'rounded-full border px-4 py-1.5 font-medium transition-colors',
                    textSm,
                    caseType === opt.value
                      ? 'bg-primary text-primary-foreground border-primary'
                      : 'bg-white border-slate-300 text-slate-700 hover:border-primary hover:text-primary'
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className={cn('font-semibold text-foreground', textSm)}>大約日期區間 *</label>
            <div className="flex flex-wrap gap-2">
              {DATE_RANGE_OPTIONS.map(opt => (
                <button
                  key={opt.value}
                  onClick={() => setDateRange(opt.value)}
                  className={cn(
                    'rounded-full border px-4 py-1.5 font-medium transition-colors',
                    textSm,
                    dateRange === opt.value
                      ? 'bg-primary text-primary-foreground border-primary'
                      : 'bg-white border-slate-300 text-slate-700 hover:border-primary hover:text-primary'
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            {dateRange === 'custom' && (
              <div className="flex gap-3 mt-2">
                <Input type="date" value={customStart} onInput={e => setCustomStart(e.target.value)} className={cn('rounded-xl', inputH)} />
                <span className="self-center text-muted-foreground">至</span>
                <Input type="date" value={customEnd} onInput={e => setCustomEnd(e.target.value)} className={cn('rounded-xl', inputH)} />
              </div>
            )}
          </div>

          {/* Optional fields toggle */}
          <div>
            <button
              onClick={() => setShowOptional(v => !v)}
              className={cn('flex items-center gap-1.5 text-primary font-medium hover:underline', textSm)}
            >
              {showOptional ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              {showOptional ? '收起選填條件' : '展開選填條件（縮小搜尋範圍）'}
            </button>
            <AnimatePresence>
              {showOptional && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className={showOptional ? "overflow-visible" : "overflow-hidden"}
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
<StopField label="上車站（選填）" stops={stops} loading={stopsLoading} error={stopsError} retry={retryStops} value={optBoardingStop} onChange={setOptBoardingStop}/><StopField label="下車站（選填）" stops={stops} loading={stopsLoading} error={stopsError} retry={retryStops} value={optAlightingStop} onChange={setOptAlightingStop}/>
                    {[
                      { label: '路線名稱', val: optRoute, set: setOptRoute, ph: '例：紅57' },
                      { label: '行駛方向', val: optDirection, set: setOptDirection, ph: '例：往鼓山輪渡站' },
                      { label: '遺失物品名稱', val: optLostItem, set: setOptLostItem, ph: '例：雨傘、背包' },
                      { label: '票卡類型', val: optCardType, set: setOptCardType, ph: '例：悠遊卡、一卡通' },
                      { label: '問題關鍵字', val: optKeyword, set: setOptKeyword, ph: '問題描述中的關鍵字' },
                    ].map(f => (
                      <div key={f.label} className="space-y-1.5">
                        <label className={cn('font-medium text-muted-foreground', textXs)}>{f.label}（選填）</label>
                        <Input
                          placeholder={f.ph}
                          value={f.val}
                          onChange={e => f.set(e.target.value)}
                          className={cn('rounded-xl', inputH)}
                        />
                      </div>
                    ))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <Button
            onClick={handleSearch}
            disabled={searching}
            className={cn('w-full rounded-xl gap-2', isElderly ? 'h-14 text-lg' : 'h-12')}
          >
            {searching ? <Loader2 className="w-5 h-5 animate-spin" /> : <Search className="w-5 h-5" />}
            {searching ? '查詢中...' : '查詢可能案件'}
          </Button>
        </CardContent>
      </Card>

      {/* Candidates */}
      <AnimatePresence>
        {candidates !== null && (
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            {candidates.length === 0 ? (
              <div className="text-center py-10">
                <p className={cn('text-muted-foreground', textSm)}>查無符合條件的案件，請確認輸入的姓名、電話與日期是否正確。</p>
              </div>
            ) : (
              <div className="space-y-3">
                <p className={cn('font-semibold text-foreground', textSm)}>找到 {candidates.length} 筆可能的案件，請點擊「查看此案件」進行驗證：</p>
                {candidates.map((c, i) => (
                  <Card key={c.id || i} className="rounded-2xl border hover:border-primary/40 transition-colors">
                    <CardContent className="p-5">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <Badge className={cn('rounded-full', STATUS_COLORS[c.status] || 'bg-muted text-muted-foreground')}>
                              {c.status}
                            </Badge>
                            <span className={cn('font-semibold text-foreground', textSm)}>
                              {c.case_type_label || TYPE_LABELS[c.case_type] || c.case_type}
                            </span>
                          </div>
                          <div className={cn('text-muted-foreground space-y-0.5', textXs)}>
                            <p>案件編號：{maskCaseNumber(c.case_number)}</p>
                            <p>建立日期：{new Date(c.created_date).toLocaleDateString('zh-TW')}</p>
                            {c.route && <p>路線：{c.route}</p>}
                            <p>聯絡電話：{c.contact_phone}</p>
                          </div>
                        </div>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => { setSelectedCase(c); setRevealedCase(null); setVerifyPhone(''); setVerifyError(''); }}
                          className="rounded-xl shrink-0"
                        >
                          查看此案件
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Verification dialog */}
      <AnimatePresence>
        {selectedCase && !revealedCase && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/30 backdrop-blur-sm"
            onClick={() => setSelectedCase(null)}
          >
            <div
              className="bg-white rounded-2xl shadow-2xl p-6 max-w-md w-full space-y-4"
              onClick={e => e.stopPropagation()}
            >
              <div className="flex items-center gap-3 mb-1">
                <div className="w-10 h-10 rounded-xl bg-blue-100 flex items-center justify-center">
                  <ShieldCheck className="w-5 h-5 text-blue-600" />
                </div>
                <h3 className={cn('font-bold text-foreground', isElderly ? 'text-xl' : 'text-lg')}>身份驗證</h3>
              </div>
              <p className={cn('text-muted-foreground', textSm)}>
                為了保護您的個人資料，請再次輸入當初留下的聯絡電話，驗證成功後才會顯示完整案件編號與處理進度。
              </p>
              <Input
                placeholder="請輸入當初留下的聯絡電話"
                value={verifyPhone}
                onChange={e => { setVerifyPhone(e.target.value); setVerifyError(''); }}
                className={cn('rounded-xl', inputH)}
                onKeyDown={e => e.key === 'Enter' && handleVerify()}
              />
              {verifyError && <p className="text-destructive text-sm">{verifyError}</p>}
              <div className="flex gap-3">
                <Button
                  variant="outline"
                  className="flex-1 rounded-xl"
                  onClick={() => setSelectedCase(null)}
                >取消</Button>
                <Button
                  className="flex-1 rounded-xl gap-2"
                  onClick={handleVerify}
                  disabled={verifying}
                >
                  {verifying ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
                  驗證
                </Button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Revealed case */}
      <AnimatePresence>
        {revealedCase && (
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            <Card className="rounded-2xl border-emerald-200 bg-emerald-50/40 shadow-sm">
              <CardContent className="p-6 space-y-4">
                <div className="flex items-center gap-2 mb-1">
                  <ShieldCheck className="w-5 h-5 text-emerald-600" />
                  <span className={cn('font-bold text-emerald-700', textSm)}>驗證成功！以下是您的完整案件資訊：</span>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <span className={cn('font-bold text-foreground tracking-wide', isElderly ? 'text-2xl' : 'text-xl')}>
                    {revealedCase.case_number}
                  </span>
                  <Badge className={cn('rounded-full', STATUS_COLORS[revealedCase.status] || 'bg-muted text-muted-foreground')}>
                    {revealedCase.status}
                  </Badge>
                </div>
                <div className={cn('text-muted-foreground space-y-1', textSm)}>
                  <p>案件類型：{revealedCase.case_type_label || TYPE_LABELS[revealedCase.case_type] || revealedCase.case_type}</p>
                  <p>建立日期：{new Date(revealedCase.created_date).toLocaleDateString('zh-TW')}</p>
                  {revealedCase.route && <p>相關路線：{revealedCase.route}</p>}
                </div>
                {revealedCase.reply_message && (
                  <div className="p-3 bg-blue-50 border border-blue-100 rounded-xl">
                    <p className={cn('text-blue-700 font-medium mb-1', textXs)}>客服回覆</p>
                    <p className={cn('text-blue-800', textSm)}>{revealedCase.reply_message}</p>
                  </div>
                )}
                <p className={cn('text-muted-foreground', textXs)}>
                  已找到案件編號，請至「案件追蹤」輸入此編號查看完整進度。
                </p>
              </CardContent>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}