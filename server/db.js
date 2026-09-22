// 🐘 PostgreSQL 連線配置 (gdbus_app 權限帳號)
require('dotenv').config();

const { Pool } = require('pg');

// 從環境變數讀取資料庫連線字串
// 預設值適用於 Docker 開發環境：host.docker.internal:5432/gdbus
const connectionString = process.env.DATABASE_URL || 
  `postgresql://gdbus_app:${process.env.POSTGRES_PASSWORD || 'admin'}@host.docker.internal:5432/gdbus?sslmode=disable`;

// 建立連線池
const pool = new Pool({
  connectionString,
  // 生產環境建議啟用 connectionTimeoutMillis
  connectionTimeoutMillis: 2000,
});

// 清理連線 (應用程式結束時)
pool.on('error', (err) => {
  console.error('⚠️ PostgreSQL 連線池錯誤:', err);
  process.exit(-1);
});

module.exports = { pool };