import React, { useState } from 'react';
import { HelpCircle, X } from 'lucide-react';
import { cn } from '@/lib/utils.js';

const HINT_TEXT_KNOWN = `卡片號碼通常可在票卡正面或背面找到，請輸入卡片外觀上印製的完整號碼。不同票卡的號碼位置可能不同：

1. 一卡通：請查看卡片正面或背面印製的卡號。
2. 悠遊卡：請查看卡片背面或卡片外觀印製的卡號。
3. icash 2.0：請查看卡片背面或卡片外觀印製的卡號。
4. 數位學生證：請查看學生證卡面是否有電子票證卡號；若不確定，請洽學校或發卡單位。
5. 敬老卡、博愛卡、博愛陪伴卡：請查看卡片外觀印製的卡號；若不確定，請洽區公所、社會局或發卡單位。

提醒：請不要輸入信用卡卡號、身分證字號或密碼。此欄位只需要填寫電子票證卡號。`;

export default function CardNumberHint({ isElderly }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="ml-1.5 inline-flex items-center justify-center w-5 h-5 rounded-full bg-muted hover:bg-primary/10 text-muted-foreground hover:text-primary transition-colors shrink-0"
        aria-label="卡片號碼說明"
      >
        <HelpCircle className="w-3.5 h-3.5" />
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          {/* Backdrop */}
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setOpen(false)} />
          {/* Dialog */}
          <div className="relative bg-card rounded-2xl shadow-2xl border max-w-md w-full p-6 z-10">
            <div className="flex items-start justify-between mb-4">
              <div className="flex items-center gap-2">
                <HelpCircle className="w-5 h-5 text-primary shrink-0" />
                <h3 className={cn("font-semibold text-foreground", isElderly ? "text-lg" : "text-base")}>
                  如何找到卡片號碼？
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="ml-4 p-1 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className={cn("text-foreground whitespace-pre-line leading-relaxed", isElderly ? "text-base" : "text-sm")}>
              {HINT_TEXT_KNOWN}
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className={cn(
                "mt-5 w-full rounded-xl bg-primary text-primary-foreground font-medium hover:bg-primary/90 transition-colors",
                isElderly ? "h-14 text-lg" : "h-10 text-sm"
              )}
            >
              了解了
            </button>
          </div>
        </div>
      )}
    </>
  );
}