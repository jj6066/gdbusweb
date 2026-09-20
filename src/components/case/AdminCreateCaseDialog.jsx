import React, { useState, useEffect } from 'react';
import { Loader2, Plus, X, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button.jsx';
import { Input } from '@/components/ui/input.jsx';
import { Label } from '@/components/ui/label.jsx';
import { Textarea } from '@/components/ui/textarea.jsx';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select.jsx';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog.jsx';
import { cn } from '@/lib/utils.js';
import { useElderlyMode } from '@/lib/ElderlyModeContext.jsx';
// base44 SDK 已移除 - 使用本地模擬層 (see src/api/base44Client.js)
import { useAuth } from '@/lib/AuthContext.jsx';
import { toast } from 'sonner';
// import { createCustomerCase } from '@/lib/createCustomerCase.js'; // 本地版已內建
import { uploadAttachmentFiles } from '@/lib/uploadAttachments.js';

const CASE_TYPE_OPTIONS = [
  { value: 'CP', label: 'CP｜公車服務問題／客訴協助' },
  { value: 'LB', label: 'LB｜低地板公車申請' },
  { value: 'LF', label: 'LF｜遺失物通報' },
  { value: 'RF', label: 'RF｜票卡問題' },
];

const CASE_TYPE_LABELS = {
  CP: '公車服務問題',
  LB: '低地板公車申請',
  LF: '遺失物通報',
  RF: '票卡問題',
};

// 案件追蹤碼前綴依案件類型（CP/LB/LF/RF）
const CASE_NUMBER_RE = /^(CP|LB|LF|RF)-\d{8}-\d{3}$/;

export default function AdminCreateCaseDialog({ open, onOpenChange, onCreated }) {
  const { isElderly } = useElderlyMode();
  const { user } = useAuth();

  const [mode, setMode] = useState('auto'); // 'auto' | 'manual'
  const [form, setForm] = useState({
    case_type: 'CP',
    case_number: '',
    category: '',
    issue_subtype: '',
    contact_name: '',
    contact_phone: '',
    contact_email: '',
    route: '',
    bus_direction: '',
    boarding_stop: '',
    alighting_stop: '',
    incident_date: '',
    incident_time: '',
    description: '',
    note: '',
  });
  const [files, setFiles] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [autoNumber, setAutoNumber] = useState('');
  const [fetchingNumber, setFetchingNumber] = useState(false);

  const fetchNextNumber = async (caseType) => {
    const ct = caseType || form.case_type;
    if (!ct) return;
    setFetchingNumber(true);
    try {
      const res = await base44.functions.invoke('generateCaseNumber', { caseType: ct });
      setAutoNumber(res.data.caseNumber);
    } catch {
      toast.error('無法取得下一個案件編號，請稍後再試。');
    } finally {
      setFetchingNumber(false);
    }
  };

  // 自動模式：依目前選擇的案件類型帶入編號；案件類型變更時重新取得
  useEffect(() => {
    if (open && mode === 'auto') {
      setAutoNumber('');
      fetchNextNumber(form.case_type);
    }
    if (!open) {
      setAutoNumber('');
    }
  }, [open, mode, form.case_type]);

  const set = (k) => (e) => setForm(prev => ({ ...prev, [k]: e.target ? e.target.value : e }));

  const reset = () => {
    setMode('auto');
    setForm({
      case_type: 'CP', case_number: '', category: '', issue_subtype: '',
      contact_name: '', contact_phone: '', contact_email: '', route: '',
      bus_direction: '', boarding_stop: '', alighting_stop: '',
      incident_date: '', incident_time: '', description: '', note: '',
    });
    setFiles([]);
    setAutoNumber('');
  };

  const handleSubmit = async () => {
    if (!form.contact_name.trim()) { toast.error('請填寫聯絡人姓名。'); return; }
    if (!form.contact_phone.trim()) { toast.error('請填寫聯絡電話。'); return; }

    let caseNumberToUse = null;
    if (mode === 'manual') {
      const cn = form.case_number.trim();
      if (!CASE_NUMBER_RE.test(cn)) {
        toast.error('案件編號格式應為 CP-YYYYMMDD-三碼流水號，例如 CP-20260828-001。');
        return;
      }
      caseNumberToUse = cn;
    } else {
      if (!autoNumber) {
        toast.error('正在取得案件編號，請稍候再試。');
        return;
      }
      caseNumberToUse = autoNumber;
    }

    setSubmitting(true);
    try {
      let attachments = [];
      if (files.length > 0) {
        attachments = await uploadAttachmentFiles(files);
      }

      const payload = {
        case_type: form.case_type,
        case_source: 'backend',
        contact_name: form.contact_name.trim(),
        contact_phone: form.contact_phone.trim(),
        contact_email: form.contact_email.trim() || undefined,
        route: form.route.trim() || undefined,
        category: form.category.trim() || undefined,
        issue_subtype: form.issue_subtype.trim() || undefined,
        bus_direction: form.bus_direction.trim() || undefined,
        bus_direction_label: form.bus_direction.trim() || undefined,
        boarding_stop: form.boarding_stop.trim() || undefined,
        alighting_stop: form.alighting_stop.trim() || undefined,
        incident_date: form.incident_date || undefined,
        incident_time: form.incident_time || undefined,
        description: form.description.trim() || undefined,
        note: form.note.trim() || undefined,
        attachments,
        created_by_admin_name: user?.full_name || '後台管理員',
        case_number: caseNumberToUse,
      };

      const result = await createCustomerCase(payload);
      toast.success(`已建立案件 ${result.case_number}`);
      onCreated?.();
      reset();
      onOpenChange(false);
    } catch (err) {
      toast.error(err?.message || '建立案件失敗，請稍後再試。');
    } finally {
      setSubmitting(false);
    }
  };

  const inputH = isElderly ? 'h-12 text-base' : 'h-10';
  const labelCls = cn('font-medium text-foreground', isElderly && 'text-base');
  const noteCls = cn('rounded-lg bg-slate-50 border border-slate-200 p-2.5 leading-relaxed', isElderly ? 'text-sm' : 'text-xs', 'text-muted-foreground');

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!submitting) { onOpenChange(v); if (!v) reset(); } }}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className={cn(isElderly && 'text-xl')}>後台建立案件</DialogTitle>
          <DialogDescription>手動新增客服案件，案件來源將標記為「後台建立」。</DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {/* 案件類型 */}
          <div className="space-y-1.5">
            <Label className={labelCls}>案件類型 *</Label>
            <Select value={form.case_type} onValueChange={(v) => setForm(prev => ({ ...prev, case_type: v }))}>
              <SelectTrigger className={cn('rounded-xl', inputH)}><SelectValue /></SelectTrigger>
              <SelectContent>
                {CASE_TYPE_OPTIONS.map(o => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
              </SelectContent>
            </Select>
            <div className={noteCls}>
              案件類型固定代碼，請依案件類型選擇。<br/>
              CP = 公車服務問題／客訴協助<br/>
              LB = 低地板公車申請<br/>
              LF = 遺失物通報<br/>
              RF = 票卡問題
            </div>
            <div className="space-y-1">
              <Label className={cn('text-xs text-muted-foreground', isElderly && 'text-sm')}>案件類型中文標籤（自動帶入，唯讀）</Label>
              <Input readOnly value={CASE_TYPE_LABELS[form.case_type] || ''} className={cn('rounded-xl bg-slate-50', inputH)} />
            </div>
          </div>

          {/* 案件編號 */}
          <div className="space-y-1.5">
            <Label className={labelCls}>案件編號</Label>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setMode('auto')}
                className={cn(
                  'flex-1 rounded-xl border px-3 py-2 font-medium transition-colors',
                  isElderly ? 'text-base' : 'text-sm',
                  mode === 'auto' ? 'bg-primary text-primary-foreground border-primary' : 'bg-white border-slate-300 text-slate-700 hover:border-primary'
                )}
              >
                自動產生（接續當日最大流水號）
              </button>
              <button
                type="button"
                onClick={() => setMode('manual')}
                className={cn(
                  'flex-1 rounded-xl border px-3 py-2 font-medium transition-colors',
                  isElderly ? 'text-base' : 'text-sm',
                  mode === 'manual' ? 'bg-primary text-primary-foreground border-primary' : 'bg-white border-slate-300 text-slate-700 hover:border-primary'
                )}
              >
                手動輸入
              </button>
            </div>
            {mode === 'auto' && (
              <div className="flex gap-2">
                <Input
                  readOnly
                  value={autoNumber || (fetchingNumber ? '取得中...' : '')}
                  placeholder="取得中..."
                  className={cn('rounded-xl bg-slate-50', inputH)}
                />
                <Button type="button" variant="outline" onClick={fetchNextNumber} disabled={fetchingNumber} className="rounded-xl shrink-0 gap-1.5">
                  {fetchingNumber ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
                  重新取得
                </Button>
              </div>
            )}
            {mode === 'manual' && (
              <Input
                placeholder={`例：${form.case_type}-20260828-001`}
                value={form.case_number}
                onChange={set('case_number')}
                className={cn('rounded-xl', inputH)}
              />
            )}
            <p className="text-xs text-muted-foreground">
              {mode === 'manual'
                ? '格式：{CP|LB|LF|RF}-YYYYMMDD-三碼流水號，前綴依案件類型。若已存在將阻止建立。'
                : `案件追蹤碼前綴依案件類型（目前：${form.case_type}），接續今日該類型最大流水號 + 1。`}
            </p>
          </div>

          {/* 案件來源 */}
          <div className="space-y-1.5">
            <Label className={labelCls}>案件來源</Label>
            <Input readOnly value="backend｜後台建立" className={cn('rounded-xl bg-slate-50', inputH)} />
            <div className={noteCls}>
              manual_form = 前台手動表單<br/>
              ai_chat = 小港 AI 對話<br/>
              backend = 後台建立（後台新增案件固定為此來源）
            </div>
          </div>

          {/* 聯絡資訊 */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label className={labelCls}>聯絡人姓名 *</Label>
              <Input value={form.contact_name} onChange={set('contact_name')} className={cn('rounded-xl', inputH)} />
            </div>
            <div className="space-y-1.5">
              <Label className={labelCls}>聯絡電話 *</Label>
              <Input value={form.contact_phone} onChange={set('contact_phone')} className={cn('rounded-xl', inputH)} />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label className={labelCls}>Email（選填）</Label>
              <Input type="email" value={form.contact_email} onChange={set('contact_email')} className={cn('rounded-xl', inputH)} />
            </div>
          </div>

          {/* 問題分類 */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label className={labelCls}>問題分類（選填）</Label>
              <Input value={form.category} onChange={set('category')} placeholder="例：駕駛服務態度" className={cn('rounded-xl', inputH)} />
            </div>
            <div className="space-y-1.5">
              <Label className={labelCls}>問題子類型（選填）</Label>
              <Input value={form.issue_subtype} onChange={set('issue_subtype')} placeholder="例：未依規定停靠" className={cn('rounded-xl', inputH)} />
            </div>
          </div>

          {/* 路線資訊 */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label className={labelCls}>路線（選填）</Label>
              <Input value={form.route} onChange={set('route')} placeholder="例：紅57" className={cn('rounded-xl', inputH)} />
            </div>
            <div className="space-y-1.5">
              <Label className={labelCls}>方向（選填）</Label>
              <Input value={form.bus_direction} onChange={set('bus_direction')} placeholder="例：往鼓山輪渡站" className={cn('rounded-xl', inputH)} />
            </div>
            <div className="space-y-1.5">
              <Label className={labelCls}>上車站（選填）</Label>
              <Input value={form.boarding_stop} onChange={set('boarding_stop')} className={cn('rounded-xl', inputH)} />
            </div>
            <div className="space-y-1.5">
              <Label className={labelCls}>下車站（選填）</Label>
              <Input value={form.alighting_stop} onChange={set('alighting_stop')} className={cn('rounded-xl', inputH)} />
            </div>
          </div>

          {/* 發生時間 */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label className={labelCls}>發生日期（選填）</Label>
              <Input type="date" value={form.incident_date} onChange={set('incident_date')} className={cn('rounded-xl', inputH)} />
            </div>
            <div className="space-y-1.5">
              <Label className={labelCls}>發生時間（選填）</Label>
              <Input type="time" value={form.incident_time} onChange={set('incident_time')} className={cn('rounded-xl', inputH)} />
            </div>
          </div>

          {/* 事件描述 */}
          <div className="space-y-1.5">
            <Label className={labelCls}>事件描述（選填）</Label>
            <Textarea value={form.description} onChange={set('description')} rows={3} className={cn('rounded-xl', isElderly && 'text-base')} />
          </div>

          {/* 內部備註 */}
          <div className="space-y-1.5">
            <Label className={labelCls}>內部備註（選填）</Label>
            <Textarea value={form.note} onChange={set('note')} rows={2} placeholder="承辦人員內部處理紀錄" className={cn('rounded-xl', isElderly && 'text-base')} />
          </div>

          {/* 附件 */}
          <div className="space-y-1.5">
            <Label className={labelCls}>附件（選填）</Label>
            <Input
              type="file"
              multiple
              onChange={(e) => setFiles(Array.from(e.target.files || []))}
              className={cn('rounded-xl', inputH)}
            />
            {files.length > 0 && (
              <p className="text-xs text-muted-foreground">已選擇 {files.length} 個檔案</p>
            )}
          </div>
        </div>

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={submitting} className="rounded-xl">
            <X className="w-4 h-4" /> 取消
          </Button>
          <Button onClick={handleSubmit} disabled={submitting} className="rounded-xl gap-2">
            {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
            {submitting ? '建立中...' : '建立案件'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}