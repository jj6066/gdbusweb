# 港都客運管理資料庫

資料庫：專案根目錄 gdserver.db。啟動 API 時會建立資料表並建立唯一管理者 admin，初始密碼 admin（以 scrypt 雜湊儲存）。既有前臺公告只在首次建立資料庫時匯入。

資料表：staff、login_log、op_log、notice、notice_file。結構見 gdserver.sql。時間以 UTC ISO 字串儲存，畫面以 Asia/Taipei 顯示。

使用 Node.js 24（最低 22.13）。

啟動前臺：npm run dev（5173）。
啟動後臺：npm run dev:admin（5172）。
同時啟動前後臺：npm run dev:all。
兩個指令會自動檢查並啟動共用 API（127.0.0.1:5171）。兩個開發伺服器代理 /api，因此瀏覽器只需使用 5172 和 5173。共用 API 背景執行，關閉其中一個網站不會使另一個網站失去資料連線；API 日誌位於 logs/api.log。

測試：npm run test:server。建置：npm run build、npm run build:admin。

員工帳號建立後固定。系統管理者只保留 admin；員工 staff 與主管 lead 權限相同。新增帳號與密碼重設後須修改密碼。管理登入有效期 8 小時，API 重啟後需重新登入。

公告採純文字正文。發布時間、生效時間及到期時間控制前臺可見性。排程每 15 秒檢查，前臺公告每 5 秒重新讀取。重要公告按排序顯示前 5 筆。只有草稿可刪除，其他公告可下架或封存。

附件儲存在 server/uploads，限制每檔 5 MB、每則最多 10 個。未發布附件只能透過已登入 API 讀取。使用 DELETE journal 模式，交易提交後資料保存於 gdserver.db，寫入時可能短暫產生 journal 檔。資料庫與上傳檔案不納入 Git。備份時使用 SQLite 一致性備份並保存 server/uploads。

客服與 AI 知識庫目前仍是介面預覽；站場、路線、站牌及班表已接上資料庫。

營運資料表：depot、stop、timetable、time_slot、route、route_stop、route_time。範本類型固定 weekday、holiday、special。time_slot.tt_id 對應 timetable.id；路線匯入後保存獨立 route_time，不保留範本關聯。站牌名稱可以重複，去回程站序各自排序，同方向可重複使用同一站牌以支援環狀路線。

站場或站牌被路線使用時不能刪除，可以停用。停用站牌不提供新增選取，既有路線關聯保留。特殊班表必須指定 date。站場、路線儲存後前臺定期讀取更新；站場停用時，所屬路線不對外顯示。

第一次營運資料遷移只匯入現有前臺站場。路線、站牌及時刻表由管理者建立，不自動匯入舊路線或填入模擬班次。

API：/api/admin/depots、/api/admin/stops、/api/admin/timetables、/api/admin/routes。路線詳情包括 stops 與 times；範本詳情包括 slots。匯入與複製分別為 POST /api/admin/routes/:id/import、POST /api/admin/timetables/:id/copy。
