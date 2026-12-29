# GDBUS 資料庫

網站主 API 的營運資料庫已改為本機 PostgreSQL `gdserver`，連線角色為 `gdbus_app`。連線參數由專案根目錄 `.env.postgres` 提供；該檔案含密碼，權限應維持僅限服務帳號讀取。API 不會在啟動時自動建立或灌入正式資料，避免重複初始化或覆蓋現有資料。

`gdserver.db`、`gdbus.db` 與 `database/gdserver.sql` 是歷史遷移來源；網站與 AI 服務執行時不讀寫 SQLite。依需求，舊 `gdbus.db` 的 `routes`、`cartarj`、`tarj`、`pavement`（共 45,113 筆）已從來源資料庫及 PostgreSQL 封存表刪除；原始 SQLite 檔案已執行 VACUUM。LINE 對話來源 `_users` 與 `_log` 當時均為 0 筆；執行資料使用下述 PostgreSQL 表。PostgreSQL 備份應涵蓋 `gdserver` 與 `server/uploads` 附件目錄。

PostgreSQL 主資料表包括 staff、login_log、op_log、notice、notice_file、depot、stop、timetable、time_slot、route、route_stop、route_time、faq。主鍵使用 identity；布林欄位使用 BOOLEAN。route、stop 與 route_stop 以 2026-11-18 Excel 為主，80 條路線全部配置至站場，其中先前找不到 SQLite 對應站場的 16 條已指定為加昌站。

網站 API 維持 Node.js 服務（預設 5171），前臺使用 5173、後臺使用 5172。API 使用 PostgreSQL 非同步連線池；單次多筆更新以同一個 PoolClient 執行交易。API 重啟後管理者需重新登入。

`qiguan_line.py`、`qiguan_line_onlyrag.py` 與 `qiguan_ragmain.py` 共用 PostgreSQL `gdserver`：`line_chat_user` 保存 LINE 使用者資料，`line_chat_log` 保存使用者與助理訊息。RAG 管理頁的使用者與對話紀錄也從這兩張表讀取。表結構由 `postgres_chat.py` 冪等建立；資料庫連線資訊來自 `.env.postgres`。

站站時刻表另使用 PostgreSQL 的 `route_trip`（班次）及 `route_trip_stop_time`（每班每站時間）兩表；每條路線只保存實際服務站點與班次，不建立 3,000 站乘以 3 種日別的空白矩陣。`service_day_setting` 保存今天採用的日別，手動設定只對當日有效，隔日自動回到週一至週五平日、週六日假日的判斷。原有時刻表範本與 `route_time` 首站發車時間資料保留。表結構見 `database/station-timetable.postgresql.sql`，API 啟動時也會以冪等方式確保這三張表存在。
