# 容器服務管理

容器啟動後由 Supervisor 管理 api、front、admin、rag、line 及 OpenClaw gateway。各服務自動重啟，日誌在 logs/service-*.log。

現有容器已管理五個港都服務；既有 gateway 保持原來的 PID 1 啟動方式。

在 Docker 主機的 gdbus-env Compose 目錄套用：

```sh
docker compose stop web
docker compose rm -f web
docker compose up -d --no-deps --force-recreate openclaw
```

web 是原本獨立前臺容器，停止並移除後可釋放主機的 5173 連接埠；不刪除 volumes。openclaw 的新 command 會啟動全部服務。restart: unless-stopped 已保留。

容器內查看服務：

```sh
cd /home/eric/projects/gdbusweb
.venv-ai/bin/python scripts/services.py status
.venv-ai/bin/python scripts/services.py restart front
```

程式、Supervisor 設定、Python 環境及資料位於持久化 volume。

## RAG GPU

Embedding (`intfloat/multilingual-e5-base`) and reranker (`BAAI/bge-reranker-v2-m3`) use CUDA in both AI service launchers. The AI virtual environment uses `torch==2.9.1+cu128`; install with `.venv-ai/bin/python -m pip install torch==2.9.1 --index-url https://download.pytorch.org/whl/cu128`. Model load logs show their actual device. FAISS itself remains CPU-based.

5175 forwards inference to 5174 via `SSAS_RAG_API_BASE_URL` (default `http://127.0.0.1:5174`). Only 5174 loads E5/reranker and FAISS. Support histories use a separate namespace in 5174; LINE database logging stays in 5175.
