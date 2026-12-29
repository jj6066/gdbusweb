**Welcome to your Base44 project** 

**About**

View and Edit  your app on [Base44.com](http://Base44.com) 

This project contains everything you need to run your app locally.

**Edit the code in your local development environment**

Any change pushed to the repo will also be reflected in the Base44 Builder.

**Prerequisites:** 

1. Clone the repository using the project's Git URL 
2. Navigate to the project directory
3. Install dependencies: `npm install`
4. Create an `.env.local` file and set the right environment variables

```
VITE_BASE44_APP_ID=your_app_id
VITE_BASE44_APP_BASE_URL=your_backend_url

e.g.
VITE_BASE44_APP_ID=cbef744a8545c389ef439ea6
VITE_BASE44_APP_BASE_URL=https://my-to-do-list-81bfaad7.base44.app
```

Run the app: `npm run dev`

**Publish your changes**

Open [Base44.com](http://Base44.com) and click on Publish.

**Docs & Support**

Documentation: [https://docs.base44.com/Integrations/Using-GitHub](https://docs.base44.com/Integrations/Using-GitHub)

Support: [https://app.base44.com/support](https://app.base44.com/support)


## 本地 AI 客服

- API：5171；管理後臺：5172；前臺：5173。
- RAG 知識管理：5174（qiguan_ragmain.py）。
- 網站／LINE 客服 API：5175（qiguan_line.py）。
- 兩個 AI 服務使用 gdbus.json；LINE 對話紀錄與使用者資料寫入 PostgreSQL `gdserver` 的 `line_chat_log`、`line_chat_user`。
- 舊 `gdbus.db` 的 `routes`、`cartarj`、`tarj`、`pavement` 已依需求從 SQLite 與 PostgreSQL 刪除；SQLite 檔已 VACUUM。網站執行期不使用 SQLite。
- 网站自由問答與 LINE 共用 rag_answers.py；客訴、票卡等快捷流程仍保留。
- 啟動：npm run dev:ai；專案 Python 環境：.venv-ai。日誌：logs/gdbus-rag.log、logs/gdbus-line.log。
- 請先在 5174 建立、選擇知識庫並匯入 PDF，才會產生有來源的回答。
