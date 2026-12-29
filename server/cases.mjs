import {randomUUID} from 'node:crypto';
import {maskCaseForPublic} from '../src/lib/maskSensitive.js';

export const caseTypes = {CP:'公車服務問題', LB:'低地板公車申請', LF:'遺失物通報', RF:'票卡問題'};
export const caseStatuses = ['已收到案件','處理中','已回覆','已結案'];
const fail = (message, status=400) => Object.assign(new Error(message), {status});
const phone = value => String(value || '').replace(/\D/g, '');
const clean = (value, max=500) => {
  if (value == null) return '';
  if (typeof value !== 'string' || value.length > max) throw fail(`欄位格式不正確或超過 ${max} 字`);
  return value.trim();
};
const fields = ['charged_amount','vehicle_number','contact_name','contact_phone','contact_email','route','category','issue_subtype','incident_date','incident_time','bus_direction','bus_direction_label','boarding_stop','alighting_stop','card_type','card_number','card_registration_type','id_last_four','birthday_four_digits','lost_item_name','lost_item_feature','accessibility_need','title'];
export function validateCase(body) {
  if (!body || !Object.hasOwn(caseTypes, body.case_type)) throw fail('請選擇有效案件類型');
  const data = {case_type:body.case_type, case_type_label:caseTypes[body.case_type]};
  for (const key of fields) data[key] = clean(body[key]);
  data.description = clean(body.description, 20000);
  if (!data.contact_name) throw fail('請填寫聯絡姓名');
  data.contact_phone = phone(data.contact_phone);
  if (!/^0\d{8,9}$/.test(data.contact_phone)) throw fail('請填寫有效的市話或手機號碼（含區碼）');
  if (data.contact_email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.contact_email)) throw fail('電子郵件格式不正確');
  return data;
}
export function publicCase(data) {
  const result = {};
  for (const key of ['id','case_number','case_type','case_type_label','case_source','status','created_date','updated_date','reply_message', ...fields, 'description']) result[key] = data[key];
  result.contact_name = data.contact_name?.slice(0,1) + '＊';
  const masked = maskCaseForPublic(result);
  delete masked.note;
  return masked;
}
export async function ensureCaseSchema(db) {
  await db.query(`CREATE TABLE IF NOT EXISTS service_case (
    id text PRIMARY KEY, case_number text UNIQUE NOT NULL,
    contact_phone text NOT NULL, contact_name text NOT NULL,
    data jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
  )`);
  await db.query('CREATE INDEX IF NOT EXISTS service_case_contact_idx ON service_case(contact_phone,contact_name)');
  await db.query(`CREATE TABLE IF NOT EXISTS service_case_file (
    id text PRIMARY KEY, case_id text NOT NULL REFERENCES service_case(id) ON DELETE CASCADE,
    name text NOT NULL, mime text NOT NULL, content bytea NOT NULL
  )`);
}
const allowedMime = new Set(['image/jpeg','image/png','image/gif','image/webp','image/heic','image/heif','video/mp4','video/quicktime','video/webm','application/pdf']);
export function validateAttachments(files = []) {
  if (!Array.isArray(files) || files.length > 5) throw fail('每件案件最多 5 個附件');
  let total = 0;
  return files.map(file => {
    if (!file || !allowedMime.has(file.mime_type) || typeof file.data !== 'string' || !/^[A-Za-z0-9+/]*={0,2}$/.test(file.data)) throw fail('附件格式不支援，請使用 JPG、PNG、GIF、WebP、HEIC、MP4、MOV、WebM 或 PDF');
    const content = Buffer.from(file.data, 'base64');
    total += content.length;
    if (!content.length || content.length > 10*1024*1024 || total > 25*1024*1024) throw fail('每個附件上限 10 MB，合計上限 25 MB');
    const name = clean(file.file_name, 200);
    if (!name) throw fail('附件缺少檔名');
    return {id:randomUUID(),name,mime:file.mime_type,content};
  });
}

export function caseHandler({db, tx, log}) {
  return async ({p, req, res, user, ip, readBody, send}) => {
    if (!/^\/api\/(?:cases(?:\/|$)|admin\/cases(?:\/|$))/.test(p)) return false;
    const admin = p.startsWith('/api/admin/');
    if (admin && !user) throw fail('請先登入後臺',401);
    if (admin && user.pwd_reset) throw fail('請先修改密碼',403);
    const fileMatch = p.match(/^\/api\/admin\/cases\/([^/]+)\/files\/([^/]+)$/);
    if (fileMatch && req.method === 'GET') {
      const file = await db.prepare('SELECT name,mime,content FROM service_case_file WHERE case_id=? AND id=?').get(fileMatch[1],fileMatch[2]);
      if (!file) throw fail('附件不存在',404);
      res.writeHead(200, {'Content-Type':file.mime,'Content-Disposition':`attachment; filename*=UTF-8''${encodeURIComponent(file.name).replace(/'/g,'%27')}`,'X-Content-Type-Options':'nosniff','Cache-Control':'no-store'});
      res.end(file.content); return true;
    }
    if ((p === '/api/cases' || p === '/api/admin/cases') && req.method === 'POST') {
      const body = await readBody(req);
      const data = validateCase(body);
      const files = validateAttachments(body.attachments);
      const id = randomUUID();
      const day = new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Taipei'}).replaceAll('-','');
      const stamp = new Date().toISOString();
      // Random UUID suffix avoids races across processes and restarts.
      const number = data.case_type+'-'+day+'-'+randomUUID().replaceAll('-','').slice(0,12).toUpperCase();
      Object.assign(data, {id,case_number:number,status:caseStatuses[0],case_source:admin?'backend':'manual_form',created_date:stamp,updated_date:stamp,created_at:stamp,updated_at:stamp,owner:admin?user.name:'尚未分派',note:'',reply_message:'',version:1,
        history:[[stamp,caseStatuses[0],admin?'後臺人工建案':'乘客送出案件']],
        attachments:files.map(f=>({id:f.id,file_name:f.name,mime_type:f.mime,file_type:f.mime.startsWith('image/')?'image':f.mime.startsWith('video/')?'video':'file',file_url:`/api/admin/cases/${id}/files/${f.id}`}))});
      await tx(async () => {
        await db.prepare('INSERT INTO service_case(id,case_number,contact_phone,contact_name,data) VALUES(?,?,?,?,?::jsonb)').run(id,number,data.contact_phone,data.contact_name,JSON.stringify(data));
        for (const f of files) await db.prepare('INSERT INTO service_case_file(id,case_id,name,mime,content) VALUES(?,?,?,?,?)').run(f.id,id,f.name,f.mime,f.content);
        if (admin) await log(user,'case','create',id,number,ip);
      });
      send(admin?data:{case_number:number,case_id:id},201); return true;
    }
    if (req.method === 'POST' && ['/api/cases/track','/api/cases/recover'].includes(p)) {
      const body = await readBody(req);
      const contact = phone(clean(body.contact_phone));
      if (!/^0\d{8,9}$/.test(contact)) throw fail('請輸入建案時登記的完整聯絡電話');
      let rows;
      if (p.endsWith('/track')) {
        const number = clean(body.case_number).toUpperCase();
        if (!number) throw fail('請輸入案件編號');
        rows = await db.prepare('SELECT data FROM service_case WHERE case_number=? AND contact_phone=?').all(number,contact);
      } else {
        const name = clean(body.contact_name);
        if (!name) throw fail('請輸入完整聯絡姓名');
        rows = await db.prepare('SELECT data FROM service_case WHERE contact_name=? AND contact_phone=? ORDER BY created_at DESC LIMIT 100').all(name,contact);
      }
      send(rows.map(r=>publicCase(r.data))); return true;
    }
    if (p === '/api/admin/cases' && req.method === 'GET') {
      send((await db.prepare('SELECT data FROM service_case ORDER BY created_at DESC').all()).map(r=>r.data)); return true;
    }
    const match = p.match(/^\/api\/admin\/cases\/([^/]+)$/);
    if (match && req.method === 'PUT') {
      const body = await readBody(req);
      if (!caseStatuses.includes(body.status)) throw fail('案件狀態不正確');
      const note = clean(body.note,20000), reply = clean(body.reply_message,20000), owner = clean(body.owner,100);
      if (body.status === '已回覆' && !reply) throw fail('標記已回覆前，請先填寫回覆乘客內容');
      let saved;
      await tx(async () => {
        const row = await db.prepare('SELECT data FROM service_case WHERE id=? FOR UPDATE').get(match[1]);
        if (!row) throw fail('案件不存在',404);
        if (body.version !== row.data.version) throw fail('此案件已被其他人更新，請重新載入後再儲存',409);
        const stamp = new Date().toISOString();
        saved = {...row.data,status:body.status,note,reply_message:reply,owner,updated_at:stamp,updated_date:stamp,version:row.data.version+1,
          history:[...row.data.history,[stamp,body.status,'由 '+user.name+' 更新處理內容']]};
        await db.prepare('UPDATE service_case SET data=?::jsonb WHERE id=?').run(JSON.stringify(saved),match[1]);
        await log(user,'case','update',match[1],saved.case_number+'：'+body.status,ip);
      });
      send(saved);return true;
    }
    throw fail('不支援此操作',405);
  };
}
