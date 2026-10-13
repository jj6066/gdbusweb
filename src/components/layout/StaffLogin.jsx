import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/lib/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FormControl, FormDescription, FormField, FormItem, FormLabel } from "@/components/ui/form";
import { useToast } from "@/components/use-toast";

export default function StaffLogin() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const navigate = useNavigate();
  const { login, user } = useAuth();
  const { toast } = useToast();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      const result = await login(username, password);

      if (!result.success) {
        toast({
          title: "登入失敗",
          description: result.error || "無效的認證憑據",
          variant: "destructive",
        });
        return;
      }

      // JWT token 已由 login 函數存儲至 localStorage
      // 根據 role 自動導向
      if (result.user.role === "SYSTEM_ADMIN") {
        navigate("/staff");
      } else {
        navigate("/");
      }
    } catch (err) {
      console.error("Login error:", err);
      toast({
        title: "登入錯誤",
        description: "發生未預期的錯誤，請稍後再試",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  if (user?.isAuthenticated) {
    // 已登入則直接導向對應頁面
    if (user.role === "SYSTEM_ADMIN") {
      navigate("/staff");
    } else {
      navigate("/");
    }
    return null;
  }

  return (
    <div className="max-w-md w-full space-y-8 p-6 bg-white rounded-lg shadow-sm border">
      <h2 className="text-xl font-semibold text-center tracking-tight">員工登入</h2>

      <form onSubmit={handleLogin} className="space-y-6">
        {/* 用戶名欄位 */}
        <FormField>
          <FormLabel htmlFor="staff_username">使用者帳號</FormLabel>
          <FormControl>
            <Input
              id="staff_username"
              type="text"
              placeholder="請輸入您的使用者帳號"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
            />
          </FormControl>
        </FormField>

        {/* 密碼欄位 */}
        <FormField>
          <FormLabel htmlFor="staff_password">密碼</FormLabel>
          <FormControl>
            <Input
              id="staff_password"
              type="password"
              placeholder="請輸入您的密碼"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </FormControl>
        </FormField>

        {/* 登入按鈕 */}
        <Button
          type="submit"
          disabled={isLoading}
          className="w-full py-2.5 px-4 text-lg font-medium rounded-md transition-colors focus:outline-none focus:ring-2 focus:ring-primary-600 hover:bg-primary/90"
        >
          {isLoading ? (
            <span className="flex items-center justify-center">
              <svg
                className="-ml-1 mr-2 h-5 w-5 animate-spin opacity-70"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <circle
                  cx="12"
                  cy="12"
                  r="10"
                  strokeOpacity="0.25"
                />
                <path
                  d="M4 12a8 8 0 018-8v3a9 9 0 01-9 9z"
                />
              </svg>
              登入中...
            </span>
          ) : (
            "登入"
          )}
        </Button>
      </form>
    </div>
  );
}