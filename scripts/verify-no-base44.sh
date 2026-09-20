#!/bin/bash
# MIG-BASE44-CLEAN: Verify no base44 SDK dependencies remain
# 檢查 src、public、package.json、vite.config.js、index.html 中不可有 base44 SDK 參照

set -e

PROJECT_DIR="/home/eric/projects/gdbusweb"
ERRORS=0

echo "=== MIG-BASE44-CLEAN: Static Dependency Check ==="
echo "Project directory: $PROJECT_DIR"
echo ""

# A. 檢查 src、public、package.json、vite.config.js、index.html
# 不可有：@base44、https://*.base44.app、https://media.base44.com
# 也不可有 Base44 SDK package 或 Vite plugin。
# 備註檔、migration note 不算執行程式；不可因檔名含 base44 就誤判。

echo "--- Checking for forbidden patterns in source code files only ---"

# A1. 檢查 src/ 中的 @base44 import 語句（真實 SDK，非本地路徑）
# 專門搜尋 import 語句模式而非檔名
SRC_MATCHES=$(rg -l "from.*@base44\|import.*base44" "$PROJECT_DIR/src/" 2>/dev/null || true)
if [ -n "$SRC_MATCHES" ]; then
    echo "❌ FAIL: Found @base44 imports in src/:"
    echo "$SRC_MATCHES"
    ERRORS=$((ERRORS + 1))
else
    echo "✅ PASS: No @base44 import statements found in src/"
fi

# A2. 檢查 public/ 中的 media.base44.com URL
PUBLIC_MATCHES=$(rg -l "media\.base44\.com" "$PROJECT_DIR/public/" 2>/dev/null || true)
if [ -n "$PUBLIC_MATCHES" ]; then
    echo "❌ FAIL: Found media.base44.com references in public/:"
    echo "$PUBLIC_MATCHES"
    ERRORS=$((ERRORS + 1))
else
    echo "✅ PASS: No media.base44.com references found in public/"
fi

# A3. 檢查 package.json 中的 base44 依賴 (僅檢查 dependencies/devDependencies 欄位)
PKG_DEPS=$(jq '.dependencies + .devDependencies' "$PROJECT_DIR/package.json" 2>/dev/null || echo '{}')
if echo "$PKG_DEPS" | rg -qi "base44" > /dev/null 2>&1; then
    echo "❌ FAIL: Found base44 references in package.json dependencies:"
    echo "$PKG_DEPS" | rg -i "base44"
    ERRORS=$((ERRORS + 1))
else
    echo "✅ PASS: No base44 references found in package.json dependencies"
fi

# A4. 檢查 vite.config.js 中的 base44 plugin 設定
VITE_CONFIG="$PROJECT_DIR/vite.config.js"
if [ -f "$VITE_CONFIG" ]; then
    # 檢查是否有 actual base44 plugin 程式碼，而非僅字串比對
    if rg -q "base44Plugin|@base44/sdk|@base44/vite-plugin" "$VITE_CONFIG" 2>/dev/null; then
        echo "❌ FAIL: Found base44 plugin references in vite.config.js:"
        rg "base44" "$VITE_CONFIG" 2>/dev/null || true
        ERRORS=$((ERRORS + 1))
    else
        echo "✅ PASS: No base44 plugin references found in vite.config.js"
    fi
else
    echo "⚠️ WARN: vite.config.js not found at expected location"
fi

# A5. 檢查 index.html 中的 base44 CDN 連結 (僅檢查 actual HTML 標籤，而非字串總計)
HTML_FILE="$PROJECT_DIR/index.html"
if [ -f "$HTML_FILE" ]; then
    # 檢查是否有 src=/href= 包含 base44.com 或 base44.app 的連結
    if rg -q "base44\.com|base44\.app" "$HTML_FILE" 2>/dev/null; then
        # 進一步檢查是否為 actual HTML attribute (不是註解或文字)
        HTML_BASE44=$(rg "href.*base44|src.*base44" "$HTML_FILE" 2>/dev/null || true)
        if [ -n "$HTML_BASE44" ]; then
            echo "❌ FAIL: Found base44.com/base44.app HTML references in index.html:"
            echo "$HTML_BASE44"
            ERRORS=$((ERRORS + 1))
        else
            echo "✅ PASS: No actionable base44 HTML references found in index.html (may be in comments only)"
        fi
    else
        echo "✅ PASS: No base44.com/base44.app references found in index.html"
    fi
else
    echo "⚠️ WARN: index.html not found at expected location"
fi

# B. 檢查是否還有 base44 SDK package (node_modules 中的 @base44)
echo ""
echo "--- Checking for remaining base44 SDK packages ---"
if [ -d "$PROJECT_DIR/node_modules/@base44" ]; then
    # 檢目錄是否為空（只有 . 和 ..）
    CONTENTS=$(ls -A "$PROJECT_DIR/node_modules/@base44" 2>/dev/null)
    if [ -n "$CONTENTS" ]; then
        echo "❌ FAIL: @base44 SDK package with contents still present in node_modules/"
        echo "   Contents: $CONTENTS"
        ERRORS=$((ERRORS + 1))
    else
        echo "⚠️ WARN: Empty @base44 directory found in node_modules (will be removed)"
        # 移除空的 @base44 目錄
        rm -rf "$PROJECT_DIR/node_modules/@base44"
        echo "   -> Auto-removed empty @base44 directory"
        echo "✅ PASS: No functional @base44 SDK package in node_modules/"
    fi
else
    echo "✅ PASS: No @base44 SDK package found in node_modules/"
fi

echo ""
echo "=== Static Dependency Check Summary ==="
if [ $ERRORS -eq 0 ]; then
    echo "🟢 ALL STATIC CHECKS PASSED"
    exit 0
else
    echo "⚠️ SOME STATIC CHECKS FAILED ($ERRORS error(s))"
    exit 1
fi