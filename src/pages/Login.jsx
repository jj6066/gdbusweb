import React, { useState, useEffect } from "react";
import { useRouter } from "react-router-dom";
import { Button } from "@/components/ui/button.jsx";
import { Input } from "@/components/ui/input.jsx";
import { Label } from "@/components/ui/label.jsx";
import { LogIn, Loader2, X } from "lucide-react";

export default function Login() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  // 檢查已存在的登入狀態 (登入後自動導向)
  useEffect(() => {
    const existingToken = localStorage.getItem("gdbusweb_auth_token");
    if (existingToken) {
      // Token 存在，自動導航至首頁或後台頁面
      const decoded = JSON.parse(
        atob(token.split(".")[1]).replace(/([A-Za-z0-9+/]{4})*/g, "$1 ")
      ).payload;
      
      // 簡單的 JWT decode (實際生產環境應使用 jwt.verify)
      router.push("/");
    }
  }, [router]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      // 🔐 呼叫後端 API 進行認證
      const response = await fetch("http://127.0.0.1:3001/api/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ username, password }),
      });

      const data = await response.json();

      if (data.success && data.token) {
        // ✅ 登入成功：儲存 JWT token 到 localStorage
        localStorage.setItem("gdbusweb_auth_token", data.token);
        
        // 儲存使用者資訊 (選填)
        localStorage.setItem(
          "gdbusweb_user",
          JSON.stringify(data.user)
        );

        // 🚦 導航至目標頁面 (首頁 /staff 或根據角色決定)
        const userRole = data.user?.role || "customer";
        if (userRole === "admin" || userRole === "SYSTEM_ADMIN") {
          router.push("/staff"); // 管理員導向後台入口
        } else {
          router.push("/"); // 一般用戶導向首頁
        }
      } else {
        // ❌ 登入失敗：顯示錯誤訊息 (統一顯示 "Invalid credentials" 防止資訊外洩)
        setError(data.error || "登入失敗，請檢查使用者名稱或密碼");
      }
    } catch (err) {
      console.error("❌ API 請求錯誤:", err);
      setError(
        "連線發生錯誤，請確認後端伺服器正常運行後再試"
      );
    } finally {
      setLoading(false);
    }
  };

  // ✅ 檢查頁面載入時是否已有有效 token (自動登入檢測)
  useEffect(() => {
    const token = localStorage.getItem("gdbusweb_auth_token");
    if (!token) {
      return; // 未登入，保持登入介面顯示
    }

    // 驗證 token 是否過期 (簡單檢查，實際應使用 jwt.verify)
    try {
      const payload = JSON.parse(
        atob(token.split(".")[1]).replace(/([A-Za-z0-9+/]{4})*/g, "$1 ")
      );
      
      // 檢查過期時間 (exp 欄位為 Unix 時間戳記)
      if (payload.exp * 1000 < Date.now()) {
        // Token 已過期，清除並顯示登入介面
        localStorage.removeItem("gdbusweb_auth_token");
        localStorage.removeItem("gdbusweb_user");
        setError("Session 已逾期，請重新登入");
      } else {
        // Token 有效，自動導向
        const userRole = payload.role || "customer";
        if (userRole === "admin" || userRole === "SYSTEM_ADMIN") {
          router.push("/staff");
        } else {
          router.push("/");
        }
      }
    } catch (err) {
      // Token 格式錯誤，清除並重新登入
      localStorage.removeItem("gdbusweb_auth_token");
      localStorage.removeItem("gdbusweb_user");
      setError("登入資訊損壞，請重新登入");
    }
  }, [router]);

  return (
    <div className="min-h-screen bg-background p-8">
      <div className="max-w-md w-full space-y-6 rounded-lg border p-8 shadow-xl">
        <h2 className="text-2xl font-bold text-center text-foreground">
          Staff Login
        </h2>
        <p className="text-center text-sm text-muted-foreground">
          登入以存取後台管理系統
        </p>

        {error && (
          <div role="alert" className="alert alert-error/50 dark:alert-error/90 mb-4">
            <svg className="w-4 h-4 inline mr-2" fill="none" stroke="currentColor">
              <path
                viewBox="0 0 24 24"
                strokeWidth={2}
                strokeCurrentColor="currentColor"
              >
                <path d="M12 1v4m0 12v4m7-7h-7M6 8h7m4 0l3 3m0-5l-3 3"/>
              </path>
            </svg>
            {error}
          </div>
        )}

        <form
          onSubmit={handleSubmit}
          className="space-y-4"
          autoComplete="off"
        >
          {/* Username 欄位 */}
          <div className="space-y-2">
            <Label htmlFor="username">Username</Label>
            <div className="relative">
              <LogIn
                className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                id="username"
                type="text"
                placeholder="admin"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
                autoComplete="username"
                className="pl-10 h-12 border-border"
              />
            </div>
          </div>

          {/* Password 欄位 */}
          <div className="space-y-2">
            <Label htmlFor="password">Password</Label>
            <div className="relative">
              <X
                className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                id="password"
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete="current-password"
                className="pl-10 h-12 border-border"
              />
            </div>

            {/* Forgot password link */}
            <div className="text-xs text-primary hover:underline mt-1">
              Forgot password?
            </div>
          </div>

          {/* 登入按鈕 */}
          <Button
            type="submit"
            disabled={loading}
            className="w-full h-12 font-medium transition-all duration-200"
            style={{
              backgroundColor: "hsl(var(--primary))",
              color: "white",
            }}
          >
            {loading ? (
              <>
                <Loader2
                  className="w-4 h-4 mr-2 animate-spin inline-block"
                />
                登入中...
              </>
            ) : (
              "Sign In"
            )}
          </Button>
        </form>
      </div>
    </div>
  );
}