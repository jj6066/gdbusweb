/**
 * MessageBubbleActions — 訊息氣泡內的互動按鈕集合
 * 依 msg 的 flag 屬性渲染對應按鈕組
 */
import React from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Info } from 'lucide-react';
import {useStandardAnswers} from '@/lib/useStandardAnswers';

const Btn = ({ onClick, disabled, className, children }) => (
  <button type="button" onClick={onClick} disabled={disabled} className={className}>{children}</button>
);

const baseBtn = 'text-xs rounded-lg px-2 py-1 transition-colors';
const primaryBtn = `${baseBtn} bg-primary/10 text-primary border border-primary/20 hover:bg-primary/20`;
const skyBtn = `${baseBtn} bg-sky-50 text-sky-700 border border-sky-200 hover:bg-sky-100 disabled:opacity-50`;
const mutedBtn = `${baseBtn} bg-muted text-muted-foreground border border-border hover:bg-muted/80`;
const emeraldBtn = `${baseBtn} bg-emerald-100 text-emerald-700 border border-emerald-200 hover:bg-emerald-200`;
const amberBtn = `${baseBtn} bg-amber-100 text-amber-700 border border-amber-200 hover:bg-amber-200`;
const blueBtn = `${baseBtn} bg-blue-100 text-blue-700 border border-blue-200 hover:bg-blue-200`;

export default function MessageBubbleActions({
  msg,
  fareCheckStep,
  loading,
  handleSend,
  resetChat,
  setChatState,
  setFareCheckStep,
  setFareCheckData,
  addMsg,
  startFareCheckCaseCollection,
  setLoading,
  fareCheckIntro,
}) {
  const {groups:QA_BY_CATEGORY,isLoading:qaLoading,error:qaError}=useStandardAnswers();
  return (
    <>
      {/* QA 分類選單面板 */}
      {msg.isQACategoryPanel && msg.qaCategory && (() => {
        const qaList = QA_BY_CATEGORY[msg.qaCategory] || [];
        const handleSelectQA = (qa) => {
          addMsg('user', qa.qa_title);
          // 直接進入 fare_check 流程
          if (qa.action_type === 'fare_check_direct') {
            addMsg('assistant', '好的，我來協助您查詢票價。請問您搭乘的是哪一條港都客運路線？（例如：6、紅57、205 中華幹線）');
            setChatState({ phase: 'fare_check', caseCategory: 'fare_card', draft: {} });
            setFareCheckStep('route');
            setFareCheckData({});
            return;
          }
          addMsg('assistant', qa.ai_reply, { isQAAnswer: true, qaData: qa });
        };
        return (
          <div className="mt-2 space-y-1.5">
            <p className="text-xs text-muted-foreground mb-1">請選擇您遇到的問題類型：</p>
            {qaLoading&&<p className="text-xs text-muted-foreground">常見問題載入中…</p>}
            {qaError&&<p role="alert" className="text-xs text-red-600">{qaError.message}</p>}
            {!qaLoading&&!qaError&&!qaList.length&&<p className="text-xs text-muted-foreground">此分類尚未提供標準問答，可直接輸入問題詢問小港。</p>}
            <div className="flex flex-col gap-1.5">
              {qaList.map(qa => (
                <button
                  key={qa.qa_id}
                  type="button"
                  onClick={() => handleSelectQA(qa)}
                  disabled={loading}
                  className="w-full text-left rounded-xl px-3 py-2 bg-white border border-sky-200 hover:bg-sky-50 hover:border-sky-400 transition-colors flex items-center gap-2 text-sm disabled:opacity-50"
                >
                  <span className="text-base shrink-0">{qa.icon}</span>
                  <span className="font-medium text-foreground">{qa.qa_title}</span>
                </button>
              ))}
            </div>
            <button type="button" onClick={resetChat} className="mt-1 text-xs text-muted-foreground hover:text-foreground transition-colors underline underline-offset-2">
              ← 返回主選單
            </button>
          </div>
        );
      })()}

      {/* QA 回答後的引導按鈕 */}
      {msg.isQAAnswer && msg.qaData && (() => {
        const qa = msg.qaData;
        const IBUSPLUS_URL = 'https://ibusplus.tbkc.gov.tw/fareSearch';
        const IBUSPLUS_MAIN = 'https://ibusplus.tbkc.gov.tw/';
        const isComplaint = qa.case_type_if_unresolved === 'CP';
        const isFareCard = qa.case_type_if_unresolved === 'RF';
        const isLostFound = qa.case_type_if_unresolved === 'LF';

        const startCreateCase = (caseCategory, draft = {}) => {
          const catLabel = isComplaint ? '客訴協助' : isFareCard ? '票卡問題' : '遺失物通報';
          addMsg('user', `我要建立${catLabel}`);
          addMsg('assistant', `了解，我可以協助您建立案件。為了讓客服更快處理，接下來我會協助您整理必要資訊。您可以先提供知道的內容，不確定的欄位也可以稍後補充。\n\n請問您方便提供姓名嗎？`);
          setChatState({ phase: 'collecting', caseCategory, draft: { issue_category: qa.issue_category, issue_subtype: qa.issue_subtype, ...draft } });
        };

        const goBackCategory = () => {
          const qaCategory = isComplaint ? (qa.issue_category === '班次問題' ? 'bus_service' : 'complaint') : isFareCard ? 'fare_card' : 'lost_item';
          const catLabel = { complaint: '客訴協助', bus_service: '班次問題', fare_card: '票卡問題', lost_item: '遺失物' }[qaCategory];
          const catIntro = {
            complaint: '我可以協助您處理乘車服務相關問題。請選擇您遇到的問題類型：',
            bus_service: '我可以協助您處理班次、誤點、路線異動等問題。請選擇您遇到的問題類型：',
            fare_card: '我可以協助您處理票卡扣款、退費、票卡異常或票價相關問題。請選擇您遇到的問題類型：',
            lost_item: '我可以協助您查找遺失物、說明認領方式，或協助建立遺失物通報。請選擇您的問題類型：',
          }[qaCategory];
          addMsg('assistant', catIntro, { isQACategoryPanel: true, qaCategory });
          setChatState({ phase: 'advice', caseCategory: qaCategory, draft: {} });
        };

        // 扣款確認流程入口
        const startFareCheck = () => {
          addMsg('user', '開始確認扣款狀況');
          addMsg('assistant', fareCheckIntro, { isFareCheckIntro: true });
          setChatState({ phase: 'fare_check', caseCategory: 'fare_card', draft: {} });
          setFareCheckStep('intro');
          setFareCheckData({});
        };

        return (
          <div className="mt-3 space-y-2">
            <p className="text-xs text-muted-foreground">是否已解決您的問題？</p>
            <div className="flex flex-wrap gap-2">
              {/* 依各 QA 的後續引導動態產生按鈕 */}

              {/* 扣款相關：提供扣款確認流程入口 */}
              {qa.action_type === 'fare_check' && (
                <Btn onClick={startFareCheck} className="text-xs rounded-full px-3 py-1.5 bg-amber-100 border border-amber-300 text-amber-800 hover:bg-amber-200 transition-colors font-medium">
                  🔍 開始確認扣款狀況
                </Btn>
              )}

              {/* 客訴協助建案 */}
              {isComplaint && (
                <Btn onClick={() => startCreateCase('complaint')} className="text-xs rounded-full px-3 py-1.5 bg-primary/10 border border-primary/30 text-primary hover:bg-primary/20 transition-colors font-medium">
                  📋 建立客訴協助表單
                </Btn>
              )}

              {/* 票卡問題建案 */}
              {isFareCard && !qa.action_type && (
                <Btn onClick={() => startCreateCase('fare_card')} className="text-xs rounded-full px-3 py-1.5 bg-primary/10 border border-primary/30 text-primary hover:bg-primary/20 transition-colors font-medium">
                  📋 建立票卡問題案件
                </Btn>
              )}
              {isFareCard && qa.action_type === 'fare_check' && (
                <Btn onClick={() => startCreateCase('fare_card')} className="text-xs rounded-full px-3 py-1.5 bg-sky-100 border border-sky-300 text-sky-700 hover:bg-sky-200 transition-colors font-medium">
                  📋 直接建立票卡問題案件
                </Btn>
              )}

              {/* 遺失物建案 */}
              {isLostFound && (
                <>
                  <Link to="/lost-found" className="text-xs rounded-full px-3 py-1.5 bg-emerald-100 border border-emerald-300 text-emerald-700 hover:bg-emerald-200 transition-colors font-medium">
                    🔍 前往失物招領
                  </Link>
                  {qa.qa_id !== 'LF-06' && (
                    <Btn onClick={() => startCreateCase('lost_item')} className="text-xs rounded-full px-3 py-1.5 bg-orange-100 border border-orange-300 text-orange-700 hover:bg-orange-200 transition-colors font-medium">
                      📝 建立遺失物通報
                    </Btn>
                  )}
                  {qa.qa_id === 'LF-06' && (
                    <Btn onClick={() => {
                      addMsg('user', '我想查詢案件進度');
                      addMsg('assistant', '請輸入您的案件追蹤碼（例如：LF-20260620-001），我會幫您查詢。');
                      setChatState({ phase: 'tracking', caseCategory: null, draft: {} });
                      setFareCheckStep('need_id');
                    }} className="text-xs rounded-full px-3 py-1.5 bg-sky-100 border border-sky-300 text-sky-700 hover:bg-sky-200 transition-colors font-medium">
                      🔍 查詢案件進度
                    </Btn>
                  )}
                </>
              )}

              {/* 班次問題：iBus+ 和查看公告 */}
              {qa.issue_category === '班次問題' && (
                <>
                  {(qa.qa_id === 'BS-01' || qa.qa_id === 'BS-04' || qa.qa_id === 'BS-05') && (
                    <a href={IBUSPLUS_MAIN} target="_blank" rel="noopener noreferrer" className="text-xs rounded-full px-3 py-1.5 bg-blue-100 border border-blue-300 text-blue-700 hover:bg-blue-200 transition-colors font-medium">
                      🌐 前往 iBus+
                    </a>
                  )}
                  {(qa.qa_id === 'BS-04' || qa.qa_id === 'BS-07') && (
                    <Link to="/route-alerts" className="text-xs rounded-full px-3 py-1.5 bg-slate-100 border border-slate-300 text-slate-700 hover:bg-slate-200 transition-colors font-medium">
                      📢 查看路線公告
                    </Link>
                  )}
                  {qa.qa_id === 'BS-05' && (
                    <Link to="/bus-search" className="text-xs rounded-full px-3 py-1.5 bg-emerald-100 border border-emerald-300 text-emerald-700 hover:bg-emerald-200 transition-colors font-medium">
                      🚏 前往站牌查詢
                    </Link>
                  )}
                </>
              )}

              {/* 票卡 Q&A 連結 */}
              {isFareCard && (
                <Link to="/ticket-issue" className="text-xs rounded-full px-3 py-1.5 bg-slate-50 border border-slate-200 text-slate-600 hover:bg-slate-100 transition-colors font-medium">
                  📖 查看票卡 Q&amp;A
                </Link>
              )}

              {/* 已解決 / 返回選單 */}
              <Btn onClick={resetChat} className="text-xs rounded-full px-3 py-1.5 bg-emerald-50 border border-emerald-200 text-emerald-700 hover:bg-emerald-100 transition-colors font-medium">
                ✅ 問題已解決
              </Btn>
              <Btn onClick={goBackCategory} className="text-xs rounded-full px-3 py-1.5 bg-muted border border-border text-muted-foreground hover:bg-muted/80 transition-colors font-medium">
                ← 返回常見問題
              </Btn>
            </div>
          </div>
        );
      })()}

      {/* 案件建立成功：追蹤碼按鈕 */}
      {msg.caseNumber && (
        <div className="mt-2 flex flex-wrap gap-2">
          <Btn onClick={() => navigator.clipboard.writeText(msg.caseNumber)} className={emeraldBtn}>複製追蹤碼</Btn>
          <Link to={`/track?case=${msg.caseNumber}`} className={primaryBtn}>前往案件查詢</Link>
          <Btn onClick={resetChat} className={mutedBtn}>建立另一筆</Btn>
        </div>
      )}

      {/* 扣款確認流程：初始選擇按鈕 */}
      {msg.isFareCheckIntro && fareCheckStep === 'intro' && (
        <div className="mt-2 flex flex-wrap gap-2">
          <Btn
            onClick={() => {
              addMsg('user', '開始確認扣款狀況');
              setFareCheckStep('route');
              addMsg('assistant', '好的，請問您搭乘的是哪一條港都客運路線？（例如：6、紅57、205 中華幹線）');
            }}
            className="text-xs bg-primary text-primary-foreground rounded-lg px-3 py-1.5 hover:bg-primary/90 transition-colors"
          >
            開始確認扣款狀況
          </Btn>
          <Btn
            onClick={() => {
              addMsg('user', '直接建立票卡問題案件');
              addMsg('assistant', '可以，我會協助您建立票卡問題案件。不過若您願意提供路線、上下車站與扣款金額，客服人員會更容易協助查詢。\n\n請問您搭乘的是哪一條港都客運路線？');
              setChatState({ phase: 'collecting', caseCategory: 'fare_card', draft: {} });
              setFareCheckStep(null);
            }}
            className={`text-xs ${skyBtn} px-3 py-1.5`}
          >
            直接建立票卡問題案件
          </Btn>
        </div>
      )}

      {/* 路線候選選擇（多筆比對時） */}
      {msg.isFareCheckRouteSelect && fareCheckStep === 'route' && msg.routeCandidates?.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-2">
          {msg.routeCandidates.map(r => (
            <Btn key={r.route_display_name} onClick={() => handleSend(r.route_display_name)} disabled={loading} className={`${skyBtn} px-3 py-1.5`}>
              {r.route_display_name}
            </Btn>
          ))}
        </div>
      )}

      {/* 路線完全找不到時的按鈕 */}
      {msg.isRouteNotFound && fareCheckStep === 'route' && (
        <div className="mt-2 flex flex-wrap gap-2">
          <Btn onClick={() => addMsg('assistant', '好的，請重新輸入港都客運路線號碼（例如：紅57、205 中華幹線、50 五福幹線）。')} className={primaryBtn}>
            重新輸入路線
          </Btn>
          <Link to="/bus-search" className={emeraldBtn}>查看港都路線清單</Link>
          <Btn onClick={() => { setChatState({ phase: 'advice', caseCategory: 'fare_card', draft: {} }); setFareCheckStep(null); addMsg('assistant', '好的，請告訴我您遇到的票卡問題。'); }} className={mutedBtn}>
            返回票卡問題
          </Btn>
        </div>
      )}

      {/* 方向選項按鈕 */}
      {msg.isFareCheckDirection && fareCheckStep === 'direction' && msg.directions?.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-2">
          {msg.directions.map(d => (
            <Btn key={d.directionType} onClick={() => handleSend(d.displayLabel)} disabled={loading} className={`${skyBtn} px-3 py-1.5`}>
              {d.displayLabel}
            </Btn>
          ))}
        </div>
      )}

      {/* 站牌選項（上車站） */}
      {msg.isFareCheckStops && msg.stepFor === 'boarding' && fareCheckStep === 'boarding' && msg.stops?.length > 0 && (
        <div className="mt-2 max-h-32 overflow-y-auto flex flex-wrap gap-1">
          {msg.stops.map((s) => {
            const label = typeof s === 'string' ? s : `${s.stop_order ?? ''} ${s.stop_name}`.trim();
            const value = typeof s === 'string' ? s : s.stop_name;
            const key = typeof s === 'string' ? s : (s.stop_key || `${s.stop_order}_${s.stop_name}`);
            return (
              <Btn key={key} onClick={() => handleSend(value)} disabled={loading} className={skyBtn}>{label}</Btn>
            );
          })}
        </div>
      )}

      {/* 站牌資料待補提示（上車站） */}
      {msg.isFareCheckStops && msg.stepFor === 'boarding' && fareCheckStep === 'boarding' && (!msg.stops || msg.stops.length === 0) && (
        <p className="mt-1 text-xs text-amber-600">站牌資料待補，請直接在下方輸入您記得的上車站名稱或附近地標。</p>
      )}

      {/* 站牌選項（下車站） */}
      {msg.isFareCheckStops && msg.stepFor === 'alighting' && fareCheckStep === 'alighting' && msg.stops?.length > 0 && (
        <div className="mt-2 max-h-32 overflow-y-auto flex flex-wrap gap-1">
          {msg.stops.map((s) => {
            const label = typeof s === 'string' ? s : `${s.stop_order ?? ''} ${s.stop_name}`.trim();
            const value = typeof s === 'string' ? s : s.stop_name;
            const key = typeof s === 'string' ? s : (s.stop_key || `${s.stop_order}_${s.stop_name}`);
            return (
              <Btn key={key} onClick={() => handleSend(value)} disabled={loading} className={skyBtn}>{label}</Btn>
            );
          })}
        </div>
      )}

      {/* 站牌資料待補提示（下車站） */}
      {msg.isFareCheckStops && msg.stepFor === 'alighting' && fareCheckStep === 'alighting' && (!msg.stops || msg.stops.length === 0) && (
        <p className="mt-1 text-xs text-amber-600">站牌資料待補，請直接在下方輸入您記得的下車站名稱或附近地標。</p>
      )}

      {/* 扣款次數選項 */}
      {msg.isFareCheckOptions && msg.stepFor === 'charge_count' && fareCheckStep === 'charge_count' && (
        <div className="mt-2 flex flex-wrap gap-2">
          {msg.options?.map(opt => (
            <Btn key={opt} onClick={() => handleSend(opt)} disabled={loading} className={`${skyBtn} px-3 py-1.5`}>{opt}</Btn>
          ))}
        </div>
      )}

      {/* 票卡類型選項 */}
      {msg.isFareCheckOptions && msg.stepFor === 'card_type' && fareCheckStep === 'card_type' && (
        <div className="mt-2 flex flex-wrap gap-2">
          {msg.options?.map(opt => (
            <Btn key={opt} onClick={() => handleSend(opt)} disabled={loading} className={`${skyBtn} px-3 py-1.5`}>{opt}</Btn>
          ))}
        </div>
      )}

      {/* 非港都路線錯誤提示按鈕 */}
      {msg.isRouteError && (
        <div className="mt-2 flex flex-wrap gap-2">
          <Btn onClick={() => addMsg('assistant', '好的，請告訴我您搭乘的港都客運路線號碼（例如：6、紅57、205 中華幹線）。')} className={primaryBtn}>
            重新選擇港都路線
          </Btn>
          <Link to="/bus-search" className={emeraldBtn}>前往站牌查詢</Link>
          <a href="https://ibusplus.tbkc.gov.tw/" target="_blank" rel="noopener noreferrer" className={blueBtn}>前往 iBus+</a>
          <Btn onClick={resetChat} className={mutedBtn}>取消建立案件</Btn>
        </div>
      )}

      {/* 扣款判斷結果按鈕 */}
      {msg.isFareCheckResult && fareCheckStep === 'done' && (() => {
        const fd = msg.fareCheckData || {};
        const IBUSPLUS_FARE_URL = 'https://ibusplus.tbkc.gov.tw/fareSearch';
        const isTwoSection = fd.fare_check_result === 'possible_two_section'
          || fd.fare_segment_count === 2
          || fd.fare_segment_label === '兩段票'
          || fd.full_fare_basis === 30
          || fd.full_fare_amount === 30;
        const isOneSection = fd.fare_check_result === 'likely_one_section' && !isTwoSection;
        const isNoData = !isTwoSection && !isOneSection;
        const doReset = () => {
          setFareCheckStep('route');
          setFareCheckData({});
          setChatState(prev => ({ ...prev, phase: 'fare_check' }));
          addMsg('assistant', '好的，請重新輸入搭乘路線（例如：6、紅57、205 中華幹線）。');
        };
        const backToFareCard = () => {
          setFareCheckStep(null);
          setFareCheckData({});
          setChatState({ phase: 'advice', caseCategory: 'fare_card', draft: {} });
          addMsg('assistant', '好的，返回票卡問題選單。請選擇您遇到的問題類型：', { isQACategoryPanel: true, qaCategory: 'fare_card' });
        };
        const showIbusConfirm = () => {
          addMsg('assistant', `您也可以透過 iBus+ 官方票價查詢再次確認站牌到站牌票價：\n${IBUSPLUS_FARE_URL}\n\n若查詢後仍認為扣款異常，我可以協助您建立票卡問題案件。`, { isIbusFareConfirm: true, fareCheckData: { ...fd } });
        };
        return (
          <div className="mt-2 space-y-2">
            {/* 兩段票重點提示卡 */}
            {isTwoSection && (
              <div className="rounded-2xl border border-amber-200 bg-amber-50/90 p-3 shadow-sm">
                <div className="flex items-start gap-2.5">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-700 mt-0.5">
                    <AlertTriangle className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="mb-1.5 inline-flex items-center rounded-full bg-amber-200 px-2.5 py-0.5 text-xs font-extrabold text-amber-950">
                      初步判斷：兩段票
                    </div>
                    <p className="text-xs leading-5 font-medium text-slate-800">
                      依照您提供的路線與上下車站，這趟區間可能屬於<strong className="font-bold text-amber-900">兩段票</strong>，因此<strong className="font-bold text-slate-900">扣款金額可能會比一段票高</strong>。這只是<strong className="font-semibold">初步判斷</strong>，若您仍認為扣款異常，仍可繼續建立票卡問題案件。
                    </p>
                    {(fd.full_fare_basis === 30 || fd.full_fare_amount === 30) && (
                      <p className="mt-1.5 text-xs font-medium text-amber-900">兩段票參考票價：全票 30 元 ／ 學生電子票證 20 元 ／ 學生投現 30 元 ／ 半票 16 元</p>
                    )}
                  </div>
                </div>
              </div>
            )}
            {/* 一段票資訊卡 */}
            {isOneSection && (
              <div className="rounded-xl border border-blue-200 bg-blue-50 p-3 flex items-start gap-2">
                <Info className="h-4 w-4 text-blue-500 mt-0.5 shrink-0" />
                <p className="text-xs text-blue-700 leading-5">初步判斷：一段票。若扣款金額仍高於預期，可能需要進一步確認刷卡紀錄或其他交易情形。</p>
              </div>
            )}
            {/* 資料不足 */}
            {isNoData && (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 flex items-start gap-2">
                <Info className="h-4 w-4 text-slate-400 mt-0.5 shrink-0" />
                <p className="text-xs text-slate-600 leading-5">目前系統內站對站票價資料尚未完整對應，或本次查詢結果可能需要再確認。如有疑慮，您可以先透過 iBus+ 官方票價查詢確認票價。</p>
              </div>
            )}
            <div className="flex flex-wrap gap-2">
              {isTwoSection || isOneSection ? (
                <>
                  <Btn onClick={() => { addMsg('assistant', '好的，沒問題！如果之後有需要再找我 😊'); resetChat(); }} className={mutedBtn}>我了解，暫不建立案件</Btn>
                  <Btn onClick={async () => { setLoading(true); await startFareCheckCaseCollection(fd, '我仍認為有問題，建立案件'); setLoading(false); }} disabled={loading} className={`${primaryBtn} disabled:opacity-50`}>我仍認為有問題，建立案件</Btn>
                  <Btn onClick={doReset} className={amberBtn}>重新輸入搭乘資訊</Btn>
                  <Btn onClick={showIbusConfirm} className={skyBtn}>我仍有疑慮，前往 iBus+ 票價查詢</Btn>
                </>
              ) : (
                <>
                  <a href={IBUSPLUS_FARE_URL} target="_blank" rel="noopener noreferrer" className={skyBtn}>前往 iBus+ 票價查詢</a>
                  <Btn onClick={doReset} className={amberBtn}>重新查詢票價</Btn>
                  <Btn onClick={async () => { setLoading(true); await startFareCheckCaseCollection(fd, '建立票卡問題案件'); setLoading(false); }} disabled={loading} className={`${primaryBtn} disabled:opacity-50`}>建立票卡問題案件</Btn>
                  <Btn onClick={backToFareCard} className={mutedBtn}>返回票卡問題</Btn>
                </>
              )}
            </div>
          </div>
        );
      })()}

      {/* iBus+ 票價確認後按鈕 */}
      {msg.isIbusFareConfirm && (() => {
        const fd = msg.fareCheckData || {};
        const IBUSPLUS_FARE_URL = 'https://ibusplus.tbkc.gov.tw/fareSearch';
        const doReset = () => {
          setFareCheckStep('route');
          setFareCheckData({});
          setChatState(prev => ({ ...prev, phase: 'fare_check' }));
          addMsg('assistant', '好的，請重新輸入搭乘路線（例如：6、紅57、205 中華幹線）。');
        };
        return (
          <div className="mt-2 flex flex-wrap gap-2">
            <a href={IBUSPLUS_FARE_URL} target="_blank" rel="noopener noreferrer" className={skyBtn}>前往 iBus+ 票價查詢</a>
            <Btn onClick={async () => { setLoading(true); await startFareCheckCaseCollection(fd, '建立票卡問題案件'); setLoading(false); }} disabled={loading} className={`${primaryBtn} disabled:opacity-50`}>建立票卡問題案件</Btn>
            <Btn onClick={doReset} className={amberBtn}>重新查詢票價</Btn>
          </div>
        );
      })()}

      {/* 路線規劃導向 */}
      {msg.isRoutePlanning && (
        <div className="mt-2 flex flex-wrap gap-2">
          <a href="https://ibusplus.tbkc.gov.tw/" target="_blank" rel="noopener noreferrer" className={blueBtn}>前往 iBus+</a>
          <Link to="/bus-search" className={primaryBtn}>前往站牌查詢</Link>
          <Link to="/" className={mutedBtn}>返回首頁</Link>
        </div>
      )}

      {/* 票卡問題快速引導 — 四類快捷按鈕 */}
      {msg.isFareCardQuickReply && (
        <div className="mt-3 space-y-2">
          <div className="flex flex-wrap gap-2">
            <Btn
              onClick={() => {
                addMsg('user', '刷卡扣款異常');
                addMsg('assistant', fareCheckIntro, { isFareCheckIntro: true });
                setChatState({ phase: 'fare_check', caseCategory: 'fare_card', draft: {} });
                setFareCheckStep('intro');
                setFareCheckData({});
              }}
              className="text-xs rounded-full px-3.5 py-1.5 bg-white border border-amber-300 text-amber-700 hover:bg-amber-50 transition-colors font-medium"
            >
              💳 刷卡扣款異常
            </Btn>
            <Btn
              onClick={() => {
                addMsg('user', '票價查詢');
                addMsg('assistant', '好的，我來協助您查詢票價。請依序告訴我您搭乘的路線、方向與上下車站，我會幫您確認是一段票或兩段票。\n\n請問您搭乘的是哪一條港都客運路線？（例如：6、紅57、205 中華幹線）');
                setChatState({ phase: 'fare_check', caseCategory: 'fare_card', draft: {} });
                setFareCheckStep('route');
                setFareCheckData({});
              }}
              className="text-xs rounded-full px-3.5 py-1.5 bg-white border border-emerald-300 text-emerald-700 hover:bg-emerald-50 transition-colors font-medium"
            >
              🔍 票價查詢
            </Btn>
            <Btn
              onClick={() => {
                addMsg('user', '票卡感應不到');
                addMsg('assistant', '好的，票卡感應不到可能與卡片狀態、刷卡機感應或操作方式有關。為了協助您建立案件，請提供以下資訊：\n\n• 搭乘路線與方向\n• 發生日期與大約時間\n• 上車站牌\n• 您使用的票卡類型（一卡通、悠遊卡、行動支付等）\n• 感應不到時的狀況描述（例如：完全無反應、錯誤嗶聲等）\n\n請先告訴我您搭乘的是哪一條路線？');
                setChatState({ phase: 'collecting', caseCategory: 'fare_card', draft: { category: '票卡感應不到' } });
              }}
              className="text-xs rounded-full px-3.5 py-1.5 bg-white border border-sky-300 text-sky-700 hover:bg-sky-50 transition-colors font-medium"
            >
              📡 票卡感應不到
            </Btn>
            <Btn
              onClick={() => {
                addMsg('user', '其他票卡問題');
                addMsg('assistant', '好的，請問您遇到的是哪一種票卡問題？例如：\n• 未搭乘卻被扣款\n• 退費問題\n• 票卡無法使用\n• 其他票卡問題\n\n請簡單描述您的狀況，我會協助您建立案件。');
                setChatState({ phase: 'collecting', caseCategory: 'fare_card', draft: {} });
              }}
              className="text-xs rounded-full px-3.5 py-1.5 bg-white border border-slate-300 text-slate-600 hover:bg-slate-50 transition-colors font-medium"
            >
              💬 其他
            </Btn>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link to="/ticket-issue" className="text-xs rounded-full px-3 py-1.5 bg-primary/5 border border-primary/20 text-primary hover:bg-primary/10 transition-colors font-medium">
              📋 票卡常見問題 Q&amp;A
            </Link>
          </div>
        </div>
      )}

      {/* 遺失物快速引導 */}
      {msg.isLostItemQuickReply && (
        <div className="mt-3 flex flex-wrap gap-2">
          <Link to="/lost-found" className="text-xs rounded-full px-3 py-1.5 bg-white border border-sky-300 text-sky-700 hover:bg-sky-50 transition-colors font-medium">
            🔍 搜尋招領物品
          </Link>
          <Btn
            onClick={() => addMsg('assistant', '好的，請告訴我您遺失了什麼，以及大約在哪條路線、哪個站牌遺失的。')}
            className="text-xs rounded-full px-3 py-1.5 bg-white border border-slate-300 text-slate-600 hover:bg-slate-50 transition-colors font-medium"
          >
            💬 繼續描述遺失物
          </Btn>
          <Btn
            onClick={() => {
              addMsg('user', '我要建立遺失物通報');
              addMsg('assistant', '可以，我會協助您建立遺失物通報案件。請問您遺失的是什麼物品？');
              setChatState({ phase: 'collecting', caseCategory: 'lost_item', draft: {} });
            }}
            className="text-xs rounded-full px-3 py-1.5 bg-white border border-orange-300 text-orange-700 hover:bg-orange-50 transition-colors font-medium"
          >
            📝 建立遺失物通報
          </Btn>
        </div>
      )}

      {/* 追蹤查詢結果 */}
      {msg.isTrackResult && (
        <div className="mt-2">
          <Link to={`/track?case=${msg.caseId}`} className={primaryBtn}>前往完整案件頁面</Link>
        </div>
      )}
    </>
  );
}