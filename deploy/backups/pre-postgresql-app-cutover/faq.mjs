const types=['complaint','fare_card','lost_item','bus_service','accessibility'];
const fail=(message,status=400)=>Object.assign(new Error(message),{status});
export async function seedFaq(db,tx){if(db.prepare('PRAGMA user_version').get().user_version>=3)return;const {QA_BY_CATEGORY}=await import('../src/lib/AIKnowledgeBase.js');const stamp=new Date().toISOString();tx(()=>{for(const [type,rows] of Object.entries(QA_BY_CATEGORY))for(const [i,q] of rows.entries())db.prepare('INSERT INTO faq(type,question,answer,sort,active,ref,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?)').run(type,q.qa_title,q.ai_reply,i+1,q.is_active?1:0,q.qa_id,stamp,stamp);db.exec('PRAGMA user_version=3')})}
export function faqHandler({db,tx,log}){return async({p,req,user,ip,readBody,send})=>{
 if(p==='/api/faqs'&&req.method==='GET'){send(db.prepare('SELECT id,type,question,answer,sort,ref FROM faq WHERE active=1 ORDER BY sort,id').all());return true}
 const match=p.match(/^\/api\/admin\/faqs(?:\/(\d+))?$/);if(!match)return false;
 if(!user)throw fail('請先登入後臺',401);if(user.pwd_reset)throw fail('請先修改密碼',403);
 const id=match[1]?Number(match[1]):null,old=id?db.prepare('SELECT * FROM faq WHERE id=?').get(id):null;if(id&&!old)throw fail('標準答案不存在',404);
 if(req.method==='GET'){send(id?old:db.prepare('SELECT * FROM faq ORDER BY type,sort,id').all());return true}
 if(req.method==='DELETE'&&id){tx(()=>{db.prepare('DELETE FROM faq WHERE id=?').run(id);log(user,'faq','delete',id,old.question,ip)});send({ok:true});return true}
 if(!['POST','PUT'].includes(req.method)||req.method==='POST'&&id||req.method==='PUT'&&!id)throw fail('不支援此操作',405);
 const b=await readBody(req),question=String(b.question||'').trim(),answer=String(b.answer||'').trim(),sort=Number(b.sort??0),active=b.active===0||b.active===false?0:1;
 if(!types.includes(b.type))throw fail('請選擇有效分類');if(!question||question.length>500)throw fail('問題必填，最多 500 字');if(!answer||answer.length>20000)throw fail('答案必填，最多 20000 字');if(!Number.isSafeInteger(sort)||sort<0||sort>99999)throw fail('排序須為 0 至 99999 的整數');let saved;
 tx(()=>{const stamp=new Date().toISOString();if(id){db.prepare('UPDATE faq SET type=?,question=?,answer=?,sort=?,active=?,updated_at=? WHERE id=?').run(b.type,question,answer,sort,active,stamp,id);saved=id}else saved=Number(db.prepare('INSERT INTO faq(type,question,answer,sort,active,created_at,updated_at) VALUES(?,?,?,?,?,?,?)').run(b.type,question,answer,sort,active,stamp,stamp).lastInsertRowid);log(user,'faq',id?'update':'create',saved,question+(id?'；啟用：'+old.active+' → '+active:''),ip)});send({ok:true,id:saved});return true;
 }}
