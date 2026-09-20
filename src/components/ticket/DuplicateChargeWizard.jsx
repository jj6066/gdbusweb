import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select.jsx';
import { Input } from '@/components/ui/input.jsx';
import { Label } from '@/components/ui/label.jsx';
import { Button } from '@/components/ui/button.jsx';
import { cn } from '@/lib/utils.js';
import { useGDBusRoutes } from '@/hooks/useGDBusRoutes.js';
import { useRouteDirections } from '@/hooks/useRouteDirections.js';
import { base44 } from '@/api/base44Client.js';
import { ChevronRight, RotateCcw, Bot, CheckCircle2, AlertCircle, HelpCircle } from 'lucide-react';
import { getFareSegmentByStops, buildFareSegmentCaseDesc } from '@/lib/fareMatrix.js';
import StopField from '@/components/forms/StopField.jsx';
import DirectionField from '@/components/forms/DirectionField.jsx';

const CHARGE_COUNT_OPTIONS = [
  { value: '兩次', label: '兩次' },
  { value: '三次以上', label: '三次以上' },
  { value: '不確定', label: '不確定' },
];

const CARD_TYPE_OPTIONS = [
  '一卡通 (iPASS)',
  '悠遊卡',
  'iPASS MONEY',
  '其他',
  '不確定',
];

// 優先查三角費率表，若無資料則 fallback 至 BusStop 分段判斷
async function performFareCheck({ route, boardingStop, alightingStop }) {
  // 1. 嘗試三角費率表查詢
  try {
    const matrixResult = await getFareSegmentByStops(route, boardingStop, alightingStop);
    if (matrixResult.status === 'matched') {
      return {
        result: matrixResult.fare_check_result,
        reason: matrixResult.fare_check_reason,
        fareSegmentCount: matrixResult.fare_segment_count,
        fareSegmentLabel: matrixResult.fare_segment_label,
        fullFareAmount: matrixResult.full_fare_amount,
        fareRuleSource: matrixResult.fare_rule_source,
        matrixResult,
      };
    }
    if (matrixResult.status === 'no_route') {
      // Fall through to BusStop fallback
    } else {
      // no_data or ambiguous from matrix
      return {
        result: 'no_data',
        reason: matrixResult.fare_check_reason,
        matrixResult,
      };
    }
  } catch { /* fall through */ }

  // 2. Fallback: BusStop entity 分段判斷
  try {
    const records = await base44.entities.BusStop.filter({ route_name: route });
    const sorted = records.sort((a, b) => (a.stop_order ?? 999) - (b.stop_order ?? 999));
    const hasFareData = sorted.some(s => s.fare_full !== null && s.fare_full !== undefined);
    if (!hasFareData) {
      return { result: 'no_data', reason: '目前系統尚未取得此路線完整分段收費資料，無法直接判斷是否為兩段式扣款。' };
    }
    const boardIdx = sorted.findIndex(s =>
      s.stop_name === boardingStop || boardingStop.includes(s.stop_name) || s.stop_name.includes(boardingStop)
    );
    const alightIdx = sorted.findIndex(s =>
      s.stop_name === alightingStop || alightingStop.includes(s.stop_name) || s.stop_name.includes(alightingStop)
    );
    if (boardIdx === -1 || alightIdx === -1) {
      return { result: 'no_data', reason: '無法在站牌資料中找到您提供的站點，無法自動判斷。' };
    }
    const stopsInRange = sorted.slice(Math.min(boardIdx, alightIdx), Math.max(boardIdx, alightIdx) + 1);
    const hasTwoSection = stopsInRange.some(s => s.fare_full && s.fare_full > 15);
    if (hasTwoSection) {
      return { result: 'possible_two_section', reason: '依站牌資料，您的搭乘區間票價可能涉及兩段式或分段收費，因此看起來可能像重複扣款。' };
    }
    return { result: 'unlikely_two_section', reason: '依目前站牌資料，您的搭乘區間未明顯顯示為兩段式收費原因。' };
  } catch {
    return { result: 'no_data', reason: '查詢資料時發生問題，無法自動判斷。' };
  }
}

export default function DuplicateChargeWizard({ isElderly, issueType, onProceed, onDismiss }) {
  const [step, setStep] = useState(1); // 1 | 2 | 3 | 4
  const [checking, setChecking] = useState(false);

  // Step 1
  const [route, setRoute] = useState('');
  // Step 2
  const [direction, setDirection] = useState('');
  const [directionLabel, setDirectionLabel] = useState('');
  const [boardingStop, setBoardingStop] = useState('');
  const [alightingStop, setAlightingStop] = useState('');
  // Step 3
  const [chargeCount, setChargeCount] = useState('');
  const [chargedAmount, setChargedAmount] = useState('');
  const [cardType, setCardType] = useState('');
  // Step 4 result
  const [fareCheckResult, setFareCheckResult] = useState(null);
  const [fareCheckReason, setFareCheckReason] = useState('');

  const { routes, loading: loadingRoutes, fetchStopsByDirection } = useGDBusRoutes({ gdbuOnly: true });
  const { directions, loading: loadingDirections } = useRouteDirections(route);

  const [routeStops, setRouteStops] = useState([]);
  const [loadingStops, setLoadingStops] = useState(false);

  const fieldCls = isElderly ? 'h-14 text-lg' : 'h-11';
  const textSm = isElderly ? 'text-base' : 'text-sm';
  const textBase = isElderly ? 'text-lg' : 'text-base';

  const handleRouteChange = async (routeName) => {
    setRoute(routeName);
    setDirection('');
    setDirectionLabel('');
    setBoardingStop('');
    setAlightingStop('');
    setRouteStops([]);
  };

  const handleDirectionChange = async (directionType) => {
    const dir = directions.find(d => d.directionType === directionType);
    setDirection(directionType);
    setDirectionLabel(dir?.displayLabel || '');
    setBoardingStop('');
    setAlightingStop('');
    if (route && directionType) {
      setLoadingStops(true);
      const stops = await fetchStopsByDirection(route, directionType);
      setRouteStops(stops);
      setLoadingStops(false);
    } else {
      setRouteStops([]);
    }
  };

  const handleStep2Next = () => {
    if (!boardingStop || !alightingStop) return;
    setStep(3);
  };

  const [matrixResult, setMatrixResult] = useState(null);

  const handleStep3Next = async () => {
    setChecking(true);
    const checkResult = await performFareCheck({ route, boardingStop, alightingStop });
    setFareCheckResult(checkResult.result);
    setFareCheckReason(checkResult.reason);
    setMatrixResult(checkResult.matrixResult || null);
    setChecking(false);
    setStep(4);
  };

  const handleProceed = () => {
    const mx = matrixResult;
    const wizardData = {
      issueType,
      route,
      direction,
      directionLabel,
      boardingStop,
      alightingStop,
      chargeCount,
      chargedAmount,
      cardType,
      fareCheckResult,
      fareCheckReason,
      // 三角費率表結果
      fareSegmentCount: mx?.fare_segment_count ?? null,
      fareSegmentLabel: mx?.fare_segment_label ?? null,
      fullFareBasis: mx?.full_fare_amount ?? null,
      fareMatrixRoute: mx?.route_display_name ?? null,
      fareMatrixOriginStop: mx?.origin_stop_name ?? null,
      fareMatrixDestinationStop: mx?.destination_stop_name ?? null,
      fareMatrixMatchStatus: mx ? mx.status : 'unknown',
      fareRuleSource: mx?.fare_rule_source ?? null,
    };
    onProceed(wizardData);
  };

  const resetWizard = () => {
    setStep(1);
    setRoute('');
    setDirection('');
    setDirectionLabel('');
    setBoardingStop('');
    setAlightingStop('');
    setChargeCount('');
    setChargedAmount('');
    setCardType('');
    setFareCheckResult(null);
    setFareCheckReason('');
    setRouteStops([]);
  };

  return (
    <div className="rounded-2xl border border-sky-200 bg-gradient-to-br from-sky-50 to-blue-50 overflow-hidden">
      {/* Header */}
      <div className="flex items-center gap-3 px-5 py-4 bg-white/70 border-b border-sky-200">
        <div className="w-9 h-9 rounded-xl bg-sky-100 flex items-center justify-center shrink-0">
          <Bot className="w-5 h-5 text-sky-600" />
        </div>
        <div>
          <p className={cn('font-semibold text-foreground', textBase)}>小港先幫您確認扣款狀況</p>
          <p className={cn('text-muted-foreground', textSm)}>
            部分路線可能採兩段式或分段收費，或因上下車刷卡紀錄、搭乘區間不同，造成看起來像{issueType === '重複扣款' ? '重複扣款' : '扣款金額異常'}的情況。請先回答幾個問題，協助初步確認。
          </p>
        </div>
      </div>

      {/* Step indicator */}
      <div className="flex items-center gap-1 px-5 pt-4">
        {[1,2,3,4].map(s => (
          <React.Fragment key={s}>
            <div className={cn(
              'w-6 h-6 rounded-full flex items-center justify-center font-bold text-xs shrink-0 transition-colors',
              step === s ? 'bg-primary text-primary-foreground' :
              step > s ? 'bg-emerald-500 text-white' : 'bg-sky-100 text-sky-400'
            )}>
              {step > s ? '✓' : s}
            </div>
            {s < 4 && <div className={cn('flex-1 h-0.5 rounded', step > s ? 'bg-emerald-400' : 'bg-sky-200')} />}
          </React.Fragment>
        ))}
      </div>
      <div className="flex px-4 pb-1 mt-1">
        {['選擇路線','站點資訊','扣款詳情','初步判斷'].map((label, i) => (
          <div key={i} className={cn('flex-1 text-center', i === 0 ? 'text-left' : i === 3 ? 'text-right' : 'text-center')}>
            <span className={cn(isElderly ? 'text-xs' : 'text-[10px]', step === i+1 ? 'text-primary font-medium' : 'text-muted-foreground')}>{label}</span>
          </div>
        ))}
      </div>

      {/* Steps */}
      <div className="px-5 pb-5 pt-3">
        <AnimatePresence mode="wait">

          {/* Step 1: Route */}
          {step === 1 && (
            <motion.div key="step1" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}>
              <p className={cn('font-medium text-foreground mb-3', textBase)}>請問您搭乘的是哪一條港都客運路線？</p>
              <Select value={route} onValueChange={handleRouteChange} disabled={loadingRoutes}>
                <SelectTrigger className={cn('rounded-xl bg-white', fieldCls)}>
                  <SelectValue placeholder={loadingRoutes ? '載入路線中...' : '請選擇搭乘路線...'} />
                </SelectTrigger>
                <SelectContent>
                  {routes.map(r => <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>)}
                </SelectContent>
              </Select>
              <div className="flex justify-end mt-4">
                <Button
                  type="button"
                  onClick={() => { if (!route) { return; } setStep(2); }}
                  disabled={!route}
                  className={cn('rounded-xl gap-1.5', isElderly ? 'h-12 text-base px-6' : 'h-10 px-5')}
                >
                  下一步 <ChevronRight className="w-4 h-4" />
                </Button>
              </div>
            </motion.div>
          )}

          {/* Step 2: Direction + Stops */}
          {step === 2 && (
            <motion.div key="step2" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="space-y-4">
              <button onClick={() => setStep(1)} className={cn('text-primary hover:underline flex items-center gap-1 mb-1', textSm)}>
                <RotateCcw className="w-3 h-3" /> 返回修改路線
              </button>

              <DirectionField
                label="請問當時的行駛方向？"
                directions={directions}
                loading={loadingDirections}
                value={direction}
                onChange={(v) => {
                  if (directions.length > 0) {
                    handleDirectionChange(v);
                  } else {
                    setDirection(v);
                    setDirectionLabel(v);
                    setBoardingStop('');
                    setAlightingStop('');
                    setRouteStops([]);
                  }
                }}
                onLabelChange={setDirectionLabel}
                isElderly={isElderly}
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <StopField
                  label="上車站牌"
                  stops={routeStops}
                  loading={loadingStops}
                  value={boardingStop}
                  onChange={setBoardingStop}
                  disabled={!direction}
                  isElderly={isElderly}
                  placeholder={!direction ? '請先選擇方向' : '請選擇上車站牌...'}
                />
                <StopField
                  label="下車站牌"
                  stops={routeStops}
                  loading={loadingStops}
                  value={alightingStop}
                  onChange={setAlightingStop}
                  disabled={!direction}
                  isElderly={isElderly}
                  placeholder={!direction ? '請先選擇方向' : '請選擇下車站牌...'}
                />
                </div>

                <div className="flex justify-end mt-2">
                  <Button
                    type="button"
                    onClick={handleStep2Next}
                  disabled={!boardingStop || !alightingStop}
                  className={cn('rounded-xl gap-1.5', isElderly ? 'h-12 text-base px-6' : 'h-10 px-5')}
                >
                  下一步 <ChevronRight className="w-4 h-4" />
                </Button>
              </div>
            </motion.div>
          )}

          {/* Step 3: Charge details */}
          {step === 3 && (
            <motion.div key="step3" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="space-y-4">
              <button onClick={() => setStep(2)} className={cn('text-primary hover:underline flex items-center gap-1 mb-1', textSm)}>
                <RotateCcw className="w-3 h-3" /> 返回修改站點
              </button>

              <div className="space-y-2">
                <Label className={cn(isElderly && 'text-base')}>請問系統顯示被扣了幾次？</Label>
                <div className="flex flex-wrap gap-2">
                  {CHARGE_COUNT_OPTIONS.map(opt => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setChargeCount(opt.value)}
                      className={cn(
                        'rounded-xl border px-4 font-medium transition-colors',
                        isElderly ? 'h-12 text-base' : 'h-9 text-sm',
                        chargeCount === opt.value
                          ? 'bg-primary text-primary-foreground border-primary'
                          : 'bg-white text-foreground border-border hover:bg-sky-50'
                      )}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <Label className={cn(isElderly && 'text-base')}>請問您看到的扣款金額是多少？（元）</Label>
                <Input
                  type="number"
                  placeholder="例如：15、30、45"
                  value={chargedAmount}
                  onChange={e => setChargedAmount(e.target.value)}
                  className={cn('rounded-xl bg-white', fieldCls)}
                />
              </div>

              <div className="space-y-2">
                <Label className={cn(isElderly && 'text-base')}>請問使用的票卡類型？</Label>
                <div className="flex flex-wrap gap-2">
                  {CARD_TYPE_OPTIONS.map(opt => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setCardType(opt)}
                      className={cn(
                        'rounded-xl border px-4 font-medium transition-colors',
                        isElderly ? 'h-12 text-base' : 'h-9 text-sm',
                        cardType === opt
                          ? 'bg-primary text-primary-foreground border-primary'
                          : 'bg-white text-foreground border-border hover:bg-sky-50'
                      )}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex justify-end mt-2">
                <Button
                  type="button"
                  onClick={handleStep3Next}
                  disabled={checking}
                  className={cn('rounded-xl gap-1.5', isElderly ? 'h-12 text-base px-6' : 'h-10 px-5')}
                >
                  {checking ? '判斷中...' : '查看初步判斷'} <ChevronRight className="w-4 h-4" />
                </Button>
              </div>
            </motion.div>
          )}

          {/* Step 4: Result */}
          {step === 4 && (
            <motion.div key="step4" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="space-y-4">

              {/* Summary of what was entered */}
              <div className="bg-white/70 rounded-xl border border-sky-100 p-4 space-y-1">
                <p className={cn('font-medium text-foreground mb-2', textSm)}>📋 您提供的搭乘資訊</p>
                <div className={cn('text-muted-foreground space-y-0.5', textSm)}>
                  <p>路線：<span className="text-foreground font-medium">{route}</span></p>
                  <p>方向：<span className="text-foreground font-medium">{directionLabel || direction}</span></p>
                  <p>上車站：<span className="text-foreground font-medium">{boardingStop}</span></p>
                  <p>下車站：<span className="text-foreground font-medium">{alightingStop}</span></p>
                  {chargeCount && <p>扣款次數：<span className="text-foreground font-medium">{chargeCount}</span></p>}
                  {chargedAmount && <p>扣款金額：<span className="text-foreground font-medium">{chargedAmount} 元</span></p>}
                  {cardType && <p>票卡類型：<span className="text-foreground font-medium">{cardType}</span></p>}
                </div>
              </div>

              {/* Result card */}
              {fareCheckResult === 'possible_two_section' && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 space-y-2">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-5 h-5 text-amber-600 shrink-0" />
                    <p className={cn('font-semibold text-amber-800', textBase)}>初步判斷：可能為兩段票</p>
                  </div>
                  <p className={cn('text-amber-700', textSm)}>{fareCheckReason}</p>
                  {matrixResult?.fare_segment_count === 2 && (
                    <div className={cn('text-amber-700 bg-amber-100 rounded-lg px-3 py-2', textSm)}>
                      <p>全票：30 元 ／ 學生電子票證：20 元 ／ 學生投現：30 元 ／ 半票：16 元</p>
                      <p className="text-xs text-amber-600 mt-1">（段數依三角費率表判斷，實際扣款依卡種與刷卡紀錄為準）</p>
                    </div>
                  )}
                  <p className={cn('text-amber-600', isElderly ? 'text-sm' : 'text-xs')}>若您仍認為扣款異常，可以繼續完成票卡問題表單，由客服人員協助查詢。</p>
                </div>
              )}

              {fareCheckResult === 'likely_one_section' && (
                <div className="rounded-xl border border-blue-200 bg-blue-50 p-4 space-y-2">
                  <div className="flex items-center gap-2">
                    <AlertCircle className="w-5 h-5 text-blue-600 shrink-0" />
                    <p className={cn('font-semibold text-blue-800', textBase)}>初步判斷：一段票</p>
                  </div>
                  <p className={cn('text-blue-700', textSm)}>{fareCheckReason}</p>
                  <p className={cn('text-blue-600', isElderly ? 'text-sm' : 'text-xs')}>若扣款金額仍高於預期，可能需要進一步確認刷卡紀錄、卡種、前次鎖卡補扣或其他交易情形。您仍可以繼續完成票卡問題表單，由客服人員協助查詢。</p>
                </div>
              )}

              {fareCheckResult === 'unlikely_two_section' && (
                <div className="rounded-xl border border-blue-200 bg-blue-50 p-4 space-y-2">
                  <div className="flex items-center gap-2">
                    <AlertCircle className="w-5 h-5 text-blue-600 shrink-0" />
                    <p className={cn('font-semibold text-blue-800', textBase)}>目前看起來不像兩段式收費</p>
                  </div>
                  <p className={cn('text-blue-700', textSm)}>
                    依照您提供的資訊，目前沒有明顯判斷為兩段式或分段收費原因。若您確認票卡有{issueType}，請繼續完成票卡問題表單，我們會協助建立案件。
                  </p>
                </div>
              )}

              {fareCheckResult === 'no_data' && (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2">
                  <div className="flex items-center gap-2">
                    <HelpCircle className="w-5 h-5 text-slate-500 shrink-0" />
                    <p className={cn('font-semibold text-slate-700', textBase)}>資料不足，無法直接判斷</p>
                  </div>
                  <p className={cn('text-slate-600', textSm)}>
                    {fareCheckReason}您仍可以繼續完成票卡問題表單，讓客服人員協助查詢。
                  </p>
                </div>
              )}

              {/* Action buttons */}
              {fareCheckResult === 'possible_two_section' ? (
                <div className="flex flex-col sm:flex-row gap-3">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={onDismiss}
                    className={cn('flex-1 rounded-xl', isElderly ? 'h-12 text-base' : 'h-10')}
                  >
                    我了解，暫不填表
                  </Button>
                  <Button
                    type="button"
                    onClick={handleProceed}
                    className={cn('flex-1 rounded-xl', isElderly ? 'h-12 text-base' : 'h-10')}
                  >
                    我仍認為有問題，繼續填寫表單
                  </Button>
                </div>
              ) : (
                <div className="flex flex-col sm:flex-row gap-3">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={resetWizard}
                    className={cn('flex-1 rounded-xl', isElderly ? 'h-12 text-base' : 'h-10')}
                  >
                    修改搭乘資訊
                  </Button>
                  <Button
                    type="button"
                    onClick={handleProceed}
                    className={cn('flex-1 rounded-xl', isElderly ? 'h-12 text-base' : 'h-10')}
                  >
                    繼續填寫表單
                  </Button>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}