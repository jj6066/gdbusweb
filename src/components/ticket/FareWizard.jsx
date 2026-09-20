import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import { ChevronRight, RotateCcw, CheckCircle2, AlertCircle, MapPin, Bus, CreditCard } from 'lucide-react';

// 路線停靠站數量對應表（模擬資料，實際應與路線資料整合）
// 用上下車站選擇的站序差距來估算是否超過 8 公里
// 簡化規則：每站平均約 0.6 km，超過 13 站差距視為兩段票
const busRouteStops = {
  '101': ['中央車站', '圖書館', '市政府', '大學校區A', '大學校區B', '大學校區'],
  '202': ['機場航廈', '機場二航', '環北路', '市政府北', '市政府', '中山路', '苓雅', '前鎮', '大學路'],
  '305': ['港灣區', '鹽埕', '鼓山', '左營', '科技路', '科技園區'],
  '408': ['舊城區', '苓雅', '前金', '新興', '三民', '購物中心'],
  '510': ['東郊', '鳳山', '衛武營', '苓雅', '前鎮', '中央車站'],
  '612': ['北公園', '左營', '鼓山', '鹽埕', '苓雅', '前鎮', '小港', '南醫院'],
};

const defaultStops = [
  '中央車站', '圖書館', '市政府', '大學校區', '機場航廈',
  '港灣區', '科技園區', '舊城區', '購物中心', '東郊',
  '北公園', '南醫院', '松樹大道', '橡樹街', '榆樹路',
  '市場廣場', '河濱公園', '體育館', '博物館區', '會議中心',
];

function getStops(routeId) {
  return busRouteStops[routeId] || defaultStops;
}

// 估算是否為兩段票：站序差距 >= 14 站視為超過 8 公里
function estimateFare(routeId, boarding, alighting) {
  const stops = getStops(routeId);
  const i1 = stops.indexOf(boarding);
  const i2 = stops.indexOf(alighting);
  if (i1 === -1 || i2 === -1) return null; // 無法判斷
  const diff = Math.abs(i2 - i1);
  // 每站平均 ~0.6 km，超過 13 站差 ≈ 超過 8 km
  return diff >= 13 ? 'two' : 'one';
}

const ISSUE_OPTIONS = [
  { value: '票價有誤', label: '票價有誤', icon: '💰', desc: '覺得被收錯票價' },
  { value: '重複扣款', label: '重複扣款', icon: '🔄', desc: '同一趟被扣了兩次' },
  { value: '其他', label: '其他問題', icon: '❓', desc: '其他票卡相關問題' },
];

export default function FareWizard({ isElderly, onComplete }) {
  const [step, setStep] = useState('issue'); // issue | fare_check | fare_result | proceed
  const [issueType, setIssueType] = useState('');
  const [routeInput, setRouteInput] = useState('');
  const [boarding, setBoarding] = useState('');
  const [alighting, setAlighting] = useState('');
  const [fareResult, setFareResult] = useState(null); // 'one' | 'two' | null

  const textSm = isElderly ? 'text-base' : 'text-sm';
  const textBase = isElderly ? 'text-lg' : 'text-base';
  const textLg = isElderly ? 'text-2xl' : 'text-xl';

  const handleIssueSelect = (val) => {
    setIssueType(val);
    if (val === '票價有誤') {
      setStep('fare_check');
    } else {
      setStep('proceed');
      onComplete(val);
    }
  };

  const handleFareCheck = () => {
    const result = estimateFare(routeInput, boarding, alighting);
    if (result === null) {
      // 無法自動判斷，直接進申報
      setFareResult(null);
      setStep('proceed');
      onComplete(issueType);
      return;
    }
    setFareResult(result);
    setStep('fare_result');
  };

  const handleProceedAnyway = () => {
    setStep('proceed');
    onComplete(issueType);
  };

  const reset = () => {
    setStep('issue');
    setIssueType('');
    setRouteInput('');
    setBoarding('');
    setAlighting('');
    setFareResult(null);
  };

  const stops = getStops(routeInput);

  return (
    <AnimatePresence mode="wait">
      {/* Step 1: 選擇問題類型 */}
      {step === 'issue' && (
        <motion.div key="issue" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -16 }}>
          <div className="mb-6">
            <h2 className={cn('font-bold text-foreground mb-1', textLg)}>您遇到什麼問題？</h2>
            <p className={cn('text-muted-foreground', textSm)}>請選擇最符合您情況的選項，我們將協助您進一步處理。</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {ISSUE_OPTIONS.map(opt => (
              <button
                key={opt.value}
                onClick={() => handleIssueSelect(opt.value)}
                className={cn(
                  'flex items-center gap-4 rounded-2xl border-2 border-border bg-card p-4 text-left hover:border-primary hover:bg-primary/5 transition-all group',
                  isElderly && 'p-5'
                )}
              >
                <span className="text-3xl shrink-0">{opt.icon}</span>
                <div>
                  <div className={cn('font-semibold text-foreground group-hover:text-primary', textBase)}>{opt.label}</div>
                  <div className={cn('text-muted-foreground mt-0.5', textSm)}>{opt.desc}</div>
                </div>
                <ChevronRight className="w-4 h-4 text-muted-foreground ml-auto shrink-0 group-hover:text-primary" />
              </button>
            ))}
          </div>
        </motion.div>
      )}

      {/* Step 2: 票價有誤 → 輸入路線資訊 */}
      {step === 'fare_check' && (
        <motion.div key="fare_check" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -16 }}>
          <div className="mb-6">
            <button onClick={reset} className={cn('text-primary hover:underline flex items-center gap-1 mb-4', textSm)}>
              <RotateCcw className="w-3.5 h-3.5" /> 重新選擇
            </button>
            <h2 className={cn('font-bold text-foreground mb-1', textLg)}>查詢您的票價是否正確</h2>
            <p className={cn('text-muted-foreground', textSm)}>
              高雄市公車依里程計費：<strong>8 公里以內為一段票</strong>，超過則為兩段票。
              請輸入您的搭乘資訊，我們幫您判斷。
            </p>
          </div>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label className={cn(isElderly && 'text-base')}>
                <Bus className="w-4 h-4 inline mr-1.5 text-primary" />路線號碼
              </Label>
              <Input
                placeholder="例：101、202、紅1"
                value={routeInput}
                onChange={e => setRouteInput(e.target.value)}
                className={cn('rounded-xl', isElderly ? 'h-13 text-lg' : 'h-11')}
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className={cn(isElderly && 'text-base')}>
                  <MapPin className="w-4 h-4 inline mr-1.5 text-emerald-600" />上車站牌
                </Label>
                <Input
                  placeholder="例：中央車站"
                  value={boarding}
                  onChange={e => setBoarding(e.target.value)}
                  className={cn('rounded-xl', isElderly ? 'h-13 text-lg' : 'h-11')}
                  list="stops-list"
                />
              </div>
              <div className="space-y-2">
                <Label className={cn(isElderly && 'text-base')}>
                  <MapPin className="w-4 h-4 inline mr-1.5 text-red-500" />下車站牌
                </Label>
                <Input
                  placeholder="例：大學校區"
                  value={alighting}
                  onChange={e => setAlighting(e.target.value)}
                  className={cn('rounded-xl', isElderly ? 'h-13 text-lg' : 'h-11')}
                  list="stops-list"
                />
              </div>
            </div>
            <datalist id="stops-list">
              {stops.map(s => <option key={s} value={s} />)}
            </datalist>
            <Button
              onClick={handleFareCheck}
              disabled={!routeInput || !boarding || !alighting}
              className={cn('w-full rounded-xl gap-2', isElderly ? 'h-14 text-lg' : 'h-12')}
            >
              查詢票價 <ChevronRight className="w-5 h-5" />
            </Button>
          </div>
        </motion.div>
      )}

      {/* Step 3: 票價結果 */}
      {step === 'fare_result' && (
        <motion.div key="fare_result" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -16 }}>
          <button onClick={() => setStep('fare_check')} className={cn('text-primary hover:underline flex items-center gap-1 mb-5', textSm)}>
            <RotateCcw className="w-3.5 h-3.5" /> 重新查詢
          </button>

          {fareResult === 'two' ? (
            // 兩段票 → 顯示說明，不需要申報
            <div>
              <div className="flex items-center gap-3 mb-4">
                <div className="w-12 h-12 rounded-2xl bg-amber-100 flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-6 h-6 text-amber-600" />
                </div>
                <div>
                  <h2 className={cn('font-bold text-foreground', textLg)}>您的票價符合兩段票收費</h2>
                  <p className={cn('text-muted-foreground', textSm)}>{routeInput}路・{boarding} → {alighting}</p>
                </div>
              </div>

              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 space-y-4 mb-6">
                <p className={cn('text-amber-800 font-medium', textBase)}>
                  🗺️ 您搭乘的路段里程超過 <strong>8 公里</strong>，屬於「兩段票」計費，這是正確收費。
                </p>

                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-white rounded-xl p-4 border border-amber-100 text-center">
                    <div className={cn('text-muted-foreground mb-1', textSm)}>一段票（8公里以內）</div>
                    <div className={cn('font-bold text-foreground', textBase)}>全票 <span className="text-primary text-xl">$15</span></div>
                    <div className={cn('text-muted-foreground', textSm)}>半票 $8</div>
                  </div>
                  <div className="bg-white rounded-xl p-4 border border-amber-100 text-center ring-2 ring-amber-400">
                    <div className={cn('font-medium text-amber-700 mb-1', textSm)}>✓ 兩段票（超過8公里）</div>
                    <div className={cn('font-bold text-foreground', textBase)}>全票 <span className="text-amber-600 text-xl">$30</span></div>
                    <div className={cn('text-muted-foreground', textSm)}>半票 $16</div>
                  </div>
                </div>

                <div className="space-y-2">
                  <p className={cn('font-semibold text-foreground', textSm)}>📋 注意事項</p>
                  <ul className={cn('text-muted-foreground space-y-1.5 list-none', textSm)}>
                    <li>🔵 社福卡（年長者／身心障礙）：一段票扣 <strong>1 點</strong>，兩段票扣 <strong>2 點</strong></li>
                    <li>💳 <strong>上下車皆須刷卡</strong>，否則系統將鎖卡並產生手續費</li>
                    <li>🚌 單趟最多僅收兩段票費用</li>
                    <li>🛣️ 部分長途路線（4碼公路客運、國道快線）依實際里程計費，最高 $60</li>
                  </ul>
                </div>
              </div>

              <p className={cn('text-muted-foreground mb-4', textSm)}>
                如果您確認已遭錯誤收費（例如短程卻被收兩段票），仍可進行申報。
              </p>
              <div className="flex flex-col sm:flex-row gap-3">
                <Button variant="outline" onClick={reset} className={cn('flex-1 rounded-xl', isElderly ? 'h-13 text-base' : 'h-11')}>
                  返回首頁
                </Button>
                <Button onClick={handleProceedAnyway} className={cn('flex-1 rounded-xl gap-2', isElderly ? 'h-13 text-base' : 'h-11')}>
                  <AlertCircle className="w-4 h-4" /> 仍要申報問題
                </Button>
              </div>
            </div>
          ) : (
            // 一段票 → 確實可能有問題，進入申報
            <div>
              <div className="flex items-center gap-3 mb-4">
                <div className="w-12 h-12 rounded-2xl bg-red-100 flex items-center justify-center shrink-0">
                  <AlertCircle className="w-6 h-6 text-red-600" />
                </div>
                <div>
                  <h2 className={cn('font-bold text-foreground', textLg)}>票價可能有誤</h2>
                  <p className={cn('text-muted-foreground', textSm)}>{routeInput}路・{boarding} → {alighting}</p>
                </div>
              </div>
              <div className="rounded-2xl border border-red-200 bg-red-50 p-5 mb-6 space-y-3">
                <p className={cn('text-red-800 font-medium', textBase)}>
                  📍 您搭乘的路段預估在 <strong>8 公里以內</strong>，應屬「一段票」，正確票價如下：
                </p>
                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-white rounded-xl p-4 border border-red-100 text-center ring-2 ring-red-400">
                    <div className={cn('font-medium text-red-700 mb-1', textSm)}>✓ 一段票（您的路段）</div>
                    <div className={cn('font-bold text-foreground', textBase)}>全票 <span className="text-red-600 text-xl">$15</span></div>
                    <div className={cn('text-muted-foreground', textSm)}>半票 $8</div>
                  </div>
                  <div className="bg-white rounded-xl p-4 border border-red-100 text-center opacity-50">
                    <div className={cn('text-muted-foreground mb-1', textSm)}>兩段票（超過8公里）</div>
                    <div className={cn('font-bold text-foreground', textBase)}>全票 <span className="text-xl">$30</span></div>
                    <div className={cn('text-muted-foreground', textSm)}>半票 $16</div>
                  </div>
                </div>
                <p className={cn('text-red-700', textSm)}>若您被收取 $30，建議進行申報，我們將為您調查。</p>
              </div>
              <Button onClick={handleProceedAnyway} className={cn('w-full rounded-xl gap-2', isElderly ? 'h-14 text-lg' : 'h-12')}>
                <CreditCard className="w-5 h-5" /> 繼續填寫申報表單
              </Button>
            </div>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}