const types = ['weekday', 'holiday', 'special'];
const dirs = ['out', 'back'];
const fail = (message, status = 400) => Object.assign(new Error(message), {status});
const handled = (send, data) => { send(data); return true; };
const text = (value, max = 1000) => String(value ?? '').trim().slice(0, max);
const now = () => new Date().toISOString();
const today = () => new Intl.DateTimeFormat('en-CA', {timeZone: 'Asia/Taipei', year: 'numeric', month: '2-digit', day: '2-digit'}).format(new Date());

function date(value) {
  if (!value) return null;
  value = String(value);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(Date.parse(value)) || new Date(value).toISOString().slice(0, 10) !== value) throw fail('日期格式不正確');
  return value;
}
function dates(body) {
  const start = date(body.start_on), end = date(body.end_on);
  if (start && end && end < start) throw fail('失效日期不得早於生效日期');
  return [start, end];
}
function coord(value, min, max) {
  if (value === '' || value == null) return null;
  const number = Number(value);
  if (!Number.isFinite(number) || number < min || number > max) throw fail('經緯度超出有效範圍');
  return number;
}
const active = value => !(value === 0 || value === false || value === '0');
function time(value) {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(value || '')) throw fail('發車時間格式須為 HH:mm');
  return value;
}
function array(value, label) {
  if (!Array.isArray(value) || value.length > 3000) throw fail(label + '資料格式不正確，最多 3000 筆');
  return value;
}
function group(body) {
  if (!types.includes(body.type) || !dirs.includes(body.dir)) throw fail('班表類型或方向不正確');
  const day = body.type === 'special' ? date(body.date) : null;
  if (body.type === 'special' && !day) throw fail('特殊班表必須指定日期');
  return [body.type, body.dir, day];
}

export function operations({db, tx, log}) {
  const slots = id => db.prepare('SELECT * FROM time_slot WHERE tt_id=? ORDER BY sort').all(id);
  const stops = id => db.prepare('SELECT rs.*,s.name,s.english_name,s.stop_code,s.addr,s.lat,s.lng,s.active FROM route_stop rs JOIN stop s ON s.id=rs.stop_id WHERE route_id=? ORDER BY dir,sort').all(id);
  const times = id => db.prepare('SELECT * FROM route_time WHERE route_id=? ORDER BY type,dir,date,sort').all(id);
  const hydrate = async route => ({...route, stops: await stops(route.id), times: await times(route.id)});
  const summary = stopId => db.prepare('SELECT id,code,name FROM route WHERE id IN(SELECT route_id FROM route_stop WHERE stop_id=?)').all(stopId);
  const masterFields = {depots: ['name','addr','lng','lat','phone1','phone2','active','note'], stops: ['name','english_name','stop_code','addr','lng','lat','active','note']};

  return async ({p, req, url, user, ip, readBody, send}) => {
    if (req.method === 'GET' && p === '/api/depots') {
      const day = today();
      const depots = await db.prepare('SELECT * FROM depot WHERE active=TRUE ORDER BY id').all();
      return handled(send, await Promise.all(depots.map(async (row, index) => ({
        ...row, address: row.addr, phone: [row.phone1, row.phone2].filter(Boolean),
        colorBar: ['from-blue-500 to-sky-400','from-orange-400 to-amber-400','from-green-500 to-emerald-400','from-violet-500 to-purple-400','from-rose-500 to-pink-400'][index % 5],
        routes: await db.prepare("SELECT id,code AS number,name AS \"desc\",(EXISTS(SELECT 1 FROM route_time WHERE route_id=route.id) OR EXISTS(SELECT 1 FROM route_stop WHERE route_id=route.id)) AS has_data FROM route WHERE depot_id=? AND active=TRUE AND (start_on IS NULL OR start_on<=?) AND (end_on IS NULL OR end_on>=?) ORDER BY code").all(row.id, day, day),
      }))), true);
    }
    if (req.method === 'GET' && p === '/api/bus-stops') {
      const day = today();
      const rows = await db.prepare(`SELECT rs.id,rs.route_id,rs.stop_id,rs.sort AS stop_order,
        rs.dir AS direction_type,rs.note AS stop_note,s.name AS stop_name,s.stop_code,
        s.english_name,s.addr,s.lat,s.lng,s.lat AS latitude,s.lng AS longitude,
        r.name AS route_name,r.name AS route_original,r.code AS database_route_code,
        s.created_at AS created_date,s.updated_at AS updated_date
        FROM route_stop rs JOIN stop s ON s.id=rs.stop_id
        JOIN route r ON r.id=rs.route_id JOIN depot d ON d.id=r.depot_id
        WHERE s.active=TRUE AND r.active=TRUE AND d.active=TRUE
        AND (r.start_on IS NULL OR r.start_on<=?) AND (r.end_on IS NULL OR r.end_on>=?)
        ORDER BY r.id,rs.dir,rs.sort,rs.id`).all(day,day);
      return handled(send,rows.map(s=>({...s,stop_key:String(s.id),company:'港都客運',
        direction_name:({out:'去程',back:'回程'})[s.direction_type]||s.direction_type,
        direction_label:({out:'去程',back:'回程'})[s.direction_type]||s.direction_type})));
    }
    if (req.method === 'GET' && p === '/api/stops') {
      const day = today();
      const rows = await db.prepare('SELECT id,name,english_name,stop_code,addr,lng,lat FROM stop WHERE active=TRUE ORDER BY name,id').all();
      const links = await db.prepare('SELECT DISTINCT rs.stop_id,r.id,r.code,r.name FROM route_stop rs JOIN route r ON r.id=rs.route_id JOIN depot d ON d.id=r.depot_id WHERE r.active=TRUE AND d.active=TRUE AND (r.start_on IS NULL OR r.start_on<=?) AND (r.end_on IS NULL OR r.end_on>=?) ORDER BY r.code').all(day, day);
      const byStop = new Map();
      for (const {stop_id, ...route} of links) {
        if (!byStop.has(stop_id)) byStop.set(stop_id, []);
        byStop.get(stop_id).push(route);
      }
      return handled(send, rows.map(stop => ({...stop, routes: byStop.get(stop.id) || []})));
    }
    if (req.method === 'GET' && (p === '/api/routes' || /^\/api\/routes\/\d+$/.test(p))) {
      const day = today();
      const rows = await db.prepare("SELECT r.*,d.name AS depot,(SELECT count(*) FROM route_stop WHERE route_id=r.id) AS stop_count,(SELECT count(*) FROM route_time WHERE route_id=r.id) AS time_count,(SELECT s.name FROM route_stop rs JOIN stop s ON s.id=rs.stop_id WHERE rs.route_id=r.id ORDER BY CASE rs.dir WHEN 'out' THEN 0 ELSE 1 END,rs.sort LIMIT 1) AS first_stop,(SELECT s.name FROM route_stop rs JOIN stop s ON s.id=rs.stop_id WHERE rs.route_id=r.id ORDER BY CASE rs.dir WHEN 'out' THEN 0 ELSE 1 END,rs.sort DESC LIMIT 1) AS last_stop FROM route r JOIN depot d ON d.id=r.depot_id WHERE r.active=TRUE AND d.active=TRUE AND (r.start_on IS NULL OR r.start_on<=?) AND (r.end_on IS NULL OR r.end_on>=?) ORDER BY r.code").all(day, day);
      if (p !== '/api/routes') {
        const route = rows.find(row => row.id === Number(p.split('/').pop()));
        if (!route) throw fail('路線不存在或未啟用', 404);
        return handled(send, await hydrate(route));
      }
      return handled(send, rows);
    }

    const match = p.match(/^\/api\/admin\/(depots|stops|timetables|routes)(?:\/(\d+))?(?:\/(copy|import))?$/);
    if (!match) return false;
    if (!user) throw fail('請先登入後臺', 401);
    if (user.pwd_reset) throw fail('請先修改密碼', 403);
    const [, kind, idText, action] = match;
    const id = idText ? Number(idText) : null;
    const table = {depots: 'depot', stops: 'stop', timetables: 'timetable', routes: 'route'}[kind];
    const old = id ? await db.prepare('SELECT * FROM ' + table + ' WHERE id=?').get(id) : null;
    if (id && !old) throw fail('資料不存在', 404);

    if (req.method === 'GET') {
      if (kind === 'depots') return handled(send, id ? {...old, routes: await db.prepare('SELECT id,code,name,active FROM route WHERE depot_id=? ORDER BY code').all(id)} : await db.prepare('SELECT d.*,(SELECT count(*) FROM route WHERE depot_id=d.id) AS uses FROM depot d ORDER BY d.id').all());
      if (kind === 'stops') return handled(send, id ? {...old, routes: await summary(id)} : await db.prepare('SELECT s.*,(SELECT count(DISTINCT route_id) FROM route_stop WHERE stop_id=s.id) AS uses FROM stop s ORDER BY s.id DESC').all());
      if (kind === 'timetables') return handled(send, id ? {...old, slots: await slots(id)} : await db.prepare('SELECT t.*,(SELECT count(*) FROM time_slot WHERE tt_id=t.id) AS count,(SELECT min(time) FROM time_slot WHERE tt_id=t.id) AS first,(SELECT max(time) FROM time_slot WHERE tt_id=t.id) AS last FROM timetable t ORDER BY t.id DESC').all());
      if (id) return handled(send, await hydrate({...old, depot: (await db.prepare('SELECT name FROM depot WHERE id=?').get(old.depot_id))?.name}));
      return handled(send, await db.prepare('SELECT r.*,d.name AS depot,(SELECT count(*) FROM route_stop WHERE route_id=r.id) AS stop_count,(SELECT count(*) FROM route_time WHERE route_id=r.id) AS time_count FROM route r JOIN depot d ON d.id=r.depot_id ORDER BY r.code').all());
    }

    if (req.method === 'DELETE' && id && !action) {
      if (kind === 'depots' && await db.prepare('SELECT id FROM route WHERE depot_id=? LIMIT 1').get(id)) throw fail('此站場已有路線使用，請改用停用');
      if (kind === 'stops' && await db.prepare('SELECT id FROM route_stop WHERE stop_id=? LIMIT 1').get(id)) throw fail('此站牌已有路線使用，請改用停用');
      await tx(async () => { await db.prepare('DELETE FROM ' + table + ' WHERE id=?').run(id); await log(user, table, 'delete', id, old.name, ip); });
      return handled(send, {ok: true});
    }
    if (!['POST','PUT'].includes(req.method)) throw fail('不支援此操作', 405);
    const body = await readBody(req);

    if (action === 'copy' && kind === 'timetables' && req.method === 'POST') {
      let newId;
      await tx(async () => {
        const inserted = await db.prepare('INSERT INTO timetable(name,type,dir,start_on,end_on,active,note,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?)').run(text(body.name) || old.name + '（複製）', old.type, old.dir, old.start_on, old.end_on, old.active, old.note, now(), now());
        newId = Number(inserted.lastInsertRowid);
        for (const slot of await slots(id)) await db.prepare('INSERT INTO time_slot(tt_id,time,sort,note) VALUES(?,?,?,?)').run(newId, slot.time, slot.sort, slot.note);
        await log(user, 'timetable', 'copy', newId, '複製範本 ' + old.name, ip);
      });
      return handled(send, {ok: true, id: newId});
    }
    if (action === 'import' && kind === 'routes' && req.method === 'POST') {
      const timetable = await db.prepare('SELECT * FROM timetable WHERE id=? AND active=TRUE').get(Number(body.tt_id));
      if (!timetable) throw fail('範本不存在或已停用');
      const [type, dir, day] = group(body);
      if (type !== timetable.type) throw fail('匯入類型須與範本一致');
      if (timetable.dir !== 'both' && dir !== timetable.dir) throw fail('範本不適用於此方向');
      const source = await slots(timetable.id);
      if (!source.length) throw fail('範本尚未設定班次');
      if (type === 'special' && (timetable.start_on && day < timetable.start_on || timetable.end_on && day > timetable.end_on)) throw fail('特殊日期不在範本有效期間內');
      await tx(async () => {
        if (body.replace) await db.prepare('DELETE FROM route_time WHERE route_id=? AND type=? AND dir=? AND date IS ?').run(id, type, dir, day);
        const last = (await db.prepare('SELECT coalesce(max(sort),0) AS n FROM route_time WHERE route_id=? AND type=? AND dir=? AND date IS ?').get(id, type, dir, day)).n;
        for (const [index, slot] of source.entries()) await db.prepare('INSERT INTO route_time(route_id,type,dir,date,time,sort,note) VALUES(?,?,?,?,?,?,?)').run(id, type, dir, day, slot.time, Number(last) + index + 1, slot.note);
        await db.prepare('UPDATE route SET updated_at=? WHERE id=?').run(now(), id);
        await log(user, 'route', 'import', id, '匯入範本 ' + timetable.name + '；' + dir + '；' + source.length + ' 班；' + (body.replace ? '取代' : '追加'), ip);
      });
      return handled(send, await hydrate(await db.prepare('SELECT * FROM route WHERE id=?').get(id)));
    }
    if (action) throw fail('不支援此操作', 405);
    if (req.method === 'PUT' && !id || req.method === 'POST' && id) throw fail('請求格式不正確');
    const name = text(body.name, 200);
    if (!name) throw fail('請填寫名稱');
    let savedId;

    if (masterFields[kind]) {
      const fields = masterFields[kind];
      const values = fields.map(key => key === 'name' ? name : key === 'stop_code' ? text(body[key], 100) : key === 'english_name' ? text(body[key], 200) : key === 'lng' ? coord(body[key], -180, 180) : key === 'lat' ? coord(body[key], -90, 90) : key === 'active' ? active(body[key]) : text(body[key]));
      if (kind === 'stops' && !values[fields.indexOf('stop_code')]) throw fail('請填寫站牌代碼');
      if (kind === 'stops') {
        const duplicate = await db.prepare('SELECT id FROM stop WHERE stop_code=?').get(values[fields.indexOf('stop_code')]);
        if (duplicate && duplicate.id !== id) throw fail('站牌代碼已存在');
      }
      await tx(async () => {
        if (old) {
          await db.prepare('UPDATE ' + table + ' SET ' + fields.map(key => key + '=?').join(',') + ',updated_at=? WHERE id=?').run(...values, now(), id);
          savedId = id;
        } else {
          const placeholders = [...values, 0, 0].map(() => '?').join(',');
          const result = await db.prepare('INSERT INTO ' + table + '(' + fields.join(',') + ',created_at,updated_at) VALUES(' + placeholders + ')').run(...values, now(), now());
          savedId = Number(result.lastInsertRowid);
        }
        const details = old ? fields.filter((key, index) => String(old[key] ?? '') !== String(values[index] ?? '')).map(key => key + ': ' + (old[key] ?? '') + ' → ' + (values[fields.indexOf(key)] ?? '')).join('；') : '新增 ' + name;
        await log(user, table, old ? 'update' : 'create', savedId, details || '儲存 ' + name, ip);
      });
      return handled(send, {ok: true, id: savedId});
    }

    if (kind === 'timetables') {
      if (!types.includes(body.type) || !['out','back','both'].includes(body.dir)) throw fail('範本類型或方向不正確');
      const [start, end] = dates(body);
      const oldSlots = old ? await slots(id) : [];
      const rows = array(body.slots, '班次').map((slot, index) => ({time: time(slot.time), sort: index + 1, note: text(slot.note)}));
      await tx(async () => {
        const values = [name, body.type, body.dir, start, end, active(body.active), text(body.note), now()];
        if (old) {
          await db.prepare('UPDATE timetable SET name=?,type=?,dir=?,start_on=?,end_on=?,active=?,note=?,updated_at=? WHERE id=?').run(...values, id);
          savedId = id;
          await db.prepare('DELETE FROM time_slot WHERE tt_id=?').run(id);
        } else {
          const result = await db.prepare('INSERT INTO timetable(name,type,dir,start_on,end_on,active,note,updated_at,created_at) VALUES(?,?,?,?,?,?,?,?,?)').run(...values, now());
          savedId = Number(result.lastInsertRowid);
        }
        for (const slot of rows) await db.prepare('INSERT INTO time_slot(tt_id,time,sort,note) VALUES(?,?,?,?)').run(savedId, slot.time, slot.sort, slot.note);
        await log(user, 'timetable', old ? 'update' : 'create', savedId, name + '；' + rows.length + ' 班' + (old ? '；類型：' + old.type + ' → ' + body.type + '；方向：' + old.dir + ' → ' + body.dir + '；狀態：' + old.active + ' → ' + active(body.active) + '；班次：' + oldSlots.map(slot => slot.time).join(',') + ' → ' + rows.map(slot => slot.time).join(',') : ''), ip);
      });
      return handled(send, {ok: true, id: savedId});
    }

    const code = text(body.code, 60);
    const depot = await db.prepare('SELECT * FROM depot WHERE id=?').get(Number(body.depot_id));
    if (!code) throw fail('請填寫路線代碼');
    if (!depot) throw fail('請選擇所屬站場');
    if (!depot.active && (!old || old.depot_id !== depot.id || !old.active && active(body.active))) throw fail('不能選用停用的站場');
    const duplicate = await db.prepare('SELECT id FROM route WHERE code=?').get(code);
    if (duplicate && duplicate.id !== id) throw fail('路線代碼已存在');
    const [start, end] = dates(body);
    const previous = old ? await stops(id) : [];
    const previousTimes = old ? await times(id) : [];
    const selected = [];
    for (const stop of array(body.stops, '站序')) {
      if (!dirs.includes(stop.dir)) throw fail('站牌方向不正確');
      const master = await db.prepare('SELECT * FROM stop WHERE id=?').get(Number(stop.stop_id));
      if (!master) throw fail('選用的站牌不存在');
      if (!master.active && !previous.some(item => item.stop_id === master.id && item.dir === stop.dir)) throw fail('不能新增停用的站牌：' + master.name);
      selected.push({stop_id: master.id, dir: stop.dir, note: text(stop.note)});
    }
    const departures = array(body.times, '路線班次').map(item => {
      const [type, dir, day] = group(item);
      return {type, dir, date: day, time: time(item.time), note: text(item.note)};
    });
    await tx(async () => {
      const values = [code, name, depot.id, start, end, active(body.active), text(body.note), now()];
      if (old) {
        await db.prepare('UPDATE route SET code=?,name=?,depot_id=?,start_on=?,end_on=?,active=?,note=?,updated_at=? WHERE id=?').run(...values, id);
        savedId = id;
        await db.prepare('DELETE FROM route_stop WHERE route_id=?').run(id);
        await db.prepare('DELETE FROM route_time WHERE route_id=?').run(id);
      } else {
        const result = await db.prepare('INSERT INTO route(code,name,depot_id,start_on,end_on,active,note,updated_at,created_at) VALUES(?,?,?,?,?,?,?,?,?)').run(...values, now());
        savedId = Number(result.lastInsertRowid);
      }
      const order = {out: 0, back: 0};
      for (const stop of selected) await db.prepare('INSERT INTO route_stop(route_id,stop_id,dir,sort,note) VALUES(?,?,?,?,?)').run(savedId, stop.stop_id, stop.dir, ++order[stop.dir], stop.note);
      const groupOrder = new Map();
      for (const departure of departures) {
        const key = [departure.type, departure.dir, departure.date].join('|');
        const sort = (groupOrder.get(key) || 0) + 1;
        groupOrder.set(key, sort);
        await db.prepare('INSERT INTO route_time(route_id,type,dir,date,time,sort,note) VALUES(?,?,?,?,?,?,?)').run(savedId, departure.type, departure.dir, departure.date, departure.time, sort, departure.note);
      }
      await log(user, 'route', old ? 'update' : 'create', savedId, code + ' ' + name + '；' + selected.length + ' 站；' + departures.length + ' 班' + (old ? '；站場：' + old.depot_id + ' → ' + depot.id + '；狀態：' + old.active + ' → ' + active(body.active) + '；站序：' + previous.map(stop => stop.dir + ':' + stop.stop_id).join(',') + ' → ' + selected.map(stop => stop.dir + ':' + stop.stop_id).join(',') + '；班次：' + previousTimes.map(item => [item.type,item.dir,item.date || '',item.time].join('/')).join(',') + ' → ' + departures.map(item => [item.type,item.dir,item.date || '',item.time].join('/')).join(',' ) : ''), ip);
    });
    return handled(send, {ok: true, id: savedId});
  };
}
