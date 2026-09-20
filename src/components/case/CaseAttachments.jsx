import React, { useState } from 'react';
import { Paperclip, Image as ImageIcon, Video, FileText, Download, ExternalLink, Eye, X } from 'lucide-react';
import { cn } from '@/lib/utils.js';
import { Button } from '@/components/ui/button.jsx';
import { Dialog, DialogContent } from '@/components/ui/dialog.jsx';

/**
 * 標準化附件陣列：相容 attachments / media_files / uploaded_files / photos 等欄位名稱，
 * 並容忍字串（JSON）或單一物件格式。所有來源都讀同一份案件附件資料。
 */
function normalizeAttachments(raw) {
  if (!raw) return [];
  let arr = raw;
  if (typeof raw === 'string') {
    try { arr = JSON.parse(raw); } catch { return []; }
  }
  if (!Array.isArray(arr)) arr = [arr];
  return arr.filter(Boolean).map((item, idx) => {
    const url = item.file_url || item.url || item.file || item;
    if (typeof url !== 'string') return null;
    const name = item.file_name || item.name || `附件 ${idx + 1}`;
    let type = item.file_type || item.type;
    if (!type || !['image', 'video', 'file'].includes(type)) {
      const mime = item.mime_type || '';
      if (mime.startsWith('video/') || /\.(mp4|mov|avi|webm|mkv)$/i.test(url)) type = 'video';
      else if (mime.startsWith('image/') || /\.(jpg|jpeg|png|gif|webp|bmp|heic)$/i.test(url)) type = 'image';
      else type = 'file';
    }
    return {
      file_url: url,
      file_name: name,
      file_type: type,
      mime_type: item.mime_type || '',
      uploaded_at: item.uploaded_at || item.created_at || '',
    };
  }).filter(Boolean);
}

function formatUploadTime(iso) {
  if (!iso) return '';
  try {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleString('zh-TW', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
  } catch { return ''; }
}

const TYPE_LABEL = { image: '照片', video: '影片', file: '檔案' };
const TYPE_ICON = { image: ImageIcon, video: Video, file: FileText };
const TYPE_COLOR = { image: 'text-blue-600', video: 'text-purple-600', file: 'text-slate-600' };

/**
 * 案件附件顯示元件（後台案件處理頁與案件詳情共用同一份資料）
 * 僅顯示傳入之單一案件附件，不會混入其他案件。
 */
export default function CaseAttachments({ attachments, isElderly = false, title = '乘客上傳附件' }) {
  const list = normalizeAttachments(attachments);
  const [lightboxUrl, setLightboxUrl] = useState(null);

  if (list.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-border bg-muted/30 px-4 py-5 text-center">
        <Paperclip className="w-5 h-5 mx-auto mb-1.5 text-muted-foreground/40" />
        <p className={cn('text-muted-foreground', isElderly ? 'text-base' : 'text-sm')}>無上傳附件</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-1.5">
        <Paperclip className="w-4 h-4 text-muted-foreground" />
        <span className={cn('font-semibold text-foreground', isElderly ? 'text-base' : 'text-sm')}>{title}</span>
        <Badge count={list.length} />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {list.map((att, idx) => {
          const Icon = TYPE_ICON[att.file_type] || FileText;
          return (
            <div key={idx} className="rounded-xl border border-border bg-card overflow-hidden">
              {/* Preview area */}
              {att.file_type === 'image' ? (
                <button
                  type="button"
                  onClick={() => setLightboxUrl(att.file_url)}
                  className="block w-full aspect-video bg-muted/40 relative group"
                >
                  <img src={att.file_url} alt={att.file_name} className="w-full h-full object-cover" />
                  <span className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors flex items-center justify-center">
                    <Eye className="w-6 h-6 text-white opacity-0 group-hover:opacity-100 transition-opacity" />
                  </span>
                </button>
              ) : att.file_type === 'video' ? (
                <div className="w-full aspect-video bg-black">
                  <video src={att.file_url} controls preload="metadata" className="w-full h-full object-contain" />
                </div>
              ) : (
                <div className="w-full aspect-video bg-muted/40 flex items-center justify-center">
                  <FileText className="w-10 h-10 text-muted-foreground/40" />
                </div>
              )}

              {/* File info + actions */}
              <div className="p-3 space-y-2">
                <div className="flex items-start gap-2">
                  <Icon className={cn('w-4 h-4 mt-0.5 shrink-0', TYPE_COLOR[att.file_type] || 'text-slate-600')} />
                  <div className="min-w-0 flex-1">
                    <p className={cn('font-medium text-foreground truncate', isElderly ? 'text-sm' : 'text-xs')} title={att.file_name}>
                      {att.file_name}
                    </p>
                    <p className={cn('text-muted-foreground', isElderly ? 'text-xs' : 'text-[11px]')}>
                      {TYPE_LABEL[att.file_type] || '檔案'}{att.uploaded_at ? `・${formatUploadTime(att.uploaded_at)}` : ''}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {att.file_type === 'image' && (
                    <Button type="button" variant="outline" size="sm" className="rounded-lg h-8" onClick={() => setLightboxUrl(att.file_url)}>
                      <Eye className="w-3.5 h-3.5" /> 預覽
                    </Button>
                  )}
                  <Button type="button" variant="outline" size="sm" className="rounded-lg h-8" asChild>
                    <a href={att.file_url} download={att.file_name}>
                      <Download className="w-3.5 h-3.5" /> 下載
                    </a>
                  </Button>
                  <Button type="button" variant="outline" size="sm" className="rounded-lg h-8" asChild>
                    <a href={att.file_url} target="_blank" rel="noopener noreferrer">
                      <ExternalLink className="w-3.5 h-3.5" /> 開新視窗
                    </a>
                  </Button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Lightbox */}
      <Dialog open={!!lightboxUrl} onOpenChange={(open) => { if (!open) setLightboxUrl(null); }}>
        <DialogContent className="max-w-4xl p-0 overflow-hidden bg-black/95 border-0">
          {lightboxUrl && (
            <div className="relative w-full flex items-center justify-center">
              <img src={lightboxUrl} alt="預覽" className="max-h-[80vh] w-auto object-contain" />
              <button
                type="button"
                onClick={() => setLightboxUrl(null)}
                className="absolute top-3 right-3 w-9 h-9 rounded-full bg-white/20 hover:bg-white/30 flex items-center justify-center text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Badge({ count }) {
  return (
    <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-primary/10 text-primary text-xs font-semibold">
      {count}
    </span>
  );
}