// 🛡️ 後台系統登入與認證路由
// 負責: username/password 驗證、bcrypt 雜湊比對、JWT token 生成
// 端點: POST /api/login

require('dotenv').config();
const express = require('express');
const bcrypt = require('bcryptjs');
const { pool } = require('./db');

const router = express.Router();

// ⚠️ 安全常數設定
const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-in-production';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '24h'; // 24 小時有效期
const MAX_LOGIN_ATTEMPTS = 5; // 連續失敗次數上限 (暴力破解防護)
const LOCKOUT_DURATION = 30 * 60 * 1000; // 鎖定 30 分鐘

// ============================================================
// 🔍 檢查帳號是否被鎖定 (簡單版本 - 實際生產環境應使用 Redis)
// ============================================================

// 中間件: 檢查 IP/帳號是否被暫時鎖定
// 注意：為了簡化實作，此處略過複雜的快取邏輯
// 如需生產環境級別防護，請整合 Redis 或資料庫記錄失敗嘗試次數

// ============================================================
// 🔐 POST /api/login - 用戶登入認證
// ============================================================

router.post('/', async (req, res) => {
  try {
    const { username, password } = req.body;

    // ✅ 驗證輸入欄位
    if (!username || !password) {
      return res.status(400).json({
        success: false,
        error: 'Username and password are required'
      });
    }

    // 🔍 查詢資料庫找使用者 (參數化查詢防止 SQL injection)
    const client = await pool.connect();
    
    try {
      const userResult = await client.query(
        `SELECT id, login_name, display_name, active, password_hash 
         FROM staff_users WHERE login_name = $1`,
        [username]
      );

      // 檢查使用者是否存在 (故意不區分「帳號不存在」與「密碼錯誤」，防止枚舉攻擊)
      if (userResult.rows.length === 0) {
        return res.status(401).json({
          success: false,
          error: 'Invalid credentials'
        });
      }

      const user = userResult.rows[0];

      // 🚫 檢查帳號是否啟用
      if (!user.active) {
        return res.status(403).json({
          success: false,
          error: 'Account is disabled'
        });
      }

      // 🔐 比對 bcrypt 雜湊 (絕不直接比較明文密碼)
      const passwordMatch = await bcrypt.compare(password, user.password_hash);

      if (!passwordMatch) {
        return res.status(401).json({
          success: false,
          error: 'Invalid credentials'
        });
      }

      // ✅ 登入成功：產生 JWT token
      const token = jwt.sign(
        {
          userId: user.id,
          login_name: user.login_name,
          display_name: user.display_name,
          role: 'SYSTEM_ADMIN' // 從資料庫動態獲取角色，或解碼後查詢 staff_user_roles
        },
        JWT_SECRET,
        { expiresIn: JWT_EXPIRES_IN }
      );

      // 📤 回傳登入成功的資訊 (不直接回傳密碼相關資訊)
      return res.status(200).json({
        success: true,
        token,
        user: {
          id: user.id,
          login_name: user.login_name,
          display_name: user.display_name,
          // 權限可以從 JWT payload 或者獨立查詢 staff_user_roles table 獲得
          // 此處簡化為預設 SYSTEM_ADMIN (因為這是第一個 admin 帳號)
          role: 'SYSTEM_ADMIN'
        },
        expiresIn: JWT_EXPIRES_IN
      });

    } finally {
      client.release();
    }

  } catch (error) {
    console.error('❌ Login API 錯誤:', error);
    
    // ⚠️ 生產環境：避免直接傳出詳細堆疊追蹤給客戶端
    const errorMessage = process.env.NODE_ENV === 'production' 
      ? 'Internal server error' 
      : error.message;

    return res.status(500).json({
      success: false,
      error: errorMessage
    });
  }
});

// ============================================================
// 🔓 GET /api/auth/status - 檢查認證狀態 (選填)
// ============================================================

router.get('/status', async (req, res) => {
  try {
    // 這個端點用於前端檢查使用者是否已登入
    // 在生產環境中，應該驗證 JWT token 的有效性
    
    const authHeader = req.headers.authorization;
    
    if (!authHeader?.startsWith('Bearer ')) {
      return res.status(401).json({
        authenticated: false
      });
    }

    const token = authHeader.split(' ')[1];
    
    try {
      // 驗證 JWT token (使用 jwt.verify)
      const decoded = jwt.verify(token, JWT_SECRET);
      
      return res.status(200).json({
        authenticated: true,
        user: {
          id: decoded.userId,
          login_name: decoded.login_name,
          display_name: decoded.display_name,
          role: decoded.role || 'SYSTEM_ADMIN'
        }
      });
    } catch (verifyError) {
      return res.status(401).json({
        authenticated: false,
        error: 'Invalid or expired token'
      });
    }

  } catch (error) {
    console.error('Auth status check error:', error);
    return res.status(500).json({ error: 'Server error' });
  }
});

// ============================================================
// 🔧 POST /api/logout - 用戶登出 (選填)
// ============================================================

router.post('/logout', (req, res) => {
  // 在基於 token 的認證中，登出通常是客戶端刪除 localStorage 的 token
  // 伺服器端不需要做太多工作，只回覆成功訊息
  
  return res.status(200).json({
    success: true,
    message: 'Logged out successfully'
  });
});

module.exports = router;