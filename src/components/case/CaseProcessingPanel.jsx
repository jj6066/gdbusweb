import React, { useState, useEffect } from 'react';
import { Save, Loader2, Tag, Route, Navigation, UserCircle, Phone, Mail, Calendar, Clock, MapPin, CreditCard, Package, StickyNote, Reply, AlertTriangle, Info } from 'lucide-react';
import { cn } from '@/lib/utils.js';
import { Button } from '@/components/ui/button.jsx';
import { Textarea } from '@/components/ui/textarea.jsx';
import { Label } from '@/components/ui/label.jsx';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select.jsx';
import { Badge } from '@/components/ui/badge.jsx';
import { toast } from 'sonner';
import { base44 } from '@/api/base44Client.js';
import CaseAttachments from '@/components/case/CaseAttachments.jsx';

const STATUS_OPTIONS = ['已收到案件', '處理中', '已回覆', '已結案'];
const STATUS_COLORS = {
  '已收到案件': 'bg-blue-100 text-blue-700',
  '處理中': 'bg-amber-100 text-amber-700',
  '已回覆': 'bg-emerald-100 text-emerald-700',
  '已結案': 'bg-gray-100 text-gray-700',
};
const CARD_REG_LABELS = { anonymous: '無記名卡', registered: '記名卡', unknown: '不確定' };
const SOURCE_LABELS = { manual_form: '前台表單', ai_chat: '小港 AI', backend: '後台建立' };
const SOURCE_COLORS = {
  manual_form: 'bg-slate-100 text-slate-600',
  ai_chat: 'bg-purple-100 text-purple-700',
  backend: 'bg-amber-100 text-amber-700',
};

function InfoRow({ icon: Icon, label, value }) {
  if (!value) return null;
  return (
    <div className="flex items-start gap-2">
      <Icon className="w-4 h-4 text-muted-foreground mt-0.5 shrink-0" />
      <div>
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="text-sm font-medium text-foreground">{value}</p>
      </div>
    </div>
  );
}

/**
 * 案件處理面板：顯示單一案件資料、乘客上傳附件，並提供狀態更新／備註／回覆／儲存。
 * 附件直接讀取傳入案件之 attachments，與案件詳情頁同一份資料，不會錯案。
 */
export default function CaseProcessingPanel({ caseData, onUpdated, isElderly = false }) {
  const [status, setStatus] = useState(caseData?.status || '已收到案件');
  const [note, setNote] = useState(caseData?.note || '');
  const [reply, setReply] = useState(caseData?.reply_message || '');
  const [saving, setSaving] = useState(false);

  // 切換案件時重置編輯狀態，避免上一筆殘留
  useEffect(() => {
    setStatus(caseData?.status || '已收到案件');
    setNote(caseData?.note || '');
    setReply(caseData?.reply_message || '');
  }, [caseData?.id, caseData?.status, caseData?.note, caseData?.reply_message]);

  if (!caseData) return null;

  const cardRegLabel = CARD_REG_LABELS[caseData.card_registration_type] || '不確定';

  const handleSave = async () => {
    setSaving(true);
    try {
      await base44.entities.ServiceCase.update(caseData.id, {
        status,
        note: note.trim(),
        reply_message: reply.trim(),
      });
      toast.success('處理結果已儲存。');
      onUpdated?.({ ...caseData, status, note: note.trim(), reply_message: reply.trim() });
    } catch (err) {
      toast.error('儲存失敗，請稍後再試。');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center gap-3">
        <span className={cn('font-bold text-foreground tracking-wide', isElderly ? 'text-2xl' : 'text-xl')}>
          {caseData.case_number}
        </span>
        <Badge className={cn('rounded-full', STATUS_COLORS[caseData.status] || 'bg-muted text-muted-foreground')}>
          {caseData.status}
        </Badge>
        {caseData.case_type_label && (
          <Badge variant="outline" className="rounded-full">{caseData.case_type_label}</Badge>
        )}
        {caseData.case_source && (
          <Badge className={cn('rounded-full', SOURCE_COLORS[caseData.case_source] || 'bg-slate-100 text-slate-600')}>
            來源：{SOURCE_LABELS[caseData.case_source] || caseData.case_source}
          </Badge>
        )}
      </div>

      {/* Case info */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-xl border border-border bg-muted/20 p-4">
        {caseData.category && <InfoRow icon={Tag} label="問題類別" value={caseData.category} />}
        {caseData.route && <InfoRow icon={Route} label="相關路線" value={caseData.route} />}
        {caseData.bus_direction_label && <InfoRow icon={Navigation} label="行駛方向" value={caseData.bus_direction_label} />}
        {caseData.contact_name && <InfoRow icon={UserCircle} label="申請人" value={caseData.contact_name} />}
        {caseData.contact_phone && <InfoRow icon={Phone} label="聯絡電話" value={caseData.contact_phone} />}
        {caseData.contact_email && <InfoRow icon={Mail} label="電子信箱" value={caseData.contact_email} />}
        {caseData.incident_date && <InfoRow icon={Calendar} label="事件日期" value={caseData.incident_date} />}
        {caseData.incident_time && <InfoRow icon={Clock} label="事件時間" value={caseData.incident_time} />}
        {caseData.boarding_stop && <InfoRow icon={MapPin} label="上車站" value={caseData.boarding_stop} />}
        {caseData.alighting_stop && <InfoRow icon={MapPin} label="下車站" value={caseData.alighting_stop} />}
        {caseData.lost_item_name && <InfoRow icon={Package} label="遺失物" value={caseData.lost_item_name} />}

        {caseData.case_type === 'RF' && (
          <div className="col-span-full rounded-lg border border-blue-100 bg-blue-50/50 p-3 space-y-2">
            <div className="flex items-center gap-1.5">
              <CreditCard className="w-4 h-4 text-blue-600" />
              <span className="text-sm font-semibold text-blue-700">票卡資訊</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {caseData.card_type && <InfoRow icon={CreditCard} label="票卡類型" value={caseData.card_type} />}
              <InfoRow icon={CreditCard} label="記名狀態" value={cardRegLabel} />
              {caseData.card_number && <InfoRow icon={CreditCard} label="票卡卡號" value={caseData.card_number} />}
            </div>
          </div>
        )}

        {caseData.description && (
          <div className="col-span-full flex items-start gap-2">
            <StickyNote className="w-4 h-4 text-muted-foreground mt-0.5 shrink-0" />
            <div>
              <p className="text-xs text-muted-foreground">案件說明</p>
              <p className="text-sm font-medium text-foreground whitespace-pre-wrap">{caseData.description}</p>
            </div>
          </div>
        )}
      </div>

      {/* 票價初步判斷（小港 AI 帶入） */}
      {caseData.fare_check_result && (
        <div className={cn(
          'rounded-xl border p-4',
          caseData.fare_check_result === 'possible_two_section'
            ? 'border-amber-200 bg-amber-50/60'
            : caseData.fare_check_result === 'likely_one_section'
              ? 'border-blue-200 bg-blue-50/60'
              : 'border-slate-200 bg-slate-50/60'
        )}>
          <div className="flex items-center gap-1.5 mb-2">
            {caseData.fare_check_result === 'possible_two_section'
              ? <AlertTriangle className="w-4 h-4 text-amber-600" />
              : <Info className="w-4 h-4 text-blue-600" />}
            <span className={cn('font-semibold', isElderly ? 'text-base' : 'text-sm')}>
              票價初步判斷
              {caseData.case_source === 'ai_chat' && (
                <span className="ml-1.5 text-xs font-normal text-muted-foreground">（由小港 AI 帶入）</span>
              )}
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <InfoRow icon={Tag} label="判斷結果" value={
              caseData.fare_check_result === 'possible_two_section' ? '兩段票'
              : caseData.fare_check_result === 'likely_one_section' ? '一段票'
              : '資料不足'
            } />
            {caseData.fare_segment_label && <InfoRow icon={Tag} label="段數標籤" value={caseData.fare_segment_label} />}
            {caseData.full_fare_amount != null && <InfoRow icon={CreditCard} label="全票金額" value={`${caseData.full_fare_amount} 元`} />}
            {caseData.fare_rule_source && <InfoRow icon={StickyNote} label="票價來源" value={caseData.fare_rule_source} />}
            {caseData.fare_check_reason && (
              <div className="col-span-full flex items-start gap-2">
                <StickyNote className="w-4 h-4 text-muted-foreground mt-0.5 shrink-0" />
                <div>
                  <p className="text-xs text-muted-foreground">判斷原因</p>
                  <p className="text-sm font-medium text-foreground whitespace-pre-wrap">{caseData.fare_check_reason}</p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Attachments — 乘客上傳附件，與案件詳情同一份資料 */}
      <div className="rounded-xl border border-border p-4">
        <CaseAttachments attachments={caseData.attachments} isElderly={isElderly} />
      </div>

      {/* Processing form */}
      <div className="rounded-xl border border-border p-4 space-y-4">
        <div className="flex items-center gap-1.5">
          <Reply className="w-4 h-4 text-primary" />
          <h3 className={cn('font-semibold text-foreground', isElderly ? 'text-base' : 'text-sm')}>案件處理</h3>
        </div>

        <div className="space-y-2">
          <Label className={cn(isElderly && 'text-base')}>處理狀態</Label>
          <Select value={status} onValueChange={setStatus}>
            <SelectTrigger className={cn('rounded-xl', isElderly ? 'h-12 text-base' : 'h-10')}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {STATUS_OPTIONS.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <Label className={cn(isElderly && 'text-base')}>內部處理備註</Label>
          <Textarea
            placeholder="承辦人員內部處理紀錄（乘客看不到）"
            value={note}
            onChange={e => setNote(e.target.value)}
            className={cn('rounded-xl min-h-[80px]', isElderly && 'text-base')}
          />
        </div>

        <div className="space-y-2">
          <Label className={cn(isElderly && 'text-base')}>回覆內容（乘客可見）</Label>
          <Textarea
            placeholder="回覆給乘客的內容"
            value={reply}
            onChange={e => setReply(e.target.value)}
            className={cn('rounded-xl min-h-[80px]', isElderly && 'text-base')}
          />
        </div>

        <Button type="button" onClick={handleSave} disabled={saving} className={cn('w-full rounded-xl gap-2', isElderly ? 'h-12 text-base' : 'h-10')}>
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          {saving ? '儲存中...' : '儲存處理結果'}
        </Button>
      </div>
    </div>
  );
}