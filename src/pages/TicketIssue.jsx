import React, { useState, useEffect } from 'react';
import { CreditCard, Upload, CheckCircle, Copy, ArrowLeft, Loader2, AlertTriangle, Info } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Input } from '@/components/ui/input.jsx';
import { Button } from '@/components/ui/button.jsx';
import { Textarea } from '@/components/ui/textarea.jsx';
import { Label } from '@/components/ui/label.jsx';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select.jsx';
import { Card, CardContent } from '@/components/ui/card.jsx';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog.jsx';
import { useElderlyMode } from '@/lib/ElderlyModeContext.jsx';
import { cn } from '@/lib/utils.js';
import { motion } from 'framer-motion';
import { cardTypes, rfCategories } from '@/lib/sampleData.js';
import { toast } from 'sonner';
import TicketFAQ from '@/components/ticket/TicketFAQ.jsx';
import DuplicateChargeWizard from '@/components/ticket/DuplicateChargeWizard.jsx';
import { useGDBusRoutes } from '@/hooks/useGDBusRoutes.js';
import { useRouteDirections } from '@/hooks/useRouteDirections.js';
import ContactFields from '@/components/forms/ContactFields.jsx';
import { createCustomerCase } from '@/lib/createCustomerCase.js';
import CardNumberHint from '@/components/forms/CardNumberHint.jsx';
import { getFareSegmentByStops, buildFareSegmentCaseDesc } from '@/lib/fareMatrix.js';
import StopField from '@/components/forms/StopField.jsx';
import DirectionField from '@/components/forms/DirectionField.jsx';



function validateContact(form) {
  const errors = {};
  if (!form.passenger_name?.trim()) errors.passenger_name = '請輸入姓名';
  if (!form.phone?.trim()) errors.phone = '請輸入聯絡電話';
  if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) {
    errors.email = '電子信箱格式不正確';
  }
  return errors;
}

const CARD_REG_LABELS = {
  anonymous: '無記名卡',
  registered: '記名卡',
  unknown: '不確定',
};

const EMPTY_FORM = {
  issueType: '', cardType: '', cardNumber: '', route: '',
  direction: '', directionLabel: '',
  boardingStop: '', alightingStop: '', date: '', time: '',
  chargedAmount: '', description: '',
  passenger_name: '', phone: '', email: '',
  card_registration_type: 'unknown',
  id_last_four: '',
  birthday_four_digits: '',
};

export default function TicketIssue() {
  const { isElderly } = useElderlyMode();
  const { routes, loading: loadingRoutes, fetchStops, fetchStopsByDirection } = useGDBusRoutes({ gdbuOnly: true });

  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [caseNumber, setCaseNumber] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [routeStops, setRouteStops] = useState([]);
  const [loadingStops, setLoadingStops] = useState(false);
  const { directions, loading: loadingDirections } = useRouteDirections(form.route);

  // Wizard state: null = not shown | 'wizard' = showing wizard | 'form' = wizard done, show full form
  const [wizardPhase, setWizardPhase] = useState(null);
  const [fareSegmentHint, setFareSegmentHint] = useState(null); // for manual form fare check hint

  // Auto-check fare segment when route + boarding + alighting are all filled (non-wizard flow)
  useEffect(() => {
    const FARE_RELATED = ['重複扣款', '扣款金額異常', '扣款有誤', '票價不符', '票價問題'];
    const isFareRelated = FARE_RELATED.includes(form.issueType);
    if (!isFareRelated || wizardPhase === 'wizard') {
      setFareSegmentHint(null);
      return;
    }
    if (!form.route || !form.boardingStop || !form.alightingStop) {
      setFareSegmentHint(null);
      return;
    }
    let cancelled = false;
    getFareSegmentByStops(form.route, form.boardingStop, form.alightingStop).then(result => {
      if (!cancelled) setFareSegmentHint(result);
    });
    return () => { cancelled = true; };
  }, [form.route, form.boardingStop, form.alightingStop, form.issueType, wizardPhase]);

  const WIZARD_TRIGGER_TYPES = ['重複扣款', '扣款金額異常'];

  const update = (k, v) => setForm(p => ({ ...p, [k]: v }));

  // When issue type changes, decide whether to show wizard
  const handleIssueTypeChange = (v) => {
    update('issueType', v);
    if (WIZARD_TRIGGER_TYPES.includes(v)) {
      setWizardPhase('wizard');
      // Reset route/stop fields for wizard flow
      update('route', '');
      update('direction', '');
      update('directionLabel', '');
      update('boardingStop', '');
      update('alightingStop', '');
      setRouteStops([]);
    } else {
      setWizardPhase(null);
    }
  };

  // Wizard completed: auto-fill form fields from wizard data
  const handleWizardProceed = async (wizardData) => {
    const matrixDesc = buildFareSegmentCaseDesc(
      wizardData.fareMatrixMatchStatus === 'matched' ? {
        status: 'matched',
        route_display_name: wizardData.fareMatrixRoute,
        origin_stop_name: wizardData.fareMatrixOriginStop,
        destination_stop_name: wizardData.fareMatrixDestinationStop,
        fare_segment_label: wizardData.fareSegmentLabel,
        full_fare_amount: wizardData.fullFareBasis,
        fare_check_reason: wizardData.fareCheckReason,
        fare_rule_source: wizardData.fareRuleSource,
      } : null,
      wizardData.issueType
    );
    const autoDesc = `乘客反映${wizardData.issueType}。系統已先進行扣款初步確認：路線為 ${wizardData.route}，方向為 ${wizardData.directionLabel || '未提供'}，上車站為 ${wizardData.boardingStop}，下車站為 ${wizardData.alightingStop}${wizardData.chargeCount ? `，顯示扣款次數為${wizardData.chargeCount}` : ''}${wizardData.chargedAmount ? `，扣款金額為 ${wizardData.chargedAmount} 元` : ''}${wizardData.cardType ? `，票卡類型為${wizardData.cardType}` : ''}。${matrixDesc || `初步判斷結果：${wizardData.fareCheckReason}`}乘客仍選擇建立票卡問題案件，請客服人員協助查詢。`;

    // Load stops for the selected route + direction
    setLoadingStops(true);
    const stops = wizardData.direction
      ? await fetchStopsByDirection(wizardData.route, wizardData.direction)
      : await fetchStops(wizardData.route);
    setRouteStops(stops.map(s => typeof s === 'string' ? { stop_name: s, stop_order: null } : s));
    setLoadingStops(false);

    setForm(prev => ({
      ...prev,
      route: wizardData.route,
      direction: wizardData.direction,
      directionLabel: wizardData.directionLabel,
      boardingStop: wizardData.boardingStop,
      alightingStop: wizardData.alightingStop,
      chargedAmount: wizardData.chargedAmount || '',
      cardType: wizardData.cardType !== '不確定' ? wizardData.cardType : '',
      description: autoDesc,
    }));
    setWizardPhase('form');
  };

  const handleWizardDismiss = () => {
    // User chose not to file – reset issue type
    update('issueType', '');
    setWizardPhase(null);
  };
  const fieldClass = isElderly ? "h-14 text-lg" : "h-11";

  const showCardNumber = !!form.cardType; // show once any card type selected

  const cardNumberPlaceholder = form.cardType === '不確定票卡種類'
    ? '請輸入卡片外觀上可看到的票卡號碼；若真的找不到，可在問題描述中補充說明。'
    : '請輸入票卡外觀上的卡片號碼';

  const handleRouteChange = async (routeName) => {
    update('route', routeName);
    update('direction', '');
    update('directionLabel', '');
    update('boardingStop', '');
    update('alightingStop', '');
    setRouteStops([]);
  };

  // 當方向變更時，載入該方向的站牌（含站序）
  const handleDirectionChange = async (directionType) => {
    const dir = directions.find(d => d.directionType === directionType);
    update('direction', directionType);
    update('directionLabel', dir?.displayLabel || '');
    update('boardingStop', '');
    update('alightingStop', '');
    if (form.route && directionType) {
      setLoadingStops(true);
      const stops = await fetchStopsByDirection(form.route, directionType);
      setRouteStops(stops);
      setLoadingStops(false);
    } else {
      setRouteStops([]);
    }
  };

  const idLastFourError = (() => {
    const v = form.id_last_four;
    if (!v || !v.trim()) return '';
    if (!/^\d{4}$/.test(v.trim())) return '請輸入 4 碼數字，例如 1234。請勿輸入完整身分證字號或其他敏感資料。';
    return '';
  })();

  const birthdayFourError = (() => {
    const v = form.birthday_four_digits;
    if (!v || !v.trim()) return '';
    if (!/^\d{4}$/.test(v.trim())) return '請輸入 4 碼數字，格式為 MMDD，例如 0101。';
    const mm = parseInt(v.slice(0, 2), 10);
    const dd = parseInt(v.slice(2, 4), 10);
    if (mm < 1 || mm > 12 || dd < 1 || dd > 31) return '請確認月份（01-12）與日期（01-31）格式正確，例如 0101。';
    return '';
  })();

  const [showUnknownWarning, setShowUnknownWarning] = useState(false);

  const doSubmit = async () => {
    setErrors({});
    setSubmitting(true);
    const { case_number } = await createCustomerCase({
      case_type: 'RF',
      case_source: 'manual_form',
      contact_name: form.passenger_name,
      contact_phone: form.phone,
      contact_email: form.email || '',
      route: form.route || '',
      bus_direction: form.direction || '',
      bus_direction_label: form.directionLabel || '',
      category: form.issueType,
      description: form.description || `票卡種類：${form.cardType || '未填'}，扣款金額：${form.chargedAmount || '未填'}`,
      incident_date: form.date || '',
      incident_time: form.time || '',
      boarding_stop: form.boardingStop || '',
      alighting_stop: form.alightingStop || '',
      card_type: form.cardType || '',
      card_number: form.cardNumber || '',
      card_registration_type: form.card_registration_type || 'unknown',
      id_last_four: form.id_last_four?.trim() || '',
      birthday_four_digits: form.birthday_four_digits?.trim() || '',
    });
    setCaseNumber(case_number);
    setSubmitted(true);
    setSubmitting(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.issueType) { toast.error('請選擇問題類型。'); return; }
    if (wizardPhase === 'wizard') { toast.error('為了協助您確認扣款狀況，請先完成上方的小港扣款初步確認，或改選其他票卡問題類型。'); return; }
    if (showCardNumber && !form.cardNumber?.trim()) { toast.error('請填寫卡片號碼。'); return; }
    if (idLastFourError) { toast.error(idLastFourError); return; }
    if (birthdayFourError) { toast.error(birthdayFourError); return; }
    // 記名卡：兩欄必填
    if (form.card_registration_type === 'registered') {
      if (!form.id_last_four?.trim()) { toast.error('記名卡請填寫身分證後四碼。'); return; }
      if (!form.birthday_four_digits?.trim()) { toast.error('記名卡請填寫生日四碼。'); return; }
    }
    if (!form.date) { toast.error('請選擇事件發生日期。'); return; }
    if (!form.time) { toast.error('請選擇事件發生時間。'); return; }
    const contactErrors = validateContact(form);
    if (Object.keys(contactErrors).length > 0) {
      setErrors(contactErrors);
      toast.error('請填寫必填的聯絡資訊。');
      return;
    }
    // 不確定時若兩欄都空，顯示警告
    if (form.card_registration_type === 'unknown' && !form.id_last_four?.trim() && !form.birthday_four_digits?.trim()) {
      setShowUnknownWarning(true);
      return;
    }
    await doSubmit();
  };

  return (
    <div className="max-w-3xl mx-auto px-4 py-8 md:py-12">
      <Link to="/" className="inline-flex items-center gap-1.5 text-muted-foreground hover:text-foreground mb-6 text-sm">
        <ArrowLeft className="w-4 h-4" /> 返回首頁
      </Link>
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}>
        <div className="flex items-center gap-3 mb-2">
          <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
            <CreditCard className="w-5 h-5 text-primary" />
          </div>
          <h1 className={cn("font-extrabold text-foreground", isElderly ? "text-3xl" : "text-2xl")}>票卡扣款問題</h1>
        </div>
        <p className={cn("text-muted-foreground mb-8", isElderly ? "text-lg" : "text-base")}>
          申報票價問題、重複扣款或票卡相關異常。
        </p>
      </motion.div>

      <div className="grid grid-cols-1 gap-6">
        <div>
          <Card className="rounded-2xl shadow-sm">
            <CardContent className="p-6 md:p-8">
              <form onSubmit={handleSubmit} className="space-y-5">

                {/* Issue type */}
                <div className="space-y-2">
                  <Label className={cn(isElderly && "text-base")}>問題類型 *</Label>
                  <Select value={form.issueType} onValueChange={handleIssueTypeChange}>
                    <SelectTrigger className={cn("rounded-xl", fieldClass)}><SelectValue placeholder="請選擇問題類型..." /></SelectTrigger>
                    <SelectContent>
                      {rfCategories.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>

                {/* Duplicate charge wizard — shown when issue type is triggered */}
                {wizardPhase === 'wizard' && (
                  <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }}>
                    <DuplicateChargeWizard
                      isElderly={isElderly}
                      issueType={form.issueType}
                      onProceed={handleWizardProceed}
                      onDismiss={handleWizardDismiss}
                    />
                  </motion.div>
                )}

                {/* Full form — hidden while wizard is active */}
                {(wizardPhase === 'form' || !WIZARD_TRIGGER_TYPES.includes(form.issueType)) && (<>

                {wizardPhase === 'form' && (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3">
                    <p className={cn('text-emerald-700 font-medium', isElderly ? 'text-base' : 'text-sm')}>
                      ✅ 初步確認完成。以下資料已自動帶入，請補充聯絡方式與其他必要資訊後送出。
                    </p>
                  </div>
                )}

                {/* Card type */}
                <div className="space-y-2">
                  <Label className={cn(isElderly && "text-base")}>票卡種類</Label>
                  <Select value={form.cardType} onValueChange={v => update('cardType', v)}>
                    <SelectTrigger className={cn("rounded-xl", fieldClass)}><SelectValue placeholder="請選擇票卡種類..." /></SelectTrigger>
                    <SelectContent>
                      {cardTypes.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>

                {/* Card registration type */}
                <div className="space-y-2">
                  <Label className={cn(isElderly && "text-base")}>您的票卡是否為記名卡？</Label>
                  <div className="flex flex-wrap gap-3">
                    {[
                      { value: 'unknown', label: '不確定' },
                      { value: 'anonymous', label: '無記名卡' },
                      { value: 'registered', label: '記名卡' },
                    ].map(opt => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => update('card_registration_type', opt.value)}
                        className={cn(
                          "rounded-xl border px-4 font-medium transition-colors",
                          isElderly ? "h-12 text-base" : "h-9 text-sm",
                          form.card_registration_type === opt.value
                            ? "bg-primary text-primary-foreground border-primary"
                            : "bg-white text-foreground border-border hover:bg-muted"
                        )}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* id_last_four + birthday_four_digits — shown when registered or unknown */}
                {form.card_registration_type !== 'anonymous' && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    className="space-y-4 p-4 rounded-xl border border-blue-100 bg-blue-50/40"
                  >
                    {form.card_registration_type === 'registered' ? (
                      <p className={cn("text-blue-700 font-medium", isElderly ? "text-sm" : "text-xs")}>
                        📋 記名卡需提供身分證後四碼與生日四碼，方便客服後續查詢。
                      </p>
                    ) : (
                      <p className={cn("text-blue-600", isElderly ? "text-sm" : "text-xs")}>
                        ℹ️ 若不確定是否為記名卡，建議填寫身分證後四碼與生日四碼，可節省後續確認時間。（建議填寫，非強制）
                      </p>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <Label className={cn(isElderly && "text-base")}>
                          身分證後四碼
                          {form.card_registration_type === 'registered'
                            ? <span className="ml-1 text-destructive">*</span>
                            : <span className="ml-1 text-muted-foreground font-normal">（建議填寫）</span>
                          }
                        </Label>
                        <Input
                          placeholder="例如 1234"
                          value={form.id_last_four}
                          onChange={e => update('id_last_four', e.target.value.replace(/\D/g, '').slice(0, 4))}
                          maxLength={4}
                          className={cn("rounded-xl", fieldClass)}
                        />
                        {idLastFourError && <p className="text-destructive text-xs">{idLastFourError}</p>}
                      </div>

                      <div className="space-y-1.5">
                        <Label className={cn(isElderly && "text-base")}>
                          生日四碼
                          {form.card_registration_type === 'registered'
                            ? <span className="ml-1 text-destructive">*</span>
                            : <span className="ml-1 text-muted-foreground font-normal">（建議填寫）</span>
                          }
                        </Label>
                        <Input
                          placeholder="例如 0101"
                          value={form.birthday_four_digits}
                          onChange={e => update('birthday_four_digits', e.target.value.replace(/\D/g, '').slice(0, 4))}
                          maxLength={4}
                          className={cn("rounded-xl", fieldClass)}
                        />
                        {birthdayFourError && <p className="text-destructive text-xs">{birthdayFourError}</p>}
                      </div>
                    </div>

                    <p className={cn("text-muted-foreground/70", isElderly ? "text-xs" : "text-xs")}>
                      ⚠️ 請勿輸入完整身分證字號、信用卡號、金融帳戶、密碼或驗證碼。
                    </p>
                  </motion.div>
                )}

                {/* Card number — shown when card type is selected */}
                {showCardNumber && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    className="space-y-2"
                  >
                    <div className="flex items-center gap-1">
                      <Label className={cn(isElderly && "text-base")}>卡片號碼 *</Label>
                      <CardNumberHint isElderly={isElderly} />
                    </div>
                    <Input
                      placeholder={cardNumberPlaceholder}
                      value={form.cardNumber}
                      onChange={e => update('cardNumber', e.target.value)}
                      className={cn("rounded-xl", fieldClass)}
                    />
                  </motion.div>
                )}

                {/* Route & Direction */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label className={cn(isElderly && "text-base")}>搭乘路線</Label>
                    <Select value={form.route} onValueChange={handleRouteChange} disabled={loadingRoutes}>
                      <SelectTrigger className={cn("rounded-xl", fieldClass)}><SelectValue placeholder={loadingRoutes ? "載入路線中..." : "請選擇搭乘路線..."} /></SelectTrigger>
                      <SelectContent>
                        {routes.map(r => <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <DirectionField
                    directions={directions}
                    loading={loadingDirections}
                    value={form.direction}
                    onChange={(v) => {
                      if (directions.length > 0) {
                        handleDirectionChange(v);
                      } else {
                        update('direction', v);
                        update('directionLabel', v);
                        update('boardingStop', '');
                        update('alightingStop', '');
                        setRouteStops([]);
                      }
                    }}
                    onLabelChange={v => update('directionLabel', v)}
                    disabled={!form.route}
                    isElderly={isElderly}
                  />
                </div>

                {/* Stops */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <StopField
                    label="上車站牌"
                    stops={routeStops}
                    loading={loadingStops}
                    value={form.boardingStop}
                    onChange={v => update('boardingStop', v)}
                    disabled={!form.route || !form.direction}
                    isElderly={isElderly}
                    placeholder={!form.route ? "請先選擇路線" : !form.direction ? "請先選擇方向" : "請選擇上車站牌..."}
                  />
                  <StopField
                    label="下車站牌"
                    stops={routeStops}
                    loading={loadingStops}
                    value={form.alightingStop}
                    onChange={v => update('alightingStop', v)}
                    disabled={!form.route || !form.direction}
                    isElderly={isElderly}
                    placeholder={!form.route ? "請先選擇路線" : !form.direction ? "請先選擇方向" : "請選擇下車站牌..."}
                  />
                </div>

                {/* 部分班次站牌提示 */}
                {(() => {
                  const boardingPartial = routeStops.find(s => s.stop_name === form.boardingStop && s.is_partial_service);
                  const alightingPartial = routeStops.find(s => s.stop_name === form.alightingStop && s.is_partial_service);
                  const partials = [boardingPartial, alightingPartial].filter(Boolean);
                  if (partials.length === 0) return null;
                  return (
                    <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 flex items-start gap-2">
                      <AlertTriangle className="h-4 w-4 text-amber-500 mt-0.5 shrink-0" />
                      <div className="space-y-0.5">
                        {partials.map(p => (
                          <p key={p.stop_name} className={cn("font-medium text-amber-800", isElderly ? "text-sm" : "text-xs")}>
                            「{p.stop_name}」為部分班次行駛站牌{p.partial_service_note ? `（${p.partial_service_note}）` : ''}，請留意班次時間。
                          </p>
                        ))}
                      </div>
                    </div>
                  );
                })()}

                {/* 站牌資料待補提示 */}
                {form.route && form.direction && !loadingStops && routeStops.length === 0 && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 flex items-start gap-2">
                    <Info className="h-4 w-4 text-amber-500 mt-0.5 shrink-0" />
                    <p className={cn("text-amber-700", isElderly ? "text-sm" : "text-xs")}>此方向站牌資料待補。您仍可以送出案件，由客服人員協助查詢。</p>
                  </div>
                )}

                {/* Fare segment hint from triangle fare matrix */}
                {fareSegmentHint && fareSegmentHint.status === 'matched' && fareSegmentHint.fare_segment_count === 2 && (
                  <motion.div initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }}
                    className="rounded-2xl border border-amber-200 bg-amber-50/90 p-4 shadow-sm"
                  >
                    <div className="flex items-start gap-3">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-700">
                        <AlertTriangle className="h-5 w-5" />
                      </div>
                      <div>
                        <div className={cn("mb-1.5 inline-flex items-center rounded-full bg-amber-200 px-3 py-1 font-extrabold text-amber-950", isElderly ? "text-base" : "text-sm")}>
                          初步判斷：兩段票
                        </div>
                        <p className={cn("leading-6 font-medium text-slate-800", isElderly ? "text-sm" : "text-xs")}>
                          依照您選擇的上車站與下車站，此區間依 {fareSegmentHint.route_display_name} 站對站票價資料初步判斷可能屬於<strong className="font-bold text-amber-900">兩段票</strong>，因此<strong className="font-bold text-slate-900">扣款金額可能會高於一般一段票</strong>。若您仍認為扣款異常，仍可以繼續送出案件，由客服人員協助查詢。
                        </p>
                        <p className={cn("mt-1.5 font-medium text-amber-900", isElderly ? "text-sm" : "text-xs")}>
                          兩段票參考票價：全票 30 元 ／ 學生電子票證 20 元 ／ 學生投現 30 元 ／ 半票 16 元（實際扣款依卡種與刷卡紀錄為準）
                        </p>
                      </div>
                    </div>
                  </motion.div>
                )}

                {fareSegmentHint && fareSegmentHint.status === 'matched' && fareSegmentHint.fare_segment_count === 1 && (
                  <motion.div initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }}
                    className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 flex items-start gap-2"
                  >
                    <Info className="h-4 w-4 text-blue-500 mt-0.5 shrink-0" />
                    <div>
                      <p className={cn("font-semibold text-blue-800 mb-0.5", isElderly ? "text-base" : "text-sm")}>初步判斷：一段票</p>
                      <p className={cn("text-blue-700", isElderly ? "text-sm" : "text-xs")}>
                        依照您選擇的上下車站，此區間初步判斷為一段票。一段票參考票價：全票 15 元 ／ 學生電子票證 10 元 ／ 學生投現 15 元 ／ 半票 8 元。若扣款金額高於預期，可能需要進一步確認刷卡紀錄、卡種、前次鎖卡補扣或其他交易情形。
                      </p>
                    </div>
                  </motion.div>
                )}

                {fareSegmentHint && fareSegmentHint.status === 'no_data' && form.route && form.boardingStop && form.alightingStop && (
                  <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 flex items-start gap-2">
                    <Info className="h-4 w-4 text-slate-400 mt-0.5 shrink-0" />
                    <p className={cn("text-slate-600", isElderly ? "text-sm" : "text-xs")}>目前資料不足，無法判斷一段或兩段。您仍可以送出案件，由客服人員協助查詢。</p>
                  </div>
                )}

                {/* Date / Time / Amount */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="space-y-2">
                    <Label className={cn(isElderly && "text-base")}>日期 *</Label>
                    <Input type="date" value={form.date} onChange={e => update('date', e.target.value)} className={cn("rounded-xl", fieldClass)} />
                  </div>
                  <div className="space-y-2">
                    <Label className={cn(isElderly && "text-base")}>時間 *</Label>
                    <Input type="time" value={form.time} onChange={e => update('time', e.target.value)} className={cn("rounded-xl", fieldClass)} />
                  </div>
                  <div className="space-y-2">
                    <Label className={cn(isElderly && "text-base")}>扣款金額</Label>
                    <Input placeholder="$0" value={form.chargedAmount} onChange={e => update('chargedAmount', e.target.value)} className={cn("rounded-xl", fieldClass)} />
                  </div>
                </div>

                {/* Description */}
                <div className="space-y-2">
                  <Label className={cn(isElderly && "text-base")}>詳細說明</Label>
                  <Textarea placeholder="請描述問題詳情..." value={form.description} onChange={e => update('description', e.target.value)} className={cn("rounded-xl", isElderly && "text-lg")} />
                </div>

                {/* Upload */}
                <div className="space-y-2">
                  <Label className={cn(isElderly && "text-base")}>收據 / 截圖（選填）</Label>
                  <div className="border-2 border-dashed border-border rounded-xl p-6 text-center cursor-pointer hover:border-primary/40 transition-colors">
                    <Upload className="w-7 h-7 mx-auto mb-2 text-muted-foreground/40" />
                    <p className={cn("text-muted-foreground", isElderly ? "text-base" : "text-sm")}>上傳收據或截圖</p>
                  </div>
                </div>

                {/* Contact */}
                <ContactFields form={form} updateField={update} isElderly={isElderly} errors={errors} />

                </>)}

                <Button type="submit" disabled={submitting} className={cn("w-full rounded-xl gap-2", isElderly ? "h-14 text-lg" : "h-12")}>
                  {submitting ? <Loader2 className="w-5 h-5 animate-spin" /> : <CreditCard className="w-5 h-5" />}
                  {submitting ? '送出中...' : '送出申請'}
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>

      </div>

      <div className="rounded-xl border border-blue-100 bg-blue-50 p-4 mb-5"><Link to="/passenger-contract#etickets" className="text-primary font-medium hover:underline">查看電子票證暨行動支付使用說明</Link><p className="text-sm text-muted-foreground mt-1">票種、計費、鎖卡解卡及乘車優惠。</p></div>
          <TicketFAQ isElderly={isElderly} />

      {/* Unknown card warning dialog */}
      <Dialog open={showUnknownWarning} onOpenChange={setShowUnknownWarning}>
        <DialogContent className="rounded-2xl max-w-md">
          <DialogHeader>
            <DialogTitle className={cn(isElderly ? "text-xl" : "text-lg")}>確認送出？</DialogTitle>
            <DialogDescription className="mt-2">
              您目前未提供身分證後四碼與生日四碼。若票卡實際為記名卡，後續客服可能需要再與您確認，會增加處理時間。<br /><br />您仍要送出嗎？
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex gap-2 mt-4">
            <Button variant="outline" className="rounded-xl flex-1" onClick={() => setShowUnknownWarning(false)}>
              返回補填
            </Button>
            <Button className="rounded-xl flex-1" onClick={async () => { setShowUnknownWarning(false); await doSubmit(); }}>
              仍要送出
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Success dialog */}
      <Dialog open={submitted} onOpenChange={setSubmitted}>
        <DialogContent className="rounded-2xl max-w-md">
          <DialogHeader className="text-center">
            <div className="w-16 h-16 rounded-full bg-emerald-100 flex items-center justify-center mx-auto mb-4">
              <CheckCircle className="w-8 h-8 text-emerald-600" />
            </div>
            <DialogTitle className={cn("text-center", isElderly ? "text-2xl" : "text-xl")}>申請已送出！</DialogTitle>
            <DialogDescription className="text-center mt-2">
              <strong>請務必記下您的案件編號</strong>，以便日後至「案件追蹤進度」查詢處理狀態。
            </DialogDescription>
          </DialogHeader>
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex items-center justify-between mt-2">
            <div>
              <p className="text-xs text-amber-700 font-medium">案件編號（請記下此號碼）</p>
              <p className={cn("font-bold text-foreground tracking-widest", isElderly ? "text-2xl" : "text-xl")}>{caseNumber}</p>
            </div>
            <Button variant="outline" size="icon" className="rounded-xl border-amber-300" onClick={() => {
              navigator.clipboard.writeText(caseNumber);
              toast.success('案件編號已複製！');
            }}>
              <Copy className="w-4 h-4" />
            </Button>
          </div>
          <p className="text-xs text-muted-foreground text-center px-2">
            請至首頁「案件追蹤進度」並輸入此編號查詢最新處理狀況。
          </p>
          <Button className="w-full rounded-xl mt-1" onClick={() => {
            setSubmitted(false);
            setForm(EMPTY_FORM);
            setRouteStops([]);
          }}>
            完成
          </Button>
        </DialogContent>
      </Dialog>
    </div>
  );
}