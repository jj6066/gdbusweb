const types=['weekday','holiday','special'];
const dirs=['out','back'];
const fail=(message,status=400)=>Object.assign(new Error(message),{status});
const text=(v,max=1000)=>String(v??'').trim().slice(0,max);
const now=()=>new Date().toISOString();
const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Taipei',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
function date(v){if(!v)return null;v=String(v);if(!/^\d{4}-\d{2}-\d{2}$/.test(v)||!Number.isFinite(Date.parse(v))||new Date(v).toISOString().slice(0,10)!==v)throw fail('日期格式不正確');return v}
function dates(b){const start=date(b.start_on),end=date(b.end_on);if(start&&end&&end<start)throw fail('失效日期不得早於生效日期');return [start,end]}
function coord(v,min,max){if(v===''||v==null)return null;const n=Number(v);if(!Number.isFinite(n)||n<min||n>max)throw fail('經緯度超出有效範圍');return n}
const active=v=>v===0||v===false||v==='0'?0:1;
function time(v){if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(v||''))throw fail('發車時間格式須為 HH:mm');return v}
function array(v,label){if(!Array.isArray(v)||v.length>3000)throw fail(label+'資料格式不正確，最多 3000 筆');return v}
function group(b){if(!types.includes(b.type)||!dirs.includes(b.dir))throw fail('班表類型或方向不正確');const d=b.type==='special'?date(b.date):null;if(b.type==='special'&&!d)throw fail('特殊班表必須指定日期');return [b.type,b.dir,d]}
export async function seedOperations(db){
 if(db.prepare('PRAGMA user_version').get().user_version>=2)return;
 const {stations}=await import('../src/lib/stationData.js');
 db.exec('BEGIN IMMEDIATE');
 try{const stamp=now();for(const s of stations)db.prepare('INSERT INTO depot(name,addr,phone1,phone2,created_at,updated_at) VALUES(?,?,?,?,?,?)').run(s.name,s.address,s.phone[0]||'',s.phone[1]||'',stamp,stamp);
 db.exec('PRAGMA user_version=2;COMMIT');}catch(e){db.exec('ROLLBACK');throw e}
}
export function operations({db,tx,log}){
 const slots=id=>db.prepare('SELECT * FROM time_slot WHERE tt_id=? ORDER BY sort').all(id);
 const stops=id=>db.prepare('SELECT rs.*,s.name,s.addr,s.lat,s.lng,s.active FROM route_stop rs JOIN stop s ON s.id=rs.stop_id WHERE route_id=? ORDER BY dir,sort').all(id);
 const times=id=>db.prepare('SELECT * FROM route_time WHERE route_id=? ORDER BY type,dir,date,sort').all(id);
 const hydrate=r=>({...r,stops:stops(r.id),times:times(r.id)});
 const summary=table=>db.prepare('SELECT id,code,name FROM route WHERE id IN(SELECT route_id FROM route_stop WHERE stop_id=?)').all(table);
 const masterFields={depots:['name','addr','lng','lat','phone1','phone2','active','note'],stops:['name','addr','lng','lat','active','note']};
 return async ({p,req,url,user,ip,readBody,send})=>{
 if(req.method==='GET'&&p==='/api/depots'){const d=today();const depots=db.prepare('SELECT * FROM depot WHERE active=1 ORDER BY id').all();return send(depots.map((r,i)=>({...r,address:r.addr,phone:[r.phone1,r.phone2].filter(Boolean),colorBar:['from-blue-500 to-sky-400','from-orange-400 to-amber-400','from-green-500 to-emerald-400','from-violet-500 to-purple-400','from-rose-500 to-pink-400'][i%5],routes:db.prepare('SELECT id,code AS number,name AS desc,(EXISTS(SELECT 1 FROM route_time WHERE route_id=route.id) OR EXISTS(SELECT 1 FROM route_stop WHERE route_id=route.id)) AS has_data FROM route WHERE depot_id=? AND active=1 AND (start_on IS NULL OR start_on<=?) AND (end_on IS NULL OR end_on>=?) ORDER BY code').all(r.id,d,d)}))),true}
 if(req.method==='GET'&&p==='/api/stops'){
 const d=today();const rows=db.prepare('SELECT id,name,addr,lng,lat FROM stop WHERE active=1 ORDER BY name,id').all();
 const links=db.prepare('SELECT DISTINCT rs.stop_id,r.id,r.code,r.name FROM route_stop rs JOIN route r ON r.id=rs.route_id JOIN depot d ON d.id=r.depot_id WHERE r.active=1 AND d.active=1 AND (r.start_on IS NULL OR r.start_on<=?) AND (r.end_on IS NULL OR r.end_on>=?) ORDER BY r.code').all(d,d);
 const byStop=new Map();for(const {stop_id,...route} of links){if(!byStop.has(stop_id))byStop.set(stop_id,[]);byStop.get(stop_id).push(route)}
 return send(rows.map(s=>({...s,routes:byStop.get(s.id)||[]}))),true;
 }
 if(req.method==='GET'&&(p==='/api/routes'||/^\/api\/routes\/\d+$/.test(p))){const d=today();let rows=db.prepare('SELECT r.*,d.name AS depot,(SELECT count(*) FROM route_stop WHERE route_id=r.id) AS stop_count,(SELECT count(*) FROM route_time WHERE route_id=r.id) AS time_count,(SELECT s.name FROM route_stop rs JOIN stop s ON s.id=rs.stop_id WHERE rs.route_id=r.id ORDER BY CASE rs.dir WHEN \'out\' THEN 0 ELSE 1 END,rs.sort LIMIT 1) AS first_stop,(SELECT s.name FROM route_stop rs JOIN stop s ON s.id=rs.stop_id WHERE rs.route_id=r.id ORDER BY CASE rs.dir WHEN \'out\' THEN 0 ELSE 1 END,rs.sort DESC LIMIT 1) AS last_stop FROM route r JOIN depot d ON d.id=r.depot_id WHERE r.active=1 AND d.active=1 AND (r.start_on IS NULL OR r.start_on<=?) AND (r.end_on IS NULL OR r.end_on>=?) ORDER BY r.code').all(d,d);if(p!=='/api/routes'){const r=rows.find(r=>r.id===Number(p.split('/').pop()));if(!r)throw fail('路線不存在或未啟用',404);return send(hydrate(r)),true}return send(rows),true}
 const match=p.match(/^\/api\/admin\/(depots|stops|timetables|routes)(?:\/(\d+))?(?:\/(copy|import))?$/);if(!match)return false;
 if(!user)throw fail('請先登入後臺',401);if(user.pwd_reset)throw fail('請先修改密碼',403);
 const [,kind,idText,action]=match,id=idText?Number(idText):null,table={depots:'depot',stops:'stop',timetables:'timetable',routes:'route'}[kind];
 const old=id?db.prepare('SELECT * FROM '+table+' WHERE id=?').get(id):null;if(id&&!old)throw fail('資料不存在',404);
 if(req.method==='GET'){
 if(kind==='depots')return send(id?{...old,routes:db.prepare('SELECT id,code,name,active FROM route WHERE depot_id=? ORDER BY code').all(id)}:db.prepare('SELECT d.*,(SELECT count(*) FROM route WHERE depot_id=d.id) AS uses FROM depot d ORDER BY d.id').all()),true;
 if(kind==='stops')return send(id?{...old,routes:summary(id)}:db.prepare('SELECT s.*,(SELECT count(DISTINCT route_id) FROM route_stop WHERE stop_id=s.id) AS uses FROM stop s ORDER BY s.id DESC').all()),true;
 if(kind==='timetables')return send(id?{...old,slots:slots(id)}:db.prepare('SELECT t.*,(SELECT count(*) FROM time_slot WHERE tt_id=t.id) AS count,(SELECT min(time) FROM time_slot WHERE tt_id=t.id) AS first,(SELECT max(time) FROM time_slot WHERE tt_id=t.id) AS last FROM timetable t ORDER BY t.id DESC').all()),true;
 return send(id?hydrate({...old,depot:db.prepare('SELECT name FROM depot WHERE id=?').get(old.depot_id)?.name}):db.prepare('SELECT r.*,d.name AS depot,(SELECT count(*) FROM route_stop WHERE route_id=r.id) AS stop_count,(SELECT count(*) FROM route_time WHERE route_id=r.id) AS time_count FROM route r JOIN depot d ON d.id=r.depot_id ORDER BY r.code').all()),true;
 }
 if(req.method==='DELETE'&&id&&!action){
 if(kind==='depots'&&db.prepare('SELECT id FROM route WHERE depot_id=? LIMIT 1').get(id))throw fail('此站場已有路線使用，請改用停用');
 if(kind==='stops'&&db.prepare('SELECT id FROM route_stop WHERE stop_id=? LIMIT 1').get(id))throw fail('此站牌已有路線使用，請改用停用');
 tx(()=>{db.prepare('DELETE FROM '+table+' WHERE id=?').run(id);log(user,table,'delete',id,old.name,ip)});return send({ok:true}),true;
 }
 if(!['POST','PUT'].includes(req.method))throw fail('不支援此操作',405);
 const b=await readBody(req);
 if(action==='copy'&&kind==='timetables'&&req.method==='POST'){
 let newId;tx(()=>{newId=Number(db.prepare('INSERT INTO timetable(name,type,dir,start_on,end_on,active,note,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?)').run(text(b.name)||old.name+'（複製）',old.type,old.dir,old.start_on,old.end_on,old.active,old.note,now(),now()).lastInsertRowid);for(const s of slots(id))db.prepare('INSERT INTO time_slot(tt_id,time,sort,note) VALUES(?,?,?,?)').run(newId,s.time,s.sort,s.note);log(user,'timetable','copy',newId,'複製範本 '+old.name,ip)});return send({ok:true,id:newId}),true;
 }
 if(action==='import'&&kind==='routes'&&req.method==='POST'){
 const t=db.prepare('SELECT * FROM timetable WHERE id=? AND active=1').get(Number(b.tt_id));if(!t)throw fail('範本不存在或已停用');const [type,dir,d]=group(b);if(type!==t.type)throw fail('匯入類型須與範本一致');if(t.dir!=='both'&&dir!==t.dir)throw fail('範本不適用於此方向');const source=slots(t.id);if(!source.length)throw fail('範本尚未設定班次');if(type==='special'&&(t.start_on&&d<t.start_on||t.end_on&&d>t.end_on))throw fail('特殊日期不在範本有效期間內');
 tx(()=>{if(b.replace)db.prepare('DELETE FROM route_time WHERE route_id=? AND type=? AND dir=? AND date IS ?').run(id,type,dir,d);const last=db.prepare('SELECT coalesce(max(sort),0) AS n FROM route_time WHERE route_id=? AND type=? AND dir=? AND date IS ?').get(id,type,dir,d).n;source.forEach((s,i)=>db.prepare('INSERT INTO route_time(route_id,type,dir,date,time,sort,note) VALUES(?,?,?,?,?,?,?)').run(id,type,dir,d,s.time,last+i+1,s.note));db.prepare('UPDATE route SET updated_at=? WHERE id=?').run(now(),id);log(user,'route','import',id,'匯入範本 '+t.name+'；'+dir+'；'+source.length+' 班；'+(b.replace?'取代':'追加'),ip)});return send(hydrate(db.prepare('SELECT * FROM route WHERE id=?').get(id))),true;
 }
 if(action)throw fail('不支援此操作',405);
 if(req.method==='PUT'&&!id||req.method==='POST'&&id)throw fail('請求格式不正確');
 const name=text(b.name,200);if(!name)throw fail('請填寫名稱');let savedId;
 if(masterFields[kind]){
 const fields=masterFields[kind],values=fields.map(k=>k==='name'?name:k==='lng'?coord(b[k],-180,180):k==='lat'?coord(b[k],-90,90):k==='active'?active(b[k]):text(b[k]));
 tx(()=>{if(old){db.prepare('UPDATE '+table+' SET '+fields.map(k=>k+'=?').join(',')+',updated_at=? WHERE id=?').run(...values,now(),id);savedId=id}else savedId=Number(db.prepare('INSERT INTO '+table+'('+fields.join(',')+',created_at,updated_at) VALUES('+[...values,0,0].map(()=>'?').join(',')+')').run(...values,now(),now()).lastInsertRowid);const detail=old?fields.filter((k,i)=>String(old[k]??'')!==String(values[i]??'')).map((k)=>k+': '+(old[k]??'')+' → '+(values[fields.indexOf(k)]??'')).join('；'):'新增 '+name;log(user,table,old?'update':'create',savedId,detail||'儲存 '+name,ip)});return send({ok:true,id:savedId}),true;
 }
 if(kind==='timetables'){
 if(!types.includes(b.type)||!['out','back','both'].includes(b.dir))throw fail('範本類型或方向不正確');const [start,end]=dates(b);const oldSlots=old?slots(id):[];const rows=array(b.slots,'班次').map((s,i)=>({time:time(s.time),sort:i+1,note:text(s.note)}));
 tx(()=>{const vals=[name,b.type,b.dir,start,end,active(b.active),text(b.note),now()];if(old){db.prepare('UPDATE timetable SET name=?,type=?,dir=?,start_on=?,end_on=?,active=?,note=?,updated_at=? WHERE id=?').run(...vals,id);savedId=id;db.prepare('DELETE FROM time_slot WHERE tt_id=?').run(id)}else savedId=Number(db.prepare('INSERT INTO timetable(name,type,dir,start_on,end_on,active,note,updated_at,created_at) VALUES(?,?,?,?,?,?,?,?,?)').run(...vals,now()).lastInsertRowid);rows.forEach(s=>db.prepare('INSERT INTO time_slot(tt_id,time,sort,note) VALUES(?,?,?,?)').run(savedId,s.time,s.sort,s.note));log(user,'timetable',old?'update':'create',savedId,name+'；'+rows.length+' 班'+(old?'；類型：'+old.type+' → '+b.type+'；方向：'+old.dir+' → '+b.dir+'；狀態：'+old.active+' → '+active(b.active)+'；班次：'+oldSlots.map(s=>s.time).join(',')+' → '+rows.map(s=>s.time).join(','):''),ip)});return send({ok:true,id:savedId}),true;
 }
 const code=text(b.code,60),depot=db.prepare('SELECT * FROM depot WHERE id=?').get(Number(b.depot_id));if(!code)throw fail('請填寫路線代碼');if(!depot)throw fail('請選擇所屬站場');if(!depot.active&&(!old||old.depot_id!==depot.id||!old.active&&active(b.active)))throw fail('不能選用停用的站場');const duplicate=db.prepare('SELECT id FROM route WHERE code=?').get(code);if(duplicate&&duplicate.id!==id)throw fail('路線代碼已存在');const [start,end]=dates(b);
 const previous=old?stops(id):[];const previousTimes=old?times(id):[];const selected=array(b.stops,'站序').map((s,i)=>{if(!dirs.includes(s.dir))throw fail('站牌方向不正確');const master=db.prepare('SELECT * FROM stop WHERE id=?').get(Number(s.stop_id));if(!master)throw fail('選用的站牌不存在');if(!master.active&&!previous.some(p=>p.stop_id===master.id&&p.dir===s.dir))throw fail('不能新增停用的站牌：'+master.name);return {stop_id:master.id,dir:s.dir,note:text(s.note)}});
 const departures=array(b.times,'路線班次').map(s=>{const [type,dir,d]=group(s);return {type,dir,date:d,time:time(s.time),note:text(s.note)}});
 tx(()=>{const vals=[code,name,depot.id,start,end,active(b.active),text(b.note),now()];if(old){db.prepare('UPDATE route SET code=?,name=?,depot_id=?,start_on=?,end_on=?,active=?,note=?,updated_at=? WHERE id=?').run(...vals,id);savedId=id;db.prepare('DELETE FROM route_stop WHERE route_id=?').run(id);db.prepare('DELETE FROM route_time WHERE route_id=?').run(id)}else savedId=Number(db.prepare('INSERT INTO route(code,name,depot_id,start_on,end_on,active,note,updated_at,created_at) VALUES(?,?,?,?,?,?,?,?,?)').run(...vals,now()).lastInsertRowid);
 const order={out:0,back:0};selected.forEach(s=>db.prepare('INSERT INTO route_stop(route_id,stop_id,dir,sort,note) VALUES(?,?,?,?,?)').run(savedId,s.stop_id,s.dir,++order[s.dir],s.note));const groupOrder=new Map();departures.forEach(s=>{const k=[s.type,s.dir,s.date].join('|');const n=(groupOrder.get(k)||0)+1;groupOrder.set(k,n);db.prepare('INSERT INTO route_time(route_id,type,dir,date,time,sort,note) VALUES(?,?,?,?,?,?,?)').run(savedId,s.type,s.dir,s.date,s.time,n,s.note)});log(user,'route',old?'update':'create',savedId,code+' '+name+'；'+selected.length+' 站；'+departures.length+' 班'+(old?'；站場：'+old.depot_id+' → '+depot.id+'；狀態：'+old.active+' → '+active(b.active)+'；站序：'+previous.map(s=>s.dir+':'+s.stop_id).join(',')+' → '+selected.map(s=>s.dir+':'+s.stop_id).join(',')+'；班次：'+previousTimes.map(s=>[s.type,s.dir,s.date||"",s.time].join('/')).join(',')+' → '+departures.map(s=>[s.type,s.dir,s.date||"",s.time].join('/')).join(','):''),ip)});return send({ok:true,id:savedId}),true;
 };
}
