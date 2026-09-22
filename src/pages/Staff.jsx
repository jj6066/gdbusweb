import React from "react";
import { useAuth } from "@/lib/AuthContext";
import { useElderlyMode } from "@/lib/ElderlyModeContext";
import AppLayout from "@/components/layout/AppLayout";
import Navbar from "@/components/layout/Navbar";

const StaffPage = () => {
  const { user, isLoadingAuth, logout } = useAuth();
  const { isElderly, setIsElderly } = useElderlyMode();

  // 檢查認證狀態
  if (isLoadingAuth) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-border"></div>
      </div>
    );
  }

  // 未認證則導向登入頁面
  if (!user) {
    const navigate = useNavigate();
    navigate("/login");
    return null;
  }

  return (
    <AppLayout>
      <Navbar user={user} isElderly={isElderly} setIsElderly={setIsElderly} />
      
      <main className="flex min-h-screen flex-col pt-20">
        <div className="flex-1 bg-background p-8">
          <h1 className="text-3xl font-bold text-foreground mb-6">
            後台管理系統
          </h1>

          {/* 欢迎訊息 */}
          <div className="bg-card rounded-lg p-4 mb-8 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-full bg-primary flex items-center justify-center flex-shrink-0">
                <svg
                  className="w-6 h-6 text-primary-foreground"
                  fill="none"
                  strokeWidth={2}
                  strokeCurrentColor="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path d="M12 1v4m0 12v4m7-7h-7M6 8h7m4 0l3 3m0-5l-3 3" />
                </svg>
              </div>
              
              <div>
                <p className="font-medium text-foreground">
                  欢迎歸來， {user.display_name || user.login_name}
                </p>
                <p className="text-sm text-muted-foreground">
                  角色: {user.role || 'SYSTEM_ADMIN'}
                </p>
              </div>
            </div>
          </div>

          {/* 快捷導航卡片 */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            
            {/* 案件管理卡片 */}
            <div 
              onClick={() => navigate('/case-management')}
              className="card hover:bg-primary/5 cursor-pointer transition-colors rounded-lg p-6 border-border"
            >
              <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center mb-3">
                <svg 
                  className="w-6 h-6 text-primary" 
                  fill="none" 
                  strokeWidth={2} 
                  strokeCurrentColor="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path d="M12 1v4m0 12v4m7-7h-7M6 8h7m4 0l3 3m0-5l-3 3" />
                </svg>
              </div>
              <h3 className="font-medium text-foreground">案件管理</h3>
              <p className="text-sm text-muted-foreground mt-1">處理與查詢客運案件</p>
            </div>

            {/* 員工管理卡片 */}
            <div 
              onClick={() => navigate('/staff/users')}
              className="card hover:bg-primary/5 cursor-pointer transition-colors rounded-lg p-6 border-border"
            >
              <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center mb-3">
                <svg 
                  className="w-6 h-6 text-primary" 
                  fill="none" 
                  strokeWidth={2} 
                  strokeCurrentColor="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path d="M12 1v4m0 12v4m7-7h-7M6 8h7m4 0l3 3m0-5l-3 3" />
                </svg>
              </div>
              <h3 className="font-medium text-foreground">員工管理</h3>
              <p className="text-sm text-muted-foreground mt-1">管理使用者帳號與權限</p>
            </div>

            {/* 公告管理卡片 */}
            <div 
              onClick={() => navigate('/announcements')}
              className="card hover:bg-primary/5 cursor-pointer transition-colors rounded-lg p-6 border-border"
            >
              <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center mb-3">
                <svg 
                  className="w-6 h-6 text-primary" 
                  fill="none" 
                  strokeWidth={2} 
                  strokeCurrentColor="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path d="M12 1v4m0 12v4m7-7h-7M6 8h7m4 0l3 3m0-5l-3 3" />
                </svg>
              </div>
              <h3 className="font-medium text-foreground">公告管理</h3>
              <p className="text-sm text-muted-foreground mt-1">發布與編輯系統公告</p>
            </div>

          </div>

          {/* 權限提醒 */}
          {user.role !== 'SYSTEM_ADMIN' && (
            <div className="bg-destructive/5 rounded-lg p-4 mb-8 border-destructive/20">
              <p className="text-destructive text-sm font-medium">
                ⚠️ 您目前擁有 {user.role || '客服'} 權限，部分功能可能受到限制
              </p>
            </div>
          )}

          {/* 登出按鈕 */}
          <div className="mt-8 pt-8 border-t border-border">
            <Button 
              variant="outline" 
              size="sm"
              onClick={() => logout()}
              className="w-full justify-center"
            >
              登出系統
            </Button>
          </div>
        </div>
      </main>
    </AppLayout>
  );
};

export default StaffPage;