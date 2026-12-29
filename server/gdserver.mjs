import {caseHandler, ensureCaseSchema} from './cases.mjs';
import {faqHandler} from './faq.mjs';
import {operations} from './operations.mjs';
import {ensureStationTimetableSchema, stationTimetableHandler} from './station-timetable.mjs';
import {db} from './pg.mjs';
import {createServer} from 'node:http';
import {randomBytes, scryptSync, timingSafeEqual} from 'node:crypto';
import {readFileSync, mkdirSync, writeFileSync, existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const now = () => new Date().toISOString();
const hash = password => {
  const salt = randomBytes(16).toString('hex');
  return salt + ':' + scryptSync(password, salt, 64).toString('hex');
};
const verify = (password, encoded) => {
  const [salt, key] = encoded.split(':');
  return timingSafeEqual(scryptSync(password, salt, 64), Buffer.from(key, 'hex'));
};
const tx = callback => db.transaction(callback);
const safeStaff = 'account,name,dept,email,phone,role,active,pwd_reset,created_at,updated_at';
const sessions = new Map();
const uploadDir = process.env.GD_UPLOAD_DIR || path.join(root, 'server/uploads');
mkdirSync(uploadDir, {recursive: true});
const error = (message, status = 400) => Object.assign(new Error(message), {status});
const text = (value, max = 1000) => String(value ?? '').trim().slice(0, max);
const date = value => {
  if (!value) return null;
  const parsed = new Date(value);
  if (!Number.isFinite(parsed.getTime())) throw error('日期格式不正確');
  return parsed.toISOString();
};
const activeWhere = "status IN ('published','scheduled') AND pub_at<=? AND (start_at IS NULL OR start_at<=?) AND (end_at IS NULL OR end_at>?)";
const apiValue = value => {
  if (typeof value === 'boolean') return value ? 1 : 0;
  if (Array.isArray(value)) return value.map(apiValue);
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, apiValue(item)]));
  return value;
};

async function log(user, module, action, target, detail, ip, ok = true) {
  return db.prepare('INSERT INTO op_log(account,name,role,module,action,target,detail,ok,ip,created_at) VALUES(?,?,?,?,?,?,?,?,?,?)')
    .run(user.account, user.name, user.role, module, action, String(target), detail, Boolean(ok), ip, now());
}
async function loginLog(account, action, ok, reason, ip) {
  return db.prepare('INSERT INTO login_log(account,action,ok,reason,ip,created_at) VALUES(?,?,?,?,?,?)')
    .run(account, action, Boolean(ok), reason, ip, now());
}
async function readBody(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 40 * 1024 * 1024) throw error('上傳總大小超過限制');
    chunks.push(chunk);
  }
  try { return JSON.parse(Buffer.concat(chunks).toString() || '{}'); }
  catch { throw error('無效的請求內容'); }
}
async function files(id) {
  return db.prepare('SELECT * FROM notice_file WHERE notice_id=? ORDER BY sort,id').all(id);
}
async function publicNotice(notice) {
  const attachments = await files(notice.id);
  return {
    id: notice.id, slug: String(notice.id), title: notice.title, category: notice.type,
    summary: notice.summary, content: notice.content,
    publish_date: new Date(notice.pub_at).toLocaleDateString('zh-TW', {timeZone: 'Asia/Taipei'}),
    sort_date: notice.pub_at,
    image_urls: [...new Set([notice.image, ...attachments.filter(file => /\.(png|jpe?g|webp|gif)$/i.test(file.path)).map(file => file.path)].filter(Boolean))],
    external_links: attachments.filter(file => !/\.(png|jpe?g|webp|gif)$/i.test(file.path)).map(file => ({url: file.path, label: file.name})),
    banner: notice.banner, sort: notice.sort, image: notice.image, is_published: true, status: 'active',
  };
}
function saveUpload(file, image = false) {
  if (!file || !file.data) return '';
  const name = text(file.name, 200), ext = path.extname(name).toLowerCase();
  const allowed = image ? ['.png','.jpg','.jpeg','.webp','.gif'] : ['.png','.jpg','.jpeg','.webp','.gif','.pdf','.docx','.doc'];
  if (!allowed.includes(ext)) throw error('不支援此附件格式');
  const buffer = Buffer.from(file.data, 'base64');
  if (!buffer.length || buffer.length > 5 * 1024 * 1024) throw error('每個附件須小於 5 MB');
  const head = buffer.subarray(0, 12);
  const valid = ext === '.png' ? head.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10]))
    : ['.jpg','.jpeg'].includes(ext) ? head[0] === 255 && head[1] === 216
      : ext === '.gif' ? head.toString().startsWith('GIF8')
        : ext === '.webp' ? head.toString('ascii',0,4) === 'RIFF' && head.toString('ascii',8,12) === 'WEBP'
          : ext === '.pdf' ? head.toString().startsWith('%PDF-')
            : ext === '.docx' ? head[0] === 80 && head[1] === 75
              : head.subarray(0,4).equals(Buffer.from([208,207,17,224]));
  if (!valid) throw error('檔案內容與格式不符');
  const filename = randomBytes(16).toString('hex') + ext;
  writeFileSync(path.join(uploadDir, filename), buffer);
  return '/api/files/' + filename;
}
async function promote() {
  const timestamp = now();
  await tx(async () => {
    const due = await db.prepare("SELECT id,updated_by FROM notice WHERE status='scheduled' AND pub_at<=?").all(timestamp);
    for (const notice of due) {
      await db.prepare("UPDATE notice SET status='published',updated_at=? WHERE id=?").run(timestamp, notice.id);
      await log({account: 'system', name: '系統排程', role: 'system'}, 'notice', 'publish', notice.id, '排程發布', '');
    }
  });
}

const customerCaseHandler = caseHandler({db, tx, log});
const operationHandler = operations({db, tx, log});
const stationTimetable = stationTimetableHandler({db, tx, log});
const standardAnswerHandler = faqHandler({db, tx, log});
const server = createServer(async (req, res) => {
  const send = (data, status = 200) => {
    res.writeHead(status, {'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store'});
    res.end(JSON.stringify(apiValue(data)));
  };
  const url = new URL(req.url, 'http://localhost');
  const p = url.pathname;
  const ip = req.socket.remoteAddress || '';
  let user = null;
  const token = (req.headers.authorization || '').replace(/^Bearer /, '');
  try {
    if (p === '/api/health') {
      await db.health();
      return send({ok: true, database: 'postgresql'});
    }
    const session = sessions.get(token);
    if (session && session.until > Date.now()) user = await db.prepare('SELECT ' + safeStaff + ' FROM staff WHERE account=? AND active=TRUE').get(session.account);
    if (p === '/api/login' && req.method === 'POST') {
      const body = await readBody(req), account = text(body.account, 50);
      const row = await db.prepare('SELECT * FROM staff WHERE account=?').get(account);
      if (!row || !row.active || !verify(String(body.password || ''), row.pwd_hash)) {
        await loginLog(account, 'login', false, !row ? '帳號不存在' : !row.active ? '帳號停用' : '密碼錯誤', ip);
        throw error('帳號或密碼錯誤，或帳號已停用', 401);
      }
      const newToken = randomBytes(32).toString('hex');
      sessions.set(newToken, {account, until: Date.now() + 8 * 60 * 60 * 1000});
      await loginLog(account, 'login', true, '', ip);
      return send({token: newToken, user: await db.prepare('SELECT ' + safeStaff + ' FROM staff WHERE account=?').get(account)});
    }
    if (p === '/api/notices') {
      await promote();
      const timestamp = now();
      const notices = await db.prepare('SELECT * FROM notice WHERE ' + activeWhere + ' ORDER BY pub_at DESC,id DESC').all(timestamp, timestamp, timestamp);
      return send(await Promise.all(notices.map(publicNotice)));
    }
    if (p.startsWith('/api/notices/')) {
      await promote();
      const timestamp = now();
      const notice = await db.prepare('SELECT * FROM notice WHERE id=? AND ' + activeWhere).get(p.split('/').pop(), timestamp, timestamp, timestamp);
      if (!notice) throw error('公告不存在或已下架', 404);
      return send(await publicNotice(notice));
    }
    if (p.startsWith('/api/files/')) {
      const filename = p.slice(11);
      if (!/^[a-f0-9]{32}\.(png|jpg|jpeg|gif|webp|pdf|docx|doc)$/.test(filename)) throw error('檔案不存在', 404);
      const filePath = '/api/files/' + filename;
      await promote();
      const timestamp = now();
      const published = await db.prepare('SELECT id FROM notice WHERE ' + activeWhere + ' AND (image=? OR id IN(SELECT notice_id FROM notice_file WHERE path=?))').get(timestamp, timestamp, timestamp, filePath, filePath);
      if (!user && !published) throw error('檔案不存在', 404);
      if (!existsSync(path.join(uploadDir, filename))) throw error('檔案不存在', 404);
      const ext = path.extname(filename);
      const mime = {'.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.gif':'image/gif','.pdf':'application/pdf','.docx':'application/vnd.openxmlformats-officedocument.wordprocessingml.document','.doc':'application/msword'};
      res.writeHead(200, {'Content-Type': mime[ext], 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store'});
      res.end(readFileSync(path.join(uploadDir, filename)));
      return;
    }
    if (await customerCaseHandler({p, req, res, user, ip, readBody, send})) return;
    if (await stationTimetable({p, req, user, ip, readBody, send})) return;
    if (await standardAnswerHandler({p, req, user, ip, readBody, send})) return;
    if (await operationHandler({p, req, url, user, ip, readBody, send})) return;
    if (!user) throw error('請先登入後臺', 401);
    if (p === '/api/me') return send(user);
    if (p === '/api/logout' && req.method === 'POST') {
      sessions.delete(token);
      await loginLog(user.account, 'logout', true, '', ip);
      return send({ok: true});
    }
    if (p === '/api/password' && req.method === 'POST') {
      const body = await readBody(req), row = await db.prepare('SELECT pwd_hash FROM staff WHERE account=?').get(user.account);
      if (!verify(String(body.old || ''), row.pwd_hash)) throw error('原密碼不正確');
      if (!body.password || body.password.length < 4) throw error('密碼至少 4 個字元');
      const passwordHash = hash(body.password);
      await tx(async () => {
        await db.prepare('UPDATE staff SET pwd_hash=?,pwd_reset=FALSE,updated_at=? WHERE account=?').run(passwordHash, now(), user.account);
        await log(user, 'staff', 'password', user.account, '修改自己的密碼', ip);
      });
      for (const [key, sessionValue] of sessions) if (sessionValue.account === user.account && key !== token) sessions.delete(key);
      return send({ok: true});
    }
    if (user.pwd_reset) throw error('請先修改密碼', 403);
    if (p === '/api/staff' && req.method === 'GET') {
      if (user.role !== 'admin') throw error('只有系統管理者可管理員工', 403);
      return send(await db.prepare('SELECT ' + safeStaff + ' FROM staff ORDER BY account').all());
    }
    if (p.startsWith('/api/staff') && ['POST','PUT'].includes(req.method)) {
      if (user.role !== 'admin') throw error('只有系統管理者可管理員工', 403);
      const body = await readBody(req);
      const account = text(req.method === 'PUT' ? decodeURIComponent(p.slice(11)) : body.account, 50);
      const old = await db.prepare('SELECT * FROM staff WHERE account=?').get(account);
      if (!/^[a-zA-Z0-9_.-]{1,50}$/.test(account)) throw error('帳號限英文、數字、底線、點與連字號');
      if (req.method === 'POST' && old) throw error('帳號已存在');
      if (req.method === 'PUT' && !old) throw error('員工不存在', 404);
      const name = text(body.name, 80);
      if (!name) throw error('請填寫姓名');
      const role = account === 'admin' ? 'admin' : body.role;
      if (!['admin','staff','lead'].includes(role) || account !== 'admin' && role === 'admin') throw error('角色設定不正確');
      const isActive = account === 'admin' ? true : body.active !== false && body.active !== 0;
      if (body.password && body.password.length < 4) throw error('密碼至少 4 個字元');
      if (!old && !body.password) throw error('請設定初始密碼');
      const passwordHash = body.password ? hash(body.password) : old.pwd_hash;
      await tx(async () => {
        if (old) {
          await db.prepare('UPDATE staff SET name=?,dept=?,email=?,phone=?,role=?,active=?,pwd_hash=?,pwd_reset=?,updated_at=? WHERE account=?')
            .run(name, text(body.dept,80), text(body.email,200), text(body.phone,40), role, isActive, passwordHash, body.password ? true : old.pwd_reset, now(), account);
        } else {
          await db.prepare('INSERT INTO staff(account,name,dept,email,phone,role,active,pwd_hash,pwd_reset,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?)')
            .run(account, name, text(body.dept,80), text(body.email,200), text(body.phone,40), role, isActive, passwordHash, true, now(), now());
        }
        const current = {name, dept: text(body.dept,80), email: text(body.email,200), phone: text(body.phone,40), role, active: isActive};
        const changes = old ? ['name','dept','email','phone','role','active'].filter(key => String(old[key]) !== String(current[key])).map(key => key + ': ' + old[key] + ' → ' + current[key]).join('；') : '新增員工 ' + name;
        await log(user, 'staff', old ? 'update' : 'create', account, changes + (body.password ? '；已設定或重設密碼' : ''), ip);
      });
      if (old && (body.password || !isActive || old.role !== role)) for (const [key, sessionValue] of sessions) if (sessionValue.account === account) sessions.delete(key);
      return send({ok: true});
    }
    if (p === '/api/logs' || p === '/api/login-logs') {
      if (p === '/api/login-logs' && user.role !== 'admin') throw error('只有系統管理者可查看登入紀錄', 403);
      const table = p === '/api/logs' ? 'op_log' : 'login_log';
      const where = [], args = [];
      for (const key of ['account','action', ...(table === 'op_log' ? ['module','role'] : [])]) {
        if (url.searchParams.get(key)) { where.push(key + '=?'); args.push(url.searchParams.get(key)); }
      }
      if (url.searchParams.get('start')) { where.push('created_at>=?'); args.push(date(url.searchParams.get('start'))); }
      if (url.searchParams.get('end')) { where.push('created_at<=?'); args.push(date(url.searchParams.get('end'))); }
      if (url.searchParams.has('ok') && url.searchParams.get('ok') !== '') { where.push('ok=?'); args.push(url.searchParams.get('ok') === '1'); }
      if (url.searchParams.get('q')) {
        const columns = table === 'op_log' ? ['id','account','name','role','module','action','target','detail','ok','ip','created_at'] : ['id','account','action','ok','reason','ip','created_at'];
        const textExpression = columns.map(column => "coalesce(CAST(" + column + " AS TEXT),'')").join("||' '||");
        where.push('strpos(lower(' + textExpression + '),lower(?))>0');
        args.push(url.searchParams.get('q').trim());
      }
      const rows = await db.prepare('SELECT * FROM ' + table + (where.length ? ' WHERE ' + where.join(' AND ') : '') + ' ORDER BY id DESC LIMIT 2000').all(...args);
      if (url.searchParams.get('export')) await log(user, table, 'export', '', '匯出 ' + rows.length + ' 筆日誌', ip);
      return send(rows);
    }
    if (p === '/api/admin/notices' && req.method === 'GET') {
      await promote();
      const notices = await db.prepare('SELECT * FROM notice ORDER BY updated_at DESC,id DESC').all();
      return send(await Promise.all(notices.map(async notice => ({...notice, files: await files(notice.id)}))));
    }
    if ((p === '/api/admin/notices' || /^\/api\/admin\/notices\/\d+$/.test(p)) && ['POST','PUT'].includes(req.method)) {
      const body = await readBody(req), id = Number(p.split('/').pop());
      const old = req.method === 'PUT' ? await db.prepare('SELECT * FROM notice WHERE id=?').get(id) : null;
      if (req.method === 'PUT' && !old) throw error('公告不存在', 404);
      if (old?.status === 'archived') throw error('封存公告僅供查詢');
      const title = text(body.title,200), content = text(body.content,100000), type = text(body.type,30), status = body.status || 'draft';
      if (!title || !content) throw error('標題與正文必填');
      if (!['路線資訊','營運公告','活動公告','服務公告','其他','改道資訊'].includes(type)) throw error('請選擇公告分類');
      if (!['draft','scheduled','published','offline','archived'].includes(status)) throw error('公告狀態不正確');
      let pubAt = date(body.pub_at), startAt = date(body.start_at), endAt = date(body.end_at);
      if (status === 'published' && !pubAt) pubAt = now();
      if (status === 'scheduled' && (!pubAt || pubAt <= now())) throw error('排程時間必須晚於現在');
      if (status === 'published' && pubAt > now()) throw error('未來時間請選擇排程發布');
      if (endAt && endAt <= (startAt || pubAt || now())) throw error('到期時間必須晚於生效時間');
      const banner = Boolean(body.banner), sort = Number(body.sort || 0);
      if (!Number.isInteger(sort) || sort < 0) throw error('排序請填非負整數');
      if (banner && !body.imageUpload && !old?.image) throw error('首頁輪播須上傳圖片');
      if ((body.uploads || []).length + (body.keep_files || []).length > 10) throw error('附件最多 10 個');
      let savedId;
      await tx(async () => {
        const image = body.imageUpload ? saveUpload(body.imageUpload, true) : body.remove_image ? '' : old?.image || '';
        if (banner && !image) throw error('首頁輪播須有圖片');
        const values = [title,type,text(body.summary,2000),content,image,banner,sort,status,pubAt,startAt,endAt,text(body.note,2000),user.account,now()];
        if (old) {
          await db.prepare('UPDATE notice SET title=?,type=?,summary=?,content=?,image=?,banner=?,sort=?,status=?,pub_at=?,start_at=?,end_at=?,note=?,updated_by=?,updated_at=? WHERE id=?').run(...values,id);
          savedId = id;
        } else {
          const inserted = await db.prepare('INSERT INTO notice(title,type,summary,content,image,banner,sort,status,pub_at,start_at,end_at,note,updated_by,updated_at,created_by,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)').run(...values,user.account,now());
          savedId = Number(inserted.lastInsertRowid);
        }
        if (old) {
          const keep = new Set((body.keep_files || []).map(Number));
          for (const file of await files(id)) if (!keep.has(file.id)) await db.prepare('DELETE FROM notice_file WHERE id=? AND notice_id=?').run(file.id,id);
        }
        for (const [index, file] of (body.uploads || []).entries()) await db.prepare('INSERT INTO notice_file(notice_id,name,path,sort) VALUES(?,?,?,?)').run(savedId,text(file.name,200),saveUpload(file),index + 1000);
        const current = {title,type,status,banner,sort,pub_at: pubAt,start_at: startAt,end_at: endAt};
        const detail = old ? ['title','type','status','banner','sort','pub_at','start_at','end_at'].filter(key => String(old[key] ?? '') !== String(current[key] ?? '')).map(key => key + ': ' + (old[key] ?? '') + ' → ' + (current[key] ?? '')).join('；') || '更新公告內容或附件' : '新增公告：' + title;
        await log(user, 'notice', old ? old.status !== status ? status : 'update' : 'create', savedId, detail, ip);
        if (!old && status !== 'draft') await log(user, 'notice', status, savedId, title, ip);
      });
      return send({id: savedId, ok: true});
    }
    if (/^\/api\/admin\/notices\/\d+$/.test(p) && req.method === 'DELETE') {
      const id = Number(p.split('/').pop()), notice = await db.prepare('SELECT * FROM notice WHERE id=?').get(id);
      if (!notice) throw error('公告不存在', 404);
      if (notice.status !== 'draft') throw error('僅草稿可刪除，已發布公告請下架或封存');
      await tx(async () => {
        await db.prepare('DELETE FROM notice WHERE id=?').run(id);
        await log(user, 'notice', 'delete', id, notice.title, ip);
      });
      return send({ok: true});
    }
    throw error('找不到此功能', 404);
  } catch (exception) {
    if (exception.status === undefined) console.error(exception);
    if (user && req.method !== 'GET') {
      try {
        await log(user, p.includes('/admin/depots') ? 'depot' : p.includes('/admin/stops') ? 'stop' : p.includes('/admin/timetables') ? 'timetable' : p.includes('/admin/routes') ? 'route' : p.includes('staff') || p === '/api/password' ? 'staff' : 'notice', 'failed', '', exception.status ? exception.message : '系統錯誤', ip, false);
      } catch (logError) { console.error('Failed to write operation log:', logError); }
    }
    return send({error: exception.status ? exception.message : '系統錯誤，請稍後再試'}, exception.status || 500);
  }
});

const port = Number(process.env.GD_PORT || 5171);
await ensureStationTimetableSchema(db);
await ensureCaseSchema(db);
server.listen(port, '127.0.0.1', () => console.log('GD API ready on ' + server.address().port + ' (PostgreSQL)'));
const timer = setInterval(() => {
  promote().catch(error => console.error('Scheduler:', error));
  for (const [key, session] of sessions) if (session.until < Date.now()) sessions.delete(key);
}, 15000);
timer.unref();
for (const signal of ['SIGINT','SIGTERM']) process.on(signal, async () => {
  clearInterval(timer);
  server.close(async () => { await db.close(); process.exit(0); });
});
