// Prepare attachments for the same transaction as case creation. No temporary blob URLs are saved.
const allowed = new Set(['image/jpeg','image/png','image/gif','image/webp','image/heic','image/heif','video/mp4','video/quicktime','video/webm','application/pdf']);
const extensions = {jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',gif:'image/gif',webp:'image/webp',heic:'image/heic',heif:'image/heif',mp4:'video/mp4',mov:'video/quicktime',webm:'video/webm',pdf:'application/pdf'};
export function validateAttachmentSelection(files) {
  const items=Array.from(files || []);
  if (items.length>5) throw new Error('每件案件最多 5 個附件');
  if (items.reduce((n,f)=>n+f.size,0)>25*1024*1024) throw new Error('附件合計上限 25 MB');
  for(const file of items) {
    const mime=file.type || extensions[file.name.split('.').pop().toLowerCase()];
    if(!allowed.has(mime)) throw new Error('附件格式不支援，請使用 JPG、PNG、GIF、WebP、HEIC、MP4、MOV、WebM 或 PDF');
    if(!file.size || file.size>10*1024*1024) throw new Error('每個附件須為非空檔案，且不超過 10 MB');
  }
  return items;
}
export async function uploadAttachmentFiles(files) {
  if (!files?.length) return [];
  if (files.length > 5) throw new Error('每件案件最多 5 個附件');
  if (files.reduce((n,f)=>n+f.size,0)>25*1024*1024) throw new Error('附件合計上限 25 MB');
  return Promise.all(Array.from(files, async file => {
    const mime = file.type || extensions[file.name.split('.').pop().toLowerCase()];
    if (!allowed.has(mime)) throw new Error('附件格式不支援，請使用 JPG、PNG、GIF、WebP、HEIC、MP4、MOV、WebM 或 PDF');
    if (!file.size || file.size>10*1024*1024) throw new Error('每個附件須為非空檔案，且不超過 10 MB');
    const data = await new Promise((resolve,reject)=>{
      const reader=new FileReader();reader.onload=()=>resolve(reader.result.split(',')[1]);
      reader.onerror=()=>reject(new Error('讀取附件失敗'));reader.readAsDataURL(file);
    });
    return {file_name:file.name,mime_type:mime,data};
  }));
}
export async function uploadAttachmentFile(file) { return (await uploadAttachmentFiles([file]))[0]; }
