const types = ['complaint','fare_card','lost_item','bus_service','accessibility'];
const fail = (message, status = 400) => Object.assign(new Error(message), {status});

export function faqHandler({db, tx, log}) {
  return async ({p, req, user, ip, readBody, send}) => {
    if (p === '/api/faqs' && req.method === 'GET') {
      send(await db.prepare('SELECT id,type,question,answer,sort,ref FROM faq WHERE active=TRUE ORDER BY sort,id').all());
      return true;
    }
    const match = p.match(/^\/api\/admin\/faqs(?:\/(\d+))?$/);
    if (!match) return false;
    if (!user) throw fail('請先登入後臺', 401);
    if (user.pwd_reset) throw fail('請先修改密碼', 403);
    const id = match[1] ? Number(match[1]) : null;
    const old = id ? await db.prepare('SELECT * FROM faq WHERE id=?').get(id) : null;
    if (id && !old) throw fail('標準答案不存在', 404);
    if (req.method === 'GET') {
      send(id ? old : await db.prepare('SELECT * FROM faq ORDER BY type,sort,id').all());
      return true;
    }
    if (req.method === 'DELETE' && id) {
      await tx(async () => {
        await db.prepare('DELETE FROM faq WHERE id=?').run(id);
        await log(user, 'faq', 'delete', id, old.question, ip);
      });
      send({ok: true});
      return true;
    }
    if (!['POST','PUT'].includes(req.method) || req.method === 'POST' && id || req.method === 'PUT' && !id) throw fail('不支援此操作', 405);
    const body = await readBody(req);
    const question = String(body.question || '').trim();
    const answer = String(body.answer || '').trim();
    const sort = Number(body.sort ?? 0);
    const isActive = body.active !== 0 && body.active !== false;
    if (!types.includes(body.type)) throw fail('請選擇有效分類');
    if (!question || question.length > 500) throw fail('問題必填，最多 500 字');
    if (!answer || answer.length > 20000) throw fail('答案必填，最多 20000 字');
    if (!Number.isSafeInteger(sort) || sort < 0 || sort > 99999) throw fail('排序須為 0 至 99999 的整數');
    let saved;
    await tx(async () => {
      const stamp = new Date().toISOString();
      if (id) {
        await db.prepare('UPDATE faq SET type=?,question=?,answer=?,sort=?,active=?,updated_at=? WHERE id=?').run(body.type, question, answer, sort, isActive, stamp, id);
        saved = id;
      } else {
        const result = await db.prepare('INSERT INTO faq(type,question,answer,sort,active,created_at,updated_at) VALUES(?,?,?,?,?,?,?)').run(body.type, question, answer, sort, isActive, stamp, stamp);
        saved = Number(result.lastInsertRowid);
      }
      await log(user, 'faq', id ? 'update' : 'create', saved, question + (id ? '；啟用：' + old.active + ' → ' + isActive : ''), ip);
    });
    send({ok: true, id: saved});
    return true;
  };
}
