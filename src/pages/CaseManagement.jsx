import React, { useState, useEffect, useCallback } from 'react';
import { ClipboardList, Search, Loader2, ShieldAlert, ArrowLeft, Filter, Plus } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Input } from '@/components/ui/input.jsx';
import { Button } from '@/components/ui/button.jsx';
import { Card, CardContent } from '@/components/ui/card.jsx';
import { Badge } from '@/components/ui/badge.jsx';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select.jsx';
import { cn } from '@/lib/utils.js';
import { useAuth } from '@/lib/AuthContext.jsx';
import { useElderlyMode } from '@/lib/ElderlyModeContext.jsx';
import { base44 } from '@/api/base44Client.js';
import CaseProcessingPanel from '@/components/case/CaseProcessingPanel.jsx';
import AdminCreateCaseDialog from '@/components/case/AdminCreateCaseDialog.jsx';

const SOURCE_LABELS = {
  manual_form: '前台表單',
  ai_chat: '小港 AI',
  backend: '後台建立',
};
const SOURCE_COLORS = {
  manual_form: 'bg-slate-100 text-slate-600',
  ai_chat: 'bg-purple-100 text-purple-700',
  backend: 'bg-amber-100 text-amber-700',
};

const STATUS_OPTIONS = ['全部狀態', '已收到案件', '處理中', '已回覆', '已結案'];
const TYPE_OPTIONS = ['全部類型', 'CP', 'LB', 'LF', 'RF'];
const TYPE_LABELS = { CP: '申訴投訴', LB: '低地板申請', LF: '失物招領', RF: '票卡扣款' };
const STATUS_COLORS = {
  '已收到案件': 'bg-blue-100 text-blue-700',
  '處理中': 'bg-amber-100 text-amber-700',
  '已回覆': 'bg-emerald-100 text-emerald-700',
  '已結案': 'bg-gray-100 text-gray-700',
};

export default function CaseManagement() {
  const { user } = useAuth();
  const { isElderly } = useElderlyMode();

  const [cases, setCases] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('全部狀態');
  const [typeFilter, setTypeFilter] = useState('全部類型');
  const [selected, setSelected] = useState(null);
  const [createOpen, setCreateOpen] = useState(false);

  const loadCases = useCallback(async () => {
    setLoading(true);
    try {
      const list = await base44.entities.ServiceCase.list('-created_date', 100);
      setCases(list || []);
    } catch (err) {
      setCases([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadCases(); }, [loadCases]);

  // 權限限制：僅管理者可進入案件處理頁
  if (user && user.role !== 'admin') {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center">
        <ShieldAlert className="w-12 h-12 mx-auto mb-4 text-destructive/60" />
        <h1 className={cn('font-bold text-foreground', isElderly ? 'text-2xl' : 'text-xl')}>無存取權限</h1>
        <p className={cn('text-muted-foreground mt-2', isElderly ? 'text-base' : 'text-sm')}>
          案件處理頁面僅限後台管理者使用。
        </p>
        <Link to="/">
          <Button variant="outline" className="rounded-xl mt-6">返回首頁</Button>
        </Link>
      </div>
    );
  }

  const filtered = cases.filter(c => {
    const matchSearch = !search ||
      c.case_number?.toLowerCase().includes(search.toLowerCase()) ||
      c.contact_phone?.includes(search) ||
      c.contact_name?.includes(search);
    const matchStatus = statusFilter === '全部狀態' || c.status === statusFilter;
    const matchType = typeFilter === '全部類型' || c.case_type === typeFilter;
    return matchSearch && matchStatus && matchType;
  });

  const handleUpdated = (updated) => {
    setCases(prev => prev.map(c => c.id === updated.id ? { ...c, ...updated } : c));
    setSelected(prev => prev?.id === updated.id ? { ...prev, ...updated } : prev);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 md:py-12">
      <Link to="/" className="inline-flex items-center gap-1.5 text-muted-foreground hover:text-foreground mb-6 text-sm">
        <ArrowLeft className="w-4 h-4" /> 返回首頁
      </Link>

      <div className="flex items-center justify-between gap-3 mb-6">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
            <ClipboardList className="w-5 h-5 text-primary" />
          </div>
          <div>
            <h1 className={cn('font-extrabold text-foreground', isElderly ? 'text-3xl' : 'text-2xl')}>案件處理後台</h1>
            <p className={cn('text-muted-foreground', isElderly ? 'text-base' : 'text-sm')}>查看案件、附件，並更新處理狀態與回覆。</p>
          </div>
        </div>
        <Button onClick={() => setCreateOpen(true)} className="rounded-xl gap-2 shrink-0">
          <Plus className="w-4 h-4" /> 新增案件
        </Button>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3 mb-6">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="搜尋案件編號、姓名或電話..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className={cn('pl-10 rounded-xl', isElderly ? 'h-12 text-base' : 'h-10')}
          />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className={cn('rounded-xl sm:w-40', isElderly ? 'h-12 text-base' : 'h-10')}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {STATUS_OPTIONS.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={typeFilter} onValueChange={setTypeFilter}>
          <SelectTrigger className={cn('rounded-xl sm:w-40', isElderly ? 'h-12 text-base' : 'h-10')}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {TYPE_OPTIONS.map(t => <SelectItem key={t} value={t}>{t === '全部類型' ? t : `${t} ${TYPE_LABELS[t] || ''}`}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Case list */}
        <div className="lg:col-span-1 space-y-2 lg:max-h-[70vh] lg:overflow-y-auto lg:pr-1">
          {loading ? (
            <div className="flex items-center justify-center py-16">
              <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-16 text-muted-foreground">
              <ClipboardList className="w-10 h-10 mx-auto mb-2 opacity-30" />
              <p className={isElderly ? 'text-base' : 'text-sm'}>查無符合條件的案件。</p>
            </div>
          ) : (
            filtered.map(c => (
              <button
                key={c.id}
                onClick={() => setSelected(c)}
                className={cn(
                  'w-full text-left rounded-xl border p-3 transition-colors',
                  selected?.id === c.id
                    ? 'border-primary bg-primary/5'
                    : 'border-border bg-card hover:border-primary/40'
                )}
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className={cn('font-bold text-foreground truncate', isElderly ? 'text-base' : 'text-sm')}>{c.case_number}</span>
                  <Badge className={cn('rounded-full shrink-0', STATUS_COLORS[c.status] || 'bg-muted text-muted-foreground')}>
                    {c.status}
                  </Badge>
                </div>
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <span>{c.case_type_label || TYPE_LABELS[c.case_type] || c.case_type}</span>
                  {c.category && <span>・{c.category}</span>}
                  {c.case_source && (
                    <span className={cn('rounded-full px-1.5 py-0.5 text-[10px] font-medium', SOURCE_COLORS[c.case_source] || 'bg-slate-100 text-slate-600')}>
                      {SOURCE_LABELS[c.case_source] || c.case_source}
                    </span>
                  )}
                </div>
                <p className="text-xs text-muted-foreground mt-1 truncate">
                  {c.contact_name || '—'}・{c.contact_phone || ''}
                </p>
                {c.attachments?.length > 0 && (
                  <p className="text-xs text-primary mt-1">📎 {c.attachments.length} 個附件</p>
                )}
              </button>
            ))
          )}
        </div>

        {/* Processing panel */}
        <div className="lg:col-span-2">
          {selected ? (
            <Card className="rounded-2xl sticky top-4">
              <CardContent className="p-6">
                <CaseProcessingPanel
                  caseData={selected}
                  onUpdated={handleUpdated}
                  isElderly={isElderly}
                />
              </CardContent>
            </Card>
          ) : (
            <div className="text-center py-24 text-muted-foreground border-2 border-dashed border-border rounded-2xl">
              <ClipboardList className="w-12 h-12 mx-auto mb-3 opacity-30" />
              <p className={isElderly ? 'text-base' : 'text-sm'}>請由左側選擇案件以查看詳情與附件並進行處理。</p>
            </div>
          )}
        </div>
      </div>

      <AdminCreateCaseDialog open={createOpen} onOpenChange={setCreateOpen} onCreated={loadCases} />
    </div>
  );
}