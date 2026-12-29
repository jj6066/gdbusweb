import {useCaseStops} from '@/hooks/useCaseStops.js';
import StopField from '@/components/forms/StopField.jsx';
import React, { useState } from 'react';
import { Upload, CheckCircle, Copy, ArrowLeft, Loader2, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Input } from '@/components/ui/input.jsx';
import { Button } from '@/components/ui/button.jsx';
import { Textarea } from '@/components/ui/textarea.jsx';
import { Label } from '@/components/ui/label.jsx';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select.jsx';
import { Card, CardContent } from '@/components/ui/card.jsx';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog.jsx';
import { useElderlyMode } from '@/lib/ElderlyModeContext.jsx';
import { cn } from '@/lib/utils.js';
import { motion } from 'framer-motion';
import { toast } from 'sonner';
import { useServiceRoutes } from '@/hooks/useCaseStops.js';
import ContactFields from '@/components/forms/ContactFields.jsx';
import { createCustomerCase } from '@/lib/createCustomerCase.js';
import DirectionField from '@/components/forms/DirectionField.jsx';
import { uploadAttachmentFiles, validateAttachmentSelection } from '@/lib/uploadAttachments.js';

const EMPTY_FORM = {
  category: '', route: '', date: '', time: '',
  direction: '', directionLabel: '',
  vehicleNumber: '', boardingStop: '', alightingStop: '', description: '',
  passenger_name: '', phone: '', email: '',
};

function validateContact(form) {
  const errors = {};
  if (!form.passenger_name?.trim()) errors.passenger_name = '請輸入姓名';
  if (!form.phone?.trim()) errors.phone = '請輸入聯絡電話';
  if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) {
    errors.email = '電子信箱格式不正確';
  }
  return errors;
}

/**
 * 共用申訴／申請表單元件
 * 公車服務問題（CP）與低地板公車申請（LB）共用此表單，
 * 僅透過 props 區分案件類型、類別、標題與文案。
 * 案件代號產生規則（CP/LB → generateCaseNumber）完全不變。
 */
export default function ReportProblemForm({
  caseType,        // 'CP' | 'LB'
  categories,      // 類別陣列
  title,           // 頁面標題
  subtitle,        // 頁面副標
  Icon,            // 標題 icon 元件
  iconColor,       // icon 顏色 class
  iconBg,          // icon 背景 class
  submitLabel,     // 送出按鈕文字
  successTitle,    // 成功 dialog 標題
}) {
  const { isElderly } = useElderlyMode();
  const { routes, loading: loadingRoutes } = useServiceRoutes();

  const [form, setForm] = useState(EMPTY_FORM);
  const {stops:routeStops,loading:loadingStops,error:stopError,retry:retryStops}=useCaseStops(form.route);
  const [errors, setErrors] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [caseNumber, setCaseNumber] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [attachments, setAttachments] = useState([]);
  const addAttachments = files => {try {setAttachments(validateAttachmentSelection([...attachments,...Array.from(files || [])]));} catch(error) {toast.error(error.message);}};

  const updateField = (field, value) => setForm(prev => ({ ...prev, [field]: value }));
  const fieldClass = isElderly ? 'h-14 text-lg' : 'h-11';

  const handleRouteChange = (routeName) => {
    setForm(prev=>({...prev,route:routeName,boardingStop:'',alightingStop:''}));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    if (!form.category) {
      toast.error('請選擇問題類別。');
      return;
    }
    if (!form.description.trim()) {
      toast.error('請填寫詳細說明。');
      return;
    }
    if (!form.date) {
      toast.error('請選擇事件發生日期。');
      return;
    }
    if (!form.time) {
      toast.error('請選擇事件發生時間。');
      return;
    }
    const contactErrors = validateContact(form);
    if (Object.keys(contactErrors).length > 0) {
      setErrors(contactErrors);
      toast.error('請填寫必填的聯絡資訊。');
      return;
    }
    setErrors({});
    setSubmitting(true);
    let uploadedAttachments = [];
    if (attachments.length > 0) {
      try {
        uploadedAttachments = await uploadAttachmentFiles(attachments);
      } catch (err) {
        toast.error(err.message || '附件讀取失敗，請稍後再試。');
        setSubmitting(false);
        return;
      }
    }
    try {
    const { case_number } = await createCustomerCase({
      case_type: caseType,
      case_source: 'manual_form',
      contact_name: form.passenger_name,
      contact_phone: form.phone,
      contact_email: form.email || '',
      route: form.route || '',
      category: form.category,
      description: form.description,
      vehicle_number: form.vehicleNumber,
      boarding_stop: form.boardingStop || '',
      alighting_stop: form.alightingStop || '',
      incident_date: form.date || '',
      incident_time: form.time || '',
      bus_direction: form.direction || '',
      bus_direction_label: form.directionLabel || '',
      attachments: uploadedAttachments,
    });
    setCaseNumber(case_number);
    setSubmitted(true);
    } catch (error) { toast.error(error.message || '案件送出失敗，請稍後再試。'); }
    finally { setSubmitting(false); }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 py-8 md:py-12">
      <Link to="/" className="inline-flex items-center gap-1.5 text-muted-foreground hover:text-foreground mb-6 text-sm">
        <ArrowLeft className="w-4 h-4" /> 返回首頁
      </Link>
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}>
        <div className="flex items-center gap-3 mb-2">
          <div className={cn('w-10 h-10 rounded-xl flex items-center justify-center', iconBg)}>
            <Icon className={cn('w-5 h-5', iconColor)} />
          </div>
          <h1 className={cn('font-extrabold text-foreground', isElderly ? 'text-3xl' : 'text-2xl')}>
            {title}
          </h1>
        </div>
        <p className={cn('text-muted-foreground mb-6', isElderly ? 'text-lg' : 'text-base')}>
          {subtitle}
        </p>
      </motion.div>

      <Card className="rounded-2xl shadow-sm">
        <CardContent className="p-6 md:p-8">
          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Category */}
            <div className="space-y-2">
              <Label className={cn(isElderly && 'text-base')}>問題類別 *</Label>
              <Select value={form.category} onValueChange={v => updateField('category', v)}>
                <SelectTrigger className={cn('rounded-xl', fieldClass)}>
                  <SelectValue placeholder="請選擇類別..." />
                </SelectTrigger>
                <SelectContent>
                  {categories.map(cat => (
                    <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Route & Direction */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className={cn(isElderly && 'text-base')}>搭乘路線</Label>
                <Select value={form.route} onValueChange={handleRouteChange} disabled={loadingRoutes}>
                  <SelectTrigger className={cn('rounded-xl', fieldClass)}>
                    <SelectValue placeholder={loadingRoutes ? '載入路線中...' : '請選擇搭乘路線...'} />
                  </SelectTrigger>
                  <SelectContent>
                    {routes.map(r => (
                      <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <DirectionField
                value={form.direction}
                onChange={v => updateField('direction', v)}
                onLabelChange={v => updateField('directionLabel', v)}
                isElderly={isElderly}
              />
            </div>

            {/* Date & Time */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className={cn(isElderly && 'text-base')}>{caseType === 'LB' ? '預計搭乘日期 *' : '事件日期 *'}</Label>
                <Input type="date" value={form.date} onInput={e => updateField('date', e.target.value)} className={cn('rounded-xl', fieldClass)} />
              </div>
              <div className="space-y-2">
                <Label className={cn(isElderly && 'text-base')}>{caseType === 'LB' ? '預計搭乘時間 *' : '事件時間 *'}</Label>
                <Input type="time" value={form.time} onInput={e => updateField('time', e.target.value)} className={cn('rounded-xl', fieldClass)} />
              </div>
            </div>

            {caseType === 'LB' && <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <StopField key={form.route+"上車站（選填）"} label="上車站（選填）" stops={routeStops} loading={loadingStops} error={stopError} retry={retryStops} value={form.boardingStop} onChange={v=>updateField('boardingStop',v)} isElderly={isElderly}/>
              <StopField key={form.route+"下車站（選填）"} label="下車站（選填）" stops={routeStops} loading={loadingStops} error={stopError} retry={retryStops} value={form.alightingStop} onChange={v=>updateField('alightingStop',v)} isElderly={isElderly}/>
            </div>}

            {/* Vehicle */}
            <div className="space-y-2">
              <Label className={cn(isElderly && 'text-base')}>車號（如知悉）</Label>
              <Input placeholder="例：GD-1042" value={form.vehicleNumber} onChange={e => updateField('vehicleNumber', e.target.value)} className={cn('rounded-xl', fieldClass)} />
            </div>

            {/* Description */}
            <div className="space-y-2">
              <Label className={cn(isElderly && 'text-base')}>詳細說明 *</Label>
              <Textarea
                placeholder="請詳細描述發生的情況..."
                value={form.description}
                onChange={e => updateField('description', e.target.value)}
                className={cn('rounded-xl min-h-[120px]', isElderly && 'text-lg')}
              />
            </div>

            {/* Photo / Video upload (optional) */}
            <div className="space-y-2">
              <Label className={cn(isElderly && 'text-base')}>照片 / 影片（選填）</Label>
              <label onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();addAttachments(e.dataTransfer.files);}} className="border-2 border-dashed border-border rounded-xl p-6 text-center cursor-pointer hover:border-primary/40 transition-colors block">
                <Upload className="w-7 h-7 mx-auto mb-2 text-muted-foreground/40" />
                <p className={cn('text-muted-foreground', isElderly ? 'text-base' : 'text-sm')}>點擊上傳或拖曳檔案至此</p>
                <p className="text-xs text-muted-foreground/60 mt-1">支援 JPG、PNG、GIF、WebP、HEIC、MP4、MOV、WebM、PDF；每檔 10 MB，最多 5 檔、合計 25 MB</p>
                <input
                  type="file"
                  multiple
                  accept=".jpg,.jpeg,.png,.gif,.webp,.heic,.heif,.mp4,.mov,.webm,.pdf"
                  className="hidden"
                  onChange={(e) => {
                    const files = Array.from(e.target.files || []);
                    if (files.length === 0) return;
                    addAttachments(files);
                    e.target.value = '';
                  }}
                />
              </label>
              {attachments.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {attachments.map((file, idx) => (
                    <div key={idx} className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-muted/40 px-2.5 py-1.5">
                      <span className={cn('text-foreground truncate max-w-[160px]', isElderly ? 'text-sm' : 'text-xs')}>{file.name}</span>
                      <button
                        type="button"
                        aria-label={"移除附件 " + file.name}
                        onClick={() => setAttachments(prev => prev.filter((_, i) => i !== idx))}
                        className="text-muted-foreground hover:text-destructive"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Contact */}
            <ContactFields form={form} updateField={updateField} isElderly={isElderly} errors={errors} />

            <Button type="submit" disabled={submitting} className={cn('w-full rounded-xl gap-2', isElderly ? 'h-14 text-lg' : 'h-12')}>
              {submitting ? <Loader2 className="w-5 h-5 animate-spin" /> : <Icon className="w-5 h-5" />}
              {submitting ? '送出中...' : submitLabel}
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Success dialog */}
      <Dialog open={submitted} onOpenChange={(open) => { setSubmitted(open); if (!open) { setForm(EMPTY_FORM); setAttachments([]); } }}>
        <DialogContent className="rounded-2xl max-w-md">
          <DialogHeader className="text-center">
            <div className="w-16 h-16 rounded-full bg-success/10 flex items-center justify-center mx-auto mb-4">
              <CheckCircle className="w-8 h-8 text-success" />
            </div>
            <DialogTitle className={cn('text-center', isElderly ? 'text-2xl' : 'text-xl')}>
              {successTitle}
            </DialogTitle>
            <DialogDescription className="text-center mt-2">
              案件已建立，<strong>請務必記下您的案件編號</strong>，以便日後至「案件追蹤進度」查詢處理狀態。
            </DialogDescription>
          </DialogHeader>
          <div className="bg-warning/10 border border-warning/20 rounded-xl p-4 flex items-center justify-between mt-2">
            <div>
              <p className="text-xs text-amber-700 font-medium">案件編號（請記下此號碼）</p>
              <p className={cn('font-bold text-foreground tracking-widest', isElderly ? 'text-2xl' : 'text-xl')}>{caseNumber}</p>
            </div>
            <Button variant="outline" size="icon" className="rounded-xl border-warning/30" onClick={() => {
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
            setAttachments([]);
          }}>
            完成
          </Button>
        </DialogContent>
      </Dialog>
    </div>
  );
}