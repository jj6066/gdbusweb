// React 認證上下文 - Base44 SDK 脫離版
// 使用本地 mock base44 層進行開發測試，不依賴外部後端

import React, { createContext, useState, useContext, useEffect } from 'react';
// 基於 base44Client.js 中的 mock layer (see src/api/base44Client.js)
import { base44 } from '@/api/base44Client.js';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoadingAuth, setIsLoadingAuth] = useState(true);
  const [isLoadingPublicSettings, setIsLoadingPublicSettings] = useState(true);
  const [authError, setAuthError] = useState(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [appPublicSettings, setAppPublicSettings] = useState(null); // Contains only { id, public_settings }

  useEffect(() => {
    checkAppState();
  }, []);

  const checkAppState = async () => {
    try {
      setIsLoadingPublicSettings(true);
      setAuthError(null);
      
      // 檢查應用公設定 (不需要 token)
      // 這會告訴我們如果 auth 是必需的、使用者未註冊等資訊
      // 注意：在 mock 模式下，我們跳過真實的 API 呼叫
      
      // 在本地開發模式，直接檢查 localStorage 中的認證狀態
      const storedUser = localStorage.getItem('gdbusweb_auth_state');
      if (storedUser) {
        const parsedUser = JSON.parse(storedUser);
        setUser(parsedUser);
        setIsAuthenticated(parsedUser.isLoggedIn || false);
      }
      
      setIsLoadingAuth(false);
      setAuthChecked(true);
      setIsLoadingPublicSettings(false);
    } catch (error) {
      console.error('Unexpected error:', error);
      setAuthError({
        type: 'unknown',
        message: error.message || 'An unexpected error occurred'
      });
      setIsLoadingPublicSettings(false);
      setIsLoadingAuth(false);
      setAuthChecked(true);
    }
  };

  const checkUserAuth = async () => {
    try {
      // 檢查使用者是否已認證 - 使用 mock base44.auth.me()
      const currentUser = await base44.auth.me();
      setUser(currentUser);
      setIsAuthenticated(!!currentUser.isLoggedIn);
      setIsLoadingAuth(false);
      setAuthChecked(true);
    } catch (error) {
      console.error('User auth check failed:', error);
      setIsLoadingAuth(false);
      setIsAuthenticated(false);
      setAuthChecked(true);
      
      // 如果使用者認證失敗，可能是 Token 已過期
      if (error.status === 401 || error.status === 403) {
        setAuthError({
          type: 'auth_required',
          message: 'Authentication required'
        });
      }
    }
  };

  const logout = (shouldRedirect = true) => {
    setUser(null);
    setIsAuthenticated(false);
    
    // 清除 localStorage 中的認證狀態
    localStorage.removeItem('gdbusweb_auth_state');
    
    // mock logout - 不再嘗試調用真實的 SDK 方法
    console.log('[Auth] User logged out locally');
  };

  const navigateToLogin = () => {
    // 在本地環境只記錄，不實際重新導向
    console.log('[Auth] Would navigate to login page');
    // window.location.href = '/login'; // 啟用此行可在本地測試導航
  };

  return (
    <AuthContext.Provider value={{ 
      user, 
      isAuthenticated, 
      isLoadingAuth,
      isLoadingPublicSettings,
      authError,
      appPublicSettings,
      authChecked,
      logout,
      navigateToLogin,
      checkUserAuth,
      checkAppState
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};