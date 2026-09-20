// 附件上傳輔助函式 - Base44 SDK 脫離版
// 在本地開發模式，使用 Object URL 暫時儲存檔案而非真實雲端上傳

/**
 * 偵測檔案型態
 *
 * @param {File} file - 上傳的檔案物件
 * @returns {'image' | 'video' | 'file'} 檔案型態
 */
function detectFileType(file) {
  if (file.type?.startsWith('video/')) return 'video';
  if (file.type?.startsWith('image/')) return 'image';

  // 副檔名 fallback
  const ext = (file.name || '').split('.').pop()?.toLowerCase();
  if (['mp4', 'mov', 'avi', 'webm', 'mkv'].includes(ext)) return 'video';
  if (
    ['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp', 'heic'].includes(ext)
  )
    return 'image';

  return 'file';
}

/**
 * 上傳檔案陣列
 *
 在本地開發模式，使用 URL.createObjectURL 建立暫時的本地 URL。
 真實部署時應改用雲端儲存服務（如 Supabase Storage、AWS S3 等）。
 *
 * @param {File[]} files - 要上傳的檔案陣列
 * @returns {Promise<Array<{file_url, file_name, file_type, mime_type, uploaded_at}>>}}
 */
export async function uploadAttachmentFiles(files) {
  if (!files || files.length === 0) return [];

  const results = [];
  for (const file of files) {
    // 建立本地 Object URL 用於預覽
    const localUrl = URL.createObjectURL(file);

    results.push({
      file_url: localUrl,
      file_name: file.name,
      file_type: detectFileType(file),
      mime_type: file.type || '',
      uploaded_at: new Date().toISOString(),
      // 備註：頁面重整後 Object URL 會釋放，實際上傳請使用雲端服務
      upload_method: 'local_preview_only',
    });
  }

  return results;
}

/**
 * 單一檔案上傳 (保留原本介面相容性)
 * @param {File} file - 單一文件物件
 * @returns {{file_url, file_name, file_type, mime_type, uploaded_at}}
 */
export async function uploadAttachmentFile(file) {
  const results = await uploadAttachmentFiles([file]);
  return results[0] || null;
}