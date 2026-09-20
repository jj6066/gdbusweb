import React, { useState, useEffect } from 'react';
import { ClipboardList, Search, ArrowLeft, Loader2, Calendar, Tag, Route, StickyNote, UserCircle, CreditCard, Navigation, HelpCircle } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { Input } from '@/components/ui/input.jsx';
import { Button } from '@/components/ui/button.jsx';
import { Card, CardContent } from '@/components/ui/card.jsx';
import { Badge } from '@/components/ui/badge.jsx';
import { useElderlyMode } from '@/lib/ElderlyModeContext.jsx';
import { cn } from '@/lib/utils.js';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';
import { base44 } from '@/api/base44Client.js';
import { maskCaseForPublic } from '@/lib/maskSensitive.js';
import CaseProgressBar from '@/components/track/CaseProgressBar.jsx';
import ForgotCaseId from '@/components/track/ForgotCaseId.jsx';

const STATUS_COLORS = {
  '已收到案件': 'bg-blue-100 text-blue-700',
  '處理中': 'bg-amber-100 text-amber-700',
  '已回覆': 'bg-emerald-100 text-emerald-700',
  '已結案': 'bg-gray-100 text-gray-700',
};

const TYPE_LABELS = {
  CP: '申訴投訴',
  LB: '低地板公車申請',
  LF: '失物招領',
  RF: '票卡扣款問題',
};

const SOURCE_LABELS = {
  manual_form: '手動表單',
  ai_chat: 'AI 對話',
};

export default function TrackCase() {
  const { isElderly } = useElderlyMode();
  const [searchParams] = useSearchParams();
  const initialCase = searchParams.get('case') || '';
  const forgotParam = searchParams.get('forgot');

  const [activeTab, setActiveTab] = useState(forgotParam === '1' ? 'forgot' : 'track'); // 'track' | 'forgot'
  const [caseId, setCaseId] = useState(initialCase);
  const [contact, setContact] = useState('');

  const [result, setResult] = useState(null);
  const [notFound, setNotFound] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSearch = async (overrideId) => {
    const trimmedId = (overrideId || caseId).trim();
    if (!trimmedId) {
      toast.error('請輸入案件編號。');
      return;
    }
    setLoading(true);
    setResult(null);
    setNotFound(false);

    const byId = await base44.entities.ServiceCase.filter({ case_number: trimmedId });

    if (byId.length > 0) {
      setResult(maskCaseForPublic(byId[0]));
      setLoading(false);
      return;
    }

    if (contact.trim()) {
      const byPhone = await base44.entities.ServiceCase.filter({ contact_phone: contact.trim() });
      const matched = byPhone.find(c => c.case_number.toLowerCase() === trimmedId.toLowerCase());
      if (matched) {
        setResult(maskCaseForPublic(matched));
        setLoading(false);
        return;
      }
    } else {
      toast.info('查無此案件編號，請同時輸入電話以進一步比對。');
    }

    setNotFound(true);
    setLoading(false);
  };

  useEffect(() => {
    if (initialCase) handleSearch(initialCase);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // 依網址 ?forgot=1 自動切換到「忘記案件編號」分頁
  useEffect(() => {
    setActiveTab(forgotParam === '1' ? 'forgot' : 'track');
  }, [forgotParam]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleKeyDown = (e) => {
    if (e.key === 'Enter') handleSearch();
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return '—';
    return new Date(dateStr).toLocaleDateString('zh-TW', { year: 'numeric', month: '2-digit', day: '2-digit' });
  };

  const getDisplayName = (c) => {
    if (!c.contact_name) return null;
    const surname = c.contact_name.charAt(0);
    return `${surname}先生／小姐`;
  };

  const CARD_REG_LABELS = {
    anonymous: '無記名卡',
    registered: '記名卡',
    unknown: '不確定',
  };

  const textBase = isElderly ? 'text-lg' : 'text-base';
  const inputH = isElderly ? 'h-14 text-lg' : 'h-12';

  return (
    <div className="max-w-3xl mx-auto px-4 py-8 md:py-12">
      <Link to="/" className="inline-flex items-center gap-1.5 text-muted-foreground hover:text-foreground mb-6 text-sm">
        <ArrowLeft className="w-4 h-4" /> 返回首頁
      </Link>
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}>
        <div className="flex items-center gap-3 mb-2">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 flex items-center justify-center">
            <ClipboardList className="w-5 h-5 text-emerald-600" />
          </div>
          <h1 className={cn("font-extrabold text-foreground", isElderly ? "text-3xl" : "text-2xl")}>
            案件查詢追蹤
          </h1>
        </div>
        <p className={cn("text-muted-foreground mb-6", textBase)}>
          請輸入案件編號以查詢目前的處理狀態。
        </p>
      </motion.div>

      {/* Tab switcher */}
      <div className="flex gap-1 p-1 bg-slate-100 rounded-xl mb-6">
        <button
          onClick={() => setActiveTab('track')}
          className={cn(
            'flex-1 flex items-center justify-center gap-2 rounded-lg py-2.5 font-semibold transition-colors',
            isElderly ? 'text-base' : 'text-sm',
            activeTab === 'track'
              ? 'bg-white text-foreground shadow-sm'
              : 'text-muted-foreground hover:text-foreground'
          )}
        >
          <Search className="w-4 h-4" />
          我知道案件編號
        </button>
        <button
          onClick={() => setActiveTab('forgot')}
          className={cn(
            'flex-1 flex items-center justify-center gap-2 rounded-lg py-2.5 font-semibold transition-colors',
            isElderly ? 'text-base' : 'text-sm',
            activeTab === 'forgot'
              ? 'bg-white text-foreground shadow-sm'
              : 'text-muted-foreground hover:text-foreground'
          )}
        >
          <HelpCircle className="w-4 h-4" />
          忘記案件編號
        </button>
      </div>

      <AnimatePresence mode="wait">
        {activeTab === 'track' ? (
          <motion.div key="track" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            {/* Search card */}
            <Card className="rounded-2xl shadow-sm mb-8">
              <CardContent className="p-6">
                <div className="space-y-4">
                  <div className="space-y-2">
                    <label className={cn("font-medium text-foreground", isElderly && "text-base")}>案件編號 *</label>
                    <Input
                      placeholder="例：CP-20260615-001"
                      value={caseId}
                      onChange={e => setCaseId(e.target.value)}
                      onKeyDown={handleKeyDown}
                      className={cn("rounded-xl", inputH)}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className={cn("font-medium text-foreground", isElderly && "text-base")}>電話（選填，協助比對身份）</label>
                    <Input
                      placeholder="您登記的聯絡電話"
                      value={contact}
                      onChange={e => setContact(e.target.value)}
                      onKeyDown={handleKeyDown}
                      className={cn("rounded-xl", inputH)}
                    />
                  </div>
                  <Button
                    onClick={() => handleSearch()}
                    disabled={loading}
                    className={cn("w-full rounded-xl gap-2", isElderly ? "h-14 text-lg" : "h-12")}
                  >
                    {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Search className="w-5 h-5" />}
                    {loading ? '查詢中...' : '查詢'}
                  </Button>
                  <button
                    onClick={() => setActiveTab('forgot')}
                    className={cn('text-primary hover:underline font-medium text-center w-full', isElderly ? 'text-base' : 'text-sm')}
                  >
                    忘記案件編號？點此用其他方式查詢
                  </button>
                </div>
              </CardContent>
            </Card>

            {/* Not found */}
            <AnimatePresence>
              {notFound && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="text-center py-12">
                  <ClipboardList className="w-12 h-12 mx-auto mb-3 text-muted-foreground/30" />
                  <p className={cn("text-muted-foreground", textBase)}>
                    查無案件，請確認案件編號與聯絡資料是否正確。
                  </p>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Result */}
            <AnimatePresence>
              {result && (
                <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="space-y-5">

                  {/* Progress bar card */}
                  <Card className="rounded-2xl bg-blue-50/60 border-blue-100">
                    <CardContent className="p-6">
                      <h3 className={cn("font-semibold text-foreground mb-6", textBase)}>
                        案件處理進度
                      </h3>
                      <CaseProgressBar status={result.status} isElderly={isElderly} />
                    </CardContent>
                  </Card>

                  {/* Case detail card */}
                  <Card className="rounded-2xl">
                    <CardContent className="p-6">
                      <div className="flex flex-wrap items-center gap-3 mb-5">
                        <span className={cn("font-bold text-foreground tracking-wide", isElderly ? "text-2xl" : "text-xl")}>
                          {result.case_number}
                        </span>
                        <Badge className={cn("rounded-full", STATUS_COLORS[result.status] || 'bg-muted text-muted-foreground')}>
                          {result.status}
                        </Badge>
                        {result.case_source && (
                          <Badge variant="outline" className="rounded-full text-xs">
                            {SOURCE_LABELS[result.case_source] || result.case_source}
                          </Badge>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        {/* Type */}
                        <div className="flex items-start gap-2">
                          <Tag className="w-4 h-4 text-muted-foreground mt-0.5 shrink-0" />
                          <div>
                            <p className={cn("text-muted-foreground", isElderly ? "text-sm" : "text-xs")}>案件類型</p>
                            <p className={cn("font-medium text-foreground", isElderly ? "text-base" : "text-sm")}>
                              {result.case_type_label || TYPE_LABELS[result.case_type] || result.case_type}
                            </p>
                          </div>
                        </div>

                        {/* Category */}
                        {result.category && (
                          <div className="flex items-start gap-2">
                            <ClipboardList className="w-4 h-4 text-muted-foreground mt-0.5 shrink-0" />
                            <div>
                              <p className={cn("text-muted-foreground", isElderly ? "text-sm" : "text-xs")}>問題類別</p>
                              <p className={cn("font-medium text-foreground", isElderly ? "text-base" : "text-sm")}>{result.category}</p>
                            </div>
                          </div>
                        )}

                        {/* Route */}
                        {result.route && (
                          <div className="flex items-start gap-2">
                            <Route className="w-4 h-4 text-muted-foreground mt-0.5 shrink-0" />
                            <div>
                              <p className={cn("text-muted-foreground", isElderly ? "text-sm" : "text-xs")}>相關路線</p>
                              <p className={cn("font-medium text-foreground", isElderly ? "text-base" : "text-sm")}>{result.route}</p>
                            </div>
                          </div>
                        )}

                        {/* Direction */}
                        {result.route && (
                          <div className="flex items-start gap-2">
                            <Navigation className="w-4 h-4 text-muted-foreground mt-0.5 shrink-0" />
                            <div>
                              <p className={cn("text-muted-foreground", isElderly ? "text-sm" : "text-xs")}>行駛方向</p>
                              <p className={cn("font-medium text-foreground", isElderly ? "text-base" : "text-sm")}>
                                {result.bus_direction_label || result.bus_direction || '不確定'}
                              </p>
                            </div>
                          </div>
                        )}

                        {/* Contact name (masked) */}
                        {result.contact_name && (
                          <div className="flex items-start gap-2">
                            <UserCircle className="w-4 h-4 text-muted-foreground mt-0.5 shrink-0" />
                            <div>
                              <p className={cn("text-muted-foreground", isElderly ? "text-sm" : "text-xs")}>申請人</p>
                              <p className={cn("font-medium text-foreground", isElderly ? "text-base" : "text-sm")}>{getDisplayName(result)}</p>
                            </div>
                          </div>
                        )}

                        {/* Created date */}
                        <div className="flex items-start gap-2">
                          <Calendar className="w-4 h-4 text-muted-foreground mt-0.5 shrink-0" />
                          <div>
                            <p className={cn("text-muted-foreground", isElderly ? "text-sm" : "text-xs")}>建立日期</p>
                            <p className={cn("font-medium text-foreground", isElderly ? "text-base" : "text-sm")}>{formatDate(result.created_date)}</p>
                          </div>
                        </div>

                        {/* Updated date */}
                        <div className="flex items-start gap-2">
                          <Calendar className="w-4 h-4 text-muted-foreground mt-0.5 shrink-0" />
                          <div>
                            <p className={cn("text-muted-foreground", isElderly ? "text-sm" : "text-xs")}>最近更新</p>
                            <p className={cn("font-medium text-foreground", isElderly ? "text-base" : "text-sm")}>{formatDate(result.updated_date)}</p>
                          </div>
                        </div>

                        {/* Ticket info block — RF cases only */}
                        {result.case_type === 'RF' && (
                          <div className="col-span-full rounded-xl border border-blue-100 bg-blue-50/60 p-4 space-y-3">
                            <div className="flex items-center gap-2 mb-1">
                              <CreditCard className="w-4 h-4 text-blue-600" />
                              <span className={cn("font-semibold text-blue-700", isElderly ? "text-base" : "text-sm")}>票卡資訊</span>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              {result.card_type && (
                                <div>
                                  <p className={cn("text-muted-foreground", isElderly ? "text-sm" : "text-xs")}>票卡類型</p>
                                  <p className={cn("font-medium text-foreground", isElderly ? "text-base" : "text-sm")}>{result.card_type}</p>
                                </div>
                              )}
                              <div>
                                <p className={cn("text-muted-foreground", isElderly ? "text-sm" : "text-xs")}>票卡記名狀態</p>
                                <p className={cn("font-medium text-foreground", isElderly ? "text-base" : "text-sm")}>
                                  {CARD_REG_LABELS[result.card_registration_type] || '不確定'}
                                </p>
                              </div>
                              <div>
                                <p className={cn("text-muted-foreground", isElderly ? "text-sm" : "text-xs")}>身分證後四碼</p>
                                <p className={cn("font-medium text-foreground", isElderly ? "text-base" : "text-sm")}>
                                  {result.card_registration_type === 'anonymous' ? '不適用' : result.id_last_four?.trim() || '未提供'}
                                </p>
                              </div>
                              <div>
                                <p className={cn("text-muted-foreground", isElderly ? "text-sm" : "text-xs")}>生日四碼</p>
                                <p className={cn("font-medium text-foreground", isElderly ? "text-base" : "text-sm")}>
                                  {result.card_registration_type === 'anonymous' ? '不適用' : result.birthday_four_digits?.trim() || '未提供'}
                                </p>
                              </div>
                              {result.card_number && (
                                <div>
                                  <p className={cn("text-muted-foreground", isElderly ? "text-sm" : "text-xs")}>票卡卡號</p>
                                  <p className={cn("font-medium text-foreground", isElderly ? "text-base" : "text-sm")}>{result.card_number}</p>
                                </div>
                              )}
                              {result.description && (
                                <div className="col-span-full">
                                  <p className={cn("text-muted-foreground", isElderly ? "text-sm" : "text-xs")}>問題描述</p>
                                  <p className={cn("font-medium text-foreground", isElderly ? "text-base" : "text-sm")}>{result.description}</p>
                                </div>
                              )}
                            </div>
                          </div>
                        )}

                        {/* Description — non-RF cases */}
                        {result.case_type !== 'RF' && result.description && (
                          <div className="col-span-full flex items-start gap-2">
                            <StickyNote className="w-4 h-4 text-muted-foreground mt-0.5 shrink-0" />
                            <div>
                              <p className={cn("text-muted-foreground", isElderly ? "text-sm" : "text-xs")}>案件說明</p>
                              <p className={cn("font-medium text-foreground", isElderly ? "text-base" : "text-sm")}>{result.description}</p>
                            </div>
                          </div>
                        )}

                        {/* Reply message */}
                        {result.reply_message && (
                          <div className="col-span-full p-3 bg-blue-50 border border-blue-100 rounded-xl flex items-start gap-2">
                            <StickyNote className="w-4 h-4 text-blue-600 mt-0.5 shrink-0" />
                            <div>
                              <p className={cn("text-blue-700 font-medium", isElderly ? "text-sm" : "text-xs")}>客服回覆</p>
                              <p className={cn("text-blue-800", isElderly ? "text-base" : "text-sm")}>{result.reply_message}</p>
                            </div>
                          </div>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        ) : (
          <motion.div key="forgot" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <ForgotCaseId isElderly={isElderly} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}