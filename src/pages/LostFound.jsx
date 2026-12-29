import React, { useState } from 'react';
import { PackageSearch, Search, Phone, CheckCircle, ArrowLeft, Copy, Loader2, AlertCircle, Upload, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Input } from '@/components/ui/input.jsx';
import { Button } from '@/components/ui/button.jsx';
import { Card, CardContent } from '@/components/ui/card.jsx';
import { Badge } from '@/components/ui/badge.jsx';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select.jsx';
import { Textarea } from '@/components/ui/textarea.jsx';
import { Label } from '@/components/ui/label.jsx';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog.jsx';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs.jsx';
import { useElderlyMode } from '@/lib/ElderlyModeContext.jsx';
import { cn } from '@/lib/utils.js';
import { motion } from 'framer-motion';
import { itemTypes, lfCategories } from '@/lib/sampleData.js';
import { toast } from 'sonner';
import { useServiceRoutes } from '@/hooks/useCaseStops.js';
import ContactFields from '@/components/forms/ContactFields.jsx';
import { createCustomerCase } from '@/lib/createCustomerCase.js';
import { uploadAttachmentFiles, validateAttachmentSelection } from '@/lib/uploadAttachments.js';
import DirectionField from '@/components/forms/DirectionField.jsx';

const lostItems = []; // No published inventory source is connected yet.
const FALLBACK_IMAGE = 'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=400&h=400&fit=crop';

export default function LostFound() {
  const { isElderly } = useElderlyMode();
  const { routes, loading: loadingRoutes } = useServiceRoutes();

  const [typeFilter, setTypeFilter] = useState('全部類別');
  const [routeFilter, setRouteFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  const filtered = lostItems.filter(item => {
    const matchType = typeFilter === '全部類別' || item.type === typeFilter;
    const matchRoute = routeFilter === 'all' || item.route === routeFilter;
    const matchSearch = !searchQuery || item.item.toLowerCase().includes(searchQuery.toLowerCase()) || item.description.toLowerCase().includes(searchQuery.toLowerCase());
    return matchType && matchRoute && matchSearch && !item.claimed;
  });

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 md:py-12">
      <Link to="/" className="inline-flex items-center gap-1.5 text-muted-foreground hover:text-foreground mb-6 text-sm">
        <ArrowLeft className="w-4 h-4" /> 返回首頁
      </Link>
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}>
        <div className="flex items-center gap-3 mb-2">
          <div className="w-10 h-10 rounded-xl bg-purple-500/10 flex items-center justify-center">
            <PackageSearch className="w-5 h-5 text-purple-600" />
          </div>
          <h1 className={cn("font-extrabold text-foreground", isElderly ? "text-3xl" : "text-2xl")}>失物招領</h1>
        </div>
        <p className={cn("text-muted-foreground mb-6", isElderly ? "text-lg" : "text-base")}>
          登記您的失物資訊，或聯絡客服詢問拾獲情形。
        </p>
      </motion.div>

      {/* 保管聲明 */}
      <div className="mb-6 rounded-2xl border border-amber-200 bg-amber-50/80 p-5 shadow-sm">
        <div className="flex items-start gap-3">
          <AlertCircle className="mt-0.5 h-5 w-5 text-amber-600 shrink-0" />
          <div>
            <h2 className={cn("font-bold text-slate-900", isElderly ? "text-lg" : "text-base")}>失物招領保管聲明</h2>
            <p className={cn("mt-1.5 leading-7 text-slate-700", isElderly ? "text-base" : "text-sm")}>
              港都客運拾獲之遺失物，將由本公司協助代為保管及管理 3 個月。若自拾獲日起超過 3 個月仍無人認領，港都客運得依相關規定自行處理該物品，乘客不得異議。請遺失物品之乘客儘早與本公司聯繫並完成認領程序。
            </p>
          </div>
        </div>
      </div>

      <Tabs defaultValue="report" className="space-y-6">
        <TabsList className="rounded-xl">
          <TabsTrigger value="search" className="rounded-lg">搜尋招領物品</TabsTrigger>
          <TabsTrigger value="report" className="rounded-lg">登記失物</TabsTrigger>
        </TabsList>

        <TabsContent value="search" className="space-y-6">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
              <Input
                placeholder="搜尋物品..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className={cn("pl-11 rounded-xl", isElderly ? "h-13 text-lg" : "h-11")}
              />
            </div>
            <Select value={typeFilter} onValueChange={setTypeFilter}>
              <SelectTrigger className={cn("rounded-xl w-full sm:w-44", isElderly ? "h-13 text-lg" : "h-11")}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {itemTypes.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
              </SelectContent>
            </Select>

          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
            {filtered.length === 0 ? (
              <div className="col-span-full text-center py-16 text-muted-foreground">
                <PackageSearch className="w-12 h-12 mx-auto mb-3 opacity-30" />
                <p className={isElderly ? "text-lg" : "text-base"}>目前尚未提供線上拾獲物品清單。</p><a href="tel:+88673661986" className="text-primary underline">請致電 (07)366-1986 查詢，或使用「登記失物」通報。</a>
              </div>
            ) : (
              filtered.map(item => (
                <Card key={item.id} className="rounded-2xl hover:shadow-lg transition-shadow overflow-hidden">
                  <img
                    src={item.image_url || FALLBACK_IMAGE}
                    alt={item.item}
                    className="w-full aspect-square object-cover"
                  />
                  <CardContent className="p-3 md:p-4">
                    <h3 className={cn("font-semibold text-foreground leading-tight", isElderly ? "text-base" : "text-sm")}>{item.item}</h3>
                    <p className={cn("text-muted-foreground mt-1 line-clamp-2", isElderly ? "text-sm" : "text-xs")}>{item.description}</p>
                    <div className="mt-3 flex items-center gap-1.5 text-primary">
                      <Phone className="w-3.5 h-3.5 shrink-0" />
                      <span className={cn("leading-tight", isElderly ? "text-sm" : "text-xs")}>07-366-1986</span>
                    </div>
                  </CardContent>
                </Card>
              ))
            )}
          </div>
        </TabsContent>

        <TabsContent value="report">
          <Card className="rounded-2xl">
            <CardContent className="p-6 md:p-8">
              <ReportLostForm isElderly={isElderly} routes={routes} loadingRoutes={loadingRoutes} />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

function ReportLostForm({ isElderly, routes, loadingRoutes }) {
  const EMPTY = { item: '', type: '', category: '', route: '', direction: '', directionLabel: '', date: '', time: '', location: '', description: '', passenger_name: '', phone: '', email: '' };
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [caseNumber, setCaseNumber] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [attachments, setAttachments] = useState([]);
  const addAttachments = files => {try {setAttachments(validateAttachmentSelection([...attachments,...Array.from(files || [])]));} catch(error) {toast.error(error.message);}};

  const update = (k, v) => setForm(p => ({ ...p, [k]: v }));
  const fieldClass = isElderly ? "h-13 text-lg" : "h-11";

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    if (!form.item || !form.description) {
      toast.error('請填寫物品名稱及描述。');
      return;
    }
    if (!form.date) {
      toast.error('請選擇遺失日期。');
      return;
    }
    if (!form.time) {
      toast.error('請選擇遺失時間。');
      return;
    }
    const contactErrors = {};
    if (!form.passenger_name?.trim()) contactErrors.passenger_name = '請輸入姓名';
    if (!form.phone?.trim()) contactErrors.phone = '請輸入聯絡電話';
    if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) contactErrors.email = '電子信箱格式不正確';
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
      case_type: 'LF',
      case_source: 'manual_form',
      contact_name: form.passenger_name,
      contact_phone: form.phone,
      contact_email: form.email || '',
      route: form.route || '',
      bus_direction: form.direction || '',
      bus_direction_label: form.directionLabel || '',
      category: form.category || form.type || '遺失物通報',
      description: `物品：${form.item}。${form.description}`,
      incident_date: form.date || '',
      incident_time: form.time || '',
      boarding_stop: form.location || '',
      lost_item_name: form.item || '',
      lost_item_feature: form.description || '',
      attachments: uploadedAttachments,
    });
    setCaseNumber(case_number);
    setSubmitted(true);
    } catch (error) { toast.error(error.message || '案件送出失敗，請稍後再試。'); }
    finally { setSubmitting(false); }
  };

  return (
    <>
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* LF 問題類別 */}
        <div className="space-y-2">
          <Label className={cn(isElderly && "text-base")}>通報類別</Label>
          <Select value={form.category} onValueChange={v => update('category', v)}>
            <SelectTrigger className={cn("rounded-xl", fieldClass)}><SelectValue placeholder="請選擇類別..." /></SelectTrigger>
            <SelectContent>
              {lfCategories.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label className={cn(isElderly && "text-base")}>物品名稱 *</Label>
            <Input placeholder="例：黑色皮夾" value={form.item} onChange={e => update('item', e.target.value)} className={cn("rounded-xl", fieldClass)} />
          </div>
          <div className="space-y-2">
            <Label className={cn(isElderly && "text-base")}>物品類別</Label>
            <Select value={form.type} onValueChange={v => update('type', v)}>
              <SelectTrigger className={cn("rounded-xl", fieldClass)}><SelectValue placeholder="請選擇類別..." /></SelectTrigger>
              <SelectContent>
                {itemTypes.filter(t => t !== '全部類別').map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label className={cn(isElderly && "text-base")}>搭乘路線</Label>
            <Select value={form.route} onValueChange={v => update('route', v)} disabled={loadingRoutes}>
              <SelectTrigger className={cn("rounded-xl", fieldClass)}><SelectValue placeholder={loadingRoutes ? "載入路線中..." : "請選擇搭乘路線..."} /></SelectTrigger>
              <SelectContent>
                {routes.map(r => <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <DirectionField
            value={form.direction}
            onChange={v => update('direction', v)}
            onLabelChange={v => update('directionLabel', v)}
            isElderly={isElderly}
          />
          <div className="space-y-2">
            <Label className={cn(isElderly && "text-base")}>遺失日期 *</Label>
            <Input type="date" value={form.date} onInput={e => update('date', e.target.value)} className={cn("rounded-xl", fieldClass)} />
          </div>
          <div className="space-y-2">
            <Label className={cn(isElderly && "text-base")}>遺失時間 *</Label>
            <Input type="time" value={form.time} onInput={e => update('time', e.target.value)} className={cn("rounded-xl", fieldClass)} />
          </div>
        </div>
        <div className="space-y-2">
          <Label className={cn(isElderly && "text-base")}>您認為遺落的位置</Label>
          <Input placeholder="例：後門附近的座位" value={form.location} onChange={e => update('location', e.target.value)} className={cn("rounded-xl", fieldClass)} />
        </div>
        <div className="space-y-2">
          <Label className={cn(isElderly && "text-base")}>物品描述 *</Label>
          <Textarea placeholder="請詳細描述物品特徵…" value={form.description} onChange={e => update('description', e.target.value)} className={cn("rounded-xl", isElderly && "text-lg")} />
        </div>

        {/* Photo / Video upload (optional) */}
        <div className="space-y-2">
          <Label className={cn(isElderly && "text-base")}>照片 / 影片（選填）</Label>
          <label onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();addAttachments(e.dataTransfer.files);}} className="border-2 border-dashed border-border rounded-xl p-6 text-center cursor-pointer hover:border-primary/40 transition-colors block">
            <Upload className="w-7 h-7 mx-auto mb-2 text-muted-foreground/40" />
            <p className={cn("text-muted-foreground", isElderly ? "text-base" : "text-sm")}>點擊上傳或拖曳檔案至此</p>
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
                  <span className={cn("text-foreground truncate max-w-[160px]", isElderly ? "text-sm" : "text-xs")}>{file.name}</span>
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
        <ContactFields form={form} updateField={update} isElderly={isElderly} errors={errors} />

        <Button type="submit" disabled={submitting} className={cn("w-full rounded-xl gap-2", isElderly ? "h-14 text-lg" : "h-12")}>
          {submitting ? <Loader2 className="w-5 h-5 animate-spin" /> : <CheckCircle className="w-5 h-5" />}
          {submitting ? '送出中...' : '送出登記'}
        </Button>
      </form>

      <Dialog open={submitted} onOpenChange={(open) => { setSubmitted(open); if (!open) { setForm({ item: '', type: '', category: '', route: '', direction: '', directionLabel: '', date: '', time: '', location: '', description: '', passenger_name: '', phone: '', email: '' }); setAttachments([]); } }}>
        <DialogContent className="rounded-2xl max-w-md">
          <DialogHeader className="text-center">
            <div className="w-16 h-16 rounded-full bg-emerald-100 flex items-center justify-center mx-auto mb-4">
              <CheckCircle className="w-8 h-8 text-emerald-600" />
            </div>
            <DialogTitle className={cn("text-center", isElderly ? "text-2xl" : "text-xl")}>失物登記已送出！</DialogTitle>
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
            setForm({ item: '', type: '', category: '', route: '', direction: '', directionLabel: '', date: '', time: '', location: '', description: '', passenger_name: '', phone: '', email: '' });
            setAttachments([]);
          }}>
            完成
          </Button>
        </DialogContent>
      </Dialog>
    </>
  );
}